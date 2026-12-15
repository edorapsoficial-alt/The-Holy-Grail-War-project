import servantsJson from "../../data/servants/fate_zero.json";
import mastersJson from "../../data/masters/fate_zero.json";
import { getSectorAt } from "../../data/maps/cityMap.js";
import { getBuildingAt, isTileWalkable } from "../../data/maps/mvpSector.js";
import type {
  MasterDefinition,
  ServantClass,
  ServantDefinition,
  ServantStats,
} from "../../types/characters.js";
import type { GridCoord, SectorMapData } from "../../types/map.js";
import type { ServantVisualState } from "../fogOfKnowledge.js";
import {
  isPlayerAllowedThroughBoundedField,
  isPosInsideBuildingInterior,
  type AuthoritativeBoundedField,
} from "../boundedFields.js";
import type {
  ActiveStatus,
  CombatActorKind,
  CombatPlayerState,
  DeterministicRngMode,
  NotebookDeltaRecord,
  PersonalAlertRecord,
  ReactionResolutionRecord,
  TurnLogEvent,
} from "../effectRunner.js";
import {
  clamp,
  computeFinalDamage,
  computeHitChance,
  computeInvestigatePeopleTarget,
  computeMasterDerived,
  computeServantDerived,
  rollReactionAttributeCheck,
  type DeterministicReactionCheckMode,
} from "../formulas.js";
import { isInsideChurchBuilding } from "../sleepAndSeals.js";
import { canObserverSeeLayer, hasLineOfSight, tileKey } from "../visibility.js";
import {
  HASSAN_PRESENCE_CONCEALMENT_RADIUS,
  HASSAN_RECON_CLONE_STATS,
  HASSAN_RECON_INVESTIGATE_MULT,
  HASSAN_RECON_MAX_ACTIVE,
  ZABANIYA_CLONE_COUNT,
  ZABANIYA_CLONE_REAL_HP,
  ZABANIYA_CLONE_TURNS,
  ZABANIYA_SUMMON_RADIUS,
  type IonioiArenaRecord,
  type SummonedUnitRecord,
  type VisibleSummonedUnit,
} from "./types.js";

const SERVANTS_DATA = servantsJson as ServantDefinition[];
const MASTERS_DATA = mastersJson as MasterDefinition[];

export const HASSAN_PRESENCE_CONCEALMENT_MAX_DIST =
  HASSAN_PRESENCE_CONCEALMENT_RADIUS + 0.5;

export interface HassanSkillSpec {
  slot: "SKILL_1" | "SKILL_2" | "SKILL_3" | "SKILL_4" | "NP";
  name: string;
  phase: 2 | 4;
  range: number;
  aoeRadius: number;
  manaCost: number;
  cooldown: number;
  damageType?: "PHYSICAL" | "MAGICAL";
}

export const HASSAN_SKILL_SPECS: Record<HassanSkillSpec["slot"], HassanSkillSpec> = {
  SKILL_1: {
    slot: "SKILL_1",
    name: "Split Persona (Recon)",
    phase: 2,
    range: 2,
    aoeRadius: 0,
    manaCost: 40,
    cooldown: 4,
  },
  SKILL_2: {
    slot: "SKILL_2",
    name: "Shadow Daggers",
    phase: 4,
    range: 4,
    aoeRadius: 0,
    manaCost: 30,
    cooldown: 2,
    damageType: "PHYSICAL",
  },
  SKILL_3: {
    slot: "SKILL_3",
    name: "Body Swap",
    phase: 2,
    range: 0,
    aoeRadius: 0,
    manaCost: 45,
    cooldown: 5,
  },
  SKILL_4: {
    slot: "SKILL_4",
    name: "Throat Strike",
    phase: 4,
    range: 1,
    aoeRadius: 0,
    manaCost: 65,
    cooldown: 4,
    damageType: "PHYSICAL",
  },
  NP: {
    slot: "NP",
    name: "Zabaniya: Delusional Illusion",
    phase: 2,
    range: ZABANIYA_SUMMON_RADIUS,
    aoeRadius: ZABANIYA_SUMMON_RADIUS,
    manaCost: 220,
    cooldown: 11,
  },
};

export type PresenceConcealmentReason =
  | "PRESENCE_CONCEALMENT"
  | "WITHIN_RADIUS_2"
  | "MERCURY_SENSOR"
  | "REVEALED_STATUS"
  | "STEALTH_BROKEN"
  | "NO_LOS";

export interface HassanVisibilityEvaluation {
  visible: boolean;
  reason: PresenceConcealmentReason;
  withinRevealRadius: boolean;
  detectedBySensor: boolean;
  revealedByStatus: boolean;
}

/**
 * Evaluates Presence Concealment (A+):
 * Hassan is invisible outside radius 2 (`dist > 2.5`) while stealth is active,
 * unless detected by Mercury Sensors or a REVEALED status.
 */
