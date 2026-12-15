import type { ServantClass } from "../../types/characters.js";
import type { GridCoord } from "../../types/map.js";
import type { RoomStatus } from "../../types/protocol.js";
import type { ShopType } from "../economyShops.js";
import type { ServantVisualState } from "../fogOfKnowledge.js";

export type SummonedUnitKind =
  | "IONIOI_SOLDIER"
  | "SEA_HORROR"
  | "GIANT_HORROR"
  | "HASSAN_RECON_CLONE"
  | "HASSAN_ZABANIYA_CLONE";

export type KnightOfOwnerMode = "PILLAR" | "LAMPPOST" | "CAR";

export interface SummonedUnitPendingAction {
  type: "MOVE" | "INVESTIGATE" | "ATTACK";
  targetEntityId?: string | null;
  targetTile?: GridCoord | null;
}

export interface SummonedUnitRecord {
  id: string;
  publicEntityId: string;
  ownerPlayerId: string;
  kind: SummonedUnitKind;
  pos: GridCoord;
  hp: number;
  hpMax: number;
  dodgePct: number;
  hitPct: number;
  damage: number;
  damageType: "PHYSICAL" | "MAGICAL";
  range: number;
  mov: number;
  aoeRadius: number;
  footprintRadius: number;
  turnsRemaining: number;
  appliesZoc: boolean;
  canAttack: boolean;
  canInvestigate: boolean;
  immuneToTether: boolean;
  spoofOwnerHp: boolean;
  pendingMovePath?: GridCoord[];
  pendingStairTarget?: GridCoord | null;
  pendingAction?: SummonedUnitPendingAction | null;
}

export interface VisibleSummonedUnit {
  publicEntityId: string;
  isOwn: boolean;
  ownerSlotIndex?: number;
  kind: SummonedUnitKind;
  pos: GridCoord;
  hp?: number;
  hpMax?: number;
  realHp?: number;
  spoofOwnerHp?: boolean;
  visualState?: ServantVisualState;
  servantClass?: ServantClass;
  trueName?: string;
  canAttack: boolean;
  canInvestigate: boolean;
  footprintRadius: number;
  turnsRemaining: number;
}

export interface IonioiArenaRecord {
  id: string;
  ownerPlayerId: string;
  center: GridCoord;
  radius: number;
  turnsRemaining: number;
}

export interface ProfaneRitualZone {
  id: string;
  ownerPlayerId: string;
  center: GridCoord;
  radius: number;
  turnsRemaining: number;
}

export interface BugInjectionTrap {
  id: string;
  ownerPlayerId: string;
  pos: GridCoord;
  shopType?: ShopType;
  turnsRemaining: number;
}

export interface PublicRoomListing {
  roomCode: string;
  roomName: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
  isPublic: boolean;
  updatedAt: number;
}

export interface LobbySlotSummary {
  slotIndex: number;
  playerId: string;
  displayName: string;
  masterId: string;
  ready: boolean;
  isHost: boolean;
  isSelf: boolean;
  connected: boolean;
  isBot?: boolean;
}

export interface DebugEnemyPovSnapshot {
  stealthVisible: boolean;
  stealthReason: string;
  visibleSummons: VisibleSummonedUnit[];
  enemyNotebookPct: {
    masterPts: number;
    servantPts: number;
    basePts: number;
  };
  recentEnemyAlerts: string[];
}

export interface SummonedUnitStatTemplate {
  hpMax: number;
  dodgePct: number;
  hitPct: number;
  damage: number;
  damageType: "PHYSICAL" | "MAGICAL";
  range: number;
  mov: number;
  aoeRadius: number;
  footprintRadius: number;
  turnsRemaining: number;
  appliesZoc: boolean;
  canAttack: boolean;
  canInvestigate: boolean;
  immuneToTether: boolean;
  spoofOwnerHp: boolean;
}

// Iskandar constants
export const ISKANDAR_DISMOUNTED_MOV = 8;
export const CONQUERORS_CHARISMA_RADIUS = 4;
export const CONQUERORS_CHARISMA_TURNS = 2;
export const CONQUERORS_CHARISMA_STAMINA = 35;
export const CONQUERORS_CHARISMA_RESIST_PCT = 15;
export const CONQUERORS_CHARISMA_HIT_DEBUFF_PCT = 10;
export const CHARIOT_FLIGHT_RANGE = 6;
export const IONIOI_ARENA_RADIUS = 6;
export const IONIOI_ARENA_TURNS = 4;
export const IONIOI_SOLDIER_COUNT = 4;
export const IONIOI_SOLDIER_STATS: SummonedUnitStatTemplate = {
  hpMax: 150,
  dodgePct: 10,
  hitPct: 80,
  damage: 50,
  damageType: "PHYSICAL",
  range: 2,
  mov: 4,
  aoeRadius: 0,
  footprintRadius: 0,
  turnsRemaining: IONIOI_ARENA_TURNS,
  appliesZoc: true,
  canAttack: true,
  canInvestigate: false,
  immuneToTether: true,
  spoofOwnerHp: false,
};

