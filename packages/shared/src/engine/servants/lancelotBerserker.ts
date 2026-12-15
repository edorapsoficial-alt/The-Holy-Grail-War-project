import mastersJson from "../../data/masters/fate_zero.json";
import servantsJson from "../../data/servants/fate_zero.json";
import { getBuildingAt, getTileAt, isTileWalkable } from "../../data/maps/mvpSector.js";
import type {
  MasterDefinition,
  ServantDefinition,
  ServantDerivedStatus,
  ServantStats,
} from "../../types/characters.js";
import type { GridCoord, SectorMapData } from "../../types/map.js";
import {
  getBoundedFieldDamageMultiplier,
  isPlayerAllowedThroughBoundedField,
  isPosInsideBuildingInterior,
  type AuthoritativeBoundedField,
} from "../boundedFields.js";
import type {
  ActiveStatus,
  CombatActorKind,
  CombatPlayerState,
  DeterministicRngMode,
  PersonalAlertRecord,
  ReactionResolutionRecord,
  StatusEffectKind,
  TurnLogEvent,
} from "../effectRunner.js";
import {
  computeCrestWormsManaPayment,
  computeFinalDamage,
  computeHitChance,
  computeMasterDerived,
  computeServantDerived,
  rollReactionAttributeCheck,
  type DeterministicReactionCheckMode,
} from "../formulas.js";
import {
  getEffectiveServantStats,
  isInsideChurchBuilding,
} from "../sleepAndSeals.js";
import { canObserverSeeLayer, hasLineOfSight } from "../visibility.js";
import {
  ARONDIGHT_STAT_VALUE,
  ARONDIGHT_TURNS,
  CRUSHING_BLOW_STUN_TURNS,
  FOR_SOMEONES_GLORY_NOTEBOOK_MULT,
  KNIGHT_OF_OWNER_CAR_REDUCTION_PCT,
  KNIGHT_OF_OWNER_CAR_SHIELD,
  KNIGHT_OF_OWNER_LAMPPOST_RANGE,
  KNIGHT_OF_OWNER_PILLAR_MELEE_MULT,
  KNIGHT_OF_OWNER_TURNS,
  MAD_ENHANCEMENT_DAMAGE_MULT,
  MAD_ENHANCEMENT_MASTER_MANA_COST,
  MAD_ENHANCEMENT_TURNS,
  RELENTLESS_FURY_REDUCTION_PCT,
  type IonioiArenaRecord,
  type KnightOfOwnerMode,
} from "./types.js";

const SERVANTS_DATA = servantsJson as ServantDefinition[];
const MASTERS_DATA = mastersJson as MasterDefinition[];

export const LANCELOT_MAD_ENHANCEMENT_STATUS = "MAD_ENHANCEMENT";
export const LANCELOT_RELENTLESS_FURY_STATUS = "RELENTLESS_FURY";
export const LANCELOT_ARONDIGHT_STATUS = "ARONDIGHT";
export const LANCELOT_STUNNED_STATUS = "STUNNED";

export interface LancelotSkillSpec {
  slot: "SKILL_1" | "SKILL_2" | "SKILL_3" | "SKILL_4" | "NP";
  name: string;
  phase: 2 | 4;
  range: number;
  manaCost: number;
  cooldown: number;
  damageType?: "PHYSICAL" | "MAGICAL";
}

export const LANCELOT_SKILL_SPECS: Record<LancelotSkillSpec["slot"], LancelotSkillSpec> = {
  SKILL_1: {
    slot: "SKILL_1",
    name: "Knight of Owner",
    phase: 2,
    range: 0,
    manaCost: 50,
    cooldown: 4,
  },
  SKILL_2: {
    slot: "SKILL_2",
    name: "For Someone's Glory",
    phase: 2,
    range: 0,
    manaCost: 0,
    cooldown: 0,
  },
  SKILL_3: {
    slot: "SKILL_3",
    name: "Relentless Fury",
    phase: 2,
    range: 0,
    manaCost: 55,
    cooldown: 4,
  },
  SKILL_4: {
    slot: "SKILL_4",
    name: "Crushing Blow",
    phase: 4,
    range: 1,
    manaCost: 65,
    cooldown: 4,
    damageType: "PHYSICAL",
  },
  NP: {
    slot: "NP",
    name: "Arondight",
    phase: 2,
    range: 0,
    manaCost: 210,
    cooldown: 11,
  },
};

export interface LancelotRuntimeState {
  knightOfOwnerMode: KnightOfOwnerMode | null;
  knightOfOwnerTurns: number;
  carShieldGranted: number;
}

function getLancelotDef(): ServantDefinition {
  return SERVANTS_DATA.find((s) => s.id === "lancelot") ?? SERVANTS_DATA[0];
}

function getServantDefLocal(servantId: string): ServantDefinition {
  return SERVANTS_DATA.find((s) => s.id === servantId) ?? SERVANTS_DATA[0];
}

function getMasterDefLocal(masterId: string): MasterDefinition {
  return MASTERS_DATA.find((m) => m.id === masterId) ?? MASTERS_DATA[0];
}

