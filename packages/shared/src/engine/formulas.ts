import type {
  MasterDerivedStatus,
  MasterPassiveFlags,
  MasterStats,
  RankLetter,
  ServantDerivedStatus,
  ServantStats,
} from "../types/characters.js";

export const MASTER_POINT_POOL = 300;
export const MASTER_STAT_MIN = 5;
export const MASTER_STAT_MAX = 100;
export const SERVANT_STAT_MIN = 1;
export const SERVANT_STAT_MAX = 1000;

export const BASE_MASTER_HP = 100;
export const BASE_MASTER_MANA = 100;
export const BASE_MASTER_STAMINA = 100;

// Movement budgets (Option 1: Exploration vs. Tactical Combat scaling)
export const BASE_MASTER_COMBAT_MOV = 5;
export const BASE_MASTER_COMBAT_SPRINT = 10;
export const BASE_MASTER_EXPLORATION_MOV = 10;
export const BASE_MASTER_EXPLORATION_SPRINT = 18;
export const BASE_MASTER_MOV = BASE_MASTER_COMBAT_MOV;

export const NPC_CIVILIAN_MIN_MOV = 9;
export const NPC_CIVILIAN_MAX_MOV = 11;
export const SERVANT_EXPLORATION_MOV_MULTIPLIER = 2;
export const COMBAT_COOLDOWN_TURNS = 2;

// 24-Turn Day Clock: 10 Day turns (06:00-18:00) + 14 Night turns (18:00-06:00)
export const TURNS_PER_DAY = 24;
export const DAY_TURNS = 10;
export const NIGHT_TURNS = 14;
export const MAX_WAR_DAYS = 14;

export const STARTING_YEN = 300;
export const DAILY_STIPEND_YEN = 150;

export function getStartingYen(masterId: string): number {
  return masterId === "tokiomi" ? Math.round(STARTING_YEN * 1.3) : STARTING_YEN;
}

export function getDailyStipendYen(masterId: string): number {
  return masterId === "tokiomi" ? Math.round(DAILY_STIPEND_YEN * 1.3) : DAILY_STIPEND_YEN;
}

export const MIN_TURN_DURATION_SEC = 30;
export const MAX_TURN_DURATION_SEC = 60;
export const DEFAULT_TURN_DURATION_SEC = 35;
export const TURN_DURATION_WARNING_SEC = 35;
export const TURN_DURATION_MS = DEFAULT_TURN_DURATION_SEC * 1000;

/**
 * Clamps a room's configured turn duration (in ms) to whole seconds in [30s, 60s],
 * falling back to the 35s default when missing or non-finite.
 */
export function clampTurnDurationMs(ms?: number): number {
  if (typeof ms !== "number" || !Number.isFinite(ms)) {
    return TURN_DURATION_MS;
  }
  const sec = clamp(
    Math.round(ms / 1000),
    MIN_TURN_DURATION_SEC,
    MAX_TURN_DURATION_SEC,
  );
  return sec * 1000;
}
export const MAX_SPRINT_STAMINA_COST = 50;
export const STAMINA_REGEN_PER_TURN = 15;
export const LEYLINE_MASTER_MANA_REGEN = 25;
export const LEYLINE_SERVANT_MANA_REGEN = 40;
export const STANDARD_MANA_TRANSFER_MAX = 50;
export const STANDARD_MANA_TRANSFER_MIN = 10;

export const CREST_WORMS_MANA_PER_HP = 1.5;
export const CREST_WORMS_MANA_TRANSFER_HP_MULT = 2;
export const CREST_WORMS_OOC_REGEN_HP = 9.5;
export const SPIRIT_FORM_TOGGLE_COOLDOWN_TURNS = 2;

export interface CrestWormsPaymentResult {
  canAfford: boolean;
  manaSpent: number;
  hpSpent: number;
  usedCrestWorms: boolean;
  reason?: string;
}

/**
 * Returns maximum effective Mana Kariya can pay using Mana + Crest Worms HP conversion
 * (`hpCostMultiplier = 2` for Mana Transfer, `1` for regular Master skills).
 */
export function getKariyaCrestWormsMaxMana(
  currentMana: number,
  currentHp: number,
  hpCostMultiplier = 1,
): number {
  const effectiveManaPerHp = CREST_WORMS_MANA_PER_HP / Math.max(1, hpCostMultiplier);
  return Math.max(0, currentMana) + Math.floor(Math.max(0, currentHp - 1) * effectiveManaPerHp);
}