export function evaluateHassanPresenceConcealmentVisibility(params: {
  hassanPos: GridCoord;
  presenceConcealed: boolean;
  viewerPositions: ReadonlyArray<GridCoord>;
  viewerHasLos: boolean;
  detectedBySensor?: boolean;
  revealedByStatus?: boolean;
}): HassanVisibilityEvaluation {
  const detectedBySensor = Boolean(params.detectedBySensor);
  const revealedByStatus = Boolean(params.revealedByStatus);

  if (detectedBySensor) {
    return {
      visible: true,
      reason: "MERCURY_SENSOR",
      withinRevealRadius: false,
      detectedBySensor: true,
      revealedByStatus,
    };
  }
  if (revealedByStatus) {
    return {
      visible: true,
      reason: "REVEALED_STATUS",
      withinRevealRadius: false,
      detectedBySensor: false,
      revealedByStatus: true,
    };
  }
  if (!params.viewerHasLos) {
    return {
      visible: false,
      reason: "NO_LOS",
      withinRevealRadius: false,
      detectedBySensor: false,
      revealedByStatus: false,
    };
  }
  if (!params.presenceConcealed) {
    return {
      visible: true,
      reason: "STEALTH_BROKEN",
      withinRevealRadius: false,
      detectedBySensor: false,
      revealedByStatus: false,
    };
  }

  const withinRevealRadius = params.viewerPositions.some(
    (vp) =>
      canObserverSeeLayer(vp.z, params.hassanPos.z) &&
      Math.hypot(params.hassanPos.x - vp.x, params.hassanPos.y - vp.y) <=
        HASSAN_PRESENCE_CONCEALMENT_MAX_DIST,
  );

  return {
    visible: withinRevealRadius,
    reason: withinRevealRadius ? "WITHIN_RADIUS_2" : "PRESENCE_CONCEALMENT",
    withinRevealRadius,
    detectedBySensor: false,
    revealedByStatus: false,
  };
}

/**
 * Validates Hassan's Presence Concealment (A+) zero-extra-cost Rooftop climb
 * between Ground/2F (`z = 0 | 1`) and Rooftop (`z = 2`).
 */
export function isValidHassanRooftopClimb(
  map: SectorMapData,
  from: GridCoord,
  to: GridCoord,
  maxHorizDist = 2.0,
): boolean {
  if (!isTileWalkable(map, from.x, from.y, from.z)) return false;
  if (!isTileWalkable(map, to.x, to.y, to.z)) return false;
  const climbingUp = (from.z === 0 || from.z === 1) && to.z === 2;
  const climbingDown = from.z === 2 && (to.z === 0 || to.z === 1);
  if (!climbingUp && !climbingDown) return false;
  return Math.hypot(to.x - from.x, to.y - from.y) <= maxHorizDist + 0.001;
}

export interface HassanRooftopClimbResult {
  ok: boolean;
  nextPos: GridCoord;
  extraMoveCost: number;
  reason?: string;
}

/**
 * Resolves Hassan climbing to/from a Rooftop (Layer 2) at 0 extra movement cost.
 */
export function resolveHassanRooftopClimb(
  map: SectorMapData,
  player: CombatPlayerState,
  targetTile: GridCoord,
  maxHorizDist = 2.0,
): HassanRooftopClimbResult {
  if (player.servantId !== "hassan" || !player.servantMaterialized) {
    return {
      ok: false,
      nextPos: { ...player.servantPos },
      extraMoveCost: 0,
      reason: "Hassan must be materialized to climb rooftops.",
    };
  }
  if (!isValidHassanRooftopClimb(map, player.servantPos, targetTile, maxHorizDist)) {
    return {
      ok: false,
      nextPos: { ...player.servantPos },
      extraMoveCost: 0,
      reason: "Target tile is not a valid rooftop climb transition.",
    };
  }
  player.servantPos = { ...targetTile };
  return {
    ok: true,
    nextPos: { ...targetTile },
    extraMoveCost: 0,
  };
}

/**
 * Computes Hassan's Presence Concealment state at the end of a turn.
 * Firing Shadow Daggers from a Rooftop (`z === 2`) preserves stealth.
 */
export function updateHassanPresenceConcealmentAfterTurn(params: {
  attackedThisTurn: boolean;
  usedShadowDaggersFromRooftop: boolean;
  revealedStatusActive: boolean;
}): boolean {
  if (params.revealedStatusActive) return false;
  if (params.attackedThisTurn && !params.usedShadowDaggersFromRooftop) {
    return false;
  }
  return true;
}

/**
 * Hassan clones (`immuneToTether: true`) incur 0 Tether Mana penalty regardless of distance.
 */
export function computeHassanCloneTetherUpkeep(
  clone: Pick<SummonedUnitRecord, "immuneToTether">,
): number {
  return clone.immuneToTether ? 0 : 10;
}

/**
 * Projects a Hassan clone for client UI snapshots.
 * Enemies NEVER receive `realHp` and instead see Hassan's true current `servantHp / servantHpMax`.
 */
export function projectHassanCloneForViewer(
  clone: SummonedUnitRecord,
  ownerServantHp: number,
  ownerServantHpMax: number,
  isOwn: boolean,
  ownerSlotIndex?: number,
  ownerFog?: {
    visualState: ServantVisualState;
    servantClass: ServantClass;
    trueName: string;
    showHp: boolean;
  },
): VisibleSummonedUnit {
  const spoofed = clone.spoofOwnerHp;
  const includeHp = isOwn || !spoofed || (ownerFog ? ownerFog.showHp : true);
  const hp = spoofed ? ownerServantHp : clone.hp;
  const hpMax = spoofed ? ownerServantHpMax : clone.hpMax;
  const visualState = !isOwn && spoofed && ownerFog ? ownerFog.visualState : undefined;
  return {
    publicEntityId: clone.publicEntityId,
    isOwn,
    ...(ownerSlotIndex !== undefined ? { ownerSlotIndex } : {}),
    kind: clone.kind,
    pos: { ...clone.pos },
    ...(includeHp ? { hp, hpMax } : {}),
    ...(isOwn ? { realHp: clone.hp } : {}),
    ...(spoofed ? { spoofOwnerHp: true } : {}),
    ...(visualState ? { visualState } : {}),
    ...(visualState === "CLASS" || visualState === "REVEALED"
      ? { servantClass: ownerFog!.servantClass }
      : {}),
    ...(visualState === "REVEALED" ? { trueName: ownerFog!.trueName } : {}),
    canAttack: clone.canAttack,
    canInvestigate: clone.canInvestigate,
    footprintRadius: clone.footprintRadius,
    turnsRemaining: clone.turnsRemaining,
  };
}

