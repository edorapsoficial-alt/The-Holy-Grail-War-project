import mastersJson from "../data/masters/fate_zero.json";
import servantsJson from "../data/servants/fate_zero.json";
import {
  areSectorsSameOrAdjacent,
  canUsePublicTransit,
  getLeylineAt,
  getNearbyTransitStation,
  getSectorAt,
  getTransitStationById,
} from "../data/maps/cityMap.js";
import { getBuildingAt, getNearbyStairDestination, getTileAt, isTileWalkable } from "../data/maps/mvpSector.js";
import type {
  MasterDefinition,
  MasterStats,
  ServantClass,
  ServantDefinition,
} from "../types/characters.js";
import type { GridCoord, HeightLayer, SectorMapData } from "../types/map.js";
import type {
  AuthoritativeFootprintMark,
  ClientReactionNotice,
  DaytimeAlertMarker,
  PendingTransitIntent,
  PhaseLogEntry,
  TurnResolutionLog,
  TurnTrigger,
} from "../types/protocol.js";
import {
  BOUNDED_FIELD_BRUTE_FORCE_REBUILD_COOLDOWN,
  BOUNDED_FIELD_OWNER_MANA_REGEN,
  INSPECT_BOUNDED_BASE_PTS,
  distPointToBuilding,
  doesSquareOverlapBuilding,
  doesTileListOverlapBuilding,
  evaluateInspectBoundedRange,
  evaluateNightfallBoundedRolls,
  getBlockedDoorKeysForPlayer,
  getBoundedFieldBuildCost,
  getBoundedFieldDamageMultiplier,
  getBoundedFieldMaxHp,
  getBoundedFieldUpgradeTurns,
  getInteriorStepTileForDoor,
  getNearbyBreachableBoundedField,
  isPlayerAllowedThroughBoundedField,
  isPosInsideBuildingInterior,
  isPosOnBuildingFootprint,
  isPosWithinBoundedAura,
  type AuthoritativeBoundedField,
  type BoundedFieldKits,
  type BoundedFieldLevel,
} from "./boundedFields.js";
import { getServantVisualState, type NotebookProgressRecord } from "./fogOfKnowledge.js";
import {
  ANTI_CAMPING_THRESHOLD_TURNS,
  CHURCH_CONTRACT_REWARD_SEALS,
  CHURCH_CONTRACT_REWARD_YEN,
  COMMAND_SEAL_OVERDRIVE_TURNS,
  SLEEP_AMBUSH_DAMAGE_MULTIPLIER,
  SLEEP_MASTER_HP_MIN,
  SLEEP_MASTER_HP_PCT,
  SLEEP_MASTER_MANA_MIN,
  SLEEP_MASTER_MANA_PCT,
  SLEEP_MASTER_STAMINA_FLAT,
  SLEEP_SERVANT_HEAL_MANA_COST,
  SLEEP_SERVANT_HEAL_PCT,
  STARTING_COMMAND_SEALS,
  canMasterSleepAt,
  findCommandSealServantTile,
  getEffectiveServantStats,
  isInsideChurchBuilding,
  isValidCommandSealTeleportTarget,
  type AuthoritativeChurchContract,
  type ChurchContractReason,
  type CommandSealActivationRecord,
  type CommandSealKind,
} from "./sleepAndSeals.js";
import {
  CREST_WORMS_MANA_TRANSFER_HP_MULT,
  CREST_WORMS_OOC_REGEN_HP,
  DAY_TURNS,
  STANDARD_MANA_TRANSFER_MAX,
  STANDARD_MANA_TRANSFER_MIN,
  STAMINA_REGEN_PER_TURN,
  TURNS_PER_DAY,
  clamp,
  computeBoundedBreachTarget,
  computeCrestWormsManaPayment,
  computeFinalDamage,
  computeHitChance,
  computeInvestigatePeopleTarget,
  computeMasterDerived,
  computeSearchFootprintsTarget,
  computeServantDerived,
  computeSprintStaminaCost,
  computeTetherUpkeepMultiplier,
  getAffordableSprintSteps,
  getDailyStipendYen,
  getFootprintTrailColor,
  getKariyaCrestWormsMaxMana,
  getMasterMoveBudget,
  getServantDailyManaUpkeep,
  getServantMoveBudget,
  getTurnTimeInfo,
  rollReactionAttributeCheck,
  type DeterministicReactionCheckMode,
  type MovementMode,
  type ReactionAttributeCheckResult,
  type TurnTimeInfo,
} from "./formulas.js";
import { isNpcActiveInPhase, type AuthoritativeNpcState } from "./npcSim.js";
import {
  INSECT_PLAGUE_DURATION_TURNS,
  MAX_MERCURY_SENSORS,
  MERCURY_SENSOR_RADIUS,
  MOBILITY_GEAR_DURATION_TURNS,
  SMOKE_GRENADE_TURNS,
  SPY_SWARM_DURATION_TURNS,
  SPY_SWARM_MOV,
  SPY_SWARM_VISION_RADIUS,
  TRAIL_OF_TERROR_DURATION_TURNS,
  TRAIL_OF_TERROR_LURE_RANGE,
  VOLUMEN_COOLDOWN_TURNS,
  computeSmokeBlockedTileKeys,
  createEmptyInventory,
  getConsumableDefinition,
  getMobilityGearDefinition,
  getMobilityGearMoveBonus,
  getMobilityGearSprintMultiplier,
  getWeaponDefinition,
  isImmuneToMagicSensors,
  removeConsumableFromInventory,
  type ConsumableItemId,
  type GroundLootDrop,
  type InsectPlagueZone,
  type MasterInventory,
  type MercurySensorDetection,
  type MercurySensorRecord,
  type ScorchedGroundZone,
  type SmokeCloudRecord,
  type SpySwarmRecord,
  type TrailOfTerrorZone,
  type WeaponItemId,
} from "./economyShops.js";
import { validateMovePath } from "./turnResolver.js";
import { canObserverSeeLayer, hasLineOfSight, hasUnobstructedRay, tileKey } from "./visibility.js";

const MASTERS_DATA = mastersJson as MasterDefinition[];
const SERVANTS_DATA = servantsJson as ServantDefinition[];

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export type CombatActorKind = "MASTER" | "SERVANT";
export type ActionSlot =
  | "BASIC"
  | "SKILL_1"
  | "SKILL_2"
  | "SKILL_3"
  | "SKILL_4"
  | "NP"
  | "INVESTIGATE_PEOPLE"
  | "INSPECT_BOUNDED_FIELD"
  | "SEARCH_FOOTPRINTS"
  | "BUILD_BOUNDED_FIELD"
  | "UPGRADE_BOUNDED_FIELD"
  | "SILENT_BREACH"
  | "MANA_TRANSFER"
  | "COMMAND_SEAL_RECHARGE"
  | "COMMAND_SEAL_TELEPORT"
  | "COMMAND_SEAL_OVERDRIVE"
  | "USE_ITEM";
export type DeterministicRngMode = "NORMAL" | "FORCE_HIT" | "FORCE_CRIT" | "FORCE_MISS";

export type ReactionResolutionKind =
  | "ENKIDU_AGI_PASS"
  | "ENKIDU_AGI_FAIL"
  | "RANGED_EVADE_PASS"
  | "RANGED_EVADE_FAIL"
  | "BOUNDED_BREACH_PASS"
  | "BOUNDED_BREACH_FAIL";

export interface ReactionResolutionRecord {
  id: string;
  turnNumber: number;
  kind: ReactionResolutionKind;
  attackerPlayerId: string;
  attackerKind: CombatActorKind;
  targetPlayerId: string;
  targetKind: CombatActorKind;
  skillLabel: string;
  redactedSkillLabel: string;
  isNp?: boolean;
  roll: number;
  targetAgiThreshold: number;
  passed: boolean;
  hit?: boolean;
  damage?: number;
  fallDamage?: number;
  crit?: boolean;
  extraNote?: string;
}

export type StatusEffectKind =
  | "SILENCED"
  | "ROOTED"
  | "BLINDED"
  | "POISONED"
  | "SNIPER_PERCH"
  | "TIME_ALTER"
  | "CALCULATED_RETREAT"
  | "ADRENALINE_RUSH"
  | "SPORTS_BOOST"
  | "AEGIS_WARD"
  | "OPTICAL_CLOAK"
  | "THERMAL_VISION"
  | "INSTINCT"
  | "MANA_BURST"
  | "TACTICAL_PLAN"
  | "GOLDEN_ARMOR"
  | "COMMAND_SEAL_OVERDRIVE"
  | "CHURCH_BLESSING"
  | "SEAL_BROKEN"
  | "KIREI_CHURCH_DISCOUNT"
  | "GANDR_CURSE"
  | "ELEGANT_BARRIER"
  | "ARISTOCRAT_FLOW_RANGE"
  | "MASTERS_DOMAIN"
  | "BLOOD_SACRIFICE"
  | "REVEALED"
  | "SILENT_PARASITE"
  | "BLEEDING"
  | "SADISTIC_ADRENALINE"
  | "SADISTIC_ROOT_IMMUNE"
  | "CURSED_WOUND"
  | "LOVE_SPOT"
  | "TWIN_SPEAR_WOUND";

export function getMasterManaTransferMultiplier(
  masterStatuses: ReadonlyArray<ActiveStatus>,
): number {
  return masterStatuses.some((s) => s.kind === "SEAL_BROKEN" && s.turnsRemaining > 0)
    ? 0.5
    : 1;
}

export function getEffectiveMasterStats(
  baseStats: MasterStats,
  masterStatuses: ReadonlyArray<ActiveStatus>,
): MasterStats {
  const gandrCursed = masterStatuses.some((s) => s.kind === "GANDR_CURSE" && s.turnsRemaining > 0);
  const loveSpot = masterStatuses.some((s) => s.kind === "LOVE_SPOT" && s.turnsRemaining > 0);
  if (!gandrCursed && !loveSpot) return baseStats;
  const agiMult = (gandrCursed ? 0.85 : 1) * (loveSpot ? 0.85 : 1);
  const aimMult = (gandrCursed ? 0.9 : 1) * (loveSpot ? 0.85 : 1);
  return {
    ...baseStats,
    agi: Math.max(1, Math.round(baseStats.agi * agiMult)),
    aim: Math.max(1, Math.round(baseStats.aim * aimMult)),
  };
}

export interface ActiveStatus {
  kind: StatusEffectKind;
  turnsRemaining: number;
  sourcePlayerId?: string;
  tickDamage?: number;
  markedTargetPlayerId?: string;
  markedTargetKind?: CombatActorKind;
  markedTargetNpcId?: string;
  outOfLosGraceTurns?: number;
  maxHpReduction?: number;
}

export type CombatSkillMode =
  | "DAMAGE_BOOST"
  | "ROOFTOP_LEAP"
  | "ROOFTOP_LEAP_WITH_MASTER"
  | "PLANT_C4"
  | "DETONATE_C4"
  | "TARGET_SELF"
  | "TARGET_OWN_SERVANT"
  | "PULL_1"
  | "PUSH_1";

const OUTDOOR_STREET_TILES = new Set(["STREET", "SIDEWALK", "PARK", "BRIDGE"]);

/** Returns true iff `pos` is a walkable outdoor street/sidewalk/park/bridge tile on Layer 0 (outside any building). */
export function isOutdoorStreetTile(map: SectorMapData, pos: GridCoord): boolean {
  if (pos.z !== 0 || !isTileWalkable(map, pos.x, pos.y, 0)) return false;
  if (getBuildingAt(map, pos.x, pos.y)) return false;
  return OUTDOOR_STREET_TILES.has(getTileAt(map, pos.x, pos.y, 0));
}

/** Returns true iff `pos` is a walkable Rooftop tile on Layer 2. */
export function isRooftopTile(map: SectorMapData, pos: GridCoord): boolean {
  return pos.z === 2 && isTileWalkable(map, pos.x, pos.y, 2);
}

/** Returns the destination layer (2 from outdoor street, 0 from rooftop, or null if inside a building / 2F). */
export function getArtoriaLeapTargetLayer(
  map: SectorMapData,
  origin: GridCoord,
): HeightLayer | null {
  if (isOutdoorStreetTile(map, origin)) return 2;
  if (isRooftopTile(map, origin)) return 0;
  return null;
}

/** Returns true iff Master is on the same height layer and within 1 tile (including diagonals) of Servant. */
export function isMasterAdjacentForLeap(
  servantPos: GridCoord,
  masterPos: GridCoord,
): boolean {
  return (
    servantPos.z === masterPos.z &&
    Math.max(Math.abs(servantPos.x - masterPos.x), Math.abs(servantPos.y - masterPos.y)) <= 1
  );
}

/** Validates bidirectional Artoria Mana Burst Leap (outdoor street z=0 <-> rooftop z=2 within 3 tiles). */
export function isValidArtoriaLeapTarget(
  map: SectorMapData,
  origin: GridCoord,
  target: GridCoord,
): boolean {
  const targetLayer = getArtoriaLeapTargetLayer(map, origin);
  if (targetLayer === null || target.z !== targetLayer) return false;
  if (Math.hypot(target.x - origin.x, target.y - origin.y) > 3.5) return false;
  return targetLayer === 2 ? isRooftopTile(map, target) : isOutdoorStreetTile(map, target);
}

function findAdjacentLeapLandingTile(
  map: SectorMapData,
  leapTile: GridCoord,
  occupiedKeys: Set<string>,
): GridCoord {
  const isValidLanding = leapTile.z === 2 ? isRooftopTile : isOutdoorStreetTile;
  const offsets: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (const [dx, dy] of offsets) {
    const cand: GridCoord = { x: leapTile.x + dx, y: leapTile.y + dy, z: leapTile.z };
    if (isValidLanding(map, cand) && !occupiedKeys.has(tileKey(cand.x, cand.y, cand.z))) {
      return cand;
    }
  }
  return { ...leapTile };
}

export interface QueuedCombatAction {
  actor: CombatActorKind;
  slot: ActionSlot;
  targetTile?: GridCoord | null;
  targetEntityId?: string | null;
  skillMode?: CombatSkillMode;
  itemId?: ConsumableItemId;
  manaTransferAmount?: number;
}

export interface MapTrap {
  id: string;
  ownerPlayerId: string;
  kind: "C4" | "ARCANE_MINE" | "ARCANE_ALARM" | "VENOM_CALTROPS";
  pos: GridCoord;
  revealedTo: string[];
}

export type SkillTargetType =
  | "SELF"
  | "TOGGLE"
  | "SINGLE_ENEMY"
  | "TILE_AREA"
  | "LINE"
  | "OWN_SERVANT";

export interface SkillExecutionSpec {
  key: string;
  actor: CombatActorKind;
  slot: ActionSlot;
  name: string;
  phase: 1 | 2 | 4;
  targetType: SkillTargetType;
  range: number;
  aoeRadius: number;
  lineWidth: number;
  manaCost: number;
  staminaCost: number;
  hpCost: number;
  ammoType?: "originBullets" | "c4Charges" | "blackKeys" | "pistolAmmo" | "sniperAmmo";
  consumableCost?: ConsumableItemId;
  cooldown: number;
  instantOnSelfClick?: boolean;
  requiresInvisibleAirOff?: boolean;
  rooftopRangeBonus?: boolean;
  isMeleeLockOn?: boolean;
  stopsAtFirstTarget?: boolean;
  bypassesSilence?: boolean;
  ignoresPartialCover?: boolean;
  damageType?: "PHYSICAL" | "MAGICAL";
  entityMultVsServant?: number;
}

export interface CombatPlayerState {
  playerId: string;
  publicEntityId: string;
  publicServantId: string;
  displayName: string;
  masterId: string;
  servantId: string;
  pos: GridCoord;
  servantPos: GridCoord;
  servantMaterialized: boolean;
  hp: number;
  hpMax: number;
  mana: number;
  manaMax: number;
  stamina: number;
  staminaMax: number;
  shield: number;
  masterBarrierShield?: number;
  volumenCooldownTurns?: number;
  servantHp: number;
  servantHpMax: number;
  servantMana: number;
  servantManaMax: number;
  servantShield: number;
  servantBarrierShield?: number;
  invisibleAirActive: boolean;
  movementMode: MovementMode;
  combatCooldownTurns: number;
  eliminated: boolean;
  masterCooldowns: Record<string, number>;
  servantCooldowns: Record<string, number>;
  masterStatuses: ActiveStatus[];
  servantStatuses: ActiveStatus[];
  ammo: {
    originBullets: number;
    c4Charges: number;
    blackKeys?: number;
    pistolAmmo?: number;
    sniperAmmo?: number;
  };
  inventory?: MasterInventory;
  boundedFieldKits?: BoundedFieldKits;
  boundedRebuildCooldownTurns?: number;
  commandSeals?: number;
  isSleeping?: boolean;
  sleepHealServant?: boolean;
  campingTurns?: number;
  wokenByAlarm?: boolean;
  pendingMovePath: GridCoord[];
  pendingSprint: boolean;
  pendingStairTarget: GridCoord | null;
  pendingTransit?: PendingTransitIntent | null;
  pendingServantMovePath: GridCoord[];
  pendingServantStairTarget?: GridCoord | null;
  investigationStreak?: number;
  turnsSinceInvestigation?: number;
  footprintsRevealedUntilTurn?: number;
  masterZocAttempts?: number;
  servantZocAttempts?: number;
  yen?: number;
  daytimeOffenses?: number;
  isDummy?: boolean;
  pendingMasterAction: QueuedCombatAction | null;
  pendingServantAction: QueuedCombatAction | null;
  lastMoveDistance: number;
  sprintedLastTurn: boolean;
}

export interface PersonalAlertRecord {
  id: string;
  recipientPlayerId: string;
  kind:
    | "INVESTIGATION_SUCCESS"
    | "INVESTIGATION_NOTICED"
    | "BEING_WATCHED"
    | "ZOC_LOCKED"
    | "ZOC_ESCAPED"
    | "BOUNDED_INSPECT_RESULT"
    | "BOUNDED_FIELD_ALARM"
    | "BOUNDED_FIELD_BUILT"
    | "BOUNDED_BREACH_SUCCESS"
    | "BOUNDED_BREACH_FAIL"
    | "BOUNDED_DISTRICT_RUMOR"
    | "SLEEP_WOKE_UP"
    | "SLEEP_AMBUSH_WOKEN"
    | "COMMAND_SEAL_USED"
    | "CHURCH_CONTRACT_POSTED"
    | "CHURCH_CONTRACT_COMPLETED"
    | "FOOTPRINTS_RESULT"
    | "IDENTIFY_SERVANT_RESULT"
    | "NEWSPAPER_PUBLISHED"
    | "SHOP_NOTICE"
    | "MERIT_BONUS"
    | "ARCANE_ALARM_TRIGGERED"
    | "ITEM_USED"
    | "MANA_UPKEEP"
    | "MERCURY_SENSOR_ALERT"
    | "VOLUMEN_BLOCKED"
    | "CREST_WORMS_PAID"
    | "SPY_SWARM_UPDATE"
    | "INSECT_PLAGUE_HIT"
    | "PARASITE_DRAIN"
    | "NIGHT_HUNT_SUCCESS"
    | "TRAIL_OF_TERROR"
    | "BLEED_TICK"
    | "CURSED_WOUND_BLOCKED"
    | "GAE_DEARG_DISPEL"
    | "LOVE_SPOT_DEBUFF"
    | "TWIN_SPEAR_WOUND";
  message: string;
  turnNumber: number;
}

export interface NotebookDeltaRecord {
  viewerPlayerId: string;
  targetPlayerId: string;
  masterDelta: number;
  servantDelta: number;
  baseDelta?: number;
}

export interface ResolveCombatTurnParams {
  map: SectorMapData;
  turnNumber: number;
  day: number;
  turnInDay: number;
  trigger: TurnTrigger;
  players: CombatPlayerState[];
  traps: MapTrap[];
  smokeClouds?: SmokeCloudRecord[];
  scorchedZones?: ScorchedGroundZone[];
  mercurySensors?: MercurySensorRecord[];
  mercurySensorDetections?: MercurySensorDetection[];
  spySwarms?: SpySwarmRecord[];
  insectPlagueZones?: InsectPlagueZone[];
  trailOfTerrorZones?: TrailOfTerrorZone[];
  groundDrops?: GroundLootDrop[];
  footprints?: AuthoritativeFootprintMark[];
  npcs?: AuthoritativeNpcState[];
  boundedFields?: AuthoritativeBoundedField[];
  churchContracts?: AuthoritativeChurchContract[];
  slotByPlayerId?: Map<string, number>;
  notebookByViewer?: Map<string, Map<string, NotebookProgressRecord>>;
  daytimeAlerts?: DaytimeAlertMarker[];
  rngMode?: DeterministicRngMode;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
  resolvedAt?: number;
}

export type TurnLogEventVisibility = "PRIVATE_ACTOR" | "INVOLVED_OR_LOS" | "PUBLIC";

export type TurnLogEventKind =
  | "RAW_PUBLIC"
  | "RAW_PRIVATE"
  | "TRAP_HIT"
  | "ATTACK_HIT"
  | "ATTACK_MISS"
  | "ATTACK_OOR"
  | "ATTACK_BYSTANDER"
  | "ATTACK_EMPTY"
  | "AREA_EMPTY"
  | "LINE_EMPTY"
  | "MOVE_UNIT"
  | "COLLISION"
  | "REACTION_CHECK";

export interface TurnLogEvent {
  phase: 1 | 2 | 3 | 4;
  visibility: TurnLogEventVisibility;
  kind: TurnLogEventKind;
  actorPlayerId?: string;
  actorKind?: CombatActorKind;
  targetPlayerId?: string;
  targetKind?: CombatActorKind;
  pos?: GridCoord;
  targetPos?: GridCoord;
  skillLabel?: string;
  redactedSkillLabel?: string;
  isNp?: boolean;
  detailText?: string;
  damage?: number;
  fallDamage?: number;
  crit?: boolean;
  hitPct?: number;
  pushedTo?: GridCoord;
  targetHpAfter?: number;
  targetHpMax?: number;
  extraNote?: string;
  roll?: number;
  threshold?: number;
  passed?: boolean;
  reactionKind?: ReactionResolutionKind;
}

export interface DaytimeBreachRecord {
  offenderPlayerId: string;
  pos: GridCoord;
  repeatOffense: boolean;
}

export interface EliminationRecord {
  victimPlayerId: string;
  killerPlayerId: string | null;
  lootYen: number;
}

export interface KilledNpcRecord {
  npcId: string;
  fullName: string;
  pos: GridCoord;
  sectorId: number;
  sectorName: string;
  clockText: string;
}

export interface ResolveCombatTurnOutput {
  players: CombatPlayerState[];
  traps: MapTrap[];
  smokeClouds: SmokeCloudRecord[];
  scorchedZones: ScorchedGroundZone[];
  mercurySensors: MercurySensorRecord[];
  mercurySensorDetections: MercurySensorDetection[];
  spySwarms: SpySwarmRecord[];
  insectPlagueZones: InsectPlagueZone[];
  trailOfTerrorZones: TrailOfTerrorZone[];
  groundDrops: GroundLootDrop[];
  footprints: AuthoritativeFootprintMark[];
  npcs: AuthoritativeNpcState[];
  killedNpcs: KilledNpcRecord[];
  boundedFields: AuthoritativeBoundedField[];
  churchContracts: AuthoritativeChurchContract[];
  notebookDeltas: NotebookDeltaRecord[];
  personalAlerts: PersonalAlertRecord[];
  reactionResolutions: ReactionResolutionRecord[];
  commandSealActivations: CommandSealActivationRecord[];
  daytimeAlerts: DaytimeAlertMarker[];
  daytimeBreaches: DaytimeBreachRecord[];
  eliminations: EliminationRecord[];
  nextTurnNumber: number;
  nextDay: number;
  nextTurnInDay: number;
  nextTimeInfo: TurnTimeInfo;
  log: TurnResolutionLog;
  events: TurnLogEvent[];
}

const SKILL_SPECS: Record<string, SkillExecutionSpec> = {
  // Kiritsugu (Magus Killer)
  "MASTER:kiritsugu:SKILL_1": {
    key: "MASTER:kiritsugu:SKILL_1",
    actor: "MASTER",
    slot: "SKILL_1",
    name: "Time Alter (Double Accel)",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 30,
    hpCost: 25,
    cooldown: 4,
    instantOnSelfClick: true,
  },
  "MASTER:kiritsugu:SKILL_2": {
    key: "MASTER:kiritsugu:SKILL_2",
    actor: "MASTER",
    slot: "SKILL_2",
    name: "Contender (Origin Bullet)",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 7,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 15,
    staminaCost: 0,
    hpCost: 0,
    ammoType: "originBullets",
    cooldown: 3,
    rooftopRangeBonus: true,
    damageType: "PHYSICAL",
    entityMultVsServant: 0.75,
  },
  "MASTER:kiritsugu:SKILL_3": {
    key: "MASTER:kiritsugu:SKILL_3",
    actor: "MASTER",
    slot: "SKILL_3",
    name: "Explosive Trap (C4)",
    phase: 1,
    targetType: "TILE_AREA",
    range: 1,
    aoeRadius: 1,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 20,
    hpCost: 0,
    ammoType: "c4Charges",
    cooldown: 3,
    damageType: "PHYSICAL",
    entityMultVsServant: 0.75,
  },
  "MASTER:kiritsugu:SKILL_4": {
    key: "MASTER:kiritsugu:SKILL_4",
    actor: "MASTER",
    slot: "SKILL_4",
    name: "Sniper Perch",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 25,
    hpCost: 0,
    cooldown: 4,
    instantOnSelfClick: true,
  },

  // Waver (The Prodigy)
  "MASTER:waver:SKILL_1": {
    key: "MASTER:waver:SKILL_1",
    actor: "MASTER",
    slot: "SKILL_1",
    name: "Field Analysis",
    phase: 2,
    targetType: "TILE_AREA",
    range: 7,
    aoeRadius: 2,
    lineWidth: 0,
    manaCost: 25,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 3,
  },
  "MASTER:waver:SKILL_2": {
    key: "MASTER:waver:SKILL_2",
    actor: "MASTER",
    slot: "SKILL_2",
    name: "Decipher Legend",
    phase: 2,
    targetType: "SINGLE_ENEMY",
    range: 8,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 30,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
  },
  "MASTER:waver:SKILL_3": {
    key: "MASTER:waver:SKILL_3",
    actor: "MASTER",
    slot: "SKILL_3",
    name: "Tactical Plan",
    phase: 2,
    targetType: "OWN_SERVANT",
    range: 8,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 25,
    hpCost: 0,
    cooldown: 3,
  },
  "MASTER:waver:SKILL_4": {
    key: "MASTER:waver:SKILL_4",
    actor: "MASTER",
    slot: "SKILL_4",
    name: "Calculated Retreat",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 35,
    hpCost: 0,
    cooldown: 5,
    instantOnSelfClick: true,
  },

  // Kirei Kotomine (The Executor) — strictly aligned with packages/shared/src/data/masters/fate_zero.json
  "MASTER:kirei:SKILL_1": {
    key: "MASTER:kirei:SKILL_1",
    actor: "MASTER",
    slot: "SKILL_1",
    name: "Black Keys",
    phase: 4,
    targetType: "LINE",
    range: 5,
    aoeRadius: 0,
    lineWidth: 1,
    stopsAtFirstTarget: true,
    manaCost: 10,
    staminaCost: 15,
    hpCost: 0,
    ammoType: "blackKeys",
    cooldown: 2,
    damageType: "PHYSICAL",
    entityMultVsServant: 0.5,
  },
  "MASTER:kirei:SKILL_2": {
    key: "MASTER:kirei:SKILL_2",
    actor: "MASTER",
    slot: "SKILL_2",
    name: "Bajiquan",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 1,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 35,
    hpCost: 0,
    cooldown: 3,
    isMeleeLockOn: true,
    damageType: "PHYSICAL",
    entityMultVsServant: 0.5,
  },
  "MASTER:kirei:SKILL_3": {
    key: "MASTER:kirei:SKILL_3",
    actor: "MASTER",
    slot: "SKILL_3",
    name: "Church Blessing",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 30,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
    instantOnSelfClick: true,
    bypassesSilence: true,
  },
  "MASTER:kirei:SKILL_4": {
    key: "MASTER:kirei:SKILL_4",
    actor: "MASTER",
    slot: "SKILL_4",
    name: "Seal Breaker",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 3,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 35,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
    damageType: "MAGICAL",
    entityMultVsServant: 0.5,
  },

  // Tokiomi Tohsaka (Tohsaka Head) — strictly aligned with packages/shared/src/data/masters/fate_zero.json
  "MASTER:tokiomi:SKILL_1": {
    key: "MASTER:tokiomi:SKILL_1",
    actor: "MASTER",
    slot: "SKILL_1",
    name: "Gandr",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 5,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 20,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 1,
    damageType: "MAGICAL",
    entityMultVsServant: 0.5,
  },
  "MASTER:tokiomi:SKILL_2": {
    key: "MASTER:tokiomi:SKILL_2",
    actor: "MASTER",
    slot: "SKILL_2",
    name: "Jewel Burst (Fire)",
    phase: 4,
    targetType: "TILE_AREA",
    range: 6,
    aoeRadius: 1,
    lineWidth: 0,
    manaCost: 40,
    staminaCost: 0,
    hpCost: 0,
    consumableCost: "MANA_JEWEL",
    cooldown: 3,
    ignoresPartialCover: true,
    damageType: "MAGICAL",
    entityMultVsServant: 0.75,
  },
  "MASTER:tokiomi:SKILL_3": {
    key: "MASTER:tokiomi:SKILL_3",
    actor: "MASTER",
    slot: "SKILL_3",
    name: "Elegant Barrier",
    phase: 2,
    targetType: "SELF",
    range: 4,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 55,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
  },
  "MASTER:tokiomi:SKILL_4": {
    key: "MASTER:tokiomi:SKILL_4",
    actor: "MASTER",
    slot: "SKILL_4",
    name: "Aristocrat's Flow",
    phase: 2,
    targetType: "OWN_SERVANT",
    range: 6,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 60,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
  },

  // Kayneth El-Melloi (Lord of Clock Tower) — strictly aligned with packages/shared/src/data/masters/fate_zero.json
  "MASTER:kayneth:SKILL_1": {
    key: "MASTER:kayneth:SKILL_1",
    actor: "MASTER",
    slot: "SKILL_1",
    name: "Mercury Whip",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 4,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 30,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 2,
    damageType: "MAGICAL",
    entityMultVsServant: 0.5,
  },
  "MASTER:kayneth:SKILL_2": {
    key: "MASTER:kayneth:SKILL_2",
    actor: "MASTER",
    slot: "SKILL_2",
    name: "Mercury Sensor",
    phase: 2,
    targetType: "TILE_AREA",
    range: 3,
    aoeRadius: 3,
    lineWidth: 0,
    manaCost: 35,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
  },
  "MASTER:kayneth:SKILL_3": {
    key: "MASTER:kayneth:SKILL_3",
    actor: "MASTER",
    slot: "SKILL_3",
    name: "Arcane Fortress",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 0,
  },
  "MASTER:kayneth:SKILL_4": {
    key: "MASTER:kayneth:SKILL_4",
    actor: "MASTER",
    slot: "SKILL_4",
    name: "Master's Domain",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 80,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 7,
  },

  // Kariya Matou (The Cursed Heir) — strictly aligned with packages/shared/src/data/masters/fate_zero.json
  "MASTER:kariya:SKILL_1": {
    key: "MASTER:kariya:SKILL_1",
    actor: "MASTER",
    slot: "SKILL_1",
    name: "Spy Swarm",
    phase: 2,
    targetType: "TILE_AREA",
    range: 3,
    aoeRadius: 3,
    lineWidth: 0,
    manaCost: 30,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
  },
  "MASTER:kariya:SKILL_2": {
    key: "MASTER:kariya:SKILL_2",
    actor: "MASTER",
    slot: "SKILL_2",
    name: "Blood Sacrifice",
    phase: 2,
    targetType: "OWN_SERVANT",
    range: 6,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 0,
    hpCost: 60,
    cooldown: 6,
  },
  "MASTER:kariya:SKILL_3": {
    key: "MASTER:kariya:SKILL_3",
    actor: "MASTER",
    slot: "SKILL_3",
    name: "Insect Plague",
    phase: 4,
    targetType: "TILE_AREA",
    range: 5,
    aoeRadius: 1,
    lineWidth: 0,
    manaCost: 40,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
    damageType: "MAGICAL",
    entityMultVsServant: 0.5,
  },
  "MASTER:kariya:SKILL_4": {
    key: "MASTER:kariya:SKILL_4",
    actor: "MASTER",
    slot: "SKILL_4",
    name: "Silent Parasite",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 4,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 35,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
    damageType: "MAGICAL",
    entityMultVsServant: 0.5,
  },

  // Ryuunosuke Uryuu (The Serial Killer) — strictly aligned with packages/shared/src/data/masters/fate_zero.json
  "MASTER:ryuunosuke:SKILL_1": {
    key: "MASTER:ryuunosuke:SKILL_1",
    actor: "MASTER",
    slot: "SKILL_1",
    name: "Night Hunt",
    phase: 2,
    targetType: "TILE_AREA",
    range: 1,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 35,
    hpCost: 0,
    cooldown: 5,
  },
  "MASTER:ryuunosuke:SKILL_2": {
    key: "MASTER:ryuunosuke:SKILL_2",
    actor: "MASTER",
    slot: "SKILL_2",
    name: "Macabre Ambush",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 1,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 30,
    hpCost: 0,
    cooldown: 4,
    damageType: "PHYSICAL",
    entityMultVsServant: 0.5,
  },
  "MASTER:ryuunosuke:SKILL_3": {
    key: "MASTER:ryuunosuke:SKILL_3",
    actor: "MASTER",
    slot: "SKILL_3",
    name: "Trail of Terror",
    phase: 2,
    targetType: "SELF",
    range: TRAIL_OF_TERROR_LURE_RANGE,
    aoeRadius: TRAIL_OF_TERROR_LURE_RANGE,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 25,
    hpCost: 0,
    cooldown: 5,
  },
  "MASTER:ryuunosuke:SKILL_4": {
    key: "MASTER:ryuunosuke:SKILL_4",
    actor: "MASTER",
    slot: "SKILL_4",
    name: "Sadistic Adrenaline",
    phase: 2,
    targetType: "SINGLE_ENEMY",
    range: 10,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 30,
    hpCost: 0,
    cooldown: 4,
  },

  // Artoria Pendragon (Saber)
  "SERVANT:artoria:SKILL_1": {
    key: "SERVANT:artoria:SKILL_1",
    actor: "SERVANT",
    slot: "SKILL_1",
    name: "Invisible Air (Toggle)",
    phase: 2,
    targetType: "TOGGLE",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 1,
  },
  "SERVANT:artoria:SKILL_2": {
    key: "SERVANT:artoria:SKILL_2",
    actor: "SERVANT",
    slot: "SKILL_2",
    name: "Mana Burst",
    phase: 2,
    targetType: "SELF",
    range: 3,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 70,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 3,
  },
  "SERVANT:artoria:SKILL_3": {
    key: "SERVANT:artoria:SKILL_3",
    actor: "SERVANT",
    slot: "SKILL_3",
    name: "Instinct (A)",
    phase: 1,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 50,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
  },
  "SERVANT:artoria:SKILL_4": {
    key: "SERVANT:artoria:SKILL_4",
    actor: "SERVANT",
    slot: "SKILL_4",
    name: "Strike Air",
    phase: 4,
    targetType: "LINE",
    range: 5,
    aoeRadius: 0,
    lineWidth: 1,
    manaCost: 80,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
    requiresInvisibleAirOff: true,
    damageType: "PHYSICAL",
  },
  "SERVANT:artoria:NP": {
    key: "SERVANT:artoria:NP",
    actor: "SERVANT",
    slot: "NP",
    name: "Excalibur",
    phase: 4,
    targetType: "LINE",
    range: 10,
    aoeRadius: 0,
    lineWidth: 3,
    manaCost: 320,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 12,
    requiresInvisibleAirOff: true,
    damageType: "MAGICAL",
  },

  // Gilgamesh (Archer) — strictly aligned with packages/shared/src/data/servants/fate_zero.json
  "SERVANT:gilgamesh:SKILL_1": {
    key: "SERVANT:gilgamesh:SKILL_1",
    actor: "SERVANT",
    slot: "SKILL_1",
    name: "Gate of Babylon",
    phase: 4,
    targetType: "TILE_AREA",
    range: 7,
    aoeRadius: 1,
    lineWidth: 0,
    manaCost: 65,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 2,
    rooftopRangeBonus: true,
    damageType: "PHYSICAL",
  },
  "SERVANT:gilgamesh:SKILL_2": {
    key: "SERVANT:gilgamesh:SKILL_2",
    actor: "SERVANT",
    slot: "SKILL_2",
    name: "Enkidu (Chains of Heaven)",
    phase: 1,
    targetType: "SINGLE_ENEMY",
    range: 6,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 90,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
    rooftopRangeBonus: true,
    damageType: "MAGICAL",
  },
  "SERVANT:gilgamesh:SKILL_3": {
    key: "SERVANT:gilgamesh:SKILL_3",
    actor: "SERVANT",
    slot: "SKILL_3",
    name: "Golden Armor",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 75,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
    instantOnSelfClick: true,
  },
  "SERVANT:gilgamesh:SKILL_4": {
    key: "SERVANT:gilgamesh:SKILL_4",
    actor: "SERVANT",
    slot: "SKILL_4",
    name: "Endless Treasury",
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 0,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 8,
    instantOnSelfClick: true,
  },
  "SERVANT:gilgamesh:NP": {
    key: "SERVANT:gilgamesh:NP",
    actor: "SERVANT",
    slot: "NP",
    name: "Enuma Elish (Ea)",
    phase: 4,
    targetType: "LINE",
    range: 9,
    aoeRadius: 0,
    lineWidth: 5,
    manaCost: 380,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 14,
    rooftopRangeBonus: true,
    damageType: "MAGICAL",
  },

  // Diarmuid Ua Duibhne (Lancer) — strictly aligned with packages/shared/src/data/servants/fate_zero.json
  "SERVANT:diarmuid:SKILL_1": {
    key: "SERVANT:diarmuid:SKILL_1",
    actor: "SERVANT",
    slot: "SKILL_1",
    name: "Gáe Buidhe (Yellow Spear)",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 2,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 45,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 3,
    damageType: "PHYSICAL",
  },
  "SERVANT:diarmuid:SKILL_2": {
    key: "SERVANT:diarmuid:SKILL_2",
    actor: "SERVANT",
    slot: "SKILL_2",
    name: "Gáe Dearg (Red Spear)",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 2,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 55,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
    damageType: "PHYSICAL",
  },
  "SERVANT:diarmuid:SKILL_3": {
    key: "SERVANT:diarmuid:SKILL_3",
    actor: "SERVANT",
    slot: "SKILL_3",
    name: "Agile Charge",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 3,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 40,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 3,
    damageType: "PHYSICAL",
  },
  "SERVANT:diarmuid:SKILL_4": {
    key: "SERVANT:diarmuid:SKILL_4",
    actor: "SERVANT",
    slot: "SKILL_4",
    name: "Love Spot",
    phase: 2,
    targetType: "SELF",
    range: 3,
    aoeRadius: 3,
    lineWidth: 0,
    manaCost: 50,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
  },
  "SERVANT:diarmuid:NP": {
    key: "SERVANT:diarmuid:NP",
    actor: "SERVANT",
    slot: "NP",
    name: "Twin Spear Assault",
    phase: 4,
    targetType: "SINGLE_ENEMY",
    range: 2,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 180,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 10,
    damageType: "PHYSICAL",
  },
};

export function getMasterDef(masterId: string): MasterDefinition {
  return MASTERS_DATA.find((m) => m.id === masterId) ?? MASTERS_DATA[0];
}

export function getServantDef(servantId: string): ServantDefinition {
  return SERVANTS_DATA.find((s) => s.id === servantId) ?? SERVANTS_DATA[0];
}

/**
 * Returns the execution specification for any Master or Servant slot,
 * falling back cleanly to Basic Attack specs for slots outside State 1's 4 core kits.
 */
export function getSkillExecutionSpec(
  characterId: string,
  actor: CombatActorKind,
  slot: ActionSlot,
  equippedWeapon?: WeaponItemId,
  itemId?: ConsumableItemId,
): SkillExecutionSpec {
  if (slot === "USE_ITEM") {
    const def = getConsumableDefinition(itemId ?? "TAKEOUT_SNACK");
    return {
      key: `MASTER:USE_ITEM:${def.id}`,
      actor: "MASTER",
      slot: "USE_ITEM",
      name: def.name,
      phase: def.phase,
      targetType: def.targetType,
      range: def.range,
      aoeRadius: def.aoeRadius,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
      instantOnSelfClick: def.targetType === "SELF",
      damageType: def.id === "ARCANE_MINE" ? "MAGICAL" : "PHYSICAL",
    };
  }
  if (slot === "INVESTIGATE_PEOPLE") {
    return {
      key: "MASTER:INVESTIGATE_PEOPLE",
      actor: "MASTER",
      slot: "INVESTIGATE_PEOPLE",
      name: "Investigate People",
      phase: 2,
      targetType: "SELF",
      range: 0,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
    };
  }
  if (slot === "INSPECT_BOUNDED_FIELD") {
    return {
      key: "MASTER:INSPECT_BOUNDED_FIELD",
      actor: "MASTER",
      slot: "INSPECT_BOUNDED_FIELD",
      name: "Inspect Bounded Field",
      phase: 2,
      targetType: "SELF",
      range: 0,
      aoeRadius: 3,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
    };
  }
  if (slot === "SEARCH_FOOTPRINTS") {
    return {
      key: "MASTER:SEARCH_FOOTPRINTS",
      actor: "MASTER",
      slot: "SEARCH_FOOTPRINTS",
      name: "Search Footprints",
      phase: 2,
      targetType: "SELF",
      range: 0,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
      instantOnSelfClick: true,
    };
  }
  if (slot === "BUILD_BOUNDED_FIELD") {
    return {
      key: "MASTER:BUILD_BOUNDED_FIELD",
      actor: "MASTER",
      slot: "BUILD_BOUNDED_FIELD",
      name: "Build Bounded Field",
      phase: 2,
      targetType: "SELF",
      range: 0,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: getBoundedFieldBuildCost(1, characterId).buildManaCost,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
    };
  }
  if (slot === "UPGRADE_BOUNDED_FIELD") {
    return {
      key: "MASTER:UPGRADE_BOUNDED_FIELD",
      actor: "MASTER",
      slot: "UPGRADE_BOUNDED_FIELD",
      name: "Upgrade Bounded Field",
      phase: 2,
      targetType: "SELF",
      range: 0,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
    };
  }
  if (slot === "SILENT_BREACH") {
    return {
      key: "MASTER:SILENT_BREACH",
      actor: "MASTER",
      slot: "SILENT_BREACH",
      name: "Silent Breach",
      phase: 2,
      targetType: "SELF",
      range: 2,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
    };
  }
  if (slot === "MANA_TRANSFER") {
    return {
      key: "MASTER:MANA_TRANSFER",
      actor: "MASTER",
      slot: "MANA_TRANSFER",
      name: "Mana Transfer",
      phase: 2,
      targetType: "OWN_SERVANT",
      range: 0,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: STANDARD_MANA_TRANSFER_MIN,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
    };
  }
  if (slot === "COMMAND_SEAL_RECHARGE") {
    return {
      key: "MASTER:COMMAND_SEAL_RECHARGE",
      actor: "MASTER",
      slot: "COMMAND_SEAL_RECHARGE",
      name: "Command Seal: Emergency Recharge",
      phase: 1,
      targetType: "SELF",
      range: 0,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
      instantOnSelfClick: true,
    };
  }
  if (slot === "COMMAND_SEAL_TELEPORT") {
    return {
      key: "MASTER:COMMAND_SEAL_TELEPORT",
      actor: "MASTER",
      slot: "COMMAND_SEAL_TELEPORT",
      name: "Command Seal: Tactical Teleport",
      phase: 1,
      targetType: "TILE_AREA",
      range: 10,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
    };
  }
  if (slot === "COMMAND_SEAL_OVERDRIVE") {
    return {
      key: "MASTER:COMMAND_SEAL_OVERDRIVE",
      actor: "MASTER",
      slot: "COMMAND_SEAL_OVERDRIVE",
      name: "Command Seal: Power Overdrive",
      phase: 1,
      targetType: "SELF",
      range: 0,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
      instantOnSelfClick: true,
    };
  }
  if (slot === "BASIC") {
    if (actor === "MASTER") {
      if (equippedWeapon && equippedWeapon !== "STARTER_WEAPON") {
        const w = getWeaponDefinition(equippedWeapon);
        return {
          key: `MASTER:${characterId}:BASIC:${w.id}`,
          actor: "MASTER",
          slot: "BASIC",
          name: w.name,
          phase: 4,
          targetType: "SINGLE_ENEMY",
          range: w.range,
          aoeRadius: 0,
          lineWidth: 0,
          manaCost: 0,
          staminaCost: 0,
          hpCost: 0,
          ammoType: w.ammoKey,
          cooldown: 0,
          isMeleeLockOn: w.range <= 1,
          rooftopRangeBonus: w.rooftopRangeBonus,
          damageType: w.damageType ?? "PHYSICAL",
          entityMultVsServant: w.entityMultVsServant,
        };
      }
      return {
        key: `MASTER:${characterId}:BASIC`,
        actor: "MASTER",
        slot: "BASIC",
        name: "Basic Physical Strike",
        phase: 4,
        targetType: "SINGLE_ENEMY",
        range: 1,
        aoeRadius: 0,
        lineWidth: 0,
        manaCost: 0,
        staminaCost: 0,
        hpCost: 0,
        cooldown: 0,
        isMeleeLockOn: true,
        damageType: "PHYSICAL",
        entityMultVsServant: 0.5,
      };
    }

    const sDef = getServantDef(characterId);
    return {
      key: `SERVANT:${characterId}:BASIC`,
      actor: "SERVANT",
      slot: "BASIC",
      name: "Servant Basic Attack",
      phase: 4,
      targetType: "SINGLE_ENEMY",
      range: sDef.range,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: 0,
      staminaCost: 0,
      hpCost: 0,
      cooldown: 0,
      isMeleeLockOn: sDef.range <= 2,
      rooftopRangeBonus: sDef.range > 2,
      damageType: sDef.servantClass === "CASTER" || sDef.servantClass === "EXTRA" ? "MAGICAL" : "PHYSICAL",
      entityMultVsServant: 1,
    };
  }

  const key = `${actor}:${characterId}:${slot}`;
  const exact = SKILL_SPECS[key];
  if (exact) return exact;

  // Safe fallback for un-wired State 2 characters
  return getSkillExecutionSpec(characterId, actor, "BASIC");
}

/**
 * Finds the shortest walkable orthogonal path from `origin` toward `goal` on `origin.z`,
 * staying within `Current + Adjacent Sector` of `ownerPos` and capping at `maxSteps` moves.
 */
function stepSwarmTowardGoal(
  map: SectorMapData,
  ownerPos: GridCoord,
  origin: GridCoord,
  goal: GridCoord,
  maxSteps: number,
): GridCoord {
  if (maxSteps <= 0) return { ...origin };
  const ownerSectorId = getSectorAt(map, ownerPos.x, ownerPos.y)?.id;
  const inAllowedSector = (pt: GridCoord): boolean => {
    if (!ownerSectorId) return true;
    const s = getSectorAt(map, pt.x, pt.y)?.id;
    return s !== undefined ? areSectorsSameOrAdjacent(map, ownerSectorId, s) : true;
  };
  const targetOnLayer: GridCoord = { x: goal.x, y: goal.y, z: origin.z };
  if (origin.x === targetOnLayer.x && origin.y === targetOnLayer.y) {
    return { ...origin };
  }
  const startKey = tileKey(origin.x, origin.y, origin.z);
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, GridCoord | null>([[startKey, null]]);
  const coordMap = new Map<string, GridCoord>([[startKey, origin]]);
  const queue: GridCoord[] = [origin];
  let bestNearest = origin;
  let bestDist = Math.hypot(targetOnLayer.x - origin.x, targetOnLayer.y - origin.y);
  let reachedKey: string | null = null;

  for (let head = 0; head < queue.length && head < 1800; head++) {
    const cur = queue[head];
    if (cur.x === targetOnLayer.x && cur.y === targetOnLayer.y) {
      reachedKey = tileKey(cur.x, cur.y, cur.z);
      break;
    }
    const d = Math.hypot(targetOnLayer.x - cur.x, targetOnLayer.y - cur.y);
    if (d < bestDist) {
      bestDist = d;
      bestNearest = cur;
    }
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isTileWalkable(map, nx, ny, origin.z)) continue;
      const nxt: GridCoord = { x: nx, y: ny, z: origin.z };
      if (!inAllowedSector(nxt)) continue;
      const k = tileKey(nx, ny, origin.z);
      if (visited.has(k)) continue;
      visited.add(k);
      parent.set(k, cur);
      coordMap.set(k, nxt);
      queue.push(nxt);
    }
  }

  const endKey = reachedKey ?? tileKey(bestNearest.x, bestNearest.y, bestNearest.z);
  const path: GridCoord[] = [];
  let trace: string | null = endKey;
  while (trace && trace !== startKey) {
    const pt = coordMap.get(trace);
    if (!pt) break;
    path.push(pt);
    const prev = parent.get(trace);
    trace = prev ? tileKey(prev.x, prev.y, prev.z) : null;
  }
  path.reverse();
  if (path.length === 0) return { ...origin };
  const idx = Math.min(path.length, maxSteps) - 1;
  return { ...path[idx] };
}

/**
 * Steps a lured civilian NPC along the shortest walkable BFS route toward `goal`,
 * stopping on the nearest unoccupied walkable tile adjacent to `goal` (up to `maxSteps`).
 */
function stepNpcTowardGoal(
  map: SectorMapData,
  origin: GridCoord,
  goal: GridCoord,
  maxSteps: number,
  occupiedKeys: ReadonlySet<string>,
): GridCoord {
  if (maxSteps <= 0 || origin.z !== goal.z) return { ...origin };
  const startKey = tileKey(origin.x, origin.y, origin.z);
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, GridCoord | null>([[startKey, null]]);
  const coordMap = new Map<string, GridCoord>([[startKey, origin]]);
  const queue: GridCoord[] = [origin];
  let bestNearest = origin;
  let bestDist = Math.hypot(goal.x - origin.x, goal.y - origin.y);
  let reachedAdjacentKey: string | null = null;

  for (let head = 0; head < queue.length && head < 2400; head++) {
    const cur = queue[head];
    const curDist = Math.hypot(goal.x - cur.x, goal.y - cur.y);
    if (curDist <= 1.05 && !(cur.x === origin.x && cur.y === origin.y)) {
      reachedAdjacentKey = tileKey(cur.x, cur.y, cur.z);
      break;
    }
    if (curDist < bestDist) {
      bestDist = curDist;
      bestNearest = cur;
    }
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isTileWalkable(map, nx, ny, origin.z)) continue;
      const k = tileKey(nx, ny, origin.z);
      if (visited.has(k) || occupiedKeys.has(k)) continue;
      const nxt: GridCoord = { x: nx, y: ny, z: origin.z };
      if (isInsideChurchBuilding(map, nxt)) continue;
      visited.add(k);
      parent.set(k, cur);
      coordMap.set(k, nxt);
      queue.push(nxt);
    }
  }

  const endKey = reachedAdjacentKey ?? tileKey(bestNearest.x, bestNearest.y, bestNearest.z);
  const path: GridCoord[] = [];
  let trace: string | null = endKey;
  while (trace && trace !== startKey) {
    const pt = coordMap.get(trace);
    if (!pt) break;
    path.push(pt);
    const prev = parent.get(trace);
    trace = prev ? tileKey(prev.x, prev.y, prev.z) : null;
  }
  path.reverse();
  if (path.length === 0) return { ...origin };
  const idx = Math.min(path.length, maxSteps) - 1;
  return { ...path[idx] };
}

/** Returns all orthogonal walkable tiles adjacent to enemy materialized Servants on the same layer. */
export function computeZocTileKeys(
  map: SectorMapData,
  enemyServantPositions: GridCoord[],
): Set<string> {
  const keys = new Set<string>();
  for (const pos of enemyServantPositions) {
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = pos.x + dx;
      const ny = pos.y + dy;
      if (isTileWalkable(map, nx, ny, pos.z)) {
        keys.add(tileKey(nx, ny, pos.z));
      }
    }
  }
  return keys;
}

/** Effective skill range including Rooftop (+2), Sniper Perch (+2), and bonus (+1 Aristocrat's Flow). */
export function getEffectiveSkillRange(
  spec: SkillExecutionSpec,
  actorPos: GridCoord,
  hasSniperPerch: boolean,
  extraRangeBonus = 0,
): number {
  let range = spec.range;
  if (actorPos.z === 2 && spec.rooftopRangeBonus) {
    range += 2;
  }
  if (hasSniperPerch && spec.actor === "MASTER" && spec.range > 1) {
    range += 2;
  }
  if (extraRangeBonus > 0 && spec.range > 0) {
    range += extraRangeBonus;
  }
  return range;
}

/**
 * Mana upkeep per turn when a Servant is materialized beyond their Tether Range.
 * Gilgamesh's Independent Action A halves excess distance penalties (+25% per 5 tiles instead of +50%).
 */
export function computeTetherUpkeepForServant(
  servantId: string,
  distanceTiles: number,
  tetherLimit: number,
): number {
  if (distanceTiles <= tetherLimit) return 0;
  const baseUpkeep = 10;
  if (servantId === "gilgamesh") {
    const excess = distanceTiles - tetherLimit;
    const mult = 1 + Math.ceil(excess / 5) * 0.25;
    return Math.round(baseUpkeep * mult);
  }
  return Math.round(baseUpkeep * computeTetherUpkeepMultiplier(distanceTiles, tetherLimit));
}

function hasStatus(statuses: ActiveStatus[], kind: StatusEffectKind): boolean {
  return statuses.some((s) => s.kind === kind && s.turnsRemaining > 0);
}

function addOrRefreshStatus(
  statuses: ActiveStatus[],
  kind: StatusEffectKind,
  turns: number,
): void {
  const existing = statuses.find((s) => s.kind === kind);
  if (existing) {
    existing.turnsRemaining = Math.max(existing.turnsRemaining, turns);
  } else {
    statuses.push({ kind, turnsRemaining: turns });
  }
}

function removeStatus(statuses: ActiveStatus[], kind: StatusEffectKind): void {
  const idx = statuses.findIndex((s) => s.kind === kind);
  if (idx >= 0) statuses.splice(idx, 1);
}

function tickStatuses(statuses: ActiveStatus[]): ActiveStatus[] {
  return statuses
    .map((s) => ({ ...s, turnsRemaining: s.turnsRemaining - 1 }))
    .filter((s) => s.turnsRemaining > 0);
}

function tickCooldowns(cd: Record<string, number>): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(cd)) {
    if (v > 1) next[k] = v - 1;
  }
  return next;
}

function cloneCombatPlayer(p: CombatPlayerState): CombatPlayerState {
  return {
    ...p,
    pos: { ...p.pos },
    servantPos: { ...p.servantPos },
    masterCooldowns: { ...p.masterCooldowns },
    servantCooldowns: { ...p.servantCooldowns },
    masterStatuses: p.masterStatuses.map((s) => ({ ...s })),
    servantStatuses: p.servantStatuses.map((s) => ({ ...s })),
    masterBarrierShield: p.masterBarrierShield ?? 0,
    volumenCooldownTurns: p.volumenCooldownTurns ?? 0,
    servantBarrierShield: p.servantBarrierShield ?? 0,
    ammo: {
      originBullets: p.ammo.originBullets,
      c4Charges: p.ammo.c4Charges,
      blackKeys: p.ammo.blackKeys ?? 0,
      pistolAmmo: p.ammo.pistolAmmo ?? 0,
      sniperAmmo: p.ammo.sniperAmmo ?? 0,
    },
    inventory: p.inventory
      ? {
          equippedWeapon: p.inventory.equippedWeapon,
          equippedMobility: p.inventory.equippedMobility ?? "NONE",
          equippedMobilityTurnsRemaining:
            p.inventory.equippedMobilityTurnsRemaining ??
            (p.inventory.equippedMobility && p.inventory.equippedMobility !== "NONE"
              ? MOBILITY_GEAR_DURATION_TURNS
              : 0),
          consumables: p.inventory.consumables.map((c) => ({ ...c })),
        }
      : createEmptyInventory(),
    boundedFieldKits: p.boundedFieldKits
      ? { ...p.boundedFieldKits }
      : { lv2: 0, lv3: 0, lv4: 0 },
    boundedRebuildCooldownTurns: p.boundedRebuildCooldownTurns ?? 0,
    commandSeals: p.commandSeals ?? STARTING_COMMAND_SEALS,
    isSleeping: Boolean(p.isSleeping),
    sleepHealServant: Boolean(p.sleepHealServant),
    campingTurns: p.campingTurns ?? 0,
    wokenByAlarm: false,
    pendingMovePath: p.pendingMovePath.map((c) => ({ ...c })),
    pendingStairTarget: p.pendingStairTarget ? { ...p.pendingStairTarget } : null,
    pendingTransit: p.pendingTransit ? { ...p.pendingTransit } : null,
    pendingServantMovePath: p.pendingServantMovePath.map((c) => ({ ...c })),
    pendingServantStairTarget: p.pendingServantStairTarget
      ? { ...p.pendingServantStairTarget }
      : null,
    investigationStreak: p.investigationStreak ?? 0,
    turnsSinceInvestigation: p.turnsSinceInvestigation ?? 0,
    footprintsRevealedUntilTurn: p.footprintsRevealedUntilTurn ?? 0,
    masterZocAttempts: p.masterZocAttempts ?? 0,
    servantZocAttempts: p.servantZocAttempts ?? 0,
    yen: p.yen ?? 300,
    daytimeOffenses: p.daytimeOffenses ?? 0,
    pendingMasterAction: p.pendingMasterAction ? { ...p.pendingMasterAction } : null,
    pendingServantAction: p.pendingServantAction ? { ...p.pendingServantAction } : null,
  };
}

export function getLineTilesInDirection(
  map: SectorMapData,
  origin: GridCoord,
  target: GridCoord,
  maxLength: number,
  width: number,
  pierceWalls: boolean,
  blockedDoors?: ReadonlySet<string>,
  smokeTiles?: ReadonlySet<string>,
): GridCoord[] {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const seen = new Set<string>();
  const tiles: GridCoord[] = [];
  const halfW = Math.floor(width / 2);

  for (let step = 1; step <= maxLength; step++) {
    const cx = Math.round(origin.x + ux * step);
    const cy = Math.round(origin.y + uy * step);
    if (cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) break;
    const centerTile = getTileAt(map, cx, cy, origin.z);
    if (!pierceWalls) {
      if (centerTile === "WALL") break;
      if (blockedDoors?.has(tileKey(cx, cy, origin.z))) break;
      if (smokeTiles?.has(tileKey(cx, cy, origin.z))) break;
      if (!hasUnobstructedRay(map, origin, { x: cx, y: cy, z: origin.z }, blockedDoors, smokeTiles)) {
        break;
      }
    }

    for (let w = -halfW; w <= halfW; w++) {
      const tx = Math.round(cx + px * w);
      const ty = Math.round(cy + py * w);
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
      if (!pierceWalls) {
        if (getTileAt(map, tx, ty, origin.z) === "WALL") continue;
        if (!hasUnobstructedRay(map, origin, { x: tx, y: ty, z: origin.z }, blockedDoors, smokeTiles)) {
          continue;
        }
      }
      const key = `${tx},${ty}`;
      if (!seen.has(key)) {
        seen.add(key);
        tiles.push({ x: tx, y: ty, z: origin.z });
      }
    }
  }
  return tiles;
}

function tilePassesDoorCover(map: SectorMapData, from: GridCoord, to: GridCoord): boolean {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.round(from.x + (to.x - from.x) * t);
    const y = Math.round(from.y + (to.y - from.y) * t);
    if (getTileAt(map, x, y, to.z) === "DOOR") return true;
  }
  return false;
}

function rollHitAndCrit(
  hitPct: number,
  critPct: number,
  guaranteedCrit: boolean,
  rngMode: DeterministicRngMode,
  rng: () => number,
): { hit: boolean; crit: boolean } {
  if (rngMode === "FORCE_MISS") return { hit: false, crit: false };
  if (rngMode === "FORCE_CRIT") return { hit: true, crit: true };
  if (rngMode === "FORCE_HIT") return { hit: true, crit: guaranteedCrit };

  const hitRoll = rng() * 100;
  if (hitRoll > hitPct) return { hit: false, crit: false };
  if (guaranteedCrit) return { hit: true, crit: true };
  return { hit: true, crit: rng() * 100 <= critPct };
}

function applyShieldAndHpDamage(
  currentHp: number,
  currentShield: number,
  damage: number,
): { nextHp: number; nextShield: number; absorbed: number; hpLost: number } {
  const absorbed = Math.min(currentShield, damage);
  const remaining = Math.max(0, damage - absorbed);
  const nextShield = Math.max(0, currentShield - absorbed);
  const nextHp = Math.max(0, currentHp - remaining);
  return {
    nextHp,
    nextShield,
    absorbed,
    hpLost: currentHp - nextHp,
  };
}

/**
 * Executes the complete 4-phase WEGO turn pipeline (Reactions -> Buffs/Utility/Upkeep ->
 * Simultaneous Movement with ZoC & AGI tiebreak -> Combat Resolution, Fall Damage & Notebook Deltas).
 */
export function resolveCombatTurn({
  map,
  turnNumber,
  day,
  turnInDay,
  trigger,
  players: rawPlayers,
  traps: rawTraps,
  smokeClouds: rawSmokeClouds = [],
  scorchedZones: rawScorchedZones = [],
  mercurySensors: rawMercurySensors = [],
  mercurySensorDetections: rawMercurySensorDetections = [],
  spySwarms: rawSpySwarms = [],
  insectPlagueZones: rawInsectPlagueZones = [],
  trailOfTerrorZones: rawTrailOfTerrorZones = [],
  groundDrops: rawGroundDrops = [],
  footprints: rawFootprints = [],
  npcs: rawNpcs = [],
  boundedFields: rawBoundedFields = [],
  churchContracts: rawChurchContracts = [],
  slotByPlayerId,
  notebookByViewer = new Map<string, Map<string, NotebookProgressRecord>>(),
  daytimeAlerts: rawDaytimeAlerts = [],
  rngMode = "NORMAL",
  reactionCheckMode = "NORMAL",
  rng = Math.random,
  resolvedAt = Date.now(),
}: ResolveCombatTurnParams): ResolveCombatTurnOutput {
  const timeInfo = getTurnTimeInfo(turnInDay);
  const players = rawPlayers.map(cloneCombatPlayer);
  const npcs: AuthoritativeNpcState[] = rawNpcs.map((n) => ({
    ...n,
    pos: { ...n.pos },
  }));
  const killedNpcs: KilledNpcRecord[] = [];
  const byId = new Map(players.map((p) => [p.playerId, p]));
  const playerSlotMap =
    slotByPlayerId ?? new Map(players.map((p, idx) => [p.playerId, idx + 1]));
  const getPlayerServantEffective = (owner: CombatPlayerState) => {
    const sDef = getServantDef(owner.servantId);
    const overdrive = hasStatus(owner.servantStatuses, "COMMAND_SEAL_OVERDRIVE");
    const gandr = hasStatus(owner.servantStatuses, "GANDR_CURSE");
    const bloodSacrifice = hasStatus(owner.servantStatuses, "BLOOD_SACRIFICE");
    const loveSpot = hasStatus(owner.servantStatuses, "LOVE_SPOT");
    const effStats = getEffectiveServantStats(
      sDef.stats,
      overdrive,
      gandr,
      bloodSacrifice,
      loveSpot,
    );
    const derived = computeServantDerived(effStats, sDef);
    return { sDef, effStats, derived, overdrive, gandr, bloodSacrifice, loveSpot };
  };
  const getPlayerMasterEffective = (owner: CombatPlayerState) => {
    const mDef = getMasterDef(owner.masterId);
    const gandr = hasStatus(owner.masterStatuses, "GANDR_CURSE");
    const effStats = getEffectiveMasterStats(mDef.stats, owner.masterStatuses);
    const derived = computeMasterDerived(effStats, mDef.passiveFlags);
    return { mDef, effStats, derived, gandr };
  };
  const turnStartPosByPlayer = new Map<
    string,
    { masterPos: GridCoord; servantPos: GridCoord; servantMaterialized: boolean }
  >();
  for (const p of players) {
    turnStartPosByPlayer.set(p.playerId, {
      masterPos: { ...p.pos },
      servantPos: { ...p.servantPos },
      servantMaterialized: p.servantMaterialized,
    });
  }
  const coordsEqual = (a: GridCoord, b: GridCoord): boolean =>
    a.x === b.x && a.y === b.y && a.z === b.z;
  const getStartPos = (owner: CombatPlayerState, kind: CombatActorKind): GridCoord | null => {
    const snap = turnStartPosByPlayer.get(owner.playerId);
    if (!snap) return null;
    if (kind === "MASTER") return snap.masterPos;
    return snap.servantMaterialized ? snap.servantPos : null;
  };
  const getUnitNormalizedAgi = (owner: CombatPlayerState, kind: CombatActorKind): number =>
    kind === "MASTER"
      ? clamp(getPlayerMasterEffective(owner).effStats.agi, 1, 100)
      : clamp(Math.round(getPlayerServantEffective(owner).effStats.agi / 10), 1, 100);
  let traps = rawTraps.map((t) => ({
    ...t,
    pos: { ...t.pos },
    revealedTo: [...t.revealedTo],
  }));
  let smokeClouds: SmokeCloudRecord[] = rawSmokeClouds.map((s) => ({
    ...s,
    center: { ...s.center },
  }));
  let activeSmokeTiles = computeSmokeBlockedTileKeys(smokeClouds);
  let scorchedZones: ScorchedGroundZone[] = rawScorchedZones.map((z) => ({
    ...z,
    center: { ...z.center },
  }));
  const mercurySensors: MercurySensorRecord[] = rawMercurySensors.map((s) => ({
    ...s,
    pos: { ...s.pos },
  }));
  let mercurySensorDetections: MercurySensorDetection[] = rawMercurySensorDetections
    .map((d) => ({ ...d, pos: { ...d.pos } }))
    .filter((d) => d.expiresAfterTurn >= turnNumber);
  let spySwarms: SpySwarmRecord[] = rawSpySwarms.map((s) => ({
    ...s,
    pos: { ...s.pos },
    pendingPath: s.pendingPath.map((pt) => ({ ...pt })),
  }));
  let insectPlagueZones: InsectPlagueZone[] = rawInsectPlagueZones.map((z) => ({
    ...z,
    center: { ...z.center },
  }));
  let trailOfTerrorZones: TrailOfTerrorZone[] = rawTrailOfTerrorZones.map((z) => ({
    ...z,
    pos: { ...z.pos },
  }));
  const groundDrops: GroundLootDrop[] = rawGroundDrops.map((d) => ({
    ...d,
    pos: { ...d.pos },
    consumables: d.consumables.map((c) => ({ ...c })),
  }));
  let footprints: AuthoritativeFootprintMark[] = rawFootprints.map((f) => ({
    ...f,
    pos: { ...f.pos },
  }));
  const footprintTrackersThisTurn: Array<{
    playerId: string;
    roll: number;
    threshold: number;
  }> = [];
  const getMasterDamageReduction = (owner: CombatPlayerState, kind: CombatActorKind): number => {
    if (kind !== "MASTER") return 0;
    return (
      (hasStatus(owner.masterStatuses, "CHURCH_BLESSING") ? 10 : 0) +
      (hasStatus(owner.masterStatuses, "AEGIS_WARD") ? 25 : 0)
    );
  };
  const computeMasterWeaponRawDamage = (
    wId: WeaponItemId,
    masterStr: number,
    basicFallback: number,
  ): number => {
    if (wId === "STARTER_WEAPON") return basicFallback;
    const wDef = getWeaponDefinition(wId);
    return wDef.strScale ? Math.round(wDef.damage + masterStr * wDef.strScale) : wDef.damage;
  };
  const pushUnitAwayFrom = (
    targetOwner: CombatPlayerState,
    kind: CombatActorKind,
    sourcePos: GridCoord,
    tPos: GridCoord,
    steps: number,
    fallDmg = 35,
    wallDmg = 0,
  ): { pushedPos: GridCoord; fallDamage: number; wallCollisionDamage: number } => {
    let pushedPos = { ...tPos };
    let fallDamage = 0;
    let wallCollisionDamage = 0;
    if (steps <= 0) return { pushedPos, fallDamage, wallCollisionDamage };
    const dirX = tPos.x - sourcePos.x;
    const dirY = tPos.y - sourcePos.y;
    const pushStepX = Math.sign(dirX);
    const pushStepY = Math.sign(dirY);
    if (pushStepX === 0 && pushStepY === 0) return { pushedPos, fallDamage, wallCollisionDamage };
    const isTileFree = (x: number, y: number, z: HeightLayer) =>
      !players.some(
        (o) =>
          !o.eliminated &&
          ((o.pos.x === x && o.pos.y === y && o.pos.z === z) ||
            (o.servantMaterialized &&
              o.servantPos.x === x &&
              o.servantPos.y === y &&
              o.servantPos.z === z)),
      );
    for (let s = 0; s < steps; s++) {
      let nx = pushedPos.x + pushStepX;
      let ny = pushedPos.y + pushStepY;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) {
        if (wallDmg > 0) wallCollisionDamage = wallDmg;
        break;
      }
      if (pushedPos.z === 2 && !isTileWalkable(map, nx, ny, 2)) {
        if (isTileWalkable(map, nx, ny, 0) && isTileFree(nx, ny, 0)) {
          pushedPos = { x: nx, y: ny, z: 0 };
          fallDamage = fallDmg;
          break;
        }
      }
      const nextWalkable = isTileWalkable(map, nx, ny, pushedPos.z);
      const nextFree = isTileFree(nx, ny, pushedPos.z);
      if (!nextWalkable || !nextFree) {
        const alt: GridCoord | null =
          Math.abs(dirX) >= Math.abs(dirY) && pushStepX !== 0
            ? { x: pushedPos.x + pushStepX, y: pushedPos.y, z: pushedPos.z }
            : pushStepY !== 0
              ? { x: pushedPos.x, y: pushedPos.y + pushStepY, z: pushedPos.z }
              : null;
        if (alt && isTileWalkable(map, alt.x, alt.y, alt.z) && isTileFree(alt.x, alt.y, alt.z)) {
          nx = alt.x;
          ny = alt.y;
        } else {
          if (wallDmg > 0 && !nextWalkable) {
            wallCollisionDamage = wallDmg;
          }
          break;
        }
      }
      pushedPos = { x: nx, y: ny, z: pushedPos.z };
    }
    if (pushedPos.x !== tPos.x || pushedPos.y !== tPos.y || pushedPos.z !== tPos.z) {
      if (kind === "MASTER") targetOwner.pos = pushedPos;
      else targetOwner.servantPos = pushedPos;
    }
    return { pushedPos, fallDamage, wallCollisionDamage };
  };
  const pullUnitToward = (
    targetOwner: CombatPlayerState,
    kind: CombatActorKind,
    sourcePos: GridCoord,
    tPos: GridCoord,
    steps: number,
  ): GridCoord => {
    let pulledPos = { ...tPos };
    if (steps <= 0 || tPos.z !== sourcePos.z) return pulledPos;
    const isTileFree = (x: number, y: number, z: HeightLayer) =>
      !players.some(
        (o) =>
          !o.eliminated &&
          ((o.pos.x === x && o.pos.y === y && o.pos.z === z) ||
            (o.servantMaterialized &&
              o.servantPos.x === x &&
              o.servantPos.y === y &&
              o.servantPos.z === z)),
      );
    for (let s = 0; s < steps; s++) {
      const dx = sourcePos.x - pulledPos.x;
      const dy = sourcePos.y - pulledPos.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= 1) break;
      const sx = Math.sign(dx);
      const sy = Math.sign(dy);
      const candidates: GridCoord[] = [
        { x: pulledPos.x + sx, y: pulledPos.y + sy, z: pulledPos.z },
      ];
      if (sx !== 0) candidates.push({ x: pulledPos.x + sx, y: pulledPos.y, z: pulledPos.z });
      if (sy !== 0) candidates.push({ x: pulledPos.x, y: pulledPos.y + sy, z: pulledPos.z });
      const chosen = candidates.find(
        (c) =>
          !(c.x === sourcePos.x && c.y === sourcePos.y && c.z === sourcePos.z) &&
          isTileWalkable(map, c.x, c.y, c.z) &&
          isTileFree(c.x, c.y, c.z),
      );
      if (!chosen) break;
      pulledPos = chosen;
    }
    if (pulledPos.x !== tPos.x || pulledPos.y !== tPos.y || pulledPos.z !== tPos.z) {
      if (kind === "MASTER") targetOwner.pos = pulledPos;
      else targetOwner.servantPos = pulledPos;
    }
    return pulledPos;
  };
  const applyMasterIncomingDamage = (
    target: CombatPlayerState,
    rawIncoming: number,
    ignoresMagicShield: boolean,
    sourceLabel: string,
    detailLog: string[],
  ): { absorbed: number; blockedByVolumen: number } => {
    if (ignoresMagicShield) {
      target.hp = Math.max(0, target.hp - rawIncoming);
      return { absorbed: 0, blockedByVolumen: 0 };
    }
    let remaining = rawIncoming;
    let blockedByVolumen = 0;
    if (
      remaining > 0 &&
      target.masterId === "kayneth" &&
      (target.volumenCooldownTurns ?? 0) <= 0
    ) {
      const kDef = getMasterDef("kayneth");
      const cap = Math.round(80 + kDef.stats.mc * 0.5); // 130
      blockedByVolumen = Math.min(cap, remaining);
      remaining = Math.max(0, remaining - blockedByVolumen);
      target.volumenCooldownTurns = VOLUMEN_COOLDOWN_TURNS;
      const vMsg = `Volumen Hydrargyrum auto-blocked ${blockedByVolumen} dmg from ${sourceLabel} (recharging ${VOLUMEN_COOLDOWN_TURNS}t)!`;
      detailLog.push(`${target.displayName}: ${vMsg}`);
      personalAlerts.push({
        id: `alert_${turnNumber}_${target.playerId}_volumen_${Date.now()}`,
        recipientPlayerId: target.playerId,
        kind: "VOLUMEN_BLOCKED",
        message: vMsg,
        turnNumber,
      });
    }
    const res = applyShieldAndHpDamage(target.hp, target.shield, remaining);
    target.hp = res.nextHp;
    target.shield = res.nextShield;
    target.masterBarrierShield = Math.max(
      0,
      (target.masterBarrierShield ?? 0) - res.absorbed,
    );
    return { absorbed: res.absorbed + blockedByVolumen, blockedByVolumen };
  };

  let boundedFields: AuthoritativeBoundedField[] = rawBoundedFields.map((bf) => ({
    ...bf,
    breachedByPlayerIds: [...bf.breachedByPlayerIds],
  }));
  const churchContracts: AuthoritativeChurchContract[] = rawChurchContracts.map((c) => ({
    ...c,
    acceptedByPlayerIds: [...c.acceptedByPlayerIds],
  }));
  const startedUpgradeFieldIds = new Set<string>();

  const isRyuunosukeNearActiveNpc = (player: CombatPlayerState): boolean =>
    player.masterId === "ryuunosuke" &&
    npcs.some(
      (n) =>
        isNpcActiveInPhase(n, timeInfo.phase) &&
        n.pos.z === player.pos.z &&
        Math.hypot(n.pos.x - player.pos.x, n.pos.y - player.pos.y) <= 4.5,
    );

  const notebookMap = new Map<string, NotebookDeltaRecord>();
  const addNotebookDelta = (
    viewerId: string,
    targetId: string,
    masterDelta: number,
    servantDelta: number,
    baseDelta = 0,
    isObservation = false,
  ) => {
    if (viewerId === targetId) return;
    let effectiveMasterDelta = masterDelta;
    if (isObservation && effectiveMasterDelta > 0) {
      const targetPlayer = byId.get(targetId);
      if (targetPlayer && isRyuunosukeNearActiveNpc(targetPlayer)) {
        effectiveMasterDelta = Math.round(effectiveMasterDelta * 0.4);
      }
    }
    const key = `${viewerId}::${targetId}`;
    const existing = notebookMap.get(key) ?? {
      viewerPlayerId: viewerId,
      targetPlayerId: targetId,
      masterDelta: 0,
      servantDelta: 0,
      baseDelta: 0,
    };
    existing.masterDelta += effectiveMasterDelta;
    existing.servantDelta += servantDelta;
    existing.baseDelta = (existing.baseDelta ?? 0) + baseDelta;
    notebookMap.set(key, existing);
  };

  const getViewerBasePts = (viewerId: string, ownerId: string): number => {
    const baseInitial = notebookByViewer.get(viewerId)?.get(ownerId)?.basePts ?? 0;
    const delta = notebookMap.get(`${viewerId}::${ownerId}`)?.baseDelta ?? 0;
    return clamp(baseInitial + delta, 0, 1000);
  };

  const personalAlerts: PersonalAlertRecord[] = [];
  const reactionResolutions: ReactionResolutionRecord[] = [];
  const commandSealActivations: CommandSealActivationRecord[] = [];
  let reactionCounter = 0;
  const nextReactionId = () => `react_${turnNumber}_${++reactionCounter}`;
  const p1Details: string[] = [];
  const p2Details: string[] = [];
  const p3Details: string[] = [];
  const p4Details: string[] = [];
  const events: TurnLogEvent[] = [];
  const daytimeAggressors = new Map<string, GridCoord>();
  const recordDaytimeAggressor = (
    attackerId: string,
    _actorKind: CombatActorKind,
    _targetKind: CombatActorKind | "BOUNDED_FIELD",
    pos: GridCoord,
    silentNoDayPenalty = false,
  ) => {
    if (silentNoDayPenalty) return;
    daytimeAggressors.set(attackerId, { ...pos });
  };

  const resolveMarkedSadisticPos = (owner: CombatPlayerState): GridCoord | null => {
    const st = owner.masterStatuses.find(
      (s) => s.kind === "SADISTIC_ADRENALINE" && s.turnsRemaining > 0,
    );
    if (!st) return null;
    if (st.markedTargetPlayerId) {
      const tgt = byId.get(st.markedTargetPlayerId);
      if (!tgt || tgt.eliminated) return null;
      if (st.markedTargetKind === "SERVANT") {
        return tgt.servantMaterialized ? tgt.servantPos : null;
      }
      return tgt.pos;
    }
    if (st.markedTargetNpcId) {
      const npc = npcs.find(
        (n) => isNpcActiveInPhase(n, timeInfo.phase) && n.npcId === st.markedTargetNpcId,
      );
      return npc ? npc.pos : null;
    }
    return null;
  };

  const hasActiveSadisticChase = (owner: CombatPlayerState): boolean => {
    const st = owner.masterStatuses.find(
      (s) => s.kind === "SADISTIC_ADRENALINE" && s.turnsRemaining > 0,
    );
    if (!st) return false;
    const targetPos = resolveMarkedSadisticPos(owner);
    if (!targetPos) return false;
    const ownerDoors = getBlockedDoorKeysForPlayer(map, boundedFields, owner.playerId);
    const inLos = hasLineOfSight(map, owner.pos, targetPos, ownerDoors, activeSmokeTiles).visible;
    return inLos || (st.outOfLosGraceTurns ?? 0) <= 1;
  };

  const isDiarmuidEyeOfTheMindActive = (owner: CombatPlayerState): boolean => {
    if (owner.eliminated || owner.servantId !== "diarmuid" || !owner.servantMaterialized) {
      return false;
    }
    let nearbyEnemyCount = 0;
    for (const other of players) {
      if (other.playerId === owner.playerId || other.eliminated) continue;
      if (
        other.pos.z === owner.servantPos.z &&
        Math.hypot(other.pos.x - owner.servantPos.x, other.pos.y - owner.servantPos.y) <= 3.5
      ) {
        nearbyEnemyCount += 1;
      }
      if (
        other.servantMaterialized &&
        other.servantPos.z === owner.servantPos.z &&
        Math.hypot(
          other.servantPos.x - owner.servantPos.x,
          other.servantPos.y - owner.servantPos.y,
        ) <= 3.5
      ) {
        nearbyEnemyCount += 1;
      }
    }
    return nearbyEnemyCount === 1;
  };

  const applyUnitHpHeal = (
    owner: CombatPlayerState,
    kind: CombatActorKind,
    amount: number,
    sourceLabel: string,
    detailLog: string[],
  ): number => {
    if (amount <= 0) return 0;
    const statuses = kind === "MASTER" ? owner.masterStatuses : owner.servantStatuses;
    if (hasStatus(statuses, "CURSED_WOUND")) {
      const unitLabel = kind === "MASTER" ? "Master" : "Servant";
      const cMsg = `${owner.displayName}'s ${unitLabel} healing (${sourceLabel}) was blocked by Gáe Buidhe's Cursed Wound!`;
      detailLog.push(cMsg);
      personalAlerts.push({
        id: `alert_${turnNumber}_${owner.playerId}_cursed_${kind}_${sourceLabel.replace(/\s+/g, "_")}`,
        recipientPlayerId: owner.playerId,
        kind: "CURSED_WOUND_BLOCKED",
        message: `${unitLabel} HP recovery (${sourceLabel}) blocked by Gáe Buidhe's Cursed Wound.`,
        turnNumber,
      });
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
  };
  const offensiveActorsThisTurn = new Set<string>();
  const pvpCombatParticipantsThisTurn = new Set<string>();
  const eliminations: EliminationRecord[] = [];
  const bruteForceDestroyedOwners = new Set<string>();

  const markPvpCombat = (aId?: string, bId?: string) => {
    if (!aId || !bId || aId === bId) return;
    const a = byId.get(aId);
    const b = byId.get(bId);
    if (!a || !b || a.isDummy || b.isDummy) return;
    pvpCombatParticipantsThisTurn.add(aId);
    pvpCombatParticipantsThisTurn.add(bId);
  };

  const emitCommandSealActivation = (
    caster: CombatPlayerState,
    sealKind: CommandSealKind,
    effectTitle: string,
    effectSummary: string,
    preSealPos: GridCoord,
    postPos: GridCoord,
    postServantPos: GridCoord,
    casterInCombat: boolean,
  ) => {
    if (!casterInCombat || caster.eliminated || caster.isDummy) return;
    const targetsToCheck: GridCoord[] = [preSealPos];
    if (postPos.x !== preSealPos.x || postPos.y !== preSealPos.y || postPos.z !== preSealPos.z) {
      targetsToCheck.push(postPos);
    }
    if (caster.servantMaterialized) {
      targetsToCheck.push(postServantPos);
    }
    const witnessIds: string[] = [];
    for (const other of players) {
      if (other.playerId === caster.playerId || other.eliminated || other.isDummy || other.isSleeping) {
        continue;
      }
      const otherInCombat = other.movementMode === "COMBAT" || other.combatCooldownTurns > 0;
      if (!otherInCombat) continue;
      const otherBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, other.playerId);
      const observerPoints: GridCoord[] = [other.pos];
      if (other.servantMaterialized) observerPoints.push(other.servantPos);
      const seesActivation = observerPoints.some((obs) =>
        targetsToCheck.some((tgt) => hasLineOfSight(map, obs, tgt, otherBlockedDoors).visible),
      );
      if (seesActivation) {
        witnessIds.push(other.playerId);
      }
    }
    if (witnessIds.length === 0) return;
    commandSealActivations.push({
      id: `seal_${turnNumber}_${caster.playerId}_${sealKind.toLowerCase()}`,
      turnNumber,
      casterPlayerId: caster.playerId,
      sealKind,
      effectTitle,
      effectSummary,
      recipientPlayerIds: [caster.playerId, ...witnessIds],
    });
  };

  const completeChurchContractsFor = (
    winner: CombatPlayerState | null,
    targetPlayerId: string,
    completionKind: "ELIMINATED" | "BASE_DESTROYED",
  ) => {
    for (const contract of churchContracts) {
      if (contract.status !== "ACTIVE" || contract.targetPlayerId !== targetPlayerId) continue;
      if (winner && contract.acceptedByPlayerIds.includes(winner.playerId)) {
        contract.status = "COMPLETED";
        contract.completedByPlayerId = winner.playerId;
        winner.commandSeals = (winner.commandSeals ?? STARTING_COMMAND_SEALS) + contract.rewardSeals;
        winner.yen = (winner.yen ?? 0) + contract.rewardYen;
        const winMsg = `Church Seal Contract completed (+${contract.rewardSeals} Command Seal, +¥${contract.rewardYen})!`;
        events.push({
          phase: 4,
          visibility: "PRIVATE_ACTOR",
          kind: "RAW_PRIVATE",
          actorPlayerId: winner.playerId,
          detailText: winMsg,
        });
        personalAlerts.push({
          id: `alert_${turnNumber}_${winner.playerId}_contract_done_${contract.id}`,
          recipientPlayerId: winner.playerId,
          kind: "CHURCH_CONTRACT_COMPLETED",
          message: winMsg,
          turnNumber,
        });
        for (const other of players) {
          if (other.playerId === winner.playerId || other.eliminated || other.isDummy) continue;
          personalAlerts.push({
            id: `alert_${turnNumber}_${other.playerId}_contract_closed_${contract.id}`,
            recipientPlayerId: other.playerId,
            kind: "CHURCH_CONTRACT_COMPLETED",
            message: `Church Seal Contract #${contract.targetSlotIndex} was fulfilled.`,
            turnNumber,
          });
        }
      } else if (completionKind === "ELIMINATED") {
        contract.status = "EXPIRED";
      }
    }
  };

  const postChurchContract = (target: CombatPlayerState, reason: ChurchContractReason) => {
    if (target.eliminated || target.isDummy) return;
    const alreadyActive = churchContracts.some(
      (c) => c.status === "ACTIVE" && c.targetPlayerId === target.playerId && c.reason === reason,
    );
    if (alreadyActive) return;

    const sector = getSectorAt(map, target.pos.x, target.pos.y);
    const ownField = boundedFields.find((f) => f.ownerPlayerId === target.playerId);
    const sectorId = sector?.id ?? ownField?.sectorId ?? 1;
    const sectorDef = map.sectors?.find((s) => s.id === sectorId);
    const sectorName = sectorDef?.name ?? `Sector 0${sectorId}`;
    const slotIndex = playerSlotMap.get(target.playerId) ?? 1;

    const contract: AuthoritativeChurchContract = {
      id: `contract_${turnNumber}_${target.playerId}_${reason.toLowerCase()}`,
      targetPlayerId: target.playerId,
      targetSlotIndex: slotIndex,
      reason,
      sectorId,
      sectorName,
      createdTurn: turnNumber,
      rewardSeals: CHURCH_CONTRACT_REWARD_SEALS,
      rewardYen: CHURCH_CONTRACT_REWARD_YEN,
      acceptedByPlayerIds: [],
      status: "ACTIVE",
    };
    churchContracts.push(contract);

    const reasonLabel =
      reason === "CAMPING"
        ? "avoiding PvP combat (>24 consecutive turns without fighting)"
        : "repeated Daytime Magecraft Secrecy breaches";
    for (const recipient of players) {
      if (recipient.eliminated || recipient.isDummy) continue;
      personalAlerts.push({
        id: `alert_${turnNumber}_${recipient.playerId}_contract_post_${contract.id}`,
        recipientPlayerId: recipient.playerId,
        kind: "CHURCH_CONTRACT_POSTED",
        message:
          recipient.playerId === target.playerId
            ? `Church Bounty Issued: The Mediator posted a Seal Contract on you due to ${reasonLabel}!`
            : `Church Seal Contract Posted: A new Mediator bounty is available (+${CHURCH_CONTRACT_REWARD_SEALS} Seal, +¥${CHURCH_CONTRACT_REWARD_YEN}). Visit Sector 06 Church to inspect details and accept.`,
        turnNumber,
      });
    }
  };

  const wakeFromSleepOnAmbush = (
    victim: CombatPlayerState,
    damage: number,
    skillLabel: string,
  ) => {
    if (!victim.isSleeping) return;
    victim.isSleeping = false;
    victim.wokenByAlarm = true;
    personalAlerts.push({
      id: `alert_${turnNumber}_${victim.playerId}_sleep_ambush_${Date.now()}`,
      recipientPlayerId: victim.playerId,
      kind: "SLEEP_AMBUSH_WOKEN",
      message: `SLEEP AMBUSH! ${skillLabel} struck you while asleep for ${damage} dmg (100% Hit · 2× Damage) — you woke up immediately!`,
      turnNumber,
    });
  };

  const recordElimination = (victim: CombatPlayerState, killer: CombatPlayerState | null) => {
    if (victim.eliminated) return;
    victim.eliminated = true;
    victim.isSleeping = false;
    const lootYen = Math.floor((victim.yen ?? 0) * 0.5);
    victim.yen = Math.max(0, (victim.yen ?? 0) - lootYen);
    if (killer && killer.playerId !== victim.playerId) {
      killer.yen = (killer.yen ?? 0) + lootYen;
    }
    const victimInv = victim.inventory;
    if (
      !victim.isDummy &&
      victimInv &&
      (victimInv.equippedWeapon !== "STARTER_WEAPON" || victimInv.consumables.length > 0)
    ) {
      const droppedWeapon =
        victimInv.equippedWeapon !== "STARTER_WEAPON" ? victimInv.equippedWeapon : undefined;
      const droppedAmmoKey = droppedWeapon ? getWeaponDefinition(droppedWeapon).ammoKey : undefined;
      const droppedWeaponAmmo =
        droppedAmmoKey ? (victim.ammo[droppedAmmoKey] ?? 0) : undefined;
      groundDrops.push({
        id: `drop_${turnNumber}_${victim.playerId}_${groundDrops.length + 1}`,
        pos: { ...victim.pos },
        weapon: droppedWeapon,
        ...(droppedWeaponAmmo !== undefined ? { weaponAmmo: droppedWeaponAmmo } : {}),
        consumables: victimInv.consumables.map((c) => ({ ...c })),
        createdTurn: turnNumber,
      });
      victim.inventory = createEmptyInventory();
    }
    completeChurchContractsFor(killer, victim.playerId, "ELIMINATED");
    eliminations.push({
      victimPlayerId: victim.playerId,
      killerPlayerId: killer && killer.playerId !== victim.playerId ? killer.playerId : null,
      lootYen,
    });
    const elimMsg = "A Master-Servant team has been eliminated from the Holy Grail War!";
    p4Details.push(elimMsg);
    events.push({
      phase: 4,
      visibility: "PUBLIC",
      kind: "RAW_PUBLIC",
      detailText: elimMsg,
    });
  };

  const getRedactedSkillLabel = (
    actorKind: CombatActorKind,
    slot: ActionSlot,
    isNp: boolean,
  ): string => {
    if (slot === "BASIC") return actorKind === "SERVANT" ? "Basic Attack" : "Physical Strike";
    if (isNp) return "Noble Phantasm";
    return actorKind === "SERVANT" ? "Servant Skill" : "Master Skill";
  };

  const resolveEnemyUnit = (
    attackerPlayerId: string,
    entityId: string | null | undefined,
  ): { owner: CombatPlayerState; kind: CombatActorKind } | null => {
    if (!entityId) return null;
    for (const p of players) {
      if (p.playerId === attackerPlayerId || p.eliminated) continue;
      if (p.publicEntityId === entityId) return { owner: p, kind: "MASTER" };
      if (p.servantMaterialized && p.publicServantId === entityId) {
        return { owner: p, kind: "SERVANT" };
      }
    }
    return null;
  };

  const isUnitProtectedByBoundedField = (
    fieldsSnapshot: ReadonlyArray<AuthoritativeBoundedField>,
    attackerId: string,
    attackerPos: GridCoord,
    targetPos: GridCoord,
  ): boolean => {
    const b = getBuildingAt(map, targetPos.x, targetPos.y);
    if (!b || !isPosInsideBuildingInterior(map, b, targetPos)) return false;
    if (isPosInsideBuildingInterior(map, b, attackerPos)) return false;
    const bf = fieldsSnapshot.find((f) => f.status === "ACTIVE" && f.buildingId === b.id);
    if (!bf) return false;
    return !isPlayerAllowedThroughBoundedField(bf, attackerId);
  };

  const findRevealedBoundedFieldAtTarget = (
    attacker: CombatPlayerState,
    actorPos: GridCoord,
    effRange: number,
    targetTile: GridCoord,
    actorBlockedDoors: ReadonlySet<string>,
  ): AuthoritativeBoundedField | null => {
    const b = getBuildingAt(map, targetTile.x, targetTile.y);
    if (!b || !canObserverSeeLayer(actorPos.z, 0)) return null;
    const bf = boundedFields.find(
      (f) =>
        f.status === "ACTIVE" &&
        f.buildingId === b.id &&
        f.ownerPlayerId !== attacker.playerId &&
        getViewerBasePts(attacker.playerId, f.ownerPlayerId) >= 700,
    );
    if (!bf) return null;
    for (let by = b.y; by < b.y + b.height; by++) {
      for (let bx = b.x; bx < b.x + b.width; bx++) {
        const isPerimeter =
          bx === b.x || bx === b.x + b.width - 1 || by === b.y || by === b.y + b.height - 1;
        if (!isPerimeter) continue;
        const pTile: GridCoord = { x: bx, y: by, z: 0 };
        if (
          Math.hypot(bx - actorPos.x, by - actorPos.y) <= effRange + 0.5 &&
          hasLineOfSight(map, actorPos, pTile, actorBlockedDoors, activeSmokeTiles).visible
        ) {
          return bf;
        }
      }
    }
    return null;
  };

  const killNpcIfHit = (
    npc: AuthoritativeNpcState,
    attacker: CombatPlayerState,
    actorKind: CombatActorKind,
    skillLabel: string,
    silentNoDayPenalty = false,
  ): boolean => {
    if (!isNpcActiveInPhase(npc, timeInfo.phase)) return false;
    if (isInsideChurchBuilding(map, npc.pos)) return false;
    npc.alive = false;
    const actorPos = actorKind === "MASTER" ? attacker.pos : attacker.servantPos;
    recordDaytimeAggressor(attacker.playerId, actorKind, "MASTER", actorPos, silentNoDayPenalty);
    const sec = getSectorAt(map, npc.pos.x, npc.pos.y);
    const sectorId = sec?.id ?? npc.homeSectorId ?? 1;
    const sectorName = sec?.name ?? `Sector 0${sectorId}`;
    killedNpcs.push({
      npcId: npc.npcId,
      fullName: npc.fullName || npc.npcId,
      pos: { ...npc.pos },
      sectorId,
      sectorName,
      clockText: timeInfo.clockText,
    });
    const msg = `${skillLabel} struck a civilian (${npc.fullName || "citizen"}) in Sector 0${sectorId}.`;
    p4Details.push(msg);
    events.push({
      phase: 4,
      visibility: "INVOLVED_OR_LOS",
      kind: "ATTACK_BYSTANDER",
      actorPlayerId: attacker.playerId,
      actorKind,
      pos: { ...npc.pos },
      targetPos: { ...npc.pos },
      skillLabel,
      redactedSkillLabel: getRedactedSkillLabel(actorKind, "BASIC", false),
    });
    return true;
  };

  const applyBoundedFieldDamage = (
    attacker: CombatPlayerState,
    actorKind: CombatActorKind,
    field: AuthoritativeBoundedField,
    rawDmg: number,
    multiplier: number,
    skillLabel: string,
    isNp: boolean,
  ): number => {
    if (field.status !== "ACTIVE" || field.hp <= 0) return 0;
    if (field.ownerPlayerId === attacker.playerId) return 0;
    if (getViewerBasePts(attacker.playerId, field.ownerPlayerId) < 700) return 0;

    const actorPos = actorKind === "MASTER" ? attacker.pos : attacker.servantPos;
    const dmg = Math.max(1, Math.round(rawDmg * multiplier));
    field.hp = Math.max(0, field.hp - dmg);
    attacker.combatCooldownTurns = 2;
    markPvpCombat(attacker.playerId, field.ownerPlayerId);
    recordDaytimeAggressor(attacker.playerId, actorKind, "BOUNDED_FIELD", actorPos);

    const owner = byId.get(field.ownerPlayerId);
    const destroyed = field.hp <= 0;

    const atkMsg = destroyed
      ? `${attacker.displayName}'s ${skillLabel} dealt ${dmg} dmg (${multiplier}×) and SHATTERED the Bounded Field in Sector 0${field.sectorId}!`
      : `${attacker.displayName}'s ${skillLabel} struck the Bounded Field in Sector 0${field.sectorId} for ${dmg} dmg (${multiplier}× · ${field.hp}/${field.hpMax} HP remaining).`;
    p4Details.push(atkMsg);
    events.push({
      phase: 4,
      visibility: isNp ? "PUBLIC" : "INVOLVED_OR_LOS",
      kind: "RAW_PRIVATE",
      actorPlayerId: attacker.playerId,
      actorKind,
      pos: actorPos,
      skillLabel,
      detailText: atkMsg,
    });

    if (destroyed && owner) {
      owner.boundedRebuildCooldownTurns = BOUNDED_FIELD_BRUTE_FORCE_REBUILD_COOLDOWN;
      bruteForceDestroyedOwners.add(owner.playerId);
    }

    if (owner && !owner.eliminated) {
      const wasSleeping = Boolean(owner.isSleeping);
      if (wasSleeping) {
        owner.isSleeping = false;
      }
      owner.wokenByAlarm = true;
      personalAlerts.push({
        id: `alert_${turnNumber}_${owner.playerId}_bf_alarm_${field.id}`,
        recipientPlayerId: owner.playerId,
        kind: "BOUNDED_FIELD_ALARM",
        message: destroyed
          ? `ALERT! Your Lv.${field.level} Bounded Field in Sector 0${field.sectorId} was DESTROYED by brute force (${dmg} dmg)! [${wasSleeping ? "Woken from Sleep · " : "Wake Alarm · "}3-turn rebuild cooldown]`
          : `ALERT! Your Lv.${field.level} Bounded Field in Sector 0${field.sectorId} is under brute-force attack (-${dmg} HP → ${field.hp}/${field.hpMax})! [${wasSleeping ? "Woken from Sleep!" : "Wake Alarm Triggered"}]`,
        turnNumber,
      });
    }

    if (destroyed) {
      boundedFields = boundedFields.filter((f) => f.id !== field.id);
      if (owner) {
        completeChurchContractsFor(attacker, owner.playerId, "BASE_DESTROYED");
      }
    }
    return dmg;
  };

  const applyTrapOrSkillAreaDamage = (
    attacker: CombatPlayerState,
    attackerKind: CombatActorKind,
    center: GridCoord,
    radius: number,
    rawDmg: number,
    dmgType: "PHYSICAL" | "MAGICAL",
    entityMultVsServant: number,
    logPrefix: string,
    boundedFieldMult = 1,
  ) => {
    const fieldsBeforeStrike = boundedFields.filter((f) => f.status === "ACTIVE");
    const attackerBlockedDoors = getBlockedDoorKeysForPlayer(map, fieldsBeforeStrike, attacker.playerId);

    if (center.z === 0) {
      for (const field of fieldsBeforeStrike) {
        if (field.status !== "ACTIVE" || field.ownerPlayerId === attacker.playerId) continue;
        if (getViewerBasePts(attacker.playerId, field.ownerPlayerId) < 700) continue;
        const b = map.buildings.find((bld) => bld.id === field.buildingId);
        if (b && doesSquareOverlapBuilding(b, center, radius)) {
          applyBoundedFieldDamage(
            attacker,
            attackerKind,
            field,
            rawDmg,
            boundedFieldMult,
            logPrefix,
            false,
          );
        }
      }
    }
    for (const target of players) {
      if (target.playerId === attacker.playerId || target.eliminated) continue;

      const checkTarget = (kind: CombatActorKind, tPos: GridCoord) => {
        if (tPos.z !== center.z) return;
        if (Math.abs(tPos.x - center.x) > radius || Math.abs(tPos.y - center.y) > radius) return;

        if (isInsideChurchBuilding(map, attacker.pos) || isInsideChurchBuilding(map, tPos)) {
          return;
        }
        if (
          isUnitProtectedByBoundedField(fieldsBeforeStrike, attacker.playerId, center, tPos) ||
          !hasUnobstructedRay(map, center, tPos, attackerBlockedDoors, activeSmokeTiles)
        ) {
          return;
        }
        const targetMasterDef = getMasterDef(target.masterId);
        const { derived: targetServantDerived } = getPlayerServantEffective(target);
        const endRed =
          kind === "MASTER"
            ? computeMasterDerived(targetMasterDef.stats, targetMasterDef.passiveFlags)
                .endDamageReduction
            : targetServantDerived.endDamageReduction;

        let otherRed = getMasterDamageReduction(target, kind);
        if (kind === "SERVANT" && target.servantId === "artoria" && dmgType === "MAGICAL") {
          otherRed += 30;
        }
        if (kind === "SERVANT" && hasStatus(target.servantStatuses, "GOLDEN_ARMOR")) {
          otherRed += 35;
        }
        if (
          kind === "SERVANT" &&
          hasStatus(target.servantStatuses, "INSTINCT") &&
          !hasLineOfSight(map, tPos, attacker.pos).visible
        ) {
          otherRed += 35;
        }

        let entityMult = 1;
        if (attackerKind === "MASTER" && kind === "SERVANT") entityMult = entityMultVsServant;
        if (attackerKind === "MASTER" && kind === "MASTER" && attacker.masterId === "kiritsugu") {
          entityMult = 1.2;
        }

        const isSleepAmbush = Boolean(target.isSleeping);
        const dmg = computeFinalDamage({
          rawDamage: rawDmg,
          critMult: isSleepAmbush ? SLEEP_AMBUSH_DAMAGE_MULTIPLIER : 1,
          entityMult,
          targetEndReductionPct: endRed,
          otherReductionsPct: otherRed,
        });

        attacker.combatCooldownTurns = 2;
        target.combatCooldownTurns = 2;
        markPvpCombat(attacker.playerId, target.playerId);
        recordDaytimeAggressor(attacker.playerId, attackerKind, kind, attacker.pos);
        offensiveActorsThisTurn.add(attacker.playerId);

        if (kind === "MASTER") {
          applyMasterIncomingDamage(target, dmg, false, logPrefix, p4Details);
          wakeFromSleepOnAmbush(target, dmg, logPrefix);
          p4Details.push(
            `${logPrefix}: hit ${target.displayName} for ${dmg}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : ""} dmg (HP ${target.hp}/${target.hpMax}).`,
          );
          events.push({
            phase: 4,
            visibility: "INVOLVED_OR_LOS",
            kind: "TRAP_HIT",
            actorPlayerId: attacker.playerId,
            actorKind: attackerKind,
            targetPlayerId: target.playerId,
            targetKind: "MASTER",
            pos: center,
            targetPos: tPos,
            skillLabel: logPrefix,
            redactedSkillLabel: "Trap Detonation",
            damage: dmg,
            targetHpAfter: target.hp,
            targetHpMax: target.hpMax,
          });
          if (target.hp <= 0) recordElimination(target, attacker);
        } else {
          const applied = applyShieldAndHpDamage(target.servantHp, target.servantShield, dmg);
          target.servantHp = applied.nextHp;
          target.servantShield = applied.nextShield;
          wakeFromSleepOnAmbush(target, dmg, logPrefix);
          p4Details.push(
            `${logPrefix}: hit ${target.displayName}'s Servant for ${dmg}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : ""} dmg (HP ${target.servantHp}/${target.servantHpMax}).`,
          );
          events.push({
            phase: 4,
            visibility: "INVOLVED_OR_LOS",
            kind: "TRAP_HIT",
            actorPlayerId: attacker.playerId,
            actorKind: attackerKind,
            targetPlayerId: target.playerId,
            targetKind: "SERVANT",
            pos: center,
            targetPos: tPos,
            skillLabel: logPrefix,
            redactedSkillLabel: "Trap Detonation",
            damage: dmg,
            targetHpAfter: target.servantHp,
            targetHpMax: target.servantHpMax,
          });
          if (target.servantHp <= 0) recordElimination(target, attacker);
        }
      };

      checkTarget("MASTER", target.pos);
      if (target.servantMaterialized) {
        checkTarget("SERVANT", target.servantPos);
      }
    }
    for (const npc of npcs) {
      if (!isNpcActiveInPhase(npc, timeInfo.phase)) continue;
      if (npc.pos.z !== center.z) continue;
      if (Math.abs(npc.pos.x - center.x) > radius || Math.abs(npc.pos.y - center.y) > radius) {
        continue;
      }
      if (
        isUnitProtectedByBoundedField(fieldsBeforeStrike, attacker.playerId, center, npc.pos) ||
        !hasUnobstructedRay(map, center, npc.pos, attackerBlockedDoors)
      ) {
        continue;
      }
      killNpcIfHit(npc, attacker, attackerKind, logPrefix);
    }
  };

  // =========================================================================
  // PHASE 1 — Reactions & Command Seals (Instinct A, Enkidu AGI Reaction, C4)
  // =========================================================================
  const deferredEnkiduStrikes: Array<{
    attacker: CombatPlayerState;
    targetOwner: CombatPlayerState;
    targetKind: CombatActorKind;
    roll: number;
    threshold: number;
  }> = [];

  const resolveEnkiduStrike = (
    attacker: CombatPlayerState,
    targetOwner: CombatPlayerState,
    targetKind: CombatActorKind,
    phaseNum: 1 | 3,
    phaseDetails: string[],
    ignoreRangeAfterMove: boolean,
  ): { hit: boolean; damage: number; crit: boolean } | null => {
    if (attacker.eliminated || !attacker.servantMaterialized || targetOwner.eliminated) return null;
    if (targetKind === "SERVANT" && !targetOwner.servantMaterialized) return null;

    const spec = getSkillExecutionSpec(attacker.servantId, "SERVANT", "SKILL_2");
    const actorPos = attacker.servantPos;
    const tPos = targetKind === "MASTER" ? targetOwner.pos : targetOwner.servantPos;
    const effRange = getEffectiveSkillRange(spec, actorPos, false);
    const enkiduBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, attacker.playerId);

    if (!ignoreRangeAfterMove) {
      const dist = Math.hypot(tPos.x - actorPos.x, tPos.y - actorPos.y);
      if (dist > effRange + 0.5 || !canObserverSeeLayer(actorPos.z, tPos.z)) {
        const msg = `${spec.name}: target out of range (${Math.round(dist)}/${effRange}t).`;
        phaseDetails.push(msg);
        events.push({ phase: phaseNum, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
        return null;
      }
      if (
        isUnitProtectedByBoundedField(boundedFields, attacker.playerId, actorPos, tPos) ||
        !hasLineOfSight(map, actorPos, tPos, enkiduBlockedDoors, activeSmokeTiles).visible
      ) {
        const msg = `${spec.name}: no clear Line of Sight to target.`;
        phaseDetails.push(msg);
        events.push({ phase: phaseNum, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
        return null;
      }
    }

    if (isInsideChurchBuilding(map, actorPos) || isInsideChurchBuilding(map, tPos)) {
      const msg = `${spec.name}: combat is disabled inside the Church (Neutral Zone).`;
      phaseDetails.push(msg);
      events.push({ phase: phaseNum, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
      return null;
    }

    const masterDef = getMasterDef(attacker.masterId);
    const masterDerived = computeMasterDerived(masterDef.stats, masterDef.passiveFlags);
    const { sDef: servantDef, derived: servantDerived } = getPlayerServantEffective(attacker);
    const tMasterDef = getMasterDef(targetOwner.masterId);
    const { derived: tServantDerived } = getPlayerServantEffective(targetOwner);
    const tMasterDerived = computeMasterDerived(tMasterDef.stats, tMasterDef.passiveFlags);

    let hitStat = servantDerived.hitRanged;
    if (hasStatus(attacker.servantStatuses, "TACTICAL_PLAN")) hitStat += 10;

    let targetDodge = targetKind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
    if (
      targetKind === "SERVANT" &&
      targetOwner.servantId === "artoria" &&
      targetOwner.invisibleAirActive
    ) {
      targetDodge += 5;
    }
    if (targetKind === "SERVANT" && hasStatus(targetOwner.servantStatuses, "TACTICAL_PLAN")) {
      targetDodge += 10;
    }

    let terrainMod = 0;
    if (actorPos.z === 2 && tPos.z < 2) terrainMod += 10;
    if (tilePassesDoorCover(map, actorPos, tPos)) terrainMod -= 15;

    const isSleepAmbush = Boolean(targetOwner.isSleeping);
    const finalHit = isSleepAmbush ? 100 : computeHitChance(hitStat, targetDodge, terrainMod);
    const { hit, crit } = isSleepAmbush
      ? { hit: true, crit: false }
      : rollHitAndCrit(
          finalHit,
          servantDerived.critAndCcResist,
          false,
          rngMode,
          rng,
        );

    attacker.combatCooldownTurns = 2;
    targetOwner.combatCooldownTurns = 2;
    markPvpCombat(attacker.playerId, targetOwner.playerId);
    recordDaytimeAggressor(attacker.playerId, "SERVANT", targetKind, actorPos);
    offensiveActorsThisTurn.add(attacker.playerId);

    if (!hit) {
      phaseDetails.push(`${spec.name} missed (${finalHit}% hit).`);
      events.push({
        phase: phaseNum,
        visibility: "INVOLVED_OR_LOS",
        kind: "ATTACK_MISS",
        actorPlayerId: attacker.playerId,
        actorKind: "SERVANT",
        targetPlayerId: targetOwner.playerId,
        targetKind,
        pos: actorPos,
        targetPos: tPos,
        skillLabel: spec.name,
        redactedSkillLabel: getRedactedSkillLabel("SERVANT", "SKILL_2", false),
        hitPct: finalHit,
      });
      return { hit: false, damage: 0, crit: false };
    }

    const rawDamage = Math.round(35 + getPlayerServantEffective(attacker).effStats.mana * 0.1);
    const endRed =
      targetKind === "MASTER"
        ? tMasterDerived.endDamageReduction
        : tServantDerived.endDamageReduction;
    let otherRed = getMasterDamageReduction(targetOwner, targetKind);
    if (targetKind === "SERVANT" && targetOwner.servantId === "artoria") {
      otherRed += 30;
    }
    if (targetKind === "SERVANT" && hasStatus(targetOwner.servantStatuses, "GOLDEN_ARMOR")) {
      otherRed += 35;
    }
    if (
      targetKind === "SERVANT" &&
      hasStatus(targetOwner.servantStatuses, "INSTINCT") &&
      !hasLineOfSight(map, tPos, actorPos).visible
    ) {
      otherRed += 35;
    }

    const finalDmg = computeFinalDamage({
      rawDamage,
      critMult: isSleepAmbush ? SLEEP_AMBUSH_DAMAGE_MULTIPLIER : crit ? 1.5 : 1,
      entityMult: 1,
      targetEndReductionPct: endRed,
      otherReductionsPct: otherRed,
    });

    addOrRefreshStatus(
      targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses,
      "ROOTED",
      2,
    );

    if (targetKind === "MASTER") {
      applyMasterIncomingDamage(targetOwner, finalDmg, false, spec.name, phaseDetails);
      wakeFromSleepOnAmbush(targetOwner, finalDmg, spec.name);
      if (targetOwner.hp <= 0) recordElimination(targetOwner, attacker);
      phaseDetails.push(
        `${attacker.displayName}'s ${spec.name} bound ${targetOwner.displayName} for ${finalDmg}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : crit ? " CRIT!" : ""} (ROOTED 2t, HP ${targetOwner.hp}/${targetOwner.hpMax}).`,
      );
      events.push({
        phase: phaseNum,
        visibility: "INVOLVED_OR_LOS",
        kind: "ATTACK_HIT",
        actorPlayerId: attacker.playerId,
        actorKind: "SERVANT",
        targetPlayerId: targetOwner.playerId,
        targetKind: "MASTER",
        pos: actorPos,
        targetPos: targetOwner.pos,
        skillLabel: spec.name,
        redactedSkillLabel: getRedactedSkillLabel("SERVANT", "SKILL_2", false),
        damage: finalDmg,
        crit,
        targetHpAfter: targetOwner.hp,
        targetHpMax: targetOwner.hpMax,
      });
    } else {
      const res = applyShieldAndHpDamage(
        targetOwner.servantHp,
        targetOwner.servantShield,
        finalDmg,
      );
      targetOwner.servantHp = res.nextHp;
      targetOwner.servantShield = res.nextShield;
      wakeFromSleepOnAmbush(targetOwner, finalDmg, spec.name);
      if (targetOwner.servantHp <= 0) recordElimination(targetOwner, attacker);
      phaseDetails.push(
        `${spec.name} bound ${targetOwner.displayName}'s Servant for ${finalDmg}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : crit ? " CRIT!" : ""} (ROOTED 2t, HP ${targetOwner.servantHp}/${targetOwner.servantHpMax}).`,
      );
      events.push({
        phase: phaseNum,
        visibility: "INVOLVED_OR_LOS",
        kind: "ATTACK_HIT",
        actorPlayerId: attacker.playerId,
        actorKind: "SERVANT",
        targetPlayerId: targetOwner.playerId,
        targetKind: "SERVANT",
        pos: actorPos,
        targetPos: targetOwner.servantPos,
        skillLabel: spec.name,
        redactedSkillLabel: getRedactedSkillLabel("SERVANT", "SKILL_2", false),
        damage: finalDmg,
        crit,
        targetHpAfter: targetOwner.servantHp,
        targetHpMax: targetOwner.servantHpMax,
      });
      const nbSpeed = masterDerived.notebookSpeed;
      const invMult = targetOwner.invisibleAirActive ? 0.75 : 1;
      addNotebookDelta(
        attacker.playerId,
        targetOwner.playerId,
        0,
        Math.round(150 * nbSpeed * invMult),
      );
      if (hasLineOfSight(map, targetOwner.pos, actorPos).visible) {
        addNotebookDelta(targetOwner.playerId, attacker.playerId, 0, 150);
      }
    }
    return { hit: true, damage: finalDmg, crit };
  };

  // Priority 0 in Phase 1: Command Seals (resolve before Reactions & C4)
  for (const p of players) {
    if (p.eliminated || p.isSleeping) continue;
    const ma = p.pendingMasterAction;
    if (!ma) continue;
    if (
      ma.slot !== "COMMAND_SEAL_RECHARGE" &&
      ma.slot !== "COMMAND_SEAL_TELEPORT" &&
      ma.slot !== "COMMAND_SEAL_OVERDRIVE"
    ) {
      continue;
    }
    const seals = p.commandSeals ?? STARTING_COMMAND_SEALS;
    if (seals <= 0) {
      const msg = "No Command Seals remaining!";
      p1Details.push(msg);
      events.push({ phase: 1, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      continue;
    }

    const preSealPos = { ...p.pos };
    const casterInCombat = p.movementMode === "COMBAT" || p.combatCooldownTurns > 0;

    if (ma.slot === "COMMAND_SEAL_RECHARGE") {
      p.commandSeals = seals - 1;
      const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
      const gain = Math.round(p.servantManaMax * 0.5 * transferMult);
      const prev = p.servantMana;
      p.servantMana = Math.min(p.servantManaMax, p.servantMana + gain);
      const restored = p.servantMana - prev;
      const msg = `Command Seal #1 (Emergency Recharge): Restored +${restored} Servant Mana (${p.servantMana}/${p.servantManaMax}${transferMult < 1 ? " [Seal Broken -50% transfer]" : ""}, ${p.commandSeals} seal(s) left).`;
      p1Details.push(msg);
      events.push({ phase: 1, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_seal_recharge`,
        recipientPlayerId: p.playerId,
        kind: "COMMAND_SEAL_USED",
        message: msg,
        turnNumber,
      });
      emitCommandSealActivation(
        p,
        "RECHARGE",
        "Command Seal I: Emergency Recharge",
        transferMult < 1
          ? "Restored +25% Servant Mana (halved by Seal Breaker)."
          : "Restored +50% Servant Mana.",
        preSealPos,
        p.pos,
        p.servantPos,
        casterInCombat,
      );
    } else if (ma.slot === "COMMAND_SEAL_OVERDRIVE") {
      p.commandSeals = seals - 1;
      addOrRefreshStatus(
        p.servantStatuses,
        "COMMAND_SEAL_OVERDRIVE",
        COMMAND_SEAL_OVERDRIVE_TURNS,
      );
      const msg = `Command Seal #3 (Power Overdrive): +30% All Servant Stats for ${COMMAND_SEAL_OVERDRIVE_TURNS} turns (${p.commandSeals} seal(s) left).`;
      p1Details.push(msg);
      events.push({ phase: 1, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_seal_overdrive`,
        recipientPlayerId: p.playerId,
        kind: "COMMAND_SEAL_USED",
        message: msg,
        turnNumber,
      });
      emitCommandSealActivation(
        p,
        "OVERDRIVE",
        "Command Seal III: Power Overdrive",
        `+30% All Servant Stats for ${COMMAND_SEAL_OVERDRIVE_TURNS} turns.`,
        preSealPos,
        p.pos,
        p.servantPos,
        casterInCombat,
      );
    } else if (ma.slot === "COMMAND_SEAL_TELEPORT") {
      const targetTile = ma.targetTile;
      const blockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
      const occupiedKeys = new Set<string>();
      for (const other of players) {
        if (other.eliminated || other.playerId === p.playerId) continue;
        occupiedKeys.add(tileKey(other.pos.x, other.pos.y, other.pos.z));
        if (other.servantMaterialized) {
          occupiedKeys.add(tileKey(other.servantPos.x, other.servantPos.y, other.servantPos.z));
        }
      }
      if (
        !targetTile ||
        !isValidCommandSealTeleportTarget(map, p.pos, targetTile, blockedDoors, occupiedKeys)
      ) {
        const msg = "Command Seal #2 (Tactical Teleport) failed: destination must be walkable within 10 tiles and outside sealed bases.";
        p1Details.push(msg);
        events.push({ phase: 1, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        continue;
      }

      p.commandSeals = seals - 1;
      p.pos = { ...targetTile };
      occupiedKeys.add(tileKey(p.pos.x, p.pos.y, p.pos.z));
      p.servantPos = p.servantMaterialized
        ? findCommandSealServantTile(map, p.pos, occupiedKeys, blockedDoors)
        : { ...p.pos };
      p.pendingMovePath = [];
      p.pendingStairTarget = null;
      p.pendingTransit = null;
      p.pendingServantMovePath = [];
      p.pendingServantStairTarget = null;
      removeStatus(p.masterStatuses, "ROOTED");
      removeStatus(p.servantStatuses, "ROOTED");
      removeStatus(p.masterStatuses, "SNIPER_PERCH");
      turnStartPosByPlayer.set(p.playerId, {
        masterPos: { ...p.pos },
        servantPos: { ...p.servantPos },
        servantMaterialized: p.servantMaterialized,
      });

      const msg = `Command Seal #2 (Tactical Teleport): Master & Servant warped to (${p.pos.x},${p.pos.y},z=${p.pos.z}) (${p.commandSeals} seal(s) left).`;
      p1Details.push(msg);
      events.push({
        phase: 1,
        visibility: "INVOLVED_OR_LOS",
        kind: "MOVE_UNIT",
        actorPlayerId: p.playerId,
        actorKind: "MASTER",
        pos: p.pos,
        extraNote: "teleported via Command Seal",
      });
      if (p.servantMaterialized) {
        events.push({
          phase: 1,
          visibility: "INVOLVED_OR_LOS",
          kind: "MOVE_UNIT",
          actorPlayerId: p.playerId,
          actorKind: "SERVANT",
          pos: p.servantPos,
          extraNote: "teleported via Command Seal",
        });
      }
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_seal_teleport`,
        recipientPlayerId: p.playerId,
        kind: "COMMAND_SEAL_USED",
        message: msg,
        turnNumber,
      });
      emitCommandSealActivation(
        p,
        "TELEPORT",
        "Command Seal II: Tactical Teleport",
        "Instant reposition across the combat zone (cleared Root).",
        preSealPos,
        p.pos,
        p.servantPos,
        casterInCombat,
      );
    }
  }

  for (const p of players) {
    if (p.eliminated) {
      p.servantMaterialized = false;
      continue;
    }
    if (p.isSleeping) continue;

    // Artoria Instinct (SKILL_3)
    const sa = p.pendingServantAction;
    if (
      sa &&
      p.servantMaterialized &&
      p.servantId === "artoria" &&
      sa.slot === "SKILL_3" &&
      (p.servantCooldowns["SKILL_3"] ?? 0) === 0
    ) {
      const spec = getSkillExecutionSpec(p.servantId, "SERVANT", "SKILL_3");
      if (p.servantMana >= spec.manaCost) {
        p.servantMana -= spec.manaCost;
        p.servantCooldowns["SKILL_3"] = spec.cooldown;
        addOrRefreshStatus(p.servantStatuses, "INSTINCT", 1);
        const instMsg = `${p.displayName}'s Artoria activated Instinct (A) (+25% Dodge vs skillshots, -35% ambush dmg).`;
        p1Details.push(instMsg);
        events.push({
          phase: 1,
          visibility: "PRIVATE_ACTOR",
          kind: "RAW_PRIVATE",
          actorPlayerId: p.playerId,
          detailText: instMsg,
        });
      }
    }

    // Gilgamesh Enkidu (SKILL_2) — Phase 1 Reaction with AGI priority
    if (
      sa &&
      p.servantMaterialized &&
      p.servantId === "gilgamesh" &&
      sa.slot === "SKILL_2" &&
      (p.servantCooldowns["SKILL_2"] ?? 0) === 0
    ) {
      const spec = getSkillExecutionSpec(p.servantId, "SERVANT", "SKILL_2");
      if (p.servantMana >= spec.manaCost) {
        let matched = resolveEnemyUnit(p.playerId, sa.targetEntityId);
        if (!matched && sa.targetTile) {
          const tileTarget = players.find(
            (other) =>
              other.playerId !== p.playerId &&
              !other.eliminated &&
              ((other.servantMaterialized &&
                other.servantPos.x === sa.targetTile!.x &&
                other.servantPos.y === sa.targetTile!.y &&
                other.servantPos.z === sa.targetTile!.z) ||
                (other.pos.x === sa.targetTile!.x &&
                  other.pos.y === sa.targetTile!.y &&
                  other.pos.z === sa.targetTile!.z)),
          );
          if (tileTarget) {
            const matchServant =
              tileTarget.servantMaterialized &&
              tileTarget.servantPos.x === sa.targetTile.x &&
              tileTarget.servantPos.y === sa.targetTile.y &&
              tileTarget.servantPos.z === sa.targetTile.z;
            matched = { owner: tileTarget, kind: matchServant ? "SERVANT" : "MASTER" };
          }
        }

        if (!matched) {
          const msg = `${spec.name}: no valid enemy target at (${sa.targetTile?.x ?? "?"},${sa.targetTile?.y ?? "?"}).`;
          p1Details.push(msg);
          events.push({ phase: 1, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else {
          const actorPos = p.servantPos;
          const tPos = matched.kind === "MASTER" ? matched.owner.pos : matched.owner.servantPos;
          const effRange = getEffectiveSkillRange(spec, actorPos, false);
          const enkiduBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
          const dist = Math.hypot(tPos.x - actorPos.x, tPos.y - actorPos.y);
          if (dist > effRange + 0.5 || !canObserverSeeLayer(actorPos.z, tPos.z)) {
            const msg = `${spec.name}: target out of range (${Math.round(dist)}/${effRange}t).`;
            p1Details.push(msg);
            events.push({ phase: 1, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else if (
            isUnitProtectedByBoundedField(boundedFields, p.playerId, actorPos, tPos) ||
            !hasLineOfSight(map, actorPos, tPos, enkiduBlockedDoors, activeSmokeTiles).visible
          ) {
            const msg = `${spec.name}: no clear Line of Sight to target.`;
            p1Details.push(msg);
            events.push({ phase: 1, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            p.servantMana -= spec.manaCost;
            p.servantCooldowns["SKILL_2"] = spec.cooldown;
            const targetNormAgi = getUnitNormalizedAgi(matched.owner, matched.kind);
            const check = rollReactionAttributeCheck(targetNormAgi, reactionCheckMode, rng);

            if (!check.passed) {
              const strikeRes = resolveEnkiduStrike(p, matched.owner, matched.kind, 1, p1Details, false);
              if (strikeRes?.hit) {
                if (matched.kind === "MASTER") {
                  matched.owner.pendingMovePath = [];
                  matched.owner.pendingStairTarget = null;
                } else {
                  matched.owner.pendingServantMovePath = [];
                  matched.owner.pendingServantStairTarget = null;
                }
              }
              reactionResolutions.push({
                id: nextReactionId(),
                turnNumber,
                kind: "ENKIDU_AGI_FAIL",
                attackerPlayerId: p.playerId,
                attackerKind: "SERVANT",
                targetPlayerId: matched.owner.playerId,
                targetKind: matched.kind,
                skillLabel: spec.name,
                redactedSkillLabel: getRedactedSkillLabel("SERVANT", "SKILL_2", false),
                roll: check.roll,
                targetAgiThreshold: check.threshold,
                passed: false,
                hit: strikeRes?.hit ?? false,
                damage: strikeRes?.damage ?? 0,
                crit: strikeRes?.crit ?? false,
              });
              events.push({
                phase: 1,
                visibility: "INVOLVED_OR_LOS",
                kind: "REACTION_CHECK",
                reactionKind: "ENKIDU_AGI_FAIL",
                actorPlayerId: p.playerId,
                actorKind: "SERVANT",
                targetPlayerId: matched.owner.playerId,
                targetKind: matched.kind,
                pos: actorPos,
                targetPos: tPos,
                skillLabel: spec.name,
                redactedSkillLabel: getRedactedSkillLabel("SERVANT", "SKILL_2", false),
                roll: check.roll,
                threshold: check.threshold,
                passed: false,
                damage: strikeRes?.damage ?? 0,
                crit: strikeRes?.crit ?? false,
              });
            } else {
              deferredEnkiduStrikes.push({
                attacker: p,
                targetOwner: matched.owner,
                targetKind: matched.kind,
                roll: check.roll,
                threshold: check.threshold,
              });
              const msg = `${spec.name}: target passed AGI Reaction check (1d100: ${check.roll} < ${check.threshold}) — chains will strike after target's Phase 3 movement.`;
              p1Details.push(msg);
              events.push({
                phase: 1,
                visibility: "PRIVATE_ACTOR",
                kind: "RAW_PRIVATE",
                actorPlayerId: p.playerId,
                detailText: msg,
              });
            }
          }
        }
      }
    }

    // Kiritsugu C4 Plant or Remote Detonate (SKILL_3)
    const ma = p.pendingMasterAction;
    if (
      ma &&
      p.masterId === "kiritsugu" &&
      ma.slot === "SKILL_3" &&
      (p.masterCooldowns["SKILL_3"] ?? 0) === 0
    ) {
      const ownTrapIdx = traps.findIndex((t) => t.ownerPlayerId === p.playerId && t.kind === "C4");
      const wantsDetonate =
        ma.skillMode === "DETONATE_C4" || (ownTrapIdx >= 0 && ma.skillMode !== "PLANT_C4" && !ma.targetTile);
      if (ownTrapIdx >= 0 && wantsDetonate) {
        // Remote detonate existing C4
        const trap = traps[ownTrapIdx];
        traps.splice(ownTrapIdx, 1);
        p.masterCooldowns["SKILL_3"] = 3;
        const detMsg = `${p.displayName} remotely detonated C4 at (${trap.pos.x},${trap.pos.y},z=${trap.pos.z})!`;
        p1Details.push(detMsg);
        events.push({
          phase: 1,
          visibility: "PRIVATE_ACTOR",
          kind: "RAW_PRIVATE",
          actorPlayerId: p.playerId,
          detailText: detMsg,
        });
        applyTrapOrSkillAreaDamage(
          p,
          "MASTER",
          trap.pos,
          1,
          65,
          "PHYSICAL",
          0.75,
          "C4 Detonation",
          3.0,
        );
      } else {
        const spec = getSkillExecutionSpec(p.masterId, "MASTER", "SKILL_3");
        const targetTile = ma.targetTile ?? p.pos;
        const dist = Math.hypot(targetTile.x - p.pos.x, targetTile.y - p.pos.y);
        const c4BlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
        if (
          p.ammo.c4Charges > 0 &&
          p.stamina >= spec.staminaCost &&
          targetTile.z === p.pos.z &&
          dist <= spec.range + 0.5 &&
          isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z) &&
          hasLineOfSight(map, p.pos, targetTile, c4BlockedDoors, activeSmokeTiles).visible
        ) {
          p.ammo.c4Charges -= 1;
          p.stamina -= spec.staminaCost;
          p.masterCooldowns["SKILL_3"] = spec.cooldown;
          traps.push({
            id: `trap_${turnNumber}_${p.playerId}`,
            ownerPlayerId: p.playerId,
            kind: "C4",
            pos: { ...targetTile },
            revealedTo: [p.playerId],
          });
          const plantMsg = `${p.displayName} planted hidden C4 at (${targetTile.x},${targetTile.y},z=${targetTile.z}).`;
          p1Details.push(plantMsg);
          events.push({
            phase: 1,
            visibility: "PRIVATE_ACTOR",
            kind: "RAW_PRIVATE",
            actorPlayerId: p.playerId,
            detailText: plantMsg,
          });
        }
      }
    }

    // Phase-1 Smoke Grenade, Flashbang Grenade, EMP Jammer & Optical Cloak
    if (ma && ma.slot === "USE_ITEM" && ma.itemId && p.inventory) {
      const p1Doors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
      if (ma.itemId === "SMOKE_GRENADE") {
        const targetTile = ma.targetTile ?? p.pos;
        const smokeSpec = getSkillExecutionSpec(
          p.masterId,
          "MASTER",
          "USE_ITEM",
          undefined,
          "SMOKE_GRENADE",
        );
        const dist = Math.hypot(targetTile.x - p.pos.x, targetTile.y - p.pos.y);
        const rmSmoke =
          !isInsideChurchBuilding(map, p.pos) &&
          targetTile.z === p.pos.z &&
          dist <= smokeSpec.range + 0.5 &&
          isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z) &&
          hasLineOfSight(map, p.pos, targetTile, p1Doors, activeSmokeTiles).visible
            ? removeConsumableFromInventory(p.inventory, "SMOKE_GRENADE", 1)
            : { ok: false, inventory: p.inventory };
        if (rmSmoke.ok) {
          p.inventory = rmSmoke.inventory;
          smokeClouds.push({
            id: `smoke_${turnNumber}_${p.playerId}_${smokeClouds.length + 1}`,
            ownerPlayerId: p.playerId,
            center: { ...targetTile },
            radius: 1,
            turnsRemaining: SMOKE_GRENADE_TURNS,
          });
          activeSmokeTiles = computeSmokeBlockedTileKeys(smokeClouds);
          const msg = `${p.displayName} threw a Smoke Grenade at (${targetTile.x},${targetTile.y},z=${targetTile.z}) — 3×3 LOS obscured for ${SMOKE_GRENADE_TURNS} turns!`;
          p1Details.push(msg);
          events.push({
            phase: 1,
            visibility: "INVOLVED_OR_LOS",
            kind: "RAW_PUBLIC",
            actorPlayerId: p.playerId,
            pos: targetTile,
            detailText: msg,
          });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_smoke`,
            recipientPlayerId: p.playerId,
            kind: "ITEM_USED",
            message: msg,
            turnNumber,
          });
        }
      } else if (ma.itemId === "OPTICAL_CLOAK") {
        const rmCloak = removeConsumableFromInventory(p.inventory, "OPTICAL_CLOAK", 1);
        if (rmCloak.ok) {
          p.inventory = rmCloak.inventory;
          addOrRefreshStatus(p.masterStatuses, "OPTICAL_CLOAK", 2);
          const msg = `${p.displayName} activated Optical Camouflage Cloak (2t: no Master footprints, +20% Master Dodge, stealth vs Investigate).`;
          p1Details.push(msg);
          events.push({
            phase: 1,
            visibility: "PRIVATE_ACTOR",
            kind: "RAW_PRIVATE",
            actorPlayerId: p.playerId,
            detailText: msg,
          });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_cloak`,
            recipientPlayerId: p.playerId,
            kind: "ITEM_USED",
            message: msg,
            turnNumber,
          });
        }
      } else if (ma.itemId === "FLASHBANG_GRENADE" || ma.itemId === "EMP_JAMMER") {
        const itemDef = getConsumableDefinition(ma.itemId);
        const targetTile = ma.targetTile ?? p.pos;
        const dist = Math.hypot(targetTile.x - p.pos.x, targetTile.y - p.pos.y);
        const rmTac =
          !isInsideChurchBuilding(map, p.pos) &&
          targetTile.z === p.pos.z &&
          dist <= itemDef.range + 0.5 &&
          isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z) &&
          hasLineOfSight(map, p.pos, targetTile, p1Doors, activeSmokeTiles).visible
            ? removeConsumableFromInventory(p.inventory, ma.itemId, 1)
            : { ok: false, inventory: p.inventory };
        if (rmTac.ok) {
          p.inventory = rmTac.inventory;
          const activeBf = boundedFields.filter((f) => f.status === "ACTIVE");
          let affectedCount = 0;
          let destroyedTraps = 0;
          if (ma.itemId === "EMP_JAMMER") {
            const beforeCount = traps.length;
            traps = traps.filter(
              (tr) =>
                !(
                  tr.ownerPlayerId !== p.playerId &&
                  tr.pos.z === targetTile.z &&
                  Math.abs(tr.pos.x - targetTile.x) <= 1 &&
                  Math.abs(tr.pos.y - targetTile.y) <= 1 &&
                  hasUnobstructedRay(map, targetTile, tr.pos, p1Doors, activeSmokeTiles)
                ),
            );
            destroyedTraps = beforeCount - traps.length;
          }
          for (const other of players) {
            if (other.playerId === p.playerId || other.eliminated) continue;
            const units: Array<{ kind: CombatActorKind; pos: GridCoord }> = [
              { kind: "MASTER", pos: other.pos },
            ];
            if (other.servantMaterialized) {
              units.push({ kind: "SERVANT", pos: other.servantPos });
            }
            for (const u of units) {
              if (
                u.pos.z === targetTile.z &&
                Math.abs(u.pos.x - targetTile.x) <= 1 &&
                Math.abs(u.pos.y - targetTile.y) <= 1 &&
                !isInsideChurchBuilding(map, u.pos) &&
                !isUnitProtectedByBoundedField(activeBf, p.playerId, targetTile, u.pos) &&
                hasUnobstructedRay(map, targetTile, u.pos, p1Doors, activeSmokeTiles)
              ) {
                affectedCount += 1;
                p.combatCooldownTurns = 2;
                other.combatCooldownTurns = 2;
                markPvpCombat(p.playerId, other.playerId);
                recordDaytimeAggressor(p.playerId, "MASTER", u.kind, p.pos);
                offensiveActorsThisTurn.add(p.playerId);
                if (ma.itemId === "FLASHBANG_GRENADE") {
                  addOrRefreshStatus(
                    u.kind === "MASTER" ? other.masterStatuses : other.servantStatuses,
                    "BLINDED",
                    2,
                  );
                } else {
                  addOrRefreshStatus(
                    u.kind === "MASTER" ? other.masterStatuses : other.servantStatuses,
                    "SILENCED",
                    2,
                  );
                  if (u.kind === "MASTER") other.mana = Math.max(0, other.mana - 60);
                  else other.servantMana = Math.max(0, other.servantMana - 60);
                }
              }
            }
          }
          const msg =
            ma.itemId === "FLASHBANG_GRENADE"
              ? `${p.displayName} detonated a Flashbang at (${targetTile.x},${targetTile.y},z=${targetTile.z}) — ${affectedCount} unit(s) Blinded (-30% Hit, 2t)!`
              : `${p.displayName} triggered an Arcane EMP Jammer at (${targetTile.x},${targetTile.y},z=${targetTile.z}) — ${affectedCount} unit(s) Silenced (2t) & -60 Mana${destroyedTraps > 0 ? `, ${destroyedTraps} enemy trap(s) fried` : ""}!`;
          p1Details.push(msg);
          events.push({
            phase: 1,
            visibility: "INVOLVED_OR_LOS",
            kind: "RAW_PUBLIC",
            actorPlayerId: p.playerId,
            pos: targetTile,
            detailText: msg,
          });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_p1_${ma.itemId}`,
            recipientPlayerId: p.playerId,
            kind: "ITEM_USED",
            message: msg,
            turnNumber,
          });
        }
      }
    }
  }

  // =========================================================================
  // PHASE 2 — Buffs, Utility, Stamina, Tether & Invisible Air Upkeep
  // =========================================================================
  const effectiveSprintByPlayer = new Map<string, boolean>();
  let sprintersCount = 0;

  for (const p of players) {
    if (p.eliminated) {
      p.servantMaterialized = false;
      continue;
    }
    const ownFieldForSleep = boundedFields.find((f) => f.ownerPlayerId === p.playerId);
    let restedThisTurn = false;
    if (p.isSleeping) {
      const sleepValid = canMasterSleepAt(
        map,
        p.pos,
        timeInfo.phase,
        p.movementMode === "COMBAT" || p.combatCooldownTurns > 0,
        ownFieldForSleep,
      );
      if (!sleepValid.ok) {
        p.isSleeping = false;
        const wakeMsg = `Woke up automatically: ${sleepValid.reason}`;
        p2Details.push(wakeMsg);
        personalAlerts.push({
          id: `alert_${turnNumber}_${p.playerId}_sleep_autowake`,
          recipientPlayerId: p.playerId,
          kind: "SLEEP_WOKE_UP",
          message: wakeMsg,
          turnNumber,
        });
      } else {
        restedThisTurn = true;
        p.pendingMovePath = [];
        p.pendingSprint = false;
        p.pendingStairTarget = null;
        p.pendingTransit = null;
        p.pendingServantMovePath = [];
        p.pendingServantStairTarget = null;
        p.pendingMasterAction = null;
        p.pendingServantAction = null;

        const hpGain = Math.max(SLEEP_MASTER_HP_MIN, Math.round(p.hpMax * SLEEP_MASTER_HP_PCT));
        const manaGain = Math.max(
          SLEEP_MASTER_MANA_MIN,
          Math.round(p.manaMax * SLEEP_MASTER_MANA_PCT),
        );
        const prevMana = p.mana;
        const prevSta = p.stamina;
        const masterRestHealed = applyUnitHpHeal(p, "MASTER", hpGain, "Sleep Rest", p2Details);
        p.mana = Math.min(p.manaMax, p.mana + manaGain);
        p.stamina = Math.min(p.staminaMax, p.stamina + SLEEP_MASTER_STAMINA_FLAT);

        let srvHealed = 0;
        let spentManaForServant = 0;
        if (p.sleepHealServant && p.servantHp < p.servantHpMax && p.mana > 0) {
          spentManaForServant = Math.min(p.mana, SLEEP_SERVANT_HEAL_MANA_COST);
          const ratio = spentManaForServant / SLEEP_SERVANT_HEAL_MANA_COST;
          const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
          const desiredHeal = Math.max(
            1,
            Math.round(p.servantHpMax * SLEEP_SERVANT_HEAL_PCT * ratio * transferMult),
          );
          srvHealed = applyUnitHpHeal(p, "SERVANT", desiredHeal, "Sleep Rest", p2Details);
          if (srvHealed > 0) {
            p.mana -= spentManaForServant;
          } else {
            spentManaForServant = 0;
          }
        }
        const restMsg = `Sleep recovery at ${sleepValid.locationLabel}: +${masterRestHealed} HP, +${p.mana - prevMana - spentManaForServant} Mana, +${p.stamina - prevSta} Sta${srvHealed > 0 ? `, +${srvHealed} Servant HP (-${spentManaForServant} Mana)` : ""}.`;
        p2Details.push(restMsg);
        events.push({
          phase: 2,
          visibility: "PRIVATE_ACTOR",
          kind: "RAW_PRIVATE",
          actorPlayerId: p.playerId,
          detailText: restMsg,
        });
      }
    }
    const silenced = hasStatus(p.masterStatuses, "SILENCED");

    // 1) Process Master Phase-2 Utility / Buff Skills
    const ma = p.pendingMasterAction;
    if (ma && ma.slot !== "BASIC") {
      const spec = getSkillExecutionSpec(
        p.masterId,
        "MASTER",
        ma.slot,
        p.inventory?.equippedWeapon,
        ma.itemId,
      );
      const p2Payment = computeCrestWormsManaPayment(
        p.masterId,
        p.mana,
        p.hp,
        ma.slot === "MANA_TRANSFER"
          ? p.masterId === "kariya"
            ? 1
            : STANDARD_MANA_TRANSFER_MIN
          : spec.manaCost,
        spec.hpCost,
        ma.slot === "MANA_TRANSFER" ? CREST_WORMS_MANA_TRANSFER_HP_MULT : 1,
      );
      if (
        spec.phase === 2 &&
        (p.masterCooldowns[ma.slot] ?? 0) === 0 &&
        (!silenced || spec.manaCost === 0 || Boolean(spec.bypassesSilence)) &&
        p2Payment.canAfford &&
        p.stamina >= spec.staminaCost &&
        p.hp > spec.hpCost
      ) {
        if (p.masterId === "kirei" && ma.slot === "SKILL_3") {
          const mDef = getMasterDef(p.masterId);
          p.mana -= spec.manaCost;
          p.masterCooldowns["SKILL_3"] = spec.cooldown;
          const healAmt = Math.round(25 + mDef.stats.end * 0.3);
          const healed = applyUnitHpHeal(p, "MASTER", healAmt, "Church Blessing", p2Details);
          p.masterStatuses = p.masterStatuses.filter(
            (s) =>
              s.kind !== "ROOTED" &&
              s.kind !== "SILENCED" &&
              s.kind !== "BLINDED" &&
              s.kind !== "POISONED" &&
              s.kind !== "BLEEDING" &&
              s.kind !== "SEAL_BROKEN" &&
              s.kind !== "GANDR_CURSE" &&
              s.kind !== "SILENT_PARASITE" &&
              s.kind !== "REVEALED",
          );
          addOrRefreshStatus(p.masterStatuses, "KIREI_CHURCH_DISCOUNT", 4);
          const msg = `${p.displayName} invoked Church Blessing (+${healed} HP, cleansed debuffs, -30% Church service costs for 3 turns).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (ma.slot === "MANA_TRANSFER") {
          const sDef = getServantDef(p.servantId);
          const tetherDist = p.servantMaterialized
            ? Math.hypot(p.servantPos.x - p.pos.x, p.servantPos.y - p.pos.y)
            : 0;
          if (p.servantMaterialized && tetherDist > sDef.tetherRange + 0.5) {
            const msg = `Mana Transfer failed: Servant is outside Tether Range (${Math.round(tetherDist)}/${sDef.tetherRange}t).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else if (p.servantMana >= p.servantManaMax) {
            const msg = `Mana Transfer skipped: ${sDef.trueName}'s Mana is already full.`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
            const missing = p.servantManaMax - p.servantMana;
            const neededMaster = Math.ceil(missing / transferMult);
            const reqCap =
              typeof ma.manaTransferAmount === "number"
                ? Math.max(
                    STANDARD_MANA_TRANSFER_MIN,
                    Math.min(STANDARD_MANA_TRANSFER_MAX, Math.round(ma.manaTransferAmount)),
                  )
                : STANDARD_MANA_TRANSFER_MAX;
            const crestMaxMana =
              p.masterId === "kariya"
                ? getKariyaCrestWormsMaxMana(
                    p.mana,
                    p.hp,
                    CREST_WORMS_MANA_TRANSFER_HP_MULT,
                  )
                : p.mana;
            const spent = Math.min(crestMaxMana, reqCap, neededMaster);
            const xferPayment = computeCrestWormsManaPayment(
              p.masterId,
              p.mana,
              p.hp,
              spent,
              0,
              CREST_WORMS_MANA_TRANSFER_HP_MULT,
            );
            if (!xferPayment.canAfford || spent <= 0) {
              const msg = `Mana Transfer failed: insufficient Mana${p.masterId === "kariya" ? "/HP" : ""}.`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            } else {
              const gained = Math.min(missing, Math.max(1, Math.round(spent * transferMult)));
              p.mana = Math.max(0, p.mana - xferPayment.manaSpent);
              p.hp = Math.max(1, p.hp - xferPayment.hpSpent);
              p.servantMana = Math.min(p.servantManaMax, p.servantMana + gained);
              const crestTag = xferPayment.usedCrestWorms
                ? ` [Crest Worms: -${xferPayment.hpSpent} HP]`
                : "";
              const msg = `${p.displayName} transferred ${spent} Mana to ${sDef.trueName} (+${gained} Servant Mana${transferMult < 1 ? " [Seal Broken -50%]" : ""})${crestTag}.`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_mana_xfer`,
                recipientPlayerId: p.playerId,
                kind: xferPayment.usedCrestWorms ? "CREST_WORMS_PAID" : "MANA_UPKEEP",
                message: msg,
                turnNumber,
              });
            }
          }
        } else if (p.masterId === "tokiomi" && ma.slot === "SKILL_3") {
          const mDef = getMasterDef(p.masterId);
          const sDef = getServantDef(p.servantId);
          const shieldAmt = Math.round(45 + mDef.stats.mc * 0.7);
          const wantsServant = ma.skillMode === "TARGET_OWN_SERVANT";
          const srvDist = Math.hypot(p.servantPos.x - p.pos.x, p.servantPos.y - p.pos.y);
          if (wantsServant && (!p.servantMaterialized || srvDist > spec.range + 0.5)) {
            const msg = `Elegant Barrier failed: ${sDef.trueName} must be materialized within ${spec.range} tiles.`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            p.mana -= spec.manaCost;
            p.masterCooldowns["SKILL_3"] = spec.cooldown;
            if (wantsServant) {
              p.servantShield += shieldAmt;
              p.servantBarrierShield = (p.servantBarrierShield ?? 0) + shieldAmt;
              addOrRefreshStatus(p.servantStatuses, "ELEGANT_BARRIER", 3);
              const msg = `${p.displayName} cast Elegant Barrier on ${sDef.trueName} (+${shieldAmt} Servant Shield for 2t).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "INVOLVED_OR_LOS", kind: "RAW_PUBLIC", actorPlayerId: p.playerId, pos: p.servantPos, detailText: msg });
            } else {
              p.shield += shieldAmt;
              p.masterBarrierShield = (p.masterBarrierShield ?? 0) + shieldAmt;
              addOrRefreshStatus(p.masterStatuses, "ELEGANT_BARRIER", 3);
              const msg = `${p.displayName} cast Elegant Barrier on self (+${shieldAmt} Master Shield for 2t).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "INVOLVED_OR_LOS", kind: "RAW_PUBLIC", actorPlayerId: p.playerId, pos: p.pos, detailText: msg });
            }
          }
        } else if (p.masterId === "tokiomi" && ma.slot === "SKILL_4") {
          const mDef = getMasterDef(p.masterId);
          const sDef = getServantDef(p.servantId);
          const srvDist = p.servantMaterialized
            ? Math.hypot(p.servantPos.x - p.pos.x, p.servantPos.y - p.pos.y)
            : 0;
          if (p.servantMaterialized && srvDist > spec.range + 0.5) {
            const msg = `Aristocrat's Flow failed: ${sDef.trueName} is beyond Range ${spec.range} (${Math.round(srvDist)}t).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            p.mana -= spec.manaCost;
            p.masterCooldowns["SKILL_4"] = spec.cooldown;
            const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
            const rawTransfer = Math.round(80 + mDef.stats.mc * 0.6);
            const effectiveTransfer = Math.round(rawTransfer * transferMult);
            const prevSrvMana = p.servantMana;
            p.servantMana = Math.min(p.servantManaMax, p.servantMana + effectiveTransfer);
            addOrRefreshStatus(p.servantStatuses, "ARISTOCRAT_FLOW_RANGE", 1);
            const msg = `${p.displayName} cast Aristocrat's Flow (+${p.servantMana - prevSrvMana} Servant Mana${transferMult < 1 ? " [Seal Broken -50%]" : ""}, +1 Range on next Servant skill this turn).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          }
        } else if (p.masterId === "kayneth" && ma.slot === "SKILL_2" && ma.targetTile) {
          const kBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
          const dist = Math.hypot(ma.targetTile.x - p.pos.x, ma.targetTile.y - p.pos.y);
          if (
            ma.targetTile.z !== p.pos.z ||
            dist > spec.range + 0.5 ||
            !isTileWalkable(map, ma.targetTile.x, ma.targetTile.y, ma.targetTile.z) ||
            !hasLineOfSight(map, p.pos, ma.targetTile, kBlockedDoors, activeSmokeTiles).visible
          ) {
            const msg = `Mercury Sensor failed: target tile must be walkable, in LOS, within ${spec.range} tiles.`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            p.mana -= spec.manaCost;
            p.masterCooldowns["SKILL_2"] = spec.cooldown;
            const ownSensors = mercurySensors.filter((s) => s.ownerPlayerId === p.playerId);
            if (ownSensors.length >= MAX_MERCURY_SENSORS) {
              ownSensors.sort((a, b) => a.createdTurn - b.createdTurn);
              const oldestId = ownSensors[0].id;
              const dropIdx = mercurySensors.findIndex((s) => s.id === oldestId);
              if (dropIdx >= 0) mercurySensors.splice(dropIdx, 1);
            }
            mercurySensors.push({
              id: `msensor_${turnNumber}_${p.playerId}_${Date.now()}_${mercurySensors.length}`,
              ownerPlayerId: p.playerId,
              pos: { ...ma.targetTile },
              radius: MERCURY_SENSOR_RADIUS,
              createdTurn: turnNumber,
            });
            const msg = `${p.displayName} deployed hidden Mercury Sensor at (${ma.targetTile.x},${ma.targetTile.y},z=${ma.targetTile.z}) [Radius ${MERCURY_SENSOR_RADIUS}, max ${MAX_MERCURY_SENSORS}].`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          }
        } else if (p.masterId === "kayneth" && ma.slot === "SKILL_4") {
          const ownField = boundedFields.find(
            (bf) => bf.ownerPlayerId === p.playerId && bf.status === "ACTIVE",
          );
          const fieldBld = ownField
            ? map.buildings.find((b) => b.id === ownField.buildingId)
            : undefined;
          if (
            !ownField ||
            !fieldBld ||
            !isPosOnBuildingFootprint(fieldBld, p.pos) ||
            p.pos.z >= 2
          ) {
            const msg = "Master's Domain failed: must stand inside your own active Bounded Field.";
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            p.mana -= spec.manaCost;
            p.masterCooldowns["SKILL_4"] = spec.cooldown;
            addOrRefreshStatus(p.masterStatuses, "MASTERS_DOMAIN", 4);
            let recallNote = "";
            if (p.servantMaterialized) {
              const srvSector = getSectorAt(map, p.servantPos.x, p.servantPos.y);
              if (srvSector && areSectorsSameOrAdjacent(map, ownField.sectorId, srvSector.id)) {
                const occupiedTiles = new Set<string>();
                for (const o of players) {
                  if (o.eliminated) continue;
                  occupiedTiles.add(tileKey(o.pos.x, o.pos.y, o.pos.z));
                  if (o.servantMaterialized && o.playerId !== p.playerId) {
                    occupiedTiles.add(tileKey(o.servantPos.x, o.servantPos.y, o.servantPos.z));
                  }
                }
                let recallTile: GridCoord | null = null;
                for (const layer of [p.pos.z, 0 as HeightLayer] as const) {
                  for (let ty = fieldBld.y + 1; ty < fieldBld.y + fieldBld.height - 1 && !recallTile; ty++) {
                    for (let tx = fieldBld.x + 1; tx < fieldBld.x + fieldBld.width - 1 && !recallTile; tx++) {
                      const cand: GridCoord = { x: tx, y: ty, z: layer };
                      if (
                        isPosInsideBuildingInterior(map, fieldBld, cand) &&
                        isTileWalkable(map, tx, ty, layer) &&
                        !occupiedTiles.has(tileKey(tx, ty, layer))
                      ) {
                        recallTile = cand;
                      }
                    }
                  }
                }
                if (recallTile) {
                  p.servantPos = recallTile;
                  p.pendingServantMovePath = [];
                  p.pendingServantStairTarget = null;
                  recallNote = ` Recalled ${getServantDef(p.servantId).trueName} inside Bounded Field (${recallTile.x},${recallTile.y}).`;
                }
              } else {
                recallNote = " Servant was beyond adjacent sector (recall skipped).";
              }
            }
            const msg = `${p.displayName} activated Master's Domain (+3 Base Vision for 3t).${recallNote}`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          }
        } else if (p.masterId === "kariya" && ma.slot === "SKILL_1" && ma.targetTile) {
          const sBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
          const dist = Math.hypot(ma.targetTile.x - p.pos.x, ma.targetTile.y - p.pos.y);
          const ownerSector = getSectorAt(map, p.pos.x, p.pos.y)?.id;
          const tileSector = getSectorAt(map, ma.targetTile.x, ma.targetTile.y)?.id;
          const sectorAllowed =
            !ownerSector ||
            !tileSector ||
            areSectorsSameOrAdjacent(map, ownerSector, tileSector);
          if (
            ma.targetTile.z !== p.pos.z ||
            dist > spec.range + 0.5 ||
            !sectorAllowed ||
            !isTileWalkable(map, ma.targetTile.x, ma.targetTile.y, ma.targetTile.z) ||
            !hasLineOfSight(map, p.pos, ma.targetTile, sBlockedDoors, activeSmokeTiles).visible
          ) {
            const msg = `Spy Swarm failed: target tile must be walkable, in LOS, within ${spec.range} tiles (Current + Adjacent Sector).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            p.mana = Math.max(0, p.mana - p2Payment.manaSpent);
            p.hp = Math.max(1, p.hp - p2Payment.hpSpent);
            p.masterCooldowns["SKILL_1"] = spec.cooldown;
            spySwarms = spySwarms.filter((s) => s.ownerPlayerId !== p.playerId);
            spySwarms.push({
              id: `swarm_${turnNumber}_${p.playerId}`,
              ownerPlayerId: p.playerId,
              pos: { ...ma.targetTile },
              turnsRemaining: SPY_SWARM_DURATION_TURNS + 1,
              visionRadius: SPY_SWARM_VISION_RADIUS,
              movBudget: SPY_SWARM_MOV,
              pendingPath: [],
              tailTargetPlayerId: null,
              tailTargetNpcId: null,
            });
            const crestNote = p2Payment.usedCrestWorms
              ? ` [Crest Worms: -${p2Payment.hpSpent} HP]`
              : "";
            const msg = `${p.displayName} summoned an invisible Spy Swarm at (${ma.targetTile.x},${ma.targetTile.y},z=${ma.targetTile.z}) [Radius ${SPY_SWARM_VISION_RADIUS}, Mov ${SPY_SWARM_MOV}, ${SPY_SWARM_DURATION_TURNS}t]${crestNote}.`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_spy_swarm`,
              recipientPlayerId: p.playerId,
              kind: p2Payment.usedCrestWorms ? "CREST_WORMS_PAID" : "SPY_SWARM_UPDATE",
              message: msg,
              turnNumber,
            });
          }
        } else if (p.masterId === "kariya" && ma.slot === "SKILL_2") {
          const mDef = getMasterDef(p.masterId);
          const sDef = getServantDef(p.servantId);
          const srvDist = p.servantMaterialized
            ? Math.hypot(p.servantPos.x - p.pos.x, p.servantPos.y - p.pos.y)
            : 0;
          if (!p.servantMaterialized && p.servantHp <= 0) {
            const msg = `Blood Sacrifice failed: ${sDef.trueName} is eliminated.`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else if (p.servantMaterialized && srvDist > spec.range + 0.5) {
            const msg = `Blood Sacrifice failed: ${sDef.trueName} is beyond Range ${spec.range} (${Math.round(srvDist)}t).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            p.hp = Math.max(1, p.hp - spec.hpCost);
            p.masterCooldowns["SKILL_2"] = spec.cooldown;
            const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
            const rawManaGain = Math.round(140 + mDef.stats.mc * 0.6);
            const effectiveGain = Math.round(rawManaGain * transferMult);
            const prevSrvMana = p.servantMana;
            p.servantMana = Math.min(p.servantManaMax, p.servantMana + effectiveGain);
            addOrRefreshStatus(p.servantStatuses, "BLOOD_SACRIFICE", 3);
            const msg = `${p.displayName} invoked Blood Sacrifice (-${spec.hpCost} HP -> ${sDef.trueName} +${p.servantMana - prevSrvMana} Mana${transferMult < 1 ? " [Seal Broken -50%]" : ""}, +15% STR & +15% AGI for 2t).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_blood_sacrifice`,
              recipientPlayerId: p.playerId,
              kind: "CREST_WORMS_PAID",
              message: msg,
              turnNumber,
            });
          }
        } else if (p.masterId === "ryuunosuke" && ma.slot === "SKILL_1") {
          const rBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
          const targetNpc =
            (ma.targetEntityId
              ? npcs.find(
                  (n) =>
                    isNpcActiveInPhase(n, timeInfo.phase) &&
                    (n.publicEntityId === ma.targetEntityId || n.npcId === ma.targetEntityId) &&
                    n.pos.z === p.pos.z &&
                    Math.hypot(n.pos.x - p.pos.x, n.pos.y - p.pos.y) <= spec.range + 0.5,
                )
              : undefined) ??
            (ma.targetTile
              ? npcs.find(
                  (n) =>
                    isNpcActiveInPhase(n, timeInfo.phase) &&
                    n.pos.x === ma.targetTile!.x &&
                    n.pos.y === ma.targetTile!.y &&
                    n.pos.z === ma.targetTile!.z &&
                    n.pos.z === p.pos.z &&
                    Math.hypot(n.pos.x - p.pos.x, n.pos.y - p.pos.y) <= spec.range + 0.5,
                )
              : undefined) ??
            npcs
              .filter(
                (n) =>
                  isNpcActiveInPhase(n, timeInfo.phase) &&
                  n.pos.z === p.pos.z &&
                  Math.hypot(n.pos.x - p.pos.x, n.pos.y - p.pos.y) <= spec.range + 0.5,
              )
              .sort(
                (a, b) =>
                  Math.hypot(a.pos.x - p.pos.x, a.pos.y - p.pos.y) -
                  Math.hypot(b.pos.x - p.pos.x, b.pos.y - p.pos.y),
              )[0];

          if (timeInfo.phase !== "NIGHT") {
            const msg = "Night Hunt failed: can only be used at Nighttime.";
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else if (!targetNpc || isInsideChurchBuilding(map, targetNpc.pos)) {
            const msg = "Night Hunt failed: requires an active Night civilian NPC on an adjacent tile (outside the Church).";
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          } else {
            const witnessedByRival = players.some((rival) => {
              if (rival.playerId === p.playerId || rival.eliminated) return false;
              const rivalDoors = getBlockedDoorKeysForPlayer(map, boundedFields, rival.playerId);
              const masterSees =
                !rival.isSleeping &&
                (hasLineOfSight(map, rival.pos, p.pos, rivalDoors, activeSmokeTiles).visible ||
                  hasLineOfSight(map, rival.pos, targetNpc.pos, rivalDoors, activeSmokeTiles).visible);
              const servantSees =
                rival.servantMaterialized &&
                (hasLineOfSight(map, rival.servantPos, p.pos, rivalDoors, activeSmokeTiles).visible ||
                  hasLineOfSight(map, rival.servantPos, targetNpc.pos, rivalDoors, activeSmokeTiles).visible);
              return masterSees || servantSees;
            });
            if (witnessedByRival) {
              const msg = "Night Hunt failed: a rival Master or Servant has Line of Sight on you or your prey.";
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            } else {
              void rBlockedDoors;
              p.stamina -= spec.staminaCost;
              p.masterCooldowns["SKILL_1"] = spec.cooldown;
              targetNpc.alive = false;
              const sec = getSectorAt(map, targetNpc.pos.x, targetNpc.pos.y);
              const sectorId = sec?.id ?? targetNpc.homeSectorId ?? 1;
              const sectorName = sec?.name ?? `Sector 0${sectorId}`;
              killedNpcs.push({
                npcId: targetNpc.npcId,
                fullName: targetNpc.fullName || targetNpc.npcId,
                pos: { ...targetNpc.pos },
                sectorId,
                sectorName,
                clockText: timeInfo.clockText,
              });
              const sDef = getServantDef(p.servantId);
              const prevSrvMana = p.servantMana;
              let gainedSrvHp = 0;
              if (p.servantHp > 0) {
                gainedSrvHp = applyUnitHpHeal(p, "SERVANT", 120, "Night Hunt", p2Details);
                p.servantMana = Math.min(p.servantManaMax, p.servantMana + 100);
              }
              const msg = `${p.displayName} carried out Night Hunt on a civilian (${targetNpc.fullName || "Night walker"}) — ${sDef.trueName} restored +${gainedSrvHp} HP & +${p.servantMana - prevSrvMana} Mana!`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_night_hunt`,
                recipientPlayerId: p.playerId,
                kind: "NIGHT_HUNT_SUCCESS",
                message: msg,
                turnNumber,
              });
            }
          }
        } else if (p.masterId === "ryuunosuke" && ma.slot === "SKILL_3") {
          p.stamina -= spec.staminaCost;
          p.masterCooldowns["SKILL_3"] = spec.cooldown;
          const activeInRange = npcs
            .filter(
              (n) =>
                isNpcActiveInPhase(n, timeInfo.phase) &&
                n.pos.z === p.pos.z &&
                !isInsideChurchBuilding(map, n.pos) &&
                Math.hypot(n.pos.x - p.pos.x, n.pos.y - p.pos.y) <= TRAIL_OF_TERROR_LURE_RANGE + 0.5,
            )
            .sort((a, b) => {
              const da = Math.hypot(a.pos.x - p.pos.x, a.pos.y - p.pos.y);
              const db = Math.hypot(b.pos.x - p.pos.x, b.pos.y - p.pos.y);
              return Math.abs(da - db) > 1e-6 ? da - db : a.npcId.localeCompare(b.npcId);
            });
          const nearestNpc = activeInRange[0] ?? null;
          let luredSummary = "no active NPCs within 10 tiles";
          if (nearestNpc) {
            const occupied = new Set<string>();
            for (const o of players) {
              if (o.eliminated) continue;
              occupied.add(tileKey(o.pos.x, o.pos.y, o.pos.z));
              if (o.servantMaterialized) {
                occupied.add(tileKey(o.servantPos.x, o.servantPos.y, o.servantPos.z));
              }
            }
            for (const otherNpc of npcs) {
              if (!isNpcActiveInPhase(otherNpc, timeInfo.phase) || otherNpc.npcId === nearestNpc.npcId) {
                continue;
              }
              occupied.add(tileKey(otherNpc.pos.x, otherNpc.pos.y, otherNpc.pos.z));
            }
            const beforePos = { ...nearestNpc.pos };
            const movedPos = stepNpcTowardGoal(
              map,
              nearestNpc.pos,
              p.pos,
              TRAIL_OF_TERROR_LURE_RANGE * 2,
              occupied,
            );
            nearestNpc.pos = movedPos;
            nearestNpc.luredHoldUntilTurn = turnNumber + 1;
            nearestNpc.lastMoveDistance =
              Math.abs(movedPos.x - beforePos.x) + Math.abs(movedPos.y - beforePos.y);
            luredSummary = `lured nearest civilian (${nearestNpc.fullName || "citizen"}) to (${movedPos.x},${movedPos.y},z=${movedPos.z}) and held stationary until end of Turn ${turnNumber + 1}`;
          }
          const castSector = getSectorAt(map, p.pos.x, p.pos.y);
          const zoneSectorId = castSector?.id ?? 1;
          trailOfTerrorZones = trailOfTerrorZones.filter((z) => z.ownerPlayerId !== p.playerId);
          trailOfTerrorZones.push({
            id: `terror_${turnNumber}_${p.playerId}`,
            ownerPlayerId: p.playerId,
            sectorId: zoneSectorId,
            pos: { ...p.pos },
            turnsRemaining: TRAIL_OF_TERROR_DURATION_TURNS + 1,
          });
          const msg = `${p.displayName} invoked Trail of Terror in Sector 0${zoneSectorId} — ${luredSummary} & scrambled rival Mercury Sensors for ${TRAIL_OF_TERROR_DURATION_TURNS} turns!`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_trail_of_terror`,
            recipientPlayerId: p.playerId,
            kind: "TRAIL_OF_TERROR",
            message: msg,
            turnNumber,
          });
        } else if (p.masterId === "ryuunosuke" && ma.slot === "SKILL_4") {
          p.stamina -= spec.staminaCost;
          p.masterCooldowns["SKILL_4"] = spec.cooldown;
          removeStatus(p.masterStatuses, "ROOTED");
          addOrRefreshStatus(p.masterStatuses, "SADISTIC_ROOT_IMMUNE", 1);

          const sadBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
          let markPlayerId: string | undefined;
          let markKind: CombatActorKind | undefined;
          let markNpcId: string | undefined;
          let markLabel = "";

          const unitMatch = resolveEnemyUnit(p.playerId, ma.targetEntityId);
          if (unitMatch) {
            const mPos = unitMatch.kind === "MASTER" ? unitMatch.owner.pos : unitMatch.owner.servantPos;
            if (
              Math.hypot(mPos.x - p.pos.x, mPos.y - p.pos.y) <= spec.range + 0.5 &&
              hasLineOfSight(map, p.pos, mPos, sadBlockedDoors, activeSmokeTiles).visible
            ) {
              markPlayerId = unitMatch.owner.playerId;
              markKind = unitMatch.kind;
              markLabel =
                unitMatch.kind === "MASTER"
                  ? "suspect"
                  : `${getServantDef(unitMatch.owner.servantId).servantClass}`;
            }
          }
          if (!markPlayerId && ma.targetEntityId) {
            const npcMatch = npcs.find(
              (n) =>
                isNpcActiveInPhase(n, timeInfo.phase) &&
                (n.publicEntityId === ma.targetEntityId || n.npcId === ma.targetEntityId),
            );
            if (
              npcMatch &&
              Math.hypot(npcMatch.pos.x - p.pos.x, npcMatch.pos.y - p.pos.y) <= spec.range + 0.5 &&
              hasLineOfSight(map, p.pos, npcMatch.pos, sadBlockedDoors, activeSmokeTiles).visible
            ) {
              markNpcId = npcMatch.npcId;
              markLabel = "target";
            }
          }
          if (!markPlayerId && !markNpcId && ma.targetTile) {
            const tileUnit = players.find(
              (other) =>
                other.playerId !== p.playerId &&
                !other.eliminated &&
                ((other.servantMaterialized &&
                  other.servantPos.x === ma.targetTile!.x &&
                  other.servantPos.y === ma.targetTile!.y &&
                  other.servantPos.z === ma.targetTile!.z) ||
                  (other.pos.x === ma.targetTile!.x &&
                    other.pos.y === ma.targetTile!.y &&
                    other.pos.z === ma.targetTile!.z)),
            );
            if (tileUnit) {
              const isSrv =
                tileUnit.servantMaterialized &&
                tileUnit.servantPos.x === ma.targetTile.x &&
                tileUnit.servantPos.y === ma.targetTile.y &&
                tileUnit.servantPos.z === ma.targetTile.z;
              const mPos = isSrv ? tileUnit.servantPos : tileUnit.pos;
              if (
                Math.hypot(mPos.x - p.pos.x, mPos.y - p.pos.y) <= spec.range + 0.5 &&
                hasLineOfSight(map, p.pos, mPos, sadBlockedDoors, activeSmokeTiles).visible
              ) {
                markPlayerId = tileUnit.playerId;
                markKind = isSrv ? "SERVANT" : "MASTER";
                markLabel = isSrv ? getServantDef(tileUnit.servantId).servantClass : "suspect";
              }
            } else {
              const tileNpc = npcs.find(
                (n) =>
                  isNpcActiveInPhase(n, timeInfo.phase) &&
                  n.pos.x === ma.targetTile!.x &&
                  n.pos.y === ma.targetTile!.y &&
                  n.pos.z === ma.targetTile!.z &&
                  Math.hypot(n.pos.x - p.pos.x, n.pos.y - p.pos.y) <= spec.range + 0.5 &&
                  hasLineOfSight(map, p.pos, n.pos, sadBlockedDoors, activeSmokeTiles).visible,
              );
              if (tileNpc) {
                markNpcId = tileNpc.npcId;
                markLabel = "target";
              }
            }
          }

          if (markPlayerId || markNpcId) {
            removeStatus(p.masterStatuses, "SADISTIC_ADRENALINE");
            p.masterStatuses.push({
              kind: "SADISTIC_ADRENALINE",
              turnsRemaining: 3,
              markedTargetPlayerId: markPlayerId,
              markedTargetKind: markKind,
              markedTargetNpcId: markNpcId,
              outOfLosGraceTurns: 0,
            });
          }
          const msg =
            markPlayerId || markNpcId
              ? `${p.displayName} triggered Sadistic Adrenaline (Root cleansed/immune this turn; marked ${markLabel} for +3 Mov up to 3t while in LOS / 1t grace).`
              : `${p.displayName} triggered Sadistic Adrenaline (Root cleansed/immune this turn; no visible target marked).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_sadistic_adrenaline`,
            recipientPlayerId: p.playerId,
            kind: "ITEM_USED",
            message: msg,
            turnNumber,
          });
        } else if (p.masterId === "kiritsugu" && ma.slot === "SKILL_1") {
          p.stamina -= spec.staminaCost;
          p.hp -= spec.hpCost;
          p.masterCooldowns["SKILL_1"] = spec.cooldown;
          addOrRefreshStatus(p.masterStatuses, "TIME_ALTER", 1);
          const msg = `${p.displayName} activated Time Alter (+5 Mov this turn).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (p.masterId === "kiritsugu" && ma.slot === "SKILL_4") {
          p.stamina -= spec.staminaCost;
          p.masterCooldowns["SKILL_4"] = spec.cooldown;
          addOrRefreshStatus(p.masterStatuses, "SNIPER_PERCH", 3);
          const msg = `${p.displayName} entered Sniper Perch (+15% AIM, +2 Range, Guaranteed Crit).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (p.masterId === "waver" && ma.slot === "SKILL_1" && ma.targetTile) {
          const wBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
          if (!hasLineOfSight(map, p.pos, ma.targetTile, wBlockedDoors, activeSmokeTiles).visible) {
            const msg = "Field Analysis: no clear Line of Sight to target tile.";
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            continue;
          }
          p.mana -= spec.manaCost;
          p.masterCooldowns["SKILL_1"] = spec.cooldown;
          const center = ma.targetTile;
          let revealedTraps = 0;
          for (const trap of traps) {
            if (
              trap.pos.z === center.z &&
              Math.abs(trap.pos.x - center.x) <= 2 &&
              Math.abs(trap.pos.y - center.y) <= 2 &&
              hasUnobstructedRay(map, center, trap.pos, wBlockedDoors, activeSmokeTiles) &&
              !trap.revealedTo.includes(p.playerId)
            ) {
              trap.revealedTo.push(p.playerId);
              revealedTraps += 1;
            }
          }
          const mDef = getMasterDef(p.masterId);
          const nbSpeed = computeMasterDerived(mDef.stats, mDef.passiveFlags).notebookSpeed;
          let scannedRivals = 0;
          for (const rival of players) {
            if (rival.playerId === p.playerId || rival.eliminated) continue;
            if (
              Math.abs(rival.pos.x - center.x) <= 2 &&
              Math.abs(rival.pos.y - center.y) <= 2 &&
              canObserverSeeLayer(p.pos.z, rival.pos.z) &&
              !isUnitProtectedByBoundedField(boundedFields, p.playerId, p.pos, rival.pos) &&
              hasUnobstructedRay(map, center, rival.pos, wBlockedDoors, activeSmokeTiles)
            ) {
              scannedRivals += 1;
              addNotebookDelta(p.playerId, rival.playerId, Math.round(50 * nbSpeed), 0, 0, true);
            }
          }
          let scannedBases = 0;
          for (const bf of boundedFields) {
            if (bf.status !== "ACTIVE" || bf.ownerPlayerId === p.playerId) continue;
            const b = map.buildings.find((bld) => bld.id === bf.buildingId);
            if (!b) continue;
            if (
              doesSquareOverlapBuilding(b, center, 2) ||
              distPointToBuilding(center, b) <= 10 + 2
            ) {
              scannedBases += 1;
              addNotebookDelta(
                p.playerId,
                bf.ownerPlayerId,
                0,
                0,
                Math.round(INSPECT_BOUNDED_BASE_PTS * nbSpeed),
              );
            }
          }
          const msg = `${p.displayName} cast Field Analysis at (${center.x},${center.y}): ${revealedTraps} trap(s), ${scannedRivals} rival(s), ${scannedBases} base(s) scanned.`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (p.masterId === "waver" && ma.slot === "SKILL_2") {
          const targetInfo = resolveEnemyUnit(p.playerId, ma.targetEntityId);
          if (
            targetInfo &&
            targetInfo.kind === "SERVANT" &&
            hasLineOfSight(map, p.pos, targetInfo.owner.servantPos).visible
          ) {
            p.mana -= spec.manaCost;
            p.masterCooldowns["SKILL_2"] = spec.cooldown;
            const mDef = getMasterDef(p.masterId);
            const nbSpeed = computeMasterDerived(mDef.stats, mDef.passiveFlags).notebookSpeed;
            const invMult = targetInfo.owner.invisibleAirActive ? 0.75 : 1;
            const gain = Math.max(200, Math.round(150 * nbSpeed * invMult));
            addNotebookDelta(p.playerId, targetInfo.owner.playerId, 0, gain);
            p2Details.push(
              `${p.displayName} used Decipher Legend on ${targetInfo.owner.displayName}'s Servant (+${Math.round(gain / 10)}% Servant Notebook!).`,
            );
            events.push({
              phase: 2,
              visibility: "PRIVATE_ACTOR",
              kind: "RAW_PRIVATE",
              actorPlayerId: p.playerId,
              detailText: `Decipher Legend succeeded on target Servant (+${Math.round(gain / 10)}% Servant Notebook!).`,
            });
          }
        } else if (
          p.masterId === "waver" &&
          ma.slot === "SKILL_3" &&
          p.servantMaterialized
        ) {
          const dist = Math.hypot(p.servantPos.x - p.pos.x, p.servantPos.y - p.pos.y);
          if (dist <= spec.range + 0.5) {
            p.stamina -= spec.staminaCost;
            p.masterCooldowns["SKILL_3"] = spec.cooldown;
            addOrRefreshStatus(p.servantStatuses, "TACTICAL_PLAN", 1);
            const msg = `${p.displayName} issued Tactical Plan (+2 Mov, +10% Hit/Dodge to Servant).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          }
        } else if (p.masterId === "waver" && ma.slot === "SKILL_4") {
          p.stamina -= spec.staminaCost;
          p.masterCooldowns["SKILL_4"] = spec.cooldown;
          addOrRefreshStatus(p.masterStatuses, "CALCULATED_RETREAT", 1);
          const msg = `${p.displayName} activated Calculated Retreat (Ignores ZoC, +2 Mov).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (ma.slot === "INVESTIGATE_PEOPLE") {
          const mDef = getMasterDef(p.masterId);
          const masterDerived = computeMasterDerived(mDef.stats, mDef.passiveFlags);
          const streak = p.investigationStreak ?? 0;
          const target = computeInvestigatePeopleTarget(mDef.stats.int, streak);
          const invCheck =
            reactionCheckMode !== "NORMAL"
              ? rollReactionAttributeCheck(target, reactionCheckMode, rng)
              : {
                  roll:
                    rngMode === "FORCE_HIT" || rngMode === "FORCE_CRIT"
                      ? target > 0
                        ? 1
                        : 100
                      : rngMode === "FORCE_MISS"
                        ? 100
                        : Math.floor(rng() * 100) + 1,
                  threshold: target,
                  passed: false,
                };
          const roll = invCheck.roll;
          const succeeded = target > 0 && roll < target;
          const discoveryGain = Math.round(100 * masterDerived.notebookSpeed);
          const invBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);

          // Master-only LOS (Servant LOS intentionally does not apply); Optical Cloak hides targets
          const targetsInLos = players.filter(
            (other) =>
              other.playerId !== p.playerId &&
              !other.eliminated &&
              !hasStatus(other.masterStatuses, "OPTICAL_CLOAK") &&
              hasLineOfSight(map, p.pos, other.pos, invBlockedDoors, activeSmokeTiles).visible,
          );

          for (const other of targetsInLos) {
            addNotebookDelta(p.playerId, other.playerId, discoveryGain, 0, 0, true);
            if (!succeeded) {
              addNotebookDelta(other.playerId, p.playerId, 50, 0, 0, true);
              personalAlerts.push({
                id: `alert_${turnNumber}_${other.playerId}_watched_${p.playerId}`,
                recipientPlayerId: other.playerId,
                kind: "BEING_WATCHED",
                message: "You are being watched.",
                turnNumber,
              });
            }
          }

          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_inv`,
            recipientPlayerId: p.playerId,
            kind: succeeded ? "INVESTIGATION_SUCCESS" : "INVESTIGATION_NOTICED",
            message: succeeded
              ? `Investigate People succeeded (Unnoticed · roll ${roll} < ${target}${targetsInLos.length > 0 ? ` · +${Math.round(discoveryGain / 10)}% on ${targetsInLos.length} target(s)` : ""}).`
              : `Investigate People noticed! (roll ${roll} ≥ ${target} · rivals in LOS gained +5% Intel on you).`,
            turnNumber,
          });

          p.investigationStreak = streak + 1;
          p.turnsSinceInvestigation = 0;
        } else if (ma.slot === "INSPECT_BOUNDED_FIELD") {
          const mDef = getMasterDef(p.masterId);
          const masterDerived = computeMasterDerived(mDef.stats, mDef.passiveFlags);
          const baseGain = Math.round(INSPECT_BOUNDED_BASE_PTS * masterDerived.notebookSpeed);
          const detected: Array<{ ownerName: string; prevPct: number; nextPct: number; sectorId: number }> = [];

          for (const bf of boundedFields) {
            if (bf.status !== "ACTIVE" || bf.ownerPlayerId === p.playerId) continue;
            const owner = byId.get(bf.ownerPlayerId);
            if (!owner || owner.eliminated) continue;
            const b = map.buildings.find((bld) => bld.id === bf.buildingId);
            if (!b) continue;
            const rangeStatus = evaluateInspectBoundedRange(map, p.pos, b);
            if (rangeStatus !== "IN_RANGE") continue;

            const prevPts = getViewerBasePts(p.playerId, bf.ownerPlayerId);
            addNotebookDelta(p.playerId, bf.ownerPlayerId, 0, 0, baseGain);
            const nextPts = getViewerBasePts(p.playerId, bf.ownerPlayerId);
            detected.push({
              ownerName: owner.displayName,
              prevPct: Math.round(prevPts / 10),
              nextPct: Math.round(nextPts / 10),
              sectorId: bf.sectorId,
            });
          }

          if (detected.length > 0) {
            const summaryParts = detected.map((d) => {
              const milestone =
                d.prevPct < 70 && d.nextPct >= 70 && d.nextPct < 100
                  ? " — 70% Reached: Bounded Field Revealed! Brute Force unlocked."
                  : d.prevPct < 100 && d.nextPct >= 100
                    ? " — 100% Reached: Silent Breach unlocked!"
                    : "";
              const label =
                d.nextPct >= 70
                  ? `Bounded Field in Sector 0${d.sectorId}`
                  : "Unidentified Bounded Field";
              return `${label} (${d.nextPct}%${milestone})`;
            });
            const msg = `Inspect Bounded Field detected ${detected.length} barrier(s): ${summaryParts.join("; ")}.`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_bf_inspect`,
              recipientPlayerId: p.playerId,
              kind: "BOUNDED_INSPECT_RESULT",
              message: msg,
              turnNumber,
            });
          } else {
            const msg = "Inspect Bounded Field: No rival Bounded Field aura detected within 3 tiles.";
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_bf_inspect`,
              recipientPlayerId: p.playerId,
              kind: "BOUNDED_INSPECT_RESULT",
              message: msg,
              turnNumber,
            });
          }
        } else if (ma.slot === "SEARCH_FOOTPRINTS") {
          if (timeInfo.phase !== "NIGHT") {
            const msg = "Search Footprints is only available during Nighttime (18:00–06:00).";
            p2Details.push(msg);
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_footprints`,
              recipientPlayerId: p.playerId,
              kind: "FOOTPRINTS_RESULT",
              message: msg,
              turnNumber,
            });
          } else {
            const mDef = getMasterDef(p.masterId);
            const targetThreshold = computeSearchFootprintsTarget(mDef.stats.int);
            const check = rollReactionAttributeCheck(targetThreshold, reactionCheckMode, rng);
            if (!check.passed) {
              const msg = `Search Footprints failed (1d100: ${check.roll} ≥ ${targetThreshold}): No reliable trail recovered.`;
              p2Details.push(msg);
              events.push({
                phase: 2,
                visibility: "PRIVATE_ACTOR",
                kind: "RAW_PRIVATE",
                actorPlayerId: p.playerId,
                detailText: msg,
              });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_footprints`,
                recipientPlayerId: p.playerId,
                kind: "FOOTPRINTS_RESULT",
                message: msg,
                turnNumber,
              });
            } else {
              p.footprintsRevealedUntilTurn = turnNumber + 1;
              footprintTrackersThisTurn.push({
                playerId: p.playerId,
                roll: check.roll,
                threshold: targetThreshold,
              });
            }
          }
        } else if (ma.slot === "BUILD_BOUNDED_FIELD") {
          const building = getBuildingAt(map, p.pos.x, p.pos.y);
          const alreadyOwns = boundedFields.some((f) => f.ownerPlayerId === p.playerId);
          const alreadyClaimed = building
            ? boundedFields.some((f) => f.buildingId === building.id)
            : false;
          const cost1 = getBoundedFieldBuildCost(1, p.masterId);
          const inCombat = p.movementMode === "COMBAT" || p.combatCooldownTurns > 0;
          const rebuildCd = p.boundedRebuildCooldownTurns ?? 0;

          if (inCombat) {
            const msg = "Cannot build a Bounded Field while in Combat.";
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_bf_combat_block`,
              recipientPlayerId: p.playerId,
              kind: "BOUNDED_FIELD_BUILT",
              message: msg,
              turnNumber,
            });
          } else if (rebuildCd > 0) {
            const msg = `Bounded Field rebuild on cooldown (${rebuildCd} turn(s) remaining after brute-force destruction).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_bf_rebuild_cd`,
              recipientPlayerId: p.playerId,
              kind: "BOUNDED_FIELD_BUILT",
              message: msg,
              turnNumber,
            });
          } else if (
            building &&
            building.isEmptyForBase &&
            !building.isLockedPreset &&
            isPosInsideBuildingInterior(map, building, p.pos) &&
            !alreadyOwns &&
            !alreadyClaimed &&
            p.mana >= cost1.buildManaCost
          ) {
            p.mana -= cost1.buildManaCost;
            const maxHp = getBoundedFieldMaxHp(1, p.masterId);
            const newField: AuthoritativeBoundedField = {
              id: `bf_${turnNumber}_${p.playerId}`,
              publicFieldId: `bf_pub_${p.publicEntityId}`,
              ownerPlayerId: p.playerId,
              buildingId: building.id,
              sectorId: building.sectorId ?? 1,
              level: 1,
              hp: maxHp,
              hpMax: maxHp,
              status: "ACTIVE",
              buildTurnsRemaining: 0,
              upgradeTargetLevel: null,
              upgradeTurnsRemaining: 0,
              breachedByPlayerIds: [],
              createdTurn: turnNumber,
            };
            boundedFields.push(newField);
            const msg = `Bounded Field Lv.1 established in Sector 0${newField.sectorId} (${maxHp} HP, 10-tile aura).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_bf_built`,
              recipientPlayerId: p.playerId,
              kind: "BOUNDED_FIELD_BUILT",
              message: msg,
              turnNumber,
            });
          }
        } else if (ma.slot === "UPGRADE_BOUNDED_FIELD") {
          const ownField = boundedFields.find((f) => f.ownerPlayerId === p.playerId);
          const building = ownField ? map.buildings.find((b) => b.id === ownField.buildingId) : undefined;
          if (
            ownField &&
            building &&
            ownField.status === "ACTIVE" &&
            ownField.level < 4 &&
            ownField.upgradeTargetLevel === null &&
            isPosInsideBuildingInterior(map, building, p.pos)
          ) {
            const nextLevel = (ownField.level + 1) as BoundedFieldLevel;
            const cost = getBoundedFieldBuildCost(nextLevel, p.masterId);
            const kits = p.boundedFieldKits ?? { lv2: 0, lv3: 0, lv4: 0 };
            const kitKey: keyof BoundedFieldKits =
              nextLevel === 2 ? "lv2" : nextLevel === 3 ? "lv3" : "lv4";
            const hasKit = kits[kitKey] > 0;
            if (p.mana >= cost.buildManaCost) {
              p.mana -= cost.buildManaCost;
              if (hasKit) {
                kits[kitKey] -= 1;
              }
              p.boundedFieldKits = kits;
              const totalTurns = getBoundedFieldUpgradeTurns(nextLevel, hasKit);
              ownField.upgradeTargetLevel = nextLevel;
              ownField.upgradeTurnsRemaining = Math.max(0, totalTurns - 1);
              startedUpgradeFieldIds.add(ownField.id);
              const msg = `Upgrading Bounded Field in Sector 0${ownField.sectorId} to Lv.${nextLevel} (${ownField.upgradeTurnsRemaining} turn(s) remaining${hasKit ? ` · Halved via Lv.${nextLevel} Kit!` : ""}).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_bf_upg_start`,
                recipientPlayerId: p.playerId,
                kind: "BOUNDED_FIELD_BUILT",
                message: msg,
                turnNumber,
              });
            }
          }
        } else if (ma.slot === "SILENT_BREACH") {
          const viewerMap = new Map<string, NotebookProgressRecord>();
          for (const candidateField of boundedFields) {
            viewerMap.set(candidateField.ownerPlayerId, {
              masterPts: 0,
              servantPts: 0,
              basePts: getViewerBasePts(p.playerId, candidateField.ownerPlayerId),
              servantIdentified: false,
            });
          }
          const nearby = ma.targetEntityId
            ? (() => {
                const match = boundedFields.find(
                  (f) => f.publicFieldId === ma.targetEntityId && f.status === "ACTIVE",
                );
                if (!match || isPlayerAllowedThroughBoundedField(match, p.playerId)) return null;
                if (getViewerBasePts(p.playerId, match.ownerPlayerId) < 1000) return null;
                const b = map.buildings.find((bld) => bld.id === match.buildingId);
                if (!b || p.pos.z !== 0) return null;
                const door = b.doors.find((d) => Math.abs(p.pos.x - d.x) + Math.abs(p.pos.y - d.y) <= 2);
                return door ? { field: match, building: b, door } : null;
              })()
            : getNearbyBreachableBoundedField(map, p.pos, boundedFields, p.playerId, viewerMap);

          if (nearby) {
            const mDef = getMasterDef(p.masterId);
            const targetInt = computeBoundedBreachTarget(
              mDef.stats.int,
              nearby.field.level,
              mDef.passiveFlags?.waverBreachBonus ?? 0,
            );
            const check = rollReactionAttributeCheck(targetInt, reactionCheckMode, rng);
            if (check.passed) {
              if (!nearby.field.breachedByPlayerIds.includes(p.playerId)) {
                nearby.field.breachedByPlayerIds.push(p.playerId);
              }
              if (p.pendingMovePath.length === 0) {
                p.pos = getInteriorStepTileForDoor(map, nearby.building, nearby.door);
                if (!p.servantMaterialized) {
                  p.servantPos = { ...p.pos };
                }
              }
              const msg = `Silent Breach succeeded against Lv.${nearby.field.level} Bounded Field in Sector 0${nearby.field.sectorId} (1d100: ${check.roll} < ${check.threshold} INT)! Entered undetected.`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_bf_breach_ok`,
                recipientPlayerId: p.playerId,
                kind: "BOUNDED_BREACH_SUCCESS",
                message: msg,
                turnNumber,
              });
              reactionResolutions.push({
                id: nextReactionId(),
                turnNumber,
                kind: "BOUNDED_BREACH_PASS",
                attackerPlayerId: p.playerId,
                attackerKind: "MASTER",
                targetPlayerId: nearby.field.ownerPlayerId,
                targetKind: "MASTER",
                skillLabel: `Silent Breach (Lv.${nearby.field.level} Sector 0${nearby.field.sectorId})`,
                redactedSkillLabel: "Silent Breach",
                roll: check.roll,
                targetAgiThreshold: check.threshold,
                passed: true,
              });
            } else {
              const msg = `Silent Breach failed against Lv.${nearby.field.level} Bounded Field in Sector 0${nearby.field.sectorId} (1d100: ${check.roll} ≥ ${check.threshold} INT) — barrier held.`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_bf_breach_fail`,
                recipientPlayerId: p.playerId,
                kind: "BOUNDED_BREACH_FAIL",
                message: msg,
                turnNumber,
              });
              reactionResolutions.push({
                id: nextReactionId(),
                turnNumber,
                kind: "BOUNDED_BREACH_FAIL",
                attackerPlayerId: p.playerId,
                attackerKind: "MASTER",
                targetPlayerId: nearby.field.ownerPlayerId,
                targetKind: "MASTER",
                skillLabel: `Silent Breach (Lv.${nearby.field.level} Sector 0${nearby.field.sectorId})`,
                redactedSkillLabel: "Silent Breach",
                roll: check.roll,
                targetAgiThreshold: check.threshold,
                passed: false,
              });
            }
          }
        } else if (ma.slot === "USE_ITEM" && ma.itemId && p.inventory) {
          if (ma.itemId === "TAKEOUT_SNACK") {
            const rmSnack = removeConsumableFromInventory(p.inventory, "TAKEOUT_SNACK", 1);
            if (rmSnack.ok) {
              p.inventory = rmSnack.inventory;
              const healed = applyUnitHpHeal(p, "MASTER", 50, "Takeout Snack", p2Details);
              const prevSta = p.stamina;
              p.stamina = Math.min(p.staminaMax, p.stamina + 35);
              const msg = `${p.displayName} ate a Takeout Snack (+${healed} HP, +${p.stamina - prevSta} Sta).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_snack`,
                recipientPlayerId: p.playerId,
                kind: "ITEM_USED",
                message: msg,
                turnNumber,
              });
            }
          } else if (ma.itemId === "MANA_JEWEL") {
            const rmJewel = removeConsumableFromInventory(p.inventory, "MANA_JEWEL", 1);
            if (rmJewel.ok) {
              p.inventory = rmJewel.inventory;
              const prevMana = p.mana;
              p.mana = Math.min(p.manaMax, p.mana + 120);
              const msg = `${p.displayName} crushed a Mana Jewel (+${p.mana - prevMana} Mana).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_jewel`,
                recipientPlayerId: p.playerId,
                kind: "ITEM_USED",
                message: msg,
                turnNumber,
              });
            }
          } else if (
            ma.itemId === "ARCANE_MINE" ||
            ma.itemId === "ARCANE_ALARM" ||
            ma.itemId === "VENOM_CALTROPS"
          ) {
            const targetTile = ma.targetTile ?? p.pos;
            const dist = Math.hypot(targetTile.x - p.pos.x, targetTile.y - p.pos.y);
            const trapBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
            const rmTrap =
              !isInsideChurchBuilding(map, p.pos) &&
              !isInsideChurchBuilding(map, targetTile) &&
              targetTile.z === p.pos.z &&
              dist <= 1.5 &&
              isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z) &&
              hasLineOfSight(map, p.pos, targetTile, trapBlockedDoors, activeSmokeTiles).visible
                ? removeConsumableFromInventory(p.inventory, ma.itemId, 1)
                : { ok: false, inventory: p.inventory };
            if (rmTrap.ok) {
              p.inventory = rmTrap.inventory;
              const kind = ma.itemId;
              traps.push({
                id: `${kind.toLowerCase()}_${turnNumber}_${p.playerId}_${traps.length + 1}`,
                ownerPlayerId: p.playerId,
                kind,
                pos: { ...targetTile },
                revealedTo: [p.playerId],
              });
              const itemLabel =
                kind === "ARCANE_MINE"
                  ? "Arcane Mine"
                  : kind === "VENOM_CALTROPS"
                    ? "Venom Caltrops"
                    : "Portable Arcane Alarm";
              const msg = `${p.displayName} placed a hidden ${itemLabel} at (${targetTile.x},${targetTile.y},z=${targetTile.z}).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({
                id: `alert_${turnNumber}_${p.playerId}_trap_${kind}`,
                recipientPlayerId: p.playerId,
                kind: "ITEM_USED",
                message: msg,
                turnNumber,
              });
            }
          } else if (ma.itemId === "ADRENALINE_SYRINGE") {
            const rm = removeConsumableFromInventory(p.inventory, "ADRENALINE_SYRINGE", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              const prevSta = p.stamina;
              p.stamina = Math.min(p.staminaMax, p.stamina + 60);
              addOrRefreshStatus(p.masterStatuses, "ADRENALINE_RUSH", 2);
              const msg = `${p.displayName} injected an Adrenaline Syringe (+${p.stamina - prevSta} Sta, +3 free MOV for 2t).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_adr`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "ENERGY_DRINK") {
            const rm = removeConsumableFromInventory(p.inventory, "ENERGY_DRINK", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              const prevSta = p.stamina;
              p.stamina = Math.min(p.staminaMax, p.stamina + 45);
              addOrRefreshStatus(p.masterStatuses, "SPORTS_BOOST", 2);
              const msg = `${p.displayName} drank a Sports Energy Drink (+${p.stamina - prevSta} Sta, +2 free MOV for 2t).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_energy`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "COMBAT_MEDKIT") {
            const rm = removeConsumableFromInventory(p.inventory, "COMBAT_MEDKIT", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              const healed = applyUnitHpHeal(p, "MASTER", 110, "Combat Medkit", p2Details);
              p.masterStatuses = p.masterStatuses.filter(
                (s) =>
                  s.kind !== "ROOTED" &&
                  s.kind !== "SILENCED" &&
                  s.kind !== "BLINDED" &&
                  s.kind !== "POISONED" &&
                  s.kind !== "BLEEDING" &&
                  s.kind !== "SEAL_BROKEN" &&
                  s.kind !== "GANDR_CURSE" &&
                  s.kind !== "SILENT_PARASITE" &&
                  s.kind !== "REVEALED",
              );
              const msg = `${p.displayName} applied a Combat Trauma Medkit (+${healed} HP, cleansed combat debuffs).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_medkit`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "KEVLAR_VEST") {
            const rm = removeConsumableFromInventory(p.inventory, "KEVLAR_VEST", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              p.shield += 80;
              const msg = `${p.displayName} equipped a Reinforced Kevlar Vest (+80 Master Shield → ${p.shield}).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_vest`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "MYSTIC_AEGIS_CHARM") {
            const rm = removeConsumableFromInventory(p.inventory, "MYSTIC_AEGIS_CHARM", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              addOrRefreshStatus(p.masterStatuses, "AEGIS_WARD", 3);
              const msg = `${p.displayName} invoked Mystic Aegis Charm (+25% Master Damage Resistance for 3t).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_aegis`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "SERVANT_ETHER_VIAL") {
            const rm = removeConsumableFromInventory(p.inventory, "SERVANT_ETHER_VIAL", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
              const prevMana = p.servantMana;
              const healed = applyUnitHpHeal(p, "SERVANT", 180, "Servant Ether Vial", p2Details);
              p.servantMana = Math.min(
                p.servantManaMax,
                p.servantMana + Math.round(180 * transferMult),
              );
              const msg = `${p.displayName} channeled a Servant Ether Vial (+${healed} Servant HP, +${p.servantMana - prevMana} Servant Mana${transferMult < 1 ? " [Seal Broken -50%]" : ""}).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_ether`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "OVERCLOCK_ELIXIR") {
            const rm = removeConsumableFromInventory(p.inventory, "OVERCLOCK_ELIXIR", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              for (const k of Object.keys(p.masterCooldowns)) {
                const rem = (p.masterCooldowns[k] ?? 0) - 2;
                if (rem <= 0) delete p.masterCooldowns[k];
                else p.masterCooldowns[k] = rem;
              }
              for (const k of Object.keys(p.servantCooldowns)) {
                const rem = (p.servantCooldowns[k] ?? 0) - 2;
                if (rem <= 0) delete p.servantCooldowns[k];
                else p.servantCooldowns[k] = rem;
              }
              const prevMana = p.mana;
              p.mana = Math.min(p.manaMax, p.mana + 75);
              p.hp = Math.max(1, p.hp - 20);
              const msg = `${p.displayName} drank Overclock Circuit Elixir (-2t all cooldowns, +${p.mana - prevMana} Mana, -20 HP recoil).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_overclock`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "THERMAL_GOGGLES") {
            const rm = removeConsumableFromInventory(p.inventory, "THERMAL_GOGGLES", 1);
            if (rm.ok) {
              p.inventory = rm.inventory;
              addOrRefreshStatus(p.masterStatuses, "THERMAL_VISION", 3);
              p.footprintsRevealedUntilTurn = Math.max(p.footprintsRevealedUntilTurn ?? 0, turnNumber + 3);
              const gogglesDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
              let revealedTrapsCount = 0;
              for (const tr of traps) {
                if (
                  tr.ownerPlayerId !== p.playerId &&
                  !tr.revealedTo.includes(p.playerId) &&
                  hasLineOfSight(map, p.pos, tr.pos, gogglesDoors, activeSmokeTiles).visible
                ) {
                  tr.revealedTo.push(p.playerId);
                  revealedTrapsCount += 1;
                }
              }
              const msg = `${p.displayName} activated Thermal Recon Goggles (3t: Day/Night footprints, +15% Hit${revealedTrapsCount > 0 ? `, revealed ${revealedTrapsCount} trap(s)` : ""}).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_thermal`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "DECOY_BEACON") {
            const targetTile = ma.targetTile ?? p.pos;
            const decoySpec = getConsumableDefinition("DECOY_BEACON");
            const decoyDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
            const dist = Math.hypot(targetTile.x - p.pos.x, targetTile.y - p.pos.y);
            const rm =
              targetTile.z === p.pos.z &&
              dist <= decoySpec.range + 0.5 &&
              isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z) &&
              hasLineOfSight(map, p.pos, targetTile, decoyDoors, activeSmokeTiles).visible
                ? removeConsumableFromInventory(p.inventory, "DECOY_BEACON", 1)
                : { ok: false, inventory: p.inventory };
            if (rm.ok) {
              p.inventory = rm.inventory;
              p.shield += 50;
              footprints = footprints.filter((fp) => fp.ownerPlayerId !== p.playerId);
              for (const rival of players) {
                if (rival.playerId === p.playerId || rival.eliminated) continue;
                addNotebookDelta(rival.playerId, p.playerId, -100, 0);
              }
              const msg = `${p.displayName} deployed a Holographic Decoy Beacon (+50 Shield, erased own footprints, -10% rival Master Intel).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_decoy`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "FRAG_GRENADE") {
            const targetTile = ma.targetTile ?? p.pos;
            const fragDef = getConsumableDefinition("FRAG_GRENADE");
            const fragDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
            const dist = Math.hypot(targetTile.x - p.pos.x, targetTile.y - p.pos.y);
            const rm =
              !isInsideChurchBuilding(map, p.pos) &&
              targetTile.z === p.pos.z &&
              dist <= fragDef.range + 0.5 &&
              isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z) &&
              hasLineOfSight(map, p.pos, targetTile, fragDoors, activeSmokeTiles).visible
                ? removeConsumableFromInventory(p.inventory, "FRAG_GRENADE", 1)
                : { ok: false, inventory: p.inventory };
            if (rm.ok) {
              p.inventory = rm.inventory;
              applyTrapOrSkillAreaDamage(
                p,
                "MASTER",
                targetTile,
                1,
                55,
                "PHYSICAL",
                0.5,
                "Fragmentation Grenade",
                1.5,
              );
              const msg = `${p.displayName} threw a Fragmentation Grenade at (${targetTile.x},${targetTile.y},z=${targetTile.z})!`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "INVOLVED_OR_LOS", kind: "RAW_PUBLIC", actorPlayerId: p.playerId, pos: targetTile, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_frag`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          } else if (ma.itemId === "BREACHING_CHARGE") {
            const targetTile = ma.targetTile ?? p.pos;
            const breachDef = getConsumableDefinition("BREACHING_CHARGE");
            const breachDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
            const dist = Math.hypot(targetTile.x - p.pos.x, targetTile.y - p.pos.y);
            const canReachTarget =
              !isInsideChurchBuilding(map, p.pos) &&
              !isInsideChurchBuilding(map, targetTile) &&
              targetTile.z === p.pos.z &&
              dist <= breachDef.range + 0.5 &&
              (isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z) ||
                boundedFields.some((f) => {
                  if (f.status !== "ACTIVE" || f.ownerPlayerId === p.playerId) return false;
                  if (getViewerBasePts(p.playerId, f.ownerPlayerId) < 700) return false;
                  const b = map.buildings.find((bld) => bld.id === f.buildingId);
                  return Boolean(b && isPosOnBuildingFootprint(b, targetTile));
                })) &&
              (hasLineOfSight(map, p.pos, targetTile, breachDoors, activeSmokeTiles).visible ||
                dist <= 1.5);
            const rm = canReachTarget
              ? removeConsumableFromInventory(p.inventory, "BREACHING_CHARGE", 1)
              : { ok: false, inventory: p.inventory };
            if (rm.ok) {
              p.inventory = rm.inventory;
              const matchingFields = boundedFields.filter((f) => {
                if (f.status !== "ACTIVE" || f.ownerPlayerId === p.playerId) return false;
                if (getViewerBasePts(p.playerId, f.ownerPlayerId) < 700) return false;
                const b = map.buildings.find((bld) => bld.id === f.buildingId);
                return Boolean(b && doesSquareOverlapBuilding(b, targetTile, 1));
              });
              if (matchingFields.length > 0 && targetTile.z === 0) {
                for (const bf of matchingFields) {
                  applyBoundedFieldDamage(
                    p,
                    "MASTER",
                    bf,
                    240,
                    1,
                    "Thermite Breaching Charge",
                    false,
                  );
                }
              } else {
                applyTrapOrSkillAreaDamage(
                  p,
                  "MASTER",
                  targetTile,
                  1,
                  70,
                  "PHYSICAL",
                  0.5,
                  "Thermite Breaching Charge",
                  1,
                );
              }
              const msg = `${p.displayName} detonated a Thermite Breaching Charge at (${targetTile.x},${targetTile.y},z=${targetTile.z})!`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "INVOLVED_OR_LOS", kind: "RAW_PUBLIC", actorPlayerId: p.playerId, pos: targetTile, detailText: msg });
              personalAlerts.push({ id: `alert_${turnNumber}_${p.playerId}_breach`, recipientPlayerId: p.playerId, kind: "ITEM_USED", message: msg, turnNumber });
            }
          }
        }
      }
    }

    if (ma?.slot !== "INVESTIGATE_PEOPLE") {
      if ((p.investigationStreak ?? 0) > 0) {
        const nextIdle = (p.turnsSinceInvestigation ?? 0) + 1;
        if (nextIdle >= 3) {
          p.investigationStreak = 0;
          p.turnsSinceInvestigation = 0;
        } else {
          p.turnsSinceInvestigation = nextIdle;
        }
      }
    }

    // 2) Process Servant Phase-2 Buff / Utility Skills
    const sa = p.pendingServantAction;
    if (sa && p.servantMaterialized && sa.slot !== "BASIC") {
      const spec = getSkillExecutionSpec(p.servantId, "SERVANT", sa.slot);
      if (
        spec.phase === 2 &&
        (p.servantCooldowns[sa.slot] ?? 0) === 0 &&
        p.servantMana >= spec.manaCost
      ) {
        if (p.servantId === "artoria" && sa.slot === "SKILL_1") {
          p.invisibleAirActive = !p.invisibleAirActive;
          p.servantCooldowns["SKILL_1"] = 1;
          const msg = `${p.displayName}'s Artoria toggled Invisible Air ${p.invisibleAirActive ? "ON" : "OFF"}.`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (p.servantId === "artoria" && sa.slot === "SKILL_2") {
          const leapTile = sa.targetTile;
          const wantsLeapWithMaster = sa.skillMode === "ROOFTOP_LEAP_WITH_MASTER";
          const wantsLeap =
            sa.skillMode === "ROOFTOP_LEAP" ||
            wantsLeapWithMaster ||
            (!sa.skillMode &&
              leapTile !== undefined &&
              leapTile !== null &&
              leapTile.z !== p.servantPos.z);

          if (wantsLeap) {
            if (hasStatus(p.servantStatuses, "ROOTED")) {
              const msg = `${p.displayName}'s Artoria is Rooted and could not use Mana Burst Leap!`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            } else if (!leapTile || !isValidArtoriaLeapTarget(map, p.servantPos, leapTile)) {
              const msg = `${p.displayName}'s Artoria could not Mana Burst Leap (only outdoor Street z=0 <-> Rooftop z=2 within 3t; cannot leap from or into building interiors).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            } else if (wantsLeapWithMaster && !isMasterAdjacentForLeap(p.servantPos, p.pos)) {
              const msg = `${p.displayName}'s Artoria could not carry Master (Master must be adjacent on the same layer).`;
              p2Details.push(msg);
              events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            } else {
              p.servantMana -= spec.manaCost;
              p.servantCooldowns["SKILL_2"] = spec.cooldown;
              p.servantPos = { ...leapTile };
              p.pendingServantMovePath = [];
              p.pendingServantStairTarget = null;
              const destLabel = leapTile.z === 2 ? "Rooftop" : "Street";

              if (wantsLeapWithMaster) {
                const occupiedKeys = new Set<string>([tileKey(leapTile.x, leapTile.y, leapTile.z)]);
                for (const other of players) {
                  if (other.eliminated || other.playerId === p.playerId) continue;
                  occupiedKeys.add(tileKey(other.pos.x, other.pos.y, other.pos.z));
                  if (other.servantMaterialized) {
                    occupiedKeys.add(
                      tileKey(other.servantPos.x, other.servantPos.y, other.servantPos.z),
                    );
                  }
                }
                const masterDest = findAdjacentLeapLandingTile(map, leapTile, occupiedKeys);
                p.pos = masterDest;
                p.pendingMovePath = [];
                p.pendingStairTarget = null;
                removeStatus(p.masterStatuses, "SNIPER_PERCH");

                p2Details.push(
                  `${p.displayName}'s Artoria used Mana Burst to leap onto ${destLabel} (${leapTile.x},${leapTile.y},z=${leapTile.z}) carrying Master to (${masterDest.x},${masterDest.y},z=${masterDest.z})!`,
                );
                events.push({
                  phase: 2,
                  visibility: "INVOLVED_OR_LOS",
                  kind: "MOVE_UNIT",
                  actorPlayerId: p.playerId,
                  actorKind: "SERVANT",
                  pos: leapTile,
                  extraNote: `leaped onto ${destLabel} with Master`,
                });
                events.push({
                  phase: 2,
                  visibility: "INVOLVED_OR_LOS",
                  kind: "MOVE_UNIT",
                  actorPlayerId: p.playerId,
                  actorKind: "MASTER",
                  pos: masterDest,
                  extraNote: `carried onto ${destLabel}`,
                });
              } else {
                p2Details.push(
                  `${p.displayName}'s Artoria used Mana Burst to leap onto ${destLabel} (${leapTile.x},${leapTile.y},z=${leapTile.z})!`,
                );
                events.push({
                  phase: 2,
                  visibility: "INVOLVED_OR_LOS",
                  kind: "MOVE_UNIT",
                  actorPlayerId: p.playerId,
                  actorKind: "SERVANT",
                  pos: leapTile,
                  extraNote: `leaped onto ${destLabel}`,
                });
              }
            }
          } else {
            p.servantMana -= spec.manaCost;
            p.servantCooldowns["SKILL_2"] = spec.cooldown;
            addOrRefreshStatus(p.servantStatuses, "MANA_BURST", 2);
            const msg = `${p.displayName}'s Artoria charged Mana Burst (+45% next melee damage).`;
            p2Details.push(msg);
            events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          }
        } else if (p.servantId === "gilgamesh" && sa.slot === "SKILL_3") {
          p.servantMana -= spec.manaCost;
          p.servantCooldowns["SKILL_3"] = spec.cooldown;
          addOrRefreshStatus(p.servantStatuses, "GOLDEN_ARMOR", 2);
          const msg = `${p.displayName}'s Gilgamesh equipped Golden Armor (-35% dmg taken for 2t).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (p.servantId === "gilgamesh" && sa.slot === "SKILL_4") {
          p.servantCooldowns["SKILL_4"] = spec.cooldown;
          const prevMana = p.servantMana;
          p.servantMana = Math.min(p.servantManaMax, p.servantMana + 160);
          const msg = `${p.displayName}'s Gilgamesh triggered Endless Treasury (+${p.servantMana - prevMana} Mana).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else if (p.servantId === "diarmuid" && sa.slot === "SKILL_4") {
          p.servantMana -= spec.manaCost;
          p.servantCooldowns["SKILL_4"] = spec.cooldown;
          let debuffedCount = 0;
          const dDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
          for (const other of players) {
            if (other.playerId === p.playerId || other.eliminated) continue;
            const units: Array<{ kind: CombatActorKind; pos: GridCoord; statuses: ActiveStatus[] }> = [
              { kind: "MASTER", pos: other.pos, statuses: other.masterStatuses },
            ];
            if (other.servantMaterialized) {
              units.push({ kind: "SERVANT", pos: other.servantPos, statuses: other.servantStatuses });
            }
            let hitOther = false;
            for (const u of units) {
              if (
                u.pos.z === p.servantPos.z &&
                Math.hypot(u.pos.x - p.servantPos.x, u.pos.y - p.servantPos.y) <= spec.range + 0.5 &&
                !isInsideChurchBuilding(map, u.pos) &&
                !isUnitProtectedByBoundedField(boundedFields, p.playerId, p.servantPos, u.pos) &&
                hasLineOfSight(map, p.servantPos, u.pos, dDoors, activeSmokeTiles).visible
              ) {
                addOrRefreshStatus(u.statuses, "LOVE_SPOT", 3);
                debuffedCount += 1;
                hitOther = true;
              }
            }
            if (hitOther) {
              p.combatCooldownTurns = 2;
              other.combatCooldownTurns = 2;
              markPvpCombat(p.playerId, other.playerId);
              personalAlerts.push({
                id: `alert_${turnNumber}_${other.playerId}_lovespot`,
                recipientPlayerId: other.playerId,
                kind: "LOVE_SPOT_DEBUFF",
                message: "Afflicted by Lancer's Love Spot (-15% AIM & -15% AGI for 2t).",
                turnNumber,
              });
            }
          }
          const msg = `${p.displayName}'s Diarmuid unleashed Love Spot (${debuffedCount} enemy unit(s) afflicted with -15% AIM & -15% AGI for 2t).`;
          p2Details.push(msg);
          events.push({ phase: 2, visibility: "INVOLVED_OR_LOS", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, pos: p.servantPos, detailText: msg });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_lovespot_cast`,
            recipientPlayerId: p.playerId,
            kind: "LOVE_SPOT_DEBUFF",
            message: `Love Spot activated (${debuffedCount} enemy unit(s) debuffed -15% AIM/-15% AGI 2t).`,
            turnNumber,
          });
        }
      }
    }

    // 3) Invisible Air 15 Mana/t active upkeep
    if (p.servantMaterialized && p.servantId === "artoria" && p.invisibleAirActive) {
      if (p.servantMana >= 15) {
        p.servantMana -= 15;
        const msg = `${p.displayName}'s Invisible Air upkeep (-15 Servant Mana).`;
        p2Details.push(msg);
        events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      } else {
        p.invisibleAirActive = false;
        const msg = `${p.displayName}'s Invisible Air deactivated (insufficient Mana).`;
        p2Details.push(msg);
        events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      }
    }

    // 4) Tether Range Upkeep is evaluated immediately after Phase 3 Movement (see below)

    // 5) Sprint Stamina Deduction or Regeneration
    const timeAlterFreeSteps = hasStatus(p.masterStatuses, "TIME_ALTER") ? 5 : 0;
    const adrenalineFreeSteps = hasStatus(p.masterStatuses, "ADRENALINE_RUSH") ? 3 : 0;
    const retreatFreeSteps = hasStatus(p.masterStatuses, "CALCULATED_RETREAT") ? 2 : 0;
    const sportsBoostFreeSteps = hasStatus(p.masterStatuses, "SPORTS_BOOST") ? 2 : 0;
    const sadisticChaseFreeSteps = hasActiveSadisticChase(p) ? 3 : 0;
    const mobilityFreeSteps = getMobilityGearMoveBonus(
      p.inventory?.equippedMobility,
      p.movementMode,
    );
    const mobilitySprintMult = getMobilityGearSprintMultiplier(p.inventory?.equippedMobility);
    const freeBonusSteps =
      timeAlterFreeSteps +
      adrenalineFreeSteps +
      retreatFreeSteps +
      sportsBoostFreeSteps +
      sadisticChaseFreeSteps +
      mobilityFreeSteps;
    const sprintableSteps = Math.max(0, p.pendingMovePath.length - freeBonusSteps);
    const requestedSprintCost =
      p.pendingStairTarget === null && !p.pendingTransit
        ? computeSprintStaminaCost(sprintableSteps, p.movementMode, mobilitySprintMult)
        : 0;
    const effectiveSprint =
      !restedThisTurn &&
      p.pendingSprint &&
      requestedSprintCost > 0 &&
      p.stamina >= requestedSprintCost;
    effectiveSprintByPlayer.set(p.playerId, effectiveSprint);

    if (effectiveSprint) {
      p.stamina = Math.max(0, p.stamina - requestedSprintCost);
      sprintersCount += 1;
      const msg = `${p.displayName} sprinted ${p.pendingMovePath.length}t (-${requestedSprintCost} Sta → ${p.stamina}/${p.staminaMax}).`;
      p2Details.push(msg);
      events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
    } else if (!restedThisTurn) {
      const prevSta = p.stamina;
      p.stamina = Math.min(p.staminaMax, p.stamina + STAMINA_REGEN_PER_TURN);
      if (p.stamina > prevSta) {
        const msg = `${p.displayName} recovered Stamina (+${p.stamina - prevSta} → ${p.stamina}/${p.staminaMax}).`;
        p2Details.push(msg);
        events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      }
    }

    // 6) Accelerated Leyline Mana Regeneration
    const masterLeyline = getLeylineAt(map, p.pos);
    const servantLeyline = p.servantMaterialized ? getLeylineAt(map, p.servantPos) : masterLeyline;
    let recoveredMasterMana = 0;
    let recoveredServantMana = 0;

    if (masterLeyline) {
      const prevMana = p.mana;
      p.mana = Math.min(p.manaMax, p.mana + masterLeyline.masterManaPerTurn);
      recoveredMasterMana = p.mana - prevMana;
    }
    if (servantLeyline) {
      const prevSMana = p.servantMana;
      const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
      const servantLeylineGain = !p.servantMaterialized
        ? Math.round(servantLeyline.servantManaPerTurn * transferMult)
        : servantLeyline.servantManaPerTurn;
      p.servantMana = Math.min(p.servantManaMax, p.servantMana + servantLeylineGain);
      recoveredServantMana = p.servantMana - prevSMana;
    }

    if (recoveredMasterMana > 0 || recoveredServantMana > 0) {
      const leyName = masterLeyline?.name ?? servantLeyline?.name ?? "Leyline";
      const parts: string[] = [];
      if (recoveredMasterMana > 0) parts.push(`+${recoveredMasterMana} Master Mana`);
      if (recoveredServantMana > 0) parts.push(`+${recoveredServantMana} Servant Mana`);
      const msg = `${p.displayName} absorbed ${leyName} energy (${parts.join(", ")}).`;
      p2Details.push(msg);
      events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
    }

    // 7) Bounded Field upgrade ticks & owner interior Mana regen (+5 Mana/t)
    const ownField = boundedFields.find((f) => f.ownerPlayerId === p.playerId);
    if (ownField) {
      const ownBuilding = map.buildings.find((b) => b.id === ownField.buildingId);
      if (ownField.upgradeTargetLevel !== null && !startedUpgradeFieldIds.has(ownField.id)) {
        const isInsideOwnBase = Boolean(
          ownBuilding && isPosInsideBuildingInterior(map, ownBuilding, p.pos),
        );
        if (!isInsideOwnBase) {
          const pauseMsg = `Bounded Field upgrade paused — return inside your base in Sector 0${ownField.sectorId} to continue.`;
          p2Details.push(pauseMsg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: pauseMsg });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_bf_upg_pause`,
            recipientPlayerId: p.playerId,
            kind: "BOUNDED_FIELD_BUILT",
            message: pauseMsg,
            turnNumber,
          });
        } else if (ownField.upgradeTurnsRemaining > 1) {
          ownField.upgradeTurnsRemaining -= 1;
        } else {
          const nextLv = ownField.upgradeTargetLevel;
          const nextMaxHp = getBoundedFieldMaxHp(nextLv, p.masterId);
          ownField.level = nextLv;
          ownField.hpMax = nextMaxHp;
          ownField.hp = nextMaxHp;
          ownField.upgradeTargetLevel = null;
          ownField.upgradeTurnsRemaining = 0;
          const upgMsg = `Bounded Field in Sector 0${ownField.sectorId} upgraded to Level ${nextLv} (${nextMaxHp} HP)!`;
          p2Details.push(upgMsg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: upgMsg });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_bf_upg_done`,
            recipientPlayerId: p.playerId,
            kind: "BOUNDED_FIELD_BUILT",
            message: upgMsg,
            turnNumber,
          });
        }
      }
      if (
        ownField.status === "ACTIVE" &&
        ownBuilding &&
        isPosInsideBuildingInterior(map, ownBuilding, p.pos)
      ) {
        const prevM = p.mana;
        p.mana = Math.min(p.manaMax, p.mana + BOUNDED_FIELD_OWNER_MANA_REGEN);
        if (p.mana > prevM) {
          const bfMsg = `${p.displayName} drew +${p.mana - prevM} Mana from own Bounded Field.`;
          p2Details.push(bfMsg);
          events.push({ phase: 2, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: bfMsg });
        }
      }
    }
  }

  // =========================================================================
  // PHASE 3 — Simultaneous Movement (Masters & Materialized Servants, ZoC + AGI Tiebreak)
  // =========================================================================
  interface MoveUnitCandidate {
    owner: CombatPlayerState;
    actor: CombatActorKind;
    agi: number;
    origin: GridCoord;
    fullRoute: GridCoord[];
    distanceMoved: number;
    viaStairs: boolean;
    viaTransit?: { mode: string; fromName: string; toName: string } | null;
  }

  const moveCandidates: MoveUnitCandidate[] = [];

  const findZocHolder = (
    origin: GridCoord,
    escaperPlayerId: string,
  ): CombatPlayerState | null => {
    let best: CombatPlayerState | null = null;
    let bestNormAgi = -1;
    for (const other of players) {
      if (other.playerId === escaperPlayerId || other.eliminated || !other.servantMaterialized) {
        continue;
      }
      if (other.servantPos.z !== origin.z) continue;
      const distOrtho =
        Math.abs(other.servantPos.x - origin.x) + Math.abs(other.servantPos.y - origin.y);
      if (distOrtho !== 1) continue;
      const otherNormAgi = Math.round(getPlayerServantEffective(other).effStats.agi / 10);
      if (otherNormAgi > bestNormAgi) {
        bestNormAgi = otherNormAgi;
        best = other;
      }
    }
    return best;
  };

  for (const p of players) {
    if (p.eliminated) {
      p.servantMaterialized = false;
      continue;
    }

    const ignoreZoc = hasStatus(p.masterStatuses, "CALCULATED_RETREAT");
    const masterRooted =
      (!hasStatus(p.masterStatuses, "SADISTIC_ROOT_IMMUNE") &&
        hasStatus(p.masterStatuses, "ROOTED")) ||
      Boolean(p.isSleeping);

    // Master candidate
    if (masterRooted) {
      moveCandidates.push({
        owner: p,
        actor: "MASTER",
        agi: getMasterAgiValue(p.masterId),
        origin: p.pos,
        fullRoute: [p.pos],
        distanceMoved: 0,
        viaStairs: false,
      });
    } else {
      const stair = p.pendingStairTarget
        ? getNearbyStairDestination(map, p.pos.x, p.pos.y, p.pos.z)
        : undefined;

      const stairMatch = Boolean(
        stair &&
          p.pendingStairTarget &&
          stair.to.x === p.pendingStairTarget.x &&
          stair.to.y === p.pendingStairTarget.y &&
          stair.to.z === p.pendingStairTarget.z,
      );

      const effectiveSprint = effectiveSprintByPlayer.get(p.playerId) ?? false;
      const mobilitySprintMult = getMobilityGearSprintMultiplier(p.inventory?.equippedMobility);
      let maxMasterSteps = effectiveSprint
        ? getAffordableSprintSteps(p.movementMode, p.stamina, mobilitySprintMult)
        : getMasterMoveBudget(p.movementMode, false);
      if (hasStatus(p.masterStatuses, "TIME_ALTER")) maxMasterSteps += 5;
      if (hasStatus(p.masterStatuses, "ADRENALINE_RUSH")) maxMasterSteps += 3;
      if (hasStatus(p.masterStatuses, "SPORTS_BOOST")) maxMasterSteps += 2;
      if (hasActiveSadisticChase(p)) maxMasterSteps += 3;
      maxMasterSteps += getMobilityGearMoveBonus(p.inventory?.equippedMobility, p.movementMode);
      if (ignoreZoc) maxMasterSteps += 2;

      let viaTransit: { mode: string; fromName: string; toName: string } | null = null;
      let transitDestination: GridCoord | null = null;

      if (p.pendingTransit) {
        if (!canUsePublicTransit(timeInfo.phase)) {
          const msg = `${p.displayName} could not board ${p.pendingTransit.mode}: Public Transit is closed at Night.`;
          p3Details.push(msg);
          events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else {
          const fromStation = getNearbyTransitStation(map, p.pos);
          const toStation = getTransitStationById(map, p.pendingTransit.toStationId);
          if (
            fromStation &&
            toStation &&
            fromStation.id === p.pendingTransit.fromStationId &&
            fromStation.connectedStationIds.includes(toStation.id)
          ) {
            viaTransit = {
              mode: fromStation.mode,
              fromName: fromStation.name,
              toName: toStation.name,
            };
            transitDestination = { ...toStation.pos };
          }
        }
      }

      const ownUpgradingField = boundedFields.find(
        (f) => f.ownerPlayerId === p.playerId && f.upgradeTargetLevel !== null,
      );
      const ownUpgradingBuilding = ownUpgradingField
        ? map.buildings.find((b) => b.id === ownUpgradingField.buildingId)
        : undefined;
      const blockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
      if (ownUpgradingBuilding) {
        for (const door of ownUpgradingBuilding.doors) {
          blockedDoors.add(tileKey(door.x, door.y, 0));
        }
        if (transitDestination) {
          transitDestination = null;
          viaTransit = null;
        }
      }
      const allowedStairMatch =
        stairMatch &&
        (!ownUpgradingBuilding ||
          (stair !== undefined && isPosInsideBuildingInterior(map, ownUpgradingBuilding, stair.to)));
      const validMasterPath =
        allowedStairMatch || transitDestination
          ? []
          : validateMovePath(map, p.pos, p.pendingMovePath, maxMasterSteps, {
                blockedTiles: blockedDoors,
              })
            ? p.pendingMovePath
            : [];

      let intendedRoute = transitDestination
        ? [p.pos, transitDestination]
        : allowedStairMatch && stair
          ? [p.pos, stair.to]
          : [p.pos, ...validMasterPath];
      let intendedDist = transitDestination || allowedStairMatch ? 1 : validMasterPath.length;
      let viaStairs = allowedStairMatch && !transitDestination;

      const masterHolder = findZocHolder(p.pos, p.playerId);
      if (!masterHolder) {
        p.masterZocAttempts = 0;
      } else if (intendedDist > 0) {
        if (ignoreZoc) {
          p.masterZocAttempts = 0;
          const msg = `${p.displayName} escaped ZoC automatically (Calculated Retreat).`;
          p3Details.push(msg);
          events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
        } else {
          const escaperNormAgi = clamp(getPlayerMasterEffective(p).effStats.agi, 1, 100);
          const holderNormAgi = Math.round(
            getPlayerServantEffective(masterHolder).effStats.agi / 10,
          );
          const attempts = p.masterZocAttempts ?? 0;
          const escapeChance = clamp(
            50 + (escaperNormAgi - holderNormAgi) + attempts * 15,
            5,
            98,
          );
          const roll =
            rngMode === "FORCE_HIT" || rngMode === "FORCE_CRIT"
              ? 1
              : rngMode === "FORCE_MISS"
                ? 100
                : Math.floor(rng() * 100) + 1;

          if (roll < escapeChance) {
            p.masterZocAttempts = 0;
            const msg = `${p.displayName} escaped ZoC! (AGI ${escaperNormAgi} vs ${holderNormAgi}, roll ${roll} < ${escapeChance}%).`;
            p3Details.push(msg);
            events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_zoc_ok`,
              recipientPlayerId: p.playerId,
              kind: "ZOC_ESCAPED",
              message: `Escaped Zone of Control! (roll ${roll} < ${escapeChance}%).`,
              turnNumber,
            });
          } else {
            p.masterZocAttempts = attempts + 1;
            intendedRoute = [p.pos];
            intendedDist = 0;
            viaStairs = false;
            viaTransit = null;
            const msg = `${p.displayName} locked in ZoC! (AGI ${escaperNormAgi} vs ${holderNormAgi}, roll ${roll} ≥ ${escapeChance}% · next +15%).`;
            p3Details.push(msg);
            events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
            personalAlerts.push({
              id: `alert_${turnNumber}_${p.playerId}_zoc_lock`,
              recipientPlayerId: p.playerId,
              kind: "ZOC_LOCKED",
              message: `Locked in ZoC! AGI escape failed (roll ${roll} ≥ ${escapeChance}% · next attempt +15%).`,
              turnNumber,
            });
          }
        }
      }

      moveCandidates.push({
        owner: p,
        actor: "MASTER",
        agi: clamp(getPlayerMasterEffective(p).effStats.agi, 1, 100),
        origin: p.pos,
        fullRoute: intendedRoute,
        distanceMoved: intendedDist,
        viaStairs,
        viaTransit,
      });
    }

    // Materialized Servant candidate
    if (p.servantMaterialized) {
      const { sDef, effStats: servantEffStats } = getPlayerServantEffective(p);
      const servantRooted = hasStatus(p.servantStatuses, "ROOTED") || Boolean(p.isSleeping);
      const srvStair = p.pendingServantStairTarget
        ? getNearbyStairDestination(map, p.servantPos.x, p.servantPos.y, p.servantPos.z)
        : undefined;

      const srvStairMatch = Boolean(
        !servantRooted &&
          srvStair &&
          p.pendingServantStairTarget &&
          srvStair.to.x === p.pendingServantStairTarget.x &&
          srvStair.to.y === p.pendingServantStairTarget.y &&
          srvStair.to.z === p.pendingServantStairTarget.z,
      );

      const maxServantSteps =
        getServantMoveBudget(sDef.mov, p.movementMode) +
        (hasStatus(p.servantStatuses, "TACTICAL_PLAN") ? 2 : 0);

      const blockedDoorsForServant = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
      const validServantPath =
        !servantRooted &&
        !srvStairMatch &&
        validateMovePath(map, p.servantPos, p.pendingServantMovePath, maxServantSteps, {
          blockedTiles: blockedDoorsForServant,
        })
          ? p.pendingServantMovePath
          : [];

      let intendedRoute =
        srvStairMatch && srvStair ? [p.servantPos, srvStair.to] : [p.servantPos, ...validServantPath];
      let intendedDist = srvStairMatch ? 1 : validServantPath.length;
      let viaStairs = srvStairMatch;

      const srvHolder = findZocHolder(p.servantPos, p.playerId);
      if (!srvHolder) {
        p.servantZocAttempts = 0;
      } else if (intendedDist > 0) {
        const escaperNormAgi = Math.round(servantEffStats.agi / 10);
        const holderNormAgi = Math.round(getPlayerServantEffective(srvHolder).effStats.agi / 10);
        const attempts = p.servantZocAttempts ?? 0;
        const escapeChance = clamp(
          50 + (escaperNormAgi - holderNormAgi) + attempts * 15,
          5,
          98,
        );
        const roll =
          rngMode === "FORCE_HIT" || rngMode === "FORCE_CRIT"
            ? 1
            : rngMode === "FORCE_MISS"
              ? 100
              : Math.floor(rng() * 100) + 1;

        if (roll < escapeChance) {
          p.servantZocAttempts = 0;
          const msg = `${p.displayName}'s ${sDef.servantClass} escaped ZoC! (AGI ${escaperNormAgi} vs ${holderNormAgi}, roll ${roll} < ${escapeChance}%).`;
          p3Details.push(msg);
          events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_srv_zoc_ok`,
            recipientPlayerId: p.playerId,
            kind: "ZOC_ESCAPED",
            message: `${sDef.trueName} escaped ZoC! (roll ${roll} < ${escapeChance}%).`,
            turnNumber,
          });
        } else {
          p.servantZocAttempts = attempts + 1;
          intendedRoute = [p.servantPos];
          intendedDist = 0;
          viaStairs = false;
          const msg = `${p.displayName}'s ${sDef.servantClass} locked in ZoC! (AGI ${escaperNormAgi} vs ${holderNormAgi}, roll ${roll} ≥ ${escapeChance}% · next +15%).`;
          p3Details.push(msg);
          events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
          personalAlerts.push({
            id: `alert_${turnNumber}_${p.playerId}_srv_zoc_lock`,
            recipientPlayerId: p.playerId,
            kind: "ZOC_LOCKED",
            message: `${sDef.trueName} locked in ZoC! AGI escape failed (roll ${roll} ≥ ${escapeChance}% · next +15%).`,
            turnNumber,
          });
        }
      }

      moveCandidates.push({
        owner: p,
        actor: "SERVANT",
        agi: Math.round(servantEffStats.agi / 10) + 100, // Servants break ties above Masters cleanly
        origin: p.servantPos,
        fullRoute: intendedRoute,
        distanceMoved: intendedDist,
        viaStairs,
      });
    }
  }

  moveCandidates.sort((a, b) => {
    if (b.agi !== a.agi) return b.agi - a.agi;
    const aEye = a.actor === "SERVANT" && isDiarmuidEyeOfTheMindActive(a.owner);
    const bEye = b.actor === "SERVANT" && isDiarmuidEyeOfTheMindActive(b.owner);
    if (aEye !== bEye) return aEye ? -1 : 1;
    if (a.distanceMoved !== b.distanceMoved) return a.distanceMoved - b.distanceMoved;
    return `${a.owner.playerId}:${a.actor}`.localeCompare(`${b.owner.playerId}:${b.actor}`);
  });

  const claimedByKey = new Map<string, MoveUnitCandidate>();
  const executedMasterPathByPlayer = new Map<string, GridCoord[]>();
  const executedServantPathByPlayer = new Map<string, GridCoord[]>();
  let collisionCount = 0;

  for (const cand of moveCandidates) {
    const intendedDest = cand.fullRoute[cand.fullRoute.length - 1];
    let chosenIdx = -1;
    for (let i = cand.fullRoute.length - 1; i >= 0; i--) {
      const step = cand.fullRoute[i];
      if (!claimedByKey.has(tileKey(step.x, step.y, step.z))) {
        chosenIdx = i;
        break;
      }
    }

    let finalPos = chosenIdx >= 0 ? cand.fullRoute[chosenIdx] : cand.origin;
    if (cand.viaTransit && chosenIdx < cand.fullRoute.length - 1) {
      // Allow multiple passengers to disembark at adjacent platform/stop tiles within radius 2
      let disembarkSpot: GridCoord | null = null;
      for (let r = 1; r <= 2 && !disembarkSpot; r++) {
        for (let dy = -r; dy <= r && !disembarkSpot; dy++) {
          for (let dx = -r; dx <= r && !disembarkSpot; dx++) {
            const nx = intendedDest.x + dx;
            const ny = intendedDest.y + dy;
            if (
              isTileWalkable(map, nx, ny, intendedDest.z) &&
              !claimedByKey.has(tileKey(nx, ny, intendedDest.z))
            ) {
              disembarkSpot = { x: nx, y: ny, z: intendedDest.z };
            }
          }
        }
      }
      if (disembarkSpot) {
        finalPos = disembarkSpot;
        chosenIdx = cand.fullRoute.length - 1;
      }
    }
    if (chosenIdx < 0) {
      for (const [dx, dy] of ORTHO_DIRS) {
        const nx = cand.origin.x + dx;
        const ny = cand.origin.y + dy;
        if (
          isTileWalkable(map, nx, ny, cand.origin.z) &&
          !claimedByKey.has(tileKey(nx, ny, cand.origin.z))
        ) {
          finalPos = { x: nx, y: ny, z: cand.origin.z };
          break;
        }
      }
    }

    claimedByKey.set(tileKey(finalPos.x, finalPos.y, finalPos.z), cand);
    const actualDist =
      finalPos.z !== cand.origin.z ? 1 : Math.max(0, chosenIdx);

    if (cand.actor === "MASTER") {
      executedMasterPathByPlayer.set(
        cand.owner.playerId,
        cand.fullRoute.slice(0, Math.max(0, chosenIdx) + 1),
      );
    } else {
      executedServantPathByPlayer.set(
        cand.owner.playerId,
        cand.fullRoute.slice(0, Math.max(0, chosenIdx) + 1),
      );
    }

    if (cand.actor === "MASTER") {
      if (actualDist > 0 && hasStatus(cand.owner.masterStatuses, "SNIPER_PERCH")) {
        removeStatus(cand.owner.masterStatuses, "SNIPER_PERCH");
      }
      if (!cand.viaTransit && chosenIdx > 0 && !hasStatus(cand.owner.masterStatuses, "OPTICAL_CLOAK")) {
        const trailIndex = playerSlotMap.get(cand.owner.playerId) ?? 1;
        const colorHex = getFootprintTrailColor(trailIndex);
        const kiritsuguStealth =
          cand.owner.masterId === "kiritsugu" && timeInfo.phase === "NIGHT";
        for (let i = 1; i <= chosenIdx; i++) {
          if (kiritsuguStealth && i % 2 === 1) continue;
          const prev = cand.fullRoute[i - 1] ?? cand.origin;
          const curr = cand.fullRoute[i];
          if (!curr) continue;
          const dirX = Math.sign(curr.x - prev.x);
          const dirY = Math.sign(curr.y - prev.y);
          const existingIdx = footprints.findIndex(
            (f) =>
              f.ownerPlayerId === cand.owner.playerId &&
              f.pos.x === curr.x &&
              f.pos.y === curr.y &&
              f.pos.z === curr.z,
          );
          const mark: AuthoritativeFootprintMark = {
            ownerPlayerId: cand.owner.playerId,
            trailIndex,
            colorHex,
            pos: { ...curr },
            dirX,
            dirY,
            turnNumber,
          };
          if (existingIdx >= 0) footprints[existingIdx] = mark;
          else footprints.push(mark);
        }
      }
      cand.owner.pos = finalPos;
      cand.owner.lastMoveDistance = actualDist;
      cand.owner.sprintedLastTurn =
        effectiveSprintByPlayer.get(cand.owner.playerId) ?? false;
      if (!cand.owner.servantMaterialized) {
        cand.owner.servantPos = { ...finalPos };
      }
    } else {
      cand.owner.servantPos = finalPos;
    }

    if (chosenIdx >= 0 && chosenIdx < cand.fullRoute.length - 1) {
      collisionCount += 1;
      const blocker = claimedByKey.get(
        tileKey(intendedDest.x, intendedDest.y, intendedDest.z),
      );
      p3Details.push(
        `Collision at (${intendedDest.x},${intendedDest.y},z=${intendedDest.z}): ${blocker ? blocker.owner.displayName : "Priority unit"} held tile; ${cand.owner.displayName}'s ${cand.actor.toLowerCase()} stopped at (${finalPos.x},${finalPos.y},z=${finalPos.z}).`,
      );
      events.push({
        phase: 3,
        visibility: "INVOLVED_OR_LOS",
        kind: "COLLISION",
        actorPlayerId: cand.owner.playerId,
        actorKind: cand.actor,
        targetPlayerId: blocker?.owner.playerId,
        targetKind: blocker?.actor,
        pos: finalPos,
        targetPos: intendedDest,
      });
    } else if (actualDist > 0) {
      if (cand.viaTransit) {
        const tMsg = `${cand.owner.displayName} rode ${cand.viaTransit.mode}: ${cand.viaTransit.fromName} → ${cand.viaTransit.toName} (0 Mana, 1t).`;
        p3Details.push(tMsg);
        events.push({
          phase: 3,
          visibility: "PRIVATE_ACTOR",
          kind: "RAW_PRIVATE",
          actorPlayerId: cand.owner.playerId,
          detailText: tMsg,
        });
      } else {
        const label =
          cand.actor === "MASTER"
            ? cand.owner.displayName
            : `${cand.owner.displayName}'s ${getServantDef(cand.owner.servantId).servantClass}`;
        p3Details.push(
          cand.viaStairs
            ? `${label} used stairs to (${finalPos.x},${finalPos.y},z=${finalPos.z}).`
            : `${label} moved ${actualDist}t to (${finalPos.x},${finalPos.y},z=${finalPos.z}).`,
        );
        events.push({
          phase: 3,
          visibility: "INVOLVED_OR_LOS",
          kind: "MOVE_UNIT",
          actorPlayerId: cand.owner.playerId,
          actorKind: cand.actor,
          pos: finalPos,
          extraNote: cand.viaStairs ? "used stairs" : `moved ${actualDist}t`,
        });
      }
    }
  }

  for (const tracker of footprintTrackersThisTurn) {
    const trackerPlayer = byId.get(tracker.playerId);
    if (!trackerPlayer || trackerPlayer.eliminated) continue;
    const blockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, tracker.playerId);
    const visibleMarks = footprints.filter(
      (fp) =>
        hasLineOfSight(map, trackerPlayer.pos, fp.pos, blockedDoors, activeSmokeTiles).visible,
    );
    const distinctTrails = new Set(visibleMarks.map((fp) => fp.trailIndex)).size;
    const msg =
      visibleMarks.length > 0
        ? `Search Footprints succeeded (1d100: ${tracker.roll} < ${tracker.threshold}): Revealed ${visibleMarks.length} footprint mark(s) from ${distinctTrails} trail(s) inside your LOS until next turn.`
        : `Search Footprints succeeded (1d100: ${tracker.roll} < ${tracker.threshold}): No footprints inside your current LOS.`;
    p2Details.push(msg);
    events.push({
      phase: 2,
      visibility: "PRIVATE_ACTOR",
      kind: "RAW_PRIVATE",
      actorPlayerId: tracker.playerId,
      detailText: msg,
    });
    personalAlerts.push({
      id: `alert_${turnNumber}_${tracker.playerId}_footprints`,
      recipientPlayerId: tracker.playerId,
      kind: "FOOTPRINTS_RESULT",
      message: msg,
      turnNumber,
    });
  }

  for (const strike of deferredEnkiduStrikes) {
    const strikeRes = resolveEnkiduStrike(
      strike.attacker,
      strike.targetOwner,
      strike.targetKind,
      3,
      p3Details,
      true,
    );
    const spec = getSkillExecutionSpec(strike.attacker.servantId, "SERVANT", "SKILL_2");
    const tPos =
      strike.targetKind === "MASTER" ? strike.targetOwner.pos : strike.targetOwner.servantPos;
    reactionResolutions.push({
      id: nextReactionId(),
      turnNumber,
      kind: "ENKIDU_AGI_PASS",
      attackerPlayerId: strike.attacker.playerId,
      attackerKind: "SERVANT",
      targetPlayerId: strike.targetOwner.playerId,
      targetKind: strike.targetKind,
      skillLabel: spec.name,
      redactedSkillLabel: getRedactedSkillLabel("SERVANT", "SKILL_2", false),
      roll: strike.roll,
      targetAgiThreshold: strike.threshold,
      passed: true,
      hit: strikeRes?.hit ?? false,
      damage: strikeRes?.damage ?? 0,
      crit: strikeRes?.crit ?? false,
    });
    events.push({
      phase: 3,
      visibility: "INVOLVED_OR_LOS",
      kind: "REACTION_CHECK",
      reactionKind: "ENKIDU_AGI_PASS",
      actorPlayerId: strike.attacker.playerId,
      actorKind: "SERVANT",
      targetPlayerId: strike.targetOwner.playerId,
      targetKind: strike.targetKind,
      pos: strike.attacker.servantPos,
      targetPos: tPos,
      skillLabel: spec.name,
      redactedSkillLabel: getRedactedSkillLabel("SERVANT", "SKILL_2", false),
      roll: strike.roll,
      threshold: strike.threshold,
      passed: true,
      damage: strikeRes?.damage ?? 0,
      crit: strikeRes?.crit ?? false,
    });
  }

  // Trigger Arcane Mines, Venom Caltrops & Portable Arcane Alarms against post-movement enemy units
  if (
    traps.some(
      (t) => t.kind === "ARCANE_MINE" || t.kind === "ARCANE_ALARM" || t.kind === "VENOM_CALTROPS",
    )
  ) {
    const remainingTraps: MapTrap[] = [];
    for (const trap of traps) {
      if (trap.kind === "C4") {
        remainingTraps.push(trap);
        continue;
      }
      const owner = byId.get(trap.ownerPlayerId);
      const ownerBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, trap.ownerPlayerId);
      const triggeredTargets: Array<{ enemy: CombatPlayerState; kind: CombatActorKind; pos: GridCoord }> = [];

      for (const other of players) {
        if (other.playerId === trap.ownerPlayerId || other.eliminated) continue;
        const unitChecks: Array<{ kind: CombatActorKind; pos: GridCoord }> = [
          { kind: "MASTER", pos: other.pos },
        ];
        if (other.servantMaterialized) {
          unitChecks.push({ kind: "SERVANT", pos: other.servantPos });
        }
        for (const u of unitChecks) {
          if (
            u.pos.z === trap.pos.z &&
            Math.abs(u.pos.x - trap.pos.x) <= 1 &&
            Math.abs(u.pos.y - trap.pos.y) <= 1 &&
            !isInsideChurchBuilding(map, u.pos) &&
            !isUnitProtectedByBoundedField(boundedFields, trap.ownerPlayerId, trap.pos, u.pos) &&
            hasUnobstructedRay(map, trap.pos, u.pos, ownerBlockedDoors, activeSmokeTiles)
          ) {
            triggeredTargets.push({ enemy: other, kind: u.kind, pos: u.pos });
          }
        }
      }

      if (triggeredTargets.length === 0) {
        remainingTraps.push(trap);
        continue;
      }

      if (trap.kind === "ARCANE_MINE") {
        if (owner) {
          applyTrapOrSkillAreaDamage(
            owner,
            "MASTER",
            trap.pos,
            1,
            65,
            "MAGICAL",
            1,
            "Arcane Mine",
            0.5,
          );
        }
        for (const hit of triggeredTargets) {
          addOrRefreshStatus(
            hit.kind === "MASTER" ? hit.enemy.masterStatuses : hit.enemy.servantStatuses,
            "ROOTED",
            2,
          );
        }
        const mineMsg = `Arcane Mine triggered at (${trap.pos.x},${trap.pos.y},z=${trap.pos.z}) — 65 Magic Dmg + Rooted!`;
        p3Details.push(mineMsg);
        if (owner) {
          personalAlerts.push({
            id: `alert_${turnNumber}_${owner.playerId}_mine_hit_${trap.id}`,
            recipientPlayerId: owner.playerId,
            kind: "ITEM_USED",
            message: mineMsg,
            turnNumber,
          });
        }
      } else if (trap.kind === "VENOM_CALTROPS") {
        if (owner) {
          applyTrapOrSkillAreaDamage(
            owner,
            "MASTER",
            trap.pos,
            1,
            30,
            "PHYSICAL",
            0.5,
            "Venom Caltrops",
            0.5,
          );
        }
        for (const hit of triggeredTargets) {
          const statuses =
            hit.kind === "MASTER" ? hit.enemy.masterStatuses : hit.enemy.servantStatuses;
          addOrRefreshStatus(statuses, "ROOTED", 2);
          addOrRefreshStatus(statuses, "POISONED", 3);
        }
        const caltropMsg = `Venom Caltrops triggered at (${trap.pos.x},${trap.pos.y},z=${trap.pos.z}) — 30 Physical Dmg + Rooted 2t + Poisoned 3t!`;
        p3Details.push(caltropMsg);
        if (owner) {
          personalAlerts.push({
            id: `alert_${turnNumber}_${owner.playerId}_caltrop_hit_${trap.id}`,
            recipientPlayerId: owner.playerId,
            kind: "ITEM_USED",
            message: caltropMsg,
            turnNumber,
          });
        }
      } else if (trap.kind === "ARCANE_ALARM") {
        const sec = getSectorAt(map, trap.pos.x, trap.pos.y);
        const alarmMsg = `Portable Arcane Alarm triggered in ${sec?.name ?? "Sector"} (${trap.pos.x},${trap.pos.y},z=${trap.pos.z})!`;
        p3Details.push(alarmMsg);
        if (owner) {
          personalAlerts.push({
            id: `alert_${turnNumber}_${owner.playerId}_alarm_${trap.id}`,
            recipientPlayerId: owner.playerId,
            kind: "ARCANE_ALARM_TRIGGERED",
            message: alarmMsg,
            turnNumber,
          });
          events.push({
            phase: 3,
            visibility: "PRIVATE_ACTOR",
            kind: "RAW_PRIVATE",
            actorPlayerId: owner.playerId,
            detailText: alarmMsg,
          });
        }
      }
    }
    traps = remainingTraps;
  }

  // Post-Movement Tether Range Upkeep (evaluates final distance immediately after movement)
  for (const p of players) {
    if (p.eliminated || !p.servantMaterialized) continue;
    const sDef = getServantDef(p.servantId);
    const tetherDist = Math.hypot(p.servantPos.x - p.pos.x, p.servantPos.y - p.pos.y);
    const tetherCost = computeTetherUpkeepForServant(p.servantId, tetherDist, sDef.tetherRange);
    if (tetherCost <= 0) continue;
    const transferMult = getMasterManaTransferMultiplier(p.masterStatuses);
    const masterTetherCost = Math.round(tetherCost / transferMult);
    if (p.servantMana >= tetherCost) {
      p.servantMana -= tetherCost;
      const msg = `${p.displayName}'s Servant exceeded Tether (${Math.round(tetherDist)}/${sDef.tetherRange}t): -${tetherCost} Servant Mana.`;
      p3Details.push(msg);
      events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_tether_srv`,
        recipientPlayerId: p.playerId,
        kind: "MANA_UPKEEP",
        message: msg,
        turnNumber,
      });
    } else if (p.mana >= masterTetherCost) {
      p.mana -= masterTetherCost;
      const msg = `${p.displayName} paid Tether upkeep (-${masterTetherCost} Master Mana${transferMult < 1 ? " [Seal Broken 2×]" : ""}).`;
      p3Details.push(msg);
      events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_tether_mst`,
        recipientPlayerId: p.playerId,
        kind: "MANA_UPKEEP",
        message: msg,
        turnNumber,
      });
    } else {
      p.servantMaterialized = false;
      p.servantPos = { ...p.pos };
      const msg = `${p.displayName}'s Servant returned to Spirit Form (out of Tether Mana).`;
      p3Details.push(msg);
      events.push({ phase: 3, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: p.playerId, detailText: msg });
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_tether_drop`,
        recipientPlayerId: p.playerId,
        kind: "MANA_UPKEEP",
        message: msg,
        turnNumber,
      });
    }
  }

  // Trigger persistent Scorched Ground hazards from previous turns' Jewel Burst (Fire)
  if (scorchedZones.length > 0) {
    for (const zone of scorchedZones) {
      if (zone.turnsRemaining <= 0) continue;
      const owner = byId.get(zone.ownerPlayerId) ?? null;
      for (const other of players) {
        if (other.playerId === zone.ownerPlayerId || other.eliminated) continue;
        const unitChecks: Array<{ kind: CombatActorKind; pos: GridCoord }> = [
          { kind: "MASTER", pos: other.pos },
        ];
        if (other.servantMaterialized) {
          unitChecks.push({ kind: "SERVANT", pos: other.servantPos });
        }
        for (const u of unitChecks) {
          if (
            u.pos.z !== zone.center.z ||
            Math.abs(u.pos.x - zone.center.x) > zone.radius ||
            Math.abs(u.pos.y - zone.center.y) > zone.radius ||
            isInsideChurchBuilding(map, u.pos)
          ) {
            continue;
          }
          const { derived: tMstDerived } = getPlayerMasterEffective(other);
          const { derived: tSrvDerived } = getPlayerServantEffective(other);
          const endRed =
            u.kind === "MASTER"
              ? tMstDerived.endDamageReduction
              : tSrvDerived.endDamageReduction;
          let otherRed = getMasterDamageReduction(other, u.kind);
          if (u.kind === "SERVANT" && other.servantId === "artoria") otherRed += 30;
          if (u.kind === "SERVANT" && hasStatus(other.servantStatuses, "GOLDEN_ARMOR")) {
            otherRed += 35;
          }
          const burnDmg = computeFinalDamage({
            rawDamage: zone.burnDamage,
            critMult: 1,
            entityMult: 1,
            targetEndReductionPct: endRed,
            otherReductionsPct: otherRed,
          });
          if (u.kind === "MASTER") {
            applyMasterIncomingDamage(other, burnDmg, false, "Scorched Ground", p3Details);
            wakeFromSleepOnAmbush(other, burnDmg, "Scorched Ground");
            if (other.hp <= 0) recordElimination(other, owner);
          } else {
            const res = applyShieldAndHpDamage(other.servantHp, other.servantShield, burnDmg);
            other.servantHp = res.nextHp;
            other.servantShield = res.nextShield;
            other.servantBarrierShield = Math.max(
              0,
              (other.servantBarrierShield ?? 0) - res.absorbed,
            );
            wakeFromSleepOnAmbush(other, burnDmg, "Scorched Ground");
            if (other.servantHp <= 0) recordElimination(other, owner);
          }
          const bMsg = `${other.displayName}'s ${u.kind.toLowerCase()} took ${burnDmg} burn damage from Scorched Ground!`;
          p3Details.push(bMsg);
          personalAlerts.push({
            id: `alert_${turnNumber}_${other.playerId}_scorch_${zone.id}_${u.kind}`,
            recipientPlayerId: other.playerId,
            kind: "ITEM_USED",
            message: bMsg,
            turnNumber,
          });
        }
      }
    }
  }

  // Mercury Sensor Sweep (detects Units with Mana / Magic Circuits within radius 3; ignores Ryuunosuke's Profane Mind & NPCs)
  if (mercurySensors.length > 0) {
    for (const sensor of mercurySensors) {
      const owner = byId.get(sensor.ownerPlayerId);
      if (!owner || owner.eliminated) continue;
      for (const other of players) {
        if (other.playerId === sensor.ownerPlayerId || other.eliminated) continue;
        if (!isImmuneToMagicSensors(other.masterId)) {
          const masterSteps = executedMasterPathByPlayer.get(other.playerId) ?? [other.pos];
          const hitTile = masterSteps.find(
            (pt) =>
              pt.z === sensor.pos.z &&
              Math.hypot(pt.x - sensor.pos.x, pt.y - sensor.pos.y) <= sensor.radius + 0.5,
          );
          if (hitTile) {
            const existingIdx = mercurySensorDetections.findIndex(
              (d) =>
                d.ownerPlayerId === sensor.ownerPlayerId &&
                d.targetPlayerId === other.playerId &&
                d.targetKind === "MASTER",
            );
            const rec: MercurySensorDetection = {
              ownerPlayerId: sensor.ownerPlayerId,
              targetPlayerId: other.playerId,
              targetKind: "MASTER",
              pos: { ...other.pos },
              sensorId: sensor.id,
              expiresAfterTurn: turnNumber + 1,
            };
            if (existingIdx >= 0) mercurySensorDetections[existingIdx] = rec;
            else mercurySensorDetections.push(rec);

            const mMsg = `Mercury Sensor detected Magic Circuits near (${other.pos.x},${other.pos.y},z=${other.pos.z}) — Mage revealed (NPC disguise broken)!`;
            p3Details.push(`${owner.displayName}: ${mMsg}`);
            events.push({
              phase: 3,
              visibility: "PRIVATE_ACTOR",
              kind: "RAW_PRIVATE",
              actorPlayerId: owner.playerId,
              detailText: mMsg,
            });
            personalAlerts.push({
              id: `alert_${turnNumber}_${owner.playerId}_msensor_${other.playerId}_m`,
              recipientPlayerId: owner.playerId,
              kind: "MERCURY_SENSOR_ALERT",
              message: mMsg,
              turnNumber,
            });
          }
        }
        if (other.servantMaterialized) {
          const srvSteps = executedServantPathByPlayer.get(other.playerId) ?? [other.servantPos];
          const hitSrv = srvSteps.find(
            (pt) =>
              pt.z === sensor.pos.z &&
              Math.hypot(pt.x - sensor.pos.x, pt.y - sensor.pos.y) <= sensor.radius + 0.5,
          );
          if (hitSrv) {
            const existingIdx = mercurySensorDetections.findIndex(
              (d) =>
                d.ownerPlayerId === sensor.ownerPlayerId &&
                d.targetPlayerId === other.playerId &&
                d.targetKind === "SERVANT",
            );
            const rec: MercurySensorDetection = {
              ownerPlayerId: sensor.ownerPlayerId,
              targetPlayerId: other.playerId,
              targetKind: "SERVANT",
              pos: { ...other.servantPos },
              sensorId: sensor.id,
              expiresAfterTurn: turnNumber + 1,
            };
            if (existingIdx >= 0) mercurySensorDetections[existingIdx] = rec;
            else mercurySensorDetections.push(rec);

            const sMsg = `Mercury Sensor detected a Servant's magical signature near (${other.servantPos.x},${other.servantPos.y},z=${other.servantPos.z})!`;
            p3Details.push(`${owner.displayName}: ${sMsg}`);
            events.push({
              phase: 3,
              visibility: "PRIVATE_ACTOR",
              kind: "RAW_PRIVATE",
              actorPlayerId: owner.playerId,
              detailText: sMsg,
            });
            personalAlerts.push({
              id: `alert_${turnNumber}_${owner.playerId}_msensor_${other.playerId}_s`,
              recipientPlayerId: owner.playerId,
              kind: "MERCURY_SENSOR_ALERT",
              message: sMsg,
              turnNumber,
            });
          }
        }
      }
    }
  }

  // Trail of Terror False Sensor Interference (triggers rival Mercury Sensors in affected Sector for 3t)
  if (trailOfTerrorZones.length > 0 && mercurySensors.length > 0) {
    const pingedSensors = new Set<string>();
    for (const zone of trailOfTerrorZones) {
      if (zone.turnsRemaining <= 0) continue;
      for (const sensor of mercurySensors) {
        if (sensor.ownerPlayerId === zone.ownerPlayerId || pingedSensors.has(sensor.id)) continue;
        const sensorSector = getSectorAt(map, sensor.pos.x, sensor.pos.y)?.id;
        if (sensorSector !== zone.sectorId) continue;
        const owner = byId.get(sensor.ownerPlayerId);
        if (!owner || owner.eliminated) continue;
        pingedSensors.add(sensor.id);
        const ryuOwner = byId.get(zone.ownerPlayerId);
        const rCeil = Math.ceil(sensor.radius);
        const decoyCandidates: GridCoord[] = [];
        for (let dy = -rCeil; dy <= rCeil; dy++) {
          for (let dx = -rCeil; dx <= rCeil; dx++) {
            if (Math.hypot(dx, dy) > sensor.radius + 0.5) continue;
            const tx = sensor.pos.x + dx;
            const ty = sensor.pos.y + dy;
            if (!isTileWalkable(map, tx, ty, sensor.pos.z)) continue;
            const notZonePos = tx !== zone.pos.x || ty !== zone.pos.y;
            const farFromRyu =
              !ryuOwner || Math.hypot(tx - ryuOwner.pos.x, ty - ryuOwner.pos.y) >= 2;
            if (notZonePos && farFromRyu) {
              decoyCandidates.push({ x: tx, y: ty, z: sensor.pos.z });
            }
          }
        }
        if (decoyCandidates.length === 0) {
          for (let dy = -rCeil; dy <= rCeil; dy++) {
            for (let dx = -rCeil; dx <= rCeil; dx++) {
              if (Math.hypot(dx, dy) > sensor.radius + 0.5) continue;
              const tx = sensor.pos.x + dx;
              const ty = sensor.pos.y + dy;
              if (!isTileWalkable(map, tx, ty, sensor.pos.z)) continue;
              if (
                (tx !== zone.pos.x || ty !== zone.pos.y) &&
                (!ryuOwner || tx !== ryuOwner.pos.x || ty !== ryuOwner.pos.y)
              ) {
                decoyCandidates.push({ x: tx, y: ty, z: sensor.pos.z });
              }
            }
          }
        }
        const decoyPos =
          decoyCandidates.length > 0
            ? decoyCandidates[Math.floor(rng() * decoyCandidates.length) % decoyCandidates.length]
            : { ...sensor.pos };
        const fMsg = `Mercury Sensor in Sector 0${zone.sectorId} spiked with chaotic ambient disturbances — unidentifiable decoy trace near (${decoyPos.x},${decoyPos.y},z=${decoyPos.z})!`;
        p3Details.push(`${owner.displayName}: ${fMsg}`);
        events.push({
          phase: 3,
          visibility: "PRIVATE_ACTOR",
          kind: "RAW_PRIVATE",
          actorPlayerId: owner.playerId,
          detailText: fMsg,
        });
        personalAlerts.push({
          id: `alert_${turnNumber}_${owner.playerId}_terror_sensor_${sensor.id}`,
          recipientPlayerId: owner.playerId,
          kind: "MERCURY_SENSOR_ALERT",
          message: fMsg,
          turnNumber,
        });
      }
    }
  }

  // Spy Swarm Movement, Tailing & Sector Bounds (Kariya Matou SKILL_1)
  if (spySwarms.length > 0) {
    const survivingSwarms: SpySwarmRecord[] = [];
    for (const swarm of spySwarms) {
      const owner = byId.get(swarm.ownerPlayerId);
      if (!owner || owner.eliminated) continue;
      const ownerSector = getSectorAt(map, owner.pos.x, owner.pos.y)?.id;
      const sectorAllowed = (pt: GridCoord): boolean => {
        if (!ownerSector) return true;
        const ptSec = getSectorAt(map, pt.x, pt.y)?.id;
        return ptSec !== undefined ? areSectorsSameOrAdjacent(map, ownerSector, ptSec) : true;
      };

      if (swarm.tailTargetPlayerId) {
        const suspect = byId.get(swarm.tailTargetPlayerId);
        if (!suspect || suspect.eliminated || !sectorAllowed(suspect.pos)) {
          swarm.tailTargetPlayerId = null;
          personalAlerts.push({
            id: `alert_${turnNumber}_${owner.playerId}_swarm_lost_${swarm.id}`,
            recipientPlayerId: owner.playerId,
            kind: "SPY_SWARM_UPDATE",
            message: "Spy Swarm lost tail target (target out of sector range or eliminated).",
            turnNumber,
          });
        } else {
          swarm.pos = stepSwarmTowardGoal(
            map,
            owner.pos,
            swarm.pos,
            suspect.pos,
            swarm.movBudget,
          );
          p3Details.push(
            `${owner.displayName}'s Spy Swarm tailed suspect to (${swarm.pos.x},${swarm.pos.y},z=${swarm.pos.z}).`,
          );
        }
      } else if (swarm.tailTargetNpcId) {
        const npcSuspect = npcs.find(
          (n) => isNpcActiveInPhase(n, timeInfo.phase) && n.npcId === swarm.tailTargetNpcId,
        );
        if (!npcSuspect || !sectorAllowed(npcSuspect.pos)) {
          swarm.tailTargetNpcId = null;
          personalAlerts.push({
            id: `alert_${turnNumber}_${owner.playerId}_swarm_lost_${swarm.id}`,
            recipientPlayerId: owner.playerId,
            kind: "SPY_SWARM_UPDATE",
            message: "Spy Swarm lost tail target (target out of sector range or eliminated).",
            turnNumber,
          });
        } else {
          swarm.pos = stepSwarmTowardGoal(
            map,
            owner.pos,
            swarm.pos,
            npcSuspect.pos,
            swarm.movBudget,
          );
          p3Details.push(
            `${owner.displayName}'s Spy Swarm tailed suspect to (${swarm.pos.x},${swarm.pos.y},z=${swarm.pos.z}).`,
          );
        }
      } else if (swarm.pendingPath.length > 0) {
        let cur = { ...swarm.pos };
        let stepsTaken = 0;
        for (const step of swarm.pendingPath) {
          if (stepsTaken >= swarm.movBudget) break;
          if (
            step.z !== cur.z ||
            Math.abs(step.x - cur.x) + Math.abs(step.y - cur.y) !== 1 ||
            !isTileWalkable(map, step.x, step.y, step.z) ||
            !sectorAllowed(step)
          ) {
            break;
          }
          cur = { ...step };
          stepsTaken += 1;
        }
        swarm.pos = cur;
        swarm.pendingPath = [];
        if (stepsTaken > 0) {
          p3Details.push(
            `${owner.displayName}'s Spy Swarm patrolled ${stepsTaken} tile(s) to (${cur.x},${cur.y},z=${cur.z}).`,
          );
        }
      }

      if (!sectorAllowed(swarm.pos)) {
        const dMsg = "Spy Swarm dispersed — Kariya moved beyond Current + Adjacent Sector.";
        p3Details.push(`${owner.displayName}: ${dMsg}`);
        personalAlerts.push({
          id: `alert_${turnNumber}_${owner.playerId}_swarm_disperse_${swarm.id}`,
          recipientPlayerId: owner.playerId,
          kind: "SPY_SWARM_UPDATE",
          message: dMsg,
          turnNumber,
        });
        continue;
      }
      survivingSwarms.push(swarm);
    }
    spySwarms = survivingSwarms;
  }

  // Persistent Insect Plague Zones (Ticks #2 & #3 — deals Magical DoT, breaks stealth, applies REVEALED)
  if (insectPlagueZones.length > 0) {
    for (const zone of insectPlagueZones) {
      if (zone.turnsRemaining <= 0) continue;
      const owner = byId.get(zone.ownerPlayerId);
      for (const other of players) {
        if (other.playerId === zone.ownerPlayerId || other.eliminated) continue;
        const { derived: oMasterDerived } = getPlayerMasterEffective(other);
        const { derived: oServantDerived } = getPlayerServantEffective(other);
        const units: Array<{ kind: CombatActorKind; pos: GridCoord }> = [{ kind: "MASTER", pos: other.pos }];
        if (other.servantMaterialized) {
          units.push({ kind: "SERVANT", pos: other.servantPos });
        }
        for (const u of units) {
          if (
            u.pos.z !== zone.center.z ||
            Math.abs(u.pos.x - zone.center.x) > 1 ||
            Math.abs(u.pos.y - zone.center.y) > 1 ||
            isInsideChurchBuilding(map, u.pos)
          ) {
            continue;
          }
          const endRed =
            u.kind === "MASTER"
              ? oMasterDerived.endDamageReduction
              : oServantDerived.endDamageReduction;
          let otherRed = getMasterDamageReduction(other, u.kind);
          if (u.kind === "SERVANT" && other.servantId === "artoria") otherRed += 30;
          if (u.kind === "SERVANT" && hasStatus(other.servantStatuses, "GOLDEN_ARMOR")) otherRed += 35;
          const plagueDmg = computeFinalDamage({
            rawDamage: zone.tickDamage,
            critMult: 1,
            entityMult: u.kind === "SERVANT" ? 0.5 : 1,
            targetEndReductionPct: endRed,
            otherReductionsPct: otherRed,
          });
          if (u.kind === "MASTER") {
            applyMasterIncomingDamage(other, plagueDmg, false, "Insect Plague", p3Details);
            wakeFromSleepOnAmbush(other, plagueDmg, "Insect Plague");
            removeStatus(other.masterStatuses, "OPTICAL_CLOAK");
            addOrRefreshStatus(other.masterStatuses, "REVEALED", 2);
            if (other.hp <= 0) recordElimination(other, owner ?? null);
          } else {
            const res = applyShieldAndHpDamage(other.servantHp, other.servantShield, plagueDmg);
            other.servantHp = res.nextHp;
            other.servantShield = res.nextShield;
            other.servantBarrierShield = Math.max(
              0,
              (other.servantBarrierShield ?? 0) - res.absorbed,
            );
            wakeFromSleepOnAmbush(other, plagueDmg, "Insect Plague");
            addOrRefreshStatus(other.servantStatuses, "REVEALED", 2);
            if (other.servantHp <= 0) recordElimination(other, owner ?? null);
          }
          other.combatCooldownTurns = 2;
          if (owner && !owner.eliminated) {
            owner.combatCooldownTurns = 2;
            markPvpCombat(owner.playerId, other.playerId);
          }
          const pMsg = `${other.displayName}'s ${u.kind.toLowerCase()} took ${plagueDmg} Magical DoT from Insect Plague (Revealed, stealth stripped)!`;
          p3Details.push(pMsg);
          personalAlerts.push({
            id: `alert_${turnNumber}_${other.playerId}_plague_${zone.id}_${u.kind}`,
            recipientPlayerId: other.playerId,
            kind: "INSECT_PLAGUE_HIT",
            message: pMsg,
            turnNumber,
          });
        }
      }
    }
  }

  // Persistent Silent Parasite DoT (Ticks #2 & #3 — deals Magical DoT & drains 25 Mana/t into Kariya's Servant)
  for (const target of players) {
    if (target.eliminated) continue;
    const targetsToTick: Array<{
      kind: CombatActorKind;
      pos: GridCoord;
      statuses: ActiveStatus[];
    }> = [{ kind: "MASTER", pos: target.pos, statuses: target.masterStatuses }];
    if (target.servantMaterialized) {
      targetsToTick.push({ kind: "SERVANT", pos: target.servantPos, statuses: target.servantStatuses });
    }
    const { derived: tMasterDerived } = getPlayerMasterEffective(target);
    const { derived: tServantDerived } = getPlayerServantEffective(target);

    for (const unit of targetsToTick) {
      const parasite = unit.statuses.find(
        (s) => s.kind === "SILENT_PARASITE" && s.turnsRemaining > 0,
      );
      if (!parasite || isInsideChurchBuilding(map, unit.pos)) continue;

      const sourcePlayer = parasite.sourcePlayerId ? byId.get(parasite.sourcePlayerId) : undefined;
      const rawTick = parasite.tickDamage ?? 39;
      const endRed =
        unit.kind === "MASTER"
          ? tMasterDerived.endDamageReduction
          : tServantDerived.endDamageReduction;
      let otherRed = getMasterDamageReduction(target, unit.kind);
      if (unit.kind === "SERVANT" && target.servantId === "artoria") otherRed += 30;
      if (unit.kind === "SERVANT" && hasStatus(target.servantStatuses, "GOLDEN_ARMOR")) otherRed += 35;

      const tickDmg = computeFinalDamage({
        rawDamage: rawTick,
        critMult: 1,
        entityMult: unit.kind === "SERVANT" ? 0.5 : 1,
        targetEndReductionPct: endRed,
        otherReductionsPct: otherRed,
      });

      const currentPool = unit.kind === "MASTER" ? target.mana : target.servantMana;
      const drained = Math.min(25, Math.max(0, currentPool));
      if (unit.kind === "MASTER") {
        target.mana = Math.max(0, target.mana - drained);
        applyMasterIncomingDamage(target, tickDmg, false, "Silent Parasite", p3Details);
        wakeFromSleepOnAmbush(target, tickDmg, "Silent Parasite");
        if (target.hp <= 0) recordElimination(target, sourcePlayer ?? null);
      } else {
        target.servantMana = Math.max(0, target.servantMana - drained);
        const res = applyShieldAndHpDamage(target.servantHp, target.servantShield, tickDmg);
        target.servantHp = res.nextHp;
        target.servantShield = res.nextShield;
        target.servantBarrierShield = Math.max(
          0,
          (target.servantBarrierShield ?? 0) - res.absorbed,
        );
        wakeFromSleepOnAmbush(target, tickDmg, "Silent Parasite");
        if (target.servantHp <= 0) recordElimination(target, sourcePlayer ?? null);
      }

      let gained = 0;
      if (sourcePlayer && !sourcePlayer.eliminated && sourcePlayer.servantHp > 0 && drained > 0) {
        const beforeSrvMana = sourcePlayer.servantMana;
        sourcePlayer.servantMana = Math.min(
          sourcePlayer.servantManaMax,
          sourcePlayer.servantMana + drained,
        );
        gained = sourcePlayer.servantMana - beforeSrvMana;
        sourcePlayer.combatCooldownTurns = 2;
        markPvpCombat(sourcePlayer.playerId, target.playerId);
      }
      target.combatCooldownTurns = 2;

      const victimMsg = `Silent Parasite inflicted ${tickDmg} Magical DoT and drained ${drained} Mana from your ${unit.kind.toLowerCase()}!`;
      p3Details.push(`${target.displayName}'s ${unit.kind.toLowerCase()}: ${victimMsg}`);
      personalAlerts.push({
        id: `alert_${turnNumber}_${target.playerId}_parasite_v_${unit.kind}`,
        recipientPlayerId: target.playerId,
        kind: "PARASITE_DRAIN",
        message: victimMsg,
        turnNumber,
      });
      if (sourcePlayer && !sourcePlayer.eliminated && drained > 0) {
        personalAlerts.push({
          id: `alert_${turnNumber}_${sourcePlayer.playerId}_parasite_s_${target.playerId}_${unit.kind}`,
          recipientPlayerId: sourcePlayer.playerId,
          kind: "PARASITE_DRAIN",
          message: `Silent Parasite drained ${drained} Mana -> your Servant gained +${gained} Mana (${tickDmg} DoT dealt).`,
          turnNumber,
        });
      }
    }
  }

  // =========================================================================
  // PHASE 4 — Attacks, Offensive Skills & Noble Phantasms
  // =========================================================================
  const phase4OrderedPlayers = [...players].sort((a, b) => {
    const aEye = isDiarmuidEyeOfTheMindActive(a);
    const bEye = isDiarmuidEyeOfTheMindActive(b);
    if (aEye === bEye) return 0;
    const dist = Math.hypot(a.servantPos.x - b.servantPos.x, a.servantPos.y - b.servantPos.y);
    if (dist > 3.5) return 0;
    const aNormAgi = Math.round(getPlayerServantEffective(a).effStats.agi / 10);
    const bNormAgi = Math.round(getPlayerServantEffective(b).effStats.agi / 10);
    if (aNormAgi !== bNormAgi) return 0;
    return aEye ? -1 : 1;
  });

  for (const attacker of phase4OrderedPlayers) {
    if (attacker.eliminated || attacker.isSleeping) continue;

    const actionsToRun: Array<{ actor: CombatActorKind; action: QueuedCombatAction }> = [];
    if (attacker.pendingMasterAction) {
      actionsToRun.push({ actor: "MASTER", action: attacker.pendingMasterAction });
    }
    if (attacker.pendingServantAction && attacker.servantMaterialized) {
      actionsToRun.push({ actor: "SERVANT", action: attacker.pendingServantAction });
    }

    for (const { actor, action } of actionsToRun) {
      const charId = actor === "MASTER" ? attacker.masterId : attacker.servantId;
      const spec = getSkillExecutionSpec(
        charId,
        actor,
        action.slot,
        actor === "MASTER" ? attacker.inventory?.equippedWeapon : undefined,
        action.itemId,
      );
      if (spec.phase !== 4) continue;

      const actorPos = actor === "MASTER" ? attacker.pos : attacker.servantPos;
      if (isInsideChurchBuilding(map, actorPos)) {
        const msg = `${spec.name}: combat is disabled inside the Church (Neutral Zone).`;
        p4Details.push(msg);
        events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
        continue;
      }

      const { mDef: masterDef, derived: masterDerived } = getPlayerMasterEffective(attacker);
      const { sDef: servantDef, effStats: servantEffStats, derived: servantDerived } =
        getPlayerServantEffective(attacker);

      if (actor === "MASTER") {
        if ((attacker.masterCooldowns[action.slot] ?? 0) > 0) continue;
        if (
          hasStatus(attacker.masterStatuses, "SILENCED") &&
          spec.manaCost > 0 &&
          !spec.bypassesSilence
        ) {
          const msg = `${attacker.displayName} is Silenced and could not cast ${spec.name}!`;
          p4Details.push(msg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
          continue;
        }
        const p4Payment = computeCrestWormsManaPayment(
          attacker.masterId,
          attacker.mana,
          attacker.hp,
          spec.manaCost,
          spec.hpCost,
        );
        if (!p4Payment.canAfford) continue;
        if (attacker.stamina < spec.staminaCost) {
          const msg = `${spec.name}: not enough Stamina (${attacker.stamina}/${spec.staminaCost}).`;
          p4Details.push(msg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
          continue;
        }
        if (spec.ammoType && (attacker.ammo[spec.ammoType] ?? 0) <= 0) {
          const ammoMissingMsg =
            spec.ammoType === "blackKeys"
              ? `${spec.name}: out of Black Keys! Restock free at the Church or buy at the Black Market.`
              : `${spec.name}: out of ammunition! Buy refills at the Black Market.`;
          p4Details.push(ammoMissingMsg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: ammoMissingMsg });
          continue;
        }
        if (spec.consumableCost) {
          attacker.inventory = attacker.inventory ?? createEmptyInventory();
          const rmCons = removeConsumableFromInventory(attacker.inventory, spec.consumableCost, 1);
          if (!rmCons.ok) {
            const cName = getConsumableDefinition(spec.consumableCost)?.name ?? spec.consumableCost;
            const msg = `${spec.name}: requires 1× ${cName} in inventory.`;
            p4Details.push(msg);
            events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
            continue;
          }
          attacker.inventory = rmCons.inventory;
        }

        attacker.mana = Math.max(0, attacker.mana - p4Payment.manaSpent);
        attacker.hp = Math.max(1, attacker.hp - p4Payment.hpSpent);
        if (p4Payment.usedCrestWorms) {
          const cwMsg = `Crest Worms converted ${p4Payment.hpSpent} HP to cast ${spec.name} (${spec.manaCost} Mana cost).`;
          p4Details.push(`${attacker.displayName}: ${cwMsg}`);
          personalAlerts.push({
            id: `alert_${turnNumber}_${attacker.playerId}_cw_${action.slot}`,
            recipientPlayerId: attacker.playerId,
            kind: "CREST_WORMS_PAID",
            message: cwMsg,
            turnNumber,
          });
        }
        attacker.stamina -= spec.staminaCost;
        if (spec.ammoType) {
          attacker.ammo[spec.ammoType] = Math.max(0, (attacker.ammo[spec.ammoType] ?? 0) - 1);
        }
        if (spec.cooldown > 0) attacker.masterCooldowns[action.slot] = spec.cooldown;
      } else {
        if ((attacker.servantCooldowns[action.slot] ?? 0) > 0) continue;
        if (spec.requiresInvisibleAirOff && attacker.invisibleAirActive) {
          const msg = `${attacker.displayName}'s Artoria could not cast ${spec.name} (Invisible Air is ON).`;
          p4Details.push(msg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
          continue;
        }
        if (
          attacker.servantId === "diarmuid" &&
          action.slot === "SKILL_3" &&
          hasStatus(attacker.servantStatuses, "ROOTED")
        ) {
          const msg = `${attacker.displayName}'s Diarmuid is Rooted and could not use Agile Charge!`;
          p4Details.push(msg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
          continue;
        }
        if (attacker.servantMana < spec.manaCost) continue;
        attacker.servantMana -= spec.manaCost;
        if (spec.cooldown > 0) attacker.servantCooldowns[action.slot] = spec.cooldown;
      }

      const hasPerch =
        actor === "MASTER" && hasStatus(attacker.masterStatuses, "SNIPER_PERCH");
      const hasAristocratRange =
        actor === "SERVANT" &&
        spec.range > 0 &&
        hasStatus(attacker.servantStatuses, "ARISTOCRAT_FLOW_RANGE");
      if (hasAristocratRange) {
        removeStatus(attacker.servantStatuses, "ARISTOCRAT_FLOW_RANGE");
      }
      const effRange = getEffectiveSkillRange(
        spec,
        actorPos,
        hasPerch,
        hasAristocratRange ? 1 : 0,
      );
      const actorBlockedDoors = getBlockedDoorKeysForPlayer(map, boundedFields, attacker.playerId);

      const resolveSingleAttack = (
        targetOwner: CombatPlayerState,
        targetKind: CombatActorKind,
        opts?: { ignoreRangeAndLos?: boolean; forceHit?: boolean },
      ): { executed: boolean; hit: boolean; damage: number; crit: boolean; extraNote?: string } => {
        const tPos = targetKind === "MASTER" ? targetOwner.pos : targetOwner.servantPos;
        if (isInsideChurchBuilding(map, tPos)) {
          const msg = `${spec.name}: target is inside the Church (Neutral Zone) — attack blocked.`;
          p4Details.push(msg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
          return { executed: false, hit: false, damage: 0, crit: false };
        }
        if (!opts?.ignoreRangeAndLos) {
          const dist = Math.hypot(tPos.x - actorPos.x, tPos.y - actorPos.y);
          if (dist > effRange + 0.5 || !canObserverSeeLayer(actorPos.z, tPos.z)) {
            const msg = `${spec.name}: target out of range (${Math.round(dist)}/${effRange}t).`;
            p4Details.push(msg);
            events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
            return { executed: false, hit: false, damage: 0, crit: false };
          }
          if (
            isUnitProtectedByBoundedField(boundedFields, attacker.playerId, actorPos, tPos) ||
            !hasLineOfSight(map, actorPos, tPos, actorBlockedDoors, activeSmokeTiles).visible
          ) {
            const msg = `${spec.name}: no clear Line of Sight to target.`;
            p4Details.push(msg);
            events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
            return { executed: false, hit: false, damage: 0, crit: false };
          }
        }

        const { mDef: tMasterDef, derived: tMasterDerived } = getPlayerMasterEffective(targetOwner);
        const { derived: tServantDerived } = getPlayerServantEffective(targetOwner);

        let hitStat =
          actor === "MASTER"
            ? spec.range <= 1
              ? masterDerived.hitMelee
              : masterDerived.hitRanged
            : spec.range <= 2
              ? servantDerived.hitMelee
              : servantDerived.hitRanged;

        const equippedWDef =
          actor === "MASTER" && action.slot === "BASIC"
            ? getWeaponDefinition(attacker.inventory?.equippedWeapon ?? "STARTER_WEAPON")
            : null;
        if (
          hasStatus(
            actor === "MASTER" ? attacker.masterStatuses : attacker.servantStatuses,
            "BLINDED",
          )
        ) {
          hitStat -= 30;
        }
        if (actor === "MASTER" && hasStatus(attacker.masterStatuses, "THERMAL_VISION")) {
          hitStat += 15;
        }
        if (hasPerch) hitStat += 15;
        if (equippedWDef?.hitBonus) {
          hitStat += equippedWDef.hitBonus;
        }
        if (equippedWDef?.rooftopHitBonus && actorPos.z === 2) {
          hitStat += equippedWDef.rooftopHitBonus;
        }
        if (actor === "SERVANT" && attacker.servantId === "artoria" && attacker.invisibleAirActive) {
          hitStat += 5;
        }
        if (actor === "SERVANT" && hasStatus(attacker.servantStatuses, "TACTICAL_PLAN")) {
          hitStat += 10;
        }
        const isTwinSpearNp =
          actor === "SERVANT" && attacker.servantId === "diarmuid" && action.slot === "NP";
        if (isTwinSpearNp) {
          hitStat += 20;
        }

        let targetDodge = targetKind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
        if (targetKind === "MASTER" && hasStatus(targetOwner.masterStatuses, "OPTICAL_CLOAK")) {
          targetDodge += 20;
        }
        if (
          targetKind === "SERVANT" &&
          targetOwner.servantId === "artoria" &&
          targetOwner.invisibleAirActive
        ) {
          targetDodge += 5;
        }
        if (targetKind === "SERVANT" && hasStatus(targetOwner.servantStatuses, "TACTICAL_PLAN")) {
          targetDodge += 10;
        }
        if (targetKind === "SERVANT" && isDiarmuidEyeOfTheMindActive(targetOwner)) {
          targetDodge += 10;
        }

        let terrainMod = 0;
        if (actorPos.z === 2 && tPos.z < 2) terrainMod += 10;
        if (!spec.ignoresPartialCover && tilePassesDoorCover(map, actorPos, tPos)) terrainMod -= 15;

        const isMacabreAmbush =
          actor === "MASTER" && attacker.masterId === "ryuunosuke" && action.slot === "SKILL_2";
        const actorAmbushBld = isMacabreAmbush ? getBuildingAt(map, actorPos.x, actorPos.y) : undefined;
        const macabreFromInterior = Boolean(
          actorAmbushBld && isPosInsideBuildingInterior(map, actorAmbushBld, actorPos),
        );
        const macabreTargetDoors = isMacabreAmbush
          ? getBlockedDoorKeysForPlayer(map, boundedFields, targetOwner.playerId)
          : undefined;
        const macabreOutsideLos = isMacabreAmbush
          ? !hasLineOfSight(map, tPos, actorPos, macabreTargetDoors, activeSmokeTiles).visible
          : false;
        const macabreAmbushTriggered = isMacabreAmbush && (macabreFromInterior || macabreOutsideLos);

        const isSleepAmbush = Boolean(targetOwner.isSleeping);
        const finalHit = isSleepAmbush ? 100 : computeHitChance(hitStat, targetDodge, terrainMod);
        const critPct = actor === "MASTER" ? 5 : servantDerived.critAndCcResist;
        const { hit, crit: baseCrit } = isSleepAmbush
          ? { hit: true, crit: false }
          : opts?.forceHit
            ? {
                hit: true,
                crit:
                  hasPerch ||
                  rngMode === "FORCE_CRIT" ||
                  (rngMode === "NORMAL" && rng() * 100 <= critPct),
              }
            : rollHitAndCrit(finalHit, critPct, hasPerch, rngMode, rng);
        const crit = isSleepAmbush ? false : baseCrit || macabreAmbushTriggered;
        if (hasPerch) removeStatus(attacker.masterStatuses, "SNIPER_PERCH");

        attacker.combatCooldownTurns = 2;
        targetOwner.combatCooldownTurns = 2;
        markPvpCombat(attacker.playerId, targetOwner.playerId);
        recordDaytimeAggressor(
          attacker.playerId,
          actor,
          targetKind,
          actorPos,
          Boolean(equippedWDef?.noDayPenalty),
        );
        offensiveActorsThisTurn.add(attacker.playerId);

        if (actor === "MASTER" && !equippedWDef?.silentFire) {
          for (const witness of players) {
            if (witness.playerId === attacker.playerId || witness.eliminated) continue;
            if (hasLineOfSight(map, witness.pos, actorPos).visible) {
              const wDef = getMasterDef(witness.masterId);
              const wNbSpeed = computeMasterDerived(wDef.stats, wDef.passiveFlags).notebookSpeed;
              addNotebookDelta(witness.playerId, attacker.playerId, Math.round(30 * wNbSpeed), 0, 0, true);
            }
          }
        }

        if (!hit) {
          p4Details.push(`${spec.name} missed (${finalHit}% hit).`);
          events.push({
            phase: 4,
            visibility: "INVOLVED_OR_LOS",
            kind: "ATTACK_MISS",
            actorPlayerId: attacker.playerId,
            actorKind: actor,
            targetPlayerId: targetOwner.playerId,
            targetKind,
            pos: actorPos,
            targetPos: tPos,
            skillLabel: spec.name,
            redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
            hitPct: finalHit,
          });
          return { executed: true, hit: false, damage: 0, crit: false };
        }

        let rawDamage = 0;
        let ignoresMagicShield = Boolean(equippedWDef?.ignoresMagicShield);
        if (action.slot === "BASIC") {
          if (actor === "MASTER") {
            const wId = attacker.inventory?.equippedWeapon ?? "STARTER_WEAPON";
            rawDamage = computeMasterWeaponRawDamage(
              wId,
              masterDef.stats.str,
              masterDerived.basicAttackDamage,
            );
          } else if (attacker.servantId === "gilgamesh") {
            rawDamage = Math.round(25 + servantEffStats.aim * 0.1);
          } else {
            rawDamage = servantDerived.basicMeleeDamage;
          }
        } else if (actor === "MASTER" && attacker.masterId === "kiritsugu" && action.slot === "SKILL_2") {
          rawDamage = Math.round(55 + tMasterDef.stats.mc * 0.25);
          ignoresMagicShield = true;
          if (targetKind === "MASTER") {
            addOrRefreshStatus(targetOwner.masterStatuses, "SILENCED", 2);
          }
        } else if (actor === "MASTER" && attacker.masterId === "kirei" && action.slot === "SKILL_2") {
          rawDamage = Math.round(35 + masterDef.stats.str * 0.85);
        } else if (actor === "MASTER" && attacker.masterId === "kirei" && action.slot === "SKILL_4") {
          rawDamage = Math.round(20 + masterDef.stats.mc * 0.5);
        } else if (actor === "MASTER" && attacker.masterId === "tokiomi" && action.slot === "SKILL_1") {
          rawDamage = Math.round(20 + masterDef.stats.mc * 0.45);
        } else if (actor === "MASTER" && attacker.masterId === "kayneth" && action.slot === "SKILL_1") {
          rawDamage = Math.round(25 + masterDef.stats.mc * 0.65);
        } else if (actor === "MASTER" && attacker.masterId === "kariya" && action.slot === "SKILL_4") {
          rawDamage = Math.round(12 + masterDef.stats.mc * 0.3);
        } else if (actor === "MASTER" && attacker.masterId === "ryuunosuke" && action.slot === "SKILL_2") {
          rawDamage = Math.round(40 + masterDef.stats.str * 0.9);
        } else if (actor === "SERVANT" && attacker.servantId === "gilgamesh" && action.slot === "SKILL_2") {
          rawDamage = Math.round(35 + servantEffStats.mana * 0.1);
          addOrRefreshStatus(
            targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses,
            "ROOTED",
            2,
          );
        } else if (actor === "SERVANT" && attacker.servantId === "diarmuid" && action.slot === "SKILL_1") {
          rawDamage = Math.round(60 + servantEffStats.str * 0.16);
        } else if (actor === "SERVANT" && attacker.servantId === "diarmuid" && action.slot === "SKILL_2") {
          rawDamage = Math.round(55 + servantEffStats.str * 0.15);
          ignoresMagicShield = true;
        } else if (actor === "SERVANT" && attacker.servantId === "diarmuid" && action.slot === "SKILL_3") {
          rawDamage = Math.round(45 + servantEffStats.str * 0.14);
        } else if (isTwinSpearNp) {
          rawDamage = Math.round(150 + servantEffStats.str * 0.24);
          ignoresMagicShield = true;
        }

        const extraNotes: string[] = [];
        if (actor === "SERVANT" && attacker.servantId === "diarmuid" && action.slot === "SKILL_2") {
          const hadShield =
            targetKind === "MASTER" ? targetOwner.shield > 0 : targetOwner.servantShield > 0;
          let dispelledCount = hadShield ? 1 : 0;
          if (targetKind === "MASTER") {
            targetOwner.shield = 0;
            targetOwner.masterBarrierShield = 0;
            const dispelKinds = new Set<StatusEffectKind>([
              "ELEGANT_BARRIER",
              "AEGIS_WARD",
              "CHURCH_BLESSING",
              "OPTICAL_CLOAK",
              "THERMAL_VISION",
              "TIME_ALTER",
              "SNIPER_PERCH",
              "CALCULATED_RETREAT",
              "ADRENALINE_RUSH",
              "SPORTS_BOOST",
              "SADISTIC_ADRENALINE",
              "MASTERS_DOMAIN",
            ]);
            const beforeLen = targetOwner.masterStatuses.length;
            targetOwner.masterStatuses = targetOwner.masterStatuses.filter(
              (s) => !dispelKinds.has(s.kind),
            );
            dispelledCount += beforeLen - targetOwner.masterStatuses.length;
          } else {
            targetOwner.servantShield = 0;
            targetOwner.servantBarrierShield = 0;
            if (targetOwner.invisibleAirActive) {
              targetOwner.invisibleAirActive = false;
              dispelledCount += 1;
            }
            const dispelKinds = new Set<StatusEffectKind>([
              "GOLDEN_ARMOR",
              "ELEGANT_BARRIER",
              "AEGIS_WARD",
              "CHURCH_BLESSING",
              "MANA_BURST",
              "INSTINCT",
              "TACTICAL_PLAN",
              "ARISTOCRAT_FLOW_RANGE",
              "BLOOD_SACRIFICE",
              "COMMAND_SEAL_OVERDRIVE",
            ]);
            const beforeLen = targetOwner.servantStatuses.length;
            targetOwner.servantStatuses = targetOwner.servantStatuses.filter(
              (s) => !dispelKinds.has(s.kind),
            );
            dispelledCount += beforeLen - targetOwner.servantStatuses.length;
          }
          if (dispelledCount > 0) {
            extraNotes.push("Gáe Dearg Dispelled Shields & Buffs");
            personalAlerts.push({
              id: `alert_${turnNumber}_${targetOwner.playerId}_gaedearg_${attacker.playerId}`,
              recipientPlayerId: targetOwner.playerId,
              kind: "GAE_DEARG_DISPEL",
              message: `Gáe Dearg pierced and dispelled your ${targetKind.toLowerCase()}'s active shields & buffs before striking!`,
              turnNumber,
            });
          } else {
            extraNotes.push("Gáe Dearg Anti-Magic");
          }
        }

        if (actor === "SERVANT" && spec.range <= 2 && hasStatus(attacker.servantStatuses, "MANA_BURST")) {
          rawDamage = Math.round(rawDamage * 1.45);
          removeStatus(attacker.servantStatuses, "MANA_BURST");
        }

        const endRed =
          targetKind === "MASTER"
            ? tMasterDerived.endDamageReduction
            : tServantDerived.endDamageReduction;
        let otherRed = isTwinSpearNp ? 0 : getMasterDamageReduction(targetOwner, targetKind);
        if (
          targetKind === "SERVANT" &&
          targetOwner.servantId === "artoria" &&
          spec.damageType === "MAGICAL" &&
          !ignoresMagicShield
        ) {
          otherRed += 30;
        }
        if (
          !isTwinSpearNp &&
          targetKind === "SERVANT" &&
          hasStatus(targetOwner.servantStatuses, "GOLDEN_ARMOR")
        ) {
          otherRed += 35;
        }
        if (
          !isTwinSpearNp &&
          targetKind === "SERVANT" &&
          hasStatus(targetOwner.servantStatuses, "INSTINCT") &&
          !hasLineOfSight(map, tPos, actorPos).visible
        ) {
          otherRed += 35;
        }

        let entityMult = 1;
        if (actor === "MASTER" && targetKind === "SERVANT") {
          entityMult = spec.entityMultVsServant ?? 0.5;
        }
        if (actor === "MASTER" && targetKind === "MASTER" && attacker.masterId === "kiritsugu") {
          entityMult = 1.2;
        }

        const finalDmg = computeFinalDamage({
          rawDamage,
          critMult: isSleepAmbush ? SLEEP_AMBUSH_DAMAGE_MULTIPLIER : crit ? 1.5 : 1,
          entityMult,
          targetEndReductionPct: endRed,
          otherReductionsPct: otherRed,
        });
        if (actor === "MASTER" && attacker.masterId === "tokiomi" && action.slot === "SKILL_1") {
          addOrRefreshStatus(
            targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses,
            "GANDR_CURSE",
            3,
          );
          extraNotes.push("Gandr -15% AGI/-10% AIM 2t");
        }
        if (
          actor === "MASTER" &&
          attacker.masterId === "kirei" &&
          action.slot === "SKILL_4" &&
          targetKind === "MASTER"
        ) {
          const manaDrained = Math.min(targetOwner.mana, 50);
          targetOwner.mana = Math.max(0, targetOwner.mana - manaDrained);
          addOrRefreshStatus(targetOwner.masterStatuses, "SEAL_BROKEN", 3);
          extraNotes.push(`-${manaDrained} Mana, Seal Broken 2t`);
        }
        if (actor === "MASTER" && attacker.masterId === "kariya" && action.slot === "SKILL_4") {
          const targetManaPool =
            targetKind === "MASTER" ? targetOwner.mana : targetOwner.servantMana;
          const drainedMana = Math.min(25, Math.max(0, targetManaPool));
          if (targetKind === "MASTER") {
            targetOwner.mana = Math.max(0, targetOwner.mana - drainedMana);
          } else {
            targetOwner.servantMana = Math.max(0, targetOwner.servantMana - drainedMana);
          }
          const prevSrvMana = attacker.servantMana;
          if (attacker.servantHp > 0 && drainedMana > 0) {
            attacker.servantMana = Math.min(
              attacker.servantManaMax,
              attacker.servantMana + drainedMana,
            );
          }
          const gainedSrvMana = attacker.servantMana - prevSrvMana;
          const targetStatusList =
            targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses;
          const existingParasite = targetStatusList.find((s) => s.kind === "SILENT_PARASITE");
          if (existingParasite) {
            existingParasite.turnsRemaining = 3;
            existingParasite.sourcePlayerId = attacker.playerId;
            existingParasite.tickDamage = rawDamage;
          } else {
            targetStatusList.push({
              kind: "SILENT_PARASITE",
              turnsRemaining: 3,
              sourcePlayerId: attacker.playerId,
              tickDamage: rawDamage,
            });
          }
          extraNotes.push(`-${drainedMana} Mana -> Servant +${gainedSrvMana}, Silent Parasite 3t`);
          personalAlerts.push({
            id: `alert_${turnNumber}_${attacker.playerId}_parasite_cast_${targetOwner.playerId}`,
            recipientPlayerId: attacker.playerId,
            kind: "PARASITE_DRAIN",
            message: `Silent Parasite latched onto ${targetOwner.displayName}'s ${targetKind.toLowerCase()} (3t DoT, -${drainedMana} Mana -> Servant +${gainedSrvMana}).`,
            turnNumber,
          });
        }
        if (macabreAmbushTriggered) {
          const bleedList =
            targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses;
          const existingBleed = bleedList.find((s) => s.kind === "BLEEDING");
          if (existingBleed) {
            existingBleed.turnsRemaining = 2;
            existingBleed.sourcePlayerId = attacker.playerId;
          } else {
            bleedList.push({
              kind: "BLEEDING",
              turnsRemaining: 2,
              sourcePlayerId: attacker.playerId,
            });
          }
          extraNotes.push("Macabre Ambush Crit + Bleed 15/t (2t)");
        }
        if (actor === "SERVANT" && attacker.servantId === "diarmuid" && action.slot === "SKILL_1") {
          const curseList =
            targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses;
          addOrRefreshStatus(curseList, "CURSED_WOUND", 4);
          extraNotes.push("Cursed Wound (No Heal 3t)");
        }
        if (isTwinSpearNp) {
          const woundList =
            targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses;
          if (!hasStatus(woundList, "TWIN_SPEAR_WOUND")) {
            const curMax = targetKind === "MASTER" ? targetOwner.hpMax : targetOwner.servantHpMax;
            const cut = Math.max(1, Math.round(curMax * 0.15));
            const nextMax = Math.max(1, curMax - cut);
            if (targetKind === "MASTER") {
              targetOwner.hpMax = nextMax;
              targetOwner.hp = Math.min(targetOwner.hp, nextMax);
            } else {
              targetOwner.servantHpMax = nextMax;
              targetOwner.servantHp = Math.min(targetOwner.servantHp, nextMax);
            }
            woundList.push({
              kind: "TWIN_SPEAR_WOUND",
              turnsRemaining: 30,
              maxHpReduction: cut,
            });
            extraNotes.push(`Max HP -15% (-${cut}) until Day end`);
            personalAlerts.push({
              id: `alert_${turnNumber}_${targetOwner.playerId}_twinspear_${attacker.playerId}`,
              recipientPlayerId: targetOwner.playerId,
              kind: "TWIN_SPEAR_WOUND",
              message: `Twin Spear Assault severed ${targetKind.toLowerCase()} Max HP by 15% (-${cut}) until Dawn!`,
              turnNumber,
            });
          }
        }
        if (equippedWDef) {
          if (equippedWDef.onHitMasterRootTurns && targetKind === "MASTER") {
            addOrRefreshStatus(targetOwner.masterStatuses, "ROOTED", equippedWDef.onHitMasterRootTurns);
            extraNotes.push("Rooted 2t");
          }
          if (equippedWDef.onHitMasterSilenceTurns && targetKind === "MASTER") {
            addOrRefreshStatus(targetOwner.masterStatuses, "SILENCED", equippedWDef.onHitMasterSilenceTurns);
            extraNotes.push("Silenced 2t");
          }
          if (equippedWDef.onHitAnySilenceTurns) {
            addOrRefreshStatus(
              targetKind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses,
              "SILENCED",
              equippedWDef.onHitAnySilenceTurns,
            );
            extraNotes.push("Silenced 2t");
          }
          if (equippedWDef.onHitManaDrain) {
            if (targetKind === "MASTER") {
              targetOwner.mana = Math.max(0, targetOwner.mana - equippedWDef.onHitManaDrain);
            } else {
              targetOwner.servantMana = Math.max(0, targetOwner.servantMana - equippedWDef.onHitManaDrain);
            }
            extraNotes.push(`-${equippedWDef.onHitManaDrain} Mana`);
          }
        }

        let weaponPush: {
          pushedPos: GridCoord;
          fallDamage: number;
          wallCollisionDamage: number;
        } | null = null;
        if (actor === "MASTER" && attacker.masterId === "kirei" && action.slot === "SKILL_2") {
          weaponPush = pushUnitAwayFrom(
            targetOwner,
            targetKind,
            actorPos,
            tPos,
            2,
            25,
            25,
          );
          if (weaponPush.fallDamage > 0) {
            extraNotes.push(`Rooftop Fall +${weaponPush.fallDamage}`);
          }
          if (weaponPush.wallCollisionDamage > 0) {
            extraNotes.push(`Wall Collision +${weaponPush.wallCollisionDamage}`);
          }
        } else if (actor === "MASTER" && attacker.masterId === "kayneth" && action.slot === "SKILL_1") {
          if (action.skillMode === "PUSH_1") {
            weaponPush = pushUnitAwayFrom(targetOwner, targetKind, actorPos, tPos, 1, 35, 0);
            extraNotes.push(
              weaponPush.fallDamage > 0 ? `Push 1t + ${weaponPush.fallDamage} Fall` : "Pushed 1t",
            );
          } else {
            const pulledPos = pullUnitToward(targetOwner, targetKind, actorPos, tPos, 1);
            weaponPush = { pushedPos: pulledPos, fallDamage: 0, wallCollisionDamage: 0 };
            if (
              pulledPos.x !== tPos.x ||
              pulledPos.y !== tPos.y ||
              pulledPos.z !== tPos.z
            ) {
              extraNotes.push("Pulled 1t");
            }
          }
        } else if (equippedWDef?.knockbackTiles && equippedWDef.knockbackTiles > 0) {
          weaponPush = pushUnitAwayFrom(
            targetOwner,
            targetKind,
            actorPos,
            tPos,
            equippedWDef.knockbackTiles,
          );
          if (weaponPush.fallDamage > 0) {
            extraNotes.push(`Fall ${weaponPush.fallDamage}`);
          }
        }

        const pushBonusDmg =
          (weaponPush?.fallDamage ?? 0) + (weaponPush?.wallCollisionDamage ?? 0);
        const totalHitDamage = finalDmg + pushBonusDmg;

        if (targetKind === "MASTER") {
          applyMasterIncomingDamage(targetOwner, totalHitDamage, ignoresMagicShield, spec.name, p4Details);
          wakeFromSleepOnAmbush(targetOwner, totalHitDamage, spec.name);
          if (targetOwner.hp <= 0) recordElimination(targetOwner, attacker);
          const collisionTag =
            weaponPush && weaponPush.wallCollisionDamage > 0
              ? ` + ${weaponPush.wallCollisionDamage} Wall Collision!`
              : weaponPush && weaponPush.fallDamage > 0
                ? ` + ${weaponPush.fallDamage} Fall!`
                : "";
          const detailSuffix = extraNotes.length > 0 ? ` [${extraNotes.join(", ")}]` : "";
          p4Details.push(
            `${attacker.displayName}'s ${spec.name} hit ${targetOwner.displayName} for ${finalDmg}${collisionTag}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : crit ? " CRIT!" : ""}${detailSuffix} (HP ${targetOwner.hp}/${targetOwner.hpMax}).`,
          );
          events.push({
            phase: 4,
            visibility: "INVOLVED_OR_LOS",
            kind: "ATTACK_HIT",
            actorPlayerId: attacker.playerId,
            actorKind: actor,
            targetPlayerId: targetOwner.playerId,
            targetKind: "MASTER",
            pos: actorPos,
            targetPos: tPos,
            skillLabel: spec.name,
            redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
            damage: finalDmg,
            fallDamage: pushBonusDmg > 0 ? pushBonusDmg : undefined,
            pushedTo:
              weaponPush &&
              (weaponPush.pushedPos.x !== tPos.x ||
                weaponPush.pushedPos.y !== tPos.y ||
                weaponPush.pushedPos.z !== tPos.z)
                ? weaponPush.pushedPos
                : undefined,
            crit,
            targetHpAfter: targetOwner.hp,
            targetHpMax: targetOwner.hpMax,
          });
        } else {
          if (ignoresMagicShield) {
            targetOwner.servantHp = Math.max(0, targetOwner.servantHp - totalHitDamage);
          } else {
            const res = applyShieldAndHpDamage(
              targetOwner.servantHp,
              targetOwner.servantShield,
              totalHitDamage,
            );
            targetOwner.servantHp = res.nextHp;
            targetOwner.servantShield = res.nextShield;
            targetOwner.servantBarrierShield = Math.max(
              0,
              (targetOwner.servantBarrierShield ?? 0) - res.absorbed,
            );
          }
          wakeFromSleepOnAmbush(targetOwner, totalHitDamage, spec.name);
          if (targetOwner.servantHp <= 0) recordElimination(targetOwner, attacker);
          const collisionTag =
            weaponPush && weaponPush.wallCollisionDamage > 0
              ? ` + ${weaponPush.wallCollisionDamage} Wall Collision!`
              : weaponPush && weaponPush.fallDamage > 0
                ? ` + ${weaponPush.fallDamage} Fall!`
                : "";
          p4Details.push(
            `${spec.name} hit ${targetOwner.displayName}'s Servant for ${finalDmg}${collisionTag}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : crit ? " CRIT!" : ""} (HP ${targetOwner.servantHp}/${targetOwner.servantHpMax}).`,
          );
          events.push({
            phase: 4,
            visibility: "INVOLVED_OR_LOS",
            kind: "ATTACK_HIT",
            actorPlayerId: attacker.playerId,
            actorKind: actor,
            targetPlayerId: targetOwner.playerId,
            targetKind: "SERVANT",
            pos: actorPos,
            targetPos: tPos,
            skillLabel: spec.name,
            redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
            damage: finalDmg,
            fallDamage: pushBonusDmg > 0 ? pushBonusDmg : undefined,
            pushedTo:
              weaponPush &&
              (weaponPush.pushedPos.x !== tPos.x ||
                weaponPush.pushedPos.y !== tPos.y ||
                weaponPush.pushedPos.z !== tPos.z)
                ? weaponPush.pushedPos
                : undefined,
            crit,
            targetHpAfter: targetOwner.servantHp,
            targetHpMax: targetOwner.servantHpMax,
          });

          // Combat Servant Notebook reveal in LOS
          const nbSpeed = masterDerived.notebookSpeed;
          const invMult = targetOwner.invisibleAirActive ? 0.75 : 1;
          addNotebookDelta(
            attacker.playerId,
            targetOwner.playerId,
            0,
            Math.round(150 * nbSpeed * invMult),
          );
          if (hasLineOfSight(map, targetOwner.pos, actorPos).visible) {
            addNotebookDelta(targetOwner.playerId, attacker.playerId, 0, 150);
          }
        }
        if (
          actor === "MASTER" &&
          attacker.masterId === "kiritsugu" &&
          action.slot === "SKILL_2" &&
          targetKind === "MASTER"
        ) {
          extraNotes.push("Silenced 2t");
        }
        const extraNote = extraNotes.length > 0 ? extraNotes.join(", ") : undefined;
        return { executed: true, hit: true, damage: totalHitDamage, crit, extraNote };
      };

      if (spec.targetType === "SINGLE_ENEMY") {
        let resolvedTarget = resolveEnemyUnit(attacker.playerId, action.targetEntityId);
        if (!resolvedTarget && action.targetTile) {
          // Fallback match by exact tile coordinate (post-move first, then pre-move for ranged evasion)
          const tileTarget = players.find(
            (other) =>
              other.playerId !== attacker.playerId &&
              !other.eliminated &&
              ((other.servantMaterialized &&
                other.servantPos.x === action.targetTile!.x &&
                other.servantPos.y === action.targetTile!.y &&
                other.servantPos.z === action.targetTile!.z) ||
                (other.pos.x === action.targetTile!.x &&
                  other.pos.y === action.targetTile!.y &&
                  other.pos.z === action.targetTile!.z)),
          );
          if (tileTarget) {
            const matchServant =
              tileTarget.servantMaterialized &&
              tileTarget.servantPos.x === action.targetTile.x &&
              tileTarget.servantPos.y === action.targetTile.y &&
              tileTarget.servantPos.z === action.targetTile.z;
            resolvedTarget = { owner: tileTarget, kind: matchServant ? "SERVANT" : "MASTER" };
          } else if (spec.range > 2) {
            for (const other of players) {
              if (other.playerId === attacker.playerId || other.eliminated) continue;
              const startSrv = getStartPos(other, "SERVANT");
              if (
                other.servantMaterialized &&
                startSrv &&
                coordsEqual(startSrv, action.targetTile)
              ) {
                resolvedTarget = { owner: other, kind: "SERVANT" };
                break;
              }
              const startMst = getStartPos(other, "MASTER");
              if (startMst && coordsEqual(startMst, action.targetTile)) {
                resolvedTarget = { owner: other, kind: "MASTER" };
                break;
              }
            }
          }
        }

        if (resolvedTarget) {
          const { owner: targetOwner, kind: targetKind } = resolvedTarget;
          const postPos = targetKind === "MASTER" ? targetOwner.pos : targetOwner.servantPos;
          const prePos = getStartPos(targetOwner, targetKind) ?? postPos;
          const didMove = !coordsEqual(prePos, postPos);

          if (spec.range > 2 && didMove && !targetOwner.isSleeping) {
            const preReachable =
              Math.hypot(prePos.x - actorPos.x, prePos.y - actorPos.y) <= effRange + 0.5 &&
              canObserverSeeLayer(actorPos.z, prePos.z) &&
              hasLineOfSight(map, actorPos, prePos).visible;
            const postReachable =
              Math.hypot(postPos.x - actorPos.x, postPos.y - actorPos.y) <= effRange + 0.5 &&
              canObserverSeeLayer(actorPos.z, postPos.z) &&
              hasLineOfSight(map, actorPos, postPos).visible;

            if (preReachable || postReachable) {
              const check = rollReactionAttributeCheck(
                getUnitNormalizedAgi(targetOwner, targetKind),
                reactionCheckMode,
                rng,
              );
              if (check.passed) {
                if (hasPerch) removeStatus(attacker.masterStatuses, "SNIPER_PERCH");
                attacker.combatCooldownTurns = 2;
                targetOwner.combatCooldownTurns = 2;
                markPvpCombat(attacker.playerId, targetOwner.playerId);
                const noDayPenaltyEvade =
                  actor === "MASTER" &&
                  action.slot === "BASIC" &&
                  Boolean(
                    getWeaponDefinition(
                      attacker.inventory?.equippedWeapon ?? "STARTER_WEAPON",
                    ).noDayPenalty,
                  );
                recordDaytimeAggressor(
                  attacker.playerId,
                  actor,
                  targetKind,
                  actorPos,
                  noDayPenaltyEvade,
                );
                p4Details.push(
                  `${targetOwner.displayName}'s ${targetKind.toLowerCase()} passed AGI evasion (1d100: ${check.roll} < ${check.threshold}) and dodged ${spec.name}!`,
                );
                reactionResolutions.push({
                  id: nextReactionId(),
                  turnNumber,
                  kind: "RANGED_EVADE_PASS",
                  attackerPlayerId: attacker.playerId,
                  attackerKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind,
                  skillLabel: spec.name,
                  redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
                  roll: check.roll,
                  targetAgiThreshold: check.threshold,
                  passed: true,
                  damage: 0,
                });
                events.push({
                  phase: 4,
                  visibility: "INVOLVED_OR_LOS",
                  kind: "REACTION_CHECK",
                  reactionKind: "RANGED_EVADE_PASS",
                  actorPlayerId: attacker.playerId,
                  actorKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind,
                  pos: actorPos,
                  targetPos: postPos,
                  skillLabel: spec.name,
                  redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
                  roll: check.roll,
                  threshold: check.threshold,
                  passed: true,
                  damage: 0,
                });
              } else {
                const res = resolveSingleAttack(targetOwner, targetKind, {
                  ignoreRangeAndLos: true,
                  forceHit: true,
                });
                reactionResolutions.push({
                  id: nextReactionId(),
                  turnNumber,
                  kind: "RANGED_EVADE_FAIL",
                  attackerPlayerId: attacker.playerId,
                  attackerKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind,
                  skillLabel: spec.name,
                  redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
                  roll: check.roll,
                  targetAgiThreshold: check.threshold,
                  passed: false,
                  hit: res.hit,
                  damage: res.damage,
                  crit: res.crit,
                  extraNote: res.extraNote,
                });
                events.push({
                  phase: 4,
                  visibility: "INVOLVED_OR_LOS",
                  kind: "REACTION_CHECK",
                  reactionKind: "RANGED_EVADE_FAIL",
                  actorPlayerId: attacker.playerId,
                  actorKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind,
                  pos: actorPos,
                  targetPos: postPos,
                  skillLabel: spec.name,
                  redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
                  roll: check.roll,
                  threshold: check.threshold,
                  passed: false,
                  damage: res.damage,
                  crit: res.crit,
                  extraNote: res.extraNote,
                });
              }
            } else {
              if (
                actor === "SERVANT" &&
                attacker.servantId === "diarmuid" &&
                action.slot === "SKILL_3"
              ) {
                const targetPos =
                  targetKind === "MASTER" ? targetOwner.pos : targetOwner.servantPos;
                const dDist = Math.hypot(targetPos.x - actorPos.x, targetPos.y - actorPos.y);
                if (
                  dDist <= effRange + 0.5 &&
                  canObserverSeeLayer(actorPos.z, targetPos.z) &&
                  targetPos.z === actorPos.z &&
                  !isInsideChurchBuilding(map, targetPos) &&
                  !isUnitProtectedByBoundedField(boundedFields, attacker.playerId, actorPos, targetPos) &&
                  hasLineOfSight(map, actorPos, targetPos, actorBlockedDoors, activeSmokeTiles).visible
                ) {
                  const occupiedKeys = new Set<string>();
                  for (const o of players) {
                    if (o.eliminated) continue;
                    occupiedKeys.add(tileKey(o.pos.x, o.pos.y, o.pos.z));
                    if (o.servantMaterialized) {
                      occupiedKeys.add(tileKey(o.servantPos.x, o.servantPos.y, o.servantPos.z));
                    }
                  }
                  const dashCandidates: Array<{
                    pos: GridCoord;
                    distToTarget: number;
                    dashDist: number;
                  }> = [];
                  for (let dy = -3; dy <= 3; dy++) {
                    for (let dx = -3; dx <= 3; dx++) {
                      const cand: GridCoord = { x: actorPos.x + dx, y: actorPos.y + dy, z: actorPos.z };
                      const dashDist = Math.hypot(dx, dy);
                      if (dashDist > effRange + 0.5) continue;
                      if (!isTileWalkable(map, cand.x, cand.y, cand.z)) continue;
                      if (isInsideChurchBuilding(map, cand)) continue;
                      const k = tileKey(cand.x, cand.y, cand.z);
                      if (occupiedKeys.has(k) && !(cand.x === actorPos.x && cand.y === actorPos.y)) continue;
                      if (isUnitProtectedByBoundedField(boundedFields, attacker.playerId, actorPos, cand)) {
                        continue;
                      }
                      if (!hasLineOfSight(map, actorPos, cand, actorBlockedDoors, activeSmokeTiles).visible) {
                        continue;
                      }
                      dashCandidates.push({
                        pos: cand,
                        distToTarget: Math.hypot(targetPos.x - cand.x, targetPos.y - cand.y),
                        dashDist,
                      });
                    }
                  }
                  dashCandidates.sort(
                    (a, b) => a.distToTarget - b.distToTarget || a.dashDist - b.dashDist,
                  );
                  const dashSpot = dashCandidates[0]?.pos;
                  if (dashSpot && (dashSpot.x !== attacker.servantPos.x || dashSpot.y !== attacker.servantPos.y)) {
                    attacker.servantPos = dashSpot;
                    events.push({
                      phase: 4,
                      visibility: "INVOLVED_OR_LOS",
                      kind: "MOVE_UNIT",
                      actorPlayerId: attacker.playerId,
                      actorKind: "SERVANT",
                      pos: dashSpot,
                      extraNote: "dashed via Agile Charge",
                    });
                  }
                }
              }
              resolveSingleAttack(targetOwner, targetKind);
            }
          } else {
            if (
              actor === "SERVANT" &&
              attacker.servantId === "diarmuid" &&
              action.slot === "SKILL_3"
            ) {
              const targetPos =
                targetKind === "MASTER" ? targetOwner.pos : targetOwner.servantPos;
              const dDist = Math.hypot(targetPos.x - actorPos.x, targetPos.y - actorPos.y);
              if (
                dDist <= effRange + 0.5 &&
                canObserverSeeLayer(actorPos.z, targetPos.z) &&
                targetPos.z === actorPos.z &&
                !isInsideChurchBuilding(map, targetPos) &&
                !isUnitProtectedByBoundedField(boundedFields, attacker.playerId, actorPos, targetPos) &&
                hasLineOfSight(map, actorPos, targetPos, actorBlockedDoors, activeSmokeTiles).visible
              ) {
                const occupiedKeys = new Set<string>();
                for (const o of players) {
                  if (o.eliminated) continue;
                  occupiedKeys.add(tileKey(o.pos.x, o.pos.y, o.pos.z));
                  if (o.servantMaterialized) {
                    occupiedKeys.add(tileKey(o.servantPos.x, o.servantPos.y, o.servantPos.z));
                  }
                }
                const dashCandidates: Array<{
                  pos: GridCoord;
                  distToTarget: number;
                  dashDist: number;
                }> = [];
                for (let dy = -3; dy <= 3; dy++) {
                  for (let dx = -3; dx <= 3; dx++) {
                    const cand: GridCoord = { x: actorPos.x + dx, y: actorPos.y + dy, z: actorPos.z };
                    const dashDist = Math.hypot(dx, dy);
                    if (dashDist > effRange + 0.5) continue;
                    if (!isTileWalkable(map, cand.x, cand.y, cand.z)) continue;
                    if (isInsideChurchBuilding(map, cand)) continue;
                    const k = tileKey(cand.x, cand.y, cand.z);
                    if (occupiedKeys.has(k) && !(cand.x === actorPos.x && cand.y === actorPos.y)) continue;
                    if (isUnitProtectedByBoundedField(boundedFields, attacker.playerId, actorPos, cand)) {
                      continue;
                    }
                    if (!hasLineOfSight(map, actorPos, cand, actorBlockedDoors, activeSmokeTiles).visible) {
                      continue;
                    }
                    dashCandidates.push({
                      pos: cand,
                      distToTarget: Math.hypot(targetPos.x - cand.x, targetPos.y - cand.y),
                      dashDist,
                    });
                  }
                }
                dashCandidates.sort(
                  (a, b) => a.distToTarget - b.distToTarget || a.dashDist - b.dashDist,
                );
                const dashSpot = dashCandidates[0]?.pos;
                if (dashSpot && (dashSpot.x !== attacker.servantPos.x || dashSpot.y !== attacker.servantPos.y)) {
                  attacker.servantPos = dashSpot;
                  events.push({
                    phase: 4,
                    visibility: "INVOLVED_OR_LOS",
                    kind: "MOVE_UNIT",
                    actorPlayerId: attacker.playerId,
                    actorKind: "SERVANT",
                    pos: dashSpot,
                    extraNote: "dashed via Agile Charge",
                  });
                }
              }
            }
            resolveSingleAttack(targetOwner, targetKind);
          }
        } else {
          // Check Brute Force attack against a revealed (>= 70%) enemy Bounded Field
          const matchedField = boundedFields.find((bf) => {
            if (bf.status !== "ACTIVE" || bf.ownerPlayerId === attacker.playerId) return false;
            if (getViewerBasePts(attacker.playerId, bf.ownerPlayerId) < 700) return false;
            if (action.targetEntityId && bf.publicFieldId === action.targetEntityId) return true;
            if (action.targetTile) {
              const b = map.buildings.find((bld) => bld.id === bf.buildingId);
              return Boolean(b && isPosOnBuildingFootprint(b, action.targetTile));
            }
            return false;
          });

          if (matchedField) {
            const b = map.buildings.find((bld) => bld.id === matchedField.buildingId);
            if (b) {
              const distToField = distPointToBuilding(actorPos, b);
              if (distToField > effRange + 0.5 || !canObserverSeeLayer(actorPos.z, 0)) {
                const msg = `${spec.name}: Bounded Field out of range (${Math.round(distToField)}/${effRange}t).`;
                p4Details.push(msg);
                events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
              } else {
                let rawBfDmg = 0;
                let bfMultOverride: number | undefined;
                if (action.slot === "BASIC") {
                  if (actor === "MASTER") {
                    const wId = attacker.inventory?.equippedWeapon ?? "STARTER_WEAPON";
                    rawBfDmg = computeMasterWeaponRawDamage(
                      wId,
                      masterDef.stats.str,
                      masterDerived.basicAttackDamage,
                    );
                    bfMultOverride =
                      wId !== "STARTER_WEAPON" ? getWeaponDefinition(wId).boundedFieldMult : undefined;
                  } else if (attacker.servantId === "gilgamesh") {
                    rawBfDmg = Math.round(25 + servantEffStats.aim * 0.1);
                  } else {
                    rawBfDmg = servantDerived.basicMeleeDamage;
                  }
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "kiritsugu" &&
                  action.slot === "SKILL_2"
                ) {
                  rawBfDmg = 55;
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "kirei" &&
                  action.slot === "SKILL_2"
                ) {
                  rawBfDmg = Math.round(35 + masterDef.stats.str * 0.85);
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "kirei" &&
                  action.slot === "SKILL_4"
                ) {
                  rawBfDmg = Math.round(20 + masterDef.stats.mc * 0.5);
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "tokiomi" &&
                  action.slot === "SKILL_1"
                ) {
                  rawBfDmg = Math.round(20 + masterDef.stats.mc * 0.45);
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "tokiomi" &&
                  action.slot === "SKILL_2"
                ) {
                  rawBfDmg = Math.round(50 + masterDef.stats.mc * 0.95);
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "kayneth" &&
                  action.slot === "SKILL_1"
                ) {
                  rawBfDmg = Math.round(25 + masterDef.stats.mc * 0.65);
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "kariya" &&
                  action.slot === "SKILL_4"
                ) {
                  rawBfDmg = Math.round(12 + masterDef.stats.mc * 0.3);
                } else if (
                  actor === "MASTER" &&
                  attacker.masterId === "ryuunosuke" &&
                  action.slot === "SKILL_2"
                ) {
                  rawBfDmg = Math.round(40 + masterDef.stats.str * 0.9);
                } else if (
                  actor === "SERVANT" &&
                  attacker.servantId === "gilgamesh" &&
                  action.slot === "SKILL_2"
                ) {
                  rawBfDmg = Math.round(35 + servantEffStats.mana * 0.1);
                } else if (
                  actor === "SERVANT" &&
                  attacker.servantId === "diarmuid" &&
                  action.slot === "SKILL_1"
                ) {
                  rawBfDmg = Math.round(60 + servantEffStats.str * 0.16);
                } else if (
                  actor === "SERVANT" &&
                  attacker.servantId === "diarmuid" &&
                  action.slot === "SKILL_2"
                ) {
                  rawBfDmg = Math.round(55 + servantEffStats.str * 0.15);
                } else if (
                  actor === "SERVANT" &&
                  attacker.servantId === "diarmuid" &&
                  action.slot === "SKILL_3"
                ) {
                  rawBfDmg = Math.round(45 + servantEffStats.str * 0.14);
                } else if (
                  actor === "SERVANT" &&
                  attacker.servantId === "diarmuid" &&
                  action.slot === "NP"
                ) {
                  rawBfDmg = Math.round(150 + servantEffStats.str * 0.24);
                } else {
                  rawBfDmg =
                    actor === "MASTER"
                      ? masterDerived.basicAttackDamage
                      : servantDerived.basicMeleeDamage;
                }
                const mult = bfMultOverride ?? getBoundedFieldDamageMultiplier(actor, charId, action.slot);
                applyBoundedFieldDamage(attacker, actor, matchedField, rawBfDmg, mult, spec.name, false);
              }
            }
          } else if (action.targetTile) {
            const activeNpc = npcs.find(
              (n) =>
                isNpcActiveInPhase(n, timeInfo.phase) &&
                ((action.targetEntityId && n.publicEntityId === action.targetEntityId) ||
                  (n.pos.x === action.targetTile!.x &&
                    n.pos.y === action.targetTile!.y &&
                    n.pos.z === action.targetTile!.z)),
            );
            if (activeNpc) {
              const npcDist = Math.hypot(activeNpc.pos.x - actorPos.x, activeNpc.pos.y - actorPos.y);
              if (
                npcDist <= effRange + 0.5 &&
                canObserverSeeLayer(actorPos.z, activeNpc.pos.z) &&
                !isUnitProtectedByBoundedField(boundedFields, attacker.playerId, actorPos, activeNpc.pos) &&
                hasLineOfSight(map, actorPos, activeNpc.pos, actorBlockedDoors, activeSmokeTiles).visible
              ) {
                const npcShotSilent =
                  actor === "MASTER" &&
                  action.slot === "BASIC" &&
                  Boolean(
                    getWeaponDefinition(
                      attacker.inventory?.equippedWeapon ?? "STARTER_WEAPON",
                    ).noDayPenalty,
                  );
                killNpcIfHit(activeNpc, attacker, actor, spec.name, npcShotSilent);
              } else {
                const msg = `${spec.name}: no clear Line of Sight / range to target.`;
                p4Details.push(msg);
                events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
              }
            } else if (action.targetEntityId?.startsWith("npc_") || action.targetEntityId?.startsWith("civ_npc_")) {
              const msg = `${spec.name} struck a civilian bystander (no Master present).`;
              p4Details.push(msg);
              events.push({
                phase: 4,
                visibility: "PRIVATE_ACTOR",
                kind: "ATTACK_BYSTANDER",
                actorPlayerId: attacker.playerId,
                actorKind: actor,
                pos: actorPos,
                targetPos: action.targetTile,
                skillLabel: spec.name,
                redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
              });
            } else {
              const msg = `${spec.name} struck empty tile (${action.targetTile.x},${action.targetTile.y},z=${action.targetTile.z}).`;
              p4Details.push(msg);
              events.push({
                phase: 4,
                visibility: "PRIVATE_ACTOR",
                kind: "ATTACK_EMPTY",
                actorPlayerId: attacker.playerId,
                actorKind: actor,
                pos: actorPos,
                targetPos: action.targetTile,
                skillLabel: spec.name,
                redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, false),
              });
            }
          }
        }
      } else if (spec.targetType === "TILE_AREA" && action.targetTile) {
        // Gate of Babylon (3x3 tile skillshot)
        const targetCenter = action.targetTile;
        const dist = Math.hypot(targetCenter.x - actorPos.x, targetCenter.y - actorPos.y);
        const centerHasLos = hasLineOfSight(map, actorPos, targetCenter, actorBlockedDoors, activeSmokeTiles).visible;
        const externalBoundedTarget = !centerHasLos
          ? findRevealedBoundedFieldAtTarget(attacker, actorPos, effRange, targetCenter, actorBlockedDoors)
          : null;

        if (!centerHasLos && !externalBoundedTarget) {
          const msg = `${spec.name}: no clear Line of Sight to target area.`;
          p4Details.push(msg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
        } else if (
          (dist <= effRange + 0.5 && canObserverSeeLayer(actorPos.z, targetCenter.z)) ||
          externalBoundedTarget
        ) {
          const activeFieldsBeforeStrike = boundedFields.filter((f) => f.status === "ACTIVE");
        const isJewelBurst =
          actor === "MASTER" && attacker.masterId === "tokiomi" && action.slot === "SKILL_2";
        const isInsectPlague =
          actor === "MASTER" && attacker.masterId === "kariya" && action.slot === "SKILL_3";
        const rawDmg = isJewelBurst
          ? Math.round(50 + masterDef.stats.mc * 0.95)
          : isInsectPlague
            ? Math.round(15 + masterDef.stats.mc * 0.35)
            : Math.round(60 + servantEffStats.aim * 0.12 + servantEffStats.mana * 0.08);
        let hitCount = 0;
        let evadedCount = 0;
        if (!externalBoundedTarget) {
          for (const targetOwner of players) {
            if (targetOwner.playerId === attacker.playerId || targetOwner.eliminated) continue;

            const tryHitUnit = (kind: CombatActorKind, tPos: GridCoord) => {
              if (isInsideChurchBuilding(map, tPos)) return;
              if (
                isUnitProtectedByBoundedField(activeFieldsBeforeStrike, attacker.playerId, actorPos, tPos) ||
                !hasUnobstructedRay(map, actorPos, tPos, actorBlockedDoors, activeSmokeTiles) ||
                !hasUnobstructedRay(map, targetCenter, tPos, actorBlockedDoors, activeSmokeTiles)
              ) {
                return;
              }
              const inAreaNow =
                tPos.z === targetCenter.z &&
                Math.abs(tPos.x - targetCenter.x) <= spec.aoeRadius &&
                Math.abs(tPos.y - targetCenter.y) <= spec.aoeRadius;
              const prePos = getStartPos(targetOwner, kind);
              const wasInAreaBefore = Boolean(
                prePos &&
                  prePos.z === targetCenter.z &&
                  Math.abs(prePos.x - targetCenter.x) <= spec.aoeRadius &&
                  Math.abs(prePos.y - targetCenter.y) <= spec.aoeRadius,
              );
              const didMove = Boolean(prePos && !coordsEqual(prePos, tPos));

              let forceHitFromEvasionFail = false;
              let evasionCheck: ReactionAttributeCheckResult | null = null;

              if (!inAreaNow) {
                if (spec.range > 2 && wasInAreaBefore && didMove && !targetOwner.isSleeping) {
                  evasionCheck = rollReactionAttributeCheck(
                    getUnitNormalizedAgi(targetOwner, kind),
                    reactionCheckMode,
                    rng,
                  );
                  if (evasionCheck.passed) {
                    evadedCount += 1;
                    attacker.combatCooldownTurns = 2;
                    targetOwner.combatCooldownTurns = 2;
                    markPvpCombat(attacker.playerId, targetOwner.playerId);
                    recordDaytimeAggressor(attacker.playerId, actor, kind, actorPos);
                    p4Details.push(
                      `${targetOwner.displayName}'s ${kind.toLowerCase()} passed AGI evasion (1d100: ${evasionCheck.roll} < ${evasionCheck.threshold}) and moved out of ${spec.name}!`,
                    );
                    reactionResolutions.push({
                      id: nextReactionId(),
                      turnNumber,
                      kind: "RANGED_EVADE_PASS",
                      attackerPlayerId: attacker.playerId,
                      attackerKind: actor,
                      targetPlayerId: targetOwner.playerId,
                      targetKind: kind,
                      skillLabel: spec.name,
                      redactedSkillLabel: "Area Barrage",
                      roll: evasionCheck.roll,
                      targetAgiThreshold: evasionCheck.threshold,
                      passed: true,
                      damage: 0,
                    });
                    events.push({
                      phase: 4,
                      visibility: "INVOLVED_OR_LOS",
                      kind: "REACTION_CHECK",
                      reactionKind: "RANGED_EVADE_PASS",
                      actorPlayerId: attacker.playerId,
                      actorKind: actor,
                      targetPlayerId: targetOwner.playerId,
                      targetKind: kind,
                      pos: actorPos,
                      targetPos: tPos,
                      skillLabel: spec.name,
                      redactedSkillLabel: "Area Barrage",
                      roll: evasionCheck.roll,
                      threshold: evasionCheck.threshold,
                      passed: true,
                      damage: 0,
                    });
                    return;
                  }
                  forceHitFromEvasionFail = true;
                } else {
                  return;
                }
              }
              hitCount += 1;
              const { derived: tMasterDerived } = getPlayerMasterEffective(targetOwner);
              const { derived: tServantDerived } = getPlayerServantEffective(targetOwner);
              let dodge =
                kind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
              if (kind === "MASTER" && hasStatus(targetOwner.masterStatuses, "OPTICAL_CLOAK")) {
                dodge += 20;
              }
              if (kind === "SERVANT" && hasStatus(targetOwner.servantStatuses, "INSTINCT")) {
                dodge += 25;
              }
              if (kind === "SERVANT" && isDiarmuidEyeOfTheMindActive(targetOwner)) {
                dodge += 10;
              }
              let baseAreaHit =
                actor === "MASTER" ? masterDerived.hitRanged : servantDerived.hitRanged;
              if (
                hasStatus(
                  actor === "MASTER" ? attacker.masterStatuses : attacker.servantStatuses,
                  "BLINDED",
                )
              ) {
                baseAreaHit -= 30;
              }
              if (actor === "MASTER" && hasStatus(attacker.masterStatuses, "THERMAL_VISION")) {
                baseAreaHit += 15;
              }
              if (hasPerch) baseAreaHit += 15;
              const areaCritPct = actor === "MASTER" ? 5 : servantDerived.critAndCcResist;
              const areaTerrainMod =
                (actorPos.z === 2 && tPos.z < 2 ? 10 : 0) +
                (!spec.ignoresPartialCover && tilePassesDoorCover(map, actorPos, tPos) ? -15 : 0);
              const isSleepAmbush = Boolean(targetOwner.isSleeping);
              const hitChance = isSleepAmbush
                ? 100
                : computeHitChance(baseAreaHit, dodge, areaTerrainMod);
              const { hit, crit } = isSleepAmbush
                ? { hit: true, crit: false }
                : forceHitFromEvasionFail
                  ? {
                      hit: true,
                      crit:
                        hasPerch ||
                        rngMode === "FORCE_CRIT" ||
                        (rngMode === "NORMAL" && rng() * 100 <= areaCritPct),
                    }
                  : rollHitAndCrit(
                      hitChance,
                      areaCritPct,
                      hasPerch,
                      rngMode,
                      rng,
                    );
              if (hasPerch) removeStatus(attacker.masterStatuses, "SNIPER_PERCH");
              attacker.combatCooldownTurns = 2;
              targetOwner.combatCooldownTurns = 2;
              markPvpCombat(attacker.playerId, targetOwner.playerId);
              recordDaytimeAggressor(attacker.playerId, actor, kind, actorPos);
              offensiveActorsThisTurn.add(attacker.playerId);
              if (!hit) {
                p4Details.push(`${spec.name} missed ${targetOwner.displayName}'s ${kind.toLowerCase()}.`);
                events.push({
                  phase: 4,
                  visibility: "INVOLVED_OR_LOS",
                  kind: "ATTACK_MISS",
                  actorPlayerId: attacker.playerId,
                  actorKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind: kind,
                  pos: actorPos,
                  targetPos: tPos,
                  skillLabel: spec.name,
                  redactedSkillLabel: "Area Barrage",
                  hitPct: hitChance,
                });
                return;
              }
              const endRed =
                kind === "MASTER"
                  ? tMasterDerived.endDamageReduction
                  : tServantDerived.endDamageReduction;
              let otherRed = getMasterDamageReduction(targetOwner, kind);
              if (
                kind === "SERVANT" &&
                targetOwner.servantId === "artoria" &&
                spec.damageType === "MAGICAL"
              ) {
                otherRed += 30;
              }
              if (kind === "SERVANT" && hasStatus(targetOwner.servantStatuses, "GOLDEN_ARMOR")) {
                otherRed += 35;
              }
              const areaEntityMult =
                actor === "MASTER" && kind === "SERVANT"
                  ? (spec.entityMultVsServant ?? 0.5)
                  : 1;
              const dmg = computeFinalDamage({
                rawDamage: rawDmg,
                critMult: isSleepAmbush ? SLEEP_AMBUSH_DAMAGE_MULTIPLIER : crit ? 1.5 : 1,
                entityMult: areaEntityMult,
                targetEndReductionPct: endRed,
                otherReductionsPct: otherRed,
              });
              if (kind === "MASTER") {
                applyMasterIncomingDamage(targetOwner, dmg, false, spec.name, p4Details);
                wakeFromSleepOnAmbush(targetOwner, dmg, spec.name);
                if (isInsectPlague) {
                  removeStatus(targetOwner.masterStatuses, "OPTICAL_CLOAK");
                  addOrRefreshStatus(targetOwner.masterStatuses, "REVEALED", 2);
                }
                if (targetOwner.hp <= 0) recordElimination(targetOwner, attacker);
              } else {
                const res = applyShieldAndHpDamage(
                  targetOwner.servantHp,
                  targetOwner.servantShield,
                  dmg,
                );
                targetOwner.servantHp = res.nextHp;
                targetOwner.servantShield = res.nextShield;
                targetOwner.servantBarrierShield = Math.max(
                  0,
                  (targetOwner.servantBarrierShield ?? 0) - res.absorbed,
                );
                wakeFromSleepOnAmbush(targetOwner, dmg, spec.name);
                if (isInsectPlague) {
                  addOrRefreshStatus(targetOwner.servantStatuses, "REVEALED", 2);
                }
                if (targetOwner.servantHp <= 0) recordElimination(targetOwner, attacker);
                addNotebookDelta(attacker.playerId, targetOwner.playerId, 0, 150);
              }
              p4Details.push(
                `${spec.name} barrage hit ${targetOwner.displayName}'s ${kind.toLowerCase()} for ${dmg}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : crit ? " CRIT!" : ""}.`,
              );
              events.push({
                phase: 4,
                visibility: "INVOLVED_OR_LOS",
                kind: "ATTACK_HIT",
                actorPlayerId: attacker.playerId,
                actorKind: actor,
                targetPlayerId: targetOwner.playerId,
                targetKind: kind,
                pos: actorPos,
                targetPos: tPos,
                skillLabel: spec.name,
                redactedSkillLabel: "Area Barrage",
                damage: dmg,
                crit,
                targetHpAfter: kind === "MASTER" ? targetOwner.hp : targetOwner.servantHp,
                targetHpMax: kind === "MASTER" ? targetOwner.hpMax : targetOwner.servantHpMax,
              });
              if (evasionCheck && !evasionCheck.passed) {
                reactionResolutions.push({
                  id: nextReactionId(),
                  turnNumber,
                  kind: "RANGED_EVADE_FAIL",
                  attackerPlayerId: attacker.playerId,
                  attackerKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind: kind,
                  skillLabel: spec.name,
                  redactedSkillLabel: "Area Barrage",
                  roll: evasionCheck.roll,
                  targetAgiThreshold: evasionCheck.threshold,
                  passed: false,
                  hit: true,
                  damage: dmg,
                  crit,
                });
                events.push({
                  phase: 4,
                  visibility: "INVOLVED_OR_LOS",
                  kind: "REACTION_CHECK",
                  reactionKind: "RANGED_EVADE_FAIL",
                  actorPlayerId: attacker.playerId,
                  actorKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind: kind,
                  pos: actorPos,
                  targetPos: tPos,
                  skillLabel: spec.name,
                  redactedSkillLabel: "Area Barrage",
                  roll: evasionCheck.roll,
                  threshold: evasionCheck.threshold,
                  passed: false,
                  damage: dmg,
                  crit,
                });
              }
            };

              tryHitUnit("MASTER", targetOwner.pos);
              if (targetOwner.servantMaterialized) {
                tryHitUnit("SERVANT", targetOwner.servantPos);
              }
            }
            for (const npc of npcs) {
              if (!isNpcActiveInPhase(npc, timeInfo.phase)) continue;
              if (npc.pos.z !== targetCenter.z) continue;
              if (
                Math.abs(npc.pos.x - targetCenter.x) > spec.aoeRadius ||
                Math.abs(npc.pos.y - targetCenter.y) > spec.aoeRadius
              ) {
                continue;
              }
              if (
                isUnitProtectedByBoundedField(activeFieldsBeforeStrike, attacker.playerId, actorPos, npc.pos) ||
                !hasUnobstructedRay(map, actorPos, npc.pos, actorBlockedDoors) ||
                !hasUnobstructedRay(map, targetCenter, npc.pos, actorBlockedDoors)
              ) {
                continue;
              }
              if (killNpcIfHit(npc, attacker, actor, spec.name)) {
                hitCount += 1;
              }
            }
          }
          if (targetCenter.z === 0) {
            const mult = getBoundedFieldDamageMultiplier(actor, charId, action.slot);
            for (const field of activeFieldsBeforeStrike) {
              if (field.status !== "ACTIVE" || field.ownerPlayerId === attacker.playerId) continue;
              if (getViewerBasePts(attacker.playerId, field.ownerPlayerId) < 700) continue;
              const b = map.buildings.find((bld) => bld.id === field.buildingId);
              if (
                b &&
                (field.id === externalBoundedTarget?.id || doesSquareOverlapBuilding(b, targetCenter, spec.aoeRadius))
              ) {
                hitCount += 1;
                applyBoundedFieldDamage(attacker, actor, field, rawDmg, mult, spec.name, false);
              }
            }
          }
          if (isJewelBurst) {
            scorchedZones.push({
              id: `scorch_${turnNumber}_${attacker.playerId}_${scorchedZones.length + 1}`,
              ownerPlayerId: attacker.playerId,
              center: { ...targetCenter },
              radius: 1,
              turnsRemaining: 2,
              burnDamage: 20,
            });
            p4Details.push(
              `Jewel Burst scorched 3×3 ground around (${targetCenter.x},${targetCenter.y},z=${targetCenter.z}) for 1 turn!`,
            );
          } else if (isInsectPlague) {
            insectPlagueZones.push({
              id: `plague_${turnNumber}_${attacker.playerId}_${insectPlagueZones.length + 1}`,
              ownerPlayerId: attacker.playerId,
              center: { ...targetCenter },
              turnsRemaining: INSECT_PLAGUE_DURATION_TURNS,
              tickDamage: rawDmg,
            });
            p4Details.push(
              `Insect Plague infested 3×3 tiles around (${targetCenter.x},${targetCenter.y},z=${targetCenter.z}) for ${INSECT_PLAGUE_DURATION_TURNS} turns (${rawDmg} raw Magical DoT, stealth broken, Revealed)!`,
            );
          }
          if (hitCount === 0 && evadedCount === 0) {
            p4Details.push(
              `${spec.name} barrage hit empty area at (${targetCenter.x},${targetCenter.y},z=${targetCenter.z}).`,
            );
            events.push({
              phase: 4,
              visibility: "PRIVATE_ACTOR",
              kind: "AREA_EMPTY",
              actorPlayerId: attacker.playerId,
              actorKind: actor,
              pos: actorPos,
              targetPos: targetCenter,
              skillLabel: spec.name,
              redactedSkillLabel: "Area Barrage",
            });
          }
        }
      } else if (spec.targetType === "LINE" && action.targetTile) {
        const isNp = action.slot === "NP";
        const aimHasLos = hasLineOfSight(map, actorPos, action.targetTile, actorBlockedDoors, activeSmokeTiles).visible;
        const aimField = !aimHasLos
          ? findRevealedBoundedFieldAtTarget(attacker, actorPos, effRange, action.targetTile, actorBlockedDoors)
          : null;
        if (!aimHasLos && !aimField) {
          const msg = `${spec.name}: no clear Line of Sight to target direction.`;
          p4Details.push(msg);
          events.push({ phase: 4, visibility: "PRIVATE_ACTOR", kind: "RAW_PRIVATE", actorPlayerId: attacker.playerId, detailText: msg });
          continue;
        }
        const activeFieldsBeforeStrike = boundedFields.filter((f) => f.status === "ACTIVE");
        const tiles = getLineTilesInDirection(
          map,
          actorPos,
          action.targetTile,
          effRange,
          spec.lineWidth,
          false,
          actorBlockedDoors,
          activeSmokeTiles,
        );
        const tileSet = new Set(tiles.map((t) => `${t.x},${t.y}`));

        // Clear traps in line for heavy Servant wave beams (Strike Air / Enuma Elish / Excalibur)
        if (!spec.stopsAtFirstTarget) {
          traps = traps.filter((trap) => {
            const hitTrap = trap.pos.z === actorPos.z && tileSet.has(`${trap.pos.x},${trap.pos.y}`);
            if (hitTrap) {
              p4Details.push(`${spec.name} cleared a trap at (${trap.pos.x},${trap.pos.y})!`);
            }
            return !hitTrap;
          });
        }

        const rawDmg =
          actor === "MASTER" && attacker.masterId === "kirei" && action.slot === "SKILL_1"
            ? Math.round(30 + masterDef.stats.str * 0.2)
            : action.slot === "SKILL_4" && attacker.servantId === "artoria"
              ? Math.round(65 + servantEffStats.str * 0.15 + servantEffStats.mana * 0.1)
              : action.slot === "NP" && attacker.servantId === "artoria"
                ? Math.round(180 + servantEffStats.mana * 0.25)
                : Math.round(200 + servantEffStats.mana * 0.28);

        let lineHitCount = 0;
        let lineEvadedCount = 0;
        const isPosInLine = (pos: GridCoord): boolean => {
          if (!tileSet.has(`${pos.x},${pos.y}`)) return false;
          if (!isNp && pos.z !== actorPos.z) return false;
          if (isNp && !canObserverSeeLayer(actorPos.z, pos.z) && pos.z !== actorPos.z) return false;
          return true;
        };

        const resolveLineUnit = (
          targetOwner: CombatPlayerState,
          kind: CombatActorKind,
          tPos: GridCoord,
        ): "EVADED" | "MISSED" | "HIT" | "SKIPPED" => {
          if (isInsideChurchBuilding(map, tPos)) return "SKIPPED";
          if (
            isUnitProtectedByBoundedField(activeFieldsBeforeStrike, attacker.playerId, actorPos, tPos) ||
            !hasUnobstructedRay(map, actorPos, tPos, actorBlockedDoors, activeSmokeTiles)
          ) {
            return "SKIPPED";
          }
          const inLineNow = isPosInLine(tPos);
          const prePos = getStartPos(targetOwner, kind);
          const wasInLineBefore = Boolean(prePos && isPosInLine(prePos));
          const didMove = Boolean(prePos && !coordsEqual(prePos, tPos));

          let forceHitFromEvasionFail = false;
          let evasionCheck: ReactionAttributeCheckResult | null = null;

          if (!inLineNow) {
            if (spec.range > 2 && wasInLineBefore && didMove && !targetOwner.isSleeping) {
              evasionCheck = rollReactionAttributeCheck(
                getUnitNormalizedAgi(targetOwner, kind),
                reactionCheckMode,
                rng,
              );
              if (evasionCheck.passed) {
                lineEvadedCount += 1;
                attacker.combatCooldownTurns = 2;
                targetOwner.combatCooldownTurns = 2;
                markPvpCombat(attacker.playerId, targetOwner.playerId);
                recordDaytimeAggressor(attacker.playerId, actor, kind, actorPos);
                p4Details.push(
                  `${targetOwner.displayName}'s ${kind.toLowerCase()} passed AGI evasion (1d100: ${evasionCheck.roll} < ${evasionCheck.threshold}) and moved out of ${spec.name}!`,
                );
                reactionResolutions.push({
                  id: nextReactionId(),
                  turnNumber,
                  kind: "RANGED_EVADE_PASS",
                  attackerPlayerId: attacker.playerId,
                  attackerKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind: kind,
                  skillLabel: spec.name,
                  redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, isNp),
                  isNp,
                  roll: evasionCheck.roll,
                  targetAgiThreshold: evasionCheck.threshold,
                  passed: true,
                  damage: 0,
                });
                events.push({
                  phase: 4,
                  visibility: isNp ? "PUBLIC" : "INVOLVED_OR_LOS",
                  kind: "REACTION_CHECK",
                  reactionKind: "RANGED_EVADE_PASS",
                  actorPlayerId: attacker.playerId,
                  actorKind: actor,
                  targetPlayerId: targetOwner.playerId,
                  targetKind: kind,
                  pos: actorPos,
                  targetPos: tPos,
                  skillLabel: spec.name,
                  redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, isNp),
                  isNp,
                  roll: evasionCheck.roll,
                  threshold: evasionCheck.threshold,
                  passed: true,
                  damage: 0,
                });
                return "EVADED";
              }
              forceHitFromEvasionFail = true;
            } else {
              return "SKIPPED";
            }
          }

          lineHitCount += 1;
          const { derived: tMasterDerived } = getPlayerMasterEffective(targetOwner);
          const { derived: tServantDerived } = getPlayerServantEffective(targetOwner);
          let dodge =
            kind === "MASTER" ? tMasterDerived.dodge : tServantDerived.dodge;
          if (kind === "MASTER" && hasStatus(targetOwner.masterStatuses, "OPTICAL_CLOAK")) {
            dodge += 20;
          }
          if (kind === "SERVANT" && hasStatus(targetOwner.servantStatuses, "INSTINCT")) {
            dodge += 25;
          }
          if (kind === "SERVANT" && isDiarmuidEyeOfTheMindActive(targetOwner)) {
            dodge += 10;
          }
          const isSleepAmbush = Boolean(targetOwner.isSleeping);
          let baseActorHit =
            actor === "MASTER"
              ? masterDerived.hitRanged
              : servantDerived.hitRanged;
          if (
            hasStatus(
              actor === "MASTER" ? attacker.masterStatuses : attacker.servantStatuses,
              "BLINDED",
            )
          ) {
            baseActorHit -= 30;
          }
          if (actor === "MASTER" && hasStatus(attacker.masterStatuses, "THERMAL_VISION")) {
            baseActorHit += 15;
          }
          if (hasPerch) baseActorHit += 15;
          const critPct = actor === "MASTER" ? 5 : servantDerived.critAndCcResist;
          const hitChance = isSleepAmbush
            ? 100
            : isNp
              ? rngMode === "FORCE_MISS"
                ? 15
                : 98
              : computeHitChance(baseActorHit, dodge, 0);
          const { hit, crit } = isSleepAmbush
            ? { hit: true, crit: false }
            : forceHitFromEvasionFail
              ? {
                  hit: true,
                  crit:
                    hasPerch ||
                    rngMode === "FORCE_CRIT" ||
                    (rngMode === "NORMAL" && rng() * 100 <= critPct),
                }
              : rollHitAndCrit(hitChance, critPct, hasPerch, rngMode, rng);
          if (hasPerch) removeStatus(attacker.masterStatuses, "SNIPER_PERCH");

          attacker.combatCooldownTurns = 2;
          targetOwner.combatCooldownTurns = 2;
          markPvpCombat(attacker.playerId, targetOwner.playerId);
          recordDaytimeAggressor(attacker.playerId, actor, kind, actorPos);
          offensiveActorsThisTurn.add(attacker.playerId);
          if (actor === "MASTER") {
            for (const witness of players) {
              if (witness.playerId === attacker.playerId || witness.eliminated) continue;
              if (hasLineOfSight(map, witness.pos, actorPos).visible) {
                const wDef = getMasterDef(witness.masterId);
                const wNbSpeed = computeMasterDerived(wDef.stats, wDef.passiveFlags).notebookSpeed;
                addNotebookDelta(witness.playerId, attacker.playerId, Math.round(30 * wNbSpeed), 0, 0, true);
              }
            }
          }
          if (!hit) {
            p4Details.push(`${spec.name} missed ${targetOwner.displayName}'s ${kind.toLowerCase()}.`);
            events.push({
              phase: 4,
              visibility: isNp ? "PUBLIC" : "INVOLVED_OR_LOS",
              kind: "ATTACK_MISS",
              actorPlayerId: attacker.playerId,
              actorKind: actor,
              targetPlayerId: targetOwner.playerId,
              targetKind: kind,
              pos: actorPos,
              targetPos: tPos,
              skillLabel: spec.name,
              redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, isNp),
              isNp,
              hitPct: hitChance,
            });
            return "MISSED";
          }

          const endRed =
            kind === "MASTER"
              ? getPlayerMasterEffective(targetOwner).derived.endDamageReduction
              : tServantDerived.endDamageReduction;
          let otherRed = getMasterDamageReduction(targetOwner, kind);
          if (kind === "SERVANT" && targetOwner.servantId === "artoria" && spec.damageType === "MAGICAL") {
            otherRed += 30;
          }
          if (kind === "SERVANT" && hasStatus(targetOwner.servantStatuses, "GOLDEN_ARMOR")) {
            otherRed += 35;
          }

          const entityMult =
            actor === "MASTER" && kind === "SERVANT"
              ? (spec.entityMultVsServant ?? 0.5)
              : 1;

          const dmg = computeFinalDamage({
            rawDamage: rawDmg,
            critMult: isSleepAmbush ? SLEEP_AMBUSH_DAMAGE_MULTIPLIER : crit ? 1.5 : 1,
            entityMult,
            targetEndReductionPct: endRed,
            otherReductionsPct: otherRed,
          });

          // Apply damage + optional 2-tile Push & Rooftop Fall (+35 flat physical) on Strike Air
          let fallDamage = 0;
          let pushedPos: GridCoord = { ...tPos };
          if (attacker.servantId === "artoria" && action.slot === "SKILL_4") {
            const rawDx = action.targetTile!.x - actorPos.x;
            const rawDy = action.targetTile!.y - actorPos.y;
            const fallbackDx = tPos.x - actorPos.x;
            const fallbackDy = tPos.y - actorPos.y;
            const dirX = rawDx !== 0 || rawDy !== 0 ? rawDx : fallbackDx;
            const dirY = rawDx !== 0 || rawDy !== 0 ? rawDy : fallbackDy;
            const pushStepX = Math.sign(dirX);
            const pushStepY = Math.sign(dirY);

            const isTileFree = (x: number, y: number, z: HeightLayer) =>
              !players.some(
                (o) =>
                  !o.eliminated &&
                  ((o.pos.x === x && o.pos.y === y && o.pos.z === z) ||
                    (o.servantMaterialized &&
                      o.servantPos.x === x &&
                      o.servantPos.y === y &&
                      o.servantPos.z === z)),
              );

            for (let s = 0; s < 2; s++) {
              let nx = pushedPos.x + pushStepX;
              let ny = pushedPos.y + pushStepY;
              if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) break;

              if (pushedPos.z === 2 && !isTileWalkable(map, nx, ny, 2)) {
                if (isTileWalkable(map, nx, ny, 0) && isTileFree(nx, ny, 0)) {
                  pushedPos = { x: nx, y: ny, z: 0 };
                  fallDamage = 35;
                  break;
                }
              }
              if (!isTileWalkable(map, nx, ny, pushedPos.z) || !isTileFree(nx, ny, pushedPos.z)) {
                // Fallback to dominant orthogonal axis if diagonal hits corner/wall
                const alt: GridCoord | null =
                  Math.abs(dirX) >= Math.abs(dirY) && pushStepX !== 0
                    ? { x: pushedPos.x + pushStepX, y: pushedPos.y, z: pushedPos.z }
                    : pushStepY !== 0
                      ? { x: pushedPos.x, y: pushedPos.y + pushStepY, z: pushedPos.z }
                      : null;
                if (alt && isTileWalkable(map, alt.x, alt.y, alt.z) && isTileFree(alt.x, alt.y, alt.z)) {
                  nx = alt.x;
                  ny = alt.y;
                } else {
                  break;
                }
              }
              pushedPos = { x: nx, y: ny, z: pushedPos.z };
            }
          }

          let lineExtraNote: string | undefined;
          if (actor === "MASTER" && attacker.masterId === "kirei" && action.slot === "SKILL_1") {
            addOrRefreshStatus(
              kind === "MASTER" ? targetOwner.masterStatuses : targetOwner.servantStatuses,
              "ROOTED",
              2,
            );
            lineExtraNote = "Rooted 1t";
          }

          const movedByPush =
            pushedPos.x !== tPos.x || pushedPos.y !== tPos.y || pushedPos.z !== tPos.z;
          const totalDmg = dmg + fallDamage;
          if (kind === "MASTER") {
            targetOwner.pos = pushedPos;
            applyMasterIncomingDamage(targetOwner, totalDmg, false, spec.name, p4Details);
            wakeFromSleepOnAmbush(targetOwner, totalDmg, spec.name);
            if (targetOwner.hp <= 0) recordElimination(targetOwner, attacker);
          } else {
            targetOwner.servantPos = pushedPos;
            const res = applyShieldAndHpDamage(
              targetOwner.servantHp,
              targetOwner.servantShield,
              totalDmg,
            );
            targetOwner.servantHp = res.nextHp;
            targetOwner.servantShield = res.nextShield;
            targetOwner.servantBarrierShield = Math.max(
              0,
              (targetOwner.servantBarrierShield ?? 0) - res.absorbed,
            );
            wakeFromSleepOnAmbush(targetOwner, totalDmg, spec.name);
            if (targetOwner.servantHp <= 0) recordElimination(targetOwner, attacker);
          }

          p4Details.push(
            `${spec.name} struck ${targetOwner.displayName}'s ${kind.toLowerCase()} for ${dmg}${fallDamage > 0 ? ` + ${fallDamage} Rooftop Fall!` : ""}${movedByPush ? ` → pushed to (${pushedPos.x},${pushedPos.y},z=${pushedPos.z})` : ""}${lineExtraNote ? ` [${lineExtraNote}]` : ""}${isSleepAmbush ? " [SLEEP AMBUSH 2×!]" : crit ? " CRIT!" : ""}`,
          );
          events.push({
            phase: 4,
            visibility: isNp ? "PUBLIC" : "INVOLVED_OR_LOS",
            kind: "ATTACK_HIT",
            actorPlayerId: attacker.playerId,
            actorKind: actor,
            targetPlayerId: targetOwner.playerId,
            targetKind: kind,
            pos: actorPos,
            targetPos: tPos,
            skillLabel: spec.name,
            redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, isNp),
            isNp,
            damage: dmg,
            fallDamage: fallDamage > 0 ? fallDamage : undefined,
            crit,
            pushedTo: movedByPush ? pushedPos : undefined,
            targetHpAfter: kind === "MASTER" ? targetOwner.hp : targetOwner.servantHp,
            targetHpMax: kind === "MASTER" ? targetOwner.hpMax : targetOwner.servantHpMax,
            extraNote: lineExtraNote,
          });
          if (evasionCheck && !evasionCheck.passed) {
            reactionResolutions.push({
              id: nextReactionId(),
              turnNumber,
              kind: "RANGED_EVADE_FAIL",
              attackerPlayerId: attacker.playerId,
              attackerKind: actor,
              targetPlayerId: targetOwner.playerId,
              targetKind: kind,
              skillLabel: spec.name,
              redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, isNp),
              isNp,
              roll: evasionCheck.roll,
              targetAgiThreshold: evasionCheck.threshold,
              passed: false,
              hit: true,
              damage: dmg,
              fallDamage: fallDamage > 0 ? fallDamage : undefined,
              crit,
              extraNote: lineExtraNote,
            });
            events.push({
              phase: 4,
              visibility: isNp ? "PUBLIC" : "INVOLVED_OR_LOS",
              kind: "REACTION_CHECK",
              reactionKind: "RANGED_EVADE_FAIL",
              actorPlayerId: attacker.playerId,
              actorKind: actor,
              targetPlayerId: targetOwner.playerId,
              targetKind: kind,
              pos: actorPos,
              targetPos: tPos,
              skillLabel: spec.name,
              redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, isNp),
              isNp,
              roll: evasionCheck.roll,
              threshold: evasionCheck.threshold,
              passed: false,
              damage: dmg,
              fallDamage: fallDamage > 0 ? fallDamage : undefined,
              crit,
              extraNote: lineExtraNote,
            });
          }
          return "HIT";
        };

        if (isNp) {
          for (const targetOwner of players) {
            if (targetOwner.playerId === attacker.playerId || targetOwner.eliminated) continue;
            const sawNp =
              hasLineOfSight(map, targetOwner.pos, actorPos, actorBlockedDoors).visible ||
              hasLineOfSight(map, targetOwner.pos, action.targetTile, actorBlockedDoors).visible;
            addNotebookDelta(targetOwner.playerId, attacker.playerId, 0, sawNp ? 950 : 500);
          }
        }

        if (spec.stopsAtFirstTarget) {
          type LineCandidate =
            | {
                dist: number;
                kind: "UNIT";
                owner: CombatPlayerState;
                unitKind: CombatActorKind;
                pos: GridCoord;
              }
            | { dist: number; kind: "NPC"; npc: AuthoritativeNpcState }
            | { dist: number; kind: "BOUNDED_FIELD"; field: AuthoritativeBoundedField };

          const candidates: LineCandidate[] = [];
          for (const targetOwner of players) {
            if (targetOwner.playerId === attacker.playerId || targetOwner.eliminated) continue;
            const mPre = getStartPos(targetOwner, "MASTER");
            const mRef = !isPosInLine(targetOwner.pos) && mPre && isPosInLine(mPre) ? mPre : targetOwner.pos;
            candidates.push({
              dist: Math.hypot(mRef.x - actorPos.x, mRef.y - actorPos.y),
              kind: "UNIT",
              owner: targetOwner,
              unitKind: "MASTER",
              pos: targetOwner.pos,
            });
            if (targetOwner.servantMaterialized) {
              const sPre = getStartPos(targetOwner, "SERVANT");
              const sRef =
                !isPosInLine(targetOwner.servantPos) && sPre && isPosInLine(sPre)
                  ? sPre
                  : targetOwner.servantPos;
              candidates.push({
                dist: Math.hypot(sRef.x - actorPos.x, sRef.y - actorPos.y),
                kind: "UNIT",
                owner: targetOwner,
                unitKind: "SERVANT",
                pos: targetOwner.servantPos,
              });
            }
          }
          for (const npc of npcs) {
            if (!isNpcActiveInPhase(npc, timeInfo.phase) || !isPosInLine(npc.pos)) continue;
            if (
              isUnitProtectedByBoundedField(activeFieldsBeforeStrike, attacker.playerId, actorPos, npc.pos) ||
              !hasUnobstructedRay(map, actorPos, npc.pos, actorBlockedDoors, activeSmokeTiles)
            ) {
              continue;
            }
            candidates.push({
              dist: Math.hypot(npc.pos.x - actorPos.x, npc.pos.y - actorPos.y),
              kind: "NPC",
              npc,
            });
          }
          if (actorPos.z === 0) {
            for (const field of activeFieldsBeforeStrike) {
              if (field.status !== "ACTIVE" || field.ownerPlayerId === attacker.playerId) continue;
              if (getViewerBasePts(attacker.playerId, field.ownerPlayerId) < 700) continue;
              const b = map.buildings.find((bld) => bld.id === field.buildingId);
              if (!b) continue;
              const touchesBarrierPerimeter =
                field.id === aimField?.id ||
                doesTileListOverlapBuilding(b, tiles) ||
                tiles.some(
                  (t) =>
                    distPointToBuilding(t, b) <= 1 &&
                    Math.hypot(t.x - actorPos.x, t.y - actorPos.y) <= effRange + 0.5,
                );
              if (touchesBarrierPerimeter) {
                candidates.push({
                  dist: distPointToBuilding(actorPos, b),
                  kind: "BOUNDED_FIELD",
                  field,
                });
              }
            }
          }

          candidates.sort((a, b) => a.dist - b.dist);
          const mult = getBoundedFieldDamageMultiplier(actor, charId, action.slot);
          for (const cand of candidates) {
            if (cand.kind === "UNIT") {
              const outcome = resolveLineUnit(cand.owner, cand.unitKind, cand.pos);
              if (outcome === "HIT") break;
            } else if (cand.kind === "NPC") {
              if (killNpcIfHit(cand.npc, attacker, actor, spec.name)) {
                lineHitCount += 1;
                break;
              }
            } else {
              lineHitCount += 1;
              applyBoundedFieldDamage(attacker, actor, cand.field, rawDmg, mult, spec.name, isNp);
              break;
            }
          }
        } else {
          for (const targetOwner of players) {
            if (targetOwner.playerId === attacker.playerId || targetOwner.eliminated) continue;
            resolveLineUnit(targetOwner, "MASTER", targetOwner.pos);
            if (targetOwner.servantMaterialized) {
              resolveLineUnit(targetOwner, "SERVANT", targetOwner.servantPos);
            }
          }
          for (const npc of npcs) {
            if (!isNpcActiveInPhase(npc, timeInfo.phase)) continue;
            if (!isPosInLine(npc.pos)) continue;
            if (
              isUnitProtectedByBoundedField(activeFieldsBeforeStrike, attacker.playerId, actorPos, npc.pos) ||
              !hasUnobstructedRay(map, actorPos, npc.pos, actorBlockedDoors)
            ) {
              continue;
            }
            if (killNpcIfHit(npc, attacker, actor, spec.name)) {
              lineHitCount += 1;
            }
          }
          if (actorPos.z === 0 || (isNp && canObserverSeeLayer(actorPos.z, 0))) {
            const mult = getBoundedFieldDamageMultiplier(actor, charId, action.slot);
            for (const field of activeFieldsBeforeStrike) {
              if (field.status !== "ACTIVE" || field.ownerPlayerId === attacker.playerId) continue;
              if (getViewerBasePts(attacker.playerId, field.ownerPlayerId) < 700) continue;
              const b = map.buildings.find((bld) => bld.id === field.buildingId);
              if (!b) continue;
              const touchesBarrierPerimeter =
                field.id === aimField?.id ||
                doesTileListOverlapBuilding(b, tiles) ||
                tiles.some(
                  (t) =>
                    distPointToBuilding(t, b) <= 1 &&
                    Math.hypot(t.x - actorPos.x, t.y - actorPos.y) <= effRange + 0.5,
                );
              if (touchesBarrierPerimeter) {
                lineHitCount += 1;
                applyBoundedFieldDamage(attacker, actor, field, rawDmg, mult, spec.name, isNp);
              }
            }
          }
        }
        if (lineHitCount === 0 && lineEvadedCount === 0) {
          p4Details.push(`${spec.name} ${spec.stopsAtFirstTarget ? "shot" : "beam"} struck empty line toward (${action.targetTile.x},${action.targetTile.y}).`);
          events.push({
            phase: 4,
            visibility: isNp ? "PUBLIC" : "PRIVATE_ACTOR",
            kind: "LINE_EMPTY",
            actorPlayerId: attacker.playerId,
            actorKind: actor,
            pos: actorPos,
            targetPos: action.targetTile,
            skillLabel: spec.name,
            redactedSkillLabel: getRedactedSkillLabel(actor, action.slot, isNp),
            isNp,
          });
        }
      }
    }
  }

  // =========================================================================
  // DAYTIME COMBAT PENALTY (3t Global Alert + +35% Master & Servant Intel)
  // =========================================================================
  const nextDaytimeAlerts: DaytimeAlertMarker[] = rawDaytimeAlerts
    .map((a) => ({ ...a, pos: { ...a.pos }, turnsRemaining: a.turnsRemaining - 1 }))
    .filter((a) => a.turnsRemaining > 0);
  const daytimeBreaches: DaytimeBreachRecord[] = [];

  if (timeInfo.phase === "DAY" && daytimeAggressors.size > 0) {
    for (const [offenderId, breachPos] of daytimeAggressors.entries()) {
      const offender = byId.get(offenderId);
      if (!offender || offender.isDummy) continue;
      const witnessedByCivilian = npcs.some(
        (npc) =>
          isNpcActiveInPhase(npc, timeInfo.phase) &&
          hasLineOfSight(map, npc.pos, breachPos, undefined, activeSmokeTiles).visible,
      );
      if (!witnessedByCivilian) continue;

      offender.daytimeOffenses = (offender.daytimeOffenses ?? 0) + 1;
      const repeatOffense = offender.daytimeOffenses >= 2;
      daytimeBreaches.push({
        offenderPlayerId: offenderId,
        pos: { ...breachPos },
        repeatOffense,
      });

      for (const rival of players) {
        if (rival.playerId === offenderId || rival.eliminated) continue;
        addNotebookDelta(rival.playerId, offenderId, 350, 350);
      }

      const alertId = `day_alert_${offenderId}`;
      const existingIdx = nextDaytimeAlerts.findIndex((a) => a.id === alertId);
      const marker: DaytimeAlertMarker = {
        id: alertId,
        offenderSlotIndex: 0,
        pos: { ...breachPos },
        turnsRemaining: 3,
        createdTurn: turnNumber,
        repeatOffense,
      };
      if (existingIdx >= 0) nextDaytimeAlerts[existingIdx] = marker;
      else nextDaytimeAlerts.push(marker);

      const breachMsg = `BREACH OF MAGECRAFT SECRECY! Daytime combat detected at (${breachPos.x},${breachPos.y},z=${breachPos.z}) — +35% Intel on aggressor for all Masters (3t global ping)${repeatOffense ? " [REPEAT OFFENSE!]" : ""}!`;
      p4Details.push(breachMsg);
      events.push({
        phase: 4,
        visibility: "PUBLIC",
        kind: "RAW_PUBLIC",
        detailText: breachMsg,
      });
      if (repeatOffense) {
        postChurchContract(offender, "DAYTIME_REPEAT_OFFENSE");
      }
    }
  }

  // =========================================================================
  // END-OF-TURN CLEANUP: Cooldowns, Statuses, Auto Combat <-> Exploration Mode
  // =========================================================================
  for (const p of players) {
    p.pendingMovePath = [];
    p.pendingSprint = false;
    p.pendingStairTarget = null;
    p.pendingTransit = null;
    p.pendingServantMovePath = [];
    p.pendingServantStairTarget = null;
    p.pendingMasterAction = null;
    p.pendingServantAction = null;

    p.masterCooldowns = tickCooldowns(p.masterCooldowns);
    p.servantCooldowns = tickCooldowns(p.servantCooldowns);
    if ((p.volumenCooldownTurns ?? 0) > 0) {
      p.volumenCooldownTurns = Math.max(0, (p.volumenCooldownTurns ?? 0) - 1);
      if (p.masterId === "kayneth" && p.volumenCooldownTurns === 0) {
        p4Details.push(
          `${p.displayName}: Volumen Hydrargyrum recharged (ready to block up to 130 dmg).`,
        );
      }
    }
    if (!p.eliminated && hasStatus(p.masterStatuses, "POISONED")) {
      p.hp = Math.max(0, p.hp - 20);
      const pMsg = `${p.displayName} suffered 20 Venom Poison damage (HP ${p.hp}/${p.hpMax}).`;
      p4Details.push(pMsg);
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_poison_master`,
        recipientPlayerId: p.playerId,
        kind: "ITEM_USED",
        message: pMsg,
        turnNumber,
      });
      if (p.hp <= 0) recordElimination(p, null);
    }
    if (!p.eliminated && p.servantMaterialized && hasStatus(p.servantStatuses, "POISONED")) {
      p.servantHp = Math.max(0, p.servantHp - 20);
      const spMsg = `${p.displayName}'s Servant suffered 20 Venom Poison damage (HP ${p.servantHp}/${p.servantHpMax}).`;
      p4Details.push(spMsg);
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_poison_servant`,
        recipientPlayerId: p.playerId,
        kind: "ITEM_USED",
        message: spMsg,
        turnNumber,
      });
      if (p.servantHp <= 0) recordElimination(p, null);
    }
    if (!p.eliminated && !isInsideChurchBuilding(map, p.pos) && hasStatus(p.masterStatuses, "BLEEDING")) {
      const bleedStatus = p.masterStatuses.find((s) => s.kind === "BLEEDING");
      const bleedSource = bleedStatus?.sourcePlayerId ? byId.get(bleedStatus.sourcePlayerId) ?? null : null;
      p.hp = Math.max(0, p.hp - 15);
      const bMsg = `${p.displayName} suffered 15 Physical Bleed damage (HP ${p.hp}/${p.hpMax}).`;
      p4Details.push(bMsg);
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_bleed_master`,
        recipientPlayerId: p.playerId,
        kind: "BLEED_TICK",
        message: bMsg,
        turnNumber,
      });
      if (p.hp <= 0) recordElimination(p, bleedSource);
    }
    if (
      !p.eliminated &&
      p.servantMaterialized &&
      !isInsideChurchBuilding(map, p.servantPos) &&
      hasStatus(p.servantStatuses, "BLEEDING")
    ) {
      const bleedStatus = p.servantStatuses.find((s) => s.kind === "BLEEDING");
      const bleedSource = bleedStatus?.sourcePlayerId ? byId.get(bleedStatus.sourcePlayerId) ?? null : null;
      p.servantHp = Math.max(0, p.servantHp - 15);
      const sbMsg = `${p.displayName}'s Servant suffered 15 Physical Bleed damage (HP ${p.servantHp}/${p.servantHpMax}).`;
      p4Details.push(sbMsg);
      personalAlerts.push({
        id: `alert_${turnNumber}_${p.playerId}_bleed_servant`,
        recipientPlayerId: p.playerId,
        kind: "BLEED_TICK",
        message: sbMsg,
        turnNumber,
      });
      if (p.servantHp <= 0) recordElimination(p, bleedSource);
    }
    const masterBarrier = p.masterStatuses.find((s) => s.kind === "ELEGANT_BARRIER");
    if (masterBarrier && masterBarrier.turnsRemaining <= 1 && (p.masterBarrierShield ?? 0) > 0) {
      p.shield = Math.max(0, p.shield - (p.masterBarrierShield ?? 0));
      p.masterBarrierShield = 0;
    }
    const servantBarrier = p.servantStatuses.find((s) => s.kind === "ELEGANT_BARRIER");
    if (servantBarrier && servantBarrier.turnsRemaining <= 1 && (p.servantBarrierShield ?? 0) > 0) {
      p.servantShield = Math.max(0, p.servantShield - (p.servantBarrierShield ?? 0));
      p.servantBarrierShield = 0;
    }
    const sadisticStatus = p.masterStatuses.find((s) => s.kind === "SADISTIC_ADRENALINE");
    if (sadisticStatus) {
      const targetPos = resolveMarkedSadisticPos(p);
      if (!targetPos) {
        removeStatus(p.masterStatuses, "SADISTIC_ADRENALINE");
      } else {
        const ownerDoors = getBlockedDoorKeysForPlayer(map, boundedFields, p.playerId);
        const inLosNow = hasLineOfSight(map, p.pos, targetPos, ownerDoors, activeSmokeTiles).visible;
        if (inLosNow) {
          sadisticStatus.outOfLosGraceTurns = 0;
        } else if ((sadisticStatus.outOfLosGraceTurns ?? 0) >= 1) {
          removeStatus(p.masterStatuses, "SADISTIC_ADRENALINE");
        } else {
          sadisticStatus.outOfLosGraceTurns = 1;
        }
      }
    }
    p.masterStatuses = tickStatuses(p.masterStatuses);
    p.servantStatuses = tickStatuses(p.servantStatuses);
    if (!bruteForceDestroyedOwners.has(p.playerId)) {
      p.boundedRebuildCooldownTurns = Math.max(0, (p.boundedRebuildCooldownTurns ?? 0) - 1);
    }
    if (
      !p.eliminated &&
      p.inventory &&
      p.inventory.equippedMobility &&
      p.inventory.equippedMobility !== "NONE"
    ) {
      const prevTurns =
        p.inventory.equippedMobilityTurnsRemaining ?? MOBILITY_GEAR_DURATION_TURNS;
      const nextTurns = Math.max(0, prevTurns - 1);
      if (nextTurns <= 0) {
        const expiredName = getMobilityGearDefinition(p.inventory.equippedMobility).name;
        p.inventory.equippedMobility = "NONE";
        p.inventory.equippedMobilityTurnsRemaining = 0;
        personalAlerts.push({
          id: `alert_${turnNumber}_${p.playerId}_mobility_expired`,
          recipientPlayerId: p.playerId,
          kind: "SHOP_NOTICE",
          message: `${expiredName} wore out after ${MOBILITY_GEAR_DURATION_TURNS} turns — back on foot.`,
          turnNumber,
        });
      } else {
        p.inventory.equippedMobilityTurnsRemaining = nextTurns;
      }
    }

    if (p.eliminated) {
      p.servantMaterialized = false;
      continue;
    }

    // Auto-switch between EXPLORATION (10/18) and COMBAT (5/10)
    const enemyServantPositions = players
      .filter((o) => o.playerId !== p.playerId && !o.eliminated && o.servantMaterialized)
      .map((o) => o.servantPos);
    const enemyZoc = computeZocTileKeys(map, enemyServantPositions);
    const inZoc =
      enemyZoc.has(tileKey(p.pos.x, p.pos.y, p.pos.z)) ||
      (p.servantMaterialized && enemyZoc.has(tileKey(p.servantPos.x, p.servantPos.y, p.servantPos.z)));
    const seesEnemyServant = enemyServantPositions.some(
      (ep) =>
        hasLineOfSight(map, p.pos, ep).visible ||
        (p.servantMaterialized && hasLineOfSight(map, p.servantPos, ep).visible),
    );

    if (seesEnemyServant || inZoc || p.combatCooldownTurns > 0) {
      p.movementMode = "COMBAT";
      if (!seesEnemyServant && !inZoc && p.combatCooldownTurns > 0) {
        p.combatCooldownTurns -= 1;
      }
    } else {
      p.movementMode = "EXPLORATION";
      if (p.masterId === "kariya" && p.hp > 0 && p.hp < p.hpMax) {
        const healed = applyUnitHpHeal(p, "MASTER", CREST_WORMS_OOC_REGEN_HP, "Crest Worms", p2Details);
        if (healed > 0) {
          p2Details.push(
            `${p.displayName}: Crest Worms regenerated +${healed} HP out of combat (${p.hp}/${p.hpMax}).`,
          );
        }
      }
    }

    // Anti-Camping Detection (>24 consecutive turns without fighting another Master/Servant)
    if (!p.isDummy) {
      if (pvpCombatParticipantsThisTurn.has(p.playerId)) {
        p.campingTurns = 0;
      } else {
        p.campingTurns = (p.campingTurns ?? 0) + 1;
        if (p.campingTurns > ANTI_CAMPING_THRESHOLD_TURNS) {
          postChurchContract(p, "CAMPING");
        }
      }
    }
  }

  const phase1: PhaseLogEntry = {
    phase: 1,
    phaseName: "Reactions & Command Seals",
    summary:
      p1Details.length > 0
        ? `${p1Details.length} Reaction / C4 event(s) resolved.`
        : "No Command Seals or Reaction skills triggered.",
    details: p1Details,
  };

  const phase2: PhaseLogEntry = {
    phase: 2,
    phaseName: "Buffs, Utility & Stamina",
    summary:
      sprintersCount > 0 || p2Details.length > 0
        ? `${p2Details.length} buff/upkeep update(s) processed.`
        : "Standard Stamina regeneration & status upkeep processed.",
    details: p2Details,
  };

  const phase3: PhaseLogEntry = {
    phase: 3,
    phaseName: "Simultaneous Movement (AGI Tiebreak)",
    summary:
      collisionCount > 0
        ? `Resolved movement with ${collisionCount} collision(s).`
        : p3Details.length > 0
          ? `Resolved ${p3Details.length} movement(s); 0 collisions.`
          : "All units held position.",
    details: p3Details,
  };

  const phase4: PhaseLogEntry = {
    phase: 4,
    phaseName: "Attacks, Offensive Skills & Noble Phantasms",
    summary:
      p4Details.length > 0
        ? `${p4Details.length} combat event(s) resolved.`
        : "No offensive attacks queued this turn.",
    details: p4Details,
  };

  const nextTurnNumber = turnNumber + 1;
  const nextTurnInDay = turnInDay >= TURNS_PER_DAY ? 1 : turnInDay + 1;
  const nextDay = turnInDay >= TURNS_PER_DAY ? day + 1 : day;
  const nextTimeInfo = getTurnTimeInfo(nextTurnInDay);

  if (nextTurnInDay === DAY_TURNS + 1 && boundedFields.length > 0) {
    const { alerts } = evaluateNightfallBoundedRolls({
      map,
      boundedFields,
      players,
      turnNumber,
      reactionCheckMode,
      rng,
    });
    for (const a of alerts) {
      personalAlerts.push(a);
      events.push({
        phase: 2,
        visibility: "PRIVATE_ACTOR",
        kind: "RAW_PRIVATE",
        actorPlayerId: a.recipientPlayerId,
        detailText: a.message,
      });
    }
  }

  if (nextTurnInDay === 1) {
    footprints = [];
    for (const p of players) {
      p.footprintsRevealedUntilTurn = 0;
      if (p.eliminated || p.isDummy) continue;
      if (p.isSleeping) {
        p.isSleeping = false;
        personalAlerts.push({
          id: `alert_${turnNumber}_${p.playerId}_dawn_wake`,
          recipientPlayerId: p.playerId,
          kind: "SLEEP_WOKE_UP",
          message: "Dawn broke (06:00) — you woke up rested for the Day.",
          turnNumber,
        });
      }
      const stipend = getDailyStipendYen(p.masterId);
      p.yen = (p.yen ?? 0) + stipend;
      const mWound = p.masterStatuses.find((s) => s.kind === "TWIN_SPEAR_WOUND");
      if (mWound && mWound.maxHpReduction) {
        p.hpMax += mWound.maxHpReduction;
        removeStatus(p.masterStatuses, "TWIN_SPEAR_WOUND");
      }
      const sWound = p.servantStatuses.find((s) => s.kind === "TWIN_SPEAR_WOUND");
      if (sWound && sWound.maxHpReduction) {
        p.servantHpMax += sWound.maxHpReduction;
        removeStatus(p.servantStatuses, "TWIN_SPEAR_WOUND");
      }
    }

    // +5%/Day (+50 pts) global Master Notebook progress at every Dawn rollover
    for (const viewer of players) {
      if (viewer.eliminated || viewer.isDummy) continue;
      for (const target of players) {
        if (target.playerId === viewer.playerId || target.eliminated || target.isDummy) continue;
        addNotebookDelta(viewer.playerId, target.playerId, 50, 0);
      }
    }
    p2Details.push("Dawn Global Progress: All Masters gained +5% Master Notebook intel.");

    for (const field of boundedFields) {
      if (field.status !== "ACTIVE") continue;
      const owner = byId.get(field.ownerPlayerId);
      if (!owner || owner.eliminated) continue;
      const upkeep = getBoundedFieldBuildCost(field.level, owner.masterId).upkeepManaPerDay;
      if (owner.mana >= upkeep) {
        owner.mana -= upkeep;
      } else {
        owner.mana = 0;
        field.hp = Math.max(1, field.hp - Math.round(field.hpMax * 0.25));
        personalAlerts.push({
          id: `alert_${turnNumber}_${owner.playerId}_bf_upkeep`,
          recipientPlayerId: owner.playerId,
          kind: "BOUNDED_FIELD_BUILT",
          message: `Insufficient Mana for daily Bounded Field upkeep (${upkeep} Mana) — barrier decayed to ${field.hp}/${field.hpMax} HP.`,
          turnNumber,
        });
      }
    }

    // Servant Daily Base Mana Upkeep (Master Mana -> Servant Mana -> forced Spirit Form + 10% starvation penalty)
    for (const p of players) {
      if (p.eliminated || p.isDummy) continue;
      const sDef = getServantDef(p.servantId);
      const dailyUpkeep = getServantDailyManaUpkeep(p.servantId);
      if (dailyUpkeep <= 0) {
        if (p.servantId === "gilles") {
          const msg = `${sDef.trueName} (${sDef.servantClass}): 0 Daily Mana Upkeep (Prelati's Spellbook).`;
          p2Details.push(msg);
        }
        continue;
      }
      const paidMaster = Math.min(p.mana, dailyUpkeep);
      p.mana -= paidMaster;
      const rem = dailyUpkeep - paidMaster;
      const paidServant = Math.min(p.servantMana, rem);
      p.servantMana -= paidServant;
      const unpaid = rem - paidServant;

      if (unpaid > 0) {
        p.servantMaterialized = false;
        p.servantPos = { ...p.pos };
        const starvationDmg = Math.max(1, Math.round(p.servantHpMax * 0.1));
        p.servantHp = Math.max(1, p.servantHp - starvationDmg);
        const msg = `Dawn Servant Upkeep unpaid (${unpaid}/${dailyUpkeep} Mana short)! ${sDef.trueName} collapsed into Spirit Form and lost ${starvationDmg} HP.`;
        p2Details.push(msg);
        personalAlerts.push({
          id: `alert_${turnNumber}_${p.playerId}_srv_upkeep_starve`,
          recipientPlayerId: p.playerId,
          kind: "MANA_UPKEEP",
          message: msg,
          turnNumber,
        });
      } else {
        const msg = `Dawn Servant Upkeep (${sDef.trueName}): paid ${dailyUpkeep} Mana (${paidMaster} Master, ${paidServant} Servant).`;
        p2Details.push(msg);
        personalAlerts.push({
          id: `alert_${turnNumber}_${p.playerId}_srv_upkeep`,
          recipientPlayerId: p.playerId,
          kind: "MANA_UPKEEP",
          message: msg,
          turnNumber,
        });
      }
    }
  }

  smokeClouds = smokeClouds
    .map((s) => ({ ...s, turnsRemaining: s.turnsRemaining - 1 }))
    .filter((s) => s.turnsRemaining > 0);
  scorchedZones = scorchedZones
    .map((z) => ({ ...z, turnsRemaining: z.turnsRemaining - 1 }))
    .filter((z) => z.turnsRemaining > 0);
  spySwarms = spySwarms
    .map((s) => ({ ...s, turnsRemaining: s.turnsRemaining - 1 }))
    .filter((s) => s.turnsRemaining > 0);
  insectPlagueZones = insectPlagueZones
    .map((z) => ({ ...z, turnsRemaining: z.turnsRemaining - 1 }))
    .filter((z) => z.turnsRemaining > 0);
  trailOfTerrorZones = trailOfTerrorZones
    .map((z) => ({ ...z, turnsRemaining: z.turnsRemaining - 1 }))
    .filter((z) => z.turnsRemaining > 0);

  return {
    players,
    traps,
    smokeClouds,
    scorchedZones,
    mercurySensors,
    mercurySensorDetections,
    spySwarms,
    insectPlagueZones,
    trailOfTerrorZones,
    groundDrops,
    footprints,
    npcs,
    killedNpcs,
    boundedFields,
    churchContracts,
    notebookDeltas: Array.from(notebookMap.values()),
    personalAlerts,
    reactionResolutions,
    commandSealActivations,
    daytimeAlerts: nextDaytimeAlerts,
    daytimeBreaches,
    eliminations,
    nextTurnNumber,
    nextDay,
    nextTurnInDay,
    nextTimeInfo,
    log: {
      turnNumber,
      day,
      turnInDay,
      dayPhase: timeInfo.phase,
      clockText: timeInfo.clockText,
      trigger,
      resolvedAt,
      phases: [phase1, phase2, phase3, phase4],
    },
    events,
  };
}

function getMasterAgiValue(masterId: string): number {
  return clamp(getMasterDef(masterId).stats.agi, 1, 100);
}

export interface RedactTurnLogParams {
  baseLog: TurnResolutionLog;
  events: TurnLogEvent[];
  viewer: {
    playerId: string;
    pos: GridCoord;
    servantPos: GridCoord | null;
  };
  players: Array<{
    playerId: string;
    displayName: string;
    servantClass: ServantClass;
    servantTrueName: string;
  }>;
  notebookByTargetId: Map<string, NotebookProgressRecord>;
  map: SectorMapData;
}

/**
 * Redacts turn resolution logs strictly per-viewer against Fog of Knowledge & LOS
 * so rival Master names, Servant True Names, private enemy upkeeps, and hidden HP never leak.
 */
export function redactTurnLogForViewer({
  baseLog,
  events,
  viewer,
  players,
  notebookByTargetId,
  map,
}: RedactTurnLogParams): TurnResolutionLog {
  const playerById = new Map(players.map((p) => [p.playerId, p]));

  const viewerHasLos = (coord?: GridCoord): boolean => {
    if (!coord) return false;
    return (
      hasLineOfSight(map, viewer.pos, coord).visible ||
      Boolean(viewer.servantPos && hasLineOfSight(map, viewer.servantPos, coord).visible)
    );
  };

  const formatUnitLabel = (playerId?: string, kind?: CombatActorKind): string => {
    if (!playerId) return kind === "SERVANT" ? "Unknown Servant" : "Unknown Figure";
    const info = playerById.get(playerId);
    if (!info) return kind === "SERVANT" ? "Unknown Servant" : "Unknown Figure";
    if (playerId === viewer.playerId) {
      return kind === "SERVANT" ? `Your ${info.servantTrueName}` : "Your Master";
    }
    const nb = notebookByTargetId.get(playerId);
    if (kind === "MASTER") {
      return (nb?.masterPts ?? 0) >= 500 ? info.displayName : "Unknown Figure";
    }
    const vis = getServantVisualState(nb?.servantPts ?? 0, nb?.servantIdentified ?? false);
    if (vis === "REVEALED") return info.servantTrueName;
    if (vis === "CLASS") return `Enemy ${info.servantClass}`;
    return "Unknown Servant";
  };

  const formatSkillLabel = (ev: TurnLogEvent): string => {
    if (!ev.skillLabel) return ev.redactedSkillLabel ?? "Action";
    if (ev.actorPlayerId === viewer.playerId) return ev.skillLabel;
    const nb = notebookByTargetId.get(ev.actorPlayerId ?? "");
    if (ev.actorKind === "MASTER") {
      return (nb?.masterPts ?? 0) >= 750 ? ev.skillLabel : (ev.redactedSkillLabel ?? "Master Skill");
    }
    if (ev.isNp || nb?.servantIdentified || (nb?.servantPts ?? 0) >= 1000) {
      return ev.skillLabel;
    }
    return ev.redactedSkillLabel ?? "Servant Skill";
  };

  const canSeeHp = (targetPlayerId?: string, targetKind?: CombatActorKind): boolean => {
    if (!targetPlayerId || !targetKind) return false;
    if (targetPlayerId === viewer.playerId) return true;
    const nb = notebookByTargetId.get(targetPlayerId);
    return targetKind === "MASTER"
      ? (nb?.masterPts ?? 0) >= 1000
      : (nb?.servantPts ?? 0) >= 750;
  };

  const phaseDetails: Record<1 | 2 | 3 | 4, string[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
  };

  for (const ev of events) {
    if (ev.visibility === "PRIVATE_ACTOR" && ev.actorPlayerId !== viewer.playerId) {
      continue;
    }
    if (ev.visibility === "INVOLVED_OR_LOS") {
      const involved =
        ev.actorPlayerId === viewer.playerId || ev.targetPlayerId === viewer.playerId;
      if (!involved && !viewerHasLos(ev.pos) && !viewerHasLos(ev.targetPos)) {
        continue;
      }
    }

    let line = "";
    switch (ev.kind) {
      case "RAW_PUBLIC":
      case "RAW_PRIVATE":
        line = ev.detailText ?? "";
        break;
      case "TRAP_HIT":
      case "ATTACK_HIT": {
        const actorLbl = formatUnitLabel(ev.actorPlayerId, ev.actorKind);
        const targetLbl = formatUnitLabel(ev.targetPlayerId, ev.targetKind);
        const skillLbl = formatSkillLabel(ev);
        const fallNote = ev.fallDamage ? ` + ${ev.fallDamage} Rooftop Fall!` : "";
        const pushNote = ev.pushedTo
          ? ` → pushed to (${ev.pushedTo.x},${ev.pushedTo.y},z=${ev.pushedTo.z})`
          : "";
        const critNote = ev.crit ? " CRIT!" : "";
        const hpNote =
          canSeeHp(ev.targetPlayerId, ev.targetKind) &&
          ev.targetHpAfter !== undefined &&
          ev.targetHpMax !== undefined
            ? ` (HP ${ev.targetHpAfter}/${ev.targetHpMax})`
            : "";
        line = `${actorLbl} (${skillLbl}) hit ${targetLbl} for ${ev.damage ?? 0}${fallNote}${pushNote}${critNote}${hpNote}.`;
        break;
      }
      case "ATTACK_MISS": {
        const actorLbl = formatUnitLabel(ev.actorPlayerId, ev.actorKind);
        const targetLbl = formatUnitLabel(ev.targetPlayerId, ev.targetKind);
        const skillLbl = formatSkillLabel(ev);
        const pctNote =
          ev.actorPlayerId === viewer.playerId && ev.hitPct !== undefined
            ? ` (${ev.hitPct}% hit)`
            : "";
        line = `${actorLbl} (${skillLbl}) missed ${targetLbl}${pctNote}.`;
        break;
      }
      case "ATTACK_OOR":
        line = ev.detailText ?? "";
        break;
      case "ATTACK_BYSTANDER": {
        const skillLbl = formatSkillLabel(ev);
        line = `${skillLbl} struck a civilian bystander (no Master present).`;
        break;
      }
      case "ATTACK_EMPTY": {
        const skillLbl = formatSkillLabel(ev);
        line = `${skillLbl} struck empty tile${ev.targetPos ? ` (${ev.targetPos.x},${ev.targetPos.y},z=${ev.targetPos.z})` : ""}.`;
        break;
      }
      case "AREA_EMPTY": {
        const skillLbl = formatSkillLabel(ev);
        line = `${skillLbl} hit empty area${ev.targetPos ? ` at (${ev.targetPos.x},${ev.targetPos.y},z=${ev.targetPos.z})` : ""}.`;
        break;
      }
      case "LINE_EMPTY": {
        const actorLbl = formatUnitLabel(ev.actorPlayerId, ev.actorKind);
        const skillLbl = formatSkillLabel(ev);
        line = `${actorLbl} (${skillLbl}) struck empty line${ev.targetPos ? ` toward (${ev.targetPos.x},${ev.targetPos.y})` : ""}.`;
        break;
      }
      case "MOVE_UNIT": {
        if (ev.actorPlayerId !== viewer.playerId && ev.actorKind === "MASTER") {
          const nb = notebookByTargetId.get(ev.actorPlayerId ?? "");
          if ((nb?.masterPts ?? 0) < 1000) {
            break;
          }
        }
        const actorLbl = formatUnitLabel(ev.actorPlayerId, ev.actorKind);
        line = `${actorLbl} ${ev.extraNote ?? "moved"}${ev.pos ? ` to (${ev.pos.x},${ev.pos.y},z=${ev.pos.z})` : ""}.`;
        break;
      }
      case "COLLISION": {
        const actorLbl = formatUnitLabel(ev.actorPlayerId, ev.actorKind);
        const blockerLbl = formatUnitLabel(ev.targetPlayerId, ev.targetKind);
        line = `Collision${ev.targetPos ? ` at (${ev.targetPos.x},${ev.targetPos.y},z=${ev.targetPos.z})` : ""}: ${blockerLbl} held tile; ${actorLbl} stopped${ev.pos ? ` at (${ev.pos.x},${ev.pos.y},z=${ev.pos.z})` : ""}.`;
        break;
      }
      case "REACTION_CHECK": {
        const actorLbl = formatUnitLabel(ev.actorPlayerId, ev.actorKind);
        const targetLbl = formatUnitLabel(ev.targetPlayerId, ev.targetKind);
        const skillLbl = formatSkillLabel(ev);
        const rollStr =
          ev.roll !== undefined
            ? ev.targetPlayerId === viewer.playerId && ev.threshold !== undefined
              ? ` (1d100: ${ev.roll} ${ev.passed ? "<" : "≥"} ${ev.threshold} AGI)`
              : ` (1d100: ${ev.roll})`
            : "";
        if (ev.reactionKind === "ENKIDU_AGI_PASS") {
          line = `${targetLbl} passed AGI check${rollStr} against ${actorLbl} (${skillLbl}) — moved first, then bound at destination.`;
        } else if (ev.reactionKind === "ENKIDU_AGI_FAIL") {
          line = `${targetLbl} failed AGI check${rollStr} against ${actorLbl} (${skillLbl}) — bound in Phase 1, movement canceled.`;
        } else if (ev.reactionKind === "RANGED_EVADE_PASS") {
          line = `${targetLbl} passed AGI evasion${rollStr} and dodged ${actorLbl} (${skillLbl}) while moving.`;
        } else if (ev.reactionKind === "RANGED_EVADE_FAIL") {
          const totalDmg = (ev.damage ?? 0) + (ev.fallDamage ?? 0);
          line = `${targetLbl} failed AGI evasion${rollStr} and took ${totalDmg} dmg from ${actorLbl} (${skillLbl}) while moving.`;
        }
        break;
      }
    }

    if (line) {
      phaseDetails[ev.phase].push(line);
    }
  }

  const nextPhases = baseLog.phases.map((p) => {
    const details = phaseDetails[p.phase];
    return {
      ...p,
      details,
      summary:
        details.length > 0
          ? `${details.length} visible event(s) logged.`
          : p.phase === 1
            ? "No visible reactions triggered."
            : p.phase === 2
              ? "Personal upkeep processed."
              : p.phase === 3
                ? "Visible movement resolved."
                : "No visible combat actions.",
    };
  }) as TurnResolutionLog["phases"];

  return {
    ...baseLog,
    phases: nextPhases,
  };
}

export interface BuildReactionNoticesParams {
  records: ReactionResolutionRecord[];
  viewerPlayerId: string;
  players: Array<{
    playerId: string;
    displayName: string;
    servantClass: ServantClass;
    servantTrueName: string;
  }>;
  notebookByTargetId: Map<string, NotebookProgressRecord>;
}

/**
 * Formats Reaction-phase and Ranged Evasion 1d100 attribute checks into timed dual-player
 * notifications strictly redacted per-viewer against Fog of Knowledge.
 */
export function buildReactionNoticesForViewer({
  records,
  viewerPlayerId,
  players,
  notebookByTargetId,
}: BuildReactionNoticesParams): ClientReactionNotice[] {
  const playerById = new Map(players.map((p) => [p.playerId, p]));

  const formatUnitLabel = (playerId: string, kind: CombatActorKind): string => {
    const info = playerById.get(playerId);
    if (!info) return kind === "SERVANT" ? "Unknown Servant" : "Unknown Figure";
    if (playerId === viewerPlayerId) {
      return kind === "SERVANT" ? `Your ${info.servantTrueName}` : "Your Master";
    }
    const nb = notebookByTargetId.get(playerId);
    if (kind === "MASTER") {
      return (nb?.masterPts ?? 0) >= 500 ? info.displayName : "Unknown Figure";
    }
    const vis = getServantVisualState(nb?.servantPts ?? 0, nb?.servantIdentified ?? false);
    if (vis === "REVEALED") return info.servantTrueName;
    if (vis === "CLASS") return `Enemy ${info.servantClass}`;
    return "Unknown Servant";
  };

  const formatSkillLabel = (r: ReactionResolutionRecord): string => {
    if (r.attackerPlayerId === viewerPlayerId) return r.skillLabel;
    const nb = notebookByTargetId.get(r.attackerPlayerId);
    if (r.attackerKind === "MASTER") {
      return (nb?.masterPts ?? 0) >= 750 ? r.skillLabel : r.redactedSkillLabel;
    }
    if (r.isNp || nb?.servantIdentified || (nb?.servantPts ?? 0) >= 1000) {
      return r.skillLabel;
    }
    return r.redactedSkillLabel;
  };

  const canSeeThreshold = (targetPlayerId: string, targetKind: CombatActorKind): boolean => {
    if (targetPlayerId === viewerPlayerId) return true;
    const nb = notebookByTargetId.get(targetPlayerId);
    return targetKind === "MASTER"
      ? (nb?.masterPts ?? 0) >= 1000
      : Boolean(nb?.servantIdentified || (nb?.servantPts ?? 0) >= 1000);
  };

  const notices: ClientReactionNotice[] = [];
  for (const r of records) {
    if (r.kind === "BOUNDED_BREACH_PASS" || r.kind === "BOUNDED_BREACH_FAIL") {
      if (r.attackerPlayerId !== viewerPlayerId) continue;
      const rollText = `1d100: ${r.roll} ${r.passed ? "<" : "≥"} ${r.targetAgiThreshold} INT`;
      notices.push({
        id: r.id,
        turnNumber: r.turnNumber,
        kind: r.kind,
        role: "ATTACKER",
        title: r.passed
          ? "Silent Breach: INT Check Passed"
          : "Silent Breach: INT Check Failed",
        message: r.passed
          ? `${r.skillLabel} succeeded (${rollText}) — crossed barrier silently without waking the owner!`
          : `${r.skillLabel} failed (${rollText}) — barrier remained sealed.`,
        roll: r.roll,
        threshold: r.targetAgiThreshold,
        passed: r.passed,
        durationMs: 6000,
      });
      continue;
    }

    if (r.attackerPlayerId !== viewerPlayerId && r.targetPlayerId !== viewerPlayerId) {
      continue;
    }
    const role: "ATTACKER" | "DEFENDER" =
      r.attackerPlayerId === viewerPlayerId ? "ATTACKER" : "DEFENDER";
    const attackerLbl = formatUnitLabel(r.attackerPlayerId, r.attackerKind);
    const targetLbl = formatUnitLabel(r.targetPlayerId, r.targetKind);
    const skillLbl = formatSkillLabel(r);
    const threshold = canSeeThreshold(r.targetPlayerId, r.targetKind)
      ? r.targetAgiThreshold
      : undefined;
    const rollText =
      threshold !== undefined
        ? `1d100: ${r.roll} ${r.passed ? "<" : "≥"} ${threshold} AGI`
        : `1d100: ${r.roll}`;
    const totalDmg = (r.damage ?? 0) + (r.fallDamage ?? 0);
    const critNote = r.crit ? " (CRIT)" : "";
    const extra = r.extraNote ? ` · ${r.extraNote}` : "";

    let title = "";
    let message = "";

    if (r.kind === "ENKIDU_AGI_PASS") {
      title = "Enkidu Reaction: AGI Check Passed";
      message =
        role === "DEFENDER"
          ? `${targetLbl} passed ${skillLbl} AGI check (${rollText}) — completed movement before being bound${r.hit ? ` for ${totalDmg} dmg${critNote}` : " (attack missed)"}.`
          : `${targetLbl} passed ${skillLbl} AGI check (${rollText}) — moved first, then struck at destination${r.hit ? ` for ${totalDmg} dmg${critNote}` : " (missed)"}.`;
    } else if (r.kind === "ENKIDU_AGI_FAIL") {
      title = "Enkidu Reaction: AGI Check Failed";
      message =
        role === "DEFENDER"
          ? `${targetLbl} failed ${skillLbl} AGI check (${rollText}) — bound in Reaction Phase, movement canceled${r.hit ? ` (${totalDmg} dmg${critNote})` : " (attack missed)"}.`
          : `${targetLbl} failed ${skillLbl} AGI check (${rollText}) — bound in Reaction Phase, movement canceled${r.hit ? ` (${totalDmg} dmg${critNote})` : " (missed)"}.`;
    } else if (r.kind === "RANGED_EVADE_PASS") {
      title = "Ranged Evasion: AGI Check Passed";
      message =
        role === "DEFENDER"
          ? `${targetLbl} passed AGI check (${rollText}) while moving out of ${attackerLbl}'s ${skillLbl} — evaded all damage!`
          : `${targetLbl} moved out of ${skillLbl} and passed AGI check (${rollText}) — shot evaded!`;
    } else {
      title = "Ranged Evasion: AGI Check Failed";
      message =
        role === "DEFENDER"
          ? `${targetLbl} moved out of ${attackerLbl}'s ${skillLbl} but failed AGI check (${rollText}) — hit for ${totalDmg} dmg${critNote}${extra}!`
          : `${targetLbl} moved out of ${skillLbl} but failed AGI check (${rollText}) — hit for ${totalDmg} dmg${critNote}${extra}!`;
    }

    notices.push({
      id: r.id,
      turnNumber: r.turnNumber,
      kind: r.kind,
      role,
      title,
      message,
      roll: r.roll,
      threshold,
      passed: r.passed,
      durationMs: 6000,
    });
  }

  return notices;
}
