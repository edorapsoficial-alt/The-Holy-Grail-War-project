import mastersJson from "../../data/masters/fate_zero.json";
import servantsJson from "../../data/servants/fate_zero.json";
import { getSectorAt } from "../../data/maps/cityMap.js";
import { getBuildingAt, isTileWalkable } from "../../data/maps/mvpSector.js";
import type {
  MasterDefinition,
  ServantDefinition,
  ServantStats,
} from "../../types/characters.js";
import type { GridCoord, SectorMapData } from "../../types/map.js";
import {
  isPlayerAllowedThroughBoundedField,
  isPosInsideBuildingInterior,
  type AuthoritativeBoundedField,
} from "../boundedFields.js";
import type { ShopType } from "../economyShops.js";
import type {
  ActiveStatus,
  CombatActorKind,
  CombatPlayerState,
  DeterministicRngMode,
  NotebookDeltaRecord,
  PersonalAlertRecord,
  ReactionResolutionRecord,
  StatusEffectKind,
  TurnLogEvent,
} from "../effectRunner.js";
import type { NotebookProgressRecord } from "../fogOfKnowledge.js";
import {
  computeFinalDamage,
  computeHitChance,
  computeMasterDerived,
  computeServantDerived,
  rollReactionAttributeCheck,
  type DeterministicReactionCheckMode,
} from "../formulas.js";
import {
  applySelfModificationDuration,
  isInsideChurchBuilding,
} from "../sleepAndSeals.js";
import { canObserverSeeLayer, hasLineOfSight, hasUnobstructedRay } from "../visibility.js";
import {
  AUREA_POCULUM_MANA_DRAIN,
  AUREA_POCULUM_SLOW_AMOUNT,
  AUREA_POCULUM_TURNS,
  BUG_INJECTION_MAX_ACTIVE,
  BUG_INJECTION_REVEAL_TURNS,
  BUG_INJECTION_TURNS,
  CCC_MANA_DRAIN,
  DOMINA_CORONAM_NOTEBOOK_DROP_PTS,
  TEN_CROWNS_MASTER_HEAL,
  TEN_CROWNS_RANGE,
  type BugInjectionTrap,
  type IonioiArenaRecord,
} from "./types.js";

const SERVANTS_DATA = servantsJson as ServantDefinition[];
const MASTERS_DATA = mastersJson as MasterDefinition[];

export const BB_SLOWED_STATUS = "SLOWED";

export interface BbSkillSpec {
  slot: "BASIC" | "SKILL_1" | "SKILL_2" | "SKILL_3" | "SKILL_4" | "NP";
  name: string;
  phase: 2 | 4;
  range: number;
  aoeRadius: number;
  manaCost: number;
  cooldown: number;
  damageType: "MAGICAL" | "PHYSICAL";
  instantOnSelfClick?: boolean;
}

export const BB_SKILL_SPECS: Record<BbSkillSpec["slot"], BbSkillSpec> = {
  BASIC: {
    slot: "BASIC",
    name: "Cursed Digital Bolt",
    phase: 4,
    range: 4,
    aoeRadius: 0,
    manaCost: 0,
    cooldown: 0,
    damageType: "MAGICAL",
  },
  SKILL_1: {
    slot: "SKILL_1",
    name: "Domina Coronam",
    phase: 2,
    range: 0,
    aoeRadius: 0,
    manaCost: 0,
    cooldown: 0,
    damageType: "MAGICAL",
  },
  SKILL_2: {
    slot: "SKILL_2",
    name: "Ten Crowns",
    phase: 2,
    range: TEN_CROWNS_RANGE,
    aoeRadius: 0,
    manaCost: 85,
    cooldown: 5,
    damageType: "MAGICAL",
    instantOnSelfClick: true,
  },
  SKILL_3: {
    slot: "SKILL_3",
    name: "Aurea Poculum",
    phase: 4,
    range: 5,
    aoeRadius: 1,
    manaCost: 70,
    cooldown: 3,
    damageType: "MAGICAL",
  },
  SKILL_4: {
    slot: "SKILL_4",
    name: "Bug Injection",
    phase: 2,
    range: 5,
    aoeRadius: 0,
    manaCost: 55,
    cooldown: 4,
    damageType: "MAGICAL",
  },
  NP: {
    slot: "NP",
    name: "C.C.C. (Cursed Cutting Crater)",
    phase: 4,
    range: 6,
    aoeRadius: 2,
    manaCost: 340,
    cooldown: 13,
    damageType: "MAGICAL",
  },
};

export type BbStatusCategory = "DEBUFF" | "CC" | "BUFF";

const CLEANSEABLE_DEBUFF_AND_CC_KINDS = new Set<string>([
  "SILENCED",
  "ROOTED",
  "BLINDED",
  "POISONED",
  "GANDR_CURSE",
  "REVEALED",
  "SILENT_PARASITE",
  "BLEEDING",
  "CURSED_WOUND",
  "LOVE_SPOT",
  "TWIN_SPEAR_WOUND",
  "STUNNED",
  "SLOWED",
]);

function getBbDef(): ServantDefinition {
  return SERVANTS_DATA.find((s) => s.id === "bb") ?? SERVANTS_DATA[0];
}

function getServantDefLocal(servantId: string): ServantDefinition {
  return SERVANTS_DATA.find((s) => s.id === servantId) ?? SERVANTS_DATA[0];
}

function getMasterDefLocal(masterId: string): MasterDefinition {
  return MASTERS_DATA.find((m) => m.id === masterId) ?? MASTERS_DATA[0];
}

