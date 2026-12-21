import type {
  ActiveStatus,
  CombatActorKind,
  DeterministicRngMode,
  QueuedCombatAction,
  ReactionResolutionKind,
} from "../engine/effectRunner.js";
import type {
  DayPhase,
  DeterministicReactionCheckMode,
  MovementMode,
} from "../engine/formulas.js";
import type {
  ClientNotebookEntry,
  DebugGmEntity,
  VisibleCivilianEntity,
  VisibleServantEntity,
} from "../engine/fogOfKnowledge.js";
import type { BoundedFieldKits, VisibleBoundedField } from "../engine/boundedFields.js";
import type {
  GroundLootDrop,
  InsectPlagueZone,
  MasterInventory,
  MercurySensorRecord,
  ScorchedGroundZone,
  ShopCatalogItemId,
  ShopType,
  SmokeCloudRecord,
  SpySwarmRecord,
  TrailOfTerrorZone,
} from "../engine/economyShops.js";
import type {
  CommandSealKind,
  VisibleChurchContract,
} from "../engine/sleepAndSeals.js";
import type { ProximityChatMessage } from "../engine/proximityChat.js";
import type {
  BugInjectionTrap,
  DebugEnemyPovSnapshot,
  IonioiArenaRecord,
  KnightOfOwnerMode,
  LobbySlotSummary,
  ProfaneRitualZone,
  SummonedUnitPendingAction,
  SummonedUnitRecord,
  VisibleSummonedUnit,
} from "../engine/servants/types.js";
import type { GridCoord, HeightLayer, TransitMode } from "./map.js";
import type {
  CivilianProfile,
  DebugNpcRouteOverlay,
  InspectedCitizenDossier,
} from "../data/npcs/types.js";

export interface PendingTransitIntent {
  fromStationId: string;
  toStationId: string;
  mode: TransitMode;
}

export interface OpenDoorState {
  x: number;
  y: number;
  z: HeightLayer;
  buildingId: string;
}

export type RoomStatus =
  | "LOBBY"
  | "COUNTDOWN"
  | "LOADING"
  | "APPEARANCE_REVEAL"
  | "SUMMONING"
  | "ACTIVE"
  | "FINISHED";

export interface DaytimeAlertMarker {
  id: string;
  offenderSlotIndex: number;
  pos: GridCoord;
  turnsRemaining: number;
  createdTurn: number;
  repeatOffense: boolean;
}

export interface MatchVictorySummary {
  winnerPlayerId: string | null;
  winnerSlotIndex: number | null;
  winnerDisplayName: string;
  winnerMasterTitle: string;
  winnerServantName: string;
  reason: "LAST_SURVIVOR" | "DAY_14_COLLAPSE";
  turnNumber: number;
  day: number;
  clockText: string;
}

export type TurnTrigger = "ALL_READY" | "TIMER_EXPIRED" | "DEBUG_FORCE";

export interface PhaseLogEntry {
  phase: 1 | 2 | 3 | 4;
  phaseName: string;
  summary: string;
  details: string[];
}

export interface TurnResolutionLog {
  turnNumber: number;
  day: number;
  turnInDay: number;
  dayPhase: DayPhase;
  clockText: string;
  trigger: TurnTrigger;
  resolvedAt: number;
  phases: [PhaseLogEntry, PhaseLogEntry, PhaseLogEntry, PhaseLogEntry];
}

export interface PublicMatchSlot {
  slotIndex: number;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  isSelf: boolean;
  eliminated: boolean;
  isDummy?: boolean;
}