/**
 * Resolves a Master's Mana (and optional fixed HP) cost, applying Kariya Matou's
 * Crest Worms passive (1 HP = 1.5 Mana normally, or 2x HP cost for Mana Transfer, leaving >= 1 HP).
 */
export function computeCrestWormsManaPayment(
  masterId: string,
  currentMana: number,
  currentHp: number,
  manaCost: number,
  fixedHpCost = 0,
  hpCostMultiplier = 1,
): CrestWormsPaymentResult {
  if (currentHp - fixedHpCost < 1) {
    return {
      canAfford: false,
      manaSpent: 0,
      hpSpent: 0,
      usedCrestWorms: false,
      reason: `Insufficient HP (requires ${fixedHpCost} HP leaving at least 1 HP).`,
    };
  }
  const availableHpForMana = currentHp - fixedHpCost - 1;
  if (currentMana >= manaCost) {
    return {
      canAfford: true,
      manaSpent: manaCost,
      hpSpent: fixedHpCost,
      usedCrestWorms: false,
    };
  }
  if (masterId !== "kariya") {
    return {
      canAfford: false,
      manaSpent: 0,
      hpSpent: 0,
      usedCrestWorms: false,
      reason: `Insufficient Mana (${currentMana}/${manaCost}).`,
    };
  }
  const safeMana = Math.max(0, currentMana);
  const shortfall = manaCost - safeMana;
  const effectiveManaPerHp = CREST_WORMS_MANA_PER_HP / Math.max(1, hpCostMultiplier);
  const hpForMana = Math.ceil(shortfall / effectiveManaPerHp);
  if (hpForMana > availableHpForMana) {
    return {
      canAfford: false,
      manaSpent: 0,
      hpSpent: 0,
      usedCrestWorms: false,
      reason: `Insufficient Mana/HP (Crest Worms requires ${hpForMana} HP and must leave >= 1 HP).`,
    };
  }
  return {
    canAfford: true,
    manaSpent: safeMana,
    hpSpent: fixedHpCost + hpForMana,
    usedCrestWorms: hpForMana > 0,
  };
}

export const SERVANT_DAILY_MANA_UPKEEP: Record<string, number> = {
  artoria: 60,
  diarmuid: 50,
  gilgamesh: 30,
  iskandar: 50,
  gilles: 0,
  hassan: 35,
  lancelot: 70,
  bb: 50,
};

export function getServantDailyManaUpkeep(servantId: string): number {
  return SERVANT_DAILY_MANA_UPKEEP[servantId] ?? 50;
}

export type MovementMode = "EXPLORATION" | "COMBAT";
export type DayPhase = "DAY" | "NIGHT";

export interface TurnTimeInfo {
  turnInDay: number;
  phase: DayPhase;
  clockText: string;
  minutesFromStart: number;
}

export const BASE_SERVANT_HP = 300;
export const BASE_SERVANT_MANA = 300;
export const BASE_SERVANT_TETHER_RANGE = 15;

const MASTER_RANK_THRESHOLDS: ReadonlyArray<{ max: number; rank: RankLetter }> = [
  { max: 5, rank: "E-" },
  { max: 11, rank: "E" },
  { max: 16, rank: "E+" },
  { max: 21, rank: "D-" },
  { max: 27, rank: "D" },
  { max: 32, rank: "D+" },
  { max: 37, rank: "C-" },
  { max: 43, rank: "C" },
  { max: 48, rank: "C+" },
  { max: 54, rank: "B-" },
  { max: 59, rank: "B" },
  { max: 65, rank: "B+" },
  { max: 72, rank: "A-" },
  { max: 79, rank: "A" },
  { max: 85, rank: "A+" },
  { max: 90, rank: "S-" },
  { max: 95, rank: "S" },
  { max: 100, rank: "S+" },
];

const SERVANT_RANK_THRESHOLDS: ReadonlyArray<{ max: number; rank: RankLetter }> = [
  { max: 50, rank: "E-" },
  { max: 110, rank: "E" },
  { max: 160, rank: "E+" },
  { max: 210, rank: "D-" },
  { max: 270, rank: "D" },
  { max: 320, rank: "D+" },
  { max: 370, rank: "C-" },
  { max: 430, rank: "C" },
  { max: 480, rank: "C+" },
  { max: 540, rank: "B-" },
  { max: 590, rank: "B" },
  { max: 650, rank: "B+" },
  { max: 720, rank: "A-" },
  { max: 790, rank: "A" },
  { max: 850, rank: "A+" },
  { max: 900, rank: "S-" },
  { max: 950, rank: "S" },
  { max: 1000, rank: "S+" },
];

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getMasterRank(value: number): RankLetter {
  const clamped = clamp(Math.round(value), 1, MASTER_STAT_MAX);
  for (const tier of MASTER_RANK_THRESHOLDS) {
    if (clamped <= tier.max) return tier.rank;
  }
  return "S+";
}