function upsertStatus(
  statuses: ActiveStatus[],
  kind: string,
  turns: number,
  sourcePlayerId?: string,
): void {
  const existing = statuses.find((s) => (s.kind as string) === kind);
  if (existing) {
    existing.turnsRemaining = Math.max(existing.turnsRemaining, turns);
    if (sourcePlayerId) existing.sourcePlayerId = sourcePlayerId;
  } else {
    statuses.push({
      kind: kind as StatusEffectKind,
      turnsRemaining: turns,
      ...(sourcePlayerId ? { sourcePlayerId } : {}),
    });
  }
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

function getTargetOtherMagicReductionPct(
  target: CombatPlayerState,
  targetKind: CombatActorKind,
): number {
  let otherRed = 0;
  if (targetKind === "SERVANT" && target.servantId === "artoria") {
    otherRed += 30;
  }
  if (
    targetKind === "SERVANT" &&
    target.servantStatuses.some((s) => s.kind === "GOLDEN_ARMOR" && s.turnsRemaining > 0)
  ) {
    otherRed += 35;
  }
  return otherRed;
}

interface BbAreaStrikeOutcome {
  hit: boolean;
  evaded: boolean;
  damage: number;
  crit: boolean;
  reactionResolution?: ReactionResolutionRecord;
  evadeEvent?: TurnLogEvent;
}

function resolveBbAreaMagicalUnitStrike(params: {
  attacker: CombatPlayerState;
  actorPos: GridCoord;
  targetOwner: CombatPlayerState;
  kind: CombatActorKind;
  tPos: GridCoord;
  targetCenter: GridCoord;
  aoeRadius: number;
  rawDmg: number;
  sDerivedHitRanged: number;
  sDerivedCritPct: number;
  skillLabel: string;
  redactedSkillLabel: string;
  isNp: boolean;
  idTag: string;
  preUnitPositions?: ReadonlyMap<string, GridCoord>;
  targetServantEffStatsById?: ReadonlyMap<string, ServantStats>;
  boundedFields: ReadonlyArray<AuthoritativeBoundedField>;
  blockedDoors?: ReadonlySet<string>;
  smokeTiles?: ReadonlySet<string>;
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>;
  turnNumber: number;
  rngMode: DeterministicRngMode;
  reactionCheckMode: DeterministicReactionCheckMode;
  rng: () => number;
  map: SectorMapData;
}): BbAreaStrikeOutcome | null {
  const {
    attacker,
    actorPos,
    targetOwner,
    kind,
    tPos,
    targetCenter,
    aoeRadius,
    rawDmg,
    sDerivedHitRanged,
    sDerivedCritPct,
    skillLabel,
    redactedSkillLabel,
    isNp,
    idTag,
    preUnitPositions,
    targetServantEffStatsById,
    boundedFields,
    blockedDoors,
    smokeTiles,
    ionioiArenas,
    turnNumber,
    rngMode,
    reactionCheckMode,
    rng,
    map,
  } = params;

  if (isInsideChurchBuilding(map, tPos)) return null;
  if (
    isUnitProtectedByBoundedField(map, boundedFields, attacker.playerId, actorPos, tPos) ||
    !hasUnobstructedRay(map, actorPos, tPos, blockedDoors, smokeTiles, ionioiArenas) ||
    !hasUnobstructedRay(map, targetCenter, tPos, blockedDoors, smokeTiles, ionioiArenas)
  ) {
    return null;
  }

  const inAreaNow =
    tPos.z === targetCenter.z &&
    Math.abs(tPos.x - targetCenter.x) <= aoeRadius &&
    Math.abs(tPos.y - targetCenter.y) <= aoeRadius;
  const prePos = preUnitPositions?.get(`${kind}:${targetOwner.playerId}`);
  const wasInAreaBefore = Boolean(
    prePos &&
      prePos.z === targetCenter.z &&
      Math.abs(prePos.x - targetCenter.x) <= aoeRadius &&
      Math.abs(prePos.y - targetCenter.y) <= aoeRadius,
  );
  const didMove = Boolean(
    prePos && (prePos.x !== tPos.x || prePos.y !== tPos.y || prePos.z !== tPos.z),
  );

  let forceHitFromEvasionFail = false;
  let evasionRecord: ReactionResolutionRecord | undefined;

  if (!inAreaNow) {
    if (!(wasInAreaBefore && didMove && !targetOwner.isSleeping)) {
      return null;
    }
    const threshold = getTargetNormalizedAgi(
      targetOwner,
      kind,
      targetServantEffStatsById?.get(targetOwner.playerId),
    );
    const check = rollReactionAttributeCheck(threshold, reactionCheckMode, rng);
    if (check.passed) {
      attacker.combatCooldownTurns = 2;
      targetOwner.combatCooldownTurns = 2;
      return {
        hit: false,
        evaded: true,
        damage: 0,
        crit: false,
        reactionResolution: {
          id: `react_${turnNumber}_${attacker.playerId}_${idTag}_${targetOwner.playerId}_${kind}`,
          turnNumber,
          kind: "RANGED_EVADE_PASS",
          attackerPlayerId: attacker.playerId,
          attackerKind: "SERVANT",
          targetPlayerId: targetOwner.playerId,
          targetKind: kind,
          skillLabel,
          redactedSkillLabel,
          ...(isNp ? { isNp: true } : {}),
          roll: check.roll,
          targetAgiThreshold: check.threshold,
          passed: true,
          damage: 0,
        },
        evadeEvent: {
          phase: 4,
          visibility: "INVOLVED_OR_LOS",
          kind: "REACTION_CHECK",
          reactionKind: "RANGED_EVADE_PASS",
          actorPlayerId: attacker.playerId,
          actorKind: "SERVANT",
          targetPlayerId: targetOwner.playerId,
          targetKind: kind,
          pos: actorPos,
          targetPos: tPos,
          skillLabel,
          redactedSkillLabel,
          ...(isNp ? { isNp: true } : {}),
          roll: check.roll,
          threshold: check.threshold,
          passed: true,
          damage: 0,
        },
      };
    }
    forceHitFromEvasionFail = true;
    evasionRecord = {
      id: `react_${turnNumber}_${attacker.playerId}_${idTag}_${targetOwner.playerId}_${kind}`,
      turnNumber,
      kind: "RANGED_EVADE_FAIL",
      attackerPlayerId: attacker.playerId,
      attackerKind: "SERVANT",
      targetPlayerId: targetOwner.playerId,
      targetKind: kind,
      skillLabel,
      redactedSkillLabel,
      ...(isNp ? { isNp: true } : {}),
      roll: check.roll,
      targetAgiThreshold: check.threshold,
      passed: false,
    };
  }

  const tMasterDef = getMasterDefLocal(targetOwner.masterId);
  const tMasterDerived = computeMasterDerived(tMasterDef.stats, tMasterDef.passiveFlags);
  const tServantDef = getServantDefLocal(targetOwner.servantId);
  const tServantDerived = computeServantDerived(
    targetServantEffStatsById?.get(targetOwner.playerId) ?? tServantDef.stats,
    tServantDef,
  );

  const targetDodge = kind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
  const finalHit = targetOwner.isSleeping
    ? 100
    : computeHitChance(sDerivedHitRanged, targetDodge, 0);
  const hit =
    forceHitFromEvasionFail ||
    targetOwner.isSleeping ||
    rngMode === "FORCE_HIT" ||
    rngMode === "FORCE_CRIT" ||
    (rngMode !== "FORCE_MISS" && rng() * 100 <= finalHit);

  if (!hit) {
    return {
      hit: false,
      evaded: false,
      damage: 0,
      crit: false,
      ...(evasionRecord ? { reactionResolution: evasionRecord } : {}),
    };
  }

  const crit =
    !targetOwner.isSleeping &&
    (rngMode === "FORCE_CRIT" ||
      (rngMode === "NORMAL" && rng() * 100 <= sDerivedCritPct));
  const endRed =
    kind === "MASTER"
      ? tMasterDerived.endDamageReduction
      : tServantDerived.endDamageReduction;
  const damage = computeFinalDamage({
    rawDamage: rawDmg,
    critMult: targetOwner.isSleeping ? 2 : crit ? 1.5 : 1,
    targetEndReductionPct: endRed,
    otherReductionsPct: getTargetOtherMagicReductionPct(targetOwner, kind),
  });

  if (kind === "MASTER") {
    const res = applyShieldAndHpDamage(targetOwner.hp, targetOwner.shield, damage);
    targetOwner.hp = res.nextHp;
    targetOwner.shield = res.nextShield;
  } else {
    const res = applyShieldAndHpDamage(targetOwner.servantHp, targetOwner.servantShield, damage);
    targetOwner.servantHp = res.nextHp;
    targetOwner.servantShield = res.nextShield;
  }

  if (evasionRecord) {
    evasionRecord.hit = true;
    evasionRecord.damage = damage;
    evasionRecord.crit = crit;
  }

  return {
    hit: true,
    evaded: false,
    damage,
    crit,
    ...(evasionRecord ? { reactionResolution: evasionRecord } : {}),
  };
}

/**
 * Passive: Self-Modification (EX) — reduces duration of all suffered Debuff & CC
 * statuses on B.B. by 1 turn (minimum 1 turn). Buffs are unaffected.
 */
export function applyBbSelfModification(
  servantId: string,
  category: BbStatusCategory,
  turns: number,
): number {
  if (category === "BUFF") return turns;
  return applySelfModificationDuration(servantId, turns);
}

export interface DominaCoronamResult {
  triggered: boolean;
  districtSectorId: number | null;
  affectedRivalIds: string[];
  notebookDeltas: NotebookDeltaRecord[];
  alerts: PersonalAlertRecord[];
}

/**
 * SKILL_1: Domina Coronam (Passive Start of Day) — at `turnInDay === 1`,
 * reduces Base and Servant Notebook discovery held by opponents in B.B.'s
 * current district by 10% (-100 pts, min 0).
 */
export function resolveBbDominaCoronamAtDawn(params: {
  map: SectorMapData;
  turnInDay: number;
  turnNumber: number;
  bbOwner: CombatPlayerState;
  allPlayers: ReadonlyArray<CombatPlayerState>;
  notebookByViewer: Map<string, Map<string, NotebookProgressRecord>>;
}): DominaCoronamResult {
  const { map, turnInDay, turnNumber, bbOwner, allPlayers, notebookByViewer } = params;
  if (turnInDay !== 1 || bbOwner.servantId !== "bb" || bbOwner.eliminated || bbOwner.isDummy) {
    return {
      triggered: false,
      districtSectorId: null,
      affectedRivalIds: [],
      notebookDeltas: [],
      alerts: [],
    };
  }

  const bbPos = bbOwner.servantMaterialized ? bbOwner.servantPos : bbOwner.pos;
  const bbSector = getSectorAt(map, bbPos.x, bbPos.y);
  if (!bbSector) {
    return {
      triggered: false,
      districtSectorId: null,
      affectedRivalIds: [],
      notebookDeltas: [],
      alerts: [],
    };
  }

  const affectedRivalIds: string[] = [];
  const notebookDeltas: NotebookDeltaRecord[] = [];
  const alerts: PersonalAlertRecord[] = [];

  for (const rival of allPlayers) {
    if (rival.playerId === bbOwner.playerId || rival.eliminated || rival.isDummy) continue;
    const rivalSector = getSectorAt(map, rival.pos.x, rival.pos.y);
    if (!rivalSector || rivalSector.id !== bbSector.id) continue;

    let viewerMap = notebookByViewer.get(rival.playerId);
    if (!viewerMap) {
      viewerMap = new Map<string, NotebookProgressRecord>();
      notebookByViewer.set(rival.playerId, viewerMap);
    }
    const existing = viewerMap.get(bbOwner.playerId) ?? {
      masterPts: 0,
      servantPts: 0,
      basePts: 0,
      servantIdentified: false,
    };

    const nextServantPts = Math.max(0, existing.servantPts - DOMINA_CORONAM_NOTEBOOK_DROP_PTS);
    const nextBasePts = Math.max(0, existing.basePts - DOMINA_CORONAM_NOTEBOOK_DROP_PTS);
    const servantDelta = nextServantPts - existing.servantPts;
    const baseDelta = nextBasePts - existing.basePts;

    viewerMap.set(bbOwner.playerId, {
      ...existing,
      servantPts: nextServantPts,
      basePts: nextBasePts,
    });

    affectedRivalIds.push(rival.playerId);
    notebookDeltas.push({
      viewerPlayerId: rival.playerId,
      targetPlayerId: bbOwner.playerId,
      masterDelta: 0,
      servantDelta,
      baseDelta,
    });

    alerts.push({
      id: `alert_${turnNumber}_${rival.playerId}_domina_coronam`,
      recipientPlayerId: rival.playerId,
      kind: "DOMINA_CORONAM" as PersonalAlertRecord["kind"],
      message: `Moon Cancer interference in ${bbSector.name}: Base and Servant Notebook intel dropped by 10% (-100 pts).`,
      turnNumber,
    });
  }

  if (affectedRivalIds.length > 0) {
    alerts.push({
      id: `alert_${turnNumber}_${bbOwner.playerId}_domina_coronam_owner`,
      recipientPlayerId: bbOwner.playerId,
      kind: "DOMINA_CORONAM" as PersonalAlertRecord["kind"],
      message: `Domina Coronam erased 10% Base & Servant Notebook data from ${affectedRivalIds.length} rival(s) in ${bbSector.name}.`,
      turnNumber,
    });
  }

  return {
    triggered: true,
    districtSectorId: bbSector.id,
    affectedRivalIds,
    notebookDeltas,
    alerts,
  };
}

export type ApplyUnitHpHealFn = (
  owner: CombatPlayerState,
  kind: CombatActorKind,
  amount: number,
  sourceLabel: string,
) => number;

export function defaultApplyUnitHpHeal(
  owner: CombatPlayerState,
  kind: CombatActorKind,
  amount: number,
): number {
  if (amount <= 0) return 0;
  const statuses = kind === "MASTER" ? owner.masterStatuses : owner.servantStatuses;
  if (statuses.some((s) => s.kind === "CURSED_WOUND" && s.turnsRemaining > 0)) {
    return 0;
  }
  if (kind === "MASTER") {
    const prev = owner.hp;
    owner.hp = Math.round(Math.min(owner.hpMax, owner.hp + amount) * 10) / 10;
    return Math.round((owner.hp - prev) * 10) / 10;
  }
  const prev = owner.servantHp;
  owner.servantHp = Math.round(Math.min(owner.servantHpMax, owner.servantHp + amount) * 10) / 10;
  return Math.round((owner.servantHp - prev) * 10) / 10;
}

export interface TenCrownsResult {
  ok: boolean;
  cleansedServantCount: number;
  cleansedMasterCount: number;
  masterInRange: boolean;
  servantHealed: number;
  masterHealed: number;
  alerts: PersonalAlertRecord[];
  reason?: string;
}

/**
 * SKILL_2: Ten Crowns — Phase 2, Range 5, 85 Mana, CD 5t.
 * Cleanses all debuffs/CC from B.B. AND Master (within Range 5),
 * then heals B.B. 100 + 8% MANA and Master 50 HP via `applyUnitHpHeal`.
 */
export function resolveBbTenCrowns(params: {
  player: CombatPlayerState;
  bbEffStats?: ServantStats;
  turnNumber: number;
  applyUnitHpHeal?: ApplyUnitHpHealFn;
}): TenCrownsResult {
  const {
    player,
    bbEffStats,
    turnNumber,
    applyUnitHpHeal = (owner, kind, amount) => defaultApplyUnitHpHeal(owner, kind, amount),
  } = params;
  const spec = BB_SKILL_SPECS.SKILL_2;

  if (player.eliminated || player.servantId !== "bb" || !player.servantMaterialized || player.servantHp <= 0) {
    return {
      ok: false,
      cleansedServantCount: 0,
      cleansedMasterCount: 0,
      masterInRange: false,
      servantHealed: 0,
      masterHealed: 0,
      alerts: [],
      reason: "B.B. must be materialized.",
    };
  }
  if ((player.servantCooldowns["SKILL_2"] ?? 0) > 0 || player.servantMana < spec.manaCost) {
    return {
      ok: false,
      cleansedServantCount: 0,
      cleansedMasterCount: 0,
      masterInRange: false,
      servantHealed: 0,
      masterHealed: 0,
      alerts: [],
      reason: "Ten Crowns unavailable.",
    };
  }

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["SKILL_2"] = spec.cooldown;

  const beforeSrvLen = player.servantStatuses.length;
  player.servantStatuses = player.servantStatuses.filter(
    (s) => !CLEANSEABLE_DEBUFF_AND_CC_KINDS.has(s.kind as string),
  );
  const cleansedServantCount = beforeSrvLen - player.servantStatuses.length;

  const distToMaster = Math.hypot(
    player.pos.x - player.servantPos.x,
    player.pos.y - player.servantPos.y,
  );
  const masterInRange = distToMaster <= TEN_CROWNS_RANGE + 0.5;

  let cleansedMasterCount = 0;
  let masterHealed = 0;
  if (masterInRange) {
    const beforeMasterLen = player.masterStatuses.length;
    player.masterStatuses = player.masterStatuses.filter(
      (s) => !CLEANSEABLE_DEBUFF_AND_CC_KINDS.has(s.kind as string),
    );
    cleansedMasterCount = beforeMasterLen - player.masterStatuses.length;
    masterHealed = applyUnitHpHeal(player, "MASTER", TEN_CROWNS_MASTER_HEAL, spec.name);
  }

  const effStats = bbEffStats ?? getBbDef().stats;
  const servantHealAmount = Math.round(100 + effStats.mana * 0.08);
  const servantHealed = applyUnitHpHeal(player, "SERVANT", servantHealAmount, spec.name);

  const alerts: PersonalAlertRecord[] = [
    {
      id: `alert_${turnNumber}_${player.playerId}_ten_crowns`,
      recipientPlayerId: player.playerId,
      kind: "TEN_CROWNS" as PersonalAlertRecord["kind"],
      message: `Ten Crowns cleansed ${cleansedServantCount + cleansedMasterCount} debuff(s)/CC and healed B.B. +${servantHealed} HP${masterInRange ? ` & Master +${masterHealed} HP` : " (Master out of Range 5)"}.`,
      turnNumber,
    },
  ];

  return {
    ok: true,
    cleansedServantCount,
    cleansedMasterCount,
    masterInRange,
    servantHealed,
    masterHealed,
    alerts,
  };
}

export type AureaPoculumEffect = "SILENCED" | "SLOWED" | "MANA_DRAIN";

export interface AureaPoculumHitRecord {
  targetPlayerId: string;
  targetKind: CombatActorKind;
  damage: number;
  crit: boolean;
  appliedEffect: AureaPoculumEffect;
}

export interface AureaPoculumResult {
  executed: boolean;
  hits: AureaPoculumHitRecord[];
  evadedCount: number;
  reactionResolutions: ReactionResolutionRecord[];
  alerts: PersonalAlertRecord[];
  events: TurnLogEvent[];
  reason?: string;
}

function pickAureaPoculumEffect(rng: () => number): AureaPoculumEffect {
  const roll = Math.floor(rng() * 3);
  if (roll === 0) return "SILENCED";
  if (roll === 1) return "SLOWED";
  return "MANA_DRAIN";
}

/**
 * SKILL_3: Aurea Poculum — Phase 4, 3x3 Area, Range 5 (AIM), 70 Mana, CD 3t.
 * Magical 55 + 16% MANA + applies 1 random 2t effect (SILENCED, SLOWED -2 Mov, or 40 Mana drain).
 * Honors Ranged Evasion (`1d100 < Target AGI`).
 */
export function resolveBbAureaPoculum(params: {
  map: SectorMapData;
  attacker: CombatPlayerState;
  targetCenter: GridCoord;
  allPlayers: ReadonlyArray<CombatPlayerState>;
  bbEffStats?: ServantStats;
  preUnitPositions?: ReadonlyMap<string, GridCoord>;
  targetServantEffStatsById?: ReadonlyMap<string, ServantStats>;
  boundedFields?: ReadonlyArray<AuthoritativeBoundedField>;
  blockedDoors?: ReadonlySet<string>;
  smokeTiles?: ReadonlySet<string>;
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>;
  turnNumber: number;
  forcedEffect?: AureaPoculumEffect;
  rngMode?: DeterministicRngMode;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
}): AureaPoculumResult {
  const {
    map,
    attacker,
    targetCenter,
    allPlayers,
    bbEffStats,
    preUnitPositions,
    targetServantEffStatsById,
    boundedFields = [],
    blockedDoors,
    smokeTiles,
    ionioiArenas,
    turnNumber,
    forcedEffect,
    rngMode = "NORMAL",
    reactionCheckMode = "NORMAL",
    rng = Math.random,
  } = params;

  const spec = BB_SKILL_SPECS.SKILL_3;
  if (attacker.servantId !== "bb" || !attacker.servantMaterialized) {
    return {
      executed: false,
      hits: [],
      evadedCount: 0,
      reactionResolutions: [],
      alerts: [],
      events: [],
      reason: "B.B. must be materialized.",
    };
  }
  if ((attacker.servantCooldowns["SKILL_3"] ?? 0) > 0 || attacker.servantMana < spec.manaCost) {
    return {
      executed: false,
      hits: [],
      evadedCount: 0,
      reactionResolutions: [],
      alerts: [],
      events: [],
      reason: "Aurea Poculum unavailable.",
    };
  }

  const actorPos = attacker.servantPos;
  const dist = Math.hypot(targetCenter.x - actorPos.x, targetCenter.y - actorPos.y);
  if (
    isInsideChurchBuilding(map, actorPos) ||
    dist > spec.range + 0.5 ||
    !canObserverSeeLayer(actorPos.z, targetCenter.z) ||
    !hasLineOfSight(map, actorPos, targetCenter, blockedDoors, smokeTiles, 0, ionioiArenas).visible
  ) {
    return {
      executed: false,
      hits: [],
      evadedCount: 0,
      reactionResolutions: [],
      alerts: [],
      events: [],
      reason: "Aurea Poculum target area out of range or blocked by LOS.",
    };
  }

  attacker.servantMana -= spec.manaCost;
  attacker.servantCooldowns["SKILL_3"] = spec.cooldown;

  const sDef = getBbDef();
  const effStats = bbEffStats ?? sDef.stats;
  const sDerived = computeServantDerived(effStats, sDef);
  const rawDmg = Math.round(55 + effStats.mana * 0.16);

  const hits: AureaPoculumHitRecord[] = [];
  const reactionResolutions: ReactionResolutionRecord[] = [];
  const alerts: PersonalAlertRecord[] = [];
  const events: TurnLogEvent[] = [];
  let evadedCount = 0;

  for (const targetOwner of allPlayers) {
    if (targetOwner.playerId === attacker.playerId || targetOwner.eliminated) continue;

    const tryUnit = (kind: CombatActorKind, tPos: GridCoord) => {
      const outcome = resolveBbAreaMagicalUnitStrike({
        attacker,
        actorPos,
        targetOwner,
        kind,
        tPos,
        targetCenter,
        aoeRadius: spec.aoeRadius,
        rawDmg,
        sDerivedHitRanged: sDerived.hitRanged,
        sDerivedCritPct: sDerived.critAndCcResist,
        skillLabel: spec.name,
        redactedSkillLabel: "Area Magecraft",
        isNp: false,
        idTag: "aurea",
        preUnitPositions,
        targetServantEffStatsById,
        boundedFields,
        blockedDoors,
        smokeTiles,
        ionioiArenas,
        turnNumber,
        rngMode,
        reactionCheckMode,
        rng,
        map,
      });
      if (!outcome) return;
      if (outcome.evaded) {
        evadedCount += 1;
        if (outcome.reactionResolution) reactionResolutions.push(outcome.reactionResolution);
        if (outcome.evadeEvent) events.push(outcome.evadeEvent);
        return;
      }
      if (outcome.reactionResolution) {
        reactionResolutions.push(outcome.reactionResolution);
      }
      if (!outcome.hit) return;

      const { damage, crit } = outcome;
      const effect = forcedEffect ?? pickAureaPoculumEffect(rng);
      const statusList =
        kind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses;

      if (effect === "SILENCED") {
        const dur =
          kind === "SERVANT"
            ? applyBbSelfModification(targetOwner.servantId, "CC", AUREA_POCULUM_TURNS)
            : AUREA_POCULUM_TURNS;
        upsertStatus(statusList, "SILENCED", dur, attacker.playerId);
      } else if (effect === "SLOWED") {
        const dur =
          kind === "SERVANT"
            ? applyBbSelfModification(targetOwner.servantId, "DEBUFF", AUREA_POCULUM_TURNS)
            : AUREA_POCULUM_TURNS;
        upsertStatus(statusList, BB_SLOWED_STATUS, dur, attacker.playerId);
      } else {
        if (kind === "MASTER") {
          targetOwner.mana = Math.max(0, targetOwner.mana - AUREA_POCULUM_MANA_DRAIN);
        } else {
          targetOwner.servantMana = Math.max(
            0,
            targetOwner.servantMana - AUREA_POCULUM_MANA_DRAIN,
          );
        }
      }

      attacker.combatCooldownTurns = 2;
      targetOwner.combatCooldownTurns = 2;

      hits.push({
        targetPlayerId: targetOwner.playerId,
        targetKind: kind,
        damage,
        crit,
        appliedEffect: effect,
      });

      const effectDesc =
        effect === "SILENCED"
          ? `Silenced (${AUREA_POCULUM_TURNS}t)`
          : effect === "SLOWED"
            ? `Slowed -${AUREA_POCULUM_SLOW_AMOUNT} Mov (${AUREA_POCULUM_TURNS}t)`
            : `-${AUREA_POCULUM_MANA_DRAIN} Mana`;

      alerts.push({
        id: `alert_${turnNumber}_${targetOwner.playerId}_aurea_${kind}`,
        recipientPlayerId: targetOwner.playerId,
        kind: "AUREA_POCULUM" as PersonalAlertRecord["kind"],
        message: `Aurea Poculum struck your ${kind.toLowerCase()} for ${damage} Magical dmg and inflicted ${effectDesc}!`,
        turnNumber,
      });
      events.push({
        phase: 4,
        visibility: "INVOLVED_OR_LOS",
        kind: "ATTACK_HIT",
        actorPlayerId: attacker.playerId,
        actorKind: "SERVANT",
        targetPlayerId: targetOwner.playerId,
        targetKind: kind,
        pos: actorPos,
        targetPos: tPos,
        skillLabel: spec.name,
        redactedSkillLabel: "Area Magecraft",
        damage,
        crit,
        extraNote: effectDesc,
      });
    };

    tryUnit("MASTER", targetOwner.pos);
    if (targetOwner.servantMaterialized) {
      tryUnit("SERVANT", targetOwner.servantPos);
    }
  }

  return {
    executed: true,
    hits,
    evadedCount,
    reactionResolutions,
    alerts,
    events,
  };
}

export interface PlantBugInjectionResult {
  ok: boolean;
  trap?: BugInjectionTrap;
  replacedOldest: boolean;
  reason?: string;
}

/**
 * SKILL_4: Bug Injection — Phase 2 Trap, Range 5 (Tile or Shop), 55 Mana, CD 4t, max 2 active.
 */
export function plantBbBugInjection(params: {
  map: SectorMapData;
  player: CombatPlayerState;
  targetTile: GridCoord;
  bugTraps: BugInjectionTrap[];
  turnNumber: number;
  shopTypeOverride?: ShopType;
}): PlantBugInjectionResult {
  const { map, player, targetTile, bugTraps, turnNumber, shopTypeOverride } = params;
  const spec = BB_SKILL_SPECS.SKILL_4;

  if (player.eliminated || player.servantId !== "bb" || !player.servantMaterialized || player.servantHp <= 0) {
    return { ok: false, replacedOldest: false, reason: "B.B. must be materialized." };
  }
  if ((player.servantCooldowns["SKILL_4"] ?? 0) > 0 || player.servantMana < spec.manaCost) {
    return { ok: false, replacedOldest: false, reason: "Bug Injection unavailable." };
  }

  const dist = Math.hypot(
    targetTile.x - player.servantPos.x,
    targetTile.y - player.servantPos.y,
  );
  if (dist > spec.range + 0.5 || !canObserverSeeLayer(player.servantPos.z, targetTile.z)) {
    return { ok: false, replacedOldest: false, reason: "Target tile is out of Range 5." };
  }
  if (!isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z)) {
    return { ok: false, replacedOldest: false, reason: "Target tile is not walkable." };
  }
  if (isInsideChurchBuilding(map, targetTile)) {
    return { ok: false, replacedOldest: false, reason: "Cannot plant Bug Injection inside the Church." };
  }

  player.servantMana -= spec.manaCost;
  player.servantCooldowns["SKILL_4"] = spec.cooldown;

  const ownTraps = bugTraps.filter(
    (t) => t.ownerPlayerId === player.playerId && t.turnsRemaining > 0,
  );
  let replacedOldest = false;
  if (ownTraps.length >= BUG_INJECTION_MAX_ACTIVE) {
    const oldestId = ownTraps[0].id;
    const idx = bugTraps.findIndex((t) => t.id === oldestId);
    if (idx >= 0) {
      bugTraps.splice(idx, 1);
      replacedOldest = true;
    }
  }

  const building = getBuildingAt(map, targetTile.x, targetTile.y);
  const detectedShopType = (shopTypeOverride ?? building?.shopType) as ShopType | undefined;

  const trap: BugInjectionTrap = {
    id: `bug_${turnNumber}_${player.playerId}_${bugTraps.length + 1}`,
    ownerPlayerId: player.playerId,
    pos: { ...targetTile },
    ...(detectedShopType ? { shopType: detectedShopType } : {}),
    turnsRemaining: BUG_INJECTION_TURNS,
  };
  bugTraps.push(trap);

  return { ok: true, trap, replacedOldest };
}