function isUnitProtectedByBoundedField(
  map: SectorMapData,
  fieldsSnapshot: ReadonlyArray<AuthoritativeBoundedField>,
  attackerId: string,
  attackerPos: GridCoord,
  targetPos: GridCoord,
): boolean {
  const b = getBuildingAt(map, targetPos.x, targetPos.y);
  if (!b || !isPosInsideBuildingInterior(map, b, targetPos)) return false;
  if (isPosInsideBuildingInterior(map, b, attackerPos)) return false;
  const bf = fieldsSnapshot.find((f) => f.status === "ACTIVE" && f.buildingId === b.id);
  if (!bf) return false;
  return !isPlayerAllowedThroughBoundedField(bf, attackerId);
}

function hasNamedStatus(statuses: ReadonlyArray<{ kind: string; turnsRemaining: number }>, kind: string): boolean {
  return statuses.some((s) => s.kind === kind && s.turnsRemaining > 0);
}

function upsertNamedStatus(
  statuses: ActiveStatus[],
  kind: string,
  turns: number,
): void {
  const typedKind = kind as StatusEffectKind;
  const existing = statuses.find((s) => (s.kind as string) === kind);
  if (existing) {
    existing.turnsRemaining = Math.max(existing.turnsRemaining, turns);
  } else {
    statuses.push({ kind: typedKind, turnsRemaining: turns });
  }
}

function removeNamedStatus(statuses: ActiveStatus[], kind: string): void {
  const idx = statuses.findIndex((s) => (s.kind as string) === kind);
  if (idx >= 0) statuses.splice(idx, 1);
}

function applyShieldAndHpDamage(
  hp: number,
  shield: number,
  damage: number,
): { nextHp: number; nextShield: number } {
  const absorbed = Math.min(Math.max(0, shield), damage);
  const nextShield = Math.max(0, shield - absorbed);
  const nextHp = Math.max(0, hp - Math.max(0, damage - absorbed));
  return { nextHp, nextShield };
}

export function isUnitStunned(
  statuses: ReadonlyArray<{ kind: string; turnsRemaining: number }>,
): boolean {
  return hasNamedStatus(statuses, LANCELOT_STUNNED_STATUS);
}

export function canUnitMoveOrAct(
  statuses: ReadonlyArray<{ kind: string; turnsRemaining: number }>,
): boolean {
  return !isUnitStunned(statuses);
}

/**
 * Computes Lancelot's effective stats & derived values incorporating
 * Mad Enhancement (+120 STR / +100 AGI) and Arondight (STR/END/AGI = 960).
 */
export function getLancelotEffectiveStats(
  player: CombatPlayerState,
  opts?: {
    madEnhancementActive?: boolean;
    arondightActive?: boolean;
    profaneRitualActive?: boolean;
  },
): { effStats: ServantStats; derived: ServantDerivedStatus } {
  const sDef = getLancelotDef();
  const madActive =
    opts?.madEnhancementActive ??
    hasNamedStatus(player.servantStatuses, LANCELOT_MAD_ENHANCEMENT_STATUS);
  const arondightActive =
    opts?.arondightActive ??
    hasNamedStatus(player.servantStatuses, LANCELOT_ARONDIGHT_STATUS);
  const overdriveActive = hasNamedStatus(player.servantStatuses, "COMMAND_SEAL_OVERDRIVE");
  const gandrCursed = hasNamedStatus(player.servantStatuses, "GANDR_CURSE");
  const bloodSacrificeActive = hasNamedStatus(player.servantStatuses, "BLOOD_SACRIFICE");
  const loveSpotActive = hasNamedStatus(player.servantStatuses, "LOVE_SPOT");

  const effStats = getEffectiveServantStats(
    sDef.stats,
    overdriveActive,
    gandrCursed,
    bloodSacrificeActive,
    loveSpotActive,
    {
      madEnhancementActive: madActive,
      arondightActive,
      profaneRitualActive: opts?.profaneRitualActive,
    },
  );
  return {
    effStats,
    derived: computeServantDerived(effStats, sDef),
  };
}

/**
 * Outgoing damage multiplier from Mad Enhancement (+10%) and Knight of Owner: Pillar (+25% melee).
 */
export function getLancelotOutgoingDamageMultiplier(params: {
  madEnhancementActive: boolean;
  knightOfOwnerMode: KnightOfOwnerMode | null;
  isMelee: boolean;
}): number {
  let mult = 1;
  if (params.madEnhancementActive) mult *= MAD_ENHANCEMENT_DAMAGE_MULT;
  if (params.knightOfOwnerMode === "PILLAR" && params.isMelee) {
    mult *= KNIGHT_OF_OWNER_PILLAR_MELEE_MULT;
  }
  return mult;
}

/**
 * Incoming damage reduction (%) from Knight of Owner: Car (-15%) and Relentless Fury (-25%).
 */
export function getLancelotIncomingDamageReductionPct(params: {
  knightOfOwnerMode: KnightOfOwnerMode | null;
  relentlessFuryActive: boolean;
}): number {
  let pct = 0;
  if (params.knightOfOwnerMode === "CAR") pct += KNIGHT_OF_OWNER_CAR_REDUCTION_PCT;
  if (params.relentlessFuryActive) pct += RELENTLESS_FURY_REDUCTION_PCT;
  return pct;
}

/**
 * Passive: Mad Enhancement (C) — activates or refreshes for 2 turns whenever Lancelot deals or takes damage.
 */