export function getServantRank(value: number): RankLetter {
  const clamped = clamp(Math.round(value), SERVANT_STAT_MIN, SERVANT_STAT_MAX);
  for (const tier of SERVANT_RANK_THRESHOLDS) {
    if (clamped <= tier.max) return tier.rank;
  }
  return "S+";
}

export function sumMasterPool(stats: MasterStats): number {
  return stats.str + stats.agi + stats.mc + stats.end + stats.int + stats.aim;
}

export function validateMasterPool(stats: MasterStats): {
  total: number;
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const entries = Object.entries(stats) as Array<[keyof MasterStats, number]>;
  for (const [key, val] of entries) {
    if (val < MASTER_STAT_MIN) {
      errors.push(`${key.toUpperCase()} (${val}) is below minimum (${MASTER_STAT_MIN})`);
    }
    if (val > MASTER_STAT_MAX) {
      errors.push(`${key.toUpperCase()} (${val}) exceeds maximum (${MASTER_STAT_MAX})`);
    }
  }
  const total = sumMasterPool(stats);
  if (total !== MASTER_POINT_POOL) {
    errors.push(`Total stat points (${total}) must equal required pool (${MASTER_POINT_POOL})`);
  }
  return {
    total,
    valid: errors.length === 0,
    errors,
  };
}

export function computeMasterDerived(
  stats: MasterStats,
  flags?: MasterPassiveFlags,
): MasterDerivedStatus {
  const hpMult = flags?.kireiScaling ? 4.5 : 2.5;
  const staminaMult = flags?.kireiScaling ? 3.0 : 1.5;

  return {
    hpMax: Math.round(BASE_MASTER_HP + stats.end * hpMult),
    staminaMax: Math.round(BASE_MASTER_STAMINA + stats.end * staminaMult),
    manaMax: Math.round(BASE_MASTER_MANA + stats.mc * 3.0),
    mov: BASE_MASTER_COMBAT_MOV,
    combatSprintMov: BASE_MASTER_COMBAT_SPRINT,
    explorationMov: BASE_MASTER_EXPLORATION_MOV,
    explorationSprintMov: BASE_MASTER_EXPLORATION_SPRINT,
    hitMelee: Math.round(78 + stats.str * 0.25),
    hitRanged: Math.round(78 + stats.aim * 0.25),
    dodge: Math.round(3 + stats.agi * 0.18),
    endDamageReduction: Number((stats.end * 0.2).toFixed(1)),
    notebookSpeed: Number(
      (0.7 + stats.int * 0.008 + (flags?.waverNotebookBonus ?? 0)).toFixed(2),
    ),
    basicAttackDamage: Math.round(10 + stats.str * 0.35),
    poolTotal: sumMasterPool(stats),
  };
}

export function computeServantDerived(
  stats: ServantStats,
  base: { mov: number; range: number; tetherRange: number },
): ServantDerivedStatus {
  return {
    hpMax: Math.round(BASE_SERVANT_HP + stats.end * 1.0),
    manaMax: Math.round(BASE_SERVANT_MANA + stats.mana * 0.8),
    mov: base.mov,
    explorationMov: base.mov * SERVANT_EXPLORATION_MOV_MULTIPLIER,
    range: base.range,
    tetherRange: base.tetherRange,
    hitMelee: Math.round(85 + stats.str / 45),
    hitRanged: Math.round(82 + stats.aim / 40),
    dodge: Math.round(3 + stats.agi / 50),
    critAndCcResist: Math.round(stats.lck / 50),
    endDamageReduction: Number((stats.end * 0.025).toFixed(1)),
    basicMeleeDamage: Math.round(30 + stats.str * 0.12),
  };
}

export function computeHitChance(
  attackerHit: number,
  targetDodge: number,
  terrainMod = 0,
): number {
  return clamp(Math.round(attackerHit - targetDodge + terrainMod), 20, 98);
}

export interface DamageSimulationInput {
  rawDamage: number;
  critMult?: number;
  entityMult?: number;
  targetEndReductionPct: number;
  otherReductionsPct?: number;
}