export interface BugTriggerRecord {
  trapId: string;
  victimPlayerId: string;
  victimKind: CombatActorKind;
  triggerReason: "TILE_STEP" | "SHOP_PURCHASE";
  damage: number;
}

export interface BugInjectionTriggerResult {
  triggered: BugTriggerRecord[];
  alerts: PersonalAlertRecord[];
  events: TurnLogEvent[];
}

/**
 * Resolves Bug Injection triggers when an enemy steps onto a trapped tile
 * or makes a purchase at a trapped Shop. Deals Magical 60 + 14% MANA and
 * applies REVEALED (2t) to B.B.
 */
export function resolveBbBugInjectionTriggers(params: {
  bugTraps: BugInjectionTrap[];
  bbOwner: CombatPlayerState;
  enemies: ReadonlyArray<CombatPlayerState>;
  bbEffStats?: ServantStats;
  enemyServantEffStatsById?: ReadonlyMap<string, ServantStats>;
  shopPurchasesThisTurn?: ReadonlyArray<{ playerId: string; shopType: ShopType }>;
  turnNumber: number;
}): BugInjectionTriggerResult {
  const {
    bugTraps,
    bbOwner,
    enemies,
    bbEffStats,
    enemyServantEffStatsById,
    shopPurchasesThisTurn = [],
    turnNumber,
  } = params;

  const effStats = bbEffStats ?? getBbDef().stats;
  const rawDmg = Math.round(60 + effStats.mana * 0.14);

  const triggered: BugTriggerRecord[] = [];
  const alerts: PersonalAlertRecord[] = [];
  const events: TurnLogEvent[] = [];

  for (let i = bugTraps.length - 1; i >= 0; i--) {
    const trap = bugTraps[i];
    if (trap.ownerPlayerId !== bbOwner.playerId || trap.turnsRemaining <= 0) continue;

    let matchedVictim: {
      player: CombatPlayerState;
      kind: CombatActorKind;
      reason: "TILE_STEP" | "SHOP_PURCHASE";
    } | null = null;

    for (const enemy of enemies) {
      if (enemy.playerId === bbOwner.playerId || enemy.eliminated) continue;

      if (
        trap.shopType &&
        shopPurchasesThisTurn.some(
          (sp) => sp.playerId === enemy.playerId && sp.shopType === trap.shopType,
        )
      ) {
        matchedVictim = { player: enemy, kind: "MASTER", reason: "SHOP_PURCHASE" };
        break;
      }

      if (
        enemy.pos.x === trap.pos.x &&
        enemy.pos.y === trap.pos.y &&
        enemy.pos.z === trap.pos.z
      ) {
        matchedVictim = { player: enemy, kind: "MASTER", reason: "TILE_STEP" };
        break;
      }

      if (
        enemy.servantMaterialized &&
        enemy.servantPos.x === trap.pos.x &&
        enemy.servantPos.y === trap.pos.y &&
        enemy.servantPos.z === trap.pos.z
      ) {
        matchedVictim = { player: enemy, kind: "SERVANT", reason: "TILE_STEP" };
        break;
      }
    }

    if (!matchedVictim) continue;

    const { player: victim, kind, reason } = matchedVictim;
    const tMasterDef = getMasterDefLocal(victim.masterId);
    const tMasterDerived = computeMasterDerived(tMasterDef.stats, tMasterDef.passiveFlags);
    const tServantDef = getServantDefLocal(victim.servantId);
    const tServantDerived = computeServantDerived(
      enemyServantEffStatsById?.get(victim.playerId) ?? tServantDef.stats,
      tServantDef,
    );

    const endRed =
      kind === "MASTER"
        ? tMasterDerived.endDamageReduction
        : tServantDerived.endDamageReduction;

    const damage = computeFinalDamage({
      rawDamage: rawDmg,
      targetEndReductionPct: endRed,
      otherReductionsPct: getTargetOtherMagicReductionPct(victim, kind),
    });

    if (kind === "MASTER") {
      const res = applyShieldAndHpDamage(victim.hp, victim.shield, damage);
      victim.hp = res.nextHp;
      victim.shield = res.nextShield;
      upsertStatus(
        victim.masterStatuses,
        "REVEALED",
        BUG_INJECTION_REVEAL_TURNS,
        bbOwner.playerId,
      );
    } else {
      const res = applyShieldAndHpDamage(victim.servantHp, victim.servantShield, damage);
      victim.servantHp = res.nextHp;
      victim.servantShield = res.nextShield;
      const dur = applyBbSelfModification(
        victim.servantId,
        "DEBUFF",
        BUG_INJECTION_REVEAL_TURNS,
      );
      upsertStatus(victim.servantStatuses, "REVEALED", dur, bbOwner.playerId);
    }

    bbOwner.combatCooldownTurns = 2;
    victim.combatCooldownTurns = 2;

    bugTraps.splice(i, 1);
    triggered.push({
      trapId: trap.id,
      victimPlayerId: victim.playerId,
      victimKind: kind,
      triggerReason: reason,
      damage,
    });

    alerts.push(
      {
        id: `alert_${turnNumber}_${victim.playerId}_bug_victim_${trap.id}`,
        recipientPlayerId: victim.playerId,
        kind: "BUG_INJECTION_TRIGGERED" as PersonalAlertRecord["kind"],
        message: `Bug Injection detonated (${reason === "SHOP_PURCHASE" ? "Shop Trap" : "Tile Trap"}) for ${damage} Magical dmg and Revealed your ${kind.toLowerCase()} for ${BUG_INJECTION_REVEAL_TURNS}t!`,
        turnNumber,
      },
      {
        id: `alert_${turnNumber}_${bbOwner.playerId}_bug_owner_${trap.id}`,
        recipientPlayerId: bbOwner.playerId,
        kind: "BUG_INJECTION_TRIGGERED" as PersonalAlertRecord["kind"],
        message: `Bug Injection triggered on ${victim.displayName}'s ${kind.toLowerCase()} (${damage} Magical dmg · Revealed ${BUG_INJECTION_REVEAL_TURNS}t).`,
        turnNumber,
      },
    );

    events.push({
      phase: 2,
      visibility: "INVOLVED_OR_LOS",
      kind: "TRAP_HIT",
      actorPlayerId: bbOwner.playerId,
      actorKind: "SERVANT",
      targetPlayerId: victim.playerId,
      targetKind: kind,
      pos: trap.pos,
      targetPos: kind === "MASTER" ? victim.pos : victim.servantPos,
      skillLabel: "Bug Injection",
      redactedSkillLabel: "Digital Trap",
      damage,
    });
  }

  return { triggered, alerts, events };
}