/**
 * Applies damage to a Hassan clone (Real HP: 1 — dies to any hit >= 1).
 */
export function applyDamageToHassanClone(
  clone: SummonedUnitRecord,
  damage: number,
): { destroyed: boolean; hpRemaining: number } {
  if (damage <= 0 || clone.hp <= 0) {
    return { destroyed: clone.hp <= 0, hpRemaining: clone.hp };
  }
  clone.hp = Math.max(0, clone.hp - damage);
  return { destroyed: clone.hp <= 0, hpRemaining: clone.hp };
}

function getHassanDef(): ServantDefinition {
  return SERVANTS_DATA.find((s) => s.id === "hassan") ?? SERVANTS_DATA[0];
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

function getTargetNormalizedAgi(
  target: CombatPlayerState,
  targetKind: CombatActorKind,
  targetServantEffStats?: ServantStats,
): number {
  if (targetKind === "MASTER") {
    return getMasterDefLocal(target.masterId).stats.agi;
  }
  const agi = targetServantEffStats?.agi ?? getServantDefLocal(target.servantId).stats.agi;
  return Math.round(agi / 10);
}

function getServantDefLocal(servantId: string): ServantDefinition {
  return SERVANTS_DATA.find((s) => s.id === servantId) ?? SERVANTS_DATA[0];
}

function applyShieldAndHpDamage(
  hp: number,
  shield: number,
  damage: number,
): { nextHp: number; nextShield: number; absorbed: number; hpDamage: number } {
  const absorbed = Math.min(Math.max(0, shield), damage);
  const nextShield = Math.max(0, shield - absorbed);
  const hpDamage = Math.max(0, damage - absorbed);
  const nextHp = Math.max(0, hp - hpDamage);
  return { nextHp, nextShield, absorbed, hpDamage };
}

function buildReactionRecord(params: {
  id: string;
  turnNumber: number;
  passed: boolean;
  attackerPlayerId: string;
  targetPlayerId: string;
  targetKind: CombatActorKind;
  skillLabel: string;
  redactedSkillLabel: string;
  roll: number;
  threshold: number;
  hit?: boolean;
  damage?: number;
  crit?: boolean;
}): ReactionResolutionRecord {
  return {
    id: params.id,
    turnNumber: params.turnNumber,
    kind: params.passed ? "RANGED_EVADE_PASS" : "RANGED_EVADE_FAIL",
    attackerPlayerId: params.attackerPlayerId,
    attackerKind: "SERVANT",
    targetPlayerId: params.targetPlayerId,
    targetKind: params.targetKind,
    skillLabel: params.skillLabel,
    redactedSkillLabel: params.redactedSkillLabel,
    roll: params.roll,
    targetAgiThreshold: params.threshold,
    passed: params.passed,
    ...(params.hit !== undefined ? { hit: params.hit } : {}),
    ...(params.damage !== undefined ? { damage: params.damage } : {}),
    ...(params.crit !== undefined ? { crit: params.crit } : {}),
  };
}

export interface HassanSplitPersonaResult {
  ok: boolean;
  clone?: SummonedUnitRecord;
  alerts: PersonalAlertRecord[];
  reason?: string;
}

/**
 * SKILL_1: Split Persona (Recon) — Phase 2, Range 2, 40 Mana, CD 4t, max 1 active.
 * Spawns a HASSAN_RECON_CLONE (Mov 7, Real HP: 1, cannot attack, immuneToTether,
 * canInvestigate with 0.90x multiplier, spoofOwnerHp: true).
 */
export function resolveHassanSplitPersona(params: {
  map: SectorMapData;
  player: CombatPlayerState;
  targetTile: GridCoord;
  activeSummons: SummonedUnitRecord[];
  turnNumber: number;
  occupiedKeys?: ReadonlySet<string>;
}): HassanSplitPersonaResult {
  const { map, player, targetTile, activeSummons, turnNumber, occupiedKeys } = params;
  const spec = HASSAN_SKILL_SPECS.SKILL_1;

  if (player.servantId !== "hassan" || !player.servantMaterialized) {
    return { ok: false, alerts: [], reason: "Hassan must be materialized." };
  }
  if ((player.servantCooldowns["SKILL_1"] ?? 0) > 0) {
    return { ok: false, alerts: [], reason: "Split Persona is on cooldown." };
  }
  if (player.servantMana < spec.manaCost) {
    return { ok: false, alerts: [], reason: "Insufficient Servant Mana." };
  }

  const activeReconCount = activeSummons.filter(
    (s) =>
      s.ownerPlayerId === player.playerId &&
      s.kind === "HASSAN_RECON_CLONE" &&
      s.hp > 0 &&
      s.turnsRemaining > 0,
  ).length;
  if (activeReconCount >= HASSAN_RECON_MAX_ACTIVE) {
    return {
      ok: false,
      alerts: [],
      reason: `Maximum ${HASSAN_RECON_MAX_ACTIVE} active Recon Clone allowed.`,
    };
  }

  const dist = Math.hypot(
    targetTile.x - player.servantPos.x,
    targetTile.y - player.servantPos.y,
  );
  if (dist > spec.range + 0.5 || !canObserverSeeLayer(player.servantPos.z, targetTile.z)) {
    return { ok: false, alerts: [], reason: "Target tile is out of Range 2." };
  }
  if (!isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z)) {
    return { ok: false, alerts: [], reason: "Target tile is not walkable." };
  }
  if (isInsideChurchBuilding(map, targetTile)) {
    return { ok: false, alerts: [], reason: "Cannot summon inside the Church." };
  }
  if (occupiedKeys?.has(tileKey(targetTile.x, targetTile.y, targetTile.z))) {
    return { ok: false, alerts: [], reason: "Target tile is occupied." };
  }

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["SKILL_1"] = spec.cooldown;

  const cloneId = `hassan_recon_${turnNumber}_${player.playerId}_${activeSummons.length + 1}`;
  const clone: SummonedUnitRecord = {
    id: cloneId,
    publicEntityId: `summon_${cloneId}`,
    ownerPlayerId: player.playerId,
    kind: "HASSAN_RECON_CLONE",
    pos: { ...targetTile },
    hp: HASSAN_RECON_CLONE_STATS.hpMax,
    hpMax: HASSAN_RECON_CLONE_STATS.hpMax,
    dodgePct: HASSAN_RECON_CLONE_STATS.dodgePct,
    hitPct: HASSAN_RECON_CLONE_STATS.hitPct,
    damage: HASSAN_RECON_CLONE_STATS.damage,
    damageType: HASSAN_RECON_CLONE_STATS.damageType,
    range: HASSAN_RECON_CLONE_STATS.range,
    mov: HASSAN_RECON_CLONE_STATS.mov,
    aoeRadius: HASSAN_RECON_CLONE_STATS.aoeRadius,
    footprintRadius: HASSAN_RECON_CLONE_STATS.footprintRadius,
    turnsRemaining: HASSAN_RECON_CLONE_STATS.turnsRemaining,
    appliesZoc: HASSAN_RECON_CLONE_STATS.appliesZoc,
    canAttack: HASSAN_RECON_CLONE_STATS.canAttack,
    canInvestigate: HASSAN_RECON_CLONE_STATS.canInvestigate,
    immuneToTether: HASSAN_RECON_CLONE_STATS.immuneToTether,
    spoofOwnerHp: HASSAN_RECON_CLONE_STATS.spoofOwnerHp,
    pendingMovePath: [],
    pendingAction: null,
  };

  activeSummons.push(clone);

  const alerts: PersonalAlertRecord[] = [
    {
      id: `alert_${turnNumber}_${player.playerId}_hassan_recon`,
      recipientPlayerId: player.playerId,
      kind: "SUMMON_UPDATE" as PersonalAlertRecord["kind"],
      message: `Split Persona deployed a Recon Clone at (${targetTile.x},${targetTile.y},z=${targetTile.z}) [Zero Tether upkeep · 0.90x Investigate].`,
      turnNumber,
    },
  ];

  return { ok: true, clone, alerts };
}