export function computeFinalDamage({
  rawDamage,
  critMult = 1,
  entityMult = 1,
  targetEndReductionPct,
  otherReductionsPct = 0,
}: DamageSimulationInput): number {
  const endFactor = 1 - clamp(targetEndReductionPct, 0, 90) / 100;
  const otherFactor = 1 - clamp(otherReductionsPct, 0, 95) / 100;
  return Math.max(1, Math.round(rawDamage * critMult * entityMult * endFactor * otherFactor));
}

const BOUNDED_BREACH_PENALTY: Record<1 | 2 | 3 | 4, number> = {
  1: 0,
  2: 12,
  3: 24,
  4: 38,
};

export function computeBoundedBreachTarget(
  masterInt: number,
  boundedLevel: 1 | 2 | 3 | 4,
  waverBonus = 0,
): number {
  return clamp(
    Math.round(25 + masterInt * 0.65) - BOUNDED_BREACH_PENALTY[boundedLevel] + waverBonus,
    5,
    95,
  );
}

export function computeIdentifyServantTarget(masterInt: number, progressPct: number): number {
  if (progressPct >= 100) return 100;
  if (progressPct < 50) return 0;
  let progressBonus = 15;
  if (progressPct >= 80) progressBonus = 40;
  else if (progressPct >= 60) progressBonus = 28;
  return clamp(Math.round(masterInt * 0.5 + progressBonus), 10, 95);
}

export function computeInvestigatePeopleTarget(masterInt: number, streak = 0): number {
  return clamp(Math.round(30 + masterInt * 0.65) - Math.max(0, streak) * 10, 5, 95);
}

export function computeSearchFootprintsTarget(masterInt: number): number {
  return clamp(Math.round(25 + masterInt * 0.65), 10, 95);
}

// Sense Magic & Marked Dossier Tracking constants
export const SENSE_MAGIC_RANGE = 10;
export const SENSE_MAGIC_COOLDOWN_TURNS = 3;
export const SENSE_MAGIC_MANA_COST = 10;
export const SENSE_MAGIC_LOS_PING_RADIUS = 2;
export const SENSE_MAGIC_NO_LOS_PING_RADIUS = 4;
export const MAX_MARKED_DOSSIERS = 2;
export const TRACKS_SEARCH_RADIUS = 15;

export function computeSenseMagicTarget(mc: number): number {
  return clamp(Math.round(mc), 5, 95);
}

export const FOOTPRINT_TRAIL_COLORS = [
  "#38bdf8",
  "#fb7185",
  "#4ade80",
  "#facc15",
  "#c084fc",
  "#fb923c",
  "#f472b6",
  "#2dd4bf",
] as const;

export function getFootprintTrailColor(slotIndex: number): string {
  const idx = ((Math.max(1, Math.floor(slotIndex)) - 1) % FOOTPRINT_TRAIL_COLORS.length + FOOTPRINT_TRAIL_COLORS.length) % FOOTPRINT_TRAIL_COLORS.length;
  return FOOTPRINT_TRAIL_COLORS[idx];
}

export function computeTetherUpkeepMultiplier(
  distanceTiles: number,
  tetherLimit: number,
): number {
  if (distanceTiles <= tetherLimit) return 1;
  const excess = distanceTiles - tetherLimit;
  return 1 + Math.ceil(excess / 5) * 0.5;
}

/**
 * Progressive Master-Servant tether upkeep per turn when materialized beyond Tether Range.
 * Scales with excess distance (per 5-tile step) and consecutive turns spent out of range.
 * Gilgamesh's Independent Action (A) halves both distance and turn escalation penalties.
 */
export function computeProgressiveTetherUpkeep(
  servantId: string,
  distanceTiles: number,
  tetherLimit: number,
  consecutiveTurnsOut = 1,
): number {
  if (distanceTiles <= tetherLimit) return 0;
  const distStep = servantId === "gilgamesh" ? 0.25 : 0.5;
  const turnStep = servantId === "gilgamesh" ? 0.2 : 0.4;
  const distMult = 1 + Math.ceil((distanceTiles - tetherLimit) / 5) * distStep;
  const turnMult = 1 + Math.max(0, consecutiveTurnsOut - 1) * turnStep;
  return Math.round(10 * distMult * turnMult);
}

/**
 * Maps a 1-indexed turn within an in-game day (1..24) to its Day/Night phase
 * and formatted 24h HH:MM clock string (Day: 10 turns 06:00-18:00; Night: 14 turns 18:00-06:00).
 */