export interface CccHitUnitRecord {
  targetPlayerId: string;
  targetKind: CombatActorKind;
  damage: number;
  crit: boolean;
  manaDrained: number;
  fromPos: GridCoord;
  shuffledPos: GridCoord;
}

export interface CursedCuttingCraterResult {
  executed: boolean;
  hits: CccHitUnitRecord[];
  evadedCount: number;
  reactionResolutions: ReactionResolutionRecord[];
  alerts: PersonalAlertRecord[];
  events: TurnLogEvent[];
  reason?: string;
}

/**
 * NP: C.C.C. (Cursed Cutting Crater) — Phase 4, 5x5 Area, Range 6, 340 Mana, CD 13t.
 * Magical 160 + 24% MANA, drains 120 Mana, randomly shuffles positions of all hit
 * enemies within walkable tiles of the 5x5 area, honoring Ranged Evasion (1d100 < Target AGI).
 */
export function resolveBbCursedCuttingCrater(params: {
  map: SectorMapData;
  attacker: CombatPlayerState;
  targetCenter: GridCoord;
  allPlayers: ReadonlyArray<CombatPlayerState>;
  bbEffStats?: ServantStats;
  preUnitPositions?: ReadonlyMap<string, GridCoord>;
  targetServantEffStatsById?: ReadonlyMap<string, ServantStats>;
  boundedFields?: ReadonlyArray<AuthoritativeBoundedField>;
  blockedDoors?: ReadonlySet<string>;
  smokeTiles?: ReadonlySet<string>;
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>;
  turnNumber: number;
  rngMode?: DeterministicRngMode;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
}): CursedCuttingCraterResult {
  const {
    map,
    attacker,
    targetCenter,
    allPlayers,
    bbEffStats,
    preUnitPositions,
    targetServantEffStatsById,
    boundedFields = [],
    blockedDoors,
    smokeTiles,
    ionioiArenas,
    turnNumber,
    rngMode = "NORMAL",
    reactionCheckMode = "NORMAL",
    rng = Math.random,
  } = params;

  const spec = BB_SKILL_SPECS.NP;
  if (attacker.servantId !== "bb" || !attacker.servantMaterialized) {
    return {
      executed: false,
      hits: [],
      evadedCount: 0,
      reactionResolutions: [],
      alerts: [],
      events: [],
      reason: "B.B. must be materialized.",
    };
  }
  if ((attacker.servantCooldowns["NP"] ?? 0) > 0 || attacker.servantMana < spec.manaCost) {
    return {
      executed: false,
      hits: [],
      evadedCount: 0,
      reactionResolutions: [],
      alerts: [],
      events: [],
      reason: "C.C.C. unavailable.",
    };
  }

  const actorPos = attacker.servantPos;
  const dist = Math.hypot(targetCenter.x - actorPos.x, targetCenter.y - actorPos.y);
  if (
    isInsideChurchBuilding(map, actorPos) ||
    dist > spec.range + 0.5 ||
    !canObserverSeeLayer(actorPos.z, targetCenter.z) ||
    !hasLineOfSight(map, actorPos, targetCenter, blockedDoors, smokeTiles, 0, ionioiArenas).visible
  ) {
    return {
      executed: false,
      hits: [],
      evadedCount: 0,
      reactionResolutions: [],
      alerts: [],
      events: [],
      reason: "C.C.C. target area out of range or blocked by LOS.",
    };
  }

  attacker.servantMana -= spec.manaCost;
  attacker.servantCooldowns["NP"] = spec.cooldown;

  const sDef = getBbDef();
  const effStats = bbEffStats ?? sDef.stats;
  const sDerived = computeServantDerived(effStats, sDef);
  const rawDmg = Math.round(160 + effStats.mana * 0.24);

  const walkableIn5x5: GridCoord[] = [];
  for (let dy = -spec.aoeRadius; dy <= spec.aoeRadius; dy++) {
    for (let dx = -spec.aoeRadius; dx <= spec.aoeRadius; dx++) {
      const tx = targetCenter.x + dx;
      const ty = targetCenter.y + dy;
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
      if (!isTileWalkable(map, tx, ty, targetCenter.z)) continue;
      const tilePos: GridCoord = { x: tx, y: ty, z: targetCenter.z };
      if (isInsideChurchBuilding(map, tilePos)) continue;
      walkableIn5x5.push(tilePos);
    }
  }

  // Fisher-Yates shuffle of walkable tiles using provided rng
  for (let i = walkableIn5x5.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = walkableIn5x5[i];
    walkableIn5x5[i] = walkableIn5x5[j];
    walkableIn5x5[j] = tmp;
  }

  const hits: CccHitUnitRecord[] = [];
  const reactionResolutions: ReactionResolutionRecord[] = [];
  const alerts: PersonalAlertRecord[] = [];
  const events: TurnLogEvent[] = [];
  let evadedCount = 0;

  const pendingShuffleTargets: Array<{
    owner: CombatPlayerState;
    kind: CombatActorKind;
    fromPos: GridCoord;
    damage: number;
    crit: boolean;
    manaDrained: number;
  }> = [];

  for (const targetOwner of allPlayers) {
    if (targetOwner.playerId === attacker.playerId || targetOwner.eliminated) continue;

    const tryUnit = (kind: CombatActorKind, tPos: GridCoord) => {
      const outcome = resolveBbAreaMagicalUnitStrike({
        attacker,
        actorPos,
        targetOwner,
        kind,
        tPos,
        targetCenter,
        aoeRadius: spec.aoeRadius,
        rawDmg,
        sDerivedHitRanged: sDerived.hitRanged,
        sDerivedCritPct: sDerived.critAndCcResist,
        skillLabel: spec.name,
        redactedSkillLabel: "Noble Phantasm Area",
        isNp: true,
        idTag: "ccc",
        preUnitPositions,
        targetServantEffStatsById,
        boundedFields,
        blockedDoors,
        smokeTiles,
        ionioiArenas,
        turnNumber,
        rngMode,
        reactionCheckMode,
        rng,
        map,
      });
      if (!outcome) return;
      if (outcome.evaded) {
        evadedCount += 1;
        if (outcome.reactionResolution) reactionResolutions.push(outcome.reactionResolution);
        if (outcome.evadeEvent) events.push(outcome.evadeEvent);
        return;
      }
      if (outcome.reactionResolution) {
        reactionResolutions.push(outcome.reactionResolution);
      }
      if (!outcome.hit) return;

      const { damage, crit } = outcome;
      let manaDrained = 0;
      if (kind === "MASTER") {
        manaDrained = Math.min(targetOwner.mana, CCC_MANA_DRAIN);
        targetOwner.mana = Math.max(0, targetOwner.mana - CCC_MANA_DRAIN);
      } else {
        manaDrained = Math.min(targetOwner.servantMana, CCC_MANA_DRAIN);
        targetOwner.servantMana = Math.max(0, targetOwner.servantMana - CCC_MANA_DRAIN);
      }

      attacker.combatCooldownTurns = 2;
      targetOwner.combatCooldownTurns = 2;

      pendingShuffleTargets.push({
        owner: targetOwner,
        kind,
        fromPos: { ...tPos },
        damage,
        crit,
        manaDrained,
      });
    };

    tryUnit("MASTER", targetOwner.pos);
    if (targetOwner.servantMaterialized) {
      tryUnit("SERVANT", targetOwner.servantPos);
    }
  }

  // Assign distinct shuffled walkable tiles within the 5x5 area to each hit target
  for (let idx = 0; idx < pendingShuffleTargets.length; idx++) {
    const entry = pendingShuffleTargets[idx];
    let dest = walkableIn5x5[idx] ?? entry.fromPos;
    if (
      walkableIn5x5.length > 1 &&
      dest.x === entry.fromPos.x &&
      dest.y === entry.fromPos.y
    ) {
      const alt = walkableIn5x5[(idx + 1) % walkableIn5x5.length];
      if (alt) dest = alt;
    }

    if (entry.kind === "MASTER") {
      entry.owner.pos = { ...dest };
    } else {
      entry.owner.servantPos = { ...dest };
    }

    hits.push({
      targetPlayerId: entry.owner.playerId,
      targetKind: entry.kind,
      damage: entry.damage,
      crit: entry.crit,
      manaDrained: entry.manaDrained,
      fromPos: entry.fromPos,
      shuffledPos: { ...dest },
    });

    alerts.push({
      id: `alert_${turnNumber}_${entry.owner.playerId}_ccc_${entry.kind}`,
      recipientPlayerId: entry.owner.playerId,
      kind: "CCC_SHUFFLE" as PersonalAlertRecord["kind"],
      message: `C.C.C. dealt ${entry.damage} Magical dmg, drained ${entry.manaDrained} Mana, and warped your ${entry.kind.toLowerCase()} to (${dest.x},${dest.y},z=${dest.z})!`,
      turnNumber,
    });
    events.push({
      phase: 4,
      visibility: "PUBLIC",
      kind: "ATTACK_HIT",
      actorPlayerId: attacker.playerId,
      actorKind: "SERVANT",
      targetPlayerId: entry.owner.playerId,
      targetKind: entry.kind,
      pos: actorPos,
      targetPos: dest,
      skillLabel: spec.name,
      redactedSkillLabel: "Noble Phantasm Area",
      isNp: true,
      damage: entry.damage,
      crit: entry.crit,
      pushedTo: dest,
    });
  }

  return {
    executed: true,
    hits,
    evadedCount,
    reactionResolutions,
    alerts,
    events,
  };
}