export interface HassanReconInvestigateResult {
  ok: boolean;
  succeeded: boolean;
  roll: number;
  targetThreshold: number;
  discoveryGain: number;
  investigatedTargetIds: string[];
  notebookDeltas: NotebookDeltaRecord[];
  alerts: PersonalAlertRecord[];
  reason?: string;
}

/**
 * Resolves INVESTIGATE_PEOPLE performed by Hassan's Recon Clone.
 * - Uses `HASSAN_RECON_INVESTIGATE_MULT = 0.90` on Master Notebook gain.
 * - Rolls `1d100 < computeInvestigatePeopleTarget(masterInt, streak)`.
 * - On counter-intel failure, grants rivals in LOS +50 Intel on Hassan's Master
 *   and emits `BEING_WATCHED` ("You are being watched.") identically to Master investigations.
 */
export function resolveHassanReconCloneInvestigate(params: {
  map: SectorMapData;
  owner: CombatPlayerState;
  clone: SummonedUnitRecord;
  allPlayers: ReadonlyArray<CombatPlayerState>;
  boundedFields?: ReadonlyArray<AuthoritativeBoundedField>;
  smokeTiles?: ReadonlySet<string>;
  turnNumber: number;
  investigationRange?: number;
  rngMode?: DeterministicRngMode;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
}): HassanReconInvestigateResult {
  const {
    map,
    owner,
    clone,
    allPlayers,
    boundedFields = [],
    smokeTiles,
    turnNumber,
    investigationRange,
    rngMode = "NORMAL",
    reactionCheckMode = "NORMAL",
    rng = Math.random,
  } = params;

  if (
    clone.ownerPlayerId !== owner.playerId ||
    clone.kind !== "HASSAN_RECON_CLONE" ||
    !clone.canInvestigate ||
    clone.hp <= 0
  ) {
    return {
      ok: false,
      succeeded: false,
      roll: 100,
      targetThreshold: 0,
      discoveryGain: 0,
      investigatedTargetIds: [],
      notebookDeltas: [],
      alerts: [],
      reason: "Unit is not an active Hassan Recon Clone capable of investigating.",
    };
  }

  const mDef = getMasterDefLocal(owner.masterId);
  const masterDerived = computeMasterDerived(mDef.stats, mDef.passiveFlags);
  const streak = owner.investigationStreak ?? 0;
  const target = computeInvestigatePeopleTarget(mDef.stats.int, streak);

  let roll: number;
  if (reactionCheckMode !== "NORMAL") {
    roll = rollReactionAttributeCheck(target, reactionCheckMode, rng).roll;
  } else if (rngMode === "FORCE_HIT" || rngMode === "FORCE_CRIT") {
    roll = target > 0 ? 1 : 100;
  } else if (rngMode === "FORCE_MISS") {
    roll = 100;
  } else {
    roll = Math.floor(rng() * 100) + 1;
  }

  const succeeded = target > 0 && roll < target;
  const discoveryGain = Math.round(
    100 * masterDerived.notebookSpeed * HASSAN_RECON_INVESTIGATE_MULT,
  );

  const blockedDoors = new Set<string>();
  for (const bf of boundedFields) {
    if (bf.status !== "ACTIVE" || bf.ownerPlayerId === owner.playerId) continue;
    if (bf.breachedByPlayerIds.includes(owner.playerId)) continue;
    const b = map.buildings.find((bld) => bld.id === bf.buildingId);
    if (!b) continue;
    for (const d of b.doors) {
      blockedDoors.add(tileKey(d.x, d.y, 0));
    }
  }

  const targetsInRange = allPlayers.filter((other) => {
    if (other.playerId === owner.playerId || other.eliminated) return false;
    if (other.masterStatuses.some((s) => s.kind === "OPTICAL_CLOAK" && s.turnsRemaining > 0)) {
      return false;
    }
    if (investigationRange !== undefined) {
      const dist = Math.hypot(other.pos.x - clone.pos.x, other.pos.y - clone.pos.y);
      if (dist > investigationRange + 0.5) return false;
    }
    return hasLineOfSight(map, clone.pos, other.pos, blockedDoors, smokeTiles).visible;
  });

  const notebookDeltas: NotebookDeltaRecord[] = [];
  const alerts: PersonalAlertRecord[] = [];
  const investigatedTargetIds: string[] = [];

  for (const other of targetsInRange) {
    investigatedTargetIds.push(other.playerId);
    notebookDeltas.push({
      viewerPlayerId: owner.playerId,
      targetPlayerId: other.playerId,
      masterDelta: discoveryGain,
      servantDelta: 0,
      baseDelta: 0,
    });
    if (!succeeded) {
      notebookDeltas.push({
        viewerPlayerId: other.playerId,
        targetPlayerId: owner.playerId,
        masterDelta: 50,
        servantDelta: 0,
        baseDelta: 0,
      });
      alerts.push({
        id: `alert_${turnNumber}_${other.playerId}_watched_recon_${owner.playerId}`,
        recipientPlayerId: other.playerId,
        kind: "BEING_WATCHED",
        message: "You are being watched.",
        turnNumber,
      });
    }
  }

  alerts.push({
    id: `alert_${turnNumber}_${owner.playerId}_recon_inv`,
    recipientPlayerId: owner.playerId,
    kind: succeeded ? "INVESTIGATION_SUCCESS" : "INVESTIGATION_NOTICED",
    message: succeeded
      ? `Recon Clone Investigate People succeeded (Unnoticed · roll ${roll} < ${target}${targetsInRange.length > 0 ? ` · +${Math.round(discoveryGain / 10)}% on ${targetsInRange.length} target(s)` : ""}).`
      : `Recon Clone Investigate People noticed! (roll ${roll} ≥ ${target} · rivals in LOS gained +5% Intel on you).`,
    turnNumber,
  });

  owner.investigationStreak = streak + 1;
  owner.turnsSinceInvestigation = 0;

  return {
    ok: true,
    succeeded,
    roll,
    targetThreshold: target,
    discoveryGain,
    investigatedTargetIds,
    notebookDeltas,
    alerts,
  };
}