export interface RoomPlayerState {
  playerId: string;
  publicEntityId: string;
  publicServantId: string;
  appearanceId: string;
  displayName: string;
  masterId: string;
  servantId: string;
  pos: GridCoord;
  servantMaterialized: boolean;
  servantPos: GridCoord;
  connected: boolean;
  stamina: number;
  staminaMax: number;
  hp: number;
  hpMax: number;
  mana: number;
  manaMax: number;
  shield: number;
  volumenCooldownTurns?: number;
  servantHp: number;
  servantHpMax: number;
  servantMana: number;
  servantManaMax: number;
  servantShield: number;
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
  deathstruckTokens?: number;
  deathstruckUsedDay?: number | null;
  isSleeping: boolean;
  sleepHealServant: boolean;
  campingTurns: number;
  wokenByAlarm: boolean;
  combatCooldownTurns: number;
  eliminated: boolean;
  movementMode: MovementMode;
  ready: boolean;
  hasPlannedMove: boolean;
  lastMoveDistance: number;
  sprintedLastTurn: boolean;
  /** Populated only for the owning player in personalized snapshots; empty for rivals. */
  pendingMovePath: GridCoord[];
  pendingSprint: boolean;
  pendingStairTarget: GridCoord | null;
  pendingTransit?: PendingTransitIntent | null;
  pendingServantMovePath: GridCoord[];
  pendingServantStairTarget: GridCoord | null;
  investigationStreak: number;
  turnsSinceInvestigation: number;
  investigateLifeFailedDayByEntity?: Record<string, number>;
  markedDossierEntityIds?: string[];
  senseMagicCooldownTurns?: number;
  usedInstantStairThisTurn?: boolean;
  masterZocAttempts: number;
  servantZocAttempts: number;
  yen: number;
  daytimeOffenses: number;
  pendingMasterAction: QueuedCombatAction | null;
  pendingServantAction: QueuedCombatAction | null;
  tetherOutTurns?: number;
  tetherResummonCooldownTurns?: number;
  spiritFormCooldownTurns?: number;
  ridingCarryActive?: boolean;
  knightOfOwnerMode?: KnightOfOwnerMode | null;
  knightOfOwnerTurns?: number;
  presenceConcealed?: boolean;
  civilianProfile?: CivilianProfile;
  lobbyReady?: boolean;
  isBot?: boolean;
}

export interface ClientPersonalAlert {
  id: string;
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
    | "TWIN_SPEAR_WOUND"
    | "IONIOI_ARENA"
    | "SUMMON_UPDATE"
    | "PROFANE_RITUAL"
    | "BUG_INJECTION_TRIGGERED"
    | "DOMINA_CORONAM"
    | "CCC_SHUFFLE"
    | "MAD_ENHANCEMENT"
    | "CRUSHING_STUN"
    | "BODY_SWAP"
    | "RIDING_CARRY"
    | "CONQUERORS_CHARISMA"
    | "TEN_CROWNS"
    | "AUREA_POCULUM"
    | "PERSON_DOSSIER_RESULT"
    | "ENDGAME_ESCALATION"
    | "GRAIL_STORM_DRAIN"
    | "DEATHSTRUCK_TRIGGERED"
    | "DEATHSTRUCK_BLOCKED"
    | "SENSE_MAGIC_RESULT"
    | "BOUNDED_SENSE_MAGUS"
    | "BOUNDED_TERRITORY_WARNING";
  message: string;
  turnNumber: number;
}

export interface DeathObituaryRecord {
  id: string;
  victimName: string;
  sectorId: number;
  sectorName: string;
  day: number;
  clockText: string;
  turnNumber: number;
}

export interface PublishedNewspaperEdition {
  editionDay: number;
  publishedTurn: number;
  entries: DeathObituaryRecord[];
  activityHotspots?: Array<{ sectorId: number; sectorName: string; summary: string }>;
}

export type TurnReplayActorKey =
  | "self_master"
  | "self_servant"
  | `civ:${string}`
  | `srv:${string}`;

export type TurnReplayCueKind = "CAST_SKILL" | "INVESTIGATE" | "HIT_REACT";

export interface TurnReplayMoveTrack {
  rigKey: TurnReplayActorKey;
  path: GridCoord[];
  sprint?: boolean;
}

export interface TurnReplayActionCue {
  rigKey: TurnReplayActorKey;
  phase: 1 | 2 | 3 | 4;
  clip: TurnReplayCueKind;
  facePos?: GridCoord;
  delaySec?: number;
}