export function activateOrRefreshMadEnhancement(
  player: CombatPlayerState,
  turnNumber: number,
  durationTurns = MAD_ENHANCEMENT_TURNS,
): { activated: boolean; refreshed: boolean; alerts: PersonalAlertRecord[] } {
  if (player.servantId !== "lancelot" || player.eliminated || !player.servantMaterialized) {
    return { activated: false, refreshed: false, alerts: [] };
  }
  const wasActive = hasNamedStatus(player.servantStatuses, LANCELOT_MAD_ENHANCEMENT_STATUS);
  upsertNamedStatus(player.servantStatuses, LANCELOT_MAD_ENHANCEMENT_STATUS, durationTurns);

  const alerts: PersonalAlertRecord[] = !wasActive
    ? [
        {
          id: `alert_${turnNumber}_${player.playerId}_mad_enh_on`,
          recipientPlayerId: player.playerId,
          kind: "MAD_ENHANCEMENT" as PersonalAlertRecord["kind"],
          message: `Mad Enhancement (C) triggered (+120 STR, +100 AGI, +10% dmg, ${MAD_ENHANCEMENT_MASTER_MANA_COST} Master Mana/t).`,
          turnNumber,
        },
      ]
    : [];

  return {
    activated: !wasActive,
    refreshed: wasActive,
    alerts,
  };
}

export interface MadEnhancementUpkeepResult {
  active: boolean;
  paidMana: number;
  paidHp: number;
  usedCrestWorms: boolean;
  deactivatedForLackOfMana: boolean;
  alerts: PersonalAlertRecord[];
}

/**
 * Per-turn Mad Enhancement (C) upkeep: drains 15 Mana/t from Lancelot's Master,
 * falling back to Kariya's Crest Worms HP conversion when Mana is insufficient.
 */
export function resolveMadEnhancementUpkeep(
  player: CombatPlayerState,
  turnNumber: number,
): MadEnhancementUpkeepResult {
  if (
    player.servantId !== "lancelot" ||
    player.eliminated ||
    !hasNamedStatus(player.servantStatuses, LANCELOT_MAD_ENHANCEMENT_STATUS)
  ) {
    return {
      active: false,
      paidMana: 0,
      paidHp: 0,
      usedCrestWorms: false,
      deactivatedForLackOfMana: false,
      alerts: [],
    };
  }

  const payment = computeCrestWormsManaPayment(
    player.masterId,
    player.mana,
    player.hp,
    MAD_ENHANCEMENT_MASTER_MANA_COST,
  );

  if (!payment.canAfford) {
    removeNamedStatus(player.servantStatuses, LANCELOT_MAD_ENHANCEMENT_STATUS);
    return {
      active: false,
      paidMana: 0,
      paidHp: 0,
      usedCrestWorms: false,
      deactivatedForLackOfMana: true,
      alerts: [
        {
          id: `alert_${turnNumber}_${player.playerId}_mad_enh_off`,
          recipientPlayerId: player.playerId,
          kind: "MAD_ENHANCEMENT" as PersonalAlertRecord["kind"],
          message: "Mad Enhancement (C) subsided (insufficient Master Mana).",
          turnNumber,
        },
      ],
    };
  }

  player.mana = Math.max(0, player.mana - payment.manaSpent);
  player.hp = Math.max(1, player.hp - payment.hpSpent);

  const alerts: PersonalAlertRecord[] = [];
  if (payment.usedCrestWorms) {
    alerts.push({
      id: `alert_${turnNumber}_${player.playerId}_mad_enh_cw`,
      recipientPlayerId: player.playerId,
      kind: "CREST_WORMS_PAID",
      message: `Crest Worms converted ${payment.hpSpent} HP to sustain Lancelot's Mad Enhancement (${MAD_ENHANCEMENT_MASTER_MANA_COST} Mana).`,
      turnNumber,
    });
  } else {
    alerts.push({
      id: `alert_${turnNumber}_${player.playerId}_mad_enh_upkeep`,
      recipientPlayerId: player.playerId,
      kind: "MAD_ENHANCEMENT" as PersonalAlertRecord["kind"],
      message: `Mad Enhancement upkeep drained ${payment.manaSpent} Master Mana.`,
      turnNumber,
    });
  }

  return {
    active: true,
    paidMana: payment.manaSpent,
    paidHp: payment.hpSpent,
    usedCrestWorms: payment.usedCrestWorms,
    deactivatedForLackOfMana: false,
    alerts,
  };
}

export interface KnightOfOwnerResult {
  ok: boolean;
  mode: KnightOfOwnerMode | null;
  turnsRemaining: number;
  shieldGranted: number;
  reason?: string;
}

/**
 * SKILL_1: Knight of Owner — Phase 2, 50 Mana, CD 4t, 5t duration, max 1 mode active.
 * - PILLAR: +25% melee damage + 1-tile knockback on melee hits
 * - LAMPPOST: Range 5 AIM ranged attack (Physical 40 + 14% AIM, Ranged Evasion)
 * - CAR: +180 Servant Shield + -15% incoming damage taken
 */