export function getTurnTimeInfo(turnInDay: number): TurnTimeInfo {
  const clampedTurn = clamp(Math.floor(turnInDay), 1, TURNS_PER_DAY);
  const phase: DayPhase = clampedTurn <= DAY_TURNS ? "DAY" : "NIGHT";

  const minutesFromStart =
    phase === "DAY"
      ? (clampedTurn - 1) * (720 / DAY_TURNS)
      : 720 + Math.round(((clampedTurn - DAY_TURNS - 1) * 720) / NIGHT_TURNS);

  const totalClockMinutes = (6 * 60 + minutesFromStart) % (24 * 60);
  const hours = Math.floor(totalClockMinutes / 60);
  const minutes = totalClockMinutes % 60;
  const clockText = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

  return {
    turnInDay: clampedTurn,
    phase,
    clockText,
    minutesFromStart,
  };
}

/** Returns the Master's tile movement budget for the active movement mode and sprint toggle. */
export function getMasterMoveBudget(mode: MovementMode, isSprinting: boolean): number {
  if (mode === "EXPLORATION") {
    return isSprinting ? BASE_MASTER_EXPLORATION_SPRINT : BASE_MASTER_EXPLORATION_MOV;
  }
  return isSprinting ? BASE_MASTER_COMBAT_SPRINT : BASE_MASTER_COMBAT_MOV;
}

/** Returns a Servant's tile movement budget (2x base combat MOV out of combat, 1x in combat). */
export function getServantMoveBudget(baseCombatMov: number, mode: MovementMode): number {
  return mode === "EXPLORATION"
    ? baseCombatMov * SERVANT_EXPLORATION_MOV_MULTIPLIER
    : baseCombatMov;
}

/**
 * Computes proportional Sprint Stamina cost (0 when within normal move limit,
 * scaling up to MAX_SPRINT_STAMINA_COST = 50 at maximum Sprint distance).
 */
export function computeSprintStaminaCost(
  steps: number,
  mode: MovementMode,
  sprintStaminaMult = 1,
): number {
  const normalBudget = getMasterMoveBudget(mode, false);
  if (steps <= normalBudget) return 0;

  const sprintBudget = getMasterMoveBudget(mode, true);
  const maxExtra = Math.max(1, sprintBudget - normalBudget);
  const extra = clamp(steps - normalBudget, 0, maxExtra);
  const baseCost = Math.min(
    MAX_SPRINT_STAMINA_COST,
    Math.max(1, Math.round((extra / maxExtra) * MAX_SPRINT_STAMINA_COST)),
  );
  if (sprintStaminaMult === 1) return baseCost;
  return Math.max(1, Math.round(baseCost * sprintStaminaMult));
}

/** Returns the minimum Stamina required to sprint even 1 extra tile in the given mode. */
export function getMinSprintStepCost(mode: MovementMode, sprintStaminaMult = 1): number {
  return computeSprintStaminaCost(getMasterMoveBudget(mode, false) + 1, mode, sprintStaminaMult);
}

/**
 * Returns the maximum tile steps a Master can move this turn given their mode and current Stamina.
 */
export function getAffordableSprintSteps(
  mode: MovementMode,
  currentStamina: number,
  sprintStaminaMult = 1,
): number {
  const normalBudget = getMasterMoveBudget(mode, false);
  const sprintBudget = getMasterMoveBudget(mode, true);
  for (let steps = sprintBudget; steps > normalBudget; steps--) {
    if (computeSprintStaminaCost(steps, mode, sprintStaminaMult) <= currentStamina) {
      return steps;
    }
  }
  return normalBudget;
}

export type DeterministicReactionCheckMode = "NORMAL" | "FORCE_PASS" | "FORCE_FAIL";

export interface ReactionAttributeCheckResult {
  roll: number;
  threshold: number;
  passed: boolean;
}

/**
 * Universal Reaction-phase / reactive attribute check (`1d100 < Target Attribute`).
 * Masters use their native 1-100 scale; Servants use `Math.round(stat / 10)`.
 */
export function rollReactionAttributeCheck(
  threshold: number,
  mode: DeterministicReactionCheckMode = "NORMAL",
  rng: () => number = Math.random,
): ReactionAttributeCheckResult {
  const clampedThreshold = clamp(Math.round(threshold), 0, 100);
  if (mode === "FORCE_PASS") {
    const roll = 1;
    return { roll, threshold: clampedThreshold, passed: clampedThreshold > 1 };
  }
  if (mode === "FORCE_FAIL") {
    const roll = 100;
    return { roll, threshold: clampedThreshold, passed: false };
  }
  const roll = Math.floor(rng() * 100) + 1;
  return { roll, threshold: clampedThreshold, passed: roll < clampedThreshold };
}