export interface ClientTurnReplay {
  turnNumber: number;
  durationSec: number;
  moveTracks: TurnReplayMoveTrack[];
  actionCues: TurnReplayActionCue[];
}

export interface SenseMagicPing {
  center: GridCoord;
  radius: number; // 2 in LOS, 4 out of LOS
  inLos: boolean;
}

export interface SenseMagicPulseRecord {
  casterPlayerId: string;
  origin: GridCoord;
  range: number;
  turnNumber: number;
  detectedCount: number;
  weakSignatureCount: number;
  pings: SenseMagicPing[];
  message: string;
}

export interface ClientReactionNotice {
  id: string;
  turnNumber: number;
  kind: ReactionResolutionKind;
  role: "ATTACKER" | "DEFENDER";
  title: string;
  message: string;
  roll: number;
  threshold?: number;
  passed: boolean;
  durationMs: number;
}

export interface ClientCommandSealNotice {
  id: string;
  turnNumber: number;
  sealKind: CommandSealKind;
  isSelf: boolean;
  casterLabel: string;
  effectTitle: string;
  effectSummary: string;
  durationMs: number;
}

export interface AuthoritativeFootprintMark {
  ownerPlayerId: string;
  trailIndex: number;
  colorHex: string;
  pos: GridCoord;
  dirX: number;
  dirY: number;
  turnNumber: number;
  markedSlot?: 1 | 2;
  markedLabel?: string;
}

export interface VisibleFootprintMark {
  trailIndex: number;
  colorHex: string;
  pos: GridCoord;
  dirX: number;
  dirY: number;
  isOwn?: boolean;
  markedSlot?: 1 | 2;
  markedLabel?: string;
}

export interface DistrictRosterCount {
  sectorId: number;
  aliveMasterCount: number;
  knownMasters: Array<{
    slotIndex: number;
    displayName: string;
    masterTitle?: string;
  }>;
}

export interface EndgameEscalationState {
  day10Active: boolean;
  day12Active: boolean;
  day14NightActive: boolean;
  grailSectorId: number | null;
  grailSectorName: string | null;
  districtCounts: DistrictRosterCount[];
}

export interface RoomSnapshot {
  roomCode: string;
  status: RoomStatus;
  hostPlayerId: string;
  /** During ACTIVE matches, contains ONLY the viewing player's own RoomPlayerState (anti-cheat). */
  players: RoomPlayerState[];
  matchRoster: PublicMatchSlot[];
  visibleCivilians: VisibleCivilianEntity[];
  visibleServants: VisibleServantEntity[];
  notebookEntries: ClientNotebookEntry[];
  visibleTraps: Array<{ id: string; pos: GridCoord; isOwn: boolean }>;
  visibleBoundedFields: VisibleBoundedField[];
  sealedDoorTiles: GridCoord[];
  zocTiles: GridCoord[];
  sleeping: boolean;
  churchContracts: VisibleChurchContract[];
  deterministicRng: DeterministicRngMode;
  deterministicReactionCheck: DeterministicReactionCheckMode;
  personalAlerts: ClientPersonalAlert[];
  reactionNotices: ClientReactionNotice[];
  commandSealNotices?: ClientCommandSealNotice[];
  newspapers?: PublishedNewspaperEdition[];
  pendingObituariesCount?: number;
  smokeClouds?: SmokeCloudRecord[];
  scorchedZones?: ScorchedGroundZone[];
  ownMercurySensors?: MercurySensorRecord[];
  ownSpySwarm?: SpySwarmRecord | null;
  insectPlagueZones?: InsectPlagueZone[];
  trailOfTerrorZones?: TrailOfTerrorZone[];
  domainVisionOrigin?: GridCoord | null;
  extraVisionRadius?: number;
  visibleGroundDrops?: GroundLootDrop[];
  visibleFootprints?: VisibleFootprintMark[];
  footprintsVisionActive?: boolean;
  senseMagicPulse?: SenseMagicPulseRecord | null;
  boutiqueDisguiseCount?: number;
  blackMarketStock?: ShopCatalogItemId[];
  totalNpcCount: number;
  gmHighlightEnabled: boolean;
  /** Populated ONLY when ENABLE_DEBUG_TOOLS=true AND client enables GM Highlight. */
  debugGmEntities?: DebugGmEntity[];
  updatedAt: number;
  turnNumber: number;
  day: number;
  turnInDay: number;
  dayPhase: DayPhase;
  clockText: string;
  turnDurationMs: number;
  turnEndsAt: number | null;
  timerPaused: boolean;
  remainingMsWhenPaused: number | null;
  lastTurnLog: TurnResolutionLog | null;
  turnReplay?: ClientTurnReplay | null;
  daytimeAlerts: DaytimeAlertMarker[];
  victory: MatchVictorySummary | null;
  endgameEscalation?: EndgameEscalationState;
  debugMultiTabBypass?: boolean;
  aliveCount: number;
  totalTeams: number;
  mapPresetSeed: string;
  openDoors?: OpenDoorState[];
  roomName?: string;
  isPublic?: boolean;
  matchStarted?: boolean;
  startPhaseEndsAt?: number | null;
  lobbySlots?: LobbySlotSummary[];
  visibleSummons?: VisibleSummonedUnit[];
  ownSummons?: SummonedUnitRecord[];
  ionioiArenas?: IonioiArenaRecord[];
  profaneRitualZones?: ProfaneRitualZone[];
  ownBugTraps?: BugInjectionTrap[];
  debugEnemyPov?: DebugEnemyPovSnapshot | null;
  ownCivilianProfile?: CivilianProfile;
  inspectedDossiers?: InspectedCitizenDossier[];
  debugNpcRouteOverlay?: DebugNpcRouteOverlay | null;
  debugNpcCatalog?: Array<{
    npcId: string;
    citizenId: string;
    fullName: string;
    homeSectorId: number;
    job: string;
    shopkeeperOf?: ShopType;
    alive: boolean;
    pos: GridCoord;
  }>;
}