export function resolveLancelotKnightOfOwner(params: {
  player: CombatPlayerState;
  mode: KnightOfOwnerMode;
  runtime: LancelotRuntimeState;
}): KnightOfOwnerResult {
  const { player, mode, runtime } = params;
  const spec = LANCELOT_SKILL_SPECS.SKILL_1;

  if (player.servantId !== "lancelot" || !player.servantMaterialized) {
    return { ok: false, mode: runtime.knightOfOwnerMode, turnsRemaining: runtime.knightOfOwnerTurns, shieldGranted: 0, reason: "Lancelot must be materialized." };
  }
  if ((player.servantCooldowns["SKILL_1"] ?? 0) > 0) {
    return { ok: false, mode: runtime.knightOfOwnerMode, turnsRemaining: runtime.knightOfOwnerTurns, shieldGranted: 0, reason: "Knight of Owner is on cooldown." };
  }
  if (player.servantMana < spec.manaCost) {
    return { ok: false, mode: runtime.knightOfOwnerMode, turnsRemaining: runtime.knightOfOwnerTurns, shieldGranted: 0, reason: "Insufficient Servant Mana." };
  }

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["SKILL_1"] = spec.cooldown;

  // Strip leftover Car shield if switching out of a previous Car weapon
  if (runtime.knightOfOwnerMode === "CAR" && runtime.carShieldGranted > 0) {
    player.servantShield = Math.max(0, player.servantShield - runtime.carShieldGranted);
    runtime.carShieldGranted = 0;
  }

  runtime.knightOfOwnerMode = mode;
  runtime.knightOfOwnerTurns = KNIGHT_OF_OWNER_TURNS;

  let shieldGranted = 0;
  if (mode === "CAR") {
    player.servantShield += KNIGHT_OF_OWNER_CAR_SHIELD;
    runtime.carShieldGranted = KNIGHT_OF_OWNER_CAR_SHIELD;
    shieldGranted = KNIGHT_OF_OWNER_CAR_SHIELD;
  }

  return {
    ok: true,
    mode,
    turnsRemaining: KNIGHT_OF_OWNER_TURNS,
    shieldGranted,
  };
}

/**
 * Ticks Knight of Owner duration at end of turn, clearing Car shield bonus when expired.
 */
export function tickLancelotKnightOfOwner(
  player: CombatPlayerState,
  runtime: LancelotRuntimeState,
): void {
  if (!runtime.knightOfOwnerMode || runtime.knightOfOwnerTurns <= 0) return;
  runtime.knightOfOwnerTurns -= 1;
  if (runtime.knightOfOwnerTurns <= 0) {
    if (runtime.knightOfOwnerMode === "CAR" && runtime.carShieldGranted > 0) {
      player.servantShield = Math.max(0, player.servantShield - runtime.carShieldGranted);
      runtime.carShieldGranted = 0;
    }
    runtime.knightOfOwnerMode = null;
    runtime.knightOfOwnerTurns = 0;
  }
}

/**
 * Pushes a hit target 1 tile away from Lancelot when Knight of Owner: PILLAR is active.
 */
export function resolveLancelotPillarKnockback(params: {
  map: SectorMapData;
  attackerPos: GridCoord;
  target: CombatPlayerState;
  targetKind: CombatActorKind;
}): { pushed: boolean; pushedTo: GridCoord; wallCollision: boolean } {
  const { map, attackerPos, target, targetKind } = params;
  const tPos = targetKind === "MASTER" ? target.pos : target.servantPos;
  const dx = tPos.x - attackerPos.x;
  const dy = tPos.y - attackerPos.y;
  const stepX = dx === 0 ? 0 : dx > 0 ? 1 : -1;
  const stepY = dy === 0 ? 0 : dy > 0 ? 1 : -1;

  const cand: GridCoord =
    Math.abs(dx) >= Math.abs(dy)
      ? { x: tPos.x + stepX, y: tPos.y, z: tPos.z }
      : { x: tPos.x, y: tPos.y + stepY, z: tPos.z };

  const tile = getTileAt(map, cand.x, cand.y, cand.z);
  if (!isTileWalkable(map, cand.x, cand.y, cand.z) || isInsideChurchBuilding(map, cand)) {
    return {
      pushed: false,
      pushedTo: { ...tPos },
      wallCollision: tile === "WALL",
    };
  }

  if (targetKind === "MASTER") {
    target.pos = { ...cand };
  } else {
    target.servantPos = { ...cand };
  }

  return {
    pushed: true,
    pushedTo: cand,
    wallCollision: false,
  };
}

export interface LancelotLamppostAttackResult {
  executed: boolean;
  hit: boolean;
  evaded: boolean;
  damage: number;
  crit: boolean;
  reactionResolution?: ReactionResolutionRecord;
  events: TurnLogEvent[];
  reason?: string;
}

/**
 * Knight of Owner (LAMPPOST): Range 5 AIM ranged attack dealing Physical 40 + 14% AIM
 * with Ranged Evasion (`1d100 < Target AGI`).
 */