export interface HassanShadowDaggersResult {
  executed: boolean;
  hit: boolean;
  evaded: boolean;
  damage: number;
  crit: boolean;
  breaksPresenceConcealment: boolean;
  reactionResolution?: ReactionResolutionRecord;
  events: TurnLogEvent[];
  reason?: string;
}

/**
 * SKILL_2: Shadow Daggers — Phase 4, Range 4 LOS (AIM), 30 Mana, CD 2t.
 * Physical 45 + 12% AIM. Fired from Rooftop (z === 2), preserves Presence Concealment.
 * Honors Ranged Evasion (1d100 < Target AGI) when target moved out of the targeted tile.
 */
export function resolveHassanShadowDaggers(params: {
  map: SectorMapData;
  attacker: CombatPlayerState;
  target: CombatPlayerState;
  targetKind: CombatActorKind;
  hassanEffStats?: ServantStats;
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
}): HassanShadowDaggersResult {
  const {
    map,
    attacker,
    target,
    targetKind,
    hassanEffStats,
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

  const spec = HASSAN_SKILL_SPECS.SKILL_2;
  if (attacker.servantId !== "hassan" || !attacker.servantMaterialized) {
    return {
      executed: false,
      hit: false,
      evaded: false,
      damage: 0,
      crit: false,
      breaksPresenceConcealment: false,
      events: [],
      reason: "Hassan must be materialized.",
    };
  }
  if ((attacker.servantCooldowns["SKILL_2"] ?? 0) > 0 || attacker.servantMana < spec.manaCost) {
    return {
      executed: false,
      hit: false,
      evaded: false,
      damage: 0,
      crit: false,
      breaksPresenceConcealment: false,
      events: [],
      reason: "Shadow Daggers unavailable (cooldown or insufficient Mana).",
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
      breaksPresenceConcealment: false,
      events: [],
      reason: "Combat is disabled inside the Church.",
    };
  }

  const dist = Math.hypot(tPos.x - actorPos.x, tPos.y - actorPos.y);
  const preDist = preTargetPos
    ? Math.hypot(preTargetPos.x - actorPos.x, preTargetPos.y - actorPos.y)
    : dist;
  const targetMovedOutOfTile = Boolean(
    preTargetPos &&
      (preTargetPos.x !== tPos.x || preTargetPos.y !== tPos.y || preTargetPos.z !== tPos.z) &&
      (!targetedTile ||
        (preTargetPos.x === targetedTile.x &&
          preTargetPos.y === targetedTile.y &&
          preTargetPos.z === targetedTile.z)),
  );

  const checkPos = targetMovedOutOfTile && preTargetPos ? preTargetPos : tPos;
  const checkDist = targetMovedOutOfTile ? preDist : dist;
  if (
    checkDist > spec.range + 0.5 ||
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
      breaksPresenceConcealment: false,
      events: [],
      reason: "Shadow Daggers target out of range or blocked by LOS.",
    };
  }

  attacker.servantMana -= spec.manaCost;
  attacker.servantCooldowns["SKILL_2"] = spec.cooldown;
  attacker.combatCooldownTurns = 2;
  target.combatCooldownTurns = 2;

  const firedFromRooftop = actorPos.z === 2;
  const breaksPresenceConcealment = !firedFromRooftop;

  let reactionResolution: ReactionResolutionRecord | undefined;
  let forceHitFromEvasionFail = false;

  if (targetMovedOutOfTile && !target.isSleeping) {
    const threshold = getTargetNormalizedAgi(target, targetKind, targetServantEffStats);
    const check = rollReactionAttributeCheck(threshold, reactionCheckMode, rng);
    if (check.passed) {
      reactionResolution = buildReactionRecord({
        id: `react_${turnNumber}_${attacker.playerId}_shadow_daggers_${target.playerId}`,
        turnNumber,
        passed: true,
        attackerPlayerId: attacker.playerId,
        targetPlayerId: target.playerId,
        targetKind,
        skillLabel: spec.name,
        redactedSkillLabel: "Ranged Dagger Strike",
        roll: check.roll,
        threshold: check.threshold,
        damage: 0,
      });
      return {
        executed: true,
        hit: false,
        evaded: true,
        damage: 0,
        crit: false,
        breaksPresenceConcealment,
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
            skillLabel: spec.name,
            redactedSkillLabel: "Ranged Dagger Strike",
            roll: check.roll,
            threshold: check.threshold,
            passed: true,
            damage: 0,
          },
        ],
      };
    }
    forceHitFromEvasionFail = true;
    reactionResolution = buildReactionRecord({
      id: `react_${turnNumber}_${attacker.playerId}_shadow_daggers_${target.playerId}`,
      turnNumber,
      passed: false,
      attackerPlayerId: attacker.playerId,
      targetPlayerId: target.playerId,
      targetKind,
      skillLabel: spec.name,
      redactedSkillLabel: "Ranged Dagger Strike",
      roll: check.roll,
      threshold: check.threshold,
    });
  }

  const sDef = getHassanDef();
  const effStats = hassanEffStats ?? sDef.stats;
  const sDerived = computeServantDerived(effStats, sDef);

  const tMasterDef = getMasterDefLocal(target.masterId);
  const tMasterDerived = computeMasterDerived(tMasterDef.stats, tMasterDef.passiveFlags);
  const tServantDef = getServantDefLocal(target.servantId);
  const tServantDerived = computeServantDerived(
    targetServantEffStats ?? tServantDef.stats,
    tServantDef,
  );

  const targetDodge = targetKind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
  const terrainMod = firedFromRooftop && tPos.z < 2 ? 10 : 0;
  const finalHit = target.isSleeping
    ? 100
    : computeHitChance(sDerived.hitRanged, targetDodge, terrainMod);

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
      breaksPresenceConcealment,
      ...(reactionResolution ? { reactionResolution } : {}),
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
          redactedSkillLabel: "Ranged Dagger Strike",
          hitPct: finalHit,
        },
      ],
    };
  }

  const crit =
    !target.isSleeping &&
    (rngMode === "FORCE_CRIT" ||
      (rngMode === "NORMAL" && rng() * 100 <= sDerived.critAndCcResist));
  const rawDamage = Math.round(45 + effStats.aim * 0.12);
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
    breaksPresenceConcealment,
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
        skillLabel: spec.name,
        redactedSkillLabel: "Ranged Dagger Strike",
        damage,
        crit,
        hitPct: finalHit,
      },
    ],
  };
}