// Gilles de Rais constants
export const PRELATI_MANA_REGEN_PER_TURN = 25;
export const SEA_HORROR_MAX_ACTIVE = 2;
export const SEA_HORROR_TURNS = 4;
export const SEA_HORROR_STATS: SummonedUnitStatTemplate = {
  hpMax: 120,
  dodgePct: 0,
  hitPct: 75,
  damage: 45,
  damageType: "PHYSICAL",
  range: 1,
  mov: 3,
  aoeRadius: 0,
  footprintRadius: 0,
  turnsRemaining: SEA_HORROR_TURNS,
  appliesZoc: true,
  canAttack: true,
  canInvestigate: false,
  immuneToTether: true,
  spoofOwnerHp: false,
};
export const PROFANE_RITUAL_RADIUS = 3;
export const PROFANE_RITUAL_TURNS = 4;
export const PROFANE_RITUAL_AIM_MULT = 0.8;
export const PROFANE_RITUAL_MOV_PENALTY = 1;
export const SACRIFICE_SUMMONED_AOE_RADIUS = 2;
export const SACRIFICE_SUMMONED_HEAL_HP = 60;
export const GIANT_HORROR_TURNS = 5;
export const GIANT_HORROR_STATS: SummonedUnitStatTemplate = {
  hpMax: 750,
  dodgePct: 0,
  hitPct: 80,
  damage: 110,
  damageType: "MAGICAL",
  range: 3,
  mov: 2,
  aoeRadius: 2,
  footprintRadius: 1,
  turnsRemaining: GIANT_HORROR_TURNS,
  appliesZoc: true,
  canAttack: true,
  canInvestigate: false,
  immuneToTether: true,
  spoofOwnerHp: false,
};

// Hassan constants
export const HASSAN_PRESENCE_CONCEALMENT_RADIUS = 2;
export const HASSAN_RECON_MAX_ACTIVE = 1;
export const HASSAN_RECON_INVESTIGATE_MULT = 0.9;
export const HASSAN_RECON_CLONE_STATS: SummonedUnitStatTemplate = {
  hpMax: 1,
  dodgePct: 28,
  hitPct: 0,
  damage: 0,
  damageType: "PHYSICAL",
  range: 0,
  mov: 7,
  aoeRadius: 0,
  footprintRadius: 0,
  turnsRemaining: 999,
  appliesZoc: false,
  canAttack: false,
  canInvestigate: true,
  immuneToTether: true,
  spoofOwnerHp: true,
};
export const ZABANIYA_CLONE_COUNT = 6;
export const ZABANIYA_CLONE_TURNS = 6;
export const ZABANIYA_SUMMON_RADIUS = 3;
export const ZABANIYA_CLONE_REAL_HP = 1;

// Lancelot constants
export const MAD_ENHANCEMENT_TURNS = 2;
export const MAD_ENHANCEMENT_STR_BONUS = 120;
export const MAD_ENHANCEMENT_AGI_BONUS = 100;
export const MAD_ENHANCEMENT_DAMAGE_MULT = 1.1;
export const MAD_ENHANCEMENT_MASTER_MANA_COST = 15;
export const KNIGHT_OF_OWNER_TURNS = 5;
export const KNIGHT_OF_OWNER_PILLAR_MELEE_MULT = 1.25;
export const KNIGHT_OF_OWNER_LAMPPOST_RANGE = 5;
export const KNIGHT_OF_OWNER_CAR_SHIELD = 180;
export const KNIGHT_OF_OWNER_CAR_REDUCTION_PCT = 15;
export const FOR_SOMEONES_GLORY_NOTEBOOK_MULT = 0.8;
export const RELENTLESS_FURY_REDUCTION_PCT = 25;
export const CRUSHING_BLOW_STUN_TURNS = 1;
export const ARONDIGHT_TURNS = 3;
export const ARONDIGHT_STAT_VALUE = 960;

// B.B. constants
export const DOMINA_CORONAM_NOTEBOOK_DROP_PTS = 100;
export const TEN_CROWNS_RANGE = 5;
export const TEN_CROWNS_MASTER_HEAL = 50;
export const AUREA_POCULUM_TURNS = 2;
export const AUREA_POCULUM_SLOW_AMOUNT = 2;
export const AUREA_POCULUM_MANA_DRAIN = 40;
export const BUG_INJECTION_MAX_ACTIVE = 2;
export const BUG_INJECTION_TURNS = 8;
export const BUG_INJECTION_REVEAL_TURNS = 2;
export const CCC_MANA_DRAIN = 120;