export function resolveLancelotLamppostAttack(params: {
  map: SectorMapData;
  attacker: CombatPlayerState;
  target: CombatPlayerState;
  targetKind: CombatActorKind;
  runtime: LancelotRuntimeState;
  targetServantEffStats?: ServantStats;
  preTargetPos?: GridCoord;
  targetedTile?: GridCoord;
  boundedFields?: ReadonlyArray<AuthoritativeBoundedField>;
  blockedDoors?: ReadonlySet<string>;
  smokeTiles?: ReadonlySet<string>;
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>;
  turnNumber: number;
  rngMode?: DeterministicRngMode;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
}): LancelotLamppostAttackResult {
  const {
    map,
    attacker,
    target,
    targetKind,
    runtime,
    targetServantEffStats,
    preTargetPos,
    targetedTile,
    boundedFields = [],
    blockedDoors,
    smokeTiles,
    ionioiArenas,
    turnNumber,
    rngMode = "NORMAL",
    reactionCheckMode = "NORMAL",
    rng = Math.random,
  } = params;

  if (
    attacker.servantId !== "lancelot" ||
    !attacker.servantMaterialized ||
    runtime.knightOfOwnerMode !== "LAMPPOST" ||
    runtime.knightOfOwnerTurns <= 0
  ) {
    return {
      executed: false,
      hit: false,
      evaded: false,
      damage: 0,
      crit: false,
      events: [],
      reason: "Knight of Owner (Lamppost) is not active.",
    };
  }

  const actorPos = attacker.servantPos;
  const tPos = targetKind === "MASTER" ? target.pos : target.servantPos;
  if (isInsideChurchBuilding(map, actorPos) || isInsideChurchBuilding(map, tPos)) {
    return {
      executed: false,
      hit: false,
      evaded: false,
      damage: 0,
      crit: false,
      events: [],
      reason: "Combat is disabled inside the Church.",
    };
  }

  const targetMovedOutOfTile = Boolean(
    preTargetPos &&
      (preTargetPos.x !== tPos.x || preTargetPos.y !== tPos.y || preTargetPos.z !== tPos.z) &&
      (!targetedTile ||
        (preTargetPos.x === targetedTile.x &&
          preTargetPos.y === targetedTile.y &&
          preTargetPos.z === targetedTile.z)),
  );
  const checkPos = targetMovedOutOfTile && preTargetPos ? preTargetPos : tPos;
  const dist = Math.hypot(checkPos.x - actorPos.x, checkPos.y - actorPos.y);

  if (
    dist > KNIGHT_OF_OWNER_LAMPPOST_RANGE + 0.5 ||
    !canObserverSeeLayer(actorPos.z, checkPos.z) ||
    isUnitProtectedByBoundedField(map, boundedFields, attacker.playerId, actorPos, checkPos) ||
    !hasLineOfSight(map, actorPos, checkPos, blockedDoors, smokeTiles, 0, ionioiArenas).visible
  ) {
    return {
      executed: false,
      hit: false,
      evaded: false,
      damage: 0,
      crit: false,
      events: [],
      reason: "Lamppost target out of Range 5 or blocked by LOS.",
    };
  }

  attacker.combatCooldownTurns = 2;
  target.combatCooldownTurns = 2;

  let reactionResolution: ReactionResolutionRecord | undefined;
  let forceHitFromEvasionFail = false;

  if (targetMovedOutOfTile && !target.isSleeping) {
    const threshold =
      targetKind === "MASTER"
        ? getMasterDefLocal(target.masterId).stats.agi
        : Math.round(
            (targetServantEffStats?.agi ?? getServantDefLocal(target.servantId).stats.agi) / 10,
          );
    const check = rollReactionAttributeCheck(threshold, reactionCheckMode, rng);
    if (check.passed) {
      reactionResolution = {
        id: `react_${turnNumber}_${attacker.playerId}_lamppost_${target.playerId}`,
        turnNumber,
        kind: "RANGED_EVADE_PASS",
        attackerPlayerId: attacker.playerId,
        attackerKind: "SERVANT",
        targetPlayerId: target.playerId,
        targetKind,
        skillLabel: "Knight of Owner (Lamppost)",
        redactedSkillLabel: "Ranged Weapon Strike",
        roll: check.roll,
        targetAgiThreshold: check.threshold,
        passed: true,
        damage: 0,
      };
      return {
        executed: true,
        hit: false,
        evaded: true,
        damage: 0,
        crit: false,
        reactionResolution,
        events: [
          {
            phase: 4,
            visibility: "INVOLVED_OR_LOS",
            kind: "REACTION_CHECK",
            reactionKind: "RANGED_EVADE_PASS",
            actorPlayerId: attacker.playerId,
            actorKind: "SERVANT",
            targetPlayerId: target.playerId,
            targetKind,
            pos: actorPos,
            targetPos: tPos,
            skillLabel: "Knight of Owner (Lamppost)",
            redactedSkillLabel: "Ranged Weapon Strike",
            roll: check.roll,
            threshold: check.threshold,
            passed: true,
            damage: 0,
          },
        ],
      };
    }
    forceHitFromEvasionFail = true;
    reactionResolution = {
      id: `react_${turnNumber}_${attacker.playerId}_lamppost_${target.playerId}`,
      turnNumber,
      kind: "RANGED_EVADE_FAIL",
      attackerPlayerId: attacker.playerId,
      attackerKind: "SERVANT",
      targetPlayerId: target.playerId,
      targetKind,
      skillLabel: "Knight of Owner (Lamppost)",
      redactedSkillLabel: "Ranged Weapon Strike",
      roll: check.roll,
      targetAgiThreshold: check.threshold,
      passed: false,
    };
  }

  const { effStats, derived } = getLancelotEffectiveStats(attacker);
  const tMasterDef = getMasterDefLocal(target.masterId);
  const tMasterDerived = computeMasterDerived(tMasterDef.stats, tMasterDef.passiveFlags);
  const tServantDef = getServantDefLocal(target.servantId);
  const tServantDerived = computeServantDerived(
    targetServantEffStats ?? tServantDef.stats,
    tServantDef,
  );

  const targetDodge = targetKind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
  const finalHit = target.isSleeping
    ? 100
    : computeHitChance(derived.hitRanged, targetDodge, 0);
  const hit =
    forceHitFromEvasionFail ||
    target.isSleeping ||
    rngMode === "FORCE_HIT" ||
    rngMode === "FORCE_CRIT" ||
    (rngMode !== "FORCE_MISS" && rng() * 100 <= finalHit);

  if (!hit) {
    return {
      executed: true,
      hit: false,
      evaded: false,
      damage: 0,
      crit: false,
      ...(reactionResolution ? { reactionResolution } : {}),
      events: [],
    };
  }

  const crit =
    !target.isSleeping &&
    (rngMode === "FORCE_CRIT" ||
      (rngMode === "NORMAL" && rng() * 100 <= derived.critAndCcResist));

  const madActive = hasNamedStatus(attacker.servantStatuses, LANCELOT_MAD_ENHANCEMENT_STATUS);
  const baseRaw = Math.round(40 + effStats.aim * 0.14);
  const rawDamage = Math.round(
    baseRaw *
      getLancelotOutgoingDamageMultiplier({
        madEnhancementActive: madActive,
        knightOfOwnerMode: runtime.knightOfOwnerMode,
        isMelee: false,
      }),
  );
  const endRed =
    targetKind === "MASTER"
      ? tMasterDerived.endDamageReduction
      : tServantDerived.endDamageReduction;
  const damage = computeFinalDamage({
    rawDamage,
    critMult: target.isSleeping ? 2 : crit ? 1.5 : 1,
    targetEndReductionPct: endRed,
  });

  if (targetKind === "MASTER") {
    const res = applyShieldAndHpDamage(target.hp, target.shield, damage);
    target.hp = res.nextHp;
    target.shield = res.nextShield;
  } else {
    const res = applyShieldAndHpDamage(target.servantHp, target.servantShield, damage);
    target.servantHp = res.nextHp;
    target.servantShield = res.nextShield;
  }

  activateOrRefreshMadEnhancement(attacker, turnNumber);
  if (reactionResolution) {
    reactionResolution.hit = true;
    reactionResolution.damage = damage;
    reactionResolution.crit = crit;
  }

  return {
    executed: true,
    hit: true,
    evaded: false,
    damage,
    crit,
    ...(reactionResolution ? { reactionResolution } : {}),
    events: [
      {
        phase: 4,
        visibility: "INVOLVED_OR_LOS",
        kind: "ATTACK_HIT",
        actorPlayerId: attacker.playerId,
        actorKind: "SERVANT",
        targetPlayerId: target.playerId,
        targetKind,
        pos: actorPos,
        targetPos: tPos,
        skillLabel: "Knight of Owner (Lamppost)",
        redactedSkillLabel: "Ranged Weapon Strike",
        damage,
        crit,
        hitPct: finalHit,
      },
    ],
  };
}