export type ClientMessage =
  | { type: "PING"; sentAt: number }
  | { type: "MOVE_UNIT"; pos: GridCoord }
  | { type: "SELECT_LOADOUT"; masterId: string; servantId: string }
  | { type: "START_MATCH" }
  | {
      type: "SET_TURN_INTENT";
      path: GridCoord[];
      sprint: boolean;
      stairTarget?: GridCoord | null;
      transitTarget?: PendingTransitIntent | null;
    }
  | {
      type: "SET_SERVANT_MOVE_INTENT";
      path: GridCoord[];
      stairTarget?: GridCoord | null;
      sprint?: boolean;
    }
  | {
      type: "SET_COMBAT_ACTION";
      actor: CombatActorKind;
      action: QueuedCombatAction | null;
    }
  | { type: "SET_READY"; ready: boolean }
  | { type: "TOGGLE_SERVANT_MATERIALIZE"; materialized: boolean }
  | { type: "SEND_CHAT"; text: string }
  | { type: "SET_SLEEP_STATE"; sleeping: boolean; healServant?: boolean }
  | { type: "ACCEPT_CHURCH_CONTRACT"; contractId: string }
  | { type: "IDENTIFY_SERVANT"; targetSlotIndex: number }
  | {
      type: "SHOP_PURCHASE";
      shopType: ShopType;
      itemId: ShopCatalogItemId;
      targetSectorId?: number;
      targetSlotIndex?: number;
      dossierBar?: "MASTER" | "SERVANT";
    }
  | { type: "SHOP_PAWN_ITEM"; kind: "WEAPON" | "CONSUMABLE" | "MOBILITY_GEAR"; itemId: string }
  | { type: "PICKUP_GROUND_LOOT"; dropId: string }
  | { type: "DEBUG_SET_TIMER_PAUSED"; paused: boolean }
  | { type: "DEBUG_FORCE_RESOLVE_TURN" }
  | { type: "DEBUG_SET_MOVEMENT_MODE"; mode: MovementMode; targetPlayerId?: string }
  | { type: "DEBUG_SET_GM_HIGHLIGHT"; enabled: boolean }
  | {
      type: "DEBUG_SET_NOTEBOOK_PROGRESS";
      targetSlotIndex: number;
      masterPts?: number;
      servantPts?: number;
      basePts?: number;
    }
  | { type: "DEBUG_REFILL_RESOURCES"; targetAll?: boolean }
  | { type: "DEBUG_RESET_COOLDOWNS"; targetAll?: boolean }
  | { type: "DEBUG_SET_RNG_MODE"; mode: DeterministicRngMode }
  | { type: "DEBUG_SET_REACTION_CHECK_MODE"; mode: DeterministicReactionCheckMode }
  | { type: "DEBUG_RESET_INVESTIGATION_STREAK"; targetAll?: boolean }
  | { type: "RETURN_TO_LOBBY" }
  | { type: "DEBUG_TOGGLE_DAY_NIGHT" }
  | { type: "DEBUG_ADVANCE_DAY" }
  | {
      type: "DEBUG_SPAWN_DUMMY";
      remove?: boolean;
      masterId?: string;
      servantMaterialized?: boolean;
    }
  | { type: "DEBUG_TELEPORT_SECTOR"; sectorId: number; moveServant?: boolean }
  | { type: "DEBUG_JUMP_NEAREST_STATION"; mode?: TransitMode; moveServant?: boolean }
  | { type: "DEBUG_SET_MAP_PRESET"; preset: "A" | "B" | "C" | "RANDOM" }
  | {
      type: "DEBUG_SET_BOUNDED_LEVEL";
      level: 0 | 1 | 2 | 3 | 4;
      targetSlotIndex?: number;
      buildingId?: string;
      bruteForce?: boolean;
    }
  | { type: "DEBUG_GRANT_BOUNDED_KITS" }
  | { type: "DEBUG_TELEPORT_BASE_ELIGIBLE"; moveServant?: boolean }
  | { type: "DEBUG_TRIGGER_NIGHT_BASE_ROLL" }
  | { type: "DEBUG_REFILL_SEALS"; targetAll?: boolean }
  | { type: "DEBUG_TRIGGER_ANTI_CAMPING_CONTRACT"; targetSlotIndex?: number }
  | { type: "DEBUG_SIMULATE_SLEEP_AMBUSH"; targetSlotIndex?: number }
  | { type: "DEBUG_TELEPORT_CHURCH"; moveServant?: boolean }
  | { type: "DEBUG_TELEPORT_HOTEL"; moveServant?: boolean }
  | { type: "DEBUG_KILL_NEARBY_NPC" }
  | { type: "DEBUG_PUBLISH_NEWSPAPER_NOW" }
  | { type: "DEBUG_ADD_YEN"; amount?: number }
  | { type: "DEBUG_GRANT_ALL_ITEMS" }
  | { type: "DEBUG_TELEPORT_SHOP"; shopType: ShopType; moveServant?: boolean }
  | { type: "DEBUG_REROLL_BLACK_MARKET" }
  | { type: "DEBUG_GRANT_BLACK_MARKET_ITEM"; itemId: ShopCatalogItemId }
  | { type: "DEBUG_SPAWN_FOOTPRINT_TRAILS"; revealNow?: boolean }
  | { type: "DEBUG_SWAP_MASTER"; masterId: string }
  | { type: "DEBUG_REFILL_BLACK_KEYS" }
  | { type: "DEBUG_GRANT_MANA_JEWELS" }
  | { type: "DEBUG_DRAIN_SERVANT_MANA"; amount?: number }
  | { type: "SET_SPY_SWARM_INTENT"; path: GridCoord[]; tailEntityId?: string | null }
  | { type: "DEBUG_DRAIN_MASTER_MANA"; amount?: number }
  | { type: "DEBUG_SPAWN_NEARBY_NPC" }
  | { type: "DEBUG_DAMAGE_DUMMY"; hpPct?: number }
  | { type: "DEBUG_SWAP_SERVANT"; servantId: string }
  | { type: "DEBUG_FILL_SERVANT_MANA" }
  | { type: "DEBUG_END_MATCH" }
  | {
      type: "UPDATE_LOBBY_PROFILE";
      displayName?: string;
      masterId?: string;
      roomName?: string;
    }
  | { type: "SET_LOBBY_READY"; ready: boolean }
  | { type: "SET_ROOM_VISIBILITY"; isPublic: boolean; roomName?: string; turnDurationMs?: number }
  | {
      type: "CLIENT_INTRO_READY";
      phase?: "LOADING" | "APPEARANCE_REVEAL" | "SUMMONING";
    }
  | { type: "TOGGLE_RIDING_CARRY"; active: boolean }
  | { type: "INSTANT_SERVANT_SKILL"; slot: "SKILL_2" }
  | { type: "INSTANT_ROOFTOP_CLIMB"; targetTile: GridCoord; summonId?: string }
  | { type: "DISMISS_SUMMON"; summonId: string }
  | {
      type: "SET_SUMMON_INTENT";
      summonId: string;
      path?: GridCoord[];
      stairTarget?: GridCoord | null;
      action?: SummonedUnitPendingAction | null;
    }
  | { type: "DEBUG_FILL_LOBBY_BOTS"; count?: number; clear?: boolean }
  | {
      type: "DEBUG_CONFIGURE_DUMMY";
      masterId?: string;
      servantId?: string;
      servantMaterialized?: boolean;
      hpPct?: number;
      servantHpPct?: number;
      distanceTiles?: number;
    }
  | {
      type: "DEBUG_SET_DUMMY_ACTION";
      actor?: CombatActorKind;
      action: QueuedCombatAction | null;
      movePath?: GridCoord[];
    }
  | {
      type: "DEBUG_SPAWN_ENEMY_BOUNDED";
      level?: 1 | 2 | 3 | 4;
      targetSlotIndex?: number;
      buildingId?: string;
    }
  | {
      type: "DEBUG_INSPECT_ENEMY_VIEW";
      enabled?: boolean;
      targetSlotIndex?: number;
    }
  | { type: "DEBUG_FORCE_DAWN" }
  | {
      type: "DEBUG_ADD_ENEMY_NOTEBOOK";
      targetSlotIndex?: number;
      masterPts?: number;
      servantPts?: number;
      basePts?: number;
    }
  | {
      type: "DEBUG_SIMULATE_TETHER_OUT";
      distanceTiles?: number;
      consecutiveTurnsOut?: number;
    }
  | { type: "DEBUG_INSPECT_NPC_ROUTE"; npcId: string | null }
  | { type: "DEBUG_FAST_FORWARD_NPCS"; turns?: number }
  | { type: "CANCEL_MATCH_COUNTDOWN" }
  | { type: "DEBUG_SPAWN_NPC_CLUSTER"; count?: number }
  | { type: "DEBUG_FORCE_ALL_READY" }
  | { type: "DEBUG_SKIP_OR_REPLAY_INTRO"; mode: "SKIP" | "REPLAY" }
  | { type: "DEBUG_JUMP_DAY"; targetDay: 10 | 12 | 14; targetPhase?: "DAY" | "NIGHT" }
  | { type: "DEBUG_SET_MULTI_TAB_BYPASS"; enabled: boolean }
  | { type: "DEBUG_TEST_DEATHSTRUCK"; lethalDamage?: number }
  | { type: "DEBUG_RESET_DEATHSTRUCK"; tokens?: number; resetDailyCap?: boolean }
  | { type: "TOGGLE_MARK_DOSSIER"; publicEntityId: string; marked: boolean }
  | { type: "INSTANT_STAIR_TRANSIT"; targetTile?: GridCoord };

export type ServerMessage =
  | {
      type: "WELCOME";
      roomCode: string;
      playerId: string;
      reconnectToken: string;
      snapshot: RoomSnapshot;
    }
  | { type: "ROOM_SNAPSHOT"; snapshot: RoomSnapshot }
  | { type: "CHAT_MESSAGE"; message: ProximityChatMessage }
  | { type: "PONG"; sentAt: number; serverTime: number }
  | { type: "ERROR"; message: string };
