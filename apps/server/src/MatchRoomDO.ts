import { DurableObject } from "cloudflare:workers";
import {
  ALL_HANDCRAFTED_CITIZENS,
  ANTI_CAMPING_THRESHOLD_TURNS,
  BLACK_KEYS_MAX,
  BOUNDED_FIELD_BRUTE_FORCE_REBUILD_COOLDOWN,
  BOUTIQUE_DISGUISE_DROP_PTS,
  C4_CHARGES_MAX,
  CHURCH_BLESSING_TURNS,
  CHURCH_CONTRACT_REWARD_SEALS,
  CHURCH_CONTRACT_REWARD_YEN,
  CIVILIAN_APPEARANCES,
  CONSUMABLE_DEFINITIONS,
  CREST_WORMS_MANA_TRANSFER_HP_MULT,
  DEATHSTRUCK_DURATION_TURNS,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  INFORMANT_RUMOR_WINDOW_TURNS,
  MASTERS_DOMAIN_VISION_BONUS,
  MAX_MARKED_DOSSIERS,
  MAX_WAR_DAYS,
  MERIT_BONUS_YEN,
  MOBILITY_GEAR_DURATION_TURNS,
  ORIGIN_BULLETS_MAX,
  PISTOL_INITIAL_AMMO,
  PISTOL_MAX_AMMO,
  PISTOL_REFILL_PACK,
  SHOP_DEFINITIONS,
  SLEEP_AMBUSH_DAMAGE_MULTIPLIER,
  SNIPER_INITIAL_AMMO,
  SNIPER_MAX_AMMO,
  SNIPER_REFILL_PACK,
  SPIRIT_FORM_TOGGLE_COOLDOWN_TURNS,
  SPY_SWARM_MOV,
  STANDARD_MANA_TRANSFER_MAX,
  STANDARD_MANA_TRANSFER_MIN,
  STARTING_COMMAND_SEALS,
  STARTING_DEATHSTRUCK_TOKENS,
  TRACKS_SEARCH_RADIUS,
  TURNS_PER_DAY,
  TURN_DURATION_MS,
  WEAPON_DEFINITIONS,
  addConsumableToInventory,
  advanceNpcsOneTurn,
  areBothInsideSameIonioiArena,
  areSectorsSameOrAdjacent,
  buildCommandSealNoticesForViewer,
  buildEndgameEscalationForViewer,
  buildMorningActivityHotspots,
  buildPersonalizedTurnReplay,
  clampTurnDurationMs,
  deserializeCompactNpcs,
  serializeCompactNpcs,
  buildPlayerView,
  buildReactionNoticesForViewer,
  buildVisibleBoundedFieldsForViewer,
  buildVisibleChurchContractsForViewer,
  canHearChat,
  canMasterSleepAt,
  canObserverSeeLayer,
  canTriggerMasterDeathstruck,
  canUsePublicTransit,
  clamp,
  computeCrestWormsManaPayment,
  computeFinalDamage,
  computeIdentifyServantTarget,
  computeMasterDerived,
  computeNpcDailyRoutePoints,
  computeProgressiveTetherUpkeep,
  computeServantDerived,
  computeSmokeBlockedTileKeys,
  computeSprintStaminaCost,
  computeZocTileKeys,
  createCityMap,
  createEmptyInventory,
  evaluateHassanPresenceConcealmentVisibility,
  evaluateNightfallBoundedRolls,
  findShopCounterInteractionTile,
  generatePlayerCoverProfile,
  generateRandomCityPresetSeed,
  getCatalogEntry,
  getCitizenById,
  getCitizenByName,
  getConsumableDefinition,
  getItemEffectivePrice,
  getMobilityGearDefinition,
  getMobilityGearMoveBonus,
  getMobilityGearSprintMultiplier,
  getNearbyInteractiveShop,
  getPawnSellValue,
  getSectorAt,
  getWeaponDefinition,
  isBlackMarketItemAvailable,
  isDay14GrailStormActive,
  isInsideChurchBuilding,
  isIskandarMounted,
  isMasterDeathstruck,
  isPosOnBuildingFootprint,
  isValidCommandSealTeleportTarget,
  selectBlackMarketMatchStock,
  getAffordableSprintSteps,
  getAllActiveBoundedDoorKeys,
  getBlockedDoorKeysForPlayer,
  getBoundedFieldBuildCost,
  getBoundedFieldMaxHp,
  getBuildingAt,
  getChatDistanceTiles,
  getCitizenNameByIndex,
  getDailyStipendYen,
  getFootprintTrailColor,
  getIskandarMoveBudget,
  getNearbyBreachableBoundedField,
  getNearbyStairDestination,
  getNearbyTransitStation,
  getNearestTransitStation,
  getNearestWalkableTile,
  getServantMoveBudget,
  getServantDailyManaUpkeep,
  getSkillExecutionSpec,
  getStartingYen,
  getTileAt,
  getTransitStationById,
  getTurnTimeInfo,
  hasLineOfSight,
  isMasterAdjacentForLeap,
  isNpcActiveInPhase,
  isPosInsideBuildingInterior,
  isTileWalkable,
  isValidArtoriaLeapTarget,
  isValidHassanRooftopClimb,
  normalizeCityPresetSeed,
  parseChatInput,
  pickDistinctSectorSpawns,
  pickGrailSectorId,
  pickRandomCivilianAppearanceId,
  projectHassanCloneForViewer,
  recordMarkedNpcFootprint,
  redactTurnLogForViewer,
  removeConsumableFromInventory,
  resolveBbTenCrowns,
  resolveCombatTurn,
  rollReactionAttributeCheck,
  spawnInitialNpcs,
  tileKey,
  validateChariotFlightTarget,
  validateMovePath,
  type ActiveStatus,
  type AuthoritativeBoundedField,
  type AuthoritativeChurchContract,
  type AuthoritativeFootprintMark,
  type AuthoritativeNpcState,
  type AuthoritativeTurnReplayData,
  type BoundedFieldKits,
  type BoundedFieldLevel,
  type BugInjectionTrap,
  type CivilianProfile,
  type ClientMessage,
  type MobilityGearId,
  type ClientPersonalAlert,
  type ClientReactionNotice,
  type ClientTurnReplay,
  type CombatActorKind,
  type CombatPlayerState,
  type CommandSealActivationRecord,
  type CompactNpcEntry,
  type ConsumableItemId,
  type DayPhase,
  type DaytimeAlertMarker,
  type DeathObituaryRecord,
  type DebugEnemyPovSnapshot,
  type DebugNpcRouteOverlay,
  type DeterministicReactionCheckMode,
  type DeterministicRngMode,
  type GridCoord,
  type GroundLootDrop,
  type HeightLayer,
  type InsectPlagueZone,
  type InspectedCitizenDossier,
  type IonioiArenaRecord,
  type KnightOfOwnerMode,
  type LobbySlotSummary,
  type MapTrap,
  type MasterInventory,
  type MatchVictorySummary,
  type MercurySensorDetection,
  type MercurySensorRecord,
  type MovementMode,
  type NotebookProgressRecord,
  type OpenDoorState,
  type PendingTransitIntent,
  type PersonalAlertRecord,
  type ProfaneRitualZone,
  type PublicMatchSlot,
  type PublishedNewspaperEdition,
  type QueuedCombatAction,
  type ReactionResolutionRecord,
  type RoomPlayerState,
  type RoomSnapshot,
  type RoomStatus,
  type ScorchedGroundZone,
  type SectorMapData,
  type SenseMagicPulseRecord,
  type ServantDefinition,
  type ServerMessage,
  type ShopCatalogItemId,
  type ShopType,
  type SmokeCloudRecord,
  type SpySwarmRecord,
  type StatusEffectKind,
  type SummonedUnitRecord,
  type TrailOfTerrorZone,
  type TurnLogEvent,
  type TurnResolutionLog,
  type TurnTrigger,
  type VisibleFootprintMark,
  type VisibleSummonedUnit,
  type WeaponItemId,
} from "@hgw/shared";

export interface ServerEnv {
  MATCH_ROOM: DurableObjectNamespace<MatchRoomDO>;
  ROOM_DIRECTORY?: DurableObjectNamespace;
  ENABLE_DEBUG_TOOLS?: string;
}

interface SocketAttachment {
  playerId: string;
  roomCode: string;
  gmHighlight?: boolean;
}

interface SectorVisitRecord {
  sectorId: number;
  visitorPlayerId: string;
  turnNumber: number;
}

interface StoredCombatBlob {
  hp: number;
  hpMax: number;
  mana: number;
  manaMax: number;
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
  boutiqueDisguiseUsed?: boolean;
  boundedFieldKits: BoundedFieldKits;
  boundedRebuildCooldownTurns: number;
  commandSeals: number;
  deathstruckTokens: number;
  deathstruckUsedDay: number | null;
  isSleeping: boolean;
  sleepHealServant: boolean;
  campingTurns: number;
  wokenByAlarm: boolean;
  combatCooldownTurns: number;
  eliminated: boolean;
  pendingServantMovePath: GridCoord[];
  pendingServantStairTarget: GridCoord | null;
  investigationStreak: number;
  turnsSinceInvestigation: number;
  investigateLifeFailedDayByEntity?: Record<string, number>;
  footprintsRevealedUntilTurn?: number;
  markedDossierEntityIds?: string[];
  senseMagicCooldownTurns?: number;
  usedInstantStairThisTurn?: boolean;
  masterZocAttempts: number;
  servantZocAttempts: number;
  yen: number;
  daytimeOffenses: number;
  pendingMasterAction: QueuedCombatAction | null;
  pendingServantAction: QueuedCombatAction | null;
  pendingTransit: PendingTransitIntent | null;
  identifyAttemptedDays?: Record<number, number>;
  tetherOutTurns?: number;
  tetherResummonCooldownTurns?: number;
  spiritFormCooldownTurns?: number;
  ridingCarryActive?: boolean;
  knightOfOwnerMode?: KnightOfOwnerMode | null;
  knightOfOwnerTurns?: number;
  presenceConcealed?: boolean;
  civilianProfile?: CivilianProfile;
}

interface PlayerRow {
  [key: string]: SqlStorageValue;
  player_id: string;
  reconnect_token: string;
  display_name: string;
  master_id: string;
  servant_id: string;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  connected: number;
  joined_at: number;
  stamina: number;
  stamina_max: number;
  movement_mode: string;
  ready: number;
  lobby_ready: number;
  is_bot: number;
  pending_path: string;
  pending_sprint: number;
  pending_stair: string | null;
  public_entity_id: string;
  appearance_id: string;
  last_move_distance: number;
  sprinted_last_turn: number;
  public_servant_id: string;
  servant_materialized: number;
  servant_pos_x: number;
  servant_pos_y: number;
  servant_pos_z: number;
  combat_state: string;
  client_instance_id: string;
}

interface DebugDummyConfig {
  masterId: string;
  servantId: string;
  servantMaterialized: boolean;
  hpPct: number;
  servantHpPct: number;
  distanceTiles?: number;
}

interface DebugDummyActionMode {
  actor?: CombatActorKind;
  action: QueuedCombatAction | null;
  movePath?: GridCoord[];
  mode?: "IDLE" | "ATTACK_ME" | "MOVE_AWAY" | "BUFF_SELF" | "DEBUFF_ME" | "SHOP_BUY";
  shopType?: ShopType;
}

interface DebugInspectEnemyViewConfig {
  enabled: boolean;
  targetSlotIndex?: number;
}

interface NpcRow {
  [key: string]: SqlStorageValue;
  npc_id: string;
  public_entity_id: string;
  appearance_id: string;
  full_name: string;
  home_sector_id: number;
  night_shift: number;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  route_index: number;
  waypoint_index: number;
  direction: number;
  last_move_distance: number;
  alive: number;
  lured_hold_until_turn: number;
  profile_json: string;
}

interface NotebookRow {
  [key: string]: SqlStorageValue;
  viewer_player_id: string;
  target_player_id: string;
  master_pts: number;
  servant_pts: number;
  base_pts: number;
  servant_identified: number;
}

interface MetaRow {
  [key: string]: SqlStorageValue;
  key: string;
  value: string;
}

const MAX_PLAYERS_PER_ROOM = 7;
const INTRO_COUNTDOWN_MS = 5000;
const INTRO_LOADING_MS = 2000;
const INTRO_APPEARANCE_REVEAL_MS = 3500;
const INTRO_SUMMONING_MS = 4500;

const PLAYER_SELECT_COLS = `
  player_id, reconnect_token, display_name, master_id, servant_id,
  pos_x, pos_y, pos_z, connected, joined_at,
  stamina, stamina_max, movement_mode, ready, lobby_ready, is_bot,
  pending_path, pending_sprint, pending_stair,
  public_entity_id, appearance_id, last_move_distance, sprinted_last_turn,
  public_servant_id, servant_materialized, servant_pos_x, servant_pos_y, servant_pos_z,
  combat_state, client_instance_id
`;

function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % maxExclusive;
}

function rollUniqueRandomServants(count: number): ServantDefinition[] {
  const pool = [...FATE_ZERO_SERVANTS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.min(count, pool.length));
}

function pickUniqueCivilianAppearances(count: number): string[] {
  const pool = CIVILIAN_APPEARANCES.map((a) => a.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(pool[i % pool.length]);
  }
  return out;
}

const STREET_SPAWN_OFFSETS: ReadonlyArray<GridCoord> = [
  { x: 58, y: 52, z: 0 },
  { x: 59, y: 52, z: 0 },
  { x: 57, y: 52, z: 0 },
  { x: 58, y: 51, z: 0 },
  { x: 59, y: 51, z: 0 },
  { x: 57, y: 51, z: 0 },
  { x: 58, y: 53, z: 0 },
];

const ADJACENT_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

function cryptoRandomFloat(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
}

function parsePendingPath(raw: string): GridCoord[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GridCoord[]) : [];
  } catch {
    return [];
  }
}

function parsePendingStair(raw: string | null): GridCoord | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GridCoord;
  } catch {
    return null;
  }
}

function getMasterDef(masterId: string) {
  return FATE_ZERO_MASTERS.find((m) => m.id === masterId) ?? FATE_ZERO_MASTERS[0];
}

function getServantDef(servantId: string) {
  return FATE_ZERO_SERVANTS.find((s) => s.id === servantId) ?? FATE_ZERO_SERVANTS[0];
}

function getMasterStaminaMax(masterId: string): number {
  const mDef = getMasterDef(masterId);
  return computeMasterDerived(mDef.stats, mDef.passiveFlags).staminaMax;
}

function createInitialCombatBlob(masterId: string, servantId: string): StoredCombatBlob {
  const mDef = getMasterDef(masterId);
  const sDef = getServantDef(servantId);
  const md = computeMasterDerived(mDef.stats, mDef.passiveFlags);
  const sd = computeServantDerived(sDef.stats, sDef);

  return {
    hp: md.hpMax,
    hpMax: md.hpMax,
    mana: md.manaMax,
    manaMax: md.manaMax,
    shield: 0,
    masterBarrierShield: 0,
    volumenCooldownTurns: 0,
    servantHp: sd.hpMax,
    servantHpMax: sd.hpMax,
    servantMana: sd.manaMax,
    servantManaMax: sd.manaMax,
    servantShield: 0,
    servantBarrierShield: 0,
    invisibleAirActive: sDef.id === "artoria",
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: {
      originBullets: mDef.id === "kiritsugu" ? 3 : 0,
      c4Charges: mDef.id === "kiritsugu" ? 2 : 0,
      blackKeys: mDef.id === "kirei" ? 6 : 0,
      pistolAmmo: 0,
      sniperAmmo: 0,
    },
    inventory:
      mDef.id === "tokiomi"
        ? {
            equippedWeapon: "STARTER_WEAPON",
            equippedMobility: "NONE",
            equippedMobilityTurnsRemaining: 0,
            consumables: [{ itemId: "MANA_JEWEL", quantity: 3 }],
          }
        : createEmptyInventory(),
    boutiqueDisguiseUsed: false,
    boundedFieldKits: { lv2: 0, lv3: 0, lv4: 0 },
    boundedRebuildCooldownTurns: 0,
    commandSeals: STARTING_COMMAND_SEALS,
    deathstruckTokens: STARTING_DEATHSTRUCK_TOKENS,
    deathstruckUsedDay: null,
    isSleeping: false,
    sleepHealServant: false,
    campingTurns: 0,
    wokenByAlarm: false,
    combatCooldownTurns: 0,
    eliminated: false,
    pendingServantMovePath: [],
    pendingServantStairTarget: null,
    investigationStreak: 0,
    turnsSinceInvestigation: 0,
    investigateLifeFailedDayByEntity: {},
    footprintsRevealedUntilTurn: 0,
    markedDossierEntityIds: [],
    senseMagicCooldownTurns: 0,
    usedInstantStairThisTurn: false,
    masterZocAttempts: 0,
    servantZocAttempts: 0,
    yen: getStartingYen(masterId),
    daytimeOffenses: 0,
    pendingMasterAction: null,
    pendingServantAction: null,
    pendingTransit: null,
    tetherOutTurns: 0,
    tetherResummonCooldownTurns: 0,
    spiritFormCooldownTurns: 0,
    ridingCarryActive: false,
    knightOfOwnerMode: null,
    knightOfOwnerTurns: 0,
    presenceConcealed: sDef.id === "hassan",
  };
}

function parseCombatBlob(
  raw: string | undefined,
  masterId: string,
  servantId: string,
): StoredCombatBlob {
  const defaults = createInitialCombatBlob(masterId, servantId);
  if (!raw || raw === "{}") return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredCombatBlob>;
    return {
      ...defaults,
      ...parsed,
      ammo: {
        originBullets:
          typeof parsed.ammo?.originBullets === "number"
            ? parsed.ammo.originBullets
            : defaults.ammo.originBullets,
        c4Charges:
          typeof parsed.ammo?.c4Charges === "number"
            ? parsed.ammo.c4Charges
            : defaults.ammo.c4Charges,
        blackKeys:
          typeof parsed.ammo?.blackKeys === "number"
            ? parsed.ammo.blackKeys
            : defaults.ammo.blackKeys ?? 0,
        pistolAmmo:
          typeof parsed.ammo?.pistolAmmo === "number"
            ? parsed.ammo.pistolAmmo
            : defaults.ammo.pistolAmmo ?? 0,
        sniperAmmo:
          typeof parsed.ammo?.sniperAmmo === "number"
            ? parsed.ammo.sniperAmmo
            : defaults.ammo.sniperAmmo ?? 0,
      },
      inventory: parsed.inventory
        ? {
            equippedWeapon: parsed.inventory.equippedWeapon ?? "STARTER_WEAPON",
            equippedMobility: parsed.inventory.equippedMobility ?? "NONE",
            equippedMobilityTurnsRemaining:
              typeof parsed.inventory.equippedMobilityTurnsRemaining === "number"
                ? parsed.inventory.equippedMobilityTurnsRemaining
                : parsed.inventory.equippedMobility &&
                    parsed.inventory.equippedMobility !== "NONE"
                  ? MOBILITY_GEAR_DURATION_TURNS
                  : 0,
            consumables: Array.isArray(parsed.inventory.consumables)
              ? parsed.inventory.consumables.map((c) => ({ ...c }))
              : [],
          }
        : createEmptyInventory(),
      boutiqueDisguiseUsed: Boolean(parsed.boutiqueDisguiseUsed),
      boundedFieldKits: { ...defaults.boundedFieldKits, ...(parsed.boundedFieldKits ?? {}) },
      boundedRebuildCooldownTurns:
        typeof parsed.boundedRebuildCooldownTurns === "number"
          ? parsed.boundedRebuildCooldownTurns
          : 0,
      commandSeals:
        typeof parsed.commandSeals === "number"
          ? parsed.commandSeals
          : STARTING_COMMAND_SEALS,
      deathstruckTokens:
        typeof parsed.deathstruckTokens === "number"
          ? parsed.deathstruckTokens
          : STARTING_DEATHSTRUCK_TOKENS,
      deathstruckUsedDay:
        typeof parsed.deathstruckUsedDay === "number"
          ? parsed.deathstruckUsedDay
          : null,
      isSleeping: Boolean(parsed.isSleeping),
      sleepHealServant: Boolean(parsed.sleepHealServant),
      campingTurns: typeof parsed.campingTurns === "number" ? parsed.campingTurns : 0,
      wokenByAlarm: Boolean(parsed.wokenByAlarm),
      masterCooldowns: parsed.masterCooldowns ?? {},
      servantCooldowns: parsed.servantCooldowns ?? {},
      masterStatuses: Array.isArray(parsed.masterStatuses) ? parsed.masterStatuses : [],
      servantStatuses: Array.isArray(parsed.servantStatuses) ? parsed.servantStatuses : [],
      pendingServantMovePath: Array.isArray(parsed.pendingServantMovePath)
        ? parsed.pendingServantMovePath
        : [],
      pendingServantStairTarget: parsed.pendingServantStairTarget ?? null,
      investigationStreak:
        typeof parsed.investigationStreak === "number" ? parsed.investigationStreak : 0,
      turnsSinceInvestigation:
        typeof parsed.turnsSinceInvestigation === "number" ? parsed.turnsSinceInvestigation : 0,
      investigateLifeFailedDayByEntity:
        parsed.investigateLifeFailedDayByEntity &&
        typeof parsed.investigateLifeFailedDayByEntity === "object"
          ? parsed.investigateLifeFailedDayByEntity
          : {},
      footprintsRevealedUntilTurn:
        typeof parsed.footprintsRevealedUntilTurn === "number"
          ? parsed.footprintsRevealedUntilTurn
          : 0,
      markedDossierEntityIds: Array.isArray(parsed.markedDossierEntityIds)
        ? parsed.markedDossierEntityIds
            .filter((id): id is string => typeof id === "string")
            .slice(0, MAX_MARKED_DOSSIERS)
        : [],
      senseMagicCooldownTurns:
        typeof parsed.senseMagicCooldownTurns === "number"
          ? Math.max(0, parsed.senseMagicCooldownTurns)
          : 0,
      usedInstantStairThisTurn: Boolean(parsed.usedInstantStairThisTurn),
      masterZocAttempts:
        typeof parsed.masterZocAttempts === "number" ? parsed.masterZocAttempts : 0,
      servantZocAttempts:
        typeof parsed.servantZocAttempts === "number" ? parsed.servantZocAttempts : 0,
      yen: typeof parsed.yen === "number" ? parsed.yen : defaults.yen,
      daytimeOffenses:
        typeof parsed.daytimeOffenses === "number" ? parsed.daytimeOffenses : 0,
      masterBarrierShield:
        typeof parsed.masterBarrierShield === "number" ? parsed.masterBarrierShield : 0,
      volumenCooldownTurns:
        typeof parsed.volumenCooldownTurns === "number" ? parsed.volumenCooldownTurns : 0,
      servantBarrierShield:
        typeof parsed.servantBarrierShield === "number" ? parsed.servantBarrierShield : 0,
      pendingTransit: parsed.pendingTransit ?? null,
      identifyAttemptedDays: parsed.identifyAttemptedDays ?? {},
      tetherOutTurns:
        typeof parsed.tetherOutTurns === "number" ? parsed.tetherOutTurns : 0,
      tetherResummonCooldownTurns:
        typeof parsed.tetherResummonCooldownTurns === "number"
          ? parsed.tetherResummonCooldownTurns
          : 0,
      spiritFormCooldownTurns:
        typeof parsed.spiritFormCooldownTurns === "number"
          ? parsed.spiritFormCooldownTurns
          : 0,
      ridingCarryActive: Boolean(parsed.ridingCarryActive),
      knightOfOwnerMode: parsed.knightOfOwnerMode ?? null,
      knightOfOwnerTurns:
        typeof parsed.knightOfOwnerTurns === "number" ? parsed.knightOfOwnerTurns : 0,
      presenceConcealed:
        typeof parsed.presenceConcealed === "boolean"
          ? parsed.presenceConcealed
          : servantId === "hassan",
      civilianProfile: parsed.civilianProfile,
    };
  } catch {
    return defaults;
  }
}

function findAdjacentWalkableTile(
  map: SectorMapData,
  origin: GridCoord,
  occupied: Set<string>,
): GridCoord {
  for (const [dx, dy] of ADJACENT_OFFSETS) {
    const nx = origin.x + dx;
    const ny = origin.y + dy;
    if (!isTileWalkable(map, nx, ny, origin.z)) continue;
    if (!occupied.has(tileKey(nx, ny, origin.z))) {
      return { x: nx, y: ny, z: origin.z };
    }
  }
  for (const [dx, dy] of ADJACENT_OFFSETS) {
    const nx = origin.x + dx;
    const ny = origin.y + dy;
    if (isTileWalkable(map, nx, ny, origin.z)) {
      return { x: nx, y: ny, z: origin.z };
    }
  }
  return origin;
}

function toRoomPlayerState(row: PlayerRow, includePrivateIntent: boolean): RoomPlayerState {
  const parsedPath = parsePendingPath(row.pending_path);
  const parsedStair = parsePendingStair(row.pending_stair);
  const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
  const movementMode: MovementMode =
    row.movement_mode === "COMBAT" ? "COMBAT" : "EXPLORATION";

  return {
    playerId: row.player_id,
    publicEntityId: row.public_entity_id,
    publicServantId: row.public_servant_id,
    appearanceId: row.appearance_id,
    displayName: row.display_name,
    masterId: row.master_id,
    servantId: row.servant_id,
    pos: {
      x: row.pos_x,
      y: row.pos_y,
      z: row.pos_z as HeightLayer,
    },
    servantMaterialized: row.servant_materialized === 1,
    servantPos: {
      x: row.servant_pos_x,
      y: row.servant_pos_y,
      z: row.servant_pos_z as HeightLayer,
    },
    connected: row.connected === 1,
    stamina: row.stamina,
    staminaMax: row.stamina_max,
    hp: combat.hp,
    hpMax: combat.hpMax,
    mana: combat.mana,
    manaMax: combat.manaMax,
    shield: combat.shield,
    volumenCooldownTurns: combat.volumenCooldownTurns ?? 0,
    servantHp: combat.servantHp,
    servantHpMax: combat.servantHpMax,
    servantMana: combat.servantMana,
    servantManaMax: combat.servantManaMax,
    servantShield: combat.servantShield,
    invisibleAirActive: combat.invisibleAirActive,
    masterCooldowns: includePrivateIntent ? combat.masterCooldowns : {},
    servantCooldowns: includePrivateIntent ? combat.servantCooldowns : {},
    masterStatuses: includePrivateIntent ? combat.masterStatuses : [],
    servantStatuses: includePrivateIntent ? combat.servantStatuses : [],
    ammo: includePrivateIntent
      ? {
          originBullets: combat.ammo.originBullets,
          c4Charges: combat.ammo.c4Charges,
          blackKeys: combat.ammo.blackKeys ?? 0,
          pistolAmmo: combat.ammo.pistolAmmo ?? 0,
          sniperAmmo: combat.ammo.sniperAmmo ?? 0,
        }
      : { originBullets: 0, c4Charges: 0, blackKeys: 0, pistolAmmo: 0, sniperAmmo: 0 },
    inventory: includePrivateIntent
      ? combat.inventory ?? createEmptyInventory()
      : createEmptyInventory(),
    boutiqueDisguiseUsed: includePrivateIntent ? Boolean(combat.boutiqueDisguiseUsed) : false,
    boundedFieldKits: includePrivateIntent
      ? combat.boundedFieldKits
      : { lv2: 0, lv3: 0, lv4: 0 },
    boundedRebuildCooldownTurns: includePrivateIntent
      ? combat.boundedRebuildCooldownTurns
      : 0,
    commandSeals: includePrivateIntent ? combat.commandSeals : STARTING_COMMAND_SEALS,
    deathstruckTokens: includePrivateIntent ? combat.deathstruckTokens : undefined,
    deathstruckUsedDay: includePrivateIntent ? combat.deathstruckUsedDay : undefined,
    isSleeping: includePrivateIntent ? combat.isSleeping : false,
    sleepHealServant: includePrivateIntent ? combat.sleepHealServant : false,
    campingTurns: includePrivateIntent ? combat.campingTurns : 0,
    wokenByAlarm: includePrivateIntent ? combat.wokenByAlarm : false,
    combatCooldownTurns: combat.combatCooldownTurns,
    eliminated: combat.eliminated,
    movementMode,
    ready: row.ready === 1,
    hasPlannedMove:
      parsedPath.length > 0 ||
      parsedStair !== null ||
      combat.pendingTransit !== null ||
      combat.pendingServantMovePath.length > 0 ||
      combat.pendingServantStairTarget !== null,
    lastMoveDistance: row.last_move_distance,
    sprintedLastTurn: row.sprinted_last_turn === 1,
    pendingMovePath: includePrivateIntent ? parsedPath : [],
    pendingSprint: includePrivateIntent ? row.pending_sprint === 1 : false,
    pendingStairTarget: includePrivateIntent ? parsedStair : null,
    pendingTransit: includePrivateIntent ? combat.pendingTransit : null,
    pendingServantMovePath: includePrivateIntent ? combat.pendingServantMovePath : [],
    pendingServantStairTarget: includePrivateIntent
      ? combat.pendingServantStairTarget
      : null,
    investigationStreak: includePrivateIntent ? combat.investigationStreak : 0,
    turnsSinceInvestigation: includePrivateIntent ? combat.turnsSinceInvestigation : 0,
    investigateLifeFailedDayByEntity: includePrivateIntent
      ? (combat.investigateLifeFailedDayByEntity ?? {})
      : {},
    masterZocAttempts: includePrivateIntent ? combat.masterZocAttempts : 0,
    servantZocAttempts: includePrivateIntent ? combat.servantZocAttempts : 0,
    yen: includePrivateIntent ? combat.yen : 0,
    daytimeOffenses: includePrivateIntent ? combat.daytimeOffenses : 0,
    pendingMasterAction: includePrivateIntent ? combat.pendingMasterAction : null,
    pendingServantAction: includePrivateIntent ? combat.pendingServantAction : null,
    tetherOutTurns: includePrivateIntent ? (combat.tetherOutTurns ?? 0) : 0,
    tetherResummonCooldownTurns: includePrivateIntent
      ? (combat.tetherResummonCooldownTurns ?? 0)
      : 0,
    spiritFormCooldownTurns: includePrivateIntent
      ? (combat.spiritFormCooldownTurns ?? 0)
      : 0,
    ridingCarryActive: includePrivateIntent ? Boolean(combat.ridingCarryActive) : false,
    knightOfOwnerMode: includePrivateIntent ? (combat.knightOfOwnerMode ?? null) : null,
    knightOfOwnerTurns: includePrivateIntent ? (combat.knightOfOwnerTurns ?? 0) : 0,
    presenceConcealed: includePrivateIntent ? Boolean(combat.presenceConcealed) : false,
    ...(includePrivateIntent
      ? {
          markedDossierEntityIds: [...(combat.markedDossierEntityIds ?? [])].slice(
            0,
            MAX_MARKED_DOSSIERS,
          ),
          senseMagicCooldownTurns: combat.senseMagicCooldownTurns ?? 0,
          usedInstantStairThisTurn: Boolean(combat.usedInstantStairThisTurn),
        }
      : {}),
    ...(includePrivateIntent && combat.civilianProfile
      ? { civilianProfile: combat.civilianProfile }
      : {}),
    lobbyReady: row.lobby_ready === 1,
    isBot: row.is_bot === 1,
  };
}

function rowToNpc(row: NpcRow, index = 0): AuthoritativeNpcState {
  let profileExtras: Partial<AuthoritativeNpcState> = {};
  if (typeof row.profile_json === "string" && row.profile_json && row.profile_json !== "{}") {
    try {
      const parsed = JSON.parse(row.profile_json) as Partial<AuthoritativeNpcState>;
      if (parsed && typeof parsed === "object") {
        profileExtras = parsed;
      }
    } catch {
      profileExtras = {};
    }
  }
  return {
    npcId: row.npc_id,
    publicEntityId: row.public_entity_id,
    appearanceId: row.appearance_id,
    fullName: row.full_name || getCitizenNameByIndex(index),
    homeSectorId: row.home_sector_id || 1,
    nightShift: row.night_shift === 1,
    pos: {
      x: row.pos_x,
      y: row.pos_y,
      z: row.pos_z as HeightLayer,
    },
    routeIndex: row.route_index,
    waypointIndex: row.waypoint_index,
    direction: row.direction === -1 ? -1 : 1,
    lastMoveDistance: row.last_move_distance,
    alive: row.alive === 1,
    luredHoldUntilTurn:
      typeof row.lured_hold_until_turn === "number" && row.lured_hold_until_turn > 0
        ? row.lured_hold_until_turn
        : undefined,
    ...(profileExtras.citizenId !== undefined ? { citizenId: profileExtras.citizenId } : {}),
    ...(profileExtras.age !== undefined ? { age: profileExtras.age } : {}),
    ...(profileExtras.birthplace !== undefined ? { birthplace: profileExtras.birthplace } : {}),
    ...(profileExtras.job !== undefined ? { job: profileExtras.job } : {}),
    ...(profileExtras.hobby !== undefined ? { hobby: profileExtras.hobby } : {}),
    ...(profileExtras.bio !== undefined ? { bio: profileExtras.bio } : {}),
    ...(profileExtras.shopkeeperOf !== undefined ? { shopkeeperOf: profileExtras.shopkeeperOf } : {}),
    ...(Array.isArray(profileExtras.routine) ? { routine: profileExtras.routine } : {}),
    ...(profileExtras.currentActivity !== undefined
      ? { currentActivity: profileExtras.currentActivity }
      : {}),
    ...(profileExtras.targetSectorId !== undefined
      ? { targetSectorId: profileExtras.targetSectorId }
      : {}),
  };
}

/**
 * Authoritative Cloudflare Durable Object managing a single Holy Grail War match room.
 * Runs the 4-phase WEGO combat & movement pipeline, 30s DO Alarm, Fog of Knowledge,
 * NPC simulation, Notebook dossier persistence, and Proximity Chat.
 */
export class MatchRoomDO extends DurableObject<ServerEnv> {
  private cachedMapSeed: string | null = null;
  private cachedMap: SectorMapData | null = null;
  private metaCache: Map<string, string> | null = null;
  private metaBundleDirty = false;
  private metaBatchDepth = 0;
  private cachedNpcs: AuthoritativeNpcState[] | null = null;
  /** Strictly volatile in-memory replay cache — NEVER persisted to SQLite (0 extra Free Tier writes). */
  private lastTurnReplayData: AuthoritativeTurnReplayData | null = null;

  constructor(ctx: DurableObjectState, env: ServerEnv) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS players (
          player_id TEXT PRIMARY KEY,
          reconnect_token TEXT UNIQUE NOT NULL,
          display_name TEXT NOT NULL,
          master_id TEXT NOT NULL,
          servant_id TEXT NOT NULL,
          pos_x INTEGER NOT NULL,
          pos_y INTEGER NOT NULL,
          pos_z INTEGER NOT NULL,
          connected INTEGER NOT NULL,
          joined_at INTEGER NOT NULL,
          stamina INTEGER NOT NULL DEFAULT 160,
          stamina_max INTEGER NOT NULL DEFAULT 160,
          movement_mode TEXT NOT NULL DEFAULT 'EXPLORATION',
          ready INTEGER NOT NULL DEFAULT 0,
          lobby_ready INTEGER NOT NULL DEFAULT 0,
          is_bot INTEGER NOT NULL DEFAULT 0,
          pending_path TEXT NOT NULL DEFAULT '[]',
          pending_sprint INTEGER NOT NULL DEFAULT 0,
          pending_stair TEXT,
          public_entity_id TEXT NOT NULL DEFAULT '',
          appearance_id TEXT NOT NULL DEFAULT 'civ_01',
          last_move_distance INTEGER NOT NULL DEFAULT 0,
          sprinted_last_turn INTEGER NOT NULL DEFAULT 0,
          public_servant_id TEXT NOT NULL DEFAULT '',
          servant_materialized INTEGER NOT NULL DEFAULT 0,
          servant_pos_x INTEGER NOT NULL DEFAULT 14,
          servant_pos_y INTEGER NOT NULL DEFAULT 15,
          servant_pos_z INTEGER NOT NULL DEFAULT 0,
          combat_state TEXT NOT NULL DEFAULT '{}',
          client_instance_id TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS npcs (
          npc_id TEXT PRIMARY KEY,
          public_entity_id TEXT UNIQUE NOT NULL,
          appearance_id TEXT NOT NULL,
          full_name TEXT NOT NULL DEFAULT '',
          home_sector_id INTEGER NOT NULL DEFAULT 1,
          night_shift INTEGER NOT NULL DEFAULT 0,
          pos_x INTEGER NOT NULL,
          pos_y INTEGER NOT NULL,
          pos_z INTEGER NOT NULL,
          route_index INTEGER NOT NULL,
          waypoint_index INTEGER NOT NULL,
          direction INTEGER NOT NULL,
          last_move_distance INTEGER NOT NULL DEFAULT 0,
          alive INTEGER NOT NULL DEFAULT 1,
          lured_hold_until_turn INTEGER NOT NULL DEFAULT 0,
          profile_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE TABLE IF NOT EXISTS notebook_entries (
          viewer_player_id TEXT NOT NULL,
          target_player_id TEXT NOT NULL,
          master_pts INTEGER NOT NULL DEFAULT 0,
          servant_pts INTEGER NOT NULL DEFAULT 0,
          base_pts INTEGER NOT NULL DEFAULT 0,
          servant_identified INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (viewer_player_id, target_player_id)
        );
      `);

      const migrations = [
        "ALTER TABLE players ADD COLUMN stamina INTEGER NOT NULL DEFAULT 160",
        "ALTER TABLE players ADD COLUMN stamina_max INTEGER NOT NULL DEFAULT 160",
        "ALTER TABLE players ADD COLUMN movement_mode TEXT NOT NULL DEFAULT 'EXPLORATION'",
        "ALTER TABLE players ADD COLUMN ready INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN lobby_ready INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN is_bot INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN pending_path TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE players ADD COLUMN pending_sprint INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN pending_stair TEXT",
        "ALTER TABLE players ADD COLUMN public_entity_id TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE players ADD COLUMN appearance_id TEXT NOT NULL DEFAULT 'civ_01'",
        "ALTER TABLE players ADD COLUMN last_move_distance INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN sprinted_last_turn INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN public_servant_id TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE players ADD COLUMN servant_materialized INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN servant_pos_x INTEGER NOT NULL DEFAULT 14",
        "ALTER TABLE players ADD COLUMN servant_pos_y INTEGER NOT NULL DEFAULT 15",
        "ALTER TABLE players ADD COLUMN servant_pos_z INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE players ADD COLUMN combat_state TEXT NOT NULL DEFAULT '{}'",
        "ALTER TABLE players ADD COLUMN client_instance_id TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE npcs ADD COLUMN full_name TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE npcs ADD COLUMN home_sector_id INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE npcs ADD COLUMN night_shift INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE npcs ADD COLUMN lured_hold_until_turn INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE npcs ADD COLUMN profile_json TEXT NOT NULL DEFAULT '{}'",
      ];
      for (const sql of migrations) {
        try {
          this.ctx.storage.sql.exec(sql);
        } catch {
          // Column already exists
        }
      }

      const uninitialized = this.ctx.storage.sql
        .exec<{
          [key: string]: SqlStorageValue;
          player_id: string;
          master_id: string;
          servant_id: string;
          public_entity_id: string;
          public_servant_id: string;
          appearance_id: string;
          pos_x: number;
          pos_y: number;
          pos_z: number;
          combat_state: string;
        }>(
          "SELECT player_id, master_id, servant_id, public_entity_id, public_servant_id, appearance_id, pos_x, pos_y, pos_z, combat_state FROM players WHERE public_entity_id = '' OR public_servant_id = '' OR combat_state = '{}'",
        )
        .toArray();
      const usedInitNames = this.buildUsedCoverNames();
      for (const row of uninitialized) {
        const assignedAppearance = row.appearance_id || pickRandomCivilianAppearanceId();
        const initialCombat =
          row.combat_state && row.combat_state !== "{}"
            ? parseCombatBlob(row.combat_state, row.master_id, row.servant_id)
            : createInitialCombatBlob(row.master_id, row.servant_id);
        if (!initialCombat.civilianProfile) {
          const cover = generatePlayerCoverProfile({
            usedNames: usedInitNames,
            appearanceId: assignedAppearance,
          });
          usedInitNames.add(cover.fullName);
          initialCombat.civilianProfile = cover;
        }
        this.ctx.storage.sql.exec(
          "UPDATE players SET public_entity_id = ?, public_servant_id = ?, appearance_id = ?, servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?, combat_state = ? WHERE player_id = ?",
          row.public_entity_id || `civ_${crypto.randomUUID().slice(0, 8)}`,
          row.public_servant_id || `srv_${crypto.randomUUID().slice(0, 8)}`,
          assignedAppearance,
          row.pos_x,
          row.pos_y,
          row.pos_z,
          JSON.stringify(initialCombat),
          row.player_id,
        );
      }
    });
  }

  private ensureMetaLoaded(): Map<string, string> {
    if (this.metaCache) return this.metaCache;
    const rows = this.ctx.storage.sql
      .exec<MetaRow>("SELECT key, value FROM room_meta")
      .toArray();
    const map = new Map<string, string>();
    const bundleRow = rows.find((r) => r.key === "__meta_bundle_v1");
    if (bundleRow) {
      try {
        const parsed = JSON.parse(bundleRow.value) as Record<string, unknown>;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === "string") map.set(k, v);
          }
        }
      } catch {
        // Ignore corrupt bundle and fall back to individual legacy rows
      }
    }
    for (const row of rows) {
      if (row.key === "__meta_bundle_v1") continue;
      if (!map.has(row.key)) {
        map.set(row.key, row.value);
      }
    }
    this.metaCache = map;
    return map;
  }

  private flushMetaBundle(): void {
    if (!this.metaBundleDirty || !this.metaCache) return;
    const obj: Record<string, string> = {};
    for (const [k, v] of this.metaCache.entries()) {
      obj[k] = v;
    }
    this.ctx.storage.sql.exec(
      "INSERT INTO room_meta (key, value) VALUES ('__meta_bundle_v1', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      JSON.stringify(obj),
    );
    this.metaBundleDirty = false;
  }

  private beginMetaBatch(): void {
    this.metaBatchDepth += 1;
  }

  private endMetaBatch(): void {
    this.metaBatchDepth = Math.max(0, this.metaBatchDepth - 1);
    if (this.metaBatchDepth === 0) {
      this.flushMetaBundle();
    }
  }

  private getMeta(key: string): string | null {
    return this.ensureMetaLoaded().get(key) ?? null;
  }

  private setMeta(key: string, value: string): void {
    const cache = this.ensureMetaLoaded();
    if (cache.get(key) === value) return;
    cache.set(key, value);
    this.metaBundleDirty = true;
    if (this.metaBatchDepth === 0) {
      this.flushMetaBundle();
    }
  }

  private getMapPresetSeed(): string {
    const existing = this.getMeta("map_preset_seed");
    if (existing) return normalizeCityPresetSeed(existing);
    const fresh = generateRandomCityPresetSeed(cryptoRandomFloat);
    this.setMeta("map_preset_seed", fresh);
    return fresh;
  }

  private getGrailSectorId(fallbackRoomCode = "ROOM"): number {
    const roomCode = this.getMeta("roomCode") ?? fallbackRoomCode;
    return pickGrailSectorId(`${roomCode}:${this.getMapPresetSeed()}`);
  }

  private isDebugMultiTabBypassEnabled(): boolean {
    return (
      this.env.ENABLE_DEBUG_TOOLS === "true" &&
      this.getMeta("debug_multi_tab_bypass") === "1"
    );
  }

  private emitEndgameEscalationAlerts(params: {
    targetDay: number;
    targetPhase: DayPhase;
    turnNumber: number;
    grailSectorId: number;
    players: ReadonlyArray<{ playerId: string; eliminated: boolean; isDummy?: boolean }>;
    alerts: PersonalAlertRecord[];
    forceEmitTarget?: boolean;
  }): void {
    const { targetDay, targetPhase, turnNumber, grailSectorId, players, alerts, forceEmitTarget } =
      params;
    const grailSectorName =
      this.getCityMap().sectors?.find((s) => s.id === grailSectorId)?.name ??
      `Sector ${grailSectorId}`;
    const stormActive = isDay14GrailStormActive(targetDay, targetPhase);

    let milestoneKey: "day10" | "day12" | "day14_night" | null = null;
    let message = "";

    if (stormActive && (forceEmitTarget || this.getMeta("escalation_announced_day14_night") !== "1")) {
      this.setMeta("escalation_announced_day10", "1");
      this.setMeta("escalation_announced_day12", "1");
      this.setMeta("escalation_announced_day14_night", "1");
      milestoneKey = "day14_night";
      message = `Day 14 Night — Grail Storm: The Greater Grail is collapsing! Any Master or materialized Servant outside Sector ${grailSectorId} (${grailSectorName}) loses 15% Max HP & Mana every turn.`;
    } else if (
      targetDay >= 12 &&
      !stormActive &&
      (forceEmitTarget || this.getMeta("escalation_announced_day12") !== "1")
    ) {
      this.setMeta("escalation_announced_day10", "1");
      this.setMeta("escalation_announced_day12", "1");
      milestoneKey = "day12";
      message = `Day 12 Escalation: The Greater Grail manifests in Sector ${grailSectorId} (${grailSectorName})! All Masters are now exposed on the city map.`;
    } else if (
      targetDay >= 10 &&
      targetDay < 12 &&
      (forceEmitTarget || this.getMeta("escalation_announced_day10") !== "1")
    ) {
      this.setMeta("escalation_announced_day10", "1");
      milestoneKey = "day10";
      message =
        "Day 10 Escalation: The Greater Grail's pulse reveals the number of living Masters in each Fuyuki district!";
    }

    if (!milestoneKey) return;
    const nonce = Date.now();
    for (const p of players) {
      if (p.eliminated || p.isDummy) continue;
      alerts.push({
        id: `alert_${turnNumber}_${p.playerId}_escalation_${milestoneKey}_${nonce}`,
        recipientPlayerId: p.playerId,
        kind: "ENDGAME_ESCALATION",
        message,
        turnNumber,
      });
    }
  }

  private getCityMap(): SectorMapData {
    const seed = this.getMapPresetSeed();
    if (!this.cachedMap || this.cachedMapSeed !== seed) {
      this.cachedMapSeed = seed;
      this.cachedMap = createCityMap(seed);
    }
    return this.cachedMap;
  }

  private loadTraps(): MapTrap[] {
    const raw = this.getMeta("traps");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MapTrap[]) : [];
    } catch {
      return [];
    }
  }

  private saveTraps(traps: MapTrap[]): void {
    this.setMeta("traps", JSON.stringify(traps));
  }

  private loadFootprints(): AuthoritativeFootprintMark[] {
    const raw = this.getMeta("footprints");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AuthoritativeFootprintMark[]) : [];
    } catch {
      return [];
    }
  }

  private saveFootprints(footprints: AuthoritativeFootprintMark[]): void {
    this.setMeta("footprints", JSON.stringify(footprints));
  }

  private loadSmokeClouds(): SmokeCloudRecord[] {
    const raw = this.getMeta("smokeClouds");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SmokeCloudRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveSmokeClouds(clouds: SmokeCloudRecord[]): void {
    this.setMeta("smokeClouds", JSON.stringify(clouds));
  }

  private loadScorchedZones(): ScorchedGroundZone[] {
    const raw = this.getMeta("scorchedZones");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ScorchedGroundZone[]) : [];
    } catch {
      return [];
    }
  }

  private saveScorchedZones(zones: ScorchedGroundZone[]): void {
    this.setMeta("scorchedZones", JSON.stringify(zones));
  }

  private loadMercurySensors(): MercurySensorRecord[] {
    const raw = this.getMeta("mercurySensors");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MercurySensorRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveMercurySensors(sensors: MercurySensorRecord[]): void {
    this.setMeta("mercurySensors", JSON.stringify(sensors));
  }

  private loadMercurySensorDetections(): MercurySensorDetection[] {
    const raw = this.getMeta("mercurySensorDetections");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MercurySensorDetection[]) : [];
    } catch {
      return [];
    }
  }

  private saveMercurySensorDetections(detections: MercurySensorDetection[]): void {
    this.setMeta("mercurySensorDetections", JSON.stringify(detections));
  }

  private loadSpySwarms(): SpySwarmRecord[] {
    const raw = this.getMeta("spySwarms");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SpySwarmRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveSpySwarms(swarms: SpySwarmRecord[]): void {
    this.setMeta("spySwarms", JSON.stringify(swarms));
  }

  private loadInsectPlagueZones(): InsectPlagueZone[] {
    const raw = this.getMeta("insectPlagueZones");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as InsectPlagueZone[]) : [];
    } catch {
      return [];
    }
  }

  private saveInsectPlagueZones(zones: InsectPlagueZone[]): void {
    this.setMeta("insectPlagueZones", JSON.stringify(zones));
  }

  private loadTrailOfTerrorZones(): TrailOfTerrorZone[] {
    const raw = this.getMeta("trailOfTerrorZones");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as TrailOfTerrorZone[]) : [];
    } catch {
      return [];
    }
  }

  private saveTrailOfTerrorZones(zones: TrailOfTerrorZone[]): void {
    this.setMeta("trailOfTerrorZones", JSON.stringify(zones));
  }

  private loadGroundDrops(): GroundLootDrop[] {
    const raw = this.getMeta("groundDrops");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as GroundLootDrop[]) : [];
    } catch {
      return [];
    }
  }

  private saveGroundDrops(drops: GroundLootDrop[]): void {
    this.setMeta("groundDrops", JSON.stringify(drops));
  }

  private loadBoutiqueDisguiseCount(): number {
    const raw = Number(this.getMeta("boutiqueDisguiseCount") ?? "0");
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  }

  private saveBoutiqueDisguiseCount(count: number): void {
    this.setMeta("boutiqueDisguiseCount", String(Math.max(0, Math.floor(count))));
  }

  private loadBlackMarketStock(): ShopCatalogItemId[] {
    const raw = this.getMeta("blackMarketStock");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ShopCatalogItemId[]) : [];
    } catch {
      return [];
    }
  }

  private saveBlackMarketStock(stock: ShopCatalogItemId[]): void {
    this.setMeta("blackMarketStock", JSON.stringify(stock));
  }

  private ensureBlackMarketStock(): ShopCatalogItemId[] {
    const existing = this.loadBlackMarketStock();
    if (existing.length > 0) return existing;
    const generated = selectBlackMarketMatchStock();
    this.saveBlackMarketStock(generated);
    return generated;
  }

  private loadSectorVisits(): SectorVisitRecord[] {
    const raw = this.getMeta("sectorVisits");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SectorVisitRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveSectorVisits(visits: SectorVisitRecord[]): void {
    this.setMeta("sectorVisits", JSON.stringify(visits));
  }

  private loadBoundedFields(): AuthoritativeBoundedField[] {
    const raw = this.getMeta("boundedFields");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AuthoritativeBoundedField[]) : [];
    } catch {
      return [];
    }
  }

  private saveBoundedFields(fields: AuthoritativeBoundedField[]): void {
    this.setMeta("boundedFields", JSON.stringify(fields));
  }

  private loadChurchContracts(): AuthoritativeChurchContract[] {
    const raw = this.getMeta("churchContracts");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AuthoritativeChurchContract[]) : [];
    } catch {
      return [];
    }
  }

  private saveChurchContracts(contracts: AuthoritativeChurchContract[]): void {
    this.setMeta("churchContracts", JSON.stringify(contracts));
  }

  private loadAllNotebooks(): Map<string, Map<string, NotebookProgressRecord>> {
    const rows = this.ctx.storage.sql
      .exec<NotebookRow>(
        "SELECT viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified FROM notebook_entries",
      )
      .toArray();
    const byViewer = new Map<string, Map<string, NotebookProgressRecord>>();
    for (const row of rows) {
      let inner = byViewer.get(row.viewer_player_id);
      if (!inner) {
        inner = new Map<string, NotebookProgressRecord>();
        byViewer.set(row.viewer_player_id, inner);
      }
      inner.set(row.target_player_id, {
        masterPts: row.master_pts,
        servantPts: row.servant_pts,
        basePts: row.base_pts,
        servantIdentified: row.servant_identified === 1 || row.servant_pts >= 1000,
      });
    }
    return byViewer;
  }

  private loadOpenDoors(): Record<string, number> {
    const raw = this.getMeta("open_doors");
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
    } catch {
      return {};
    }
  }

  private saveOpenDoors(doors: Record<string, number>): void {
    this.setMeta("open_doors", JSON.stringify(doors));
  }

  private recordOpenDoor(
    doors: Record<string, number>,
    map: SectorMapData,
    coord: GridCoord,
    ttl = 2,
  ): void {
    if (getTileAt(map, coord.x, coord.y, coord.z) === "DOOR") {
      doors[tileKey(coord.x, coord.y, coord.z)] = ttl;
    }
  }

  private loadPersonalAlerts(): PersonalAlertRecord[] {
    const raw = this.getMeta("lastPersonalAlerts");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PersonalAlertRecord[]) : [];
    } catch {
      return [];
    }
  }

  private savePersonalAlerts(alerts: PersonalAlertRecord[]): void {
    this.setMeta("lastPersonalAlerts", JSON.stringify(alerts));
  }

  private getDeterministicRngMode(): DeterministicRngMode {
    const raw = this.getMeta("deterministicRng");
    if (raw === "FORCE_HIT" || raw === "FORCE_CRIT" || raw === "FORCE_MISS") {
      return raw;
    }
    return "NORMAL";
  }

  private loadReactionResolutions(): ReactionResolutionRecord[] {
    const raw = this.getMeta("lastReactionResolutions");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ReactionResolutionRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveReactionResolutions(records: ReactionResolutionRecord[]): void {
    this.setMeta("lastReactionResolutions", JSON.stringify(records));
  }

  private loadCommandSealActivations(): CommandSealActivationRecord[] {
    const raw = this.getMeta("lastCommandSealActivations");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CommandSealActivationRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveCommandSealActivations(records: CommandSealActivationRecord[]): void {
    this.setMeta("lastCommandSealActivations", JSON.stringify(records));
  }

  private loadSenseMagicPulses(): SenseMagicPulseRecord[] {
    const raw = this.getMeta("lastSenseMagicPulses");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SenseMagicPulseRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveSenseMagicPulses(records: SenseMagicPulseRecord[]): void {
    this.setMeta("lastSenseMagicPulses", JSON.stringify(records));
  }

  private getDeterministicReactionCheckMode(): DeterministicReactionCheckMode {
    const raw = this.getMeta("deterministicReactionCheck");
    if (raw === "FORCE_PASS" || raw === "FORCE_FAIL") {
      return raw;
    }
    return "NORMAL";
  }

  private buildUsedCoverNames(excludePlayerId?: string): Set<string> {
    const usedNames = new Set<string>(ALL_HANDCRAFTED_CITIZENS.map((c) => c.name));
    const existingRows = this.ctx.storage.sql
      .exec<{
        [key: string]: SqlStorageValue;
        player_id: string;
        master_id: string;
        servant_id: string;
        combat_state: string;
      }>("SELECT player_id, master_id, servant_id, combat_state FROM players")
      .toArray();
    for (const r of existingRows) {
      if (excludePlayerId && r.player_id === excludePlayerId) continue;
      const c = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
      if (c.civilianProfile?.fullName) {
        usedNames.add(c.civilianProfile.fullName);
      }
    }
    return usedNames;
  }

  private loadInspectedDossiersByPlayer(): Record<string, InspectedCitizenDossier[]> {
    const raw = this.getMeta("inspectedDossiersByPlayer");
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      return parsed as Record<string, InspectedCitizenDossier[]>;
    } catch {
      return {};
    }
  }

  private saveInspectedDossiersByPlayer(
    map: Record<string, InspectedCitizenDossier[]>,
  ): void {
    this.setMeta("inspectedDossiersByPlayer", JSON.stringify(map));
  }

  private loadNpcs(): AuthoritativeNpcState[] {
    if (this.cachedNpcs !== null) {
      return this.cachedNpcs.map((n) => ({ ...n, pos: { ...n.pos } }));
    }
    const compactRaw = this.getMeta("npcs_compact_v1");
    if (compactRaw) {
      try {
        const parsed = JSON.parse(compactRaw) as unknown;
        if (Array.isArray(parsed)) {
          const restored = deserializeCompactNpcs(parsed as CompactNpcEntry[]);
          this.cachedNpcs = restored;
          return restored.map((n) => ({ ...n, pos: { ...n.pos } }));
        }
      } catch {
        // Fall back to legacy SQL table below
      }
    }
    const legacy = this.ctx.storage.sql
      .exec<NpcRow>(
        "SELECT npc_id, public_entity_id, appearance_id, full_name, home_sector_id, night_shift, pos_x, pos_y, pos_z, route_index, waypoint_index, direction, last_move_distance, alive, lured_hold_until_turn, profile_json FROM npcs ORDER BY npc_id ASC",
      )
      .toArray()
      .map((row, idx) => rowToNpc(row, idx));
    this.cachedNpcs = legacy;
    return legacy.map((n) => ({ ...n, pos: { ...n.pos } }));
  }

  private saveNpcs(npcs: AuthoritativeNpcState[]): void {
    this.cachedNpcs = npcs.map((n) => ({ ...n, pos: { ...n.pos } }));
    this.setMeta("npcs_compact_v1", JSON.stringify(serializeCompactNpcs(npcs)));
  }

  private loadPendingObituaries(): DeathObituaryRecord[] {
    const raw = this.getMeta("pendingObituaries");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as DeathObituaryRecord[]) : [];
    } catch {
      return [];
    }
  }

  private savePendingObituaries(entries: DeathObituaryRecord[]): void {
    this.setMeta("pendingObituaries", JSON.stringify(entries));
  }

  private loadPublishedNewspapers(): PublishedNewspaperEdition[] {
    const raw = this.getMeta("publishedNewspapers");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PublishedNewspaperEdition[]) : [];
    } catch {
      return [];
    }
  }

  private savePublishedNewspapers(editions: PublishedNewspaperEdition[]): void {
    this.setMeta("publishedNewspapers", JSON.stringify(editions));
  }

  private loadNotebookMap(viewerPlayerId: string): Map<string, NotebookProgressRecord> {
    const rows = this.ctx.storage.sql
      .exec<NotebookRow>(
        "SELECT viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified FROM notebook_entries WHERE viewer_player_id = ?",
        viewerPlayerId,
      )
      .toArray();

    const map = new Map<string, NotebookProgressRecord>();
    for (const row of rows) {
      map.set(row.target_player_id, {
        masterPts: row.master_pts,
        servantPts: row.servant_pts,
        basePts: row.base_pts,
        servantIdentified: row.servant_identified === 1 || row.servant_pts >= 1000,
      });
    }
    return map;
  }

  private applyNotebookDelta(
    viewerId: string,
    targetId: string,
    masterDelta: number,
    servantDelta: number,
    baseDelta = 0,
  ): { masterJustCompleted: boolean; servantJustCompleted: boolean } {
    if (masterDelta === 0 && servantDelta === 0 && baseDelta === 0) {
      return { masterJustCompleted: false, servantJustCompleted: false };
    }
    const existing = this.ctx.storage.sql
      .exec<NotebookRow>(
        "SELECT viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified FROM notebook_entries WHERE viewer_player_id = ? AND target_player_id = ?",
        viewerId,
        targetId,
      )
      .toArray();

    const prev = existing[0] ?? {
      master_pts: 0,
      servant_pts: 0,
      base_pts: 0,
      servant_identified: 0,
    };
    const nextMaster = clamp(prev.master_pts + masterDelta, 0, 1000);
    const nextServant = clamp(prev.servant_pts + servantDelta, 0, 1000);
    const nextBase = clamp(prev.base_pts + baseDelta, 0, 1000);
    const nextIdent = prev.servant_identified === 1 || nextServant >= 1000 ? 1 : 0;

    this.ctx.storage.sql.exec(
      `INSERT INTO notebook_entries (
        viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified
      ) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(viewer_player_id, target_player_id) DO UPDATE SET
        master_pts = excluded.master_pts,
        servant_pts = excluded.servant_pts,
        base_pts = excluded.base_pts,
        servant_identified = excluded.servant_identified`,
      viewerId,
      targetId,
      nextMaster,
      nextServant,
      nextBase,
      nextIdent,
    );

    const eligible = !viewerId.startsWith("dummy_") && !targetId.startsWith("dummy_");
    return {
      masterJustCompleted: eligible && prev.master_pts < 1000 && nextMaster >= 1000,
      servantJustCompleted: eligible && prev.servant_identified === 0 && nextIdent === 1,
    };
  }

  private loadDaytimeAlerts(): DaytimeAlertMarker[] {
    const raw = this.getMeta("daytimeAlerts");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as DaytimeAlertMarker[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveDaytimeAlerts(alerts: DaytimeAlertMarker[]): void {
    this.setMeta("daytimeAlerts", JSON.stringify(alerts));
  }

  private loadVictorySummary(): MatchVictorySummary | null {
    const raw = this.getMeta("victorySummary");
    if (!raw) return null;
    try {
      return JSON.parse(raw) as MatchVictorySummary;
    } catch {
      return null;
    }
  }

  private getRoomName(fallbackRoomCode = "ROOM"): string {
    return this.getMeta("roomName") || `Room ${fallbackRoomCode}`;
  }

  private setRoomName(name: string): void {
    this.setMeta("roomName", name.trim().slice(0, 40) || "Fourth Holy Grail War");
  }

  private isRoomPublic(): boolean {
    return this.getMeta("isPublic") === "1";
  }

  private setRoomPublic(isPublic: boolean): void {
    this.setMeta("isPublic", isPublic ? "1" : "0");
  }

  private getTurnDurationMs(): number {
    const raw = this.getMeta("turnDurationMs");
    if (!raw) return TURN_DURATION_MS;
    const parsed = Number(raw);
    return clampTurnDurationMs(parsed);
  }

  private setTurnDurationMs(ms: number): void {
    this.setMeta("turnDurationMs", String(clampTurnDurationMs(ms)));
  }

  private isDisplayNameTaken(candidate: string, excludePlayerId?: string): boolean {
    const normalized = candidate.trim().toLowerCase();
    if (!normalized) return false;
    const rows = this.ctx.storage.sql
      .exec<{ player_id: string; display_name: string }>(
        "SELECT player_id, display_name FROM players",
      )
      .toArray();
    return rows.some(
      (r) =>
        !r.player_id.startsWith("dummy_") &&
        r.player_id !== excludePlayerId &&
        r.display_name.trim().toLowerCase() === normalized,
    );
  }

  private isDebugToolsEnabled(): boolean {
    return this.env.ENABLE_DEBUG_TOOLS === "true";
  }

  private isMatchStarted(): boolean {
    return this.getMeta("matchStarted") === "1";
  }

  private setMatchStarted(started: boolean): void {
    this.setMeta("matchStarted", started ? "1" : "0");
  }

  private getStartPhaseEndsAt(): number | null {
    const raw = this.getMeta("startPhaseEndsAt");
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  private setStartPhaseEndsAt(ts: number | null): void {
    this.setMeta("startPhaseEndsAt", ts ? String(ts) : "");
  }

  private loadIntroAcks(): string[] {
    const raw = this.getMeta("introAcks");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  }

  private saveIntroAcks(acks: string[]): void {
    this.setMeta("introAcks", JSON.stringify(acks));
  }

  private loadSummons(): SummonedUnitRecord[] {
    const raw = this.getMeta("summons");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SummonedUnitRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveSummons(summons: SummonedUnitRecord[]): void {
    this.setMeta("summons", JSON.stringify(summons));
  }

  private loadIonioiArenas(): IonioiArenaRecord[] {
    const raw = this.getMeta("ionioiArenas");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as IonioiArenaRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveIonioiArenas(arenas: IonioiArenaRecord[]): void {
    this.setMeta("ionioiArenas", JSON.stringify(arenas));
  }

  private loadProfaneRitualZones(): ProfaneRitualZone[] {
    const raw = this.getMeta("profaneRitualZones");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ProfaneRitualZone[]) : [];
    } catch {
      return [];
    }
  }

  private saveProfaneRitualZones(zones: ProfaneRitualZone[]): void {
    this.setMeta("profaneRitualZones", JSON.stringify(zones));
  }

  private loadBugTraps(): BugInjectionTrap[] {
    const raw = this.getMeta("bugTraps");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as BugInjectionTrap[]) : [];
    } catch {
      return [];
    }
  }

  private saveBugTraps(traps: BugInjectionTrap[]): void {
    this.setMeta("bugTraps", JSON.stringify(traps));
  }

  private loadShopPurchasesThisTurn(): Array<{ buyerPlayerId: string; shopType: ShopType }> {
    const raw = this.getMeta("shopPurchasesThisTurn");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? (parsed as Array<{ buyerPlayerId: string; shopType: ShopType }>)
        : [];
    } catch {
      return [];
    }
  }

  private saveShopPurchasesThisTurn(
    purchases: Array<{ buyerPlayerId: string; shopType: ShopType }>,
  ): void {
    this.setMeta("shopPurchasesThisTurn", JSON.stringify(purchases));
  }

  private loadDebugDummyConfig(): DebugDummyConfig | null {
    const raw = this.getMeta("debugDummyConfig");
    if (!raw) return null;
    try {
      return JSON.parse(raw) as DebugDummyConfig;
    } catch {
      return null;
    }
  }

  private saveDebugDummyConfig(cfg: DebugDummyConfig | null): void {
    this.setMeta("debugDummyConfig", cfg ? JSON.stringify(cfg) : "");
  }

  private loadDebugDummyActionMode(): DebugDummyActionMode | null {
    const raw = this.getMeta("debugDummyActionMode");
    if (!raw) return null;
    try {
      return JSON.parse(raw) as DebugDummyActionMode;
    } catch {
      return null;
    }
  }

  private saveDebugDummyActionMode(mode: DebugDummyActionMode | null): void {
    this.setMeta("debugDummyActionMode", mode ? JSON.stringify(mode) : "");
  }

  private loadDebugDummyDebuffKind(): StatusEffectKind | null {
    const raw = this.getMeta("debugDummyDebuffKind");
    return raw ? (raw as StatusEffectKind) : null;
  }

  private saveDebugDummyDebuffKind(kind: StatusEffectKind | null): void {
    this.setMeta("debugDummyDebuffKind", kind ?? "");
  }

  private loadDebugInspectEnemyView(): DebugInspectEnemyViewConfig {
    const raw = this.getMeta("debugInspectEnemyView");
    if (!raw) return { enabled: false };
    try {
      const parsed = JSON.parse(raw) as Partial<DebugInspectEnemyViewConfig>;
      return {
        enabled: Boolean(parsed.enabled),
        ...(parsed.targetSlotIndex !== undefined ? { targetSlotIndex: parsed.targetSlotIndex } : {}),
      };
    } catch {
      return { enabled: false };
    }
  }

  private saveDebugInspectEnemyView(cfg: DebugInspectEnemyViewConfig): void {
    this.setMeta("debugInspectEnemyView", JSON.stringify(cfg));
  }

  private async unregisterFromDirectory(fallbackRoomCode?: string): Promise<void> {
    if (!this.env.ROOM_DIRECTORY) return;
    const roomCode = (this.getMeta("roomCode") ?? fallbackRoomCode ?? "").trim().toUpperCase();
    if (!roomCode) return;
    try {
      const stub = this.env.ROOM_DIRECTORY.get(
        this.env.ROOM_DIRECTORY.idFromName("GLOBAL_PUBLIC_DIRECTORY"),
      );
      await stub.fetch("https://directory.internal/unregister", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomCode }),
      });
    } catch {
      // Ignore transient directory errors
    }
  }

  private async syncRoomDirectory(fallbackRoomCode?: string): Promise<void> {
    if (!this.env.ROOM_DIRECTORY) return;
    const roomCode = (this.getMeta("roomCode") ?? fallbackRoomCode ?? "").trim().toUpperCase();
    if (!roomCode) return;

    const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
    const matchStarted = this.isMatchStarted();
    const isPublic = this.isRoomPublic();
    const roomName = this.getRoomName(roomCode);
    const hostPlayerId = this.getMeta("hostPlayerId") ?? "";

    const rows = this.ctx.storage.sql
      .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
      .toArray();
    const humanConnected = rows.filter((r) => r.is_bot !== 1 && r.connected === 1).length;
    const playerCount = rows.length;
    const hostRow = rows.find((r) => r.player_id === hostPlayerId) ?? rows[0];
    const hostName = hostRow?.display_name ?? "Host";

    try {
      const stub = this.env.ROOM_DIRECTORY.get(
        this.env.ROOM_DIRECTORY.idFromName("GLOBAL_PUBLIC_DIRECTORY"),
      );
      if (
        !isPublic ||
        matchStarted ||
        status !== "LOBBY" ||
        playerCount <= 0 ||
        playerCount >= MAX_PLAYERS_PER_ROOM ||
        humanConnected === 0
      ) {
        await stub.fetch("https://directory.internal/unregister", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roomCode }),
        });
      } else {
        await stub.fetch("https://directory.internal/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomCode,
            roomName,
            hostName,
            playerCount,
            maxPlayers: MAX_PLAYERS_PER_ROOM,
            status,
            isPublic,
          }),
        });
      }
    } catch {
      // Ignore transient directory errors
    }
  }

  private buildVisibleSummonsForViewer(params: {
    map: SectorMapData;
    viewerPlayerId: string;
    viewerPos: GridCoord;
    viewerServantPos: GridCoord | null;
    ownSpySwarm: SpySwarmRecord | null;
    allSummons: ReadonlyArray<SummonedUnitRecord>;
    ionioiArenas: ReadonlyArray<IonioiArenaRecord>;
    combatByPlayerId: ReadonlyMap<string, StoredCombatBlob>;
    notebookByTargetId: Map<string, NotebookProgressRecord>;
    slotByPlayerId: ReadonlyMap<string, number>;
    blockedDoors: ReadonlySet<string>;
    openDoors?: ReadonlySet<string>;
    smokeTiles: ReadonlySet<string>;
    ownMercurySensors: ReadonlyArray<MercurySensorRecord>;
    sensorDetectedTargetKeys: ReadonlySet<string>;
  }): VisibleSummonedUnit[] {
    const {
      map,
      viewerPlayerId,
      viewerPos,
      viewerServantPos,
      ownSpySwarm,
      allSummons,
      ionioiArenas,
      combatByPlayerId,
      notebookByTargetId,
      slotByPlayerId,
      blockedDoors,
      openDoors,
      smokeTiles,
      ownMercurySensors,
      sensorDetectedTargetKeys,
    } = params;

    const ownSummons = allSummons.filter(
      (s) => s.ownerPlayerId === viewerPlayerId && s.hp > 0 && s.turnsRemaining > 0,
    );
    const observerPositions: GridCoord[] = [viewerPos];
    if (viewerServantPos) observerPositions.push(viewerServantPos);
    if (ownSpySwarm && ownSpySwarm.turnsRemaining > 0) observerPositions.push(ownSpySwarm.pos);
    for (const ownS of ownSummons) {
      observerPositions.push(ownS.pos);
    }

    const out: VisibleSummonedUnit[] = [];
    for (const s of allSummons) {
      if (s.hp <= 0 || s.turnsRemaining <= 0) continue;
      const isOwn = s.ownerPlayerId === viewerPlayerId;
      const ownerCombat = combatByPlayerId.get(s.ownerPlayerId);

      if (!isOwn) {
        const sensorNearby =
          ownMercurySensors.some(
            (ms) =>
              ms.pos.z === s.pos.z &&
              Math.hypot(ms.pos.x - s.pos.x, ms.pos.y - s.pos.y) <= ms.radius + 0.5,
          ) ||
          sensorDetectedTargetKeys.has(`SERVANT:${s.ownerPlayerId}`);

        const ownerRevealed = Boolean(
          ownerCombat?.servantStatuses.some(
            (st) => st.kind === "REVEALED" && st.turnsRemaining > 0,
          ),
        );

        const isVisible =
          ownerRevealed ||
          sensorNearby ||
          observerPositions.some((obs) => {
            if (!canObserverSeeLayer(obs.z, s.pos.z)) return false;
            if (areBothInsideSameIonioiArena(obs, s.pos, ionioiArenas)) {
              return Math.hypot(obs.x - s.pos.x, obs.y - s.pos.y) <= 14;
            }
            return hasLineOfSight(
              map,
              obs,
              s.pos,
              blockedDoors,
              smokeTiles,
              0,
              ionioiArenas,
              openDoors,
            ).visible;
          });

        if (!isVisible) continue;
      }

      const nb = notebookByTargetId.get(s.ownerPlayerId);
      const canShowOwnerSlot =
        isOwn || Boolean(nb?.servantIdentified || (nb?.servantPts ?? 0) >= 1000);
      const ownerSlotIndex = canShowOwnerSlot ? slotByPlayerId.get(s.ownerPlayerId) : undefined;

      if (s.spoofOwnerHp && ownerCombat) {
        out.push(
          projectHassanCloneForViewer(
            s,
            ownerCombat.servantHp,
            ownerCombat.servantHpMax,
            isOwn,
            ownerSlotIndex,
          ),
        );
      } else {
        out.push({
          publicEntityId: s.publicEntityId,
          isOwn,
          ...(ownerSlotIndex !== undefined ? { ownerSlotIndex } : {}),
          kind: s.kind,
          pos: { ...s.pos },
          hp: s.hp,
          hpMax: s.hpMax,
          ...(isOwn ? { realHp: s.hp } : {}),
          spoofOwnerHp: s.spoofOwnerHp,
          canAttack: s.canAttack,
          canInvestigate: s.canInvestigate,
          footprintRadius: s.footprintRadius,
          turnsRemaining: s.turnsRemaining,
        });
      }
    }
    return out;
  }

  private buildDebugEnemyPov(params: {
    map: SectorMapData;
    viewerRow: PlayerRow;
    viewerCombat: StoredCombatBlob;
    allRows: PlayerRow[];
    combatByPlayerId: ReadonlyMap<string, StoredCombatBlob>;
    allSummons: ReadonlyArray<SummonedUnitRecord>;
    ionioiArenas: ReadonlyArray<IonioiArenaRecord>;
    boundedFields: ReadonlyArray<AuthoritativeBoundedField>;
    smokeTiles: ReadonlySet<string>;
    slotByPlayerId: ReadonlyMap<string, number>;
    turnNumber: number;
  }): DebugEnemyPovSnapshot {
    const {
      map,
      viewerRow,
      viewerCombat,
      allRows,
      combatByPlayerId,
      allSummons,
      ionioiArenas,
      boundedFields,
      smokeTiles,
      slotByPlayerId,
      turnNumber,
    } = params;

    const inspectCfg = this.loadDebugInspectEnemyView();
    const candidates = allRows.filter((r) => r.player_id !== viewerRow.player_id);
    const enemyObserver =
      (inspectCfg.targetSlotIndex !== undefined
        ? candidates.find((r) => slotByPlayerId.get(r.player_id) === inspectCfg.targetSlotIndex)
        : undefined) ?? candidates[0];

    const enemyId = enemyObserver?.player_id ?? "__virtual_enemy_observer__";
    const enemyMasterPos: GridCoord = enemyObserver
      ? { x: enemyObserver.pos_x, y: enemyObserver.pos_y, z: enemyObserver.pos_z as HeightLayer }
      : {
          x: Math.min(map.width - 2, viewerRow.pos_x + 5),
          y: viewerRow.pos_y,
          z: viewerRow.pos_z as HeightLayer,
        };
    const enemyServantPos: GridCoord | null =
      enemyObserver && enemyObserver.servant_materialized === 1
        ? {
            x: enemyObserver.servant_pos_x,
            y: enemyObserver.servant_pos_y,
            z: enemyObserver.servant_pos_z as HeightLayer,
          }
        : null;

    const enemyObserverPositions: GridCoord[] = [enemyMasterPos];
    if (enemyServantPos) enemyObserverPositions.push(enemyServantPos);

    const blockedDoorsForEnemy = getBlockedDoorKeysForPlayer(map, [...boundedFields], enemyId);
    const viewerServantPos: GridCoord = {
      x: viewerRow.servant_pos_x,
      y: viewerRow.servant_pos_y,
      z: viewerRow.servant_pos_z as HeightLayer,
    };

    const enemyHasLosToViewerServant =
      viewerRow.servant_materialized === 1 &&
      enemyObserverPositions.some(
        (obs) =>
          canObserverSeeLayer(obs.z, viewerServantPos.z) &&
          hasLineOfSight(
            map,
            obs,
            viewerServantPos,
            blockedDoorsForEnemy,
            smokeTiles,
            0,
            ionioiArenas,
          ).visible,
      );

    const sensorDetectedViewer =
      this.loadMercurySensorDetections().some(
        (d) =>
          d.ownerPlayerId === enemyId &&
          d.targetPlayerId === viewerRow.player_id &&
          d.expiresAfterTurn >= turnNumber,
      ) ||
      this.loadMercurySensors().some(
        (ms) =>
          ms.ownerPlayerId === enemyId &&
          ms.pos.z === viewerServantPos.z &&
          Math.hypot(ms.pos.x - viewerServantPos.x, ms.pos.y - viewerServantPos.y) <=
            ms.radius + 0.5,
      );

    const revealedByStatus = viewerCombat.servantStatuses.some(
      (st) => st.kind === "REVEALED" && st.turnsRemaining > 0,
    );

    let stealthVisible = enemyHasLosToViewerServant;
    let stealthReason = enemyHasLosToViewerServant
      ? "Visible in direct enemy LOS."
      : "Out of enemy Line of Sight.";

    if (viewerRow.servant_id === "hassan" && viewerRow.servant_materialized === 1) {
      const pcEval = evaluateHassanPresenceConcealmentVisibility({
        hassanPos: viewerServantPos,
        presenceConcealed: Boolean(viewerCombat.presenceConcealed),
        viewerPositions: enemyObserverPositions,
        viewerHasLos: enemyHasLosToViewerServant,
        detectedBySensor: sensorDetectedViewer,
        revealedByStatus,
      });
      stealthVisible = pcEval.visible;
      stealthReason =
        pcEval.reason === "PRESENCE_CONCEALMENT"
          ? "Hidden by Presence Concealment (> 2.5t from rival)."
          : pcEval.reason === "WITHIN_RADIUS_2"
            ? "Detected: rival entered Radius 2 of Hassan."
            : pcEval.reason === "MERCURY_SENSOR"
              ? "Detected by enemy Mercury Sensor."
              : pcEval.reason === "REVEALED_STATUS"
                ? "Revealed by REVEALED status effect."
                : pcEval.reason === "STEALTH_BROKEN"
                  ? "Stealth broken after attacking."
                  : "Out of enemy Line of Sight.";
    } else if (
      viewerCombat.masterStatuses.some(
        (st) => st.kind === "OPTICAL_CLOAK" && st.turnsRemaining > 0,
      )
    ) {
      stealthVisible = false;
      stealthReason = "Master hidden by Optical Cloak.";
    }

    const enemyNotebookMap = enemyObserver
      ? this.loadNotebookMap(enemyObserver.player_id)
      : new Map<string, NotebookProgressRecord>();
    const nbOnViewer = enemyNotebookMap.get(viewerRow.player_id) ?? {
      masterPts: 0,
      servantPts: 0,
      basePts: 0,
      servantIdentified: false,
    };

    const enemySensors = enemyObserver
      ? this.loadMercurySensors().filter((s) => s.ownerPlayerId === enemyObserver.player_id)
      : [];
    const enemySensorKeys = new Set(
      enemyObserver
        ? this.loadMercurySensorDetections()
            .filter(
              (d) => d.ownerPlayerId === enemyObserver.player_id && d.expiresAfterTurn >= turnNumber,
            )
            .map((d) => `${d.targetKind}:${d.targetPlayerId}`)
        : [],
    );
    const enemySpySwarm = enemyObserver
      ? this.loadSpySwarms().find(
          (s) => s.ownerPlayerId === enemyObserver.player_id && s.turnsRemaining > 0,
        ) ?? null
      : null;

    const visibleSummonsFromEnemy = this.buildVisibleSummonsForViewer({
      map,
      viewerPlayerId: enemyId,
      viewerPos: enemyMasterPos,
      viewerServantPos: enemyServantPos,
      ownSpySwarm: enemySpySwarm,
      allSummons,
      ionioiArenas,
      combatByPlayerId,
      notebookByTargetId: enemyNotebookMap,
      slotByPlayerId,
      blockedDoors: blockedDoorsForEnemy,
      smokeTiles,
      ownMercurySensors: enemySensors,
      sensorDetectedTargetKeys: enemySensorKeys,
    });

    const recentEnemyAlerts = enemyObserver
      ? this.loadPersonalAlerts()
          .filter((a) => a.recipientPlayerId === enemyObserver.player_id)
          .slice(-6)
          .map((a) => `[${a.kind}] ${a.message}`)
      : [];

    return {
      stealthVisible,
      stealthReason,
      visibleSummons: visibleSummonsFromEnemy,
      enemyNotebookPct: {
        masterPts: nbOnViewer.masterPts,
        servantPts: nbOnViewer.servantPts,
        basePts: nbOnViewer.basePts,
      },
      recentEnemyAlerts,
    };
  }

  private buildSnapshot(
    fallbackRoomCode = "ROOM",
    viewerPlayerId?: string,
    gmHighlight = false,
  ): RoomSnapshot {
    const roomCode = this.getMeta("roomCode") ?? fallbackRoomCode;
    const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
    const hostPlayerId = this.getMeta("hostPlayerId") ?? "";

    const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
    const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
    const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
    const timeInfo = getTurnTimeInfo(turnInDay);

    const rawEndsAt = this.getMeta("turnEndsAt");
    const turnEndsAt = rawEndsAt ? Number(rawEndsAt) : null;
    const timerPaused = this.getMeta("timerPaused") === "1";
    const rawRemainingPaused = this.getMeta("remainingMsWhenPaused");
    const remainingMsWhenPaused = rawRemainingPaused ? Number(rawRemainingPaused) : null;

    let lastTurnLog: TurnResolutionLog | null = null;
    const rawLog = this.getMeta("lastTurnLog");
    if (rawLog) {
      try {
        lastTurnLog = JSON.parse(rawLog) as TurnResolutionLog;
      } catch {
        lastTurnLog = null;
      }
    }

    const rows = this.ctx.storage.sql
      .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
      .toArray();

    const daytimeAlerts = status === "ACTIVE" ? this.loadDaytimeAlerts() : [];
    const victory = status === "FINISHED" ? this.loadVictorySummary() : null;

    const matchRoster: PublicMatchSlot[] = rows.map((row, idx) => {
      const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
      return {
        slotIndex: idx + 1,
        connected: row.connected === 1,
        ready: row.ready === 1,
        isHost: row.player_id === hostPlayerId,
        isSelf: Boolean(viewerPlayerId && row.player_id === viewerPlayerId),
        eliminated: combat.eliminated,
        ...(row.player_id.startsWith("dummy_") ? { isDummy: true } : {}),
      };
    });

    const totalTeams = matchRoster.length;
    const aliveCount = matchRoster.filter((m) => !m.eliminated).length;

    const npcs = status === "ACTIVE" || status === "FINISHED" ? this.loadNpcs() : [];
    const totalNpcCount = npcs.filter((n) => isNpcActiveInPhase(n, timeInfo.phase)).length;
    const debugAllowed = this.env.ENABLE_DEBUG_TOOLS === "true";
    const gmHighlightActive = Boolean(debugAllowed && gmHighlight);
    const deterministicRng = debugAllowed ? this.getDeterministicRngMode() : "NORMAL";
    const deterministicReactionCheck = debugAllowed
      ? this.getDeterministicReactionCheckMode()
      : "NORMAL";

    const roomName = this.getRoomName(roomCode);
    const isPublic = this.isRoomPublic();
    const matchStarted = this.isMatchStarted();
    const startPhaseEndsAt = this.getStartPhaseEndsAt();
    const lobbySlots: LobbySlotSummary[] = rows
      .filter((r) => !r.player_id.startsWith("dummy_"))
      .map((r, idx) => ({
        slotIndex: idx + 1,
        playerId: r.player_id,
        displayName: r.display_name,
        masterId: r.master_id,
        ready: r.lobby_ready === 1,
        isHost: r.player_id === hostPlayerId,
        isSelf: Boolean(viewerPlayerId && r.player_id === viewerPlayerId),
        connected: r.connected === 1,
        isBot: r.is_bot === 1,
      }));

    if ((status === "ACTIVE" || status === "FINISHED") && viewerPlayerId) {
      const viewerRow = rows.find((r) => r.player_id === viewerPlayerId);
      const viewerCombat = viewerRow
        ? parseCombatBlob(viewerRow.combat_state, viewerRow.master_id, viewerRow.servant_id)
        : null;
      const viewerSleeping = status === "ACTIVE" && Boolean(viewerCombat?.isSleeping);
      const players = viewerRow ? [toRoomPlayerState(viewerRow, true)] : [];
      const notebookMap = this.loadNotebookMap(viewerPlayerId);
      const cityMapForView = this.getCityMap();
      const boundedFields = this.loadBoundedFields();
      const blockedDoors = getBlockedDoorKeysForPlayer(
        cityMapForView,
        boundedFields,
        viewerPlayerId,
      );
      const rawOpenDoors = this.loadOpenDoors();
      const activeOpenDoorKeys = new Set<string>(
        Object.entries(rawOpenDoors)
          .filter(([k, ttl]) => ttl > 0 && !blockedDoors.has(k))
          .map(([k]) => k),
      );
      const smokeClouds = this.loadSmokeClouds();
      const smokeTiles = computeSmokeBlockedTileKeys(smokeClouds);
      const allSummons = this.loadSummons();
      const ionioiArenas = this.loadIonioiArenas().filter((a) => a.turnsRemaining > 0);
      const profaneRitualZones = this.loadProfaneRitualZones().filter((z) => z.turnsRemaining > 0);
      const ownBugTraps = viewerSleeping
        ? []
        : this.loadBugTraps().filter(
            (t) => t.ownerPlayerId === viewerPlayerId && t.turnsRemaining > 0,
          );
      const ownSummons = viewerSleeping
        ? []
        : allSummons.filter(
            (s) => s.ownerPlayerId === viewerPlayerId && s.hp > 0 && s.turnsRemaining > 0,
          );
      const hasMastersDomain = Boolean(
        !viewerSleeping &&
          viewerCombat?.masterStatuses.some(
            (s) => s.kind === "MASTERS_DOMAIN" && s.turnsRemaining > 0,
          ),
      );
      const viewerExtraVisionRadius = hasMastersDomain ? MASTERS_DOMAIN_VISION_BONUS : 0;
      const viewerActiveField = hasMastersDomain
        ? boundedFields.find((f) => f.ownerPlayerId === viewerPlayerId && f.status === "ACTIVE")
        : undefined;
      const domainVisionOrigin: GridCoord | null = (() => {
        if (!hasMastersDomain || !viewerActiveField) return null;
        const b = cityMapForView.buildings.find((bld) => bld.id === viewerActiveField.buildingId);
        if (!b) return null;
        if (b.doors.length > 0) {
          return { x: b.doors[0].x, y: b.doors[0].y, z: 0 };
        }
        return {
          x: Math.floor(b.x + b.width / 2),
          y: Math.floor(b.y + b.height / 2),
          z: 0,
        };
      })();
      const ownMercurySensors = viewerSleeping
        ? []
        : this.loadMercurySensors().filter((s) => s.ownerPlayerId === viewerPlayerId);
      const sensorDetectedTargetKeys = new Set(
        viewerSleeping
          ? []
          : this.loadMercurySensorDetections()
              .filter((d) => d.ownerPlayerId === viewerPlayerId && d.expiresAfterTurn >= turnNumber)
              .map((d) => `${d.targetKind}:${d.targetPlayerId}`),
      );
      const ownSpySwarm = viewerSleeping
        ? null
        : this.loadSpySwarms().find((s) => s.ownerPlayerId === viewerPlayerId && s.turnsRemaining > 0) ?? null;
      const parsedAllForView = rows
        .map((r, idx) => ({
          r,
          idx,
          combat: parseCombatBlob(r.combat_state, r.master_id, r.servant_id),
        }))
        .filter(({ combat }) => !combat.eliminated);
      const plagueRevealedTargetKeys = new Set<string>();
      for (const { r, combat } of parsedAllForView) {
        if (r.player_id === viewerPlayerId) continue;
        if (combat.masterStatuses.some((s) => s.kind === "REVEALED" && s.turnsRemaining > 0)) {
          plagueRevealedTargetKeys.add(`MASTER:${r.player_id}`);
        }
        if (
          r.servant_materialized === 1 &&
          combat.servantStatuses.some((s) => s.kind === "REVEALED" && s.turnsRemaining > 0)
        ) {
          plagueRevealedTargetKeys.add(`SERVANT:${r.player_id}`);
        }
      }
      const allGroundDrops = this.loadGroundDrops();
      const slotByPlayerId = new Map(rows.map((r, idx) => [r.player_id, idx + 1]));
      const viewerMasterDef = viewerRow ? getMasterDef(viewerRow.master_id) : FATE_ZERO_MASTERS[0];
      const { visibleBoundedFields, sealedDoorTiles } =
        viewerRow && !viewerSleeping
          ? buildVisibleBoundedFieldsForViewer({
              map: cityMapForView,
              boundedFields,
              viewerPlayerId,
              viewerMasterId: viewerRow.master_id,
              viewerMasterInt: viewerMasterDef.stats.int,
              notebookByTargetId: notebookMap,
              slotByPlayerId,
            })
          : { visibleBoundedFields: [], sealedDoorTiles: [] };

      const inspectedDossiers = viewerPlayerId
        ? this.loadInspectedDossiersByPlayer()[viewerPlayerId] ?? []
        : [];
      const inspectedDossierNamesByEntityId = new Map<string, string>(
        inspectedDossiers.map((d) => [d.publicEntityId, d.fullName]),
      );

      const view = viewerRow
        ? buildPlayerView({
            map: cityMapForView,
            viewer: {
              playerId: viewerRow.player_id,
              pos: {
                x: viewerRow.pos_x,
                y: viewerRow.pos_y,
                z: viewerRow.pos_z as HeightLayer,
              },
              servantPos:
                viewerRow.servant_materialized === 1
                  ? {
                      x: viewerRow.servant_pos_x,
                      y: viewerRow.servant_pos_y,
                      z: viewerRow.servant_pos_z as HeightLayer,
                    }
                  : null,
            },
            allPlayers: rows
              .map((r, idx) => ({ r, idx, combat: parseCombatBlob(r.combat_state, r.master_id, r.servant_id) }))
              .filter(({ combat }) => !combat.eliminated)
              .map(({ r, idx, combat }) => {
                const mDef = getMasterDef(r.master_id);
                const sDef = getServantDef(r.servant_id);
                return {
                  slotIndex: idx + 1,
                playerId: r.player_id,
                publicEntityId: r.public_entity_id,
                publicServantId: r.public_servant_id,
                appearanceId: r.appearance_id,
                displayName: r.display_name,
                masterId: r.master_id,
                masterTitle: mDef.title,
                servantId: sDef.id,
                servantClass: sDef.servantClass,
                servantTrueName: sDef.trueName,
                pos: {
                  x: r.pos_x,
                  y: r.pos_y,
                  z: r.pos_z as HeightLayer,
                },
                lastMoveDistance: r.last_move_distance,
                sprintedLastTurn: r.sprinted_last_turn === 1,
                servantMaterialized: r.servant_materialized === 1,
                servantPos: {
                  x: r.servant_pos_x,
                  y: r.servant_pos_y,
                  z: r.servant_pos_z as HeightLayer,
                },
                hp: combat.hp,
                hpMax: combat.hpMax,
                shield: combat.shield,
                silenced: combat.masterStatuses.some((s) => s.kind === "SILENCED"),
                rooted: combat.masterStatuses.some((s) => s.kind === "ROOTED"),
                servantHp: combat.servantHp,
                servantHpMax: combat.servantHpMax,
                servantShield: combat.servantShield,
                invisibleAirActive: combat.invisibleAirActive,
                servantRooted: combat.servantStatuses.some((s) => s.kind === "ROOTED"),
                basicAttackRange: getSkillExecutionSpec(
                  r.master_id,
                  "MASTER",
                  "BASIC",
                  combat.inventory?.equippedWeapon,
                ).range,
                servantBasicAttackRange: sDef.range,
                presenceConcealed: Boolean(combat.presenceConcealed),
                servantRevealed: combat.servantStatuses.some(
                  (s) => s.kind === "REVEALED" && s.turnsRemaining > 0,
                ),
                arondightActive: combat.servantStatuses.some(
                  (s) => s.kind === "ARONDIGHT" && s.turnsRemaining > 0,
                ),
              };
            }),
            npcs,
            summons: allSummons,
            ionioiArenas,
            notebookByTargetId: notebookMap,
            boundedFields,
            blockedDoors,
            openDoors: activeOpenDoorKeys,
            smokeTiles,
            extraVisionRadius: viewerExtraVisionRadius,
            domainVisionOrigin,
            ownMercurySensors,
            sensorDetectedTargetKeys,
            ownSpySwarm,
            plagueRevealedTargetKeys,
            dayPhase: timeInfo.phase,
            day12UniversalHighlight: day >= 12,
            inspectedDossierNamesByEntityId,
            includeDebugGm: gmHighlightActive,
          })
        : {
            visibleCivilians: [],
            visibleServants: [],
            visibleSummons: [],
            notebookEntries: [],
            debugGmEntities: undefined,
          };

      const grailSectorId = this.getGrailSectorId(roomCode);
      const endgameEscalation = buildEndgameEscalationForViewer({
        map: cityMapForView,
        day,
        dayPhase: timeInfo.phase,
        grailSectorId,
        players: rows.map((r, idx) => {
          const combat = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
          return {
            playerId: r.player_id,
            slotIndex: idx + 1,
            displayName: r.display_name,
            masterTitle: getMasterDef(r.master_id).title,
            pos: {
              x: r.pos_x,
              y: r.pos_y,
              z: r.pos_z as HeightLayer,
            },
            eliminated: combat.eliminated,
          };
        }),
        viewerPlayerId,
        notebookByTargetId: notebookMap,
      });

      const cityMapForDoors = this.getCityMap();
      const allTraps = this.loadTraps();
      const hasThermalVision = Boolean(
        viewerCombat?.masterStatuses.some(
          (s) => s.kind === "THERMAL_VISION" && s.turnsRemaining > 0,
        ),
      );
      const viewerMasterCoord: GridCoord | null = viewerRow
        ? {
            x: viewerRow.pos_x,
            y: viewerRow.pos_y,
            z: viewerRow.pos_z as HeightLayer,
          }
        : null;
      const visibleTraps = allTraps
        .filter(
          (t) =>
            t.ownerPlayerId === viewerPlayerId ||
            t.revealedTo.includes(viewerPlayerId) ||
            (hasThermalVision &&
              viewerMasterCoord !== null &&
              hasLineOfSight(
                cityMapForDoors,
                viewerMasterCoord,
                t.pos,
                blockedDoors,
                smokeTiles,
                0,
                undefined,
                activeOpenDoorKeys,
              ).visible),
        )
        .map((t) => ({
          id: t.id,
          pos: t.pos,
          isOwn: t.ownerPlayerId === viewerPlayerId,
        }));

      // Only reveal enemy Servant & known enemy Master ZoC borders on the map while in Combat
      const viewerInCombat = Boolean(
        viewerRow &&
          (viewerRow.movement_mode === "COMBAT" || (viewerCombat?.combatCooldownTurns ?? 0) > 0),
      );
      const inCombatEntityIds = new Set<string>();
      const inCombatServantIds = new Set<string>();
      for (const r of rows) {
        const c = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
        if (!c.eliminated && (r.movement_mode === "COMBAT" || c.combatCooldownTurns > 0)) {
          inCombatEntityIds.add(r.public_entity_id);
          inCombatServantIds.add(r.public_servant_id);
        }
      }
      const visibleEnemyServantPositions = viewerInCombat
        ? view.visibleServants
            .filter(
              (s) =>
                s.revealedBasicRange !== undefined &&
                inCombatServantIds.has(s.publicServantId),
            )
            .map((s) => s.pos)
        : [];
      const visibleKnownEnemyMasterPositions = viewerInCombat
        ? view.visibleCivilians
            .filter(
              (c) =>
                inCombatEntityIds.has(c.publicEntityId) &&
                Boolean(
                  c.highlightedMasterName ||
                    c.revealedBasicRange !== undefined ||
                    c.sensorDetected ||
                    c.plagueRevealed,
                ),
            )
            .map((c) => c.pos)
        : [];
      const zocKeySet = viewerInCombat
        ? computeZocTileKeys(this.getCityMap(), [
            ...visibleEnemyServantPositions,
            ...visibleKnownEnemyMasterPositions,
          ])
        : new Set<string>();
      const zocTiles: GridCoord[] = Array.from(zocKeySet).map((k) => {
        const [xs, ys, zs] = k.split(",");
        return { x: Number(xs), y: Number(ys), z: Number(zs) as HeightLayer };
      });

      const personalAlerts: ClientPersonalAlert[] = this.loadPersonalAlerts()
        .filter((a) => a.recipientPlayerId === viewerPlayerId)
        .map(({ id, kind, message, turnNumber: tn }) => ({
          id,
          kind,
          message,
          turnNumber: tn,
        }));

      const openDoors: OpenDoorState[] = [];
      if (viewerRow) {
        const viewerMasterPos: GridCoord = {
          x: viewerRow.pos_x,
          y: viewerRow.pos_y,
          z: viewerRow.pos_z as HeightLayer,
        };
        const viewerServantPos: GridCoord | null =
          viewerRow.servant_materialized === 1
            ? {
                x: viewerRow.servant_pos_x,
                y: viewerRow.servant_pos_y,
                z: viewerRow.servant_pos_z as HeightLayer,
              }
            : null;
        for (const [k, ttl] of Object.entries(rawOpenDoors)) {
          if (ttl <= 0) continue;
          if (blockedDoors.has(k)) continue;
          const [xs, ys, zs] = k.split(",");
          const dPos: GridCoord = { x: Number(xs), y: Number(ys), z: Number(zs) as HeightLayer };
          const inLos =
            hasLineOfSight(cityMapForDoors, viewerMasterPos, dPos, blockedDoors, smokeTiles).visible ||
            (viewerServantPos !== null &&
              hasLineOfSight(cityMapForDoors, viewerServantPos, dPos, blockedDoors, smokeTiles).visible);
          if (!inLos) continue;
          const b = getBuildingAt(cityMapForDoors, dPos.x, dPos.y);
          if (b) {
            openDoors.push({ x: dPos.x, y: dPos.y, z: dPos.z, buildingId: b.id });
          }
        }
      }

      const visibleGroundDrops: GroundLootDrop[] =
        viewerRow && !viewerSleeping
          ? (() => {
              const viewerMasterPos: GridCoord = {
                x: viewerRow.pos_x,
                y: viewerRow.pos_y,
                z: viewerRow.pos_z as HeightLayer,
              };
              const viewerServantPos: GridCoord | null =
                viewerRow.servant_materialized === 1
                  ? {
                      x: viewerRow.servant_pos_x,
                      y: viewerRow.servant_pos_y,
                      z: viewerRow.servant_pos_z as HeightLayer,
                    }
                  : null;
              return allGroundDrops.filter(
                (d) =>
                  hasLineOfSight(
                    cityMapForDoors,
                    viewerMasterPos,
                    d.pos,
                    blockedDoors,
                    smokeTiles,
                    0,
                    undefined,
                    activeOpenDoorKeys,
                  ).visible ||
                  (viewerServantPos !== null &&
                    hasLineOfSight(
                      cityMapForDoors,
                      viewerServantPos,
                      d.pos,
                      blockedDoors,
                      smokeTiles,
                      0,
                      undefined,
                      activeOpenDoorKeys,
                    ).visible),
              );
            })()
          : [];

      const playersMeta = rows.map((r) => ({
        playerId: r.player_id,
        displayName: r.display_name,
        servantClass: getServantDef(r.servant_id).servantClass,
        servantTrueName: getServantDef(r.servant_id).trueName,
      }));
      const reactionNotices: ClientReactionNotice[] = buildReactionNoticesForViewer({
        records: this.loadReactionResolutions(),
        viewerPlayerId,
        players: playersMeta,
        notebookByTargetId: notebookMap,
      });

      const viewerInsideChurch = Boolean(
        viewerRow &&
          !viewerSleeping &&
          isInsideChurchBuilding(cityMapForDoors, {
            x: viewerRow.pos_x,
            y: viewerRow.pos_y,
            z: viewerRow.pos_z as HeightLayer,
          }),
      );
      const churchContracts = buildVisibleChurchContractsForViewer({
        contracts: this.loadChurchContracts(),
        viewerPlayerId,
        viewerInsideChurch,
        playersMeta,
        notebookByTargetId: notebookMap,
      });
      const commandSealNotices = buildCommandSealNoticesForViewer({
        records: this.loadCommandSealActivations(),
        viewerPlayerId,
        playersMeta,
        notebookByTargetId: notebookMap,
      });
      const senseMagicPulse =
        viewerPlayerId && !viewerSleeping
          ? (this.loadSenseMagicPulses().find(
              (pulse) => pulse.casterPlayerId === viewerPlayerId,
            ) ?? null)
          : null;
      const attemptDays = viewerCombat?.identifyAttemptedDays ?? {};
      const annotatedNotebookEntries = view.notebookEntries.map((entry) => ({
        ...entry,
        identifyAttemptedToday: attemptDays[entry.slotIndex] === day,
      }));
      const tracksScanActive = Boolean(
        viewerCombat && (viewerCombat.footprintsRevealedUntilTurn ?? 0) >= turnNumber,
      );
      const footprintsVisionActive = !viewerSleeping && (tracksScanActive || hasThermalVision);
      const visibleFootprints: VisibleFootprintMark[] =
        footprintsVisionActive && viewerRow
          ? (() => {
              const viewerMasterPos: GridCoord = {
                x: viewerRow.pos_x,
                y: viewerRow.pos_y,
                z: viewerRow.pos_z as HeightLayer,
              };
              const markedIds = (viewerCombat?.markedDossierEntityIds ?? []).slice(
                0,
                MAX_MARKED_DOSSIERS,
              );
              const markedSlotByOwnerKey = new Map<string, 1 | 2>();
              const markedLabelByOwnerKey = new Map<string, string>();
              const playerRowByPublicEntityId = new Map(
                rows.map((r) => [r.public_entity_id, r]),
              );
              for (let i = 0; i < markedIds.length; i++) {
                const publicId = markedIds[i];
                const slot = (i + 1) as 1 | 2;
                const label = inspectedDossierNamesByEntityId.get(publicId);
                markedSlotByOwnerKey.set(publicId, slot);
                if (label) markedLabelByOwnerKey.set(publicId, label);
                const ownerRow = playerRowByPublicEntityId.get(publicId);
                if (ownerRow) {
                  markedSlotByOwnerKey.set(ownerRow.player_id, slot);
                  if (label) markedLabelByOwnerKey.set(ownerRow.player_id, label);
                }
              }
              return this.loadFootprints()
                .filter((fp) => {
                  const isMarked = markedSlotByOwnerKey.has(fp.ownerPlayerId);
                  if (
                    isMarked &&
                    canObserverSeeLayer(viewerMasterPos.z, fp.pos.z) &&
                    Math.hypot(fp.pos.x - viewerMasterPos.x, fp.pos.y - viewerMasterPos.y) <=
                      TRACKS_SEARCH_RADIUS + 0.001
                  ) {
                    return true;
                  }
                  if (hasThermalVision || (tracksScanActive && markedIds.length === 0)) {
                    return hasLineOfSight(
                      cityMapForDoors,
                      viewerMasterPos,
                      fp.pos,
                      blockedDoors,
                      smokeTiles,
                      0,
                      undefined,
                      activeOpenDoorKeys,
                    ).visible;
                  }
                  return false;
                })
                .map((fp) => {
                  const markedSlot = markedSlotByOwnerKey.get(fp.ownerPlayerId);
                  const markedLabel = markedLabelByOwnerKey.get(fp.ownerPlayerId);
                  return {
                    trailIndex: fp.trailIndex,
                    colorHex: fp.colorHex,
                    pos: fp.pos,
                    dirX: fp.dirX,
                    dirY: fp.dirY,
                    isOwn: fp.ownerPlayerId === viewerRow.player_id,
                    ...(markedSlot ? { markedSlot } : {}),
                    ...(markedSlot && markedLabel ? { markedLabel } : {}),
                  };
                });
            })()
          : [];
      const newspapers = this.loadPublishedNewspapers();
      const pendingObituaries = this.loadPendingObituaries();
      const combatByPlayerId = new Map<string, StoredCombatBlob>(
        rows.map((r) => [
          r.player_id,
          parseCombatBlob(r.combat_state, r.master_id, r.servant_id),
        ]),
      );
      const visibleSummons: VisibleSummonedUnit[] = viewerSleeping
        ? []
        : view.visibleSummons;
      const debugInspectCfg = debugAllowed ? this.loadDebugInspectEnemyView() : { enabled: false };
      const debugEnemyPov: DebugEnemyPovSnapshot | null =
        debugAllowed && debugInspectCfg.enabled && viewerRow && viewerCombat && status === "ACTIVE"
          ? this.buildDebugEnemyPov({
              map: cityMapForDoors,
              viewerRow,
              viewerCombat,
              allRows: rows,
              combatByPlayerId,
              allSummons,
              ionioiArenas,
              boundedFields,
              smokeTiles,
              slotByPlayerId,
              turnNumber,
            })
          : null;

      const debugNpcCatalog =
        debugAllowed && status === "ACTIVE"
          ? npcs.map((n) => ({
              npcId: n.npcId,
              citizenId: n.citizenId ?? n.npcId,
              fullName: n.fullName,
              homeSectorId: n.homeSectorId,
              job: n.job ?? "Local Resident",
              ...(n.shopkeeperOf ? { shopkeeperOf: n.shopkeeperOf } : {}),
              alive: n.alive,
              pos: n.pos,
            }))
          : undefined;
      const debugInspectedNpcId = debugAllowed ? this.getMeta("debugInspectedNpcId") : null;
      let debugNpcRouteOverlay: DebugNpcRouteOverlay | null | undefined = undefined;
      if (debugAllowed && status === "ACTIVE" && debugInspectedNpcId) {
        const liveNpc = npcs.find(
          (n) =>
            n.npcId === debugInspectedNpcId ||
            n.citizenId === debugInspectedNpcId ||
            n.publicEntityId === debugInspectedNpcId,
        );
        const citizen =
          (liveNpc?.citizenId ? getCitizenById(liveNpc.citizenId) : undefined) ??
          getCitizenById(debugInspectedNpcId) ??
          (liveNpc ? getCitizenByName(liveNpc.fullName) : undefined);
        if (citizen) {
          const overlay = computeNpcDailyRoutePoints(cityMapForDoors, citizen);
          debugNpcRouteOverlay = {
            ...overlay,
            ...(liveNpc
              ? {
                  npcId: liveNpc.npcId,
                  profile: {
                    ...overlay.profile,
                    appearanceId: liveNpc.appearanceId,
                  },
                }
              : {}),
          };
        } else {
          debugNpcRouteOverlay = null;
        }
      }

      let turnReplay: ClientTurnReplay | null = null;
      if (
        status === "ACTIVE" &&
        viewerRow &&
        !viewerSleeping &&
        this.lastTurnReplayData &&
        this.lastTurnReplayData.turnNumber === turnNumber - 1
      ) {
        const viewerMasterPos: GridCoord = {
          x: viewerRow.pos_x,
          y: viewerRow.pos_y,
          z: viewerRow.pos_z as HeightLayer,
        };
        const viewerServantPos: GridCoord | null =
          viewerRow.servant_materialized === 1
            ? {
                x: viewerRow.servant_pos_x,
                y: viewerRow.servant_pos_y,
                z: viewerRow.servant_pos_z as HeightLayer,
              }
            : null;
        const ownActiveHassanClones = allSummons.filter(
          (s) =>
            s.ownerPlayerId === viewerRow.player_id &&
            s.hp > 0 &&
            s.turnsRemaining > 0 &&
            (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE"),
        );
        const replayViewerHasLos = (targetPos: GridCoord): boolean =>
          hasLineOfSight(
            cityMapForView,
            viewerMasterPos,
            targetPos,
            blockedDoors,
            smokeTiles,
            viewerExtraVisionRadius,
            ionioiArenas,
            activeOpenDoorKeys,
          ).visible ||
          Boolean(
            viewerServantPos &&
              hasLineOfSight(
                cityMapForView,
                viewerServantPos,
                targetPos,
                blockedDoors,
                smokeTiles,
                viewerExtraVisionRadius,
                ionioiArenas,
                activeOpenDoorKeys,
              ).visible,
          ) ||
          ownActiveHassanClones.some(
            (clone) =>
              hasLineOfSight(
                cityMapForView,
                clone.pos,
                targetPos,
                blockedDoors,
                smokeTiles,
                viewerExtraVisionRadius,
                ionioiArenas,
                activeOpenDoorKeys,
              ).visible,
          ) ||
          Boolean(
            domainVisionOrigin &&
              hasLineOfSight(
                cityMapForView,
                domainVisionOrigin,
                targetPos,
                blockedDoors,
                smokeTiles,
                Math.max(3, viewerExtraVisionRadius),
                ionioiArenas,
                activeOpenDoorKeys,
              ).visible,
          ) ||
          Boolean(
            ownSpySwarm &&
              ownSpySwarm.turnsRemaining > 0 &&
              ownSpySwarm.pos.z === targetPos.z &&
              Math.hypot(targetPos.x - ownSpySwarm.pos.x, targetPos.y - ownSpySwarm.pos.y) <=
                ownSpySwarm.visionRadius + 0.25 &&
              hasLineOfSight(
                cityMapForView,
                ownSpySwarm.pos,
                targetPos,
                blockedDoors,
                smokeTiles,
                0,
                ionioiArenas,
                activeOpenDoorKeys,
              ).visible,
          );
        const visibleCivIds = new Set(view.visibleCivilians.map((c) => c.publicEntityId));
        const visibleSrvIds = new Set(view.visibleServants.map((s) => s.publicServantId));
        turnReplay = buildPersonalizedTurnReplay({
          data: this.lastTurnReplayData,
          expectedTurnNumber: turnNumber - 1,
          viewerPlayerId,
          viewerSleeping,
          viewerVisibleCivilianIds: visibleCivIds,
          viewerVisibleServantIds: visibleSrvIds,
          viewerHasLos: replayViewerHasLos,
        });
      }

      return {
        roomCode,
        status,
        hostPlayerId: viewerPlayerId === hostPlayerId ? hostPlayerId : "",
        players,
        matchRoster,
        roomName,
        isPublic,
        matchStarted,
        startPhaseEndsAt,
        lobbySlots,
        visibleSummons,
        ownSummons,
        ionioiArenas: viewerSleeping ? [] : ionioiArenas,
        profaneRitualZones: viewerSleeping ? [] : profaneRitualZones,
        ownBugTraps,
        debugEnemyPov,
        turnReplay,
        ...(viewerCombat?.civilianProfile ? { ownCivilianProfile: viewerCombat.civilianProfile } : {}),
        inspectedDossiers,
        ...(debugAllowed && debugNpcRouteOverlay !== undefined ? { debugNpcRouteOverlay } : {}),
        ...(debugAllowed && debugNpcCatalog !== undefined ? { debugNpcCatalog } : {}),
        visibleCivilians: viewerSleeping ? [] : view.visibleCivilians,
        visibleServants: viewerSleeping ? [] : view.visibleServants,
        notebookEntries: annotatedNotebookEntries,
        visibleTraps: viewerSleeping ? [] : visibleTraps,
        visibleBoundedFields: viewerSleeping ? [] : visibleBoundedFields,
        sealedDoorTiles: viewerSleeping ? [] : sealedDoorTiles,
        zocTiles: viewerSleeping ? [] : zocTiles,
        openDoors: viewerSleeping ? [] : openDoors,
        smokeClouds: viewerSleeping ? [] : smokeClouds,
        ownMercurySensors,
        ownSpySwarm,
        trailOfTerrorZones:
          viewerSleeping || !viewerRow
            ? []
            : this.loadTrailOfTerrorZones().filter(
                (tz) => tz.turnsRemaining > 0 && tz.ownerPlayerId === viewerRow.player_id,
              ),
        insectPlagueZones: viewerSleeping
          ? []
          : this.loadInsectPlagueZones().filter((iz) => {
              if (!viewerRow || iz.turnsRemaining <= 0) return false;
              if (iz.ownerPlayerId === viewerRow.player_id) return true;
              const viewerMasterPos: GridCoord = {
                x: viewerRow.pos_x,
                y: viewerRow.pos_y,
                z: viewerRow.pos_z as HeightLayer,
              };
              const viewerServantPos: GridCoord = {
                x: viewerRow.servant_pos_x,
                y: viewerRow.servant_pos_y,
                z: viewerRow.servant_pos_z as HeightLayer,
              };
              const hasMatServant = viewerRow.servant_materialized === 1;
              for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                  const pt: GridCoord = {
                    x: iz.center.x + dx,
                    y: iz.center.y + dy,
                    z: iz.center.z,
                  };
                  if (
                    hasLineOfSight(cityMapForDoors, viewerMasterPos, pt, blockedDoors, smokeTiles).visible ||
                    (hasMatServant &&
                      hasLineOfSight(cityMapForDoors, viewerServantPos, pt, blockedDoors, smokeTiles).visible) ||
                    (ownSpySwarm &&
                      ownSpySwarm.pos.z === pt.z &&
                      Math.hypot(pt.x - ownSpySwarm.pos.x, pt.y - ownSpySwarm.pos.y) <=
                        ownSpySwarm.visionRadius + 0.25 &&
                      hasLineOfSight(cityMapForDoors, ownSpySwarm.pos, pt, blockedDoors, smokeTiles).visible)
                  ) {
                    return true;
                  }
                }
              }
              return false;
            }),
        domainVisionOrigin,
        extraVisionRadius: viewerExtraVisionRadius,
        scorchedZones: viewerSleeping
          ? []
          : this.loadScorchedZones().filter((sz) => {
              if (!viewerRow) return false;
              if (sz.ownerPlayerId === viewerRow.player_id) return true;
              const viewerMasterPos: GridCoord = {
                x: viewerRow.pos_x,
                y: viewerRow.pos_y,
                z: viewerRow.pos_z as HeightLayer,
              };
              const viewerServantPos: GridCoord = {
                x: viewerRow.servant_pos_x,
                y: viewerRow.servant_pos_y,
                z: viewerRow.servant_pos_z as HeightLayer,
              };
              const hasMatServant = viewerRow.servant_materialized === 1;
              for (let dx = -sz.radius; dx <= sz.radius; dx++) {
                for (let dy = -sz.radius; dy <= sz.radius; dy++) {
                  const pt: GridCoord = {
                    x: sz.center.x + dx,
                    y: sz.center.y + dy,
                    z: sz.center.z,
                  };
                  if (
                    hasLineOfSight(cityMapForDoors, viewerMasterPos, pt, blockedDoors, smokeTiles).visible ||
                    (hasMatServant &&
                      hasLineOfSight(cityMapForDoors, viewerServantPos, pt, blockedDoors, smokeTiles).visible)
                  ) {
                    return true;
                  }
                }
              }
              return false;
            }),
        visibleGroundDrops,
        visibleFootprints,
        footprintsVisionActive,
        sleeping: viewerSleeping,
        churchContracts,
        deterministicRng,
        deterministicReactionCheck,
        personalAlerts,
        reactionNotices: viewerSleeping ? [] : reactionNotices,
        commandSealNotices: viewerSleeping ? [] : commandSealNotices,
        senseMagicPulse,
        newspapers,
        pendingObituariesCount: pendingObituaries.length,
        boutiqueDisguiseCount: this.loadBoutiqueDisguiseCount(),
        blackMarketStock: this.ensureBlackMarketStock(),
        totalNpcCount,
        gmHighlightEnabled: gmHighlightActive,
        ...(view.debugGmEntities && !viewerSleeping ? { debugGmEntities: view.debugGmEntities } : {}),
        updatedAt: Date.now(),
        turnNumber,
        day,
        turnInDay,
        dayPhase: timeInfo.phase,
        clockText: timeInfo.clockText,
        turnDurationMs: this.getTurnDurationMs(),
        turnEndsAt,
        timerPaused,
        remainingMsWhenPaused,
        lastTurnLog: (() => {
          if (viewerSleeping || !lastTurnLog || !viewerRow) return null;
          const rawEvents = this.getMeta("lastTurnEvents");
          if (!rawEvents) return null;
          try {
            const parsedEvents = JSON.parse(rawEvents) as TurnLogEvent[];
            return redactTurnLogForViewer({
              baseLog: lastTurnLog,
              events: parsedEvents,
              viewer: {
                playerId: viewerRow.player_id,
                pos: {
                  x: viewerRow.pos_x,
                  y: viewerRow.pos_y,
                  z: viewerRow.pos_z as HeightLayer,
                },
                servantPos:
                  viewerRow.servant_materialized === 1
                    ? {
                        x: viewerRow.servant_pos_x,
                        y: viewerRow.servant_pos_y,
                        z: viewerRow.servant_pos_z as HeightLayer,
                      }
                    : null,
              },
              players: rows.map((r) => ({
                playerId: r.player_id,
                displayName: r.display_name,
                servantClass: getServantDef(r.servant_id).servantClass,
                servantTrueName: getServantDef(r.servant_id).trueName,
              })),
              notebookByTargetId: notebookMap,
              map: this.getCityMap(),
            });
          } catch {
            return null;
          }
        })(),
        daytimeAlerts: viewerSleeping ? [] : daytimeAlerts,
        victory,
        aliveCount,
        totalTeams,
        mapPresetSeed: this.getMapPresetSeed(),
        endgameEscalation,
        ...(debugAllowed ? { debugMultiTabBypass: this.isDebugMultiTabBypassEnabled() } : {}),
      };
    }

    const isIntroPhase =
      status === "LOADING" || status === "APPEARANCE_REVEAL" || status === "SUMMONING";
    const players: RoomPlayerState[] = isIntroPhase
      ? viewerPlayerId
        ? rows
            .filter((r) => r.player_id === viewerPlayerId)
            .map((row) => toRoomPlayerState(row, true))
        : []
      : status === "LOBBY" || status === "COUNTDOWN"
        ? rows.map((row) =>
            toRoomPlayerState(row, Boolean(viewerPlayerId && row.player_id === viewerPlayerId)),
          )
        : [];

    return {
      roomCode,
      status,
      hostPlayerId,
      players,
      matchRoster,
      roomName,
      isPublic,
      matchStarted,
      startPhaseEndsAt,
      lobbySlots,
      visibleSummons: [],
      ownSummons: [],
      ionioiArenas: [],
      profaneRitualZones: [],
      ownBugTraps: [],
      debugEnemyPov: null,
      visibleCivilians: [],
      visibleServants: [],
      notebookEntries: [],
      visibleTraps: [],
      visibleBoundedFields: [],
      sealedDoorTiles: [],
      zocTiles: [],
      smokeClouds: [],
      visibleGroundDrops: [],
      visibleFootprints: [],
      footprintsVisionActive: false,
      sleeping: false,
      churchContracts: [],
      deterministicRng,
      deterministicReactionCheck,
      personalAlerts: [],
      reactionNotices: [],
      commandSealNotices: [],
      newspapers: [],
      pendingObituariesCount: 0,
      boutiqueDisguiseCount: 0,
      blackMarketStock: [],
      totalNpcCount,
      gmHighlightEnabled: gmHighlightActive,
      updatedAt: Date.now(),
      turnNumber,
      day,
      turnInDay,
      dayPhase: timeInfo.phase,
      clockText: timeInfo.clockText,
      turnDurationMs: this.getTurnDurationMs(),
      turnEndsAt,
      timerPaused,
      remainingMsWhenPaused,
      lastTurnLog,
      daytimeAlerts,
      victory,
      aliveCount,
      totalTeams,
      mapPresetSeed: this.getMapPresetSeed(),
      ...(debugAllowed ? { debugMultiTabBypass: this.isDebugMultiTabBypassEnabled() } : {}),
    };
  }

  private sendToSocket(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // Ignore broken socket
    }
  }

  private broadcastPersonalizedSnapshots(fallbackRoomCode: string): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as SocketAttachment | null;
      const snapshot = this.buildSnapshot(
        attachment?.roomCode ?? fallbackRoomCode,
        attachment?.playerId,
        Boolean(attachment?.gmHighlight),
      );
      this.sendToSocket(ws, { type: "ROOM_SNAPSHOT", snapshot });
    }
  }

  private sanitizeLoadout(masterId: string | null, servantId: string | null): {
    masterId: string;
    servantId: string;
  } {
    const validMaster =
      FATE_ZERO_MASTERS.find((m) => m.id === masterId)?.id ?? FATE_ZERO_MASTERS[0].id;
    const validServant =
      FATE_ZERO_SERVANTS.find((s) => s.id === servantId)?.id ?? FATE_ZERO_SERVANTS[0].id;
    return { masterId: validMaster, servantId: validServant };
  }

  private rejectUpgradeWithError(code: number, message: string): Response {
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    server.send(JSON.stringify({ type: "ERROR", message } satisfies ServerMessage));
    server.close(code, message.slice(0, 120));
    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  private findTakenLoadout(excludePlayerId?: string): {
    takenMasters: Set<string>;
    takenServants: Set<string>;
  } {
    const rows = this.ctx.storage.sql
      .exec<{
        [key: string]: SqlStorageValue;
        player_id: string;
        master_id: string;
        servant_id: string;
      }>("SELECT player_id, master_id, servant_id FROM players")
      .toArray();

    const takenMasters = new Set<string>();
    const takenServants = new Set<string>();
    for (const row of rows) {
      if (excludePlayerId && row.player_id === excludePlayerId) continue;
      takenMasters.add(row.master_id);
      takenServants.add(row.servant_id);
    }
    return { takenMasters, takenServants };
  }

  private async scheduleTurnAlarm(durationMs = this.getTurnDurationMs()): Promise<void> {
    const turnEndsAt = Date.now() + durationMs;
    this.setMeta("timerPaused", "0");
    this.setMeta("remainingMsWhenPaused", "");
    this.setMeta("turnEndsAt", String(turnEndsAt));
    await this.ctx.storage.setAlarm(turnEndsAt);
  }

  private async resolveCurrentTurn(roomCode: string, trigger: TurnTrigger): Promise<void> {
    this.beginMetaBatch();
    try {
      await this.resolveCurrentTurnBatched(roomCode, trigger);
    } finally {
      this.endMetaBatch();
    }
  }

  private async resolveCurrentTurnBatched(roomCode: string, trigger: TurnTrigger): Promise<void> {
    await this.ctx.storage.deleteAlarm();

    const rows = this.ctx.storage.sql
      .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
      .toArray();

    const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
    const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
    const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
    const debugAllowed = this.env.ENABLE_DEBUG_TOOLS === "true";
    const cityMapForTurn = this.getCityMap();
    const shopPurchasesThisTurn = this.loadShopPurchasesThisTurn();
    const dummyMode = debugAllowed ? this.loadDebugDummyActionMode() : null;
    const dummyDebuffKind = debugAllowed ? this.loadDebugDummyDebuffKind() : null;

    const combatPlayers: CombatPlayerState[] = rows.map((row) => {
      const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
      return {
        playerId: row.player_id,
        publicEntityId: row.public_entity_id,
        publicServantId: row.public_servant_id,
        displayName: row.display_name,
        masterId: row.master_id,
        servantId: row.servant_id,
        pos: { x: row.pos_x, y: row.pos_y, z: row.pos_z as HeightLayer },
        servantPos: {
          x: row.servant_pos_x,
          y: row.servant_pos_y,
          z: row.servant_pos_z as HeightLayer,
        },
        servantMaterialized: row.servant_materialized === 1,
        hp: combat.hp,
        hpMax: combat.hpMax,
        mana: combat.mana,
        manaMax: combat.manaMax,
        stamina: row.stamina,
        staminaMax: row.stamina_max,
        shield: combat.shield,
        masterBarrierShield: combat.masterBarrierShield ?? 0,
        volumenCooldownTurns: combat.volumenCooldownTurns ?? 0,
        servantHp: combat.servantHp,
        servantHpMax: combat.servantHpMax,
        servantMana: combat.servantMana,
        servantManaMax: combat.servantManaMax,
        servantShield: combat.servantShield,
        servantBarrierShield: combat.servantBarrierShield ?? 0,
        invisibleAirActive: combat.invisibleAirActive,
        movementMode: row.movement_mode === "COMBAT" ? "COMBAT" : "EXPLORATION",
        combatCooldownTurns: combat.combatCooldownTurns,
        eliminated: combat.eliminated,
        masterCooldowns: combat.masterCooldowns,
        servantCooldowns: combat.servantCooldowns,
        masterStatuses: combat.masterStatuses,
        servantStatuses: combat.servantStatuses,
        ammo: combat.ammo,
        inventory: combat.inventory ?? createEmptyInventory(),
        boundedFieldKits: combat.boundedFieldKits,
        boundedRebuildCooldownTurns: combat.boundedRebuildCooldownTurns,
        commandSeals: combat.commandSeals,
        deathstruckTokens: combat.deathstruckTokens,
        deathstruckUsedDay: combat.deathstruckUsedDay,
        isSleeping: combat.isSleeping,
        sleepHealServant: combat.sleepHealServant,
        campingTurns: combat.campingTurns,
        wokenByAlarm: combat.wokenByAlarm,
        pendingMovePath: parsePendingPath(row.pending_path),
        pendingSprint: row.pending_sprint === 1,
        pendingStairTarget: parsePendingStair(row.pending_stair),
        pendingTransit: combat.pendingTransit,
        pendingServantMovePath: combat.pendingServantMovePath,
        pendingServantStairTarget: combat.pendingServantStairTarget,
        investigationStreak: combat.investigationStreak,
        turnsSinceInvestigation: combat.turnsSinceInvestigation,
        investigateLifeFailedDayByEntity: { ...(combat.investigateLifeFailedDayByEntity ?? {}) },
        footprintsRevealedUntilTurn: combat.footprintsRevealedUntilTurn ?? 0,
        markedDossierEntityIds: [...(combat.markedDossierEntityIds ?? [])].slice(
          0,
          MAX_MARKED_DOSSIERS,
        ),
        senseMagicCooldownTurns: Math.max(0, combat.senseMagicCooldownTurns ?? 0),
        usedInstantStairThisTurn: Boolean(combat.usedInstantStairThisTurn),
        masterZocAttempts: combat.masterZocAttempts,
        servantZocAttempts: combat.servantZocAttempts,
        yen: combat.yen,
        daytimeOffenses: combat.daytimeOffenses,
        isDummy: row.player_id.startsWith("dummy_"),
        pendingMasterAction: combat.pendingMasterAction,
        pendingServantAction: combat.pendingServantAction,
        lastMoveDistance: row.last_move_distance,
        sprintedLastTurn: row.sprinted_last_turn === 1,
        tetherOutTurns: combat.tetherOutTurns ?? 0,
        tetherResummonCooldownTurns: combat.tetherResummonCooldownTurns ?? 0,
        spiritFormCooldownTurns: combat.spiritFormCooldownTurns ?? 0,
        ridingCarryActive: Boolean(combat.ridingCarryActive),
        knightOfOwnerMode: combat.knightOfOwnerMode ?? null,
        knightOfOwnerTurns: combat.knightOfOwnerTurns ?? 0,
        presenceConcealed:
          combat.presenceConcealed ?? row.servant_id === "hassan",
        ...(combat.civilianProfile ? { civilianProfile: combat.civilianProfile } : {}),
      };
    });

    if (debugAllowed && dummyMode) {
      const dummyPlayer = combatPlayers.find((p) => p.playerId === "dummy_target");
      const humanPlayer = combatPlayers.find((p) => !p.isDummy && !p.eliminated);
      if (dummyPlayer && !dummyPlayer.eliminated) {
        if (dummyMode.mode === "SHOP_BUY") {
          const shopType: ShopType =
            dummyMode.shopType ??
            getNearbyInteractiveShop(cityMapForTurn, dummyPlayer.pos)?.shopType ??
            "DINER";
          shopPurchasesThisTurn.push({ buyerPlayerId: dummyPlayer.playerId, shopType });
        } else if (dummyMode.mode === "BUFF_SELF") {
          dummyPlayer.servantStatuses = dummyPlayer.servantStatuses.filter(
            (s) => s.kind !== "GOLDEN_ARMOR" && s.kind !== "ELEGANT_BARRIER",
          );
          dummyPlayer.servantStatuses.push(
            { kind: "GOLDEN_ARMOR", turnsRemaining: 3 },
            { kind: "ELEGANT_BARRIER", turnsRemaining: 3 },
          );
          dummyPlayer.servantShield = Math.max(dummyPlayer.servantShield, 180);
          dummyPlayer.servantBarrierShield = Math.max(dummyPlayer.servantBarrierShield ?? 0, 180);
          dummyPlayer.shield = Math.max(dummyPlayer.shield, 120);
        } else if (dummyMode.mode === "MOVE_AWAY" && humanPlayer) {
          if (dummyMode.movePath && dummyMode.movePath.length > 0) {
            dummyPlayer.pendingMovePath = dummyMode.movePath;
            dummyPlayer.pendingServantMovePath = dummyMode.movePath;
          } else {
            const buildRetreatPath = (start: GridCoord, awayFrom: GridCoord): GridCoord[] => {
              const path: GridCoord[] = [];
              let cur = { ...start };
              for (let step = 0; step < 3; step++) {
                let best: GridCoord | null = null;
                let bestDist = -1;
                for (const [dx, dy] of [
                  [1, 0],
                  [-1, 0],
                  [0, 1],
                  [0, -1],
                ] as const) {
                  const nx = cur.x + dx;
                  const ny = cur.y + dy;
                  if (!isTileWalkable(cityMapForTurn, nx, ny, cur.z)) continue;
                  const d = Math.hypot(nx - awayFrom.x, ny - awayFrom.y);
                  if (d > bestDist) {
                    bestDist = d;
                    best = { x: nx, y: ny, z: cur.z };
                  }
                }
                if (!best) break;
                path.push(best);
                cur = best;
              }
              return path;
            };
            dummyPlayer.pendingMovePath = buildRetreatPath(dummyPlayer.pos, humanPlayer.pos);
            if (dummyPlayer.servantMaterialized) {
              dummyPlayer.pendingServantMovePath = buildRetreatPath(
                dummyPlayer.servantPos,
                humanPlayer.servantPos,
              );
            }
          }
        }
      }
    }

    const rngMode = debugAllowed ? this.getDeterministicRngMode() : "NORMAL";
    const reactionCheckMode = debugAllowed
      ? this.getDeterministicReactionCheckMode()
      : "NORMAL";

    const slotByPlayerId = new Map(rows.map((r, idx) => [r.player_id, idx + 1]));
    const initialNpcsForTurn = this.loadNpcs();
    const grailSectorId = this.getGrailSectorId(roomCode);
    const existingDossiersByPlayer = this.loadInspectedDossiersByPlayer();
    const existingDossierEntityIdsByPlayer: Record<string, string[]> = {};
    for (const [pid, list] of Object.entries(existingDossiersByPlayer)) {
      existingDossierEntityIdsByPlayer[pid] = list.map((d) => d.publicEntityId);
    }
    const recentSectorVisitCounts: Record<number, number> = {};
    for (const v of this.loadSectorVisits()) {
      if (v.turnNumber >= turnNumber - INFORMANT_RUMOR_WINDOW_TURNS) {
        recentSectorVisitCounts[v.sectorId] =
          (recentSectorVisitCounts[v.sectorId] ?? 0) + 1;
      }
    }
    const output = resolveCombatTurn({
      map: cityMapForTurn,
      turnNumber,
      day,
      turnInDay,
      trigger,
      players: combatPlayers,
      traps: this.loadTraps(),
      smokeClouds: this.loadSmokeClouds(),
      scorchedZones: this.loadScorchedZones(),
      mercurySensors: this.loadMercurySensors(),
      mercurySensorDetections: this.loadMercurySensorDetections(),
      spySwarms: this.loadSpySwarms(),
      insectPlagueZones: this.loadInsectPlagueZones(),
      trailOfTerrorZones: this.loadTrailOfTerrorZones(),
      groundDrops: this.loadGroundDrops(),
      footprints: this.loadFootprints(),
      npcs: initialNpcsForTurn,
      boundedFields: this.loadBoundedFields(),
      churchContracts: this.loadChurchContracts(),
      summons: this.loadSummons(),
      ionioiArenas: this.loadIonioiArenas(),
      profaneRitualZones: this.loadProfaneRitualZones(),
      bugTraps: this.loadBugTraps(),
      shopPurchasesThisTurn,
      slotByPlayerId,
      notebookByViewer: this.loadAllNotebooks(),
      daytimeAlerts: this.loadDaytimeAlerts(),
      existingDossierEntityIdsByPlayer,
      recentSectorVisitCounts,
      rngMode,
      reactionCheckMode,
      grailSectorId,
    });

    if (debugAllowed && dummyMode?.mode === "DEBUFF_ME" && dummyDebuffKind) {
      const humanPlayer = output.players.find((p) => !p.isDummy && !p.eliminated);
      if (humanPlayer) {
        const srvDur = humanPlayer.servantId === "bb" ? 1 : 2;
        const applyDebuff = (list: ActiveStatus[], dur: number) => {
          const existing = list.find((s) => s.kind === dummyDebuffKind);
          if (existing) existing.turnsRemaining = Math.max(existing.turnsRemaining, dur);
          else list.push({ kind: dummyDebuffKind, turnsRemaining: dur, sourcePlayerId: "dummy_target" });
        };
        applyDebuff(humanPlayer.masterStatuses, 2);
        if (humanPlayer.servantMaterialized) {
          applyDebuff(humanPlayer.servantStatuses, srvDur);
        }
        output.personalAlerts.push({
          id: `alert_${turnNumber}_${humanPlayer.playerId}_dummy_debuff_${Date.now()}`,
          recipientPlayerId: humanPlayer.playerId,
          kind: "ITEM_USED",
          message: `[Debug] Training Dummy inflicted ${dummyDebuffKind} (Master 2t${humanPlayer.servantMaterialized ? `, Servant ${srvDur}t` : ""}).`,
          turnNumber,
        });
      }
    }
    if (debugAllowed && dummyMode) {
      this.saveDebugDummyActionMode(null);
      this.saveDebugDummyDebuffKind(null);
    }

    const pendingObituaries = this.loadPendingObituaries();
    for (const kNpc of output.killedNpcs) {
      pendingObituaries.push({
        id: `obit_npc_${turnNumber}_${kNpc.npcId}_${pendingObituaries.length}`,
        victimName: kNpc.fullName,
        sectorId: kNpc.sectorId,
        sectorName: kNpc.sectorName,
        day,
        clockText: kNpc.clockText,
        turnNumber,
      });
    }
    const turnClock = getTurnTimeInfo(turnInDay).clockText;
    for (const elim of output.eliminations) {
      const victimPlayer = output.players.find((p) => p.playerId === elim.victimPlayerId);
      if (!victimPlayer || victimPlayer.isDummy) continue;
      const vSector = getSectorAt(cityMapForTurn, victimPlayer.pos.x, victimPlayer.pos.y);
      const secId = vSector?.id ?? 1;
      const secName = vSector?.name ?? `Sector 0${secId}`;
      pendingObituaries.push({
        id: `obit_player_${turnNumber}_${victimPlayer.playerId}`,
        victimName: victimPlayer.displayName,
        sectorId: secId,
        sectorName: secName,
        day,
        clockText: turnClock,
        turnNumber,
      });
    }
    if (output.nextDay > day) {
      const editions = this.loadPublishedNewspapers();
      const activityHotspots = buildMorningActivityHotspots(
        cityMapForTurn,
        recentSectorVisitCounts,
      );
      editions.push({
        editionDay: output.nextDay,
        publishedTurn: output.nextTurnNumber,
        entries: [...pendingObituaries],
        ...(activityHotspots.length > 0 ? { activityHotspots } : {}),
      });
      this.savePublishedNewspapers(editions);
      this.savePendingObituaries([]);
      const summaryNewsMsg = `Fuyuki Morning Chronicle (Day ${output.nextDay}) published at all 8 Newspaper Stands (${pendingObituaries.length} obituary entry/entries).`;
      output.log.phases[1].details.push(summaryNewsMsg);
      for (const p of output.players) {
        if (p.eliminated || p.isDummy) continue;
        output.personalAlerts.push({
          id: `alert_${turnNumber}_${p.playerId}_newspaper_${output.nextDay}`,
          recipientPlayerId: p.playerId,
          kind: "NEWSPAPER_PUBLISHED",
          message: summaryNewsMsg,
          turnNumber,
        });
      }
    } else {
      this.savePendingObituaries(pendingObituaries);
    }

    const prevCombatById = new Map(
      rows.map((r) => [
        r.player_id,
        parseCombatBlob(r.combat_state, r.master_id, r.servant_id),
      ]),
    );
    const occupiedKeys = new Set<string>();
    for (const p of output.players) {
      occupiedKeys.add(tileKey(p.pos.x, p.pos.y, p.pos.z));
      if (p.servantMaterialized) {
        occupiedKeys.add(tileKey(p.servantPos.x, p.servantPos.y, p.servantPos.z));
      }
      const prevCombat = prevCombatById.get(p.playerId);

      const nextCombatBlob: StoredCombatBlob = {
        hp: p.hp,
        hpMax: p.hpMax,
        mana: p.mana,
        manaMax: p.manaMax,
        shield: p.shield,
        masterBarrierShield: p.masterBarrierShield ?? 0,
        volumenCooldownTurns: p.volumenCooldownTurns ?? 0,
        servantHp: p.servantHp,
        servantHpMax: p.servantHpMax,
        servantMana: p.servantMana,
        servantManaMax: p.servantManaMax,
        servantShield: p.servantShield,
        servantBarrierShield: p.servantBarrierShield ?? 0,
        invisibleAirActive: p.invisibleAirActive,
        masterCooldowns: p.masterCooldowns,
        servantCooldowns: p.servantCooldowns,
        masterStatuses: p.masterStatuses,
        servantStatuses: p.servantStatuses,
        ammo: p.ammo,
        inventory: p.inventory ?? createEmptyInventory(),
        boutiqueDisguiseUsed: Boolean(prevCombat?.boutiqueDisguiseUsed),
        boundedFieldKits: p.boundedFieldKits ?? { lv2: 0, lv3: 0, lv4: 0 },
        boundedRebuildCooldownTurns: p.boundedRebuildCooldownTurns ?? 0,
        commandSeals: p.commandSeals ?? STARTING_COMMAND_SEALS,
        deathstruckTokens: p.deathstruckTokens ?? STARTING_DEATHSTRUCK_TOKENS,
        deathstruckUsedDay: p.deathstruckUsedDay ?? null,
        isSleeping: Boolean(p.isSleeping),
        sleepHealServant: Boolean(p.sleepHealServant),
        campingTurns: p.campingTurns ?? 0,
        wokenByAlarm: Boolean(p.wokenByAlarm),
        combatCooldownTurns: p.combatCooldownTurns,
        eliminated: p.eliminated,
        pendingServantMovePath: [],
        pendingServantStairTarget: null,
        investigationStreak: p.investigationStreak ?? 0,
        turnsSinceInvestigation: p.turnsSinceInvestigation ?? 0,
        investigateLifeFailedDayByEntity: p.investigateLifeFailedDayByEntity ?? {},
        footprintsRevealedUntilTurn: p.footprintsRevealedUntilTurn ?? 0,
        markedDossierEntityIds: [...(p.markedDossierEntityIds ?? [])].slice(
          0,
          MAX_MARKED_DOSSIERS,
        ),
        senseMagicCooldownTurns: Math.max(0, p.senseMagicCooldownTurns ?? 0),
        usedInstantStairThisTurn: false,
        masterZocAttempts: p.masterZocAttempts ?? 0,
        servantZocAttempts: p.servantZocAttempts ?? 0,
        yen: p.yen ?? 300,
        daytimeOffenses: p.daytimeOffenses ?? 0,
        pendingMasterAction: null,
        pendingServantAction: null,
        pendingTransit: null,
        identifyAttemptedDays:
          output.nextDay > day ? {} : prevCombat?.identifyAttemptedDays ?? {},
        tetherOutTurns: p.tetherOutTurns ?? 0,
        tetherResummonCooldownTurns: p.tetherResummonCooldownTurns ?? 0,
        spiritFormCooldownTurns: p.spiritFormCooldownTurns ?? 0,
        ridingCarryActive: Boolean(p.ridingCarryActive),
        knightOfOwnerMode: p.knightOfOwnerMode ?? null,
        knightOfOwnerTurns: p.knightOfOwnerTurns ?? 0,
        presenceConcealed:
          p.presenceConcealed ?? (p.servantId === "hassan" && !p.eliminated),
        civilianProfile: p.civilianProfile ?? prevCombat?.civilianProfile,
      };

      this.ctx.storage.sql.exec(
        `UPDATE players
         SET pos_x = ?, pos_y = ?, pos_z = ?,
             servant_materialized = ?, servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
             stamina = ?, movement_mode = ?, last_move_distance = ?, sprinted_last_turn = ?,
             ready = 0, pending_path = '[]', pending_sprint = 0, pending_stair = NULL,
             combat_state = ?
         WHERE player_id = ?`,
        p.pos.x,
        p.pos.y,
        p.pos.z,
        p.servantMaterialized ? 1 : 0,
        p.servantPos.x,
        p.servantPos.y,
        p.servantPos.z,
        p.stamina,
        p.movementMode,
        p.lastMoveDistance,
        p.sprintedLastTurn ? 1 : 0,
        JSON.stringify(nextCombatBlob),
        p.playerId,
      );
    }

    if (output.inspectedDossiers && output.inspectedDossiers.length > 0) {
      const dossiersByPlayer = this.loadInspectedDossiersByPlayer();
      for (const { viewerPlayerId, dossier } of output.inspectedDossiers) {
        const existing = dossiersByPlayer[viewerPlayerId] ?? [];
        const idx = existing.findIndex((d) => d.publicEntityId === dossier.publicEntityId);
        if (idx >= 0) {
          if (dossier.inspectedAtTurn >= existing[idx].inspectedAtTurn) {
            existing[idx] = dossier;
          }
        } else {
          existing.push(dossier);
        }
        dossiersByPlayer[viewerPlayerId] = existing;
      }
      this.saveInspectedDossiersByPlayer(dossiersByPlayer);
    }

    const meritRewardsByViewer = new Map<string, string[]>();
    for (const delta of output.notebookDeltas) {
      const res = this.applyNotebookDelta(
        delta.viewerPlayerId,
        delta.targetPlayerId,
        delta.masterDelta,
        delta.servantDelta,
        delta.baseDelta ?? 0,
      );
      if (res.masterJustCompleted || res.servantJustCompleted) {
        const list = meritRewardsByViewer.get(delta.viewerPlayerId) ?? [];
        if (res.masterJustCompleted) list.push("100% Master Notebook");
        if (res.servantJustCompleted) list.push("Servant True Name");
        meritRewardsByViewer.set(delta.viewerPlayerId, list);
      }
    }

    for (const [viewerId, reasons] of meritRewardsByViewer.entries()) {
      const vRow = this.ctx.storage.sql
        .exec<PlayerRow>(
          `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
          viewerId,
        )
        .toArray()[0];
      if (!vRow) continue;
      const vCombat = parseCombatBlob(vRow.combat_state, vRow.master_id, vRow.servant_id);
      const totalBonus = reasons.length * MERIT_BONUS_YEN;
      vCombat.yen = (vCombat.yen ?? 0) + totalBonus;
      this.ctx.storage.sql.exec(
        "UPDATE players SET combat_state = ? WHERE player_id = ?",
        JSON.stringify(vCombat),
        viewerId,
      );
      output.personalAlerts.push({
        id: `alert_${turnNumber}_${viewerId}_merit_${Date.now()}`,
        recipientPlayerId: viewerId,
        kind: "MERIT_BONUS",
        message: `Intel Merit Bonus: +¥${totalBonus} (${reasons.join(" & ")})!`,
        turnNumber,
      });
    }

    const sectorVisits = this.loadSectorVisits().filter(
      (v) => v.turnNumber >= turnNumber - INFORMANT_RUMOR_WINDOW_TURNS,
    );
    for (const p of output.players) {
      if (p.eliminated || p.isDummy) continue;
      const sec = getSectorAt(cityMapForTurn, p.pos.x, p.pos.y);
      if (sec) {
        sectorVisits.push({
          sectorId: sec.id,
          visitorPlayerId: p.playerId,
          turnNumber,
        });
      }
    }
    this.saveSectorVisits(sectorVisits);

    for (const s of output.summons ?? []) {
      if (s.hp > 0 && s.turnsRemaining > 0) {
        occupiedKeys.add(tileKey(s.pos.x, s.pos.y, s.pos.z));
      }
    }

    this.saveTraps(output.traps);
    this.saveSmokeClouds(output.smokeClouds);
    this.saveScorchedZones(output.scorchedZones);
    this.saveMercurySensors(output.mercurySensors);
    this.saveMercurySensorDetections(output.mercurySensorDetections);
    this.saveSpySwarms(output.spySwarms);
    this.saveInsectPlagueZones(output.insectPlagueZones);
    this.saveTrailOfTerrorZones(output.trailOfTerrorZones);
    this.saveGroundDrops(output.groundDrops);
    this.saveFootprints(output.footprints);
    this.saveBoundedFields(output.boundedFields);
    this.saveChurchContracts(output.churchContracts);
    this.saveSummons(output.summons ?? []);
    this.saveIonioiArenas(output.ionioiArenas ?? []);
    this.saveProfaneRitualZones(output.profaneRitualZones ?? []);
    this.saveBugTraps(output.bugTraps ?? []);
    this.saveShopPurchasesThisTurn([]);
    this.emitEndgameEscalationAlerts({
      targetDay: output.nextDay,
      targetPhase: output.nextTimeInfo.phase,
      turnNumber: output.nextTurnNumber,
      grailSectorId,
      players: output.players,
      alerts: output.personalAlerts,
    });
    this.savePersonalAlerts(output.personalAlerts);
    this.saveReactionResolutions(output.reactionResolutions);
    this.saveCommandSealActivations(output.commandSealActivations);
    this.saveSenseMagicPulses(output.senseMagicPulses ?? []);

    const cityMapForDoors = this.getCityMap();
    const nextOpenDoors: Record<string, number> = {};
    for (const [k, ttl] of Object.entries(this.loadOpenDoors())) {
      if (ttl > 1) nextOpenDoors[k] = ttl - 1;
    }
    for (const row of rows) {
      for (const step of parsePendingPath(row.pending_path)) {
        this.recordOpenDoor(nextOpenDoors, cityMapForDoors, step);
      }
      const prevCombat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
      for (const step of prevCombat.pendingServantMovePath) {
        this.recordOpenDoor(nextOpenDoors, cityMapForDoors, step);
      }
    }
    for (const p of output.players) {
      this.recordOpenDoor(nextOpenDoors, cityMapForDoors, p.pos);
      if (p.servantMaterialized) {
        this.recordOpenDoor(nextOpenDoors, cityMapForDoors, p.servantPos);
      }
    }

    const currentNpcs = output.npcs;
    let npcPathsByEntityId: Record<string, GridCoord[]> = {};
    if (currentNpcs.length > 0) {
      const npcBlockedDoors = getAllActiveBoundedDoorKeys(cityMapForDoors, output.boundedFields);
      const npcStepResult = advanceNpcsOneTurn(
        cityMapForDoors,
        currentNpcs,
        occupiedKeys,
        Math.random,
        npcBlockedDoors,
        output.nextTimeInfo.phase,
        turnNumber,
        output.nextTurnInDay,
      );
      const { npcs: nextNpcs, movedCount, visitedDoorCoords } = npcStepResult;
      npcPathsByEntityId = npcStepResult.npcPathsByEntityId;
      for (const dPos of visitedDoorCoords) {
        this.recordOpenDoor(nextOpenDoors, cityMapForDoors, dPos);
      }
      const markedEntityIds = new Set<string>();
      for (const p of output.players) {
        for (const entityId of p.markedDossierEntityIds ?? []) {
          markedEntityIds.add(entityId);
        }
      }
      if (markedEntityIds.size > 0) {
        const prevNpcPosById = new Map<string, GridCoord>(
          currentNpcs.map((n) => [n.publicEntityId, n.pos]),
        );
        const updatedFootprints = [...output.footprints];
        for (const npc of nextNpcs) {
          const prevPos = prevNpcPosById.get(npc.publicEntityId);
          if (!prevPos) continue;
          recordMarkedNpcFootprint({
            footprints: updatedFootprints,
            npcPublicEntityId: npc.publicEntityId,
            prevPos,
            newPos: npc.pos,
            turnNumber,
            markedEntityIds,
          });
        }
        this.saveFootprints(updatedFootprints);
      }
      this.saveNpcs(nextNpcs);
      const activeTotal = nextNpcs.filter((n) =>
        isNpcActiveInPhase(n, output.nextTimeInfo.phase),
      ).length;
      const npcSummary = `Moved ${movedCount}/${activeTotal} ${output.nextTimeInfo.phase === "NIGHT" ? "Night-shift " : ""}civilian NPCs (9–11t along city routes).`;
      output.log.phases[2].details.push(npcSummary);
      output.events.push({
        phase: 3,
        visibility: "PUBLIC",
        kind: "RAW_PUBLIC",
        detailText: npcSummary,
      });
    }
    this.saveOpenDoors(nextOpenDoors);

    const mappedAlerts: DaytimeAlertMarker[] = output.daytimeAlerts.map((a) => {
      if (a.offenderSlotIndex > 0) return a;
      const pid = a.id.replace(/^day_alert_/, "");
      return { ...a, offenderSlotIndex: slotByPlayerId.get(pid) ?? 0 };
    });
    this.saveDaytimeAlerts(mappedAlerts);

    const alivePlayers = output.players.filter((p) => !p.eliminated);
    let matchFinished = false;
    if (output.players.length >= 2 && alivePlayers.length <= 1) {
      const winner = alivePlayers[0] ?? null;
      const summary: MatchVictorySummary = winner
        ? {
            winnerPlayerId: winner.playerId,
            winnerSlotIndex: slotByPlayerId.get(winner.playerId) ?? null,
            winnerDisplayName: winner.displayName,
            winnerMasterTitle: getMasterDef(winner.masterId).title,
            winnerServantName: getServantDef(winner.servantId).trueName,
            reason: "LAST_SURVIVOR",
            turnNumber,
            day,
            clockText: getTurnTimeInfo(turnInDay).clockText,
          }
        : {
            winnerPlayerId: null,
            winnerSlotIndex: null,
            winnerDisplayName: "Mutual Elimination",
            winnerMasterTitle: "None",
            winnerServantName: "None",
            reason: "LAST_SURVIVOR",
            turnNumber,
            day,
            clockText: getTurnTimeInfo(turnInDay).clockText,
          };
      this.setMeta("status", "FINISHED");
      this.setMeta("victorySummary", JSON.stringify(summary));
      this.setMeta("turnEndsAt", "");
      matchFinished = true;
    } else if (output.nextDay > MAX_WAR_DAYS) {
      const summary: MatchVictorySummary = {
        winnerPlayerId: null,
        winnerSlotIndex: null,
        winnerDisplayName: "No Winner — Grail Ritual Collapsed",
        winnerMasterTitle: "Draw",
        winnerServantName: "Draw",
        reason: "DAY_14_COLLAPSE",
        turnNumber,
        day,
        clockText: getTurnTimeInfo(turnInDay).clockText,
      };
      this.setMeta("status", "FINISHED");
      this.setMeta("victorySummary", JSON.stringify(summary));
      this.setMeta("turnEndsAt", "");
      matchFinished = true;
    }

    this.setMeta("turnNumber", String(output.nextTurnNumber));
    this.setMeta("day", String(output.nextDay));
    this.setMeta("turnInDay", String(output.nextTurnInDay));
    this.setMeta("lastTurnLog", JSON.stringify(output.log));
    this.setMeta("lastTurnEvents", JSON.stringify(output.events));

    if (matchFinished) {
      await this.ctx.storage.deleteAlarm();
      await this.unregisterFromDirectory(roomCode);
    } else if (this.getMeta("timerPaused") === "1") {
      this.setMeta("turnEndsAt", "");
      this.setMeta("remainingMsWhenPaused", String(this.getTurnDurationMs()));
    } else {
      await this.scheduleTurnAlarm(this.getTurnDurationMs());
    }

    // Store strictly in volatile DO memory (zero SQLite rows written)
    this.lastTurnReplayData = {
      turnNumber,
      playerMasterPaths: output.executedMasterPaths ?? {},
      playerMasterSprinted: Object.fromEntries(
        output.players.map((p) => [p.playerId, Boolean(p.sprintedLastTurn)]),
      ),
      playerServantPaths: output.executedServantPaths ?? {},
      playerServantMaterialized: Object.fromEntries(
        output.players.map((p) => [p.playerId, Boolean(p.servantMaterialized)]),
      ),
      playerServantPresenceConcealed: Object.fromEntries(
        output.players.map((p) => [p.playerId, Boolean(p.presenceConcealed)]),
      ),
      playerServantRevealed: Object.fromEntries(
        output.players.map((p) => [
          p.playerId,
          p.servantStatuses.some((s) => s.kind === "REVEALED" && s.turnsRemaining > 0),
        ]),
      ),
      playerPublicEntityIds: Object.fromEntries(
        output.players.map((p) => [p.playerId, p.publicEntityId]),
      ),
      playerPublicServantIds: Object.fromEntries(
        output.players.map((p) => [p.playerId, p.publicServantId]),
      ),
      playerEndPos: Object.fromEntries(
        output.players.map((p) => [p.playerId, { x: p.pos.x, y: p.pos.y, z: p.pos.z }]),
      ),
      playerEndServantPos: Object.fromEntries(
        output.players.map((p) => [
          p.playerId,
          { x: p.servantPos.x, y: p.servantPos.y, z: p.servantPos.z },
        ]),
      ),
      npcPathsByEntityId,
      events: output.events,
      queuedActionCues: output.queuedReplayCues ?? [],
    };

    this.flushMetaBundle();
    this.broadcastPersonalizedSnapshots(roomCode);
  }

  private async advanceIntroPhase(roomCode: string): Promise<void> {
    this.beginMetaBatch();
    try {
      const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
      if (status === "LOADING") {
        const endsAt = Date.now() + INTRO_APPEARANCE_REVEAL_MS;
        this.setMeta("status", "APPEARANCE_REVEAL");
        this.saveIntroAcks([]);
        this.setStartPhaseEndsAt(endsAt);
        await this.ctx.storage.setAlarm(endsAt);
        this.flushMetaBundle();
        this.broadcastPersonalizedSnapshots(roomCode);
        return;
      }
      if (status === "APPEARANCE_REVEAL") {
        const endsAt = Date.now() + INTRO_SUMMONING_MS;
        this.setMeta("status", "SUMMONING");
        this.saveIntroAcks([]);
        this.setStartPhaseEndsAt(endsAt);
        await this.ctx.storage.setAlarm(endsAt);
        this.flushMetaBundle();
        this.broadcastPersonalizedSnapshots(roomCode);
        return;
      }
      if (status === "SUMMONING") {
        this.setMeta("status", "ACTIVE");
        this.saveIntroAcks([]);
        this.setStartPhaseEndsAt(null);
        await this.scheduleTurnAlarm(this.getTurnDurationMs());
        this.flushMetaBundle();
        this.broadcastPersonalizedSnapshots(roomCode);
      }
    } finally {
      this.endMetaBatch();
    }
  }

  private async launchMatchIntoLoading(roomCode: string): Promise<void> {
    this.beginMetaBatch();
    try {
      await this.launchMatchIntoLoadingBatched(roomCode);
    } finally {
      this.endMetaBatch();
    }
  }

  private async launchMatchIntoLoadingBatched(roomCode: string): Promise<void> {
    this.setMatchStarted(true);
    await this.unregisterFromDirectory(roomCode);

    this.setMeta("turnNumber", "1");
    this.setMeta("day", "1");
    this.setMeta("turnInDay", "1");
    this.setMeta("lastTurnLog", "");
    this.setMeta("lastTurnEvents", "");
    this.setMeta("lastReactionResolutions", "[]");
    this.setMeta("lastCommandSealActivations", "[]");
    this.setMeta("daytimeAlerts", "[]");
    this.setMeta("victorySummary", "");
    this.setMeta("traps", "[]");
    this.setMeta("smokeClouds", "[]");
    this.setMeta("scorchedZones", "[]");
    this.setMeta("mercurySensors", "[]");
    this.setMeta("mercurySensorDetections", "[]");
    this.setMeta("spySwarms", "[]");
    this.setMeta("insectPlagueZones", "[]");
    this.setMeta("trailOfTerrorZones", "[]");
    this.setMeta("groundDrops", "[]");
    this.setMeta("boutiqueDisguiseCount", "0");
    this.saveBlackMarketStock(selectBlackMarketMatchStock());
    this.setMeta("footprints", "[]");
    this.setMeta("sectorVisits", "[]");
    this.setMeta("boundedFields", "[]");
    this.setMeta("churchContracts", "[]");
    this.setMeta("pendingObituaries", "[]");
    this.setMeta("publishedNewspapers", "[]");
    this.setMeta("open_doors", "{}");
    this.saveSummons([]);
    this.saveIonioiArenas([]);
    this.saveProfaneRitualZones([]);
    this.saveBugTraps([]);
    this.saveShopPurchasesThisTurn([]);
    this.saveInspectedDossiersByPlayer({});
    this.setMeta("debugInspectedNpcId", "");
    this.setMeta("deterministicRng", "NORMAL");
    this.setMeta("deterministicReactionCheck", "NORMAL");
    this.ctx.storage.sql.exec("DELETE FROM notebook_entries");
    this.ctx.storage.sql.exec("DELETE FROM players WHERE player_id LIKE 'dummy_%'");

    const freshPresetSeed = generateRandomCityPresetSeed(cryptoRandomFloat);
    this.setMeta("map_preset_seed", freshPresetSeed);
    this.cachedMap = null;
    const startCityMap = this.getCityMap();
    const allRows = this.ctx.storage.sql
      .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
      .toArray();
    const rolledServants = rollUniqueRandomServants(allRows.length);
    const rolledAppearances = pickUniqueCivilianAppearances(allRows.length);
    const distinctSpawns = pickDistinctSectorSpawns(
      startCityMap,
      allRows.length,
      cryptoRandomFloat,
    );
    const usedCoverNames = new Set<string>(ALL_HANDCRAFTED_CITIZENS.map((c) => c.name));

    allRows.forEach((r, idx) => {
      const assignedServant = rolledServants[idx] ?? FATE_ZERO_SERVANTS[idx % FATE_ZERO_SERVANTS.length];
      const assignedAppearance = rolledAppearances[idx] ?? pickRandomCivilianAppearanceId(idx);
      const spawn = distinctSpawns[idx] ?? STREET_SPAWN_OFFSETS[idx % STREET_SPAWN_OFFSETS.length];
      const sMax = getMasterStaminaMax(r.master_id);
      const combat = createInitialCombatBlob(r.master_id, assignedServant.id);
      const coverProfile = generatePlayerCoverProfile({
        usedNames: usedCoverNames,
        appearanceId: assignedAppearance,
      });
      usedCoverNames.add(coverProfile.fullName);
      combat.civilianProfile = coverProfile;
      this.ctx.storage.sql.exec(
        `UPDATE players
         SET servant_id = ?, appearance_id = ?,
             pos_x = ?, pos_y = ?, pos_z = ?,
             ready = 0, pending_path = '[]', pending_sprint = 0, pending_stair = NULL,
             stamina = ?, stamina_max = ?, movement_mode = 'EXPLORATION',
             last_move_distance = 0, sprinted_last_turn = 0,
             servant_materialized = 0,
             servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
             combat_state = ?
         WHERE player_id = ?`,
        assignedServant.id,
        assignedAppearance,
        spawn.x,
        spawn.y,
        spawn.z,
        sMax,
        sMax,
        spawn.x,
        spawn.y,
        spawn.z,
        JSON.stringify(combat),
        r.player_id,
      );
    });

    const npcCount =
      startCityMap.sectors && startCityMap.sectors.length > 0
        ? ALL_HANDCRAFTED_CITIZENS.length
        : 20;
    const initialNpcs = spawnInitialNpcs(
      startCityMap,
      npcCount,
      () => `civ_${crypto.randomUUID().slice(0, 8)}`,
    );
    this.saveNpcs(initialNpcs);

    const loadingEndsAt = Date.now() + INTRO_LOADING_MS;
    this.setMeta("status", "LOADING");
    this.saveIntroAcks([]);
    this.setStartPhaseEndsAt(loadingEndsAt);
    this.setMeta("timerPaused", "0");
    this.setMeta("remainingMsWhenPaused", "");
    this.setMeta("turnEndsAt", "");
    await this.ctx.storage.setAlarm(loadingEndsAt);
    this.lastTurnReplayData = null;

    this.flushMetaBundle();
    this.broadcastPersonalizedSnapshots(roomCode);
  }

  async alarm(): Promise<void> {
    const status = this.getMeta("status");
    const roomCode = this.getMeta("roomCode") ?? "ROOM";
    if (status === "COUNTDOWN") {
      if (this.getMeta("introReplayOnly") === "1") {
        this.setMeta("introReplayOnly", "0");
        const loadingEndsAt = Date.now() + INTRO_LOADING_MS;
        this.setMeta("status", "LOADING");
        this.saveIntroAcks([]);
        this.setStartPhaseEndsAt(loadingEndsAt);
        await this.ctx.storage.setAlarm(loadingEndsAt);
        this.broadcastPersonalizedSnapshots(roomCode);
      } else {
        await this.launchMatchIntoLoading(roomCode);
      }
      return;
    }
    if (
      status === "LOADING" ||
      status === "APPEARANCE_REVEAL" ||
      status === "SUMMONING"
    ) {
      await this.advanceIntroPhase(roomCode);
      return;
    }
    if (status !== "ACTIVE") return;
    if (this.getMeta("timerPaused") === "1") return;
    await this.resolveCurrentTurn(roomCode, "TIMER_EXPIRED");
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.endsWith("/status")) {
      const codeParam = url.searchParams.get("roomCode") ?? "ROOM";
      return Response.json(this.buildSnapshot(codeParam));
    }

    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const roomCode = (url.searchParams.get("roomCode") ?? "HGW-ROOM").toUpperCase();
    const rawName = (url.searchParams.get("name") ?? "").trim().slice(0, 24);
    const displayName = rawName;
    const providedToken = (url.searchParams.get("token") ?? "").trim();
    const clientInstanceId = (url.searchParams.get("clientInstanceId") ?? "").trim();
    const requestedLoadout = this.sanitizeLoadout(
      url.searchParams.get("masterId"),
      url.searchParams.get("servantId"),
    );

    if (!this.getMeta("roomCode")) {
      this.setMeta("roomCode", roomCode);
    }
    if (!this.getMeta("status")) {
      this.setMeta("status", "LOBBY");
    }
    if (this.getMeta("roomName") === null) {
      const reqRoomName = (url.searchParams.get("roomName") ?? "").trim().slice(0, 40);
      this.setRoomName(reqRoomName || `Room ${roomCode}`);
    }
    if (this.getMeta("isPublic") === null) {
      this.setRoomPublic(url.searchParams.get("isPublic") === "true");
    }

    let playerRow: PlayerRow | undefined;

    if (providedToken) {
      const existing = this.ctx.storage.sql
        .exec<PlayerRow>(
          `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE reconnect_token = ?`,
          providedToken,
        )
        .toArray();

      if (existing.length === 0) {
        return this.rejectUpgradeWithError(
          4004,
          "Invalid or unknown reconnect token for this room.",
        );
      }

      playerRow = existing[0];
      this.ctx.storage.sql.exec(
        "UPDATE players SET connected = 1 WHERE player_id = ?",
        playerRow.player_id,
      );
    }

    if (!playerRow) {
      const currentStatus = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
      if (this.isMatchStarted() || currentStatus !== "LOBBY") {
        return this.rejectUpgradeWithError(
          4003,
          "Match has already started — reconnect with your session token from the Main Menu.",
        );
      }

      const currentPlayers = this.ctx.storage.sql
        .exec<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM players")
        .one();

      if (currentPlayers.cnt >= MAX_PLAYERS_PER_ROOM) {
        return this.rejectUpgradeWithError(4003, "Room is full (max 7 Masters).");
      }

      if (clientInstanceId) {
        const duplicateRows = this.ctx.storage.sql
          .exec<{ cnt: number }>(
            "SELECT COUNT(*) AS cnt FROM players WHERE is_bot = 0 AND client_instance_id = ?",
            clientInstanceId,
          )
          .one();
        if (duplicateRows.cnt > 0 && !this.isDebugMultiTabBypassEnabled()) {
          return this.rejectUpgradeWithError(
            4003,
            "Multi-boxing blocked: this browser already controls a Master in this room. Use your Reconnect Token to resume.",
          );
        }
      }

      const { takenMasters } = this.findTakenLoadout();
      const chosenMasterId = !takenMasters.has(requestedLoadout.masterId)
        ? requestedLoadout.masterId
        : (FATE_ZERO_MASTERS.find((m) => !takenMasters.has(m.id))?.id ??
          requestedLoadout.masterId);
      const placeholderServantId = FATE_ZERO_SERVANTS[0].id;

      const playerId = `p_${crypto.randomUUID().slice(0, 8)}`;
      const reconnectToken = crypto.randomUUID();
      const publicEntityId = `civ_${crypto.randomUUID().slice(0, 8)}`;
      const publicServantId = `srv_${crypto.randomUUID().slice(0, 8)}`;
      const appearanceId = pickRandomCivilianAppearanceId();
      const spawn =
        STREET_SPAWN_OFFSETS[currentPlayers.cnt % STREET_SPAWN_OFFSETS.length];
      const staminaMax = getMasterStaminaMax(chosenMasterId);
      const initialCombat = createInitialCombatBlob(
        chosenMasterId,
        placeholderServantId,
      );
      const now = Date.now();

      this.ctx.storage.sql.exec(
        `INSERT INTO players (
          player_id, reconnect_token, display_name, master_id, servant_id,
          pos_x, pos_y, pos_z, connected, joined_at,
          stamina, stamina_max, movement_mode, ready, lobby_ready, is_bot,
          pending_path, pending_sprint, pending_stair,
          public_entity_id, appearance_id, last_move_distance, sprinted_last_turn,
          public_servant_id, servant_materialized, servant_pos_x, servant_pos_y, servant_pos_z,
          combat_state, client_instance_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'EXPLORATION', 0, 0, 0, '[]', 0, NULL, ?, ?, 0, 0, ?, 0, ?, ?, ?, ?, ?)`,
        playerId,
        reconnectToken,
        displayName,
        chosenMasterId,
        placeholderServantId,
        spawn.x,
        spawn.y,
        spawn.z,
        now,
        staminaMax,
        staminaMax,
        publicEntityId,
        appearanceId,
        publicServantId,
        spawn.x,
        spawn.y,
        spawn.z,
        JSON.stringify(initialCombat),
        clientInstanceId,
      );

      if (!this.getMeta("hostPlayerId")) {
        this.setMeta("hostPlayerId", playerId);
      }

      playerRow = this.ctx.storage.sql
        .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`, playerId)
        .one();
    }

    for (const staleWs of this.ctx.getWebSockets(playerRow.player_id)) {
      try {
        staleWs.close(4001, "Replaced by reconnected session");
      } catch {
        // Ignore already closing socket
      }
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const attachment: SocketAttachment = {
      playerId: playerRow.player_id,
      roomCode,
      gmHighlight: false,
    };
    server.serializeAttachment(attachment);
    this.ctx.acceptWebSocket(server, [playerRow.player_id]);

    const snapshot = this.buildSnapshot(roomCode, playerRow.player_id, false);
    this.sendToSocket(server, {
      type: "WELCOME",
      roomCode: snapshot.roomCode,
      playerId: playerRow.player_id,
      reconnectToken: playerRow.reconnect_token,
      snapshot,
    });

    await this.syncRoomDirectory(roomCode);
    this.broadcastPersonalizedSnapshots(roomCode);

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  async webSocketMessage(
    ws: WebSocket,
    rawMessage: string | ArrayBuffer,
  ): Promise<void> {
    if (typeof rawMessage !== "string") return;

    const attachment = ws.deserializeAttachment() as SocketAttachment | null;
    if (!attachment?.playerId) return;

    let msg: ClientMessage;
    try {
      msg = JSON.parse(rawMessage) as ClientMessage;
    } catch {
      this.sendToSocket(ws, { type: "ERROR", message: "Invalid JSON payload" });
      return;
    }

    const debugEnabled = this.env.ENABLE_DEBUG_TOOLS === "true";

    switch (msg.type) {
      case "PING": {
        this.sendToSocket(ws, {
          type: "PONG",
          sentAt: msg.sentAt,
          serverTime: Date.now(),
        });
        return;
      }

      case "MOVE_UNIT": {
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (status === "ACTIVE" && !debugEnabled) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Direct movement is disabled during an active WEGO turn.",
          });
          return;
        }

        const { x, y, z } = msg.pos;
        const cityMap = this.getCityMap();
        if (
          !Number.isInteger(x) ||
          !Number.isInteger(y) ||
          (z !== 0 && z !== 1 && z !== 2) ||
          !isTileWalkable(cityMap, x, y, z)
        ) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Invalid or blocked move target (${x}, ${y}, z=${z})`,
          });
          return;
        }
        const openDoors = this.loadOpenDoors();
        this.recordOpenDoor(openDoors, cityMap, { x, y, z });
        this.saveOpenDoors(openDoors);

        this.ctx.storage.sql.exec(
          `UPDATE players
           SET pos_x = ?, pos_y = ?, pos_z = ?,
               servant_pos_x = CASE WHEN servant_materialized = 0 THEN ? ELSE servant_pos_x END,
               servant_pos_y = CASE WHEN servant_materialized = 0 THEN ? ELSE servant_pos_y END,
               servant_pos_z = CASE WHEN servant_materialized = 0 THEN ? ELSE servant_pos_z END,
               pending_path = '[]', pending_stair = NULL, last_move_distance = 0, sprinted_last_turn = 0
           WHERE player_id = ?`,
          x,
          y,
          z,
          x,
          y,
          z,
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SELECT_LOADOUT": {
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (this.isMatchStarted() || status !== "LOBBY") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Loadout selection is locked after the match has started.",
          });
          return;
        }
        const curRow = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        if (curRow.lobby_ready === 1) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Unready first before changing your Master archetype.",
          });
          return;
        }
        const clean = this.sanitizeLoadout(msg.masterId, curRow.servant_id);
        const { takenMasters } = this.findTakenLoadout(attachment.playerId);

        if (takenMasters.has(clean.masterId)) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Master "${getMasterDef(clean.masterId).title}" is already taken by another player.`,
          });
          return;
        }

        const staminaMax = getMasterStaminaMax(clean.masterId);
        const initialCombat = createInitialCombatBlob(clean.masterId, curRow.servant_id);
        this.ctx.storage.sql.exec(
          "UPDATE players SET master_id = ?, stamina = ?, stamina_max = ?, combat_state = ? WHERE player_id = ?",
          clean.masterId,
          staminaMax,
          staminaMax,
          JSON.stringify(initialCombat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "UPDATE_LOBBY_PROFILE": {
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (this.isMatchStarted() || status !== "LOBBY") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Cannot edit lobby profile after the match has started.",
          });
          return;
        }
        const curRow = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        if (curRow.lobby_ready === 1) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Unready first before editing your Display Name or Master archetype.",
          });
          return;
        }

        let nextName = curRow.display_name;
        if (msg.displayName !== undefined) {
          const trimmed = msg.displayName.trim().slice(0, 24);
          if (trimmed.length > 0 && this.isDisplayNameTaken(trimmed, attachment.playerId)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "That True Name is already taken in this room. Choose a unique name.",
            });
            return;
          }
          nextName = trimmed;
        }

        let nextMasterId = curRow.master_id;
        if (msg.masterId !== undefined) {
          if (!FATE_ZERO_MASTERS.some((m) => m.id === msg.masterId)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Unknown Master archetype "${msg.masterId}".`,
            });
            return;
          }
          const { takenMasters } = this.findTakenLoadout(attachment.playerId);
          if (takenMasters.has(msg.masterId)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Master "${getMasterDef(msg.masterId).title}" is already taken by another player.`,
            });
            return;
          }
          nextMasterId = msg.masterId;
        }

        const hostPlayerId = this.getMeta("hostPlayerId");
        if (msg.roomName !== undefined && (!hostPlayerId || hostPlayerId === attachment.playerId)) {
          this.setRoomName(msg.roomName);
        }

        const staminaMax = getMasterStaminaMax(nextMasterId);
        const initialCombat = createInitialCombatBlob(nextMasterId, curRow.servant_id);
        this.ctx.storage.sql.exec(
          "UPDATE players SET display_name = ?, master_id = ?, stamina = ?, stamina_max = ?, combat_state = ? WHERE player_id = ?",
          nextName,
          nextMasterId,
          staminaMax,
          staminaMax,
          JSON.stringify(initialCombat),
          attachment.playerId,
        );
        await this.syncRoomDirectory(attachment.roomCode);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SET_LOBBY_READY": {
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (this.isMatchStarted() || status !== "LOBBY") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Lobby Ready is locked once the match has started.",
          });
          return;
        }
        if (msg.ready) {
          const curRows = this.ctx.storage.sql
            .exec<PlayerRow>(
              `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
              attachment.playerId,
            )
            .toArray();
          const curName = (curRows[0]?.display_name ?? "").trim();
          if (curName.length === 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Enter your Master's True Name before marking Ready.",
            });
            return;
          }
          if (this.isDisplayNameTaken(curName, attachment.playerId)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Your Master's True Name must be unique in this room before marking Ready.",
            });
            return;
          }
        }
        this.ctx.storage.sql.exec(
          "UPDATE players SET lobby_ready = ? WHERE player_id = ?",
          msg.ready ? 1 : 0,
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SET_ROOM_VISIBILITY": {
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (this.isMatchStarted() || status !== "LOBBY") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Room visibility can only be changed while in the Waiting Room.",
          });
          return;
        }
        const hostPlayerId = this.getMeta("hostPlayerId");
        if (hostPlayerId && hostPlayerId !== attachment.playerId) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Only the room host can change room visibility.",
          });
          return;
        }
        this.setRoomPublic(Boolean(msg.isPublic));
        if (msg.roomName !== undefined) {
          this.setRoomName(msg.roomName);
        }
        if (msg.turnDurationMs !== undefined) {
          this.setTurnDurationMs(msg.turnDurationMs);
        }
        await this.syncRoomDirectory(attachment.roomCode);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "START_MATCH": {
        const hostPlayerId = this.getMeta("hostPlayerId");
        if (hostPlayerId && hostPlayerId !== attachment.playerId) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Only the room host can start the match.",
          });
          return;
        }
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (this.isMatchStarted() || status !== "LOBBY") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Match has already started.",
          });
          return;
        }

        const preStartRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const readyCheckRows = preStartRows.filter(
          (r) => !r.player_id.startsWith("dummy_") && (r.connected === 1 || r.is_bot === 1),
        );
        if (readyCheckRows.length === 0 || !readyCheckRows.every((r) => r.lobby_ready === 1)) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "All connected players and bots must be Ready before starting the match.",
          });
          return;
        }
        const seenTrueNames = new Set<string>();
        for (const r of readyCheckRows) {
          const trimmed = r.display_name.trim();
          if (!trimmed) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Every Master must have a True Name before the match can start.",
            });
            return;
          }
          const normalized = trimmed.toLowerCase();
          if (seenTrueNames.has(normalized)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Every Master must have a unique True Name before the match can start.",
            });
            return;
          }
          seenTrueNames.add(normalized);
        }

        const countdownEndsAt = Date.now() + INTRO_COUNTDOWN_MS;
        this.setMeta("introReplayOnly", "0");
        this.setMeta("status", "COUNTDOWN");
        this.setStartPhaseEndsAt(countdownEndsAt);
        await this.ctx.storage.setAlarm(countdownEndsAt);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "CANCEL_MATCH_COUNTDOWN": {
        const hostPlayerId = this.getMeta("hostPlayerId");
        if (hostPlayerId && hostPlayerId !== attachment.playerId) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Only the room host can cancel the match countdown.",
          });
          return;
        }
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (status !== "COUNTDOWN") return;

        this.setMeta("status", "LOBBY");
        this.setStartPhaseEndsAt(null);
        this.setMeta("introReplayOnly", "0");
        await this.ctx.storage.deleteAlarm();
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "CLIENT_INTRO_READY": {
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (
          status !== "LOADING" &&
          status !== "APPEARANCE_REVEAL" &&
          status !== "SUMMONING"
        ) {
          return;
        }
        if (msg.phase && msg.phase !== status) return;

        const acks = new Set(this.loadIntroAcks());
        acks.add(attachment.playerId);
        this.saveIntroAcks(Array.from(acks));

        // LOADING always runs its brief ~2.0s progress sequence; APPEARANCE_REVEAL and SUMMONING
        // fast-advance once all connected human players explicitly click Ready/Begin.
        if (status === "APPEARANCE_REVEAL" || status === "SUMMONING") {
          const humanConnected = this.ctx.storage.sql
            .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players WHERE connected = 1`)
            .toArray()
            .filter((r) => r.is_bot !== 1 && !r.player_id.startsWith("dummy_"));

          if (
            humanConnected.length > 0 &&
            humanConnected.every((r) => acks.has(r.player_id))
          ) {
            await this.ctx.storage.deleteAlarm();
            await this.advanceIntroPhase(attachment.roomCode);
          }
        }
        return;
      }

      case "TOGGLE_RIDING_CARRY": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) return;

        if (row.servant_id !== "iskandar" || row.servant_materialized !== 1) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Only a materialized Iskandar can carry his Master on Gordius Wheel.",
          });
          return;
        }

        const cityMap = this.getCityMap();
        const masterPos: GridCoord = {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        };
        const srvPos: GridCoord = {
          x: row.servant_pos_x,
          y: row.servant_pos_y,
          z: row.servant_pos_z as HeightLayer,
        };

        if (msg.active) {
          if (!isIskandarMounted(cityMap, srvPos)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Iskandar cannot carry his Master while dismounted inside a building.",
            });
            return;
          }
          const cheb = Math.max(
            Math.abs(masterPos.x - srvPos.x),
            Math.abs(masterPos.y - srvPos.y),
          );
          if (masterPos.z !== srvPos.z || cheb > 2) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Move your Master within Range 2 of Iskandar to ride Gordius Wheel together.",
            });
            return;
          }
          combat.ridingCarryActive = true;
          combat.pendingTransit = null;
          this.ctx.storage.sql.exec(
            "UPDATE players SET pos_x = ?, pos_y = ?, pos_z = ?, pending_path = '[]', pending_stair = NULL, combat_state = ?, ready = 0 WHERE player_id = ?",
            srvPos.x,
            srvPos.y,
            srvPos.z,
            JSON.stringify(combat),
            attachment.playerId,
          );
        } else {
          combat.ridingCarryActive = false;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ?, ready = 0 WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "INSTANT_SERVANT_SKILL": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;
        if (combat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Wake up before commanding your Servant.",
          });
          return;
        }
        if (row.servant_id === "artoria" && msg.slot === "SKILL_2") {
          if (row.servant_materialized !== 1) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Mana Burst requires a materialized Artoria.",
            });
            return;
          }
          if (
            combat.servantStatuses.some(
              (s) => (s.kind === "STUNNED" || s.kind === "SILENCED") && s.turnsRemaining > 0,
            )
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Artoria cannot cast Mana Burst while Stunned or Silenced.",
            });
            return;
          }
          if ((combat.servantCooldowns["SKILL_2"] ?? 0) > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Mana Burst is on cooldown (${combat.servantCooldowns["SKILL_2"]}t).`,
            });
            return;
          }
          if (combat.servantMana < 70) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough Servant Mana for Mana Burst (${combat.servantMana}/70).`,
            });
            return;
          }

          combat.servantMana = Math.max(0, combat.servantMana - 70);
          combat.servantCooldowns["SKILL_2"] = 3;
          const existingBurst = combat.servantStatuses.find((s) => s.kind === "MANA_BURST");
          if (existingBurst) {
            existingBurst.turnsRemaining = Math.max(existingBurst.turnsRemaining, 2);
          } else {
            combat.servantStatuses.push({ kind: "MANA_BURST", turnsRemaining: 2 });
          }
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        if (row.servant_id !== "bb" || msg.slot !== "SKILL_2" || row.servant_materialized !== 1) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Ten Crowns requires a materialized B.B.",
          });
          return;
        }
        if (
          combat.servantStatuses.some(
            (s) => (s.kind === "STUNNED" || s.kind === "SILENCED") && s.turnsRemaining > 0,
          )
        ) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "B.B. cannot cast Ten Crowns while Stunned or Silenced.",
          });
          return;
        }
        if ((combat.servantCooldowns["SKILL_2"] ?? 0) > 0) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Ten Crowns is on cooldown (${combat.servantCooldowns["SKILL_2"]}t).`,
          });
          return;
        }
        if (combat.servantMana < 85) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Not enough Servant Mana for Ten Crowns (${combat.servantMana}/85).`,
          });
          return;
        }

        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const bbDef = getServantDef("bb");
        const cp: CombatPlayerState = {
          playerId: row.player_id,
          publicEntityId: row.public_entity_id,
          publicServantId: row.public_servant_id,
          displayName: row.display_name,
          masterId: row.master_id,
          servantId: row.servant_id,
          pos: { x: row.pos_x, y: row.pos_y, z: row.pos_z as HeightLayer },
          servantPos: {
            x: row.servant_pos_x,
            y: row.servant_pos_y,
            z: row.servant_pos_z as HeightLayer,
          },
          servantMaterialized: row.servant_materialized === 1,
          hp: combat.hp,
          hpMax: combat.hpMax,
          mana: combat.mana,
          manaMax: combat.manaMax,
          stamina: row.stamina,
          staminaMax: row.stamina_max,
          shield: combat.shield,
          masterBarrierShield: combat.masterBarrierShield ?? 0,
          volumenCooldownTurns: combat.volumenCooldownTurns ?? 0,
          servantHp: combat.servantHp,
          servantHpMax: combat.servantHpMax,
          servantMana: combat.servantMana,
          servantManaMax: combat.servantManaMax,
          servantShield: combat.servantShield,
          servantBarrierShield: combat.servantBarrierShield ?? 0,
          invisibleAirActive: combat.invisibleAirActive,
          movementMode: row.movement_mode === "COMBAT" ? "COMBAT" : "EXPLORATION",
          combatCooldownTurns: combat.combatCooldownTurns,
          eliminated: combat.eliminated,
          masterCooldowns: { ...combat.masterCooldowns },
          servantCooldowns: { ...combat.servantCooldowns },
          masterStatuses: combat.masterStatuses.map((s) => ({ ...s })),
          servantStatuses: combat.servantStatuses.map((s) => ({ ...s })),
          ammo: combat.ammo,
          inventory: combat.inventory ?? createEmptyInventory(),
          boundedFieldKits: combat.boundedFieldKits,
          boundedRebuildCooldownTurns: combat.boundedRebuildCooldownTurns,
          commandSeals: combat.commandSeals,
          isSleeping: combat.isSleeping,
          sleepHealServant: combat.sleepHealServant,
          campingTurns: combat.campingTurns,
          wokenByAlarm: combat.wokenByAlarm,
          pendingMovePath: parsePendingPath(row.pending_path),
          pendingSprint: row.pending_sprint === 1,
          pendingStairTarget: parsePendingStair(row.pending_stair),
          pendingTransit: combat.pendingTransit,
          pendingServantMovePath: combat.pendingServantMovePath,
          pendingServantStairTarget: combat.pendingServantStairTarget,
          investigationStreak: combat.investigationStreak,
          turnsSinceInvestigation: combat.turnsSinceInvestigation,
          investigateLifeFailedDayByEntity: {
            ...(combat.investigateLifeFailedDayByEntity ?? {}),
          },
          footprintsRevealedUntilTurn: combat.footprintsRevealedUntilTurn ?? 0,
          markedDossierEntityIds: [...(combat.markedDossierEntityIds ?? [])].slice(
            0,
            MAX_MARKED_DOSSIERS,
          ),
          senseMagicCooldownTurns: Math.max(0, combat.senseMagicCooldownTurns ?? 0),
          usedInstantStairThisTurn: Boolean(combat.usedInstantStairThisTurn),
          masterZocAttempts: combat.masterZocAttempts,
          servantZocAttempts: combat.servantZocAttempts,
          yen: combat.yen,
          daytimeOffenses: combat.daytimeOffenses,
          isDummy: row.player_id.startsWith("dummy_"),
          pendingMasterAction: combat.pendingMasterAction,
          pendingServantAction: combat.pendingServantAction,
          lastMoveDistance: row.last_move_distance,
          sprintedLastTurn: row.sprinted_last_turn === 1,
          tetherOutTurns: combat.tetherOutTurns ?? 0,
          tetherResummonCooldownTurns: combat.tetherResummonCooldownTurns ?? 0,
          spiritFormCooldownTurns: combat.spiritFormCooldownTurns ?? 0,
          ridingCarryActive: Boolean(combat.ridingCarryActive),
          knightOfOwnerMode: combat.knightOfOwnerMode ?? null,
          knightOfOwnerTurns: combat.knightOfOwnerTurns ?? 0,
          presenceConcealed: combat.presenceConcealed ?? false,
        };

        const tcRes = resolveBbTenCrowns({
          player: cp,
          bbEffStats: bbDef.stats,
          turnNumber,
        });
        if (!tcRes.ok) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: tcRes.reason ?? "Ten Crowns could not be cast.",
          });
          return;
        }

        combat.hp = cp.hp;
        combat.servantHp = cp.servantHp;
        combat.servantMana = cp.servantMana;
        combat.servantCooldowns = cp.servantCooldowns;
        combat.masterStatuses = cp.masterStatuses;
        combat.servantStatuses = cp.servantStatuses;
        if (combat.pendingServantAction?.slot === "SKILL_2") {
          combat.pendingServantAction = null;
        }

        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          attachment.playerId,
        );
        if (tcRes.alerts.length > 0) {
          const alerts = this.loadPersonalAlerts();
          alerts.push(...tcRes.alerts);
          this.savePersonalAlerts(alerts);
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "INSTANT_ROOFTOP_CLIMB": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;
        if (combat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Wake up before commanding your Servant.",
          });
          return;
        }

        const cityMap = this.getCityMap();
        if (msg.summonId) {
          const summons = this.loadSummons();
          const clone = summons.find(
            (s) =>
              (s.id === msg.summonId || s.publicEntityId === msg.summonId) &&
              s.ownerPlayerId === attachment.playerId &&
              (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE") &&
              s.hp > 0 &&
              s.turnsRemaining > 0,
          );
          if (!clone) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Selected Hassan clone is not active.",
            });
            return;
          }
          if (!isValidHassanRooftopClimb(cityMap, clone.pos, msg.targetTile)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Invalid rooftop climb destination for Hassan clone.",
            });
            return;
          }
          clone.pos = { ...msg.targetTile };
          clone.pendingMovePath = [];
          this.saveSummons(summons);
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        if (row.servant_id !== "hassan" || row.servant_materialized !== 1) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Only a materialized Hassan can perform an instant rooftop climb.",
          });
          return;
        }
        if (
          combat.servantStatuses.some(
            (s) => (s.kind === "STUNNED" || s.kind === "ROOTED") && s.turnsRemaining > 0,
          )
        ) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Hassan cannot climb while Stunned or Rooted.",
          });
          return;
        }
        const origin: GridCoord = {
          x: row.servant_pos_x,
          y: row.servant_pos_y,
          z: row.servant_pos_z as HeightLayer,
        };
        if (!isValidHassanRooftopClimb(cityMap, origin, msg.targetTile)) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Invalid rooftop climb destination for Hassan.",
          });
          return;
        }

        combat.pendingServantMovePath = [];
        combat.pendingServantStairTarget = null;
        this.ctx.storage.sql.exec(
          "UPDATE players SET servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?, combat_state = ? WHERE player_id = ?",
          msg.targetTile.x,
          msg.targetTile.y,
          msg.targetTile.z,
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "TOGGLE_MARK_DOSSIER": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .toArray()[0];
        if (!row) return;
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;

        const targetId = msg.publicEntityId;
        if (typeof targetId !== "string" || !targetId) return;
        const marked = [...(combat.markedDossierEntityIds ?? [])].slice(
          0,
          MAX_MARKED_DOSSIERS,
        );

        if (msg.marked) {
          const ownedDossiers =
            this.loadInspectedDossiersByPlayer()[attachment.playerId] ?? [];
          if (!ownedDossiers.some((d) => d.publicEntityId === targetId)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "You do not have an inspected dossier for this target.",
            });
            return;
          }
          if (marked.includes(targetId)) return;
          if (marked.length >= MAX_MARKED_DOSSIERS) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message:
                "You can only track up to 2 Dossiers at once. Unmark one first.",
            });
            return;
          }
          marked.push(targetId);
        } else {
          const idx = marked.indexOf(targetId);
          if (idx === -1) return;
          marked.splice(idx, 1);
        }

        combat.markedDossierEntityIds = marked;
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "INSTANT_STAIR_TRANSIT": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .toArray()[0];
        if (!row) return;
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;
        if (combat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Wake up before changing floors or layers.",
          });
          return;
        }
        if (combat.usedInstantStairThisTurn) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "You already changed floors/layers this turn.",
          });
          return;
        }
        const dest = getNearbyStairDestination(
          this.getCityMap(),
          row.pos_x,
          row.pos_y,
          row.pos_z as HeightLayer,
        );
        if (!dest) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message:
              "You must stand on or adjacent to stairs or a subway entrance to change floors.",
          });
          return;
        }
        combat.usedInstantStairThisTurn = true;
        this.ctx.storage.sql.exec(
          "UPDATE players SET pos_x = ?, pos_y = ?, pos_z = ?, pending_path = '[]', pending_stair = NULL, combat_state = ? WHERE player_id = ?",
          dest.to.x,
          dest.to.y,
          dest.to.z,
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DISMISS_SUMMON": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) return;

        const summons = this.loadSummons();
        const idx = summons.findIndex(
          (s) =>
            (s.id === msg.summonId || s.publicEntityId === msg.summonId) &&
            s.ownerPlayerId === attachment.playerId &&
            (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE") &&
            s.hp > 0 &&
            s.turnsRemaining > 0,
        );
        if (idx < 0) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Selected Hassan clone is not active.",
          });
          return;
        }
        summons.splice(idx, 1);
        this.saveSummons(summons);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SET_SUMMON_INTENT": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) return;

        const summons = this.loadSummons();
        const summon = summons.find(
          (s) =>
            (s.id === msg.summonId || s.publicEntityId === msg.summonId) &&
            s.ownerPlayerId === attachment.playerId &&
            s.hp > 0 &&
            s.turnsRemaining > 0,
        );
        if (!summon) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Selected summon or clone is not active.",
          });
          return;
        }

        const cityMap = this.getCityMap();
        const blockedDoors = getBlockedDoorKeysForPlayer(
          cityMap,
          this.loadBoundedFields(),
          attachment.playerId,
        );

        if (msg.path !== undefined) {
          if (!Array.isArray(msg.path) || msg.path.length > summon.mov) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Summon path exceeds MOV limit (${summon.mov}).`,
            });
            return;
          }
          if (
            !validateMovePath(cityMap, summon.pos, msg.path, summon.mov, {
              blockedTiles: blockedDoors,
            })
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Invalid or blocked summon movement path.",
            });
            return;
          }
          summon.pendingMovePath = msg.path.map((pt) => ({ ...pt }));
        }

        if (msg.stairTarget) {
          const isHassanClone =
            summon.kind === "HASSAN_RECON_CLONE" || summon.kind === "HASSAN_ZABANIYA_CLONE";
          const nearbyStair = getNearbyStairDestination(
            cityMap,
            summon.pos.x,
            summon.pos.y,
            summon.pos.z,
          );
          const stairOk =
            nearbyStair &&
            nearbyStair.to.x === msg.stairTarget.x &&
            nearbyStair.to.y === msg.stairTarget.y &&
            nearbyStair.to.z === msg.stairTarget.z;
          const climbOk =
            isHassanClone && isValidHassanRooftopClimb(cityMap, summon.pos, msg.stairTarget);
          if (!stairOk && !climbOk) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "No matching stair or rooftop climb link from this summon's position.",
            });
            return;
          }
          summon.pos = { ...msg.stairTarget };
          summon.pendingMovePath = [];
        }

        if (msg.action !== undefined) {
          if (msg.action === null) {
            summon.pendingAction = null;
          } else if (msg.action.type === "INVESTIGATE") {
            if (!summon.canInvestigate) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Only Hassan's Recon Clone can perform Investigate People.",
              });
              return;
            }
            summon.pendingAction = {
              type: "INVESTIGATE",
              targetEntityId: msg.action.targetEntityId ?? null,
              targetTile: msg.action.targetTile ?? null,
            };
          } else if (msg.action.type === "ATTACK") {
            if (!summon.canAttack) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "This summon cannot perform attacks.",
              });
              return;
            }
            summon.pendingAction = {
              type: "ATTACK",
              targetEntityId: msg.action.targetEntityId ?? null,
              targetTile: msg.action.targetTile ?? null,
            };
          } else {
            summon.pendingAction = {
              type: "MOVE",
              targetTile: msg.action.targetTile ?? null,
            };
          }
        }

        this.saveSummons(summons);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "TOGGLE_SERVANT_MATERIALIZE": {
        if (this.getMeta("status") !== "ACTIVE") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Start the match before materializing your Servant.",
          });
          return;
        }

        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        const me = rows.find((r) => r.player_id === attachment.playerId);
        if (!me) return;

        const combat = parseCombatBlob(me.combat_state, me.master_id, me.servant_id);
        const alreadyMaterialized = me.servant_materialized === 1;
        if (Boolean(msg.materialized) === alreadyMaterialized) return;

        const toggleCd = combat.spiritFormCooldownTurns ?? 0;
        if (toggleCd > 0) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Materialize / Spirit Form is on cooldown — wait ${toggleCd} turn(s).`,
          });
          return;
        }

        if (msg.materialized) {
          const tetherCd = combat.tetherResummonCooldownTurns ?? 0;
          if (tetherCd > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Servant returned to Spirit Form due to Tether distance mana depletion — wait ${tetherCd} turn(s) before rematerializing.`,
            });
            return;
          }
          const occupied = new Set<string>();
          for (const p of rows) {
            occupied.add(tileKey(p.pos_x, p.pos_y, p.pos_z as HeightLayer));
            if (p.servant_materialized === 1) {
              occupied.add(
                tileKey(p.servant_pos_x, p.servant_pos_y, p.servant_pos_z as HeightLayer),
              );
            }
          }
          const spawnPos = findAdjacentWalkableTile(
            this.getCityMap(),
            { x: me.pos_x, y: me.pos_y, z: me.pos_z as HeightLayer },
            occupied,
          );
          combat.spiritFormCooldownTurns = SPIRIT_FORM_TOGGLE_COOLDOWN_TURNS;
          this.ctx.storage.sql.exec(
            "UPDATE players SET servant_materialized = 1, servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?, combat_state = ? WHERE player_id = ?",
            spawnPos.x,
            spawnPos.y,
            spawnPos.z,
            JSON.stringify(combat),
            attachment.playerId,
          );
        } else {
          combat.spiritFormCooldownTurns = SPIRIT_FORM_TOGGLE_COOLDOWN_TURNS;
          combat.pendingServantMovePath = [];
          combat.pendingServantAction = null;
          this.ctx.storage.sql.exec(
            "UPDATE players SET servant_materialized = 0, servant_pos_x = pos_x, servant_pos_y = pos_y, servant_pos_z = pos_z, combat_state = ? WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
        }

        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SEND_CHAT": {
        const parsed = parseChatInput(msg.text);
        if (!parsed) return;

        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        const sender = rows.find((r) => r.player_id === attachment.playerId);
        if (!sender) return;
        const senderCombat = parseCombatBlob(
          sender.combat_state,
          sender.master_id,
          sender.servant_id,
        );
        if (senderCombat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Cannot send chat messages while asleep.",
          });
          return;
        }

        const senderPos: GridCoord = {
          x: sender.pos_x,
          y: sender.pos_y,
          z: sender.pos_z as HeightLayer,
        };
        const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
        const clockText = getTurnTimeInfo(turnInDay).clockText;
        const msgId = `chat_${crypto.randomUUID().slice(0, 8)}`;
        const now = Date.now();
        const playerById = new Map(rows.map((r) => [r.player_id, r]));

        for (const clientWs of this.ctx.getWebSockets()) {
          const clientAtt = clientWs.deserializeAttachment() as SocketAttachment | null;
          if (!clientAtt?.playerId) continue;
          const listener = playerById.get(clientAtt.playerId);
          if (!listener) continue;
          const listenerCombat = parseCombatBlob(
            listener.combat_state,
            listener.master_id,
            listener.servant_id,
          );
          if (listenerCombat.isSleeping) {
            continue;
          }

          const listenerPos: GridCoord = {
            x: listener.pos_x,
            y: listener.pos_y,
            z: listener.pos_z as HeightLayer,
          };
          const isSelf = listener.player_id === sender.player_id;
          if (
            !isSelf &&
            !canHearChat(senderPos, listenerPos, parsed.radius, this.getCityMap())
          ) {
            continue;
          }

          let senderLabel = "Unknown";
          if (isSelf) {
            senderLabel = `${sender.display_name} (You)`;
          } else {
            const entry = this.ctx.storage.sql
              .exec<NotebookRow>(
                "SELECT viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified FROM notebook_entries WHERE viewer_player_id = ? AND target_player_id = ?",
                listener.player_id,
                sender.player_id,
              )
              .toArray();
            if (entry.length > 0 && entry[0].master_pts >= 500) {
              senderLabel = sender.display_name;
            }
          }

          this.sendToSocket(clientWs, {
            type: "CHAT_MESSAGE",
            message: {
              id: msgId,
              mode: parsed.mode,
              text: parsed.cleanText,
              senderLabel,
              isSelf,
              timestamp: now,
              clockText,
              distanceTiles: Number(getChatDistanceTiles(senderPos, listenerPos).toFixed(1)),
            },
          });
        }
        return;
      }

      case "SET_TURN_INTENT": {
        if (this.getMeta("status") !== "ACTIVE") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Start the match before planning a turn.",
          });
          return;
        }

        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        const row = allRows.find((r) => r.player_id === attachment.playerId);
        if (!row) return;

        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;
        if (combat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Wake up before moving or acting.",
          });
          return;
        }
        if (
          combat.masterStatuses.some((s) => s.kind === "STUNNED" && s.turnsRemaining > 0) &&
          (msg.path.length > 0 || msg.stairTarget || msg.transitTarget)
        ) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Master is Stunned and cannot move this turn.",
          });
          return;
        }
        if (
          combat.masterStatuses.some((s) => s.kind === "ROOTED") &&
          !combat.masterStatuses.some((s) => s.kind === "SADISTIC_ROOT_IMMUNE") &&
          !(row.master_id === "ryuunosuke" && combat.pendingMasterAction?.slot === "SKILL_4") &&
          (msg.path.length > 0 || msg.stairTarget || msg.transitTarget)
        ) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Master is Rooted and cannot move this turn.",
          });
          return;
        }

        const mode: MovementMode =
          row.movement_mode === "COMBAT" ? "COMBAT" : "EXPLORATION";
        const origin: GridCoord = {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        };

        const cityMapForIntent = this.getCityMap();
        const boundedFieldsForIntent = this.loadBoundedFields();
        const ownFieldForUpgrade = boundedFieldsForIntent.find(
          (f) => f.ownerPlayerId === attachment.playerId,
        );
        const isUpgradingBase = Boolean(
          ownFieldForUpgrade &&
            (ownFieldForUpgrade.upgradeTargetLevel !== null ||
              combat.pendingMasterAction?.slot === "UPGRADE_BOUNDED_FIELD"),
        );
        const ownUpgradeBuilding =
          isUpgradingBase && ownFieldForUpgrade
            ? cityMapForIntent.buildings.find((b) => b.id === ownFieldForUpgrade.buildingId)
            : undefined;

        const transitTarget = msg.transitTarget ?? null;
        if (transitTarget) {
          if (ownUpgradeBuilding) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Cannot leave your base building while upgrading your Bounded Field.",
            });
            return;
          }
          const turnInDay = Number(this.getMeta("turn_in_day") ?? "1");
          const timeInfo = getTurnTimeInfo(turnInDay);
          if (!canUsePublicTransit(timeInfo.phase)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Public transit is locked at Night (Daytime 06:00–18:00 only).",
            });
            return;
          }
          const cityMap = this.getCityMap();
          const fromStation = getNearbyTransitStation(cityMap, origin);
          const toStation = getTransitStationById(cityMap, transitTarget.toStationId);
          if (
            !fromStation ||
            !toStation ||
            fromStation.id !== transitTarget.fromStationId ||
            !fromStation.connectedStationIds.includes(toStation.id)
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "You must stand at a matching station/stop to board that transit route.",
            });
            return;
          }

          combat.pendingTransit = {
            fromStationId: fromStation.id,
            toStationId: toStation.id,
            mode: fromStation.mode,
          };
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = '[]', pending_sprint = 0, pending_stair = NULL, combat_state = ?, ready = 0 WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const stairTarget = msg.stairTarget ?? null;
        if (stairTarget) {
          const nearby = getNearbyStairDestination(cityMapForIntent, origin.x, origin.y, origin.z);
          if (
            !nearby ||
            nearby.to.x !== stairTarget.x ||
            nearby.to.y !== stairTarget.y ||
            nearby.to.z !== stairTarget.z
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "No matching stair link from your current position.",
            });
            return;
          }
          if (
            ownUpgradeBuilding &&
            !isPosInsideBuildingInterior(cityMapForIntent, ownUpgradeBuilding, stairTarget)
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Cannot leave your base building while upgrading your Bounded Field.",
            });
            return;
          }

          combat.pendingTransit = null;
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = '[]', pending_sprint = 0, pending_stair = ?, combat_state = ?, ready = 0 WHERE player_id = ?",
            JSON.stringify(stairTarget),
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const timeAlterBonus = combat.masterStatuses.some(
          (s) => s.kind === "TIME_ALTER" && s.turnsRemaining > 0,
        )
          ? 5
          : 0;
        const adrenalineBonus =
          combat.masterStatuses.some(
            (s) => s.kind === "ADRENALINE_RUSH" && s.turnsRemaining > 0,
          ) ||
          (combat.pendingMasterAction?.slot === "USE_ITEM" &&
            combat.pendingMasterAction.itemId === "ADRENALINE_SYRINGE")
            ? 3
            : 0;
        const retreatBonus = combat.masterStatuses.some(
          (s) => s.kind === "CALCULATED_RETREAT" && s.turnsRemaining > 0,
        )
          ? 2
          : 0;
        const sportsBoostBonus =
          combat.masterStatuses.some(
            (s) => s.kind === "SPORTS_BOOST" && s.turnsRemaining > 0,
          ) ||
          (combat.pendingMasterAction?.slot === "USE_ITEM" &&
            combat.pendingMasterAction.itemId === "ENERGY_DRINK")
            ? 2
            : 0;
        let sadisticChaseBonus = 0;
        const activeSadistic = combat.masterStatuses.find(
          (s) => s.kind === "SADISTIC_ADRENALINE" && s.turnsRemaining > 0,
        );
        const queuedSadisticTargetId =
          row.master_id === "ryuunosuke" && combat.pendingMasterAction?.slot === "SKILL_4"
            ? combat.pendingMasterAction.targetEntityId
            : undefined;
        const queuedSadisticTile =
          row.master_id === "ryuunosuke" && combat.pendingMasterAction?.slot === "SKILL_4"
            ? combat.pendingMasterAction.targetTile
            : undefined;
        if (activeSadistic || queuedSadisticTargetId || queuedSadisticTile) {
          const allOtherRows = this.ctx.storage.sql
            .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id != ?`, attachment.playerId)
            .toArray();
          const smokeKeys = computeSmokeBlockedTileKeys(this.loadSmokeClouds());
          const blockedDoorsForLos = getBlockedDoorKeysForPlayer(
            cityMapForIntent,
            boundedFieldsForIntent,
            attachment.playerId,
          );
          let targetPos: GridCoord | null = null;
          if (activeSadistic) {
            if (activeSadistic.markedTargetPlayerId) {
              const tRow = allOtherRows.find(
                (r) => r.player_id === activeSadistic.markedTargetPlayerId,
              );
              if (tRow) {
                const oCombat = parseCombatBlob(tRow.combat_state, tRow.master_id, tRow.servant_id);
                if (!oCombat.eliminated) {
                  if (activeSadistic.markedTargetKind === "SERVANT") {
                    if (tRow.servant_materialized === 1) {
                      targetPos = {
                        x: tRow.servant_pos_x,
                        y: tRow.servant_pos_y,
                        z: tRow.servant_pos_z as HeightLayer,
                      };
                    }
                  } else {
                    targetPos = { x: tRow.pos_x, y: tRow.pos_y, z: tRow.pos_z as HeightLayer };
                  }
                }
              }
            } else if (activeSadistic.markedTargetNpcId) {
              const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
              const curTime = getTurnTimeInfo(turnInDay);
              const nMatch = this.loadNpcs().find(
                (n) =>
                  isNpcActiveInPhase(n, curTime.phase) &&
                  n.npcId === activeSadistic.markedTargetNpcId,
              );
              if (nMatch) targetPos = nMatch.pos;
            }
            if (targetPos) {
              const inLos = hasLineOfSight(
                cityMapForIntent,
                origin,
                targetPos,
                blockedDoorsForLos,
                smokeKeys,
              ).visible;
              if (inLos || (activeSadistic.outOfLosGraceTurns ?? 0) <= 1) {
                sadisticChaseBonus = 3;
              }
            }
          } else if (queuedSadisticTargetId || queuedSadisticTile) {
            if (queuedSadisticTargetId) {
              const tRow = allOtherRows.find(
                (r) =>
                  r.public_entity_id === queuedSadisticTargetId ||
                  r.public_servant_id === queuedSadisticTargetId,
              );
              if (tRow) {
                const isSrv = tRow.public_servant_id === queuedSadisticTargetId;
                targetPos = isSrv
                  ? {
                      x: tRow.servant_pos_x,
                      y: tRow.servant_pos_y,
                      z: tRow.servant_pos_z as HeightLayer,
                    }
                  : { x: tRow.pos_x, y: tRow.pos_y, z: tRow.pos_z as HeightLayer };
              } else {
                const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
                const curTime = getTurnTimeInfo(turnInDay);
                const nMatch = this.loadNpcs().find(
                  (n) =>
                    isNpcActiveInPhase(n, curTime.phase) &&
                    (n.publicEntityId === queuedSadisticTargetId ||
                      n.npcId === queuedSadisticTargetId),
                );
                if (nMatch) targetPos = nMatch.pos;
              }
            } else if (queuedSadisticTile) {
              targetPos = queuedSadisticTile;
            }
            if (
              targetPos &&
              Math.hypot(targetPos.x - origin.x, targetPos.y - origin.y) <= 10.5 &&
              hasLineOfSight(cityMapForIntent, origin, targetPos, blockedDoorsForLos, smokeKeys)
                .visible
            ) {
              sadisticChaseBonus = 3;
            }
          }
        }
        const mobilityBonus = getMobilityGearMoveBonus(combat.inventory?.equippedMobility, mode);
        const mobilitySprintMult = getMobilityGearSprintMultiplier(
          combat.inventory?.equippedMobility,
        );
        const freeBonusSteps =
          timeAlterBonus +
          adrenalineBonus +
          retreatBonus +
          sportsBoostBonus +
          sadisticChaseBonus +
          mobilityBonus;
        const sprintableSteps = Math.max(0, msg.path.length - freeBonusSteps);
        const requestedCost = computeSprintStaminaCost(
          sprintableSteps,
          mode,
          mobilitySprintMult,
        );
        const wantsSprint = Boolean(msg.sprint && requestedCost > 0);
        if (wantsSprint && row.stamina < requestedCost) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Not enough Stamina to Sprint ${sprintableSteps}t (requires ${requestedCost} Stamina).`,
          });
          return;
        }

        const maxSteps =
          getAffordableSprintSteps(mode, wantsSprint ? row.stamina : 0, mobilitySprintMult) +
          freeBonusSteps;
        const blockedDoors = getBlockedDoorKeysForPlayer(
          cityMapForIntent,
          boundedFieldsForIntent,
          attachment.playerId,
        );
        if (ownUpgradeBuilding) {
          if (
            msg.path.some(
              (step) => !isPosInsideBuildingInterior(cityMapForIntent, ownUpgradeBuilding, step),
            )
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Cannot leave your base building while upgrading your Bounded Field.",
            });
            return;
          }
          for (const d of ownUpgradeBuilding.doors) {
            blockedDoors.add(tileKey(d.x, d.y, 0));
          }
        }
        if (
          !validateMovePath(cityMapForIntent, origin, msg.path, maxSteps, {
            blockedTiles: blockedDoors,
          })
        ) {
          const hitsBlockedDoor = msg.path.some((step) =>
            blockedDoors.has(tileKey(step.x, step.y, step.z)),
          );
          this.sendToSocket(ws, {
            type: "ERROR",
            message: hitsBlockedDoor
              ? ownUpgradeBuilding
                ? "Cannot leave your base building while upgrading your Bounded Field."
                : "Door is locked."
              : `Path invalid or exceeds ${mode} move limit (${maxSteps}t).`,
          });
          return;
        }

        combat.pendingTransit = null;
        this.ctx.storage.sql.exec(
          "UPDATE players SET pending_path = ?, pending_sprint = ?, pending_stair = NULL, combat_state = ?, ready = 0 WHERE player_id = ?",
          JSON.stringify(msg.path),
          wantsSprint ? 1 : 0,
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SET_SERVANT_MOVE_INTENT": {
        if (this.getMeta("status") !== "ACTIVE") return;

        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        const row = allRows.find((r) => r.player_id === attachment.playerId);
        if (!row || row.servant_materialized !== 1) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Materialize your Servant before moving them independently.",
          });
          return;
        }

        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;
        if (combat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Wake up before commanding your Servant.",
          });
          return;
        }
        if (
          combat.servantStatuses.some((s) => s.kind === "STUNNED" && s.turnsRemaining > 0) &&
          (msg.path.length > 0 || msg.stairTarget)
        ) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Servant is Stunned and cannot move this turn.",
          });
          return;
        }
        if (combat.servantStatuses.some((s) => s.kind === "ROOTED") && msg.path.length > 0) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Servant is Rooted and cannot move this turn.",
          });
          return;
        }

        const mode: MovementMode =
          row.movement_mode === "COMBAT" ? "COMBAT" : "EXPLORATION";
        const sDef = getServantDef(row.servant_id);
        const origin: GridCoord = {
          x: row.servant_pos_x,
          y: row.servant_pos_y,
          z: row.servant_pos_z as HeightLayer,
        };
        const cityMapForSrvMove = this.getCityMap();
        const tacticalPlanActive =
          combat.pendingMasterAction?.slot === "SKILL_3" && row.master_id === "waver";
        const isIskandarRidingSprint =
          row.servant_id === "iskandar" && Boolean(combat.ridingCarryActive && msg.sprint);
        const maxSteps =
          row.servant_id === "iskandar"
            ? getIskandarMoveBudget(cityMapForSrvMove, origin, mode, {
                tacticalPlanActive,
                sprint: isIskandarRidingSprint,
              })
            : getServantMoveBudget(sDef.mov, mode) + (tacticalPlanActive ? 2 : 0);

        const srvStair = msg.stairTarget ?? null;
        if (srvStair) {
          const nearby = getNearbyStairDestination(cityMapForSrvMove, origin.x, origin.y, origin.z);
          const stairOk =
            nearby &&
            nearby.to.x === srvStair.x &&
            nearby.to.y === srvStair.y &&
            nearby.to.z === srvStair.z;
          const hassanClimbOk =
            row.servant_id === "hassan" &&
            isValidHassanRooftopClimb(cityMapForSrvMove, origin, srvStair);
          if (!stairOk && !hassanClimbOk) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "No matching stair link from your Servant's current position.",
            });
            return;
          }
          combat.pendingServantMovePath = [];
          combat.pendingServantStairTarget = srvStair;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ?, ready = 0 WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const cityMapForServantPath = this.getCityMap();
        const blockedDoorsForServant = getBlockedDoorKeysForPlayer(
          cityMapForServantPath,
          this.loadBoundedFields(),
          attachment.playerId,
        );
        if (
          !validateMovePath(cityMapForServantPath, origin, msg.path, maxSteps, {
            blockedTiles: blockedDoorsForServant,
          })
        ) {
          const hitsBlockedDoor = msg.path.some((step) =>
            blockedDoorsForServant.has(tileKey(step.x, step.y, step.z)),
          );
          this.sendToSocket(ws, {
            type: "ERROR",
            message: hitsBlockedDoor
              ? "Door is locked."
              : `Invalid Servant path or exceeds ${maxSteps}t limit.`,
          });
          return;
        }

        combat.pendingServantMovePath = msg.path;
        combat.pendingServantStairTarget = null;
        if (row.servant_id === "iskandar" && combat.ridingCarryActive) {
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_sprint = ?, combat_state = ?, ready = 0 WHERE player_id = ?",
            isIskandarRidingSprint && msg.path.length > 0 ? 1 : 0,
            JSON.stringify(combat),
            attachment.playerId,
          );
        } else {
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ?, ready = 0 WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SET_COMBAT_ACTION": {
        if (this.getMeta("status") !== "ACTIVE") return;

        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;
        if (combat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Wake up before queuing combat actions.",
          });
          return;
        }

        if (msg.actor === "SERVANT" && row.servant_materialized !== 1) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Materialize your Servant before queuing Servant skills.",
          });
          return;
        }
        if (
          msg.action &&
          ((msg.actor === "MASTER" &&
            combat.masterStatuses.some((s) => s.kind === "STUNNED" && s.turnsRemaining > 0)) ||
            (msg.actor === "SERVANT" &&
              combat.servantStatuses.some((s) => s.kind === "STUNNED" && s.turnsRemaining > 0)))
        ) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `${msg.actor === "MASTER" ? "Master" : "Servant"} is Stunned and cannot act this turn.`,
          });
          return;
        }

        if (!msg.action) {
          if (msg.actor === "MASTER") combat.pendingMasterAction = null;
          else combat.pendingServantAction = null;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ?, ready = 0 WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        // Instant toggle for Artoria's Invisible Air (Skill 1)
        if (
          msg.actor === "SERVANT" &&
          row.servant_id === "artoria" &&
          msg.action.slot === "SKILL_1"
        ) {
          if (!combat.invisibleAirActive && (combat.servantCooldowns["SKILL_1"] ?? 0) > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Invisible Air re-enable is on cooldown (1t).",
            });
            return;
          }
          const nextState = !combat.invisibleAirActive;
          combat.invisibleAirActive = nextState;
          if (!nextState) {
            combat.servantCooldowns["SKILL_1"] = 1;
          }
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        // Instant activation for Kiritsugu's Time Alter (+5 Movement this turn)
        if (
          msg.actor === "MASTER" &&
          row.master_id === "kiritsugu" &&
          msg.action.slot === "SKILL_1"
        ) {
          const cd = combat.masterCooldowns["SKILL_1"] ?? 0;
          if (cd > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Time Alter is on cooldown (${cd}t left).`,
            });
            return;
          }
          if (combat.masterStatuses.some((s) => s.kind === "TIME_ALTER" && s.turnsRemaining > 0)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Time Alter is already active this turn (+5 Movement).",
            });
            return;
          }
          if (row.stamina < 30) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough Stamina for Time Alter (${row.stamina}/30).`,
            });
            return;
          }
          if (combat.hp <= 25) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough HP for Time Alter (${combat.hp}/26+ needed).`,
            });
            return;
          }
          const nextStamina = row.stamina - 30;
          combat.hp -= 25;
          combat.masterCooldowns["SKILL_1"] = 4;
          combat.masterStatuses = combat.masterStatuses.filter((s) => s.kind !== "TIME_ALTER");
          combat.masterStatuses.push({ kind: "TIME_ALTER", turnsRemaining: 1 });
          this.ctx.storage.sql.exec(
            "UPDATE players SET stamina = ?, combat_state = ? WHERE player_id = ?",
            nextStamina,
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        // Instant activation for Kiritsugu's Sniper Perch (+15% AIM, +2 Range, Guaranteed Crit)
        if (
          msg.actor === "MASTER" &&
          row.master_id === "kiritsugu" &&
          msg.action.slot === "SKILL_4"
        ) {
          const cd = combat.masterCooldowns["SKILL_4"] ?? 0;
          if (cd > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Sniper Perch is on cooldown (${cd}t left).`,
            });
            return;
          }
          if (combat.masterStatuses.some((s) => s.kind === "SNIPER_PERCH" && s.turnsRemaining > 0)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Sniper Perch is already active.",
            });
            return;
          }
          if (row.stamina < 25) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough Stamina for Sniper Perch (${row.stamina}/25).`,
            });
            return;
          }
          const nextStamina = row.stamina - 25;
          combat.masterCooldowns["SKILL_4"] = 4;
          combat.masterStatuses = combat.masterStatuses.filter((s) => s.kind !== "SNIPER_PERCH");
          combat.masterStatuses.push({ kind: "SNIPER_PERCH", turnsRemaining: 3 });
          this.ctx.storage.sql.exec(
            "UPDATE players SET stamina = ?, combat_state = ? WHERE player_id = ?",
            nextStamina,
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        // Instant activation for Waver's Calculated Retreat (Auto-Escape ZoC +2 Mov)
        if (
          msg.actor === "MASTER" &&
          row.master_id === "waver" &&
          msg.action.slot === "SKILL_4"
        ) {
          const cd = combat.masterCooldowns["SKILL_4"] ?? 0;
          if (cd > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Calculated Retreat is on cooldown (${cd}t left).`,
            });
            return;
          }
          if (
            combat.masterStatuses.some(
              (s) => s.kind === "CALCULATED_RETREAT" && s.turnsRemaining > 0,
            )
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Calculated Retreat is already active this turn.",
            });
            return;
          }
          if (row.stamina < 35) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough Stamina for Calculated Retreat (${row.stamina}/35).`,
            });
            return;
          }
          const nextStamina = row.stamina - 35;
          combat.masterCooldowns["SKILL_4"] = 5;
          combat.masterStatuses = combat.masterStatuses.filter(
            (s) => s.kind !== "CALCULATED_RETREAT",
          );
          combat.masterStatuses.push({ kind: "CALCULATED_RETREAT", turnsRemaining: 1 });
          this.ctx.storage.sql.exec(
            "UPDATE players SET stamina = ?, combat_state = ? WHERE player_id = ?",
            nextStamina,
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        // Instant activation for Gilgamesh's Golden Armor (-35% phys & mag dmg for 2t)
        if (
          msg.actor === "SERVANT" &&
          row.servant_id === "gilgamesh" &&
          msg.action.slot === "SKILL_3"
        ) {
          const cd = combat.servantCooldowns["SKILL_3"] ?? 0;
          if (cd > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Golden Armor is on cooldown (${cd}t left).`,
            });
            return;
          }
          if (
            combat.servantStatuses.some((s) => s.kind === "GOLDEN_ARMOR" && s.turnsRemaining > 0)
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Golden Armor is already active.",
            });
            return;
          }
          if (combat.servantMana < 75) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough Servant Mana for Golden Armor (${combat.servantMana}/75).`,
            });
            return;
          }
          combat.servantMana -= 75;
          combat.servantCooldowns["SKILL_3"] = 5;
          combat.servantStatuses = combat.servantStatuses.filter((s) => s.kind !== "GOLDEN_ARMOR");
          combat.servantStatuses.push({ kind: "GOLDEN_ARMOR", turnsRemaining: 2 });
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        // Instant activation for Gilgamesh's Endless Treasury (+160 Servant Mana)
        if (
          msg.actor === "SERVANT" &&
          row.servant_id === "gilgamesh" &&
          msg.action.slot === "SKILL_4"
        ) {
          const cd = combat.servantCooldowns["SKILL_4"] ?? 0;
          if (cd > 0) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Endless Treasury is on cooldown (${cd}t left).`,
            });
            return;
          }
          combat.servantMana = Math.min(combat.servantManaMax, combat.servantMana + 160);
          combat.servantCooldowns["SKILL_4"] = 8;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const charId = msg.actor === "MASTER" ? row.master_id : row.servant_id;
        const spec = getSkillExecutionSpec(
          charId,
          msg.actor,
          msg.action.slot,
          msg.actor === "MASTER" ? combat.inventory?.equippedWeapon : undefined,
          msg.action.itemId,
        );
        const cdMap = msg.actor === "MASTER" ? combat.masterCooldowns : combat.servantCooldowns;
        if ((cdMap[msg.action.slot] ?? 0) > 0) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `${spec.name} is on cooldown (${cdMap[msg.action.slot]}t left).`,
          });
          return;
        }

        if (msg.actor === "MASTER") {
          if (
            combat.masterStatuses.some((s) => s.kind === "SILENCED") &&
            spec.manaCost > 0 &&
            !spec.bypassesSilence
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Cannot cast ${spec.name} while Silenced.`,
            });
            return;
          }
          const effectiveManaReq =
            msg.action.slot === "MANA_TRANSFER"
              ? row.master_id === "kariya"
                ? 1
                : STANDARD_MANA_TRANSFER_MIN
              : spec.manaCost;
          const crestPayment = computeCrestWormsManaPayment(
            row.master_id,
            combat.mana,
            combat.hp,
            effectiveManaReq,
            spec.hpCost,
            msg.action.slot === "MANA_TRANSFER" ? CREST_WORMS_MANA_TRANSFER_HP_MULT : 1,
          );
          if (!crestPayment.canAfford) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message:
                crestPayment.reason ??
                `Not enough Master Mana (${combat.mana}/${effectiveManaReq}).`,
            });
            return;
          }
          if (row.stamina < spec.staminaCost) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough Stamina (${row.stamina}/${spec.staminaCost}).`,
            });
            return;
          }
          if (spec.ammoType && (combat.ammo[spec.ammoType] ?? 0) <= 0) {
            const ownTrap =
              spec.ammoType === "c4Charges" &&
              this.loadTraps().some((t) => t.ownerPlayerId === attachment.playerId);
            if (!ownTrap) {
              const ammoLabel =
                spec.ammoType === "originBullets"
                  ? "Origin Bullets"
                  : spec.ammoType === "c4Charges"
                    ? "C4 Charges"
                    : spec.ammoType === "blackKeys"
                      ? "Black Keys"
                      : spec.ammoType === "pistolAmmo"
                        ? "Pistol Rounds"
                        : "Sniper Rounds";
              this.sendToSocket(ws, {
                type: "ERROR",
                message:
                  spec.ammoType === "blackKeys"
                    ? "Out of Black Keys. Restock free at the Church or buy at the Black Market."
                    : `Out of ${ammoLabel}. Buy refills at the Black Market.`,
              });
              return;
            }
          }
          if (spec.consumableCost) {
            const qty =
              combat.inventory?.consumables.find((c) => c.itemId === spec.consumableCost)
                ?.quantity ?? 0;
            if (qty <= 0) {
              const itemDef = getConsumableDefinition(spec.consumableCost);
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `${spec.name} requires 1 ${itemDef.name}. Buy more at the Mage's Association.`,
              });
              return;
            }
          }
          if (msg.action.slot === "MANA_TRANSFER") {
            const sDef = getServantDef(row.servant_id);
            const tetherDist =
              row.servant_materialized === 1
                ? Math.hypot(row.servant_pos_x - row.pos_x, row.servant_pos_y - row.pos_y)
                : 0;
            if (row.servant_materialized === 1 && tetherDist > sDef.tetherRange + 0.5) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Servant is outside Tether Range (${Math.round(tetherDist)}/${sDef.tetherRange}t). Move closer before transferring Mana.`,
              });
              return;
            }
            if (combat.servantMana >= combat.servantManaMax) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `${sDef.trueName}'s Mana is already full.`,
              });
              return;
            }
            if (
              typeof msg.action.manaTransferAmount === "number" &&
              (msg.action.manaTransferAmount < STANDARD_MANA_TRANSFER_MIN ||
                msg.action.manaTransferAmount > STANDARD_MANA_TRANSFER_MAX)
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Mana Transfer amount must be between ${STANDARD_MANA_TRANSFER_MIN} and ${STANDARD_MANA_TRANSFER_MAX}.`,
              });
              return;
            }
          }
          if (row.master_id === "tokiomi" && msg.action.slot === "SKILL_3") {
            const wantsServant = msg.action.skillMode === "TARGET_OWN_SERVANT";
            if (wantsServant) {
              const srvDist = Math.hypot(row.servant_pos_x - row.pos_x, row.servant_pos_y - row.pos_y);
              if (row.servant_materialized !== 1 || srvDist > spec.range + 0.5) {
                this.sendToSocket(ws, {
                  type: "ERROR",
                  message: `Elegant Barrier requires your Servant to be materialized within ${spec.range} tiles.`,
                });
                return;
              }
            }
          }
          if (row.master_id === "tokiomi" && msg.action.slot === "SKILL_4") {
            const srvDist =
              row.servant_materialized === 1
                ? Math.hypot(row.servant_pos_x - row.pos_x, row.servant_pos_y - row.pos_y)
                : 0;
            if (row.servant_materialized === 1 && srvDist > spec.range + 0.5) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Aristocrat's Flow requires your Servant within ${spec.range} tiles (currently ${Math.round(srvDist)}t).`,
              });
              return;
            }
          }
          if (row.master_id === "kayneth" && msg.action.slot === "SKILL_3") {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Arcane Fortress is a passive ability and cannot be activated.",
            });
            return;
          }
          if (row.master_id === "kayneth" && msg.action.slot === "SKILL_2") {
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const target = msg.action.targetTile;
            const blockedDoors = getBlockedDoorKeysForPlayer(
              cityMap,
              this.loadBoundedFields(),
              attachment.playerId,
            );
            const smokeTiles = computeSmokeBlockedTileKeys(this.loadSmokeClouds());
            if (
              !target ||
              target.z !== masterPos.z ||
              Math.hypot(target.x - masterPos.x, target.y - masterPos.y) > spec.range + 0.5 ||
              !isTileWalkable(cityMap, target.x, target.y, target.z) ||
              !hasLineOfSight(cityMap, masterPos, target, blockedDoors, smokeTiles).visible
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Mercury Sensor requires a walkable tile in LOS within ${spec.range} tiles.`,
              });
              return;
            }
          }
          if (row.master_id === "kayneth" && msg.action.slot === "SKILL_4") {
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const ownField = this.loadBoundedFields().find(
              (f) => f.ownerPlayerId === attachment.playerId && f.status === "ACTIVE",
            );
            const b = ownField
              ? cityMap.buildings.find((bld) => bld.id === ownField.buildingId)
              : undefined;
            if (!ownField || !b || !isPosOnBuildingFootprint(b, masterPos) || masterPos.z >= 2) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Master's Domain can only be cast while standing inside your active Bounded Field.",
              });
              return;
            }
          }
          if (row.master_id === "kariya" && msg.action.slot === "SKILL_1") {
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const target = msg.action.targetTile;
            const blockedDoors = getBlockedDoorKeysForPlayer(
              cityMap,
              this.loadBoundedFields(),
              attachment.playerId,
            );
            const smokeTiles = computeSmokeBlockedTileKeys(this.loadSmokeClouds());
            const ownerSector = getSectorAt(cityMap, masterPos.x, masterPos.y)?.id;
            const targetSector = target ? getSectorAt(cityMap, target.x, target.y)?.id : undefined;
            const sectorOk =
              !ownerSector ||
              !targetSector ||
              areSectorsSameOrAdjacent(cityMap, ownerSector, targetSector);
            if (
              !target ||
              target.z !== masterPos.z ||
              Math.hypot(target.x - masterPos.x, target.y - masterPos.y) > spec.range + 0.5 ||
              !sectorOk ||
              !isTileWalkable(cityMap, target.x, target.y, target.z) ||
              !hasLineOfSight(cityMap, masterPos, target, blockedDoors, smokeTiles).visible
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Spy Swarm requires a walkable tile in LOS within ${spec.range} tiles (Current + Adjacent Sector).`,
              });
              return;
            }
          }
          if (row.master_id === "kariya" && msg.action.slot === "SKILL_2") {
            if (combat.hp <= 60) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Blood Sacrifice requires 60 HP leaving >= 1 HP (currently ${combat.hp} HP).`,
              });
              return;
            }
            const srvDist =
              row.servant_materialized === 1
                ? Math.hypot(row.servant_pos_x - row.pos_x, row.servant_pos_y - row.pos_y)
                : 0;
            if (row.servant_materialized === 1 && srvDist > spec.range + 0.5) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Blood Sacrifice requires your Servant within ${spec.range} tiles (currently ${Math.round(srvDist)}t).`,
              });
              return;
            }
          }
          if (row.master_id === "ryuunosuke" && msg.action.slot === "SKILL_1") {
            const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
            const curTime = getTurnTimeInfo(turnInDay);
            if (curTime.phase !== "NIGHT") {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Night Hunt can only be cast during Nighttime.",
              });
              return;
            }
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const adjacentPrey = this.loadNpcs().some(
              (n) =>
                isNpcActiveInPhase(n, curTime.phase) &&
                n.pos.z === masterPos.z &&
                !isInsideChurchBuilding(cityMap, n.pos) &&
                Math.hypot(n.pos.x - masterPos.x, n.pos.y - masterPos.y) <= spec.range + 0.5,
            );
            if (!adjacentPrey) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Night Hunt requires an active Night civilian NPC on an adjacent tile (outside the Church).",
              });
              return;
            }
          }
          if (msg.action.slot === "INVESTIGATE_LIFE" && msg.action.targetEntityId) {
            const curDay = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
            const alreadyDossiered = (
              this.loadInspectedDossiersByPlayer()[attachment.playerId] ?? []
            ).some((d) => d.publicEntityId === msg.action!.targetEntityId);
            if (alreadyDossiered) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "You already hold a dossier for this citizen.",
              });
              return;
            }
            const failedDay =
              combat.investigateLifeFailedDayByEntity?.[msg.action.targetEntityId] ?? 0;
            if (failedDay >= curDay) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Investigate Life is locked on this person until Day ${curDay + 1}.`,
              });
              return;
            }
          }
          if (msg.action.slot === "BUILD_BOUNDED_FIELD") {
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const building = getBuildingAt(cityMap, masterPos.x, masterPos.y);
            const boundedFields = this.loadBoundedFields();
            if (row.movement_mode === "COMBAT" || combat.combatCooldownTurns > 0) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Cannot build a Bounded Field while in Combat.",
              });
              return;
            }
            if (combat.boundedRebuildCooldownTurns > 0) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Bounded Field rebuild on cooldown (${combat.boundedRebuildCooldownTurns} turn(s) remaining after brute-force destruction).`,
              });
              return;
            }
            if (
              !building ||
              !building.isEmptyForBase ||
              building.isLockedPreset ||
              !isPosInsideBuildingInterior(cityMap, building, masterPos)
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Stand inside an empty base-eligible building to build a Bounded Field.",
              });
              return;
            }
            if (boundedFields.some((f) => f.ownerPlayerId === attachment.playerId)) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "You already maintain an active Bounded Field.",
              });
              return;
            }
            if (boundedFields.some((f) => f.buildingId === building.id)) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Another Mage already holds a Bounded Field here.",
              });
              return;
            }
            const cost1 = getBoundedFieldBuildCost(1, row.master_id);
            if (combat.mana < cost1.buildManaCost) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Not enough Master Mana to build Lv.1 Bounded Field (${combat.mana}/${cost1.buildManaCost}).`,
              });
              return;
            }
          } else if (msg.action.slot === "UPGRADE_BOUNDED_FIELD") {
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const ownField = this.loadBoundedFields().find(
              (f) => f.ownerPlayerId === attachment.playerId,
            );
            const building = ownField
              ? cityMap.buildings.find((b) => b.id === ownField.buildingId)
              : undefined;
            if (
              !ownField ||
              !building ||
              !isPosInsideBuildingInterior(cityMap, building, masterPos)
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Stand inside your own Bounded Field building to upgrade it.",
              });
              return;
            }
            if (ownField.level >= 4) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Bounded Field is already at maximum Level 4.",
              });
              return;
            }
            if (ownField.upgradeTargetLevel !== null) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Upgrade to Lv.${ownField.upgradeTargetLevel} already in progress (${ownField.upgradeTurnsRemaining}t left).`,
              });
              return;
            }
            const nextLevel = (ownField.level + 1) as BoundedFieldLevel;
            const cost = getBoundedFieldBuildCost(nextLevel, row.master_id);
            const kitKey: keyof BoundedFieldKits =
              nextLevel === 2 ? "lv2" : nextLevel === 3 ? "lv3" : "lv4";
            if (combat.mana < cost.buildManaCost) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Not enough Master Mana for Lv.${nextLevel} upgrade (${combat.mana}/${cost.buildManaCost}).`,
              });
              return;
            }
            const curPath = parsePendingPath(row.pending_path);
            const curStair = parsePendingStair(row.pending_stair);
            const leavesBase =
              combat.pendingTransit !== null ||
              (curStair !== null && !isPosInsideBuildingInterior(cityMap, building, curStair)) ||
              curPath.some((step) => !isPosInsideBuildingInterior(cityMap, building, step));
            if (leavesBase) {
              combat.pendingTransit = null;
              this.ctx.storage.sql.exec(
                "UPDATE players SET pending_path = '[]', pending_sprint = 0, pending_stair = NULL WHERE player_id = ?",
                attachment.playerId,
              );
            }
          } else if (msg.action.slot === "SILENT_BREACH") {
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const nearby = getNearbyBreachableBoundedField(
              cityMap,
              masterPos,
              this.loadBoundedFields(),
              attachment.playerId,
              this.loadNotebookMap(attachment.playerId),
            );
            if (!nearby) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message:
                  "Stand adjacent to a 100%-analyzed Bounded Field door (Layer 0) to attempt Silent Breach.",
              });
              return;
            }
          } else if (
            msg.action.slot === "COMMAND_SEAL_RECHARGE" ||
            msg.action.slot === "COMMAND_SEAL_TELEPORT" ||
            msg.action.slot === "COMMAND_SEAL_OVERDRIVE"
          ) {
            if (combat.commandSeals <= 0) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "No Command Seals remaining (earn more via Church Seal Contracts).",
              });
              return;
            }
            if (msg.action.slot === "COMMAND_SEAL_TELEPORT") {
              const cityMap = this.getCityMap();
              const allRows = this.ctx.storage.sql
                .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
                .toArray();
              const occupiedKeys = new Set<string>();
              for (const other of allRows) {
                if (other.player_id === attachment.playerId) continue;
                const oc = parseCombatBlob(other.combat_state, other.master_id, other.servant_id);
                if (oc.eliminated) continue;
                occupiedKeys.add(tileKey(other.pos_x, other.pos_y, other.pos_z as HeightLayer));
                if (other.servant_materialized === 1) {
                  occupiedKeys.add(
                    tileKey(other.servant_pos_x, other.servant_pos_y, other.servant_pos_z as HeightLayer),
                  );
                }
              }
              const blockedDoors = getBlockedDoorKeysForPlayer(
                cityMap,
                this.loadBoundedFields(),
                attachment.playerId,
              );
              const masterPos: GridCoord = {
                x: row.pos_x,
                y: row.pos_y,
                z: row.pos_z as HeightLayer,
              };
              if (
                !msg.action.targetTile ||
                !isValidCommandSealTeleportTarget(
                  cityMap,
                  masterPos,
                  msg.action.targetTile,
                  blockedDoors,
                  occupiedKeys,
                )
              ) {
                this.sendToSocket(ws, {
                  type: "ERROR",
                  message:
                    "Select a walkable tile in clear Master LOS within 10 tiles (outside walls & sealed enemy bases) for Tactical Teleport.",
                });
                return;
              }
              combat.pendingTransit = null;
              combat.pendingServantMovePath = [];
              combat.pendingServantStairTarget = null;
              this.ctx.storage.sql.exec(
                "UPDATE players SET pending_path = '[]', pending_sprint = 0, pending_stair = NULL WHERE player_id = ?",
                attachment.playerId,
              );
            }
          } else if (msg.action.slot === "USE_ITEM") {
            const itemId = msg.action.itemId as ConsumableItemId | undefined;
            const stack = combat.inventory?.consumables.find((c) => c.itemId === itemId);
            if (!itemId || !stack || stack.quantity <= 0) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "You do not have that consumable in your inventory.",
              });
              return;
            }
            const cityMap = this.getCityMap();
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            const blockedDoors = getBlockedDoorKeysForPlayer(
              cityMap,
              this.loadBoundedFields(),
              attachment.playerId,
            );
            const smokeTiles = computeSmokeBlockedTileKeys(this.loadSmokeClouds());
            const itemDef = getConsumableDefinition(itemId);
            if (itemDef.targetType === "TILE_AREA") {
              const target = msg.action.targetTile ?? masterPos;
              const dist = Math.hypot(target.x - masterPos.x, target.y - masterPos.y);
              if (itemDef.blocksInChurch && isInsideChurchBuilding(cityMap, masterPos)) {
                this.sendToSocket(ws, {
                  type: "ERROR",
                  message: `${itemDef.name} cannot be used inside the Church (Neutral Zone).`,
                });
                return;
              }
              if (
                itemDef.blocksInChurch &&
                (itemDef.range <= 1 || itemId === "BREACHING_CHARGE") &&
                isInsideChurchBuilding(cityMap, target)
              ) {
                this.sendToSocket(ws, {
                  type: "ERROR",
                  message: `${itemDef.name} cannot target the Church (Neutral Zone).`,
                });
                return;
              }
              const validTargetTile =
                isTileWalkable(cityMap, target.x, target.y, target.z) ||
                (itemId === "BREACHING_CHARGE" &&
                  this.loadBoundedFields().some((f) => {
                    if (f.status !== "ACTIVE" || f.ownerPlayerId === attachment.playerId) return false;
                    const nb = this.loadNotebookMap(attachment.playerId).get(f.ownerPlayerId);
                    if ((nb?.basePts ?? 0) < 700) return false;
                    const b = cityMap.buildings.find((bld) => bld.id === f.buildingId);
                    return Boolean(b && isPosOnBuildingFootprint(b, target));
                  }));
              const hasLos =
                hasLineOfSight(cityMap, masterPos, target, blockedDoors, smokeTiles).visible ||
                (itemId === "BREACHING_CHARGE" && dist <= 1.5);
              if (
                target.z !== masterPos.z ||
                dist > itemDef.range + 0.5 ||
                !validTargetTile ||
                !hasLos
              ) {
                this.sendToSocket(ws, {
                  type: "ERROR",
                  message: `${itemDef.name} requires a valid target tile in LOS within ${itemDef.range} tile(s).`,
                });
                return;
              }
            }
          }

          combat.pendingMasterAction = msg.action;
        } else {
          if (spec.requiresInvisibleAirOff && combat.invisibleAirActive) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Toggle Invisible Air OFF before casting ${spec.name}.`,
            });
            return;
          }
          if (combat.servantMana < spec.manaCost) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: `Not enough Servant Mana (${combat.servantMana}/${spec.manaCost}).`,
            });
            return;
          }
          if (
            row.servant_id === "diarmuid" &&
            msg.action.slot === "SKILL_3" &&
            combat.servantStatuses.some((s) => s.kind === "ROOTED" && s.turnsRemaining > 0)
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Cannot cast Agile Charge while your Servant is Rooted.",
            });
            return;
          }
          if (row.servant_id === "iskandar" && msg.action.slot === "SKILL_3") {
            const srvPos: GridCoord = {
              x: row.servant_pos_x,
              y: row.servant_pos_y,
              z: row.servant_pos_z as HeightLayer,
            };
            if (!msg.action.targetTile) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Select a walkable tile within 6 tiles (Layer 0/1/2) for Chariot Flight.",
              });
              return;
            }
            const flightCheck = validateChariotFlightTarget(
              this.getCityMap(),
              srvPos,
              msg.action.targetTile,
              combat.servantStatuses,
            );
            if (!flightCheck.valid) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: flightCheck.reason,
              });
              return;
            }
          }
          if (row.servant_id === "lancelot" && msg.action.slot === "SKILL_1") {
            const modeStr = String(msg.action.skillMode ?? "PILLAR");
            const normalizedMode: KnightOfOwnerMode | null =
              modeStr === "PILLAR" || modeStr === "KNIGHT_OF_OWNER_PILLAR"
                ? "PILLAR"
                : modeStr === "LAMPPOST" || modeStr === "KNIGHT_OF_OWNER_LAMPPOST"
                  ? "LAMPPOST"
                  : modeStr === "CAR" || modeStr === "KNIGHT_OF_OWNER_CAR"
                    ? "CAR"
                    : null;
            if (!normalizedMode) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Choose a Knight of Owner weapon mode: Pillar, Lamppost, or Car.",
              });
              return;
            }
          }
          if (row.servant_id === "hassan" && msg.action.slot === "SKILL_3") {
            const cityMap = this.getCityMap();
            const hassanSec = getSectorAt(cityMap, row.servant_pos_x, row.servant_pos_y)?.id;
            const activeClones = this.loadSummons().filter(
              (s) =>
                s.ownerPlayerId === attachment.playerId &&
                (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE") &&
                s.hp > 0 &&
                s.turnsRemaining > 0 &&
                (!hassanSec || getSectorAt(cityMap, s.pos.x, s.pos.y)?.id === hassanSec),
            );
            const targetClone = msg.action.targetEntityId
              ? activeClones.find(
                  (c) =>
                    c.id === msg.action!.targetEntityId ||
                    c.publicEntityId === msg.action!.targetEntityId,
                )
              : activeClones[0];
            if (!targetClone) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Body Swap requires an active Hassan clone in the same sector.",
              });
              return;
            }
          }
          if (row.servant_id === "bb" && msg.action.slot === "SKILL_4") {
            const cityMap = this.getCityMap();
            const srvPos: GridCoord = {
              x: row.servant_pos_x,
              y: row.servant_pos_y,
              z: row.servant_pos_z as HeightLayer,
            };
            const target = msg.action.targetTile;
            if (
              !target ||
              Math.hypot(target.x - srvPos.x, target.y - srvPos.y) > spec.range + 0.5 ||
              !canObserverSeeLayer(srvPos.z, target.z) ||
              !isTileWalkable(cityMap, target.x, target.y, target.z) ||
              isInsideChurchBuilding(cityMap, target)
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Bug Injection requires a walkable tile (or shop tile) within Range 5 outside the Church.",
              });
              return;
            }
          }
          if (
            row.servant_id === "artoria" &&
            msg.action.slot === "SKILL_2" &&
            (msg.action.skillMode === "ROOFTOP_LEAP" ||
              msg.action.skillMode === "ROOFTOP_LEAP_WITH_MASTER")
          ) {
            const srvPos: GridCoord = {
              x: row.servant_pos_x,
              y: row.servant_pos_y,
              z: row.servant_pos_z as HeightLayer,
            };
            const masterPos: GridCoord = {
              x: row.pos_x,
              y: row.pos_y,
              z: row.pos_z as HeightLayer,
            };
            if (
              !msg.action.targetTile ||
              !isValidArtoriaLeapTarget(this.getCityMap(), srvPos, msg.action.targetTile)
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message:
                  "Mana Burst Leap only works between outdoor Street (z=0) and Rooftop (z=2) within 3 tiles — cannot leap from or into building interiors.",
              });
              return;
            }
            if (
              msg.action.skillMode === "ROOFTOP_LEAP_WITH_MASTER" &&
              !isMasterAdjacentForLeap(srvPos, masterPos)
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Master must be adjacent on the same layer to leap together.",
              });
              return;
            }
          }
          combat.pendingServantAction = msg.action;
        }

        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ?, ready = 0 WHERE player_id = ?",
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SET_READY": {
        if (this.getMeta("status") !== "ACTIVE") return;

        const selfRow = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const selfCombat = parseCombatBlob(
          selfRow.combat_state,
          selfRow.master_id,
          selfRow.servant_id,
        );
        if (selfCombat.eliminated) return;

        this.ctx.storage.sql.exec(
          "UPDATE players SET ready = ? WHERE player_id = ?",
          msg.ready ? 1 : 0,
          attachment.playerId,
        );

        const activeConnected = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players WHERE connected = 1`)
          .toArray()
          .filter(
            (r) =>
              !r.player_id.startsWith("dummy_") &&
              r.is_bot !== 1 &&
              !parseCombatBlob(r.combat_state, r.master_id, r.servant_id).eliminated,
          );

        if (activeConnected.length > 0 && activeConnected.every((p) => p.ready === 1)) {
          await this.resolveCurrentTurn(attachment.roomCode, "ALL_READY");
          return;
        }

        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "RETURN_TO_LOBBY": {
        if (this.isMatchStarted()) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Cannot return to the Waiting Room once a match has started.",
          });
          return;
        }
        const hostPlayerId = this.getMeta("hostPlayerId");
        if (hostPlayerId && hostPlayerId !== attachment.playerId) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Only the room host can return the match to Lobby.",
          });
          return;
        }
        await this.ctx.storage.deleteAlarm();
        this.setMeta("status", "LOBBY");
        this.setMeta("turnNumber", "1");
        this.setMeta("day", "1");
        this.setMeta("turnInDay", "1");
        this.setMeta("turnEndsAt", "");
        this.setMeta("timerPaused", "0");
        this.setMeta("remainingMsWhenPaused", "");
        this.setMeta("lastTurnLog", "");
        this.setMeta("lastTurnEvents", "");
        this.lastTurnReplayData = null;
        this.setMeta("lastReactionResolutions", "[]");
        this.setMeta("lastCommandSealActivations", "[]");
        this.setMeta("daytimeAlerts", "[]");
        this.setMeta("victorySummary", "");
        this.setMeta("traps", "[]");
        this.setMeta("smokeClouds", "[]");
        this.setMeta("scorchedZones", "[]");
        this.setMeta("mercurySensors", "[]");
        this.setMeta("mercurySensorDetections", "[]");
        this.setMeta("spySwarms", "[]");
        this.setMeta("insectPlagueZones", "[]");
        this.setMeta("trailOfTerrorZones", "[]");
        this.setMeta("groundDrops", "[]");
        this.setMeta("boutiqueDisguiseCount", "0");
        this.setMeta("blackMarketStock", "[]");
        this.setMeta("footprints", "[]");
        this.setMeta("sectorVisits", "[]");
        this.setMeta("boundedFields", "[]");
        this.setMeta("churchContracts", "[]");
        this.setMeta("pendingObituaries", "[]");
        this.setMeta("publishedNewspapers", "[]");
        this.ctx.storage.sql.exec("DELETE FROM notebook_entries");
        this.ctx.storage.sql.exec("DELETE FROM players WHERE player_id LIKE 'dummy_%'");

        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        for (const r of allRows) {
          const sMax = getMasterStaminaMax(r.master_id);
          const combat = createInitialCombatBlob(r.master_id, r.servant_id);
          this.ctx.storage.sql.exec(
            `UPDATE players
             SET ready = 0, pending_path = '[]', pending_sprint = 0, pending_stair = NULL,
                 stamina = ?, stamina_max = ?, movement_mode = 'EXPLORATION',
                 last_move_distance = 0, sprinted_last_turn = 0,
                 servant_materialized = 0,
                 servant_pos_x = pos_x, servant_pos_y = pos_y, servant_pos_z = pos_z,
                 combat_state = ?
             WHERE player_id = ?`,
            sMax,
            sMax,
            JSON.stringify(combat),
            r.player_id,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_TIMER_PAUSED": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;

        if (msg.paused) {
          const rawEnd = this.getMeta("turnEndsAt");
          const remaining = rawEnd
            ? Math.max(1000, Number(rawEnd) - Date.now())
            : this.getTurnDurationMs();
          this.setMeta("timerPaused", "1");
          this.setMeta("remainingMsWhenPaused", String(remaining));
          this.setMeta("turnEndsAt", "");
          await this.ctx.storage.deleteAlarm();
        } else {
          const savedRemaining = Number(this.getMeta("remainingMsWhenPaused") ?? "");
          const resumeMs =
            Number.isFinite(savedRemaining) && savedRemaining >= 1000
              ? savedRemaining
              : this.getTurnDurationMs();
          await this.scheduleTurnAlarm(resumeMs);
        }

        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_FORCE_RESOLVE_TURN": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        await this.resolveCurrentTurn(attachment.roomCode, "DEBUG_FORCE");
        return;
      }

      case "DEBUG_SET_MOVEMENT_MODE": {
        if (!debugEnabled) return;
        const cleanMode: MovementMode = msg.mode === "COMBAT" ? "COMBAT" : "EXPLORATION";
        if (msg.targetPlayerId) {
          this.ctx.storage.sql.exec(
            "UPDATE players SET movement_mode = ?, pending_path = '[]', pending_sprint = 0 WHERE player_id = ?",
            cleanMode,
            msg.targetPlayerId,
          );
        } else {
          this.ctx.storage.sql.exec(
            "UPDATE players SET movement_mode = ?, pending_path = '[]', pending_sprint = 0",
            cleanMode,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_GM_HIGHLIGHT": {
        if (!debugEnabled) return;
        const nextAttachment: SocketAttachment = {
          ...attachment,
          gmHighlight: Boolean(msg.enabled),
        };
        ws.serializeAttachment(nextAttachment);
        this.sendToSocket(ws, {
          type: "ROOM_SNAPSHOT",
          snapshot: this.buildSnapshot(
            attachment.roomCode,
            attachment.playerId,
            Boolean(msg.enabled),
          ),
        });
        return;
      }

      case "DEBUG_SET_NOTEBOOK_PROGRESS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const rows = this.ctx.storage.sql
          .exec<{ [key: string]: SqlStorageValue; player_id: string }>(
            "SELECT player_id FROM players ORDER BY joined_at ASC",
          )
          .toArray();
        const targetRow = rows[msg.targetSlotIndex - 1];
        if (!targetRow || targetRow.player_id === attachment.playerId) return;

        const existing = this.ctx.storage.sql
          .exec<NotebookRow>(
            "SELECT viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified FROM notebook_entries WHERE viewer_player_id = ? AND target_player_id = ?",
            attachment.playerId,
            targetRow.player_id,
          )
          .toArray();

        const prev = existing[0] ?? {
          master_pts: 0,
          servant_pts: 0,
          base_pts: 0,
          servant_identified: 0,
        };
        const nextMasterPts = clamp(
          Math.round(msg.masterPts ?? prev.master_pts),
          0,
          1000,
        );
        const nextServantPts = clamp(
          Math.round(msg.servantPts ?? prev.servant_pts),
          0,
          1000,
        );
        const nextBasePts = clamp(Math.round(msg.basePts ?? prev.base_pts), 0, 1000);
        const nextIdentified = nextServantPts >= 1000 ? 1 : 0;

        this.ctx.storage.sql.exec(
          `INSERT INTO notebook_entries (
            viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified
          ) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(viewer_player_id, target_player_id) DO UPDATE SET
            master_pts = excluded.master_pts,
            servant_pts = excluded.servant_pts,
            base_pts = excluded.base_pts,
            servant_identified = excluded.servant_identified`,
          attachment.playerId,
          targetRow.player_id,
          nextMasterPts,
          nextServantPts,
          nextBasePts,
          nextIdentified,
        );

        this.sendToSocket(ws, {
          type: "ROOM_SNAPSHOT",
          snapshot: this.buildSnapshot(
            attachment.roomCode,
            attachment.playerId,
            Boolean(attachment.gmHighlight),
          ),
        });
        return;
      }

      case "DEBUG_REFILL_RESOURCES": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        for (const r of rows) {
          if (!msg.targetAll && r.player_id !== attachment.playerId) continue;
          const fresh = createInitialCombatBlob(r.master_id, r.servant_id);
          const sMax = getMasterStaminaMax(r.master_id);
          const cur = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
          cur.hp = fresh.hpMax;
          cur.mana = fresh.manaMax;
          cur.servantHp = fresh.servantHpMax;
          cur.servantMana = fresh.servantManaMax;
          cur.ammo = fresh.ammo;
          cur.masterStatuses = [];
          cur.servantStatuses = [];
          cur.eliminated = false;

          this.ctx.storage.sql.exec(
            "UPDATE players SET stamina = ?, combat_state = ? WHERE player_id = ?",
            sMax,
            JSON.stringify(cur),
            r.player_id,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_RESET_COOLDOWNS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        for (const r of rows) {
          if (!msg.targetAll && r.player_id !== attachment.playerId) continue;
          const cur = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
          cur.masterCooldowns = {};
          cur.servantCooldowns = {};
          cur.volumenCooldownTurns = 0;
          cur.senseMagicCooldownTurns = 0;
          cur.usedInstantStairThisTurn = false;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(cur),
            r.player_id,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_RNG_MODE": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const cleanMode: DeterministicRngMode =
          msg.mode === "FORCE_HIT" || msg.mode === "FORCE_CRIT" || msg.mode === "FORCE_MISS"
            ? msg.mode
            : "NORMAL";
        this.setMeta("deterministicRng", cleanMode);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_REACTION_CHECK_MODE": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const cleanMode: DeterministicReactionCheckMode =
          msg.mode === "FORCE_PASS" || msg.mode === "FORCE_FAIL" ? msg.mode : "NORMAL";
        this.setMeta("deterministicReactionCheck", cleanMode);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_RESET_INVESTIGATION_STREAK": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        for (const r of rows) {
          if (!msg.targetAll && r.player_id !== attachment.playerId) continue;
          const cur = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
          cur.investigationStreak = 0;
          cur.turnsSinceInvestigation = 0;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(cur),
            r.player_id,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "SET_SLEEP_STATE": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated) return;

        if (!msg.sleeping) {
          combat.isSleeping = false;
          if (msg.healServant !== undefined) {
            combat.sleepHealServant = Boolean(msg.healServant);
          }
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(combat),
            attachment.playerId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
        const dayPhase = getTurnTimeInfo(turnInDay).phase;
        const ownField = this.loadBoundedFields().find(
          (f) => f.ownerPlayerId === attachment.playerId,
        );
        const masterPos: GridCoord = {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        };
        const inCombat = row.movement_mode === "COMBAT" || combat.combatCooldownTurns > 0;
        const check = canMasterSleepAt(this.getCityMap(), masterPos, dayPhase, inCombat, ownField);
        if (!check.ok) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: check.reason,
          });
          return;
        }

        combat.isSleeping = true;
        if (msg.healServant !== undefined) {
          combat.sleepHealServant = Boolean(msg.healServant);
        }
        combat.pendingMasterAction = null;
        combat.pendingServantAction = null;
        combat.pendingTransit = null;
        combat.pendingServantMovePath = [];
        combat.pendingServantStairTarget = null;
        this.ctx.storage.sql.exec(
          "UPDATE players SET pending_path = '[]', pending_sprint = 0, pending_stair = NULL, combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "ACCEPT_CHURCH_CONTRACT": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) return;

        const masterPos: GridCoord = {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        };
        if (!isInsideChurchBuilding(this.getCityMap(), masterPos)) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Stand inside Sector 06 Church (Mediator) to accept Seal Contracts.",
          });
          return;
        }

        const contracts = this.loadChurchContracts();
        const contract = contracts.find(
          (c) => c.id === msg.contractId && c.status === "ACTIVE",
        );
        if (!contract) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "That Seal Contract is no longer active.",
          });
          return;
        }
        if (contract.targetPlayerId === attachment.playerId) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "You cannot accept a Church Contract targeting yourself.",
          });
          return;
        }
        if (!contract.acceptedByPlayerIds.includes(attachment.playerId)) {
          contract.acceptedByPlayerIds.push(attachment.playerId);
          this.saveChurchContracts(contracts);
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "IDENTIFY_SERVANT": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const viewerRow = rows.find((r) => r.player_id === attachment.playerId);
        if (!viewerRow) return;
        const viewerCombat = parseCombatBlob(
          viewerRow.combat_state,
          viewerRow.master_id,
          viewerRow.servant_id,
        );
        if (viewerCombat.eliminated || viewerCombat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Cannot roll Identify Servant right now.",
          });
          return;
        }
        const targetRow = rows[msg.targetSlotIndex - 1];
        if (!targetRow || targetRow.player_id === attachment.playerId) return;

        const nbMap = this.loadNotebookMap(attachment.playerId);
        const rec = nbMap.get(targetRow.player_id) ?? {
          masterPts: 0,
          servantPts: 0,
          basePts: 0,
          servantIdentified: false,
        };
        if (rec.servantIdentified || rec.servantPts >= 1000) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "This Servant's True Name is already revealed.",
          });
          return;
        }
        if (rec.servantPts < 500) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Need at least 50% Servant Notebook progress to attempt Identify Servant.",
          });
          return;
        }
        const attempts = viewerCombat.identifyAttemptedDays ?? {};
        if (attempts[msg.targetSlotIndex] === day) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message:
              "Already attempted Identify Servant on this rival today (1 attempt per Servant per Day).",
          });
          return;
        }

        const mDef = getMasterDef(viewerRow.master_id);
        const progressPct = Math.floor(rec.servantPts / 10);
        const threshold = computeIdentifyServantTarget(mDef.stats.int, progressPct);
        const checkMode =
          this.env.ENABLE_DEBUG_TOOLS === "true"
            ? this.getDeterministicReactionCheckMode()
            : "NORMAL";
        const check = rollReactionAttributeCheck(threshold, checkMode);

        attempts[msg.targetSlotIndex] = day;
        viewerCombat.identifyAttemptedDays = attempts;
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(viewerCombat),
          attachment.playerId,
        );

        const sDef = getServantDef(targetRow.servant_id);
        let msgText = "";
        let meritEarned = false;
        if (check.passed) {
          this.ctx.storage.sql.exec(
            `INSERT INTO notebook_entries (
              viewer_player_id, target_player_id, master_pts, servant_pts, base_pts, servant_identified
            ) VALUES (?, ?, ?, ?, ?, 1)
            ON CONFLICT(viewer_player_id, target_player_id) DO UPDATE SET
              servant_identified = 1`,
            attachment.playerId,
            targetRow.player_id,
            rec.masterPts,
            rec.servantPts,
            rec.basePts,
          );
          if (!viewerRow.player_id.startsWith("dummy_") && !targetRow.player_id.startsWith("dummy_")) {
            viewerCombat.yen = (viewerCombat.yen ?? 0) + MERIT_BONUS_YEN;
            this.ctx.storage.sql.exec(
              "UPDATE players SET combat_state = ? WHERE player_id = ?",
              JSON.stringify(viewerCombat),
              attachment.playerId,
            );
            meritEarned = true;
          }
          msgText = `Identify Servant succeeded (1d100: ${check.roll} < ${threshold})! True Name unlocked: ${sDef.trueName} (${sDef.servantClass}).`;
        } else {
          msgText = `Identify Servant failed (1d100: ${check.roll} ≥ ${threshold}): True Name remains unknown.`;
        }

        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_ident_${msg.targetSlotIndex}_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "IDENTIFY_SERVANT_RESULT",
          message: msgText,
          turnNumber,
        });
        if (meritEarned) {
          alerts.push({
            id: `alert_${turnNumber}_${attachment.playerId}_ident_merit_${Date.now()}`,
            recipientPlayerId: attachment.playerId,
            kind: "MERIT_BONUS",
            message: `Intel Merit Bonus: +¥${MERIT_BONUS_YEN} (Servant True Name unlocked)!`,
            turnNumber,
          });
        }
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_TOGGLE_DAY_NIGHT": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const curTurnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
        const nextTurnInDay = curTurnInDay <= 10 ? 11 : 1;
        this.setMeta("turnInDay", String(nextTurnInDay));
        if (nextTurnInDay === 1) {
          this.saveFootprints([]);
          const rows = this.ctx.storage.sql
            .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
            .toArray();
          for (const r of rows) {
            const c = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
            if (c.isSleeping || (c.footprintsRevealedUntilTurn ?? 0) > 0) {
              c.isSleeping = false;
              c.footprintsRevealedUntilTurn = 0;
              this.ctx.storage.sql.exec(
                "UPDATE players SET combat_state = ? WHERE player_id = ?",
                JSON.stringify(c),
                r.player_id,
              );
            }
          }
        }
        if (nextTurnInDay === 11) {
          const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
          const boundedFields = this.loadBoundedFields();
          if (boundedFields.length > 0) {
            const rows = this.ctx.storage.sql
              .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
              .toArray();
            const simPlayers = rows.map((r) => ({
              playerId: r.player_id,
              pos: { x: r.pos_x, y: r.pos_y, z: r.pos_z as HeightLayer },
              eliminated: parseCombatBlob(r.combat_state, r.master_id, r.servant_id).eliminated,
              isDummy: r.player_id.startsWith("dummy_"),
            }));
            const { alerts } = evaluateNightfallBoundedRolls({
              map: this.getCityMap(),
              boundedFields,
              players: simPlayers,
              turnNumber,
              reactionCheckMode: this.getDeterministicReactionCheckMode(),
            });
            if (alerts.length > 0) {
              const nonce = Date.now();
              const existing = this.loadPersonalAlerts();
              this.savePersonalAlerts([
                ...existing,
                ...alerts.map((a) => ({ ...a, id: `${a.id}_dbg_${nonce}` })),
              ]);
            }
          }
          if (day >= 14) {
            const rows = this.ctx.storage.sql
              .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
              .toArray();
            const escAlerts = this.loadPersonalAlerts();
            this.emitEndgameEscalationAlerts({
              targetDay: day,
              targetPhase: "NIGHT",
              turnNumber,
              grailSectorId: this.getGrailSectorId(attachment.roomCode),
              players: rows.map((r) => ({
                playerId: r.player_id,
                eliminated: parseCombatBlob(r.combat_state, r.master_id, r.servant_id).eliminated,
                isDummy: r.player_id.startsWith("dummy_"),
              })),
              alerts: escAlerts,
            });
            this.savePersonalAlerts(escAlerts);
          }
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_ADVANCE_DAY": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const curDay = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const nextDay = Math.min(MAX_WAR_DAYS, curDay + 1);
        if (nextDay > curDay) {
          this.setMeta("day", String(nextDay));
          this.setMeta("turnInDay", "1");
          this.saveFootprints([]);
          const rows = this.ctx.storage.sql
            .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
            .toArray();
          const aliveReal: PlayerRow[] = [];
          const debugDayAlerts = this.loadPersonalAlerts();
          for (const r of rows) {
            if (r.player_id.startsWith("dummy_")) continue;
            const cur = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
            if (cur.eliminated) continue;
            aliveReal.push(r);
            cur.yen += getDailyStipendYen(r.master_id);
            cur.identifyAttemptedDays = {};
            cur.footprintsRevealedUntilTurn = 0;
            const baseUpkeep = getServantDailyManaUpkeep(r.servant_id);
            let nextMat = r.servant_materialized;
            let nextSx = r.servant_pos_x;
            let nextSy = r.servant_pos_y;
            let nextSz = r.servant_pos_z;
            if (baseUpkeep > 0) {
              const masterPaid = Math.min(cur.mana, baseUpkeep);
              cur.mana -= masterPaid;
              const rem = baseUpkeep - masterPaid;
              const servantPaid = Math.min(cur.servantMana, rem);
              cur.servantMana -= servantPaid;
              const shortfall = rem - servantPaid;
              const sDef = getServantDef(r.servant_id);
              if (shortfall > 0) {
                const penalty = Math.max(1, Math.round(cur.servantHpMax * 0.1));
                cur.servantHp = Math.max(1, cur.servantHp - penalty);
                nextMat = 0;
                nextSx = r.pos_x;
                nextSy = r.pos_y;
                nextSz = r.pos_z;
                debugDayAlerts.push({
                  id: `alert_${turnNumber}_${r.player_id}_dawn_upkeep_fail_${Date.now()}`,
                  recipientPlayerId: r.player_id,
                  kind: "MANA_UPKEEP",
                  message: `Dawn Upkeep Shortfall (${shortfall}/${baseUpkeep} Mana unpaid): ${sDef.trueName} collapsed into Spirit Form and took ${penalty} HP starvation damage!`,
                  turnNumber,
                });
              } else {
                debugDayAlerts.push({
                  id: `alert_${turnNumber}_${r.player_id}_dawn_upkeep_${Date.now()}`,
                  recipientPlayerId: r.player_id,
                  kind: "MANA_UPKEEP",
                  message: `Dawn Servant Upkeep paid (${baseUpkeep} Mana for ${sDef.trueName}: ${masterPaid} Master${servantPaid > 0 ? `, ${servantPaid} Servant` : ""}).`,
                  turnNumber,
                });
              }
            }
            this.ctx.storage.sql.exec(
              "UPDATE players SET servant_materialized = ?, servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?, combat_state = ? WHERE player_id = ?",
              nextMat,
              nextSx,
              nextSy,
              nextSz,
              JSON.stringify(cur),
              r.player_id,
            );
          }
          this.savePersonalAlerts(debugDayAlerts);
          // +5%/Day global Master progress
          for (const v of aliveReal) {
            for (const t of aliveReal) {
              if (v.player_id === t.player_id) continue;
              this.applyNotebookDelta(v.player_id, t.player_id, 50, 0, 0);
            }
          }
          // Publish pending obituaries into the new Day's newspaper
          const pendingObits = this.loadPendingObituaries();
          const editions = this.loadPublishedNewspapers();
          editions.push({
            editionDay: nextDay,
            publishedTurn: turnNumber,
            entries: [...pendingObits],
          });
          this.savePublishedNewspapers(editions);
          this.savePendingObituaries([]);
          const newsMsg = `Fuyuki Morning Chronicle (Day ${nextDay}) published at all 8 Newspaper Stands (${pendingObits.length} obituary entry/entries).`;
          const alerts = this.loadPersonalAlerts();
          for (const v of aliveReal) {
            alerts.push({
              id: `alert_${turnNumber}_${v.player_id}_dbg_news_${nextDay}_${Date.now()}`,
              recipientPlayerId: v.player_id,
              kind: "NEWSPAPER_PUBLISHED",
              message: newsMsg,
              turnNumber,
            });
          }
          this.savePersonalAlerts(alerts);
          const escalationAlerts = this.loadPersonalAlerts();
          this.emitEndgameEscalationAlerts({
            targetDay: nextDay,
            targetPhase: "DAY",
            turnNumber,
            grailSectorId: this.getGrailSectorId(attachment.roomCode),
            players: aliveReal.map((r) => ({ playerId: r.player_id, eliminated: false, isDummy: false })),
            alerts: escalationAlerts,
          });
          this.savePersonalAlerts(escalationAlerts);
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_JUMP_DAY": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const targetDay = msg.targetDay;
        if (targetDay !== 10 && targetDay !== 12 && targetDay !== 14) return;
        const targetPhase: DayPhase =
          msg.targetPhase ?? (targetDay === 14 ? "NIGHT" : "DAY");
        const nextTurnInDay = targetPhase === "NIGHT" ? 12 : 1;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);

        this.setMeta("day", String(targetDay));
        this.setMeta("turnInDay", String(nextTurnInDay));
        if (targetPhase === "DAY") {
          this.saveFootprints([]);
        }

        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        const alerts = this.loadPersonalAlerts();
        this.emitEndgameEscalationAlerts({
          targetDay,
          targetPhase,
          turnNumber,
          grailSectorId: this.getGrailSectorId(attachment.roomCode),
          players: rows.map((r) => ({
            playerId: r.player_id,
            eliminated: parseCombatBlob(r.combat_state, r.master_id, r.servant_id).eliminated,
            isDummy: r.player_id.startsWith("dummy_"),
          })),
          alerts,
          forceEmitTarget: true,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_MULTI_TAB_BYPASS": {
        if (!debugEnabled) return;
        this.setMeta("debug_multi_tab_bypass", msg.enabled ? "1" : "0");
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SPAWN_DUMMY": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const dummyId = "dummy_target";
        if (msg.remove) {
          this.ctx.storage.sql.exec("DELETE FROM players WHERE player_id = ?", dummyId);
          this.ctx.storage.sql.exec(
            "DELETE FROM notebook_entries WHERE viewer_player_id = ? OR target_player_id = ?",
            dummyId,
            dummyId,
          );
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const caller = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const occupied = new Set<string>([
          tileKey(caller.pos_x, caller.pos_y, caller.pos_z as HeightLayer),
        ]);
        const cityMap = this.getCityMap();
        const spawnMaster = findAdjacentWalkableTile(
          cityMap,
          { x: caller.pos_x, y: caller.pos_y, z: caller.pos_z as HeightLayer },
          occupied,
        );
        occupied.add(tileKey(spawnMaster.x, spawnMaster.y, spawnMaster.z));
        const spawnServant = findAdjacentWalkableTile(cityMap, spawnMaster, occupied);

        const existingDummy = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            dummyId,
          )
          .toArray();

        const requestedMaster =
          typeof msg.masterId === "string"
            ? FATE_ZERO_MASTERS.find((m) => m.id === msg.masterId)
            : undefined;
        const dummyMasterDef =
          requestedMaster ?? FATE_ZERO_MASTERS.find((m) => m.id === "waver") ?? FATE_ZERO_MASTERS[0];
        const dummyServantMat = msg.servantMaterialized !== false ? 1 : 0;
        const dummyAppearanceId =
          existingDummy[0]?.appearance_id || pickRandomCivilianAppearanceId();
        const dummyCombat = createInitialCombatBlob(dummyMasterDef.id, "artoria");
        dummyCombat.hp = Math.max(120, dummyCombat.hpMax);
        dummyCombat.hpMax = dummyCombat.hp;
        dummyCombat.servantHp = 220;
        dummyCombat.servantHpMax = 220;
        dummyCombat.yen = 300;
        dummyCombat.civilianProfile = generatePlayerCoverProfile({
          usedNames: this.buildUsedCoverNames(dummyId),
          appearanceId: dummyAppearanceId,
        });
        const dummyDisplayName =
          dummyMasterDef.id === "waver" && dummyServantMat === 1
            ? "Training Dummy"
            : `Dummy (${dummyMasterDef.canonName})`;

        if (existingDummy.length > 0) {
          this.ctx.storage.sql.exec(
            `UPDATE players
             SET display_name = ?, master_id = ?,
                 pos_x = ?, pos_y = ?, pos_z = ?,
                 servant_materialized = ?, servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
                 combat_state = ?
             WHERE player_id = ?`,
            dummyDisplayName,
            dummyMasterDef.id,
            spawnMaster.x,
            spawnMaster.y,
            spawnMaster.z,
            dummyServantMat,
            spawnServant.x,
            spawnServant.y,
            spawnServant.z,
            JSON.stringify(dummyCombat),
            dummyId,
          );
        } else {
          this.ctx.storage.sql.exec(
            `INSERT INTO players (
              player_id, reconnect_token, display_name, master_id, servant_id,
              pos_x, pos_y, pos_z, connected, joined_at,
              stamina, stamina_max, movement_mode, ready, pending_path, pending_sprint, pending_stair,
              public_entity_id, appearance_id, last_move_distance, sprinted_last_turn,
              public_servant_id, servant_materialized, servant_pos_x, servant_pos_y, servant_pos_z,
              combat_state
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'COMBAT', 1, '[]', 0, NULL, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?)`,
            dummyId,
            `dummy_tok_${crypto.randomUUID().slice(0, 8)}`,
            dummyDisplayName,
            dummyMasterDef.id,
            "artoria",
            spawnMaster.x,
            spawnMaster.y,
            spawnMaster.z,
            Date.now(),
            130,
            130,
            `civ_${crypto.randomUUID().slice(0, 8)}`,
            dummyAppearanceId,
            `srv_${crypto.randomUUID().slice(0, 8)}`,
            dummyServantMat,
            spawnServant.x,
            spawnServant.y,
            spawnServant.z,
            JSON.stringify(dummyCombat),
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_TELEPORT_SECTOR": {
        if (!debugEnabled) return;
        const cityMap = this.getCityMap();
        const targetSector = cityMap.sectors?.find((s) => s.id === msg.sectorId);
        if (!targetSector) return;
        const dest = getNearestWalkableTile(cityMap, targetSector.centerPoint);
        const me = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const moveServant = msg.moveServant !== false || me.servant_materialized === 0;
        const servantDest = moveServant
          ? findAdjacentWalkableTile(cityMap, dest, new Set([tileKey(dest.x, dest.y, dest.z)]))
          : {
              x: me.servant_pos_x,
              y: me.servant_pos_y,
              z: me.servant_pos_z as HeightLayer,
            };
        this.ctx.storage.sql.exec(
          `UPDATE players
           SET pos_x = ?, pos_y = ?, pos_z = ?,
               servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
               pending_path = '[]', pending_stair = NULL
           WHERE player_id = ?`,
          dest.x,
          dest.y,
          dest.z,
          me.servant_materialized === 1 ? servantDest.x : dest.x,
          me.servant_materialized === 1 ? servantDest.y : dest.y,
          me.servant_materialized === 1 ? servantDest.z : dest.z,
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_JUMP_NEAREST_STATION": {
        if (!debugEnabled) return;
        const cityMap = this.getCityMap();
        const me = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const origin: GridCoord = {
          x: me.pos_x,
          y: me.pos_y,
          z: me.pos_z as HeightLayer,
        };
        const nearest = getNearestTransitStation(cityMap, origin, msg.mode);
        if (!nearest) return;
        const dest = getNearestWalkableTile(cityMap, nearest.pos);
        const combat = parseCombatBlob(me.combat_state, me.master_id, me.servant_id);
        combat.pendingTransit = null;
        const moveServant = msg.moveServant !== false || me.servant_materialized === 0;
        const servantDest = moveServant
          ? findAdjacentWalkableTile(cityMap, dest, new Set([tileKey(dest.x, dest.y, dest.z)]))
          : {
              x: me.servant_pos_x,
              y: me.servant_pos_y,
              z: me.servant_pos_z as HeightLayer,
            };
        this.ctx.storage.sql.exec(
          `UPDATE players
           SET pos_x = ?, pos_y = ?, pos_z = ?,
               servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
               pending_path = '[]', pending_stair = NULL, combat_state = ?
           WHERE player_id = ?`,
          dest.x,
          dest.y,
          dest.z,
          me.servant_materialized === 1 ? servantDest.x : dest.x,
          me.servant_materialized === 1 ? servantDest.y : dest.y,
          me.servant_materialized === 1 ? servantDest.z : dest.z,
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_MAP_PRESET": {
        if (!debugEnabled) return;
        const nextSeed =
          msg.preset === "RANDOM"
            ? generateRandomCityPresetSeed()
            : normalizeCityPresetSeed(msg.preset);
        this.setMeta("map_preset_seed", nextSeed);
        this.setMeta("boundedFields", "[]");
        this.cachedMapSeed = null;
        this.cachedMap = null;
        this.metaCache = null;
        this.metaBundleDirty = false;
        this.metaBatchDepth = 0;
        this.cachedNpcs = null;
        this.lastTurnReplayData = null;
        const cityMap = this.getCityMap();

        // Nudge any unit standing on a newly-locked preset wall to the nearest walkable tile
        const allPlayers = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        for (const row of allPlayers) {
          const mPos = getNearestWalkableTile(cityMap, {
            x: row.pos_x,
            y: row.pos_y,
            z: row.pos_z as HeightLayer,
          });
          const sPos = getNearestWalkableTile(cityMap, {
            x: row.servant_pos_x,
            y: row.servant_pos_y,
            z: row.servant_pos_z as HeightLayer,
          });
          if (
            mPos.x !== row.pos_x ||
            mPos.y !== row.pos_y ||
            sPos.x !== row.servant_pos_x ||
            sPos.y !== row.servant_pos_y
          ) {
            this.ctx.storage.sql.exec(
              `UPDATE players
               SET pos_x = ?, pos_y = ?, pos_z = ?,
                   servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
                   pending_path = '[]', pending_stair = NULL
               WHERE player_id = ?`,
              mPos.x,
              mPos.y,
              mPos.z,
              sPos.x,
              sPos.y,
              sPos.z,
              row.player_id,
            );
          }
        }

        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_BOUNDED_LEVEL": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const targetRow = msg.targetSlotIndex
          ? allRows[msg.targetSlotIndex - 1]
          : allRows.find((r) => r.player_id === attachment.playerId);
        if (!targetRow) return;

        let fields = this.loadBoundedFields();
        if (msg.level === 0) {
          fields = fields.filter((f) => f.ownerPlayerId !== targetRow.player_id);
          this.saveBoundedFields(fields);
          if (msg.bruteForce) {
            const targetCombat = parseCombatBlob(
              targetRow.combat_state,
              targetRow.master_id,
              targetRow.servant_id,
            );
            targetCombat.boundedRebuildCooldownTurns = BOUNDED_FIELD_BRUTE_FORCE_REBUILD_COOLDOWN;
            this.ctx.storage.sql.exec(
              "UPDATE players SET combat_state = ? WHERE player_id = ?",
              JSON.stringify(targetCombat),
              targetRow.player_id,
            );
          }
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const cityMap = this.getCityMap();
        const existingIdx = fields.findIndex((f) => f.ownerPlayerId === targetRow.player_id);
        const claimedIds = new Set(
          fields
            .filter((f) => f.ownerPlayerId !== targetRow.player_id)
            .map((f) => f.buildingId),
        );
        const targetPos: GridCoord = {
          x: targetRow.pos_x,
          y: targetRow.pos_y,
          z: targetRow.pos_z as HeightLayer,
        };
        const currentBuilding = getBuildingAt(cityMap, targetPos.x, targetPos.y);
        const chosenBuilding =
          (msg.buildingId
            ? cityMap.buildings.find((b) => b.id === msg.buildingId)
            : undefined) ??
          (existingIdx >= 0
            ? cityMap.buildings.find((b) => b.id === fields[existingIdx].buildingId)
            : undefined) ??
          (currentBuilding &&
          currentBuilding.isEmptyForBase &&
          !currentBuilding.isLockedPreset &&
          !claimedIds.has(currentBuilding.id)
            ? currentBuilding
            : undefined) ??
          cityMap.buildings.find(
            (b) => b.isEmptyForBase && !b.isLockedPreset && !claimedIds.has(b.id),
          );

        if (!chosenBuilding) return;

        const lv = msg.level as BoundedFieldLevel;
        const maxHp = getBoundedFieldMaxHp(lv, targetRow.master_id);
        const nextField: AuthoritativeBoundedField = {
          id:
            existingIdx >= 0
              ? fields[existingIdx].id
              : `bf_dbg_${targetRow.player_id}`,
          publicFieldId:
            existingIdx >= 0
              ? fields[existingIdx].publicFieldId
              : `bf_pub_${targetRow.public_entity_id}`,
          ownerPlayerId: targetRow.player_id,
          buildingId: chosenBuilding.id,
          sectorId: chosenBuilding.sectorId ?? 1,
          level: lv,
          hp: maxHp,
          hpMax: maxHp,
          status: "ACTIVE",
          buildTurnsRemaining: 0,
          upgradeTargetLevel: null,
          upgradeTurnsRemaining: 0,
          breachedByPlayerIds:
            existingIdx >= 0 ? fields[existingIdx].breachedByPlayerIds : [],
          createdTurn: existingIdx >= 0 ? fields[existingIdx].createdTurn : 1,
        };
        if (existingIdx >= 0) fields[existingIdx] = nextField;
        else fields.push(nextField);

        this.saveBoundedFields(fields);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_GRANT_BOUNDED_KITS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        combat.boundedFieldKits = {
          lv2: combat.boundedFieldKits.lv2 + 2,
          lv3: combat.boundedFieldKits.lv3 + 2,
          lv4: combat.boundedFieldKits.lv4 + 2,
        };
        combat.yen += 500;
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_TELEPORT_BASE_ELIGIBLE": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const cityMap = this.getCityMap();
        const fields = this.loadBoundedFields();
        const claimedByOthers = new Set(
          fields
            .filter((f) => f.ownerPlayerId !== attachment.playerId)
            .map((f) => f.buildingId),
        );
        const candidates = cityMap.buildings.filter(
          (b) => b.isEmptyForBase && !b.isLockedPreset && !claimedByOthers.has(b.id),
        );
        if (candidates.length === 0) return;
        candidates.sort(
          (a, b) =>
            Math.hypot(a.x - row.pos_x, a.y - row.pos_y) -
            Math.hypot(b.x - row.pos_x, b.y - row.pos_y),
        );
        const targetB = candidates[0];
        let dest: GridCoord = {
          x: targetB.x + Math.floor(targetB.width / 2),
          y: targetB.y + Math.floor(targetB.height / 2),
          z: 0,
        };
        for (let ty = targetB.y + 1; ty < targetB.y + targetB.height - 1; ty++) {
          let found = false;
          for (let tx = targetB.x + 1; tx < targetB.x + targetB.width - 1; tx++) {
            const c: GridCoord = { x: tx, y: ty, z: 0 };
            if (isPosInsideBuildingInterior(cityMap, targetB, c) && isTileWalkable(cityMap, tx, ty, 0)) {
              dest = c;
              found = true;
              break;
            }
          }
          if (found) break;
        }
        const moveSrv = msg.moveServant !== false;
        this.ctx.storage.sql.exec(
          `UPDATE players
           SET pos_x = ?, pos_y = ?, pos_z = ?,
               servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
               pending_path = '[]', pending_stair = NULL
           WHERE player_id = ?`,
          dest.x,
          dest.y,
          dest.z,
          moveSrv ? dest.x : row.servant_pos_x,
          moveSrv ? dest.y : row.servant_pos_y,
          moveSrv ? dest.z : row.servant_pos_z,
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_TRIGGER_NIGHT_BASE_ROLL": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const boundedFields = this.loadBoundedFields();
        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        const simPlayers = rows.map((r) => ({
          playerId: r.player_id,
          pos: { x: r.pos_x, y: r.pos_y, z: r.pos_z as HeightLayer },
          eliminated: parseCombatBlob(r.combat_state, r.master_id, r.servant_id).eliminated,
          isDummy: r.player_id.startsWith("dummy_"),
        }));
        const { alerts, outcomes } = evaluateNightfallBoundedRolls({
          map: this.getCityMap(),
          boundedFields,
          players: simPlayers,
          turnNumber,
          reactionCheckMode: this.getDeterministicReactionCheckMode(),
        });
        const nonce = Date.now();
        const existing = this.loadPersonalAlerts();
        if (outcomes.length === 0) {
          this.savePersonalAlerts([
            ...existing,
            {
              id: `alert_${turnNumber}_${attachment.playerId}_night_none_${nonce}`,
              recipientPlayerId: attachment.playerId,
              kind: "BOUNDED_DISTRICT_RUMOR",
              message: "Nightfall Base Check: No active Bounded Fields exist on the map.",
              turnNumber,
            },
          ]);
        } else if (alerts.length === 0) {
          const summary = outcomes
            .map((o) => `S0${o.sectorId} Lv.${o.level} passed (${o.roll} < ${o.threshold})`)
            .join(", ");
          this.savePersonalAlerts([
            ...existing,
            {
              id: `alert_${turnNumber}_${attachment.playerId}_night_pass_${nonce}`,
              recipientPlayerId: attachment.playerId,
              kind: "BOUNDED_DISTRICT_RUMOR",
              message: `Nightfall Base Check: All bases stayed concealed (${summary}).`,
              turnNumber,
            },
          ]);
        } else {
          this.savePersonalAlerts([
            ...existing,
            ...alerts.map((a) => ({ ...a, id: `${a.id}_dbg_${nonce}` })),
          ]);
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_REFILL_SEALS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        for (const r of rows) {
          if (!msg.targetAll && r.player_id !== attachment.playerId) continue;
          const cur = parseCombatBlob(r.combat_state, r.master_id, r.servant_id);
          cur.commandSeals = STARTING_COMMAND_SEALS;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(cur),
            r.player_id,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_TEST_DEATHSTRUCK": {
        if (!this.isDebugToolsEnabled() || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const targetRow = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .toArray()[0];
        if (!targetRow) return;

        const targetCombat = parseCombatBlob(
          targetRow.combat_state,
          targetRow.master_id,
          targetRow.servant_id,
        );
        if (targetCombat.eliminated) return;

        const lethalDamage =
          typeof msg.lethalDamage === "number" && msg.lethalDamage > 0
            ? Math.round(msg.lethalDamage)
            : 9999;
        const alerts = this.loadPersonalAlerts();
        const nonce = Date.now();

        if (isMasterDeathstruck(targetCombat)) {
          targetCombat.hp = Math.max(1, targetCombat.hp);
          alerts.push({
            id: `alert_${turnNumber}_${targetRow.player_id}_dbg_ds_immune_${nonce}`,
            recipientPlayerId: targetRow.player_id,
            kind: "DEATHSTRUCK_BLOCKED",
            message: `[Debug] Master is already DEATHSTRUCK — immune to ${lethalDamage} lethal damage.`,
            turnNumber,
          });
        } else if (
          targetCombat.servantHp > 0 &&
          canTriggerMasterDeathstruck(targetCombat, day)
        ) {
          targetCombat.deathstruckTokens =
            (targetCombat.deathstruckTokens ?? STARTING_DEATHSTRUCK_TOKENS) - 1;
          targetCombat.deathstruckUsedDay = day;
          targetCombat.hp = 1;
          targetCombat.isSleeping = false;
          const existingDs = targetCombat.masterStatuses.find(
            (s) => s.kind === "DEATHSTRUCK",
          );
          if (existingDs) {
            existingDs.turnsRemaining = Math.max(
              existingDs.turnsRemaining,
              DEATHSTRUCK_DURATION_TURNS + 1,
            );
          } else {
            targetCombat.masterStatuses.push({
              kind: "DEATHSTRUCK",
              turnsRemaining: DEATHSTRUCK_DURATION_TURNS + 1,
            });
          }
          alerts.push({
            id: `alert_${turnNumber}_${targetRow.player_id}_dbg_ds_trig_${nonce}`,
            recipientPlayerId: targetRow.player_id,
            kind: "DEATHSTRUCK_TRIGGERED",
            message: `[Debug] DEATHSTRUCK! Master survived ${lethalDamage} lethal damage at 1 HP (${targetCombat.deathstruckTokens} token(s) remaining, used on Day ${day}).`,
            turnNumber,
          });
        } else {
          targetCombat.hp = 0;
          targetCombat.eliminated = true;
          targetCombat.isSleeping = false;
          alerts.push({
            id: `alert_${turnNumber}_${targetRow.player_id}_dbg_ds_elim_${nonce}`,
            recipientPlayerId: targetRow.player_id,
            kind: "DEATHSTRUCK_BLOCKED",
            message: `[Debug] Fatal damage (${lethalDamage}) eliminated Master (tokens: ${targetCombat.deathstruckTokens}, usedDay: ${targetCombat.deathstruckUsedDay ?? "none"}, servantHp: ${targetCombat.servantHp}).`,
            turnNumber,
          });
        }

        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(targetCombat),
          targetRow.player_id,
        );
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_RESET_DEATHSTRUCK": {
        if (!this.isDebugToolsEnabled() || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const targetRow = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .toArray()[0];
        if (!targetRow) return;

        const targetCombat = parseCombatBlob(
          targetRow.combat_state,
          targetRow.master_id,
          targetRow.servant_id,
        );
        targetCombat.deathstruckTokens =
          typeof msg.tokens === "number"
            ? Math.max(0, Math.floor(msg.tokens))
            : STARTING_DEATHSTRUCK_TOKENS;
        if (msg.resetDailyCap !== false) {
          targetCombat.deathstruckUsedDay = null;
        }
        targetCombat.masterStatuses = targetCombat.masterStatuses.filter(
          (s) => s.kind !== "DEATHSTRUCK",
        );
        if (!targetCombat.eliminated && targetCombat.hp <= 1) {
          targetCombat.hp = targetCombat.hpMax;
        }

        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(targetCombat),
          targetRow.player_id,
        );
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${targetRow.player_id}_dbg_ds_reset_${Date.now()}`,
          recipientPlayerId: targetRow.player_id,
          kind: "ITEM_USED",
          message: `[Debug] Reset Deathstruck: ${targetCombat.deathstruckTokens} token(s), usedDay=${targetCombat.deathstruckUsedDay ?? "null"}, HP=${targetCombat.hp}/${targetCombat.hpMax}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_TRIGGER_ANTI_CAMPING_CONTRACT": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const targetRow = msg.targetSlotIndex
          ? allRows[msg.targetSlotIndex - 1]
          : allRows.find(
              (r) =>
                r.player_id !== attachment.playerId &&
                !r.player_id.startsWith("dummy_") &&
                !parseCombatBlob(r.combat_state, r.master_id, r.servant_id).eliminated,
            ) ?? allRows.find((r) => r.player_id === attachment.playerId);
        if (!targetRow) return;

        const targetCombat = parseCombatBlob(
          targetRow.combat_state,
          targetRow.master_id,
          targetRow.servant_id,
        );
        targetCombat.campingTurns = Math.max(
          targetCombat.campingTurns,
          ANTI_CAMPING_THRESHOLD_TURNS + 1,
        );
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(targetCombat),
          targetRow.player_id,
        );

        const cityMap = this.getCityMap();
        const targetSlotIdx =
          allRows.findIndex((r) => r.player_id === targetRow.player_id) + 1;
        const sector = getSectorAt(cityMap, targetRow.pos_x, targetRow.pos_y);
        const sectorId = sector?.id ?? 1;
        const sectorName = sector?.name ?? `Sector 0${sectorId}`;

        const contracts = this.loadChurchContracts();
        const exists = contracts.some(
          (c) => c.status === "ACTIVE" && c.targetPlayerId === targetRow.player_id,
        );
        if (!exists) {
          const contract: AuthoritativeChurchContract = {
            id: `contract_dbg_${turnNumber}_${targetRow.player_id}_${Date.now()}`,
            targetPlayerId: targetRow.player_id,
            targetSlotIndex: targetSlotIdx,
            reason: "CAMPING",
            sectorId,
            sectorName,
            createdTurn: turnNumber,
            rewardSeals: CHURCH_CONTRACT_REWARD_SEALS,
            rewardYen: CHURCH_CONTRACT_REWARD_YEN,
            acceptedByPlayerIds: [],
            status: "ACTIVE",
          };
          contracts.push(contract);
          this.saveChurchContracts(contracts);

          const nonce = Date.now();
          const alerts = this.loadPersonalAlerts();
          for (const r of allRows) {
            if (r.player_id.startsWith("dummy_")) continue;
            alerts.push({
              id: `alert_${turnNumber}_${r.player_id}_dbg_contract_${nonce}`,
              recipientPlayerId: r.player_id,
              kind: "CHURCH_CONTRACT_POSTED",
              message:
                r.player_id === targetRow.player_id
                  ? "Church Bounty Issued: Anti-Camping Contract posted on you (>24 consecutive turns without PvP combat)!"
                  : `Church Seal Contract Posted: A new Mediator bounty is available (+${CHURCH_CONTRACT_REWARD_SEALS} Seal, +¥${CHURCH_CONTRACT_REWARD_YEN}). Visit Sector 06 Church to inspect details and accept.`,
              turnNumber,
            });
          }
          this.savePersonalAlerts(alerts);
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SIMULATE_SLEEP_AMBUSH": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const targetRow = msg.targetSlotIndex
          ? allRows[msg.targetSlotIndex - 1]
          : allRows.find((r) => r.player_id === attachment.playerId);
        if (!targetRow) return;

        const targetCombat = parseCombatBlob(
          targetRow.combat_state,
          targetRow.master_id,
          targetRow.servant_id,
        );
        if (targetCombat.eliminated) return;

        const mDef = getMasterDef(targetRow.master_id);
        const mDerived = computeMasterDerived(mDef.stats, mDef.passiveFlags);
        const dmg = computeFinalDamage({
          rawDamage: 60,
          critMult: SLEEP_AMBUSH_DAMAGE_MULTIPLIER,
          entityMult: 1,
          targetEndReductionPct: mDerived.endDamageReduction,
          otherReductionsPct: 0,
        });
        targetCombat.hp = Math.max(1, targetCombat.hp - dmg);
        targetCombat.isSleeping = false;
        targetCombat.wokenByAlarm = true;
        targetCombat.combatCooldownTurns = 2;

        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ?, movement_mode = 'COMBAT' WHERE player_id = ?",
          JSON.stringify(targetCombat),
          targetRow.player_id,
        );

        const nonce = Date.now();
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${targetRow.player_id}_dbg_ambush_${nonce}`,
          recipientPlayerId: targetRow.player_id,
          kind: "SLEEP_AMBUSH_WOKEN",
          message: `SLEEP AMBUSH! Simulated enemy strike dealt ${dmg} dmg (100% Hit · 2× Damage) — woken up immediately!`,
          turnNumber,
        });
        if (targetRow.player_id !== attachment.playerId) {
          alerts.push({
            id: `alert_${turnNumber}_${attachment.playerId}_dbg_ambush_atk_${nonce}`,
            recipientPlayerId: attachment.playerId,
            kind: "SLEEP_AMBUSH_WOKEN",
            message: `Simulated Sleep Ambush struck Slot #${msg.targetSlotIndex ?? "?"} for ${dmg} dmg (Guaranteed 100% Hit · 2× Damage) and woke them up!`,
            turnNumber,
          });
        }
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_TELEPORT_CHURCH":
      case "DEBUG_TELEPORT_HOTEL": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const cityMap = this.getCityMap();
        const candidates =
          msg.type === "DEBUG_TELEPORT_CHURCH"
            ? cityMap.buildings.filter((b) => b.shopType === "CHURCH")
            : cityMap.buildings.filter((b) => b.category === "HOTEL");
        if (candidates.length === 0) return;

        candidates.sort(
          (a, b) =>
            Math.hypot(a.x - row.pos_x, a.y - row.pos_y) -
            Math.hypot(b.x - row.pos_x, b.y - row.pos_y),
        );
        const targetB = candidates[0];
        let dest: GridCoord = {
          x: targetB.x + Math.floor(targetB.width / 2),
          y: targetB.y + Math.floor(targetB.height / 2),
          z: 0,
        };
        for (let ty = targetB.y + 1; ty < targetB.y + targetB.height - 1; ty++) {
          let found = false;
          for (let tx = targetB.x + 1; tx < targetB.x + targetB.width - 1; tx++) {
            const c: GridCoord = { x: tx, y: ty, z: 0 };
            if (isPosInsideBuildingInterior(cityMap, targetB, c) && isTileWalkable(cityMap, tx, ty, 0)) {
              dest = c;
              found = true;
              break;
            }
          }
          if (found) break;
        }
        const moveSrv = msg.moveServant !== false;
        this.ctx.storage.sql.exec(
          `UPDATE players
           SET pos_x = ?, pos_y = ?, pos_z = ?,
               servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
               pending_path = '[]', pending_stair = NULL
           WHERE player_id = ?`,
          dest.x,
          dest.y,
          dest.z,
          moveSrv ? dest.x : row.servant_pos_x,
          moveSrv ? dest.y : row.servant_pos_y,
          moveSrv ? dest.z : row.servant_pos_z,
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_KILL_NEARBY_NPC": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
        const timeInfo = getTurnTimeInfo(turnInDay);
        const me = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const npcs = this.loadNpcs();
        const candidates = npcs.filter((n) => isNpcActiveInPhase(n, timeInfo.phase));
        if (candidates.length === 0) return;
        candidates.sort(
          (a, b) =>
            Math.hypot(a.pos.x - me.pos_x, a.pos.y - me.pos_y) -
            Math.hypot(b.pos.x - me.pos_x, b.pos.y - me.pos_y),
        );
        const victim = candidates[0];
        victim.alive = false;
        this.saveNpcs(npcs);

        const cityMap = this.getCityMap();
        const sec = getSectorAt(cityMap, victim.pos.x, victim.pos.y);
        const sectorId = sec?.id ?? victim.homeSectorId ?? 1;
        const sectorName = sec?.name ?? `Sector 0${sectorId}`;
        const pendingObits = this.loadPendingObituaries();
        pendingObits.push({
          id: `obit_dbg_npc_${turnNumber}_${victim.npcId}_${Date.now()}`,
          victimName: victim.fullName,
          sectorId,
          sectorName,
          day,
          clockText: timeInfo.clockText,
          turnNumber,
        });
        this.savePendingObituaries(pendingObits);

        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_dbg_kill_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "IDENTIFY_SERVANT_RESULT",
          message: `[Debug] Slain NPC: ${victim.fullName} in Sector 0${sectorId} at ${timeInfo.clockText} (queued for Newspaper).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "SHOP_PURCHASE": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const row = rows.find((r) => r.player_id === attachment.playerId);
        if (!row) return;
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Cannot use shops while eliminated or sleeping.",
          });
          return;
        }
        const cityMap = this.getCityMap();
        const masterPos: GridCoord = {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        };
        const nearbyShop = getNearbyInteractiveShop(cityMap, masterPos);
        if (!nearbyShop || nearbyShop.shopType !== msg.shopType) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Stand adjacent to the shop counter inside the building to purchase.",
          });
          return;
        }
        const shopDef = SHOP_DEFINITIONS[msg.shopType];
        if (!shopDef || !shopDef.items.some((i) => i.id === msg.itemId)) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Selected item is not sold at this shop.",
          });
          return;
        }
        if (msg.shopType === "BLACK_MARKET") {
          const matchStock = this.ensureBlackMarketStock();
          if (!isBlackMarketItemAvailable(msg.itemId, matchStock)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "That Black Market item is not stocked in this match's 6-item contraband rotation.",
            });
            return;
          }
        }
        if (msg.itemId === "DISGUISE_SWAP" && combat.boutiqueDisguiseUsed) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "You can only use Boutique Disguise Swap once per match.",
          });
          return;
        }
        const globalDisguiseCount = this.loadBoutiqueDisguiseCount();
        const hasKireiChurchDiscount = combat.masterStatuses.some(
          (s) => s.kind === "KIREI_CHURCH_DISCOUNT" && s.turnsRemaining > 0,
        );
        const price = getItemEffectivePrice(
          msg.itemId,
          row.master_id,
          globalDisguiseCount,
          hasKireiChurchDiscount,
        );
        if ((combat.yen ?? 0) < price) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Not enough Yen (¥${combat.yen ?? 0}/${price}).`,
          });
          return;
        }

        combat.inventory = combat.inventory ?? createEmptyInventory();
        const catalogName = getCatalogEntry(msg.itemId)?.name ?? msg.itemId;
        let purchaseNote = `${shopDef.name}: Purchased ${catalogName}${price > 0 ? ` (-¥${price})` : " (Free)"}.`;

        switch (msg.itemId) {
          case "QUICK_MEAL": {
            const masterCursed = combat.masterStatuses.some(
              (s) => s.kind === "CURSED_WOUND" && s.turnsRemaining > 0,
            );
            const prevHp = combat.hp;
            const prevSta = row.stamina;
            if (!masterCursed) {
              combat.hp = Math.min(combat.hpMax, combat.hp + 60);
            }
            const nextSta = Math.min(row.stamina_max, row.stamina + 40);
            this.ctx.storage.sql.exec(
              "UPDATE players SET stamina = ? WHERE player_id = ?",
              nextSta,
              row.player_id,
            );
            purchaseNote = `Diner Quick Meal: +${combat.hp - prevHp} HP${masterCursed ? " [Cursed Wound blocked]" : ""}, +${nextSta - prevSta} Sta (-¥${price}).`;
            break;
          }
          case "TAKEOUT_SNACK":
          case "ARCANE_MINE":
          case "SMOKE_GRENADE":
          case "ARCANE_ALARM":
          case "MANA_JEWEL":
          case "FRAG_GRENADE":
          case "FLASHBANG_GRENADE":
          case "EMP_JAMMER":
          case "BREACHING_CHARGE":
          case "ADRENALINE_SYRINGE":
          case "COMBAT_MEDKIT":
          case "KEVLAR_VEST":
          case "MYSTIC_AEGIS_CHARM":
          case "SERVANT_ETHER_VIAL":
          case "OVERCLOCK_ELIXIR":
          case "OPTICAL_CLOAK":
          case "VENOM_CALTROPS":
          case "THERMAL_GOGGLES":
          case "DECOY_BEACON":
          case "ENERGY_DRINK":
          case "INVESTIGATE_PERSON": {
            const res = addConsumableToInventory(combat.inventory, msg.itemId as ConsumableItemId, 1);
            if (!res.ok) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: res.reason ?? "Inventory full (4 slots max, stack max 3).",
              });
              return;
            }
            combat.inventory = res.inventory;
            break;
          }
          case "SKATEBOARD":
          case "INLINE_SKATES":
          case "ROAD_BICYCLE": {
            const gearId = msg.itemId as MobilityGearId;
            const gDef = getMobilityGearDefinition(gearId);
            if (
              (combat.inventory.equippedMobility ?? "NONE") === gearId &&
              (combat.inventory.equippedMobilityTurnsRemaining ?? 0) >=
                MOBILITY_GEAR_DURATION_TURNS
            ) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `You already have a fresh ${gDef.name} equipped.`,
              });
              return;
            }
            combat.inventory.equippedMobility = gearId;
            combat.inventory.equippedMobilityTurnsRemaining = MOBILITY_GEAR_DURATION_TURNS;
            purchaseNote = `Equipped ${gDef.name} (${MOBILITY_GEAR_DURATION_TURNS}t durability, -¥${price}).`;
            break;
          }
          case "TACTICAL_PISTOL":
          case "SNIPER_RIFLE":
          case "RUNIC_DAGGER":
          case "SAWED_OFF_SHOTGUN":
          case "SUPPRESSED_PISTOL":
          case "ANTI_MATERIEL_RIFLE":
          case "TRANQUILIZER_RIFLE":
          case "SHOCK_BATON": {
            const wId = msg.itemId as WeaponItemId;
            const wDef = getWeaponDefinition(wId);
            if (combat.inventory.equippedWeapon === wId) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `You already have ${wDef.name} equipped.`,
              });
              return;
            }
            combat.inventory.equippedWeapon = wId;
            if (wDef.ammoKey && wDef.initialAmmo && wDef.maxAmmo) {
              const nextRounds = Math.min(
                wDef.maxAmmo,
                Math.max(combat.ammo[wDef.ammoKey] ?? 0, wDef.initialAmmo),
              );
              combat.ammo[wDef.ammoKey] = nextRounds;
              purchaseNote = `Equipped ${wDef.name} (${nextRounds}/${wDef.maxAmmo} rounds loaded, -¥${price}).`;
            } else {
              purchaseNote = `Equipped ${wDef.name} (-¥${price}).`;
            }
            break;
          }
          case "AMMO_PISTOL_ROUNDS": {
            const cur = combat.ammo.pistolAmmo ?? 0;
            if (cur >= PISTOL_MAX_AMMO) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Pistol ammo already at maximum capacity (${PISTOL_MAX_AMMO}).`,
              });
              return;
            }
            combat.ammo.pistolAmmo = Math.min(PISTOL_MAX_AMMO, cur + PISTOL_REFILL_PACK);
            purchaseNote = `Black Market: Bought Pistol Rounds (${combat.ammo.pistolAmmo}/${PISTOL_MAX_AMMO}, -¥${price}).`;
            break;
          }
          case "AMMO_SNIPER_ROUNDS": {
            const cur = combat.ammo.sniperAmmo ?? 0;
            if (cur >= SNIPER_MAX_AMMO) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Sniper ammo already at maximum capacity (${SNIPER_MAX_AMMO}).`,
              });
              return;
            }
            combat.ammo.sniperAmmo = Math.min(SNIPER_MAX_AMMO, cur + SNIPER_REFILL_PACK);
            purchaseNote = `Black Market: Bought Sniper Rounds (${combat.ammo.sniperAmmo}/${SNIPER_MAX_AMMO}, -¥${price}).`;
            break;
          }
          case "AMMO_ORIGIN_BULLET": {
            if (combat.ammo.originBullets >= ORIGIN_BULLETS_MAX) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Origin Bullets already at maximum cap (${ORIGIN_BULLETS_MAX}).`,
              });
              return;
            }
            combat.ammo.originBullets = Math.min(ORIGIN_BULLETS_MAX, combat.ammo.originBullets + 1);
            break;
          }
          case "AMMO_C4_CHARGE": {
            if (combat.ammo.c4Charges >= C4_CHARGES_MAX) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `C4 Charges already at maximum cap (${C4_CHARGES_MAX}).`,
              });
              return;
            }
            combat.ammo.c4Charges = Math.min(C4_CHARGES_MAX, combat.ammo.c4Charges + 1);
            break;
          }
          case "AMMO_BLACK_KEYS": {
            const curKeys = combat.ammo.blackKeys ?? 0;
            if (curKeys >= BLACK_KEYS_MAX) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: `Black Keys already at maximum cap (${BLACK_KEYS_MAX}).`,
              });
              return;
            }
            combat.ammo.blackKeys = Math.min(BLACK_KEYS_MAX, curKeys + 3);
            break;
          }
          case "FREE_BLACK_KEYS": {
            if (row.master_id !== "kirei") {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Only Kirei Kotomine can claim Free Black Keys at the Church.",
              });
              return;
            }
            const curKeys = combat.ammo.blackKeys ?? 0;
            if (curKeys >= 6) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Free Black Keys already replenished up to Church cap (6).",
              });
              return;
            }
            combat.ammo.blackKeys = 6;
            purchaseNote = `Church Armory: Kirei replenished Black Keys (${combat.ammo.blackKeys}/6).`;
            break;
          }
          case "CHURCH_BLESSING": {
            combat.masterStatuses = combat.masterStatuses.filter(
              (s) =>
                s.kind !== "SILENCED" &&
                s.kind !== "ROOTED" &&
                s.kind !== "BLINDED" &&
                s.kind !== "POISONED" &&
                s.kind !== "BLEEDING" &&
                s.kind !== "GANDR_CURSE" &&
                s.kind !== "SEAL_BROKEN" &&
                s.kind !== "SILENT_PARASITE" &&
                s.kind !== "REVEALED",
            );
            const existing = combat.masterStatuses.find((s) => s.kind === "CHURCH_BLESSING");
            if (existing) existing.turnsRemaining = Math.max(existing.turnsRemaining, CHURCH_BLESSING_TURNS);
            else combat.masterStatuses.push({ kind: "CHURCH_BLESSING", turnsRemaining: CHURCH_BLESSING_TURNS });
            purchaseNote = `Church Protective Blessing granted: cleansed Master debuffs & +10% Damage Resistance (${CHURCH_BLESSING_TURNS}t).`;
            break;
          }
          case "SPIRITUAL_PURIFICATION": {
            const srvCursed = combat.servantStatuses.some(
              (s) => s.kind === "CURSED_WOUND" && s.turnsRemaining > 0,
            );
            if (!srvCursed) {
              const gain = Math.round(combat.servantHpMax * 0.35);
              combat.servantHp = Math.min(combat.servantHpMax, combat.servantHp + gain);
            }
            purchaseNote = srvCursed
              ? `Shrine Spiritual Purification: HP heal blocked by Cursed Wound (-¥${price}).`
              : `Shrine Spiritual Purification: Servant healed up to +35% HP (-¥${price}).`;
            break;
          }
          case "ETHER_INFUSION": {
            const gain = Math.round(combat.servantManaMax * 0.4);
            combat.servantMana = Math.min(combat.servantManaMax, combat.servantMana + gain);
            purchaseNote = `Shrine Ether Infusion: Servant restored up to +40% Mana (-¥${price}).`;
            break;
          }
          case "FULL_RESTORATION": {
            const srvCursed = combat.servantStatuses.some(
              (s) => s.kind === "CURSED_WOUND" && s.turnsRemaining > 0,
            );
            const hpGain = Math.round(combat.servantHpMax * 0.5);
            const manaGain = Math.round(combat.servantManaMax * 0.5);
            if (!srvCursed) {
              combat.servantHp = Math.min(combat.servantHpMax, combat.servantHp + hpGain);
            }
            combat.servantMana = Math.min(combat.servantManaMax, combat.servantMana + manaGain);
            combat.servantStatuses = combat.servantStatuses.filter(
              (s) =>
                s.kind !== "ROOTED" &&
                s.kind !== "SILENCED" &&
                s.kind !== "BLINDED" &&
                s.kind !== "POISONED" &&
                s.kind !== "BLEEDING" &&
                s.kind !== "GANDR_CURSE" &&
                s.kind !== "SILENT_PARASITE" &&
                s.kind !== "REVEALED",
            );
            purchaseNote = srvCursed
              ? `Shrine Full Restoration: +50% Servant Mana & cleansed debuffs (HP heal blocked by Cursed Wound, -¥${price}).`
              : `Shrine Full Restoration: +50% Servant HP & Mana & cleansed debuffs (-¥${price}).`;
            break;
          }
          case "SECTOR_RUMOR": {
            const sectorId =
              typeof msg.targetSectorId === "number" && msg.targetSectorId >= 1 && msg.targetSectorId <= 8
                ? msg.targetSectorId
                : getSectorAt(cityMap, masterPos.x, masterPos.y)?.id ?? 5;
            const secDef = cityMap.sectors?.find((s) => s.id === sectorId);
            const cutoff = turnNumber - INFORMANT_RUMOR_WINDOW_TURNS;
            const visits = this.loadSectorVisits().filter(
              (v) =>
                v.sectorId === sectorId &&
                v.turnNumber >= cutoff &&
                v.visitorPlayerId !== row.player_id,
            );
            const uniqueVisitors = new Set(visits.map((v) => v.visitorPlayerId)).size;
            const activeBf = this.loadBoundedFields().some(
              (bf) =>
                bf.status === "ACTIVE" &&
                bf.sectorId === sectorId &&
                bf.ownerPlayerId !== row.player_id,
            );
            purchaseNote = `Informant Rumor (${secDef?.name ?? `Sector 0${sectorId}`}): ${uniqueVisitors} rival Master(s) passed through in last ${INFORMANT_RUMOR_WINDOW_TURNS}t; active rival Bounded Field: ${activeBf ? "YES" : "NO"}.`;
            break;
          }
          case "TARGET_DOSSIER": {
            if (!msg.targetSlotIndex) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Select an already-spotted rival in Target Dossier.",
              });
              return;
            }
            const targetRow = rows[msg.targetSlotIndex - 1];
            if (!targetRow || targetRow.player_id === row.player_id) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Invalid rival slot selected for Target Dossier.",
              });
              return;
            }
            const nb = this.loadNotebookMap(row.player_id).get(targetRow.player_id);
            if (!nb || (nb.masterPts <= 0 && nb.servantPts <= 0)) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Target must already be spotted (>0% Notebook intel) before buying a Dossier.",
              });
              return;
            }
            const track: "MASTER" | "SERVANT" =
              msg.dossierBar ??
              (nb.masterPts < 1000 ? "MASTER" : "SERVANT");
            const meritRes = this.applyNotebookDelta(
              row.player_id,
              targetRow.player_id,
              track === "MASTER" ? 150 : 0,
              track === "SERVANT" ? 150 : 0,
              0,
            );
            if (meritRes.masterJustCompleted || meritRes.servantJustCompleted) {
              combat.yen = (combat.yen ?? 0) + MERIT_BONUS_YEN;
              const alerts = this.loadPersonalAlerts();
              alerts.push({
                id: `alert_${turnNumber}_${row.player_id}_dossier_merit_${Date.now()}`,
                recipientPlayerId: row.player_id,
                kind: "MERIT_BONUS",
                message: `Intel Merit Bonus: +¥${MERIT_BONUS_YEN}!`,
                turnNumber,
              });
              this.savePersonalAlerts(alerts);
            }
            purchaseNote = `Target Dossier (Slot #${msg.targetSlotIndex}): +15% ${track === "MASTER" ? "Master" : "Servant"} Notebook progress (-¥${price}).`;
            break;
          }
          case "DISGUISE_SWAP": {
            let nextAppearance = pickRandomCivilianAppearanceId(
              Math.floor(Math.random() * 1000),
            );
            if (nextAppearance === row.appearance_id) {
              nextAppearance = pickRandomCivilianAppearanceId(
                Math.floor(Math.random() * 1000) + 17,
              );
            }
            this.ctx.storage.sql.exec(
              "UPDATE players SET appearance_id = ? WHERE player_id = ?",
              nextAppearance,
              row.player_id,
            );
            const dropResult = this.ctx.storage.sql
              .exec<{ viewer_player_id: string }>(
                "SELECT viewer_player_id FROM notebook_entries WHERE target_player_id = ? AND master_pts >= 1000",
                row.player_id,
              )
              .toArray();
            if (dropResult.length > 0) {
              this.ctx.storage.sql.exec(
                "UPDATE notebook_entries SET master_pts = ? WHERE target_player_id = ? AND master_pts >= 1000",
                BOUTIQUE_DISGUISE_DROP_PTS,
                row.player_id,
              );
            }
            combat.boutiqueDisguiseUsed = true;
            this.saveBoutiqueDisguiseCount(globalDisguiseCount + 1);
            purchaseNote = `Boutique Disguise Swap: Adopted new civilian attire (1/match used; future Disguise price increased for all Masters) & dropped ${dropResult.length} maxed rival Master profile(s) back to 65% (-¥${price}).`;
            break;
          }
          case "BOUNDED_KIT_LV2": {
            combat.boundedFieldKits.lv2 += 1;
            break;
          }
          case "BOUNDED_KIT_LV3": {
            combat.boundedFieldKits.lv3 += 1;
            break;
          }
          case "BOUNDED_KIT_LV4": {
            combat.boundedFieldKits.lv4 += 1;
            break;
          }
        }

        combat.yen = Math.max(0, (combat.yen ?? 0) - price);
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const turnPurchases = this.loadShopPurchasesThisTurn();
        turnPurchases.push({ buyerPlayerId: row.player_id, shopType: msg.shopType });
        this.saveShopPurchasesThisTurn(turnPurchases);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_shop_${msg.itemId}_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "SHOP_NOTICE",
          message: purchaseNote,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "SHOP_PAWN_ITEM": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) return;
        const cityMap = this.getCityMap();
        const nearbyShop = getNearbyInteractiveShop(cityMap, {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        });
        if (!nearbyShop || nearbyShop.shopType !== "JEWELER") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Stand at the Harbor Arcane Jeweler counter to pawn items.",
          });
          return;
        }
        combat.inventory = combat.inventory ?? createEmptyInventory();
        const sellValue = getPawnSellValue(msg.kind, msg.itemId);
        if (sellValue <= 0) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "This item cannot be pawned.",
          });
          return;
        }
        if (msg.kind === "WEAPON") {
          if (combat.inventory.equippedWeapon !== msg.itemId) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "That weapon is not currently equipped.",
            });
            return;
          }
          combat.inventory.equippedWeapon = "STARTER_WEAPON";
        } else if (msg.kind === "MOBILITY_GEAR") {
          if ((combat.inventory.equippedMobility ?? "NONE") !== msg.itemId) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "That mobility gear is not currently equipped.",
            });
            return;
          }
          combat.inventory.equippedMobility = "NONE";
          combat.inventory.equippedMobilityTurnsRemaining = 0;
        } else {
          const rm = removeConsumableFromInventory(combat.inventory, msg.itemId as ConsumableItemId, 1);
          if (!rm.ok) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Item not found in inventory.",
            });
            return;
          }
          combat.inventory = rm.inventory;
        }
        combat.yen = (combat.yen ?? 0) + sellValue;
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_pawn_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "SHOP_NOTICE",
          message: `Arcane Jeweler Pawn: Sold ${getCatalogEntry(msg.itemId as ShopCatalogItemId)?.name ?? msg.itemId} for +¥${sellValue}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "PICKUP_GROUND_LOOT": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) return;
        const drops = this.loadGroundDrops();
        const idx = drops.findIndex((d) => d.id === msg.dropId);
        if (idx < 0) return;
        const drop = drops[idx];
        const dist = Math.hypot(drop.pos.x - row.pos_x, drop.pos.y - row.pos_y);
        if (drop.pos.z !== (row.pos_z as HeightLayer) || dist > 1.5) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "Stand within 1 tile on the same floor to pick up ground loot.",
          });
          return;
        }
        combat.inventory = combat.inventory ?? createEmptyInventory();
        const pickedLabels: string[] = [];
        if (drop.weapon) {
          const prevW = combat.inventory.equippedWeapon;
          const prevWDef = prevW !== "STARTER_WEAPON" ? getWeaponDefinition(prevW) : null;
          const prevAmmo =
            prevWDef?.ammoKey ? (combat.ammo[prevWDef.ammoKey] ?? 0) : undefined;
          const pickedWDef = getWeaponDefinition(drop.weapon);
          if (pickedWDef.ammoKey && pickedWDef.maxAmmo) {
            const pickedAmmo = drop.weaponAmmo ?? pickedWDef.initialAmmo ?? 0;
            combat.ammo[pickedWDef.ammoKey] = Math.min(
              pickedWDef.maxAmmo,
              (combat.ammo[pickedWDef.ammoKey] ?? 0) + pickedAmmo,
            );
          }
          combat.inventory.equippedWeapon = drop.weapon;
          pickedLabels.push(pickedWDef.name);
          if (prevW !== "STARTER_WEAPON") {
            drop.weapon = prevW;
            drop.weaponAmmo = prevAmmo;
            if (prevWDef?.ammoKey) {
              combat.ammo[prevWDef.ammoKey] = 0;
            }
          } else {
            drop.weapon = undefined;
            drop.weaponAmmo = undefined;
          }
        }
        const remainingConsumables: typeof drop.consumables = [];
        for (const stack of drop.consumables) {
          let left = stack.quantity;
          while (left > 0) {
            const added = addConsumableToInventory(combat.inventory, stack.itemId, 1);
            if (!added.ok) break;
            combat.inventory = added.inventory;
            left -= 1;
            pickedLabels.push(getCatalogEntry(stack.itemId)?.name ?? stack.itemId);
          }
          if (left > 0) {
            remainingConsumables.push({ itemId: stack.itemId, quantity: left });
          }
        }
        drop.consumables = remainingConsumables;
        if (!drop.weapon && drop.consumables.length === 0) {
          drops.splice(idx, 1);
        }
        this.saveGroundDrops(drops);
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_loot_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "SHOP_NOTICE",
          message:
            pickedLabels.length > 0
              ? `Picked up ground loot: ${pickedLabels.join(", ")}.`
              : "Inventory full — could not pick up remaining items.",
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_ADD_YEN": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const amount = typeof msg.amount === "number" ? msg.amount : 1000;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        combat.yen = Math.max(0, (combat.yen ?? 0) + amount);
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_GRANT_ALL_ITEMS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        combat.inventory = {
          equippedWeapon: "TACTICAL_PISTOL",
          consumables: [
            { itemId: "SMOKE_GRENADE", quantity: 2 },
            { itemId: "ARCANE_MINE", quantity: 2 },
            { itemId: "INVESTIGATE_PERSON", quantity: 2 },
            { itemId: "MANA_JEWEL", quantity: 2 },
          ],
        };
        combat.ammo.originBullets = Math.max(combat.ammo.originBullets, 3);
        combat.ammo.c4Charges = Math.max(combat.ammo.c4Charges, 2);
        combat.ammo.blackKeys = BLACK_KEYS_MAX;
        combat.ammo.pistolAmmo = PISTOL_MAX_AMMO;
        combat.ammo.sniperAmmo = SNIPER_MAX_AMMO;
        combat.boundedFieldKits = { lv2: 2, lv3: 2, lv4: 2 };
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_TELEPORT_SHOP": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const cityMap = this.getCityMap();
        const dest = findShopCounterInteractionTile(cityMap, msg.shopType);
        if (!dest) return;
        const moveSrv = msg.moveServant !== false;
        this.ctx.storage.sql.exec(
          `UPDATE players
           SET pos_x = ?, pos_y = ?, pos_z = ?,
               servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
               pending_path = '[]', pending_stair = NULL
           WHERE player_id = ?`,
          dest.x,
          dest.y,
          dest.z,
          moveSrv ? dest.x : row.servant_pos_x,
          moveSrv ? dest.y : row.servant_pos_y,
          moveSrv ? dest.z : row.servant_pos_z,
          attachment.playerId,
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SPAWN_FOOTPRINT_TRAILS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const cityMap = this.getCityMap();
        const z = row.pos_z as HeightLayer;
        const trails: Array<{ trailIndex: number; steps: Array<[number, number]> }> = [
          {
            trailIndex: 1,
            steps: [
              [-2, 0],
              [-1, 0],
              [0, 0],
              [1, 0],
              [2, 0],
            ],
          },
          {
            trailIndex: 2,
            steps: [
              [0, -2],
              [0, -1],
              [0, 0],
              [0, 1],
              [0, 2],
            ],
          },
          {
            trailIndex: 3,
            steps: [
              [-2, 1],
              [-1, 1],
              [0, 0],
              [1, -1],
              [2, -1],
            ],
          },
        ];
        const nextFootprints = this.loadFootprints();
        for (const t of trails) {
          const ownerId = `dbg_trail_${t.trailIndex}`;
          const colorHex = getFootprintTrailColor(t.trailIndex);
          for (let i = 0; i < t.steps.length; i++) {
            const [dx0, dy0] = t.steps[i];
            const prev = t.steps[Math.max(0, i - 1)];
            const tx = row.pos_x + dx0;
            const ty = row.pos_y + dy0;
            if (!isTileWalkable(cityMap, tx, ty, z)) continue;
            const dirX = Math.sign(dx0 - prev[0]) || Math.sign(dx0) || 1;
            const dirY = Math.sign(dy0 - prev[1]) || Math.sign(dy0);
            const idx = nextFootprints.findIndex(
              (f) => f.ownerPlayerId === ownerId && f.pos.x === tx && f.pos.y === ty && f.pos.z === z,
            );
            const mark: AuthoritativeFootprintMark = {
              ownerPlayerId: ownerId,
              trailIndex: t.trailIndex,
              colorHex,
              pos: { x: tx, y: ty, z },
              dirX,
              dirY,
              turnNumber,
            };
            if (idx >= 0) nextFootprints[idx] = mark;
            else nextFootprints.push(mark);
          }
        }
        this.saveFootprints(nextFootprints);
        if (msg.revealNow !== false) {
          const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
          combat.footprintsRevealedUntilTurn = turnNumber + 1;
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(combat),
            row.player_id,
          );
        }
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_REROLL_BLACK_MARKET": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const nextStock = selectBlackMarketMatchStock();
        this.saveBlackMarketStock(nextStock);
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_bm_reroll_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "SHOP_NOTICE",
          message: `Black Market 6-item stock rerolled: ${nextStock
            .map((id) => getCatalogEntry(id)?.name ?? id)
            .join(", ")}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_GRANT_BLACK_MARKET_ITEM": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        combat.inventory = combat.inventory ?? createEmptyInventory();
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        let note = "";

        if (msg.itemId in WEAPON_DEFINITIONS) {
          const wDef = getWeaponDefinition(msg.itemId as WeaponItemId);
          combat.inventory.equippedWeapon = wDef.id;
          if (wDef.ammoKey && wDef.initialAmmo && wDef.maxAmmo) {
            combat.ammo[wDef.ammoKey] = Math.min(
              wDef.maxAmmo,
              Math.max(combat.ammo[wDef.ammoKey] ?? 0, wDef.initialAmmo),
            );
          }
          note = `[Debug Grant] Equipped ${wDef.name}.`;
        } else if (msg.itemId in CONSUMABLE_DEFINITIONS) {
          const cDef = getConsumableDefinition(msg.itemId as ConsumableItemId);
          let res = addConsumableToInventory(combat.inventory, cDef.id, 1);
          if (!res.ok && combat.inventory.consumables.length > 0) {
            combat.inventory = {
              ...combat.inventory,
              consumables: combat.inventory.consumables.slice(1),
            };
            res = addConsumableToInventory(combat.inventory, cDef.id, 1);
          }
          if (!res.ok) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: res.reason ?? "Could not add Black Market item to bag.",
            });
            return;
          }
          combat.inventory = res.inventory;
          note = `[Debug Grant] Added 1× ${cDef.name} to bag.`;
        } else {
          return;
        }

        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_debug_bm_${msg.itemId}_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "SHOP_NOTICE",
          message: note,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_SWAP_MASTER": {
        if (!debugEnabled) return;
        const mDef = FATE_ZERO_MASTERS.find((m) => m.id === msg.masterId);
        if (!mDef) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Unknown Master archetype "${msg.masterId}".`,
          });
          return;
        }
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        const md = computeMasterDerived(mDef.stats, mDef.passiveFlags);
        combat.hpMax = md.hpMax;
        combat.hp = md.hpMax;
        combat.manaMax = md.manaMax;
        combat.mana = md.manaMax;
        combat.shield = 0;
        combat.masterBarrierShield = 0;
        combat.volumenCooldownTurns = 0;
        combat.masterCooldowns = {};
        combat.pendingMasterAction = null;
        if (mDef.id === "kirei") {
          combat.ammo.blackKeys = Math.max(combat.ammo.blackKeys ?? 0, 6);
        } else if (mDef.id === "kiritsugu") {
          combat.ammo.originBullets = Math.max(combat.ammo.originBullets, 3);
          combat.ammo.c4Charges = Math.max(combat.ammo.c4Charges, 2);
        } else if (mDef.id === "tokiomi") {
          if (!combat.inventory) combat.inventory = createEmptyInventory();
          const curJewels =
            combat.inventory.consumables.find((c) => c.itemId === "MANA_JEWEL")?.quantity ?? 0;
          if (curJewels < 3) {
            combat.inventory = addConsumableToInventory(
              combat.inventory,
              "MANA_JEWEL",
              3 - curJewels,
            ).inventory;
          }
        }
        this.ctx.storage.sql.exec(
          "UPDATE players SET master_id = ?, stamina = ?, stamina_max = ?, combat_state = ?, ready = 0 WHERE player_id = ?",
          mDef.id,
          md.staminaMax,
          md.staminaMax,
          JSON.stringify(combat),
          row.player_id,
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_swap_master_${mDef.id}_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "ITEM_USED",
          message: `[Debug] Swapped Master archetype live to ${mDef.canonName} (${mDef.title}): HP ${md.hpMax}, Mana ${md.manaMax}, Sta ${md.staminaMax}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_SWAP_SERVANT": {
        if (!debugEnabled) return;
        const sDef = FATE_ZERO_SERVANTS.find((s) => s.id === msg.servantId);
        if (!sDef) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Unknown Servant archetype "${msg.servantId}".`,
          });
          return;
        }
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        const sd = computeServantDerived(sDef.stats, sDef);
        combat.servantHpMax = sd.hpMax;
        combat.servantHp = sd.hpMax;
        combat.servantManaMax = sd.manaMax;
        combat.servantMana = sd.manaMax;
        combat.servantShield = 0;
        combat.servantBarrierShield = 0;
        combat.invisibleAirActive = false;
        combat.servantCooldowns = {};
        combat.servantStatuses = [];
        combat.pendingServantAction = null;
        combat.pendingServantMovePath = [];
        combat.pendingServantStairTarget = null;
        combat.tetherOutTurns = 0;
        combat.ridingCarryActive = false;
        combat.knightOfOwnerMode = null;
        combat.knightOfOwnerTurns = 0;
        combat.presenceConcealed = sDef.id === "hassan";
        this.ctx.storage.sql.exec(
          "UPDATE players SET servant_id = ?, combat_state = ?, ready = 0 WHERE player_id = ?",
          sDef.id,
          JSON.stringify(combat),
          row.player_id,
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_swap_servant_${sDef.id}_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "ITEM_USED",
          message: `[Debug] Swapped Servant archetype live to ${sDef.servantClass} · ${sDef.trueName}: HP ${sd.hpMax}, Mana ${sd.manaMax}, Mov ${sDef.mov}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_FILL_SERVANT_MANA": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        combat.servantMana = combat.servantManaMax;
        combat.servantCooldowns = {};
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_fill_srv_mana_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "MANA_UPKEEP",
          message: `[Debug] Filled Servant Mana (${combat.servantMana}/${combat.servantManaMax}) & reset NP cooldown.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_REFILL_BLACK_KEYS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        combat.ammo.blackKeys = Math.max(combat.ammo.blackKeys ?? 0, 6);
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_refill_keys_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "ITEM_USED",
          message: `[Debug] Refilled Black Keys (${combat.ammo.blackKeys} in belt).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_GRANT_MANA_JEWELS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (!combat.inventory) combat.inventory = createEmptyInventory();
        combat.inventory = addConsumableToInventory(combat.inventory, "MANA_JEWEL", 3).inventory;
        const total =
          combat.inventory.consumables.find((c) => c.itemId === "MANA_JEWEL")?.quantity ?? 0;
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_grant_jewels_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "ITEM_USED",
          message: `[Debug] Granted +3 Mana Jewels (${total} in inventory).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "SET_SPY_SWARM_INTENT": {
        if (this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        if (combat.eliminated || combat.isSleeping) return;

        const swarms = this.loadSpySwarms();
        const swarm = swarms.find(
          (s) => s.ownerPlayerId === attachment.playerId && s.turnsRemaining > 0,
        );
        if (!swarm) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "No active Spy Swarm to control.",
          });
          return;
        }
        const cityMap = this.getCityMap();
        const ownerSector = getSectorAt(cityMap, row.pos_x, row.pos_y)?.id;
        const sectorOk = (pt: GridCoord): boolean => {
          if (!ownerSector) return true;
          const ptSec = getSectorAt(cityMap, pt.x, pt.y)?.id;
          return ptSec !== undefined ? areSectorsSameOrAdjacent(cityMap, ownerSector, ptSec) : true;
        };

        if (msg.tailEntityId) {
          const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
          const curTime = getTurnTimeInfo(turnInDay);
          const allRows = this.ctx.storage.sql
            .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
            .toArray();
          const targetRow = allRows.find((r) => r.public_entity_id === msg.tailEntityId);
          if (targetRow) {
            if (targetRow.player_id === row.player_id) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Invalid Spy Swarm tail target.",
              });
              return;
            }
            const tCombat = parseCombatBlob(
              targetRow.combat_state,
              targetRow.master_id,
              targetRow.servant_id,
            );
            if (tCombat.eliminated) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Target is already eliminated.",
              });
              return;
            }
            const tSector = getSectorAt(cityMap, targetRow.pos_x, targetRow.pos_y)?.id;
            if (ownerSector && tSector && !areSectorsSameOrAdjacent(cityMap, ownerSector, tSector)) {
              this.sendToSocket(ws, {
                type: "ERROR",
                message: "Target is beyond Spy Swarm range (Current + Adjacent Sector).",
              });
              return;
            }
            swarm.tailTargetPlayerId = targetRow.player_id;
            swarm.tailTargetNpcId = null;
            swarm.pendingPath = [];
            this.saveSpySwarms(swarms);
            this.broadcastPersonalizedSnapshots(attachment.roomCode);
            return;
          }

          const targetNpc = this.loadNpcs().find(
            (n) => isNpcActiveInPhase(n, curTime.phase) && n.publicEntityId === msg.tailEntityId,
          );
          if (!targetNpc) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Invalid Spy Swarm tail target.",
            });
            return;
          }
          const npcSector = getSectorAt(cityMap, targetNpc.pos.x, targetNpc.pos.y)?.id;
          if (ownerSector && npcSector && !areSectorsSameOrAdjacent(cityMap, ownerSector, npcSector)) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Target is beyond Spy Swarm range (Current + Adjacent Sector).",
            });
            return;
          }
          swarm.tailTargetPlayerId = null;
          swarm.tailTargetNpcId = targetNpc.npcId;
          swarm.pendingPath = [];
          this.saveSpySwarms(swarms);
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const rawPath = Array.isArray(msg.path) ? msg.path : [];
        if (rawPath.length > SPY_SWARM_MOV) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: `Spy Swarm path exceeds MOV ${SPY_SWARM_MOV}.`,
          });
          return;
        }
        let cur = { ...swarm.pos };
        for (const step of rawPath) {
          if (
            step.z !== cur.z ||
            Math.abs(step.x - cur.x) + Math.abs(step.y - cur.y) !== 1 ||
            !isTileWalkable(cityMap, step.x, step.y, step.z) ||
            !sectorOk(step)
          ) {
            this.sendToSocket(ws, {
              type: "ERROR",
              message: "Invalid Spy Swarm patrol path (must stay walkable within Current + Adjacent Sector).",
            });
            return;
          }
          cur = { ...step };
        }
        swarm.pendingPath = rawPath.map((pt) => ({ ...pt }));
        swarm.tailTargetPlayerId = null;
        swarm.tailTargetNpcId = null;
        this.saveSpySwarms(swarms);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_DRAIN_SERVANT_MANA": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        const drain = typeof msg.amount === "number" && msg.amount > 0 ? Math.round(msg.amount) : 200;
        combat.servantMana = Math.max(0, combat.servantMana - drain);
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_drain_srv_mana_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "MANA_UPKEEP",
          message: `[Debug] Drained ${drain} Servant Mana (now ${combat.servantMana}/${combat.servantManaMax}).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_DRAIN_MASTER_MANA": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        const nextMana =
          typeof msg.amount === "number" && msg.amount > 0
            ? Math.max(0, combat.mana - Math.round(msg.amount))
            : 0;
        combat.mana = nextMana;
        this.ctx.storage.sql.exec(
          "UPDATE players SET combat_state = ? WHERE player_id = ?",
          JSON.stringify(combat),
          row.player_id,
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_drain_master_mana_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "MANA_UPKEEP",
          message: `[Debug] Drained Master Mana to ${combat.mana}/${combat.manaMax}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_PUBLISH_NEWSPAPER_NOW": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        const pendingObits = this.loadPendingObituaries();
        const editions = this.loadPublishedNewspapers();
        const latestDay = editions.reduce((acc, e) => Math.max(acc, e.editionDay), 0);
        const editionDay = Math.max(day, latestDay + (editions.length > 0 ? 1 : 0));
        editions.push({
          editionDay,
          publishedTurn: turnNumber,
          entries: [...pendingObits],
        });
        this.savePublishedNewspapers(editions);
        this.savePendingObituaries([]);

        const rows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        const msgText = `Fuyuki Morning Chronicle (Day ${editionDay}) published at all 8 Newspaper Stands (${pendingObits.length} obituary entry/entries).`;
        const alerts = this.loadPersonalAlerts();
        for (const r of rows) {
          if (r.player_id.startsWith("dummy_")) continue;
          alerts.push({
            id: `alert_${turnNumber}_${r.player_id}_pubnews_${editionDay}_${Date.now()}`,
            recipientPlayerId: r.player_id,
            kind: "NEWSPAPER_PUBLISHED",
            message: msgText,
            turnNumber,
          });
        }
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_SPAWN_NEARBY_NPC": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const cityMap = this.getCityMap();
        const origin: GridCoord = {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        };
        const candidates: GridCoord[] = [
          { x: origin.x + 1, y: origin.y, z: origin.z },
          { x: origin.x - 1, y: origin.y, z: origin.z },
          { x: origin.x, y: origin.y + 1, z: origin.z },
          { x: origin.x, y: origin.y - 1, z: origin.z },
        ];
        const npcs = this.loadNpcs();
        const occupied = new Set(
          npcs.filter((n) => n.alive).map((n) => tileKey(n.pos.x, n.pos.y, n.pos.z)),
        );
        const spawnTile =
          candidates.find(
            (c) =>
              isTileWalkable(cityMap, c.x, c.y, c.z) &&
              !isInsideChurchBuilding(cityMap, c) &&
              !occupied.has(tileKey(c.x, c.y, c.z)),
          ) ??
          candidates.find((c) => isTileWalkable(cityMap, c.x, c.y, c.z)) ??
          origin;
        const idx = npcs.length;
        const stamp = Date.now().toString(36);
        const sectorId = getSectorAt(cityMap, spawnTile.x, spawnTile.y)?.id ?? 1;
        const spawned: AuthoritativeNpcState = {
          npcId: `npc_dbg_${stamp}_${idx}`,
          publicEntityId: `civ_npc_dbg_${stamp}_${idx}`,
          appearanceId: pickRandomCivilianAppearanceId(idx + Math.floor(Math.random() * 1000)),
          fullName: getCitizenNameByIndex(idx),
          homeSectorId: sectorId,
          nightShift: true,
          pos: { ...spawnTile },
          routeIndex: 0,
          waypointIndex: 0,
          direction: 1,
          lastMoveDistance: 0,
          alive: true,
        };
        npcs.push(spawned);
        this.saveNpcs(npcs);
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_dbg_npc_${stamp}`,
          recipientPlayerId: row.player_id,
          kind: "NIGHT_HUNT_SUCCESS",
          message: `[Debug] Spawned active Day/Night NPC (${spawned.fullName}) at (${spawnTile.x},${spawnTile.y},z=${spawnTile.z}).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_SPAWN_NPC_CLUSTER": {
        if (!this.isDebugToolsEnabled() || this.getMeta("status") !== "ACTIVE") return;
        const targetCount = Math.max(1, Math.min(10, Math.floor(msg.count ?? 5)));
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const cityMap = this.getCityMap();
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
        const isNight = getTurnTimeInfo(turnInDay).phase === "NIGHT";
        const npcs = this.loadNpcs();
        const occupied = new Set(
          npcs.filter((n) => n.alive).map((n) => tileKey(n.pos.x, n.pos.y, n.pos.z)),
        );

        const spawnTiles: GridCoord[] = [];
        for (let radius = 1; radius <= 12 && spawnTiles.length < targetCount; radius++) {
          for (let dy = -radius; dy <= radius && spawnTiles.length < targetCount; dy++) {
            for (let dx = -radius; dx <= radius && spawnTiles.length < targetCount; dx++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
              const tx = row.pos_x + dx;
              const ty = row.pos_y + dy;
              const candidate: GridCoord = { x: tx, y: ty, z: 0 };
              if (!isTileWalkable(cityMap, tx, ty, 0)) continue;
              if (isInsideChurchBuilding(cityMap, candidate)) continue;
              if (cityMap.buildings.some((b) => isPosInsideBuildingInterior(cityMap, b, candidate))) {
                continue;
              }
              const key = tileKey(tx, ty, 0);
              if (occupied.has(key)) continue;
              occupied.add(key);
              spawnTiles.push(candidate);
            }
          }
        }

        const stamp = Date.now().toString(36);
        for (let i = 0; i < spawnTiles.length; i++) {
          const spawnTile = spawnTiles[i];
          const idx = npcs.length;
          const sectorId = getSectorAt(cityMap, spawnTile.x, spawnTile.y)?.id ?? 1;
          npcs.push({
            npcId: `npc_dbg_${stamp}_${idx}`,
            publicEntityId: `civ_npc_dbg_${stamp}_${idx}`,
            appearanceId: pickRandomCivilianAppearanceId(idx + Math.floor(Math.random() * 1000)),
            fullName: getCitizenNameByIndex(idx),
            homeSectorId: sectorId,
            nightShift: isNight,
            pos: { ...spawnTile },
            routeIndex: 0,
            waypointIndex: 0,
            direction: 1,
            lastMoveDistance: 0,
            alive: true,
          });
        }
        this.saveNpcs(npcs);

        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_dbg_npc_cluster_${stamp}`,
          recipientPlayerId: row.player_id,
          kind: "NIGHT_HUNT_SUCCESS",
          message: `[Debug] Spawned ${spawnTiles.length} active ${isNight ? "Night" : "Day"} civilian NPC(s) near (${row.pos_x},${row.pos_y}).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_FORCE_ALL_READY": {
        if (!this.isDebugToolsEnabled()) return;
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (status !== "LOBBY") return;
        this.ctx.storage.sql.exec(
          "UPDATE players SET lobby_ready = 1 WHERE player_id NOT LIKE 'dummy_%' AND (connected = 1 OR is_bot = 1)",
        );
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SKIP_OR_REPLAY_INTRO": {
        if (!this.isDebugToolsEnabled()) return;
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (msg.mode === "SKIP") {
          if (status === "COUNTDOWN") {
            if (this.getMeta("introReplayOnly") === "1") {
              this.setMeta("introReplayOnly", "0");
            } else {
              await this.launchMatchIntoLoading(attachment.roomCode);
            }
          } else if (
            status !== "LOADING" &&
            status !== "APPEARANCE_REVEAL" &&
            status !== "SUMMONING"
          ) {
            return;
          }

          this.setMeta("introReplayOnly", "0");
          this.setMeta("status", "ACTIVE");
          this.saveIntroAcks([]);
          this.setStartPhaseEndsAt(null);
          this.setMeta("timerPaused", "0");
          this.setMeta("remainingMsWhenPaused", "");
          await this.scheduleTurnAlarm(this.getTurnDurationMs());
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        if (msg.mode === "REPLAY") {
          if (
            status !== "ACTIVE" &&
            status !== "LOADING" &&
            status !== "APPEARANCE_REVEAL" &&
            status !== "SUMMONING"
          ) {
            return;
          }
          const countdownEndsAt = Date.now() + INTRO_COUNTDOWN_MS;
          this.setMeta("introReplayOnly", "1");
          this.setMeta("status", "COUNTDOWN");
          this.saveIntroAcks([]);
          this.setStartPhaseEndsAt(countdownEndsAt);
          this.setMeta("turnEndsAt", "");
          await this.ctx.storage.setAlarm(countdownEndsAt);
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }
        return;
      }


      case "DEBUG_DAMAGE_DUMMY": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const dummyRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id LIKE 'dummy_%'`)
          .toArray();
        if (dummyRows.length === 0) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "[Debug] Spawn a Training Dummy first.",
          });
          return;
        }
        for (const dRow of dummyRows) {
          const dCombat = parseCombatBlob(dRow.combat_state, dRow.master_id, dRow.servant_id);
          dCombat.hp = Math.max(1, Math.floor(dCombat.hpMax * 0.5));
          dCombat.servantHp = Math.max(1, Math.floor(dCombat.servantHpMax * 0.5));
          this.ctx.storage.sql.exec(
            "UPDATE players SET combat_state = ? WHERE player_id = ?",
            JSON.stringify(dCombat),
            dRow.player_id,
          );
        }
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_dbg_dmg_dummy_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "ITEM_USED",
          message: `[Debug] Set ${dummyRows.length} Training Dummy unit(s) to 50% HP (triggers <70% HP Sadistic Adrenaline chase).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }


      case "DEBUG_FILL_LOBBY_BOTS": {
        if (!debugEnabled) return;
        const status = (this.getMeta("status") as RoomStatus | null) ?? "LOBBY";
        if (this.isMatchStarted() || status !== "LOBBY") {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "[Debug] Bots can only be added or cleared in the Waiting Room (LOBBY).",
          });
          return;
        }
        if (msg.clear) {
          this.ctx.storage.sql.exec("DELETE FROM players WHERE is_bot = 1");
          await this.syncRoomDirectory(attachment.roomCode);
          this.broadcastPersonalizedSnapshots(attachment.roomCode);
          return;
        }

        const existingRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const targetTotal =
          typeof msg.count === "number"
            ? clamp(Math.floor(msg.count), 1, MAX_PLAYERS_PER_ROOM)
            : MAX_PLAYERS_PER_ROOM;
        const needed = Math.max(0, targetTotal - existingRows.length);
        const takenMasters = new Set(existingRows.map((r) => r.master_id));
        const freeMasters = FATE_ZERO_MASTERS.filter((m) => !takenMasters.has(m.id));
        const botCount = Math.min(needed, freeMasters.length);

        for (let i = 0; i < botCount; i++) {
          const mDef = freeMasters[i];
          const placeholderServant = FATE_ZERO_SERVANTS[0];
          const botId = `bot_${crypto.randomUUID().slice(0, 8)}`;
          const botToken = `bot_tok_${crypto.randomUUID().slice(0, 8)}`;
          const spawnIdx = (existingRows.length + i) % STREET_SPAWN_OFFSETS.length;
          const spawn = STREET_SPAWN_OFFSETS[spawnIdx];
          const sMax = getMasterStaminaMax(mDef.id);
          const botCombat = createInitialCombatBlob(mDef.id, placeholderServant.id);
          this.ctx.storage.sql.exec(
            `INSERT INTO players (
              player_id, reconnect_token, display_name, master_id, servant_id,
              pos_x, pos_y, pos_z, connected, joined_at,
              stamina, stamina_max, movement_mode, ready, lobby_ready, is_bot,
              pending_path, pending_sprint, pending_stair,
              public_entity_id, appearance_id, last_move_distance, sprinted_last_turn,
              public_servant_id, servant_materialized, servant_pos_x, servant_pos_y, servant_pos_z,
              combat_state
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'EXPLORATION', 0, 1, 1, '[]', 0, NULL, ?, ?, 0, 0, ?, 0, ?, ?, ?, ?)`,
            botId,
            botToken,
            `Bot ${mDef.canonName.split(" ")[0]}`,
            mDef.id,
            placeholderServant.id,
            spawn.x,
            spawn.y,
            spawn.z,
            Date.now() + i + 1,
            sMax,
            sMax,
            `civ_${crypto.randomUUID().slice(0, 8)}`,
            pickRandomCivilianAppearanceId(i),
            `srv_${crypto.randomUUID().slice(0, 8)}`,
            spawn.x,
            spawn.y,
            spawn.z,
            JSON.stringify(botCombat),
          );
        }

        await this.syncRoomDirectory(attachment.roomCode);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_CONFIGURE_DUMMY": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const dummyId = "dummy_target";
        const caller = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const existingDummy = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            dummyId,
          )
          .toArray()[0];

        const masterDef =
          (msg.masterId
            ? FATE_ZERO_MASTERS.find((m) => m.id === msg.masterId)
            : existingDummy
              ? FATE_ZERO_MASTERS.find((m) => m.id === existingDummy.master_id)
              : undefined) ??
          FATE_ZERO_MASTERS.find((m) => m.id === "waver") ??
          FATE_ZERO_MASTERS[0];
        const servantDef =
          (msg.servantId
            ? FATE_ZERO_SERVANTS.find((s) => s.id === msg.servantId)
            : existingDummy
              ? FATE_ZERO_SERVANTS.find((s) => s.id === existingDummy.servant_id)
              : undefined) ?? FATE_ZERO_SERVANTS[0];

        const servantMaterialized =
          msg.servantMaterialized !== undefined
            ? msg.servantMaterialized
            : existingDummy
              ? existingDummy.servant_materialized === 1
              : true;
        const hpPct = clamp(msg.hpPct ?? 100, 1, 100);
        const servantHpPct = clamp(msg.servantHpPct ?? msg.hpPct ?? 100, 1, 100);

        const cityMap = this.getCityMap();
        const callerPos: GridCoord = {
          x: caller.pos_x,
          y: caller.pos_y,
          z: caller.pos_z as HeightLayer,
        };
        const occupied = new Set<string>([tileKey(callerPos.x, callerPos.y, callerPos.z)]);
        if (caller.servant_materialized === 1) {
          occupied.add(
            tileKey(caller.servant_pos_x, caller.servant_pos_y, caller.servant_pos_z as HeightLayer),
          );
        }

        let spawnMaster = findAdjacentWalkableTile(cityMap, callerPos, occupied);
        if (typeof msg.distanceTiles === "number" && msg.distanceTiles > 1) {
          const targetDist = Math.round(msg.distanceTiles);
          let bestTile: GridCoord | null = null;
          let bestDiff = Number.POSITIVE_INFINITY;
          for (let y = 1; y < cityMap.height - 1; y++) {
            for (let x = 1; x < cityMap.width - 1; x++) {
              if (!isTileWalkable(cityMap, x, y, callerPos.z)) continue;
              if (occupied.has(tileKey(x, y, callerPos.z))) continue;
              const d = Math.abs(x - callerPos.x) + Math.abs(y - callerPos.y);
              const diff = Math.abs(d - targetDist);
              if (diff < bestDiff) {
                bestDiff = diff;
                bestTile = { x, y, z: callerPos.z };
              }
            }
          }
          if (bestTile) spawnMaster = bestTile;
        }
        occupied.add(tileKey(spawnMaster.x, spawnMaster.y, spawnMaster.z));
        const spawnServant = findAdjacentWalkableTile(cityMap, spawnMaster, occupied);

        const dummyCombat = createInitialCombatBlob(masterDef.id, servantDef.id);
        dummyCombat.hpMax = Math.max(120, dummyCombat.hpMax);
        dummyCombat.hp = Math.max(1, Math.round((dummyCombat.hpMax * hpPct) / 100));
        dummyCombat.servantHp = Math.max(
          1,
          Math.round((dummyCombat.servantHpMax * servantHpPct) / 100),
        );
        dummyCombat.yen = 500;
        dummyCombat.presenceConcealed = servantDef.id === "hassan";

        const md = computeMasterDerived(masterDef.stats, masterDef.passiveFlags);
        const dummyName = `Dummy (${masterDef.canonName.split(" ")[0]} · ${servantDef.servantClass})`;

        if (existingDummy) {
          this.ctx.storage.sql.exec(
            `UPDATE players
             SET display_name = ?, master_id = ?, servant_id = ?,
                 stamina = ?, stamina_max = ?,
                 pos_x = ?, pos_y = ?, pos_z = ?,
                 servant_materialized = ?, servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?,
                 combat_state = ?, ready = 1
             WHERE player_id = ?`,
            dummyName,
            masterDef.id,
            servantDef.id,
            md.staminaMax,
            md.staminaMax,
            spawnMaster.x,
            spawnMaster.y,
            spawnMaster.z,
            servantMaterialized ? 1 : 0,
            spawnServant.x,
            spawnServant.y,
            spawnServant.z,
            JSON.stringify(dummyCombat),
            dummyId,
          );
        } else {
          this.ctx.storage.sql.exec(
            `INSERT INTO players (
              player_id, reconnect_token, display_name, master_id, servant_id,
              pos_x, pos_y, pos_z, connected, joined_at,
              stamina, stamina_max, movement_mode, ready, lobby_ready, is_bot,
              pending_path, pending_sprint, pending_stair,
              public_entity_id, appearance_id, last_move_distance, sprinted_last_turn,
              public_servant_id, servant_materialized, servant_pos_x, servant_pos_y, servant_pos_z,
              combat_state
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'COMBAT', 1, 1, 0, '[]', 0, NULL, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?)`,
            dummyId,
            `dummy_tok_${crypto.randomUUID().slice(0, 8)}`,
            dummyName,
            masterDef.id,
            servantDef.id,
            spawnMaster.x,
            spawnMaster.y,
            spawnMaster.z,
            Date.now(),
            md.staminaMax,
            md.staminaMax,
            `civ_${crypto.randomUUID().slice(0, 8)}`,
            pickRandomCivilianAppearanceId(),
            `srv_${crypto.randomUUID().slice(0, 8)}`,
            servantMaterialized ? 1 : 0,
            spawnServant.x,
            spawnServant.y,
            spawnServant.z,
            JSON.stringify(dummyCombat),
          );
        }

        this.saveDebugDummyConfig({
          masterId: masterDef.id,
          servantId: servantDef.id,
          servantMaterialized,
          hpPct,
          servantHpPct,
          ...(msg.distanceTiles !== undefined ? { distanceTiles: msg.distanceTiles } : {}),
        });

        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_cfg_dummy_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "ITEM_USED",
          message: `[Debug] Configured ${dummyName}: Master ${hpPct}% HP, Servant ${servantMaterialized ? `Materialized ${servantHpPct}% HP` : "Spirit Form"}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SET_DUMMY_ACTION": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const dummyId = "dummy_target";
        const dummyRow = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            dummyId,
          )
          .toArray()[0];
        if (!dummyRow) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "[Debug] Spawn or configure a Training Dummy first.",
          });
          return;
        }
        const dummyCombat = parseCombatBlob(
          dummyRow.combat_state,
          dummyRow.master_id,
          dummyRow.servant_id,
        );
        const callerRow = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();

        const targetTag = msg.action?.targetEntityId ?? "";
        const movePath = Array.isArray(msg.movePath) ? msg.movePath : [];
        let mode: DebugDummyActionMode["mode"] = "IDLE";
        let shopType: ShopType | undefined;
        let summaryLabel = "Idle";

        if (!msg.action && movePath.length === 0) {
          dummyCombat.pendingMasterAction = null;
          dummyCombat.pendingServantAction = null;
          dummyCombat.pendingServantMovePath = [];
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = '[]', combat_state = ? WHERE player_id = ?",
            JSON.stringify(dummyCombat),
            dummyId,
          );
          this.saveDebugDummyActionMode({ actor: msg.actor, action: null, movePath: [], mode: "IDLE" });
          this.saveDebugDummyDebuffKind(null);
        } else if (targetTag.startsWith("DEBUG_DEBUFF:")) {
          const kind = targetTag.slice("DEBUG_DEBUFF:".length) as StatusEffectKind;
          mode = "DEBUFF_ME";
          summaryLabel = `Inflict ${kind} on You`;
          dummyCombat.pendingMasterAction = null;
          dummyCombat.pendingServantAction = null;
          dummyCombat.pendingServantMovePath = [];
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = '[]', combat_state = ? WHERE player_id = ?",
            JSON.stringify(dummyCombat),
            dummyId,
          );
          this.saveDebugDummyDebuffKind(kind);
          this.saveDebugDummyActionMode({
            actor: msg.actor ?? "MASTER",
            action: msg.action,
            movePath: [],
            mode,
          });
        } else if (targetTag.startsWith("DEBUG_SHOP_BUY")) {
          mode = "SHOP_BUY";
          const rawShop = targetTag.split(":")[1] as ShopType | undefined;
          shopType = rawShop || undefined;
          summaryLabel = `Shop Purchase (${shopType ?? "Nearest/Diner"})`;
          dummyCombat.pendingMasterAction = null;
          dummyCombat.pendingServantAction = null;
          dummyCombat.pendingServantMovePath = [];
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = '[]', combat_state = ? WHERE player_id = ?",
            JSON.stringify(dummyCombat),
            dummyId,
          );
          this.saveDebugDummyDebuffKind(null);
          this.saveDebugDummyActionMode({
            actor: "MASTER",
            action: msg.action,
            movePath: [],
            mode,
            ...(shopType ? { shopType } : {}),
          });
        } else if (
          targetTag === "DEBUG_BUFF_GOLDEN_ARMOR" ||
          targetTag === "DEBUG_BUFF_ELEGANT_BARRIER" ||
          targetTag === "DEBUG_BUFF_SHIELD"
        ) {
          mode = "BUFF_SELF";
          summaryLabel = "Buff Golden Armor / Barrier / Shield";
          dummyCombat.pendingMasterAction = null;
          dummyCombat.pendingServantAction = null;
          dummyCombat.pendingServantMovePath = [];
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = '[]', combat_state = ? WHERE player_id = ?",
            JSON.stringify(dummyCombat),
            dummyId,
          );
          this.saveDebugDummyDebuffKind(null);
          this.saveDebugDummyActionMode({
            actor: "SERVANT",
            action: msg.action,
            movePath: [],
            mode,
          });
        } else if (targetTag === "DEBUG_MOVE_AWAY" || (!msg.action && movePath.length > 0)) {
          mode = "MOVE_AWAY";
          summaryLabel = "Move Away 3t";
          dummyCombat.pendingMasterAction = null;
          dummyCombat.pendingServantAction = null;
          dummyCombat.pendingServantMovePath = movePath;
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = ?, combat_state = ? WHERE player_id = ?",
            JSON.stringify(movePath),
            JSON.stringify(dummyCombat),
            dummyId,
          );
          this.saveDebugDummyDebuffKind(null);
          this.saveDebugDummyActionMode({
            actor: msg.actor ?? "SERVANT",
            action: null,
            movePath,
            mode,
          });
        } else if (msg.action) {
          mode = "ATTACK_ME";
          const actor: CombatActorKind = msg.actor ?? msg.action.actor ?? "SERVANT";
          const resolvedTargetId =
            msg.action.targetEntityId ??
            (actor === "SERVANT" && callerRow.servant_materialized === 1
              ? callerRow.public_servant_id
              : callerRow.public_entity_id);
          const queued: QueuedCombatAction = {
            ...msg.action,
            actor,
            targetEntityId: resolvedTargetId,
          };
          if (actor === "MASTER") {
            dummyCombat.pendingMasterAction = queued;
          } else {
            dummyCombat.pendingServantAction = queued;
          }
          if (movePath.length > 0) {
            dummyCombat.pendingServantMovePath = movePath;
          }
          this.ctx.storage.sql.exec(
            "UPDATE players SET pending_path = ?, combat_state = ? WHERE player_id = ?",
            JSON.stringify(movePath),
            JSON.stringify(dummyCombat),
            dummyId,
          );
          summaryLabel = `${actor} ${queued.slot}`;
          this.saveDebugDummyDebuffKind(null);
          this.saveDebugDummyActionMode({
            actor,
            action: queued,
            movePath,
            mode,
          });
        }

        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_dummy_act_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "ITEM_USED",
          message: `[Debug] Queued Dummy behavior for next turn resolve: ${summaryLabel}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SPAWN_ENEMY_BOUNDED": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const caller = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        let targetOwner =
          msg.targetSlotIndex !== undefined
            ? allRows[msg.targetSlotIndex - 1]
            : allRows.find((r) => r.player_id !== attachment.playerId);

        if (!targetOwner) {
          const dummyId = "dummy_target";
          const dMaster = FATE_ZERO_MASTERS.find((m) => m.id === "kayneth") ?? FATE_ZERO_MASTERS[0];
          const dServant = FATE_ZERO_SERVANTS[0];
          const dCombat = createInitialCombatBlob(dMaster.id, dServant.id);
          const md = computeMasterDerived(dMaster.stats, dMaster.passiveFlags);
          this.ctx.storage.sql.exec(
            `INSERT INTO players (
              player_id, reconnect_token, display_name, master_id, servant_id,
              pos_x, pos_y, pos_z, connected, joined_at,
              stamina, stamina_max, movement_mode, ready, lobby_ready, is_bot,
              pending_path, pending_sprint, pending_stair,
              public_entity_id, appearance_id, last_move_distance, sprinted_last_turn,
              public_servant_id, servant_materialized, servant_pos_x, servant_pos_y, servant_pos_z,
              combat_state
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'COMBAT', 1, 1, 0, '[]', 0, NULL, ?, ?, 0, 0, ?, 1, ?, ?, ?, ?)`,
            dummyId,
            `dummy_tok_${crypto.randomUUID().slice(0, 8)}`,
            `Dummy (${dMaster.canonName.split(" ")[0]})`,
            dMaster.id,
            dServant.id,
            caller.pos_x,
            caller.pos_y,
            caller.pos_z,
            Date.now(),
            md.staminaMax,
            md.staminaMax,
            `civ_${crypto.randomUUID().slice(0, 8)}`,
            pickRandomCivilianAppearanceId(),
            `srv_${crypto.randomUUID().slice(0, 8)}`,
            caller.pos_x,
            caller.pos_y,
            caller.pos_z,
            JSON.stringify(dCombat),
          );
          targetOwner = this.ctx.storage.sql
            .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`, dummyId)
            .one();
        }

        const cityMap = this.getCityMap();
        const callerPos: GridCoord = {
          x: caller.pos_x,
          y: caller.pos_y,
          z: caller.pos_z as HeightLayer,
        };
        const candidateBuildings = cityMap.buildings.filter(
          (b) => b.isEmptyForBase && !b.isLockedPreset,
        );
        const chosenBuilding =
          (msg.buildingId
            ? candidateBuildings.find((b) => b.id === msg.buildingId)
            : undefined) ??
          candidateBuildings.sort((a, b) => {
            const da = Math.hypot(a.x + a.width / 2 - callerPos.x, a.y + a.height / 2 - callerPos.y);
            const db = Math.hypot(b.x + b.width / 2 - callerPos.x, b.y + b.height / 2 - callerPos.y);
            return da - db;
          })[0];

        if (!chosenBuilding) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "[Debug] No base-eligible building found on map.",
          });
          return;
        }

        const level = (msg.level ?? 4) as BoundedFieldLevel;
        const maxHp = getBoundedFieldMaxHp(level, targetOwner.master_id);
        const fields = this.loadBoundedFields().filter(
          (f) => f.ownerPlayerId !== targetOwner.player_id && f.buildingId !== chosenBuilding.id,
        );
        fields.push({
          id: `bf_dbg_${Date.now()}`,
          publicFieldId: `bf_pub_${targetOwner.public_entity_id}`,
          ownerPlayerId: targetOwner.player_id,
          buildingId: chosenBuilding.id,
          sectorId: chosenBuilding.sectorId ?? getSectorAt(cityMap, chosenBuilding.x, chosenBuilding.y)?.id ?? 1,
          level,
          hp: maxHp,
          hpMax: maxHp,
          status: "ACTIVE",
          buildTurnsRemaining: 0,
          upgradeTargetLevel: null,
          upgradeTurnsRemaining: 0,
          breachedByPlayerIds: [],
          createdTurn: turnNumber,
        });
        this.saveBoundedFields(fields);

        const prevNb = this.loadNotebookMap(attachment.playerId).get(targetOwner.player_id);
        const deltaBase = Math.max(0, 700 - (prevNb?.basePts ?? 0));
        if (deltaBase > 0) {
          this.applyNotebookDelta(attachment.playerId, targetOwner.player_id, 0, 0, deltaBase);
        }

        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_dbg_bf_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "BOUNDED_FIELD_BUILT",
          message: `[Debug] Spawned Lv.${level} enemy Bounded Field (${maxHp} HP) at ${chosenBuilding.name} and set Base Notebook to >= 700.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_INSPECT_ENEMY_VIEW": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const prev = this.loadDebugInspectEnemyView();
        const nextEnabled = msg.enabled !== undefined ? Boolean(msg.enabled) : !prev.enabled;
        this.saveDebugInspectEnemyView({
          enabled: nextEnabled,
          ...(msg.targetSlotIndex !== undefined
            ? { targetSlotIndex: msg.targetSlotIndex }
            : prev.targetSlotIndex !== undefined
              ? { targetSlotIndex: prev.targetSlotIndex }
              : {}),
        });
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_INSPECT_NPC_ROUTE": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const nextNpcId = typeof msg.npcId === "string" && msg.npcId.trim().length > 0
          ? msg.npcId.trim()
          : "";
        this.setMeta("debugInspectedNpcId", nextNpcId);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_FAST_FORWARD_NPCS": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const steps = clamp(
          Math.floor(typeof msg.turns === "number" ? msg.turns : 24),
          1,
          72,
        );
        const cityMap = this.getCityMap();
        let npcs = this.loadNpcs();
        const boundedFields = this.loadBoundedFields();
        const blockedDoors = getAllActiveBoundedDoorKeys(cityMap, boundedFields);
        const occupiedKeys = new Set<string>();
        const playerRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players`)
          .toArray();
        for (const pr of playerRows) {
          occupiedKeys.add(tileKey(pr.pos_x, pr.pos_y, pr.pos_z as HeightLayer));
          if (pr.servant_materialized === 1) {
            occupiedKeys.add(
              tileKey(pr.servant_pos_x, pr.servant_pos_y, pr.servant_pos_z as HeightLayer),
            );
          }
        }
        for (const s of this.loadSummons()) {
          if (s.hp > 0 && s.turnsRemaining > 0) {
            occupiedKeys.add(tileKey(s.pos.x, s.pos.y, s.pos.z));
          }
        }
        let turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        let day = Math.max(1, Number(this.getMeta("day") ?? "1") || 1);
        let turnInDay = Math.max(1, Number(this.getMeta("turnInDay") ?? "1") || 1);
        for (let i = 0; i < steps; i++) {
          turnNumber += 1;
          turnInDay += 1;
          if (turnInDay > TURNS_PER_DAY) {
            turnInDay = 1;
            day += 1;
          }
          const timeInfo = getTurnTimeInfo(turnInDay);
          const res = advanceNpcsOneTurn(
            cityMap,
            npcs,
            occupiedKeys,
            Math.random,
            blockedDoors,
            timeInfo.phase,
            turnNumber,
            turnInDay,
          );
          npcs = res.npcs;
        }
        this.saveNpcs(npcs);
        this.setMeta("turnNumber", String(turnNumber));
        this.setMeta("day", String(day));
        this.setMeta("turnInDay", String(turnInDay));
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_FORCE_DAWN": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        this.setMeta("turnInDay", String(TURNS_PER_DAY));
        await this.resolveCurrentTurn(attachment.roomCode, "DEBUG_FORCE");
        return;
      }

      case "DEBUG_ADD_ENEMY_NOTEBOOK": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const allRows = this.ctx.storage.sql
          .exec<PlayerRow>(`SELECT ${PLAYER_SELECT_COLS} FROM players ORDER BY joined_at ASC`)
          .toArray();
        const rival =
          (msg.targetSlotIndex !== undefined
            ? allRows[msg.targetSlotIndex - 1]
            : undefined) ?? allRows.find((r) => r.player_id !== attachment.playerId);
        if (!rival || rival.player_id === attachment.playerId) {
          this.sendToSocket(ws, {
            type: "ERROR",
            message: "[Debug] Spawn a Training Dummy or bot rival first to add enemy Notebook progress.",
          });
          return;
        }
        const noSpecific =
          msg.masterPts === undefined &&
          msg.servantPts === undefined &&
          msg.basePts === undefined;
        const mDelta = msg.masterPts ?? 0;
        const sDelta = noSpecific ? 400 : (msg.servantPts ?? 0);
        const bDelta = noSpecific ? 400 : (msg.basePts ?? 0);
        this.applyNotebookDelta(rival.player_id, attachment.playerId, mDelta, sDelta, bDelta);
        const nbNow = this.loadNotebookMap(rival.player_id).get(attachment.playerId);
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${attachment.playerId}_dbg_enemy_nb_${Date.now()}`,
          recipientPlayerId: attachment.playerId,
          kind: "ITEM_USED",
          message: `[Debug] Rival (${rival.display_name}) Notebook on you is now Master ${nbNow?.masterPts ?? 0} / Servant ${nbNow?.servantPts ?? 0} / Base ${nbNow?.basePts ?? 0}.`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_SIMULATE_TETHER_OUT": {
        if (!debugEnabled || this.getMeta("status") !== "ACTIVE") return;
        const row = this.ctx.storage.sql
          .exec<PlayerRow>(
            `SELECT ${PLAYER_SELECT_COLS} FROM players WHERE player_id = ?`,
            attachment.playerId,
          )
          .one();
        const combat = parseCombatBlob(row.combat_state, row.master_id, row.servant_id);
        const sDef = getServantDef(row.servant_id);
        const tetherLimit = sDef.tetherRange;
        const desiredDist =
          typeof msg.distanceTiles === "number" && msg.distanceTiles > 0
            ? Math.round(msg.distanceTiles)
            : tetherLimit > 0
              ? tetherLimit + 10
              : 25;
        const turnsOut =
          typeof msg.consecutiveTurnsOut === "number" && msg.consecutiveTurnsOut >= 0
            ? Math.round(msg.consecutiveTurnsOut)
            : 3;

        const cityMap = this.getCityMap();
        const masterPos: GridCoord = {
          x: row.pos_x,
          y: row.pos_y,
          z: row.pos_z as HeightLayer,
        };
        let targetTile: GridCoord = {
          x: row.servant_pos_x,
          y: row.servant_pos_y,
          z: row.servant_pos_z as HeightLayer,
        };
        let bestDiff = Number.POSITIVE_INFINITY;
        for (let y = 1; y < cityMap.height - 1; y++) {
          for (let x = 1; x < cityMap.width - 1; x++) {
            if (!isTileWalkable(cityMap, x, y, masterPos.z)) continue;
            const d = Math.hypot(x - masterPos.x, y - masterPos.y);
            const diff = Math.abs(d - desiredDist);
            if (diff < bestDiff) {
              bestDiff = diff;
              targetTile = { x, y, z: masterPos.z };
            }
          }
        }
        const actualDist = Math.round(
          Math.hypot(targetTile.x - masterPos.x, targetTile.y - masterPos.y),
        );
        combat.tetherOutTurns = turnsOut;
        combat.tetherResummonCooldownTurns = 0;
        combat.spiritFormCooldownTurns = 0;
        combat.ridingCarryActive = false;
        this.ctx.storage.sql.exec(
          "UPDATE players SET servant_materialized = 1, servant_pos_x = ?, servant_pos_y = ?, servant_pos_z = ?, combat_state = ? WHERE player_id = ?",
          targetTile.x,
          targetTile.y,
          targetTile.z,
          JSON.stringify(combat),
          row.player_id,
        );

        const projectedCost = computeProgressiveTetherUpkeep(
          row.servant_id,
          actualDist,
          tetherLimit,
          Math.max(1, turnsOut),
        );
        const turnNumber = Math.max(1, Number(this.getMeta("turnNumber") ?? "1") || 1);
        const alerts = this.loadPersonalAlerts();
        alerts.push({
          id: `alert_${turnNumber}_${row.player_id}_dbg_tether_${Date.now()}`,
          recipientPlayerId: row.player_id,
          kind: "MANA_UPKEEP",
          message: `[Debug] Teleported ${sDef.trueName} ${actualDist}t away (limit ${tetherLimit}t, ${turnsOut} turn(s) out · projected upkeep ${projectedCost} Mana/t).`,
          turnNumber,
        });
        this.savePersonalAlerts(alerts);
        this.broadcastPersonalizedSnapshots(attachment.roomCode);
        return;
      }

      case "DEBUG_END_MATCH": {
        if (!debugEnabled) return;
        await this.ctx.storage.deleteAlarm();
        await this.unregisterFromDirectory(attachment.roomCode);
        this.ctx.storage.sql.exec("DELETE FROM notebook_entries");
        this.ctx.storage.sql.exec("DELETE FROM npcs");
        this.ctx.storage.sql.exec("DELETE FROM players");
        this.ctx.storage.sql.exec("DELETE FROM room_meta");
        this.cachedMapSeed = null;
        this.cachedMap = null;
        this.metaCache = null;
        this.metaBundleDirty = false;
        this.metaBatchDepth = 0;
        this.cachedNpcs = null;
        this.lastTurnReplayData = null;

        for (const sock of this.ctx.getWebSockets()) {
          try {
            sock.close(4010, "Match ended and room closed by Dev tools.");
          } catch {
            // Ignore closed or broken socket
          }
        }
        return;
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.handleSocketDisconnect(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.handleSocketDisconnect(ws);
  }

  private handleSocketDisconnect(ws: WebSocket): void {
    const attachment = ws.deserializeAttachment() as SocketAttachment | null;
    if (!attachment?.playerId) return;

    const activeForPlayer = this.ctx
      .getWebSockets(attachment.playerId)
      .filter((sock) => sock !== ws);

    if (activeForPlayer.length === 0) {
      this.ctx.storage.sql.exec(
        "UPDATE players SET connected = 0 WHERE player_id = ?",
        attachment.playerId,
      );
      if ((this.getMeta("status") as RoomStatus | null) === "LOBBY") {
        void this.syncRoomDirectory(attachment.roomCode);
      }
      this.broadcastPersonalizedSnapshots(attachment.roomCode);
    }
  }
}