/**
 * SKILL_2: For Someone's Glory (Passive) — slows enemy Servant Notebook speed
 * against Lancelot by 20% (0.80x) unless Arondight is active.
 */
export function getLancelotNotebookSpeedMultiplier(arondightActive: boolean): number {
  return arondightActive ? 1.0 : FOR_SOMEONES_GLORY_NOTEBOOK_MULT;
}

export function applyForSomeonesGloryNotebookSlow(
  servantDelta: number,
  arondightActive: boolean,
): number {
  if (servantDelta <= 0) return servantDelta;
  return Math.round(servantDelta * getLancelotNotebookSpeedMultiplier(arondightActive));
}

export interface RelentlessFuryResult {
  ok: boolean;
  ignoresZoc: boolean;
  ignoresMovementSlows: boolean;
  damageReductionPct: number;
  reason?: string;
}

/**
 * SKILL_3: Relentless Fury — Phase 2, 55 Mana, CD 4t, 1t.
 * Ignores ZoC & movement slows this turn and grants -25% incoming damage.
 */
export function resolveLancelotRelentlessFury(
  player: CombatPlayerState,
): RelentlessFuryResult {
  const spec = LANCELOT_SKILL_SPECS.SKILL_3;
  if (player.servantId !== "lancelot" || !player.servantMaterialized) {
    return {
      ok: false,
      ignoresZoc: false,
      ignoresMovementSlows: false,
      damageReductionPct: 0,
      reason: "Lancelot must be materialized.",
    };
  }
  if ((player.servantCooldowns["SKILL_3"] ?? 0) > 0 || player.servantMana < spec.manaCost) {
    return {
      ok: false,
      ignoresZoc: false,
      ignoresMovementSlows: false,
      damageReductionPct: 0,
      reason: "Relentless Fury unavailable.",
    };
  }

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["SKILL_3"] = spec.cooldown;
  upsertNamedStatus(player.servantStatuses, LANCELOT_RELENTLESS_FURY_STATUS, 1);

  return {
    ok: true,
    ignoresZoc: true,
    ignoresMovementSlows: true,
    damageReductionPct: RELENTLESS_FURY_REDUCTION_PCT,
  };
}

export interface CrushingBlowResult {
  executed: boolean;
  hit: boolean;
  damage: number;
  crit: boolean;
  stunnedApplied: boolean;
  boundedFieldDamage?: number;
  alerts: PersonalAlertRecord[];
  events: TurnLogEvent[];
  reason?: string;
}