export interface HassanBodySwapResult {
  ok: boolean;
  newHassanPos: GridCoord;
  newClonePos: GridCoord;
  enemyVfx: false;
  enemySfx: false;
  enemyLogEvents: TurnLogEvent[];
  enemyAlerts: PersonalAlertRecord[];
  ownerAlerts: PersonalAlertRecord[];
  reason?: string;
}

/**
 * SKILL_3: Body Swap — Phase 2, Same Sector, 45 Mana, CD 5t.
 * Swaps real Hassan's `servantPos` with an active clone in the same sector
 * 100% imperceptibly (ZERO enemy VFX, SFX, combat log events, or rival alerts).
 */
export function resolveHassanBodySwap(params: {
  map: SectorMapData;
  player: CombatPlayerState;
  clone: SummonedUnitRecord;
  turnNumber: number;
}): HassanBodySwapResult {
  const { map, player, clone, turnNumber } = params;
  const spec = HASSAN_SKILL_SPECS.SKILL_3;

  if (player.servantId !== "hassan" || !player.servantMaterialized) {
    return {
      ok: false,
      newHassanPos: { ...player.servantPos },
      newClonePos: { ...clone.pos },
      enemyVfx: false,
      enemySfx: false,
      enemyLogEvents: [],
      enemyAlerts: [],
      ownerAlerts: [],
      reason: "Hassan must be materialized.",
    };
  }
  if ((player.servantCooldowns["SKILL_3"] ?? 0) > 0) {
    return {
      ok: false,
      newHassanPos: { ...player.servantPos },
      newClonePos: { ...clone.pos },
      enemyVfx: false,
      enemySfx: false,
      enemyLogEvents: [],
      enemyAlerts: [],
      ownerAlerts: [],
      reason: "Body Swap is on cooldown.",
    };
  }
  if (player.servantMana < spec.manaCost) {
    return {
      ok: false,
      newHassanPos: { ...player.servantPos },
      newClonePos: { ...clone.pos },
      enemyVfx: false,
      enemySfx: false,
      enemyLogEvents: [],
      enemyAlerts: [],
      ownerAlerts: [],
      reason: "Insufficient Servant Mana.",
    };
  }
  if (clone.ownerPlayerId !== player.playerId || clone.hp <= 0 || clone.turnsRemaining <= 0) {
    return {
      ok: false,
      newHassanPos: { ...player.servantPos },
      newClonePos: { ...clone.pos },
      enemyVfx: false,
      enemySfx: false,
      enemyLogEvents: [],
      enemyAlerts: [],
      ownerAlerts: [],
      reason: "Target clone is not active.",
    };
  }

  const hassanSector = getSectorAt(map, player.servantPos.x, player.servantPos.y);
  const cloneSector = getSectorAt(map, clone.pos.x, clone.pos.y);
  if (hassanSector && cloneSector && hassanSector.id !== cloneSector.id) {
    return {
      ok: false,
      newHassanPos: { ...player.servantPos },
      newClonePos: { ...clone.pos },
      enemyVfx: false,
      enemySfx: false,
      enemyLogEvents: [],
      enemyAlerts: [],
      ownerAlerts: [],
      reason: "Clone must be in the same sector as Hassan for Body Swap.",
    };
  }

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["SKILL_3"] = spec.cooldown;

  const prevHassanPos = { ...player.servantPos };
  const prevClonePos = { ...clone.pos };
  player.servantPos = prevClonePos;
  clone.pos = prevHassanPos;

  const ownerAlerts: PersonalAlertRecord[] = [
    {
      id: `alert_${turnNumber}_${player.playerId}_bodyswap`,
      recipientPlayerId: player.playerId,
      kind: "BODY_SWAP" as PersonalAlertRecord["kind"],
      message: `Body Swap executed imperceptibly with clone in ${hassanSector?.name ?? "current sector"}.`,
      turnNumber,
    },
  ];

  return {
    ok: true,
    newHassanPos: { ...player.servantPos },
    newClonePos: { ...clone.pos },
    enemyVfx: false,
    enemySfx: false,
    enemyLogEvents: [],
    enemyAlerts: [],
    ownerAlerts,
  };
}