export interface BbBasicAttackResult {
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
 * B.B.'s unique Range 4 AIM Magical Basic Attack (`25 + 12% MANA`) honoring Ranged Evasion.
 */
export function resolveBbBasicAttack(params: {
  map: SectorMapData;
  attacker: CombatPlayerState;
  target: CombatPlayerState;
  targetKind: CombatActorKind;
  bbEffStats?: ServantStats;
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
}): BbBasicAttackResult {
  const {
    map,
    attacker,
    target,
    targetKind,
    bbEffStats,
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

  const spec = BB_SKILL_SPECS.BASIC;
  if (attacker.servantId !== "bb" || !attacker.servantMaterialized) {
    return { executed: false, hit: false, evaded: false, damage: 0, crit: false, events: [], reason: "B.B. must be materialized." };
  }

  const actorPos = attacker.servantPos;
  const tPos = targetKind === "MASTER" ? target.pos : target.servantPos;
  if (isInsideChurchBuilding(map, actorPos) || isInsideChurchBuilding(map, tPos)) {
    return { executed: false, hit: false, evaded: false, damage: 0, crit: false, events: [], reason: "Combat disabled inside the Church." };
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
    dist > spec.range + 0.5 ||
    !canObserverSeeLayer(actorPos.z, checkPos.z) ||
    isUnitProtectedByBoundedField(map, boundedFields, attacker.playerId, actorPos, checkPos) ||
    !hasLineOfSight(map, actorPos, checkPos, blockedDoors, smokeTiles, 0, ionioiArenas).visible
  ) {
    return { executed: false, hit: false, evaded: false, damage: 0, crit: false, events: [], reason: "Target out of Range 4 or blocked." };
  }

  attacker.combatCooldownTurns = 2;
  target.combatCooldownTurns = 2;

  let reactionResolution: ReactionResolutionRecord | undefined;
  let forceHitFromEvasionFail = false;

  if (targetMovedOutOfTile && !target.isSleeping) {
    const threshold = getTargetNormalizedAgi(
      target,
      targetKind,
      targetServantEffStats,
    );
    const check = rollReactionAttributeCheck(threshold, reactionCheckMode, rng);
    if (check.passed) {
      reactionResolution = {
        id: `react_${turnNumber}_${attacker.playerId}_bb_basic_${target.playerId}`,
        turnNumber,
        kind: "RANGED_EVADE_PASS",
        attackerPlayerId: attacker.playerId,
        attackerKind: "SERVANT",
        targetPlayerId: target.playerId,
        targetKind,
        skillLabel: spec.name,
        redactedSkillLabel: "Ranged Basic Attack",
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
        events: [],
      };
    }
    forceHitFromEvasionFail = true;
    reactionResolution = {
      id: `react_${turnNumber}_${attacker.playerId}_bb_basic_${target.playerId}`,
      turnNumber,
      kind: "RANGED_EVADE_FAIL",
      attackerPlayerId: attacker.playerId,
      attackerKind: "SERVANT",
      targetPlayerId: target.playerId,
      targetKind,
      skillLabel: spec.name,
      redactedSkillLabel: "Ranged Basic Attack",
      roll: check.roll,
      targetAgiThreshold: check.threshold,
      passed: false,
    };
  }

  const sDef = getBbDef();
  const effStats = bbEffStats ?? sDef.stats;
  const sDerived = computeServantDerived(effStats, sDef);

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
    : computeHitChance(sDerived.hitRanged, targetDodge, 0);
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
      (rngMode === "NORMAL" && rng() * 100 <= sDerived.critAndCcResist));
  const rawDamage = Math.round(25 + effStats.mana * 0.12);
  const endRed =
    targetKind === "MASTER"
      ? tMasterDerived.endDamageReduction
      : tServantDerived.endDamageReduction;
  const damage = computeFinalDamage({
    rawDamage,
    critMult: target.isSleeping ? 2 : crit ? 1.5 : 1,
    targetEndReductionPct: endRed,
    otherReductionsPct: getTargetOtherMagicReductionPct(target, targetKind),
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
        redactedSkillLabel: "Ranged Basic Attack",
        damage,
        crit,
        hitPct: finalHit,
      },
    ],
  };
}