/**
 * SKILL_4: Crushing Blow — Phase 4, Range 1, 65 Mana, CD 4t.
 * Physical 70 + 18% STR, 2.5x vs Bounded Fields, inflicts STUNNED 1 turn.
 */
export function resolveLancelotCrushingBlow(params: {
  map: SectorMapData;
  attacker: CombatPlayerState;
  target?: CombatPlayerState;
  targetKind?: CombatActorKind;
  targetBoundedField?: AuthoritativeBoundedField;
  runtime?: LancelotRuntimeState;
  targetServantEffStats?: ServantStats;
  boundedFields?: ReadonlyArray<AuthoritativeBoundedField>;
  blockedDoors?: ReadonlySet<string>;
  smokeTiles?: ReadonlySet<string>;
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>;
  turnNumber: number;
  rngMode?: DeterministicRngMode;
  rng?: () => number;
}): CrushingBlowResult {
  const {
    map,
    attacker,
    target,
    targetKind = "SERVANT",
    targetBoundedField,
    runtime,
    targetServantEffStats,
    boundedFields = [],
    blockedDoors,
    smokeTiles,
    ionioiArenas,
    turnNumber,
    rngMode = "NORMAL",
    rng = Math.random,
  } = params;

  const spec = LANCELOT_SKILL_SPECS.SKILL_4;
  if (attacker.servantId !== "lancelot" || !attacker.servantMaterialized) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      stunnedApplied: false,
      alerts: [],
      events: [],
      reason: "Lancelot must be materialized.",
    };
  }
  if ((attacker.servantCooldowns["SKILL_4"] ?? 0) > 0 || attacker.servantMana < spec.manaCost) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      stunnedApplied: false,
      alerts: [],
      events: [],
      reason: "Crushing Blow unavailable.",
    };
  }

  const actorPos = attacker.servantPos;
  const { effStats, derived } = getLancelotEffectiveStats(attacker);
  const madActive = hasNamedStatus(attacker.servantStatuses, LANCELOT_MAD_ENHANCEMENT_STATUS);
  const outMult = getLancelotOutgoingDamageMultiplier({
    madEnhancementActive: madActive,
    knightOfOwnerMode: runtime?.knightOfOwnerMode ?? null,
    isMelee: true,
  });
  const baseRaw = Math.round((70 + effStats.str * 0.18) * outMult);

  if (targetBoundedField) {
    if (
      targetBoundedField.status !== "ACTIVE" ||
      targetBoundedField.ownerPlayerId === attacker.playerId
    ) {
      return {
        executed: false,
        hit: false,
        damage: 0,
        crit: false,
        stunnedApplied: false,
        alerts: [],
        events: [],
        reason: "Invalid Bounded Field target.",
      };
    }
    attacker.servantMana -= spec.manaCost;
    attacker.servantCooldowns["SKILL_4"] = spec.cooldown;
    attacker.combatCooldownTurns = 2;

    const bfMult = getBoundedFieldDamageMultiplier("SERVANT", "lancelot", "SKILL_4");
    const bfDmg = Math.max(1, Math.round(baseRaw * bfMult));
    targetBoundedField.hp = Math.max(0, targetBoundedField.hp - bfDmg);
    activateOrRefreshMadEnhancement(attacker, turnNumber);

    return {
      executed: true,
      hit: true,
      damage: bfDmg,
      crit: false,
      stunnedApplied: false,
      boundedFieldDamage: bfDmg,
      alerts: [],
      events: [
        {
          phase: 4,
          visibility: "INVOLVED_OR_LOS",
          kind: "RAW_PRIVATE",
          actorPlayerId: attacker.playerId,
          actorKind: "SERVANT",
          pos: actorPos,
          skillLabel: spec.name,
          damage: bfDmg,
          detailText: `Crushing Blow struck Bounded Field for ${bfDmg} dmg (${bfMult}x).`,
        },
      ],
    };
  }

  if (!target) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      stunnedApplied: false,
      alerts: [],
      events: [],
      reason: "No target specified.",
    };
  }

  const tPos = targetKind === "MASTER" ? target.pos : target.servantPos;
  if (isInsideChurchBuilding(map, actorPos) || isInsideChurchBuilding(map, tPos)) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      stunnedApplied: false,
      alerts: [],
      events: [],
      reason: "Combat is disabled inside the Church.",
    };
  }

  const dist = Math.hypot(tPos.x - actorPos.x, tPos.y - actorPos.y);
  if (
    dist > spec.range + 0.5 ||
    !canObserverSeeLayer(actorPos.z, tPos.z) ||
    isUnitProtectedByBoundedField(map, boundedFields, attacker.playerId, actorPos, tPos) ||
    !hasLineOfSight(map, actorPos, tPos, blockedDoors, smokeTiles, 0, ionioiArenas).visible
  ) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      stunnedApplied: false,
      alerts: [],
      events: [],
      reason: "Crushing Blow target out of Range 1 or blocked.",
    };
  }

  attacker.servantMana -= spec.manaCost;
  attacker.servantCooldowns["SKILL_4"] = spec.cooldown;
  attacker.combatCooldownTurns = 2;
  target.combatCooldownTurns = 2;

  const tMasterDef = getMasterDefLocal(target.masterId);
  const tMasterDerived = computeMasterDerived(tMasterDef.stats, tMasterDef.passiveFlags);
  const tServantDef = getServantDefLocal(target.servantId);
  const tServantDerived = computeServantDerived(
    targetServantEffStats ?? tServantDef.stats,
    tServantDef,
  );

  const targetDodge = targetKind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
  const finalHit = target.isSleeping
    ? 100
    : computeHitChance(derived.hitMelee, targetDodge, 0);
  const hit =
    target.isSleeping ||
    rngMode === "FORCE_HIT" ||
    rngMode === "FORCE_CRIT" ||
    (rngMode !== "FORCE_MISS" && rng() * 100 <= finalHit);

  if (!hit) {
    return {
      executed: true,
      hit: false,
      damage: 0,
      crit: false,
      stunnedApplied: false,
      alerts: [],
      events: [
        {
          phase: 4,
          visibility: "INVOLVED_OR_LOS",
          kind: "ATTACK_MISS",
          actorPlayerId: attacker.playerId,
          actorKind: "SERVANT",
          targetPlayerId: target.playerId,
          targetKind,
          pos: actorPos,
          targetPos: tPos,
          skillLabel: spec.name,
          redactedSkillLabel: "Crushing Melee Blow",
          hitPct: finalHit,
        },
      ],
    };
  }

  const crit =
    !target.isSleeping &&
    (rngMode === "FORCE_CRIT" ||
      (rngMode === "NORMAL" && rng() * 100 <= derived.critAndCcResist));
  const endRed =
    targetKind === "MASTER"
      ? tMasterDerived.endDamageReduction
      : tServantDerived.endDamageReduction;
  const damage = computeFinalDamage({
    rawDamage: baseRaw,
    critMult: target.isSleeping ? 2 : crit ? 1.5 : 1,
    targetEndReductionPct: endRed,
  });

  if (targetKind === "MASTER") {
    const res = applyShieldAndHpDamage(target.hp, target.shield, damage);
    target.hp = res.nextHp;
    target.shield = res.nextShield;
    upsertNamedStatus(target.masterStatuses, LANCELOT_STUNNED_STATUS, CRUSHING_BLOW_STUN_TURNS);
  } else {
    const res = applyShieldAndHpDamage(target.servantHp, target.servantShield, damage);
    target.servantHp = res.nextHp;
    target.servantShield = res.nextShield;
    upsertNamedStatus(target.servantStatuses, LANCELOT_STUNNED_STATUS, CRUSHING_BLOW_STUN_TURNS);
  }

  activateOrRefreshMadEnhancement(attacker, turnNumber);

  const alerts: PersonalAlertRecord[] = [
    {
      id: `alert_${turnNumber}_${target.playerId}_crushing_stun`,
      recipientPlayerId: target.playerId,
      kind: "CRUSHING_STUN" as PersonalAlertRecord["kind"],
      message: `Your ${targetKind.toLowerCase()} was Stunned for ${CRUSHING_BLOW_STUN_TURNS} turn by Crushing Blow!`,
      turnNumber,
    },
  ];

  return {
    executed: true,
    hit: true,
    damage,
    crit,
    stunnedApplied: true,
    alerts,
    events: [
      {
        phase: 4,
        visibility: "INVOLVED_OR_LOS",
        kind: "ATTACK_HIT",
        actorPlayerId: attacker.playerId,
        actorKind: "SERVANT",
        targetPlayerId: target.playerId,
        targetKind,
        pos: actorPos,
        targetPos: tPos,
        skillLabel: spec.name,
        redactedSkillLabel: "Crushing Melee Blow",
        damage,
        crit,
        hitPct: finalHit,
      },
    ],
  };
}