export interface HassanThroatStrikeResult {
  executed: boolean;
  hit: boolean;
  damage: number;
  crit: boolean;
  guaranteedCritReason: "TARGET_MASTER" | "STEALTH_AMBUSH" | "OUTSIDE_LOS" | null;
  events: TurnLogEvent[];
  reason?: string;
}

/**
 * SKILL_4: Throat Strike — Phase 4, Range 1, 65 Mana, CD 4t.
 * Physical 70 + 18% STR; guaranteed +50% Crit multiplier when targeting a Master
 * OR attacking from Presence Concealment stealth / outside target LOS.
 */
export function resolveHassanThroatStrike(params: {
  map: SectorMapData;
  attacker: CombatPlayerState;
  target: CombatPlayerState;
  targetKind: CombatActorKind;
  presenceConcealed: boolean;
  hassanEffStats?: ServantStats;
  targetServantEffStats?: ServantStats;
  boundedFields?: ReadonlyArray<AuthoritativeBoundedField>;
  blockedDoors?: ReadonlySet<string>;
  targetBlockedDoors?: ReadonlySet<string>;
  smokeTiles?: ReadonlySet<string>;
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>;
  rngMode?: DeterministicRngMode;
  rng?: () => number;
}): HassanThroatStrikeResult {
  const {
    map,
    attacker,
    target,
    targetKind,
    presenceConcealed,
    hassanEffStats,
    targetServantEffStats,
    boundedFields = [],
    blockedDoors,
    targetBlockedDoors,
    smokeTiles,
    ionioiArenas,
    rngMode = "NORMAL",
    rng = Math.random,
  } = params;

  const spec = HASSAN_SKILL_SPECS.SKILL_4;
  if (attacker.servantId !== "hassan" || !attacker.servantMaterialized) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      guaranteedCritReason: null,
      events: [],
      reason: "Hassan must be materialized.",
    };
  }
  if ((attacker.servantCooldowns["SKILL_4"] ?? 0) > 0 || attacker.servantMana < spec.manaCost) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      guaranteedCritReason: null,
      events: [],
      reason: "Throat Strike unavailable.",
    };
  }

  const actorPos = attacker.servantPos;
  const tPos = targetKind === "MASTER" ? target.pos : target.servantPos;
  if (isInsideChurchBuilding(map, actorPos) || isInsideChurchBuilding(map, tPos)) {
    return {
      executed: false,
      hit: false,
      damage: 0,
      crit: false,
      guaranteedCritReason: null,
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
      guaranteedCritReason: null,
      events: [],
      reason: "Throat Strike target out of Range 1 or blocked.",
    };
  }

  attacker.servantMana -= spec.manaCost;
  attacker.servantCooldowns["SKILL_4"] = spec.cooldown;
  attacker.combatCooldownTurns = 2;
  target.combatCooldownTurns = 2;

  const sDef = getHassanDef();
  const effStats = hassanEffStats ?? sDef.stats;
  const sDerived = computeServantDerived(effStats, sDef);

  const tMasterDef = getMasterDefLocal(target.masterId);
  const tMasterDerived = computeMasterDerived(tMasterDef.stats, tMasterDef.passiveFlags);
  const tServantDef = getServantDefLocal(target.servantId);
  const tServantDerived = computeServantDerived(
    targetServantEffStats ?? tServantDef.stats,
    tServantDef,
  );

  const targetDodge = targetKind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
  const finalHit = target.isSleeping ? 100 : computeHitChance(sDerived.hitMelee, targetDodge, 0);
  const hit =
    target.isSleeping ||
    rngMode === "FORCE_HIT" ||
    rngMode === "FORCE_CRIT" ||
    (rngMode !== "FORCE_MISS" && rng() * 100 <= finalHit);

  const targetSeesAttacker = hasLineOfSight(
    map,
    tPos,
    actorPos,
    targetBlockedDoors,
    smokeTiles,
    0,
    ionioiArenas,
  ).visible;

  let guaranteedCritReason: HassanThroatStrikeResult["guaranteedCritReason"] = null;
  if (targetKind === "MASTER") guaranteedCritReason = "TARGET_MASTER";
  else if (presenceConcealed) guaranteedCritReason = "STEALTH_AMBUSH";
  else if (!targetSeesAttacker) guaranteedCritReason = "OUTSIDE_LOS";

  if (!hit) {
    return {
      executed: true,
      hit: false,
      damage: 0,
      crit: false,
      guaranteedCritReason,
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
          redactedSkillLabel: "Close-Quarters Strike",
          hitPct: finalHit,
        },
      ],
    };
  }

  const crit =
    !target.isSleeping &&
    (guaranteedCritReason !== null ||
      rngMode === "FORCE_CRIT" ||
      (rngMode === "NORMAL" && rng() * 100 <= sDerived.critAndCcResist));

  const rawDamage = Math.round(70 + effStats.str * 0.18);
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

  return {
    executed: true,
    hit: true,
    damage,
    crit,
    guaranteedCritReason,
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
        redactedSkillLabel: "Close-Quarters Strike",
        damage,
        crit,
        hitPct: finalHit,
      },
    ],
  };
}