export interface ArondightResult {
  ok: boolean;
  turnsRemaining: number;
  trueNameRevealed: boolean;
  forSomeonesGloryDisabled: boolean;
  effStats: ServantStats;
  reason?: string;
}

/**
 * NP: Arondight — Phase 2, 210 Mana, CD 11t, 3t.
 * Reveals True Name (disables For Someone's Glory while active) and raises
 * STR / END / AGI to 960 (S+) for 3 turns.
 */
export function resolveLancelotArondight(
  player: CombatPlayerState,
): ArondightResult {
  const spec = LANCELOT_SKILL_SPECS.NP;
  if (player.servantId !== "lancelot" || !player.servantMaterialized) {
    return {
      ok: false,
      turnsRemaining: 0,
      trueNameRevealed: false,
      forSomeonesGloryDisabled: false,
      effStats: getLancelotEffectiveStats(player).effStats,
      reason: "Lancelot must be materialized.",
    };
  }
  if ((player.servantCooldowns["NP"] ?? 0) > 0 || player.servantMana < spec.manaCost) {
    return {
      ok: false,
      turnsRemaining: 0,
      trueNameRevealed: false,
      forSomeonesGloryDisabled: false,
      effStats: getLancelotEffectiveStats(player).effStats,
      reason: "Arondight unavailable.",
    };
  }

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["NP"] = spec.cooldown;
  upsertNamedStatus(player.servantStatuses, LANCELOT_ARONDIGHT_STATUS, ARONDIGHT_TURNS);

  const { effStats } = getLancelotEffectiveStats(player, { arondightActive: true });
  return {
    ok: true,
    turnsRemaining: ARONDIGHT_TURNS,
    trueNameRevealed: true,
    forSomeonesGloryDisabled: effStats.str >= ARONDIGHT_STAT_VALUE,
    effStats,
  };
}