export interface HassanZabaniyaResult {
  ok: boolean;
  clones: SummonedUnitRecord[];
  alerts: PersonalAlertRecord[];
  reason?: string;
}

/**
 * NP: Zabaniya: Delusional Illusion — Phase 2, Radius 3, 220 Mana, CD 11t.
 * Spawns 6 clones (`HASSAN_ZABANIYA_CLONE`, 6t, Real HP: 1, Hit/Dodge/Damage 100%
 * identical to Hassan, `spoofOwnerHp: true`, `immuneToTether: true`).
 */
export function resolveHassanZabaniya(params: {
  map: SectorMapData;
  player: CombatPlayerState;
  activeSummons: SummonedUnitRecord[];
  hassanEffStats?: ServantStats;
  turnNumber: number;
  occupiedKeys?: ReadonlySet<string>;
}): HassanZabaniyaResult {
  const { map, player, activeSummons, hassanEffStats, turnNumber, occupiedKeys } = params;
  const spec = HASSAN_SKILL_SPECS.NP;

  if (player.servantId !== "hassan" || !player.servantMaterialized) {
    return { ok: false, clones: [], alerts: [], reason: "Hassan must be materialized." };
  }
  if ((player.servantCooldowns["NP"] ?? 0) > 0) {
    return { ok: false, clones: [], alerts: [], reason: "Zabaniya is on cooldown." };
  }
  if (player.servantMana < spec.manaCost) {
    return { ok: false, clones: [], alerts: [], reason: "Insufficient Servant Mana." };
  }

  const sDef = getHassanDef();
  const effStats = hassanEffStats ?? sDef.stats;
  const derived = computeServantDerived(effStats, sDef);

  const origin = player.servantPos;
  const taken = new Set<string>(occupiedKeys ?? []);
  taken.add(tileKey(origin.x, origin.y, origin.z));
  for (const s of activeSummons) {
    if (s.hp > 0 && s.turnsRemaining > 0) {
      taken.add(tileKey(s.pos.x, s.pos.y, s.pos.z));
    }
  }

  const candidates: GridCoord[] = [];
  for (let dy = -ZABANIYA_SUMMON_RADIUS; dy <= ZABANIYA_SUMMON_RADIUS; dy++) {
    for (let dx = -ZABANIYA_SUMMON_RADIUS; dx <= ZABANIYA_SUMMON_RADIUS; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (Math.hypot(dx, dy) > ZABANIYA_SUMMON_RADIUS + 0.5) continue;
      const nx = clamp(origin.x + dx, 0, map.width - 1);
      const ny = clamp(origin.y + dy, 0, map.height - 1);
      const pos: GridCoord = { x: nx, y: ny, z: origin.z };
      if (!isTileWalkable(map, nx, ny, origin.z)) continue;
      if (isInsideChurchBuilding(map, pos)) continue;
      if (!taken.has(tileKey(nx, ny, origin.z))) {
        candidates.push(pos);
      }
    }
  }

  candidates.sort(
    (a, b) =>
      Math.hypot(a.x - origin.x, a.y - origin.y) -
      Math.hypot(b.x - origin.x, b.y - origin.y),
  );

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["NP"] = spec.cooldown;

  const clones: SummonedUnitRecord[] = [];
  for (let i = 0; i < ZABANIYA_CLONE_COUNT; i++) {
    const spawnPos = candidates[i] ?? { ...origin };
    const cloneId = `hassan_zabaniya_${turnNumber}_${player.playerId}_${i + 1}`;
    const clone: SummonedUnitRecord = {
      id: cloneId,
      publicEntityId: `summon_${cloneId}`,
      ownerPlayerId: player.playerId,
      kind: "HASSAN_ZABANIYA_CLONE",
      pos: { ...spawnPos },
      hp: ZABANIYA_CLONE_REAL_HP,
      hpMax: ZABANIYA_CLONE_REAL_HP,
      dodgePct: derived.dodge,
      hitPct: derived.hitMelee,
      damage: derived.basicMeleeDamage,
      damageType: "PHYSICAL",
      range: sDef.range,
      mov: sDef.mov,
      aoeRadius: 0,
      footprintRadius: 0,
      turnsRemaining: ZABANIYA_CLONE_TURNS,
      appliesZoc: true,
      canAttack: true,
      canInvestigate: false,
      immuneToTether: true,
      spoofOwnerHp: true,
      pendingMovePath: [],
      pendingAction: null,
    };
    clones.push(clone);
    activeSummons.push(clone);
  }

  const alerts: PersonalAlertRecord[] = [
    {
      id: `alert_${turnNumber}_${player.playerId}_zabaniya`,
      recipientPlayerId: player.playerId,
      kind: "SUMMON_UPDATE" as PersonalAlertRecord["kind"],
      message: `Zabaniya: Delusional Illusion manifested ${clones.length} combat clones (6t · Real HP 1 · 100% stats).`,
      turnNumber,
    },
  ];

  return { ok: true, clones, alerts };
}
