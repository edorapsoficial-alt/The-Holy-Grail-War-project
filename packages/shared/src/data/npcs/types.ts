import type { ShopType } from "../../engine/economyShops.js";
import type { GridCoord } from "../../types/map.js";

export type CitizenLocationKind =
  | "HOME"
  | "WORK"
  | "SHOP"
  | "PARK"
  | "TRANSIT"
  | "HANGOUT"
  | "SCHOOL"
  | "DOCKS"
  | "CHURCH";

export interface CitizenRoutineSlot {
  startTurn: number;
  sectorId: number;
  locationKind: CitizenLocationKind;
  activity: string;
  shopType?: ShopType;
  usesTransit?: boolean;
}

export interface HandcraftedCitizenProfile {
  id: string;
  name: string;
  age: number;
  birthplace: string;
  job: string;
  hobby: string;
  homeSectorId: number;
  nightShift: boolean;
  shopkeeperOf?: ShopType;
  bio: string;
  routine: CitizenRoutineSlot[];
}

export interface CivilianProfile {
  fullName: string;
  age: number;
  birthplace: string;
  job: string;
  hobby: string;
  homeSectorId: number;
  homeSectorName: string;
  isShopkeeper: boolean;
  shopkeeperOf?: ShopType;
  bio: string;
  routineSummary: string;
  appearanceId?: string;
}

export type InspectedCitizenDossier = CivilianProfile & {
  inspectedAtTurn: number;
  publicEntityId: string;
  sectorId: number;
  currentActivity: string;
};

export interface DebugNpcRouteOverlay {
  npcId: string;
  citizenId: string;
  fullName: string;
  homeSectorId: number;
  sectorsVisited: number[];
  shopkeeperOf?: ShopType;
  profile: CivilianProfile;
  routine: CitizenRoutineSlot[];
  waypoints: Array<{
    turn: number;
    sectorId: number;
    sectorName: string;
    pos: GridCoord;
    activity: string;
    usesTransit?: boolean;
  }>;
}

export const SHOPKEEPER_FORBIDDEN_JOB_KEYWORDS: ReadonlyArray<string> = [
  "shopkeeper",
  "merchant",
  "dealer",
  "barista",
  "attendant",
  "bartender",
  "stylist",
  "priest",
  "clergy",
  "florist",
  "jeweler",
  "owner",
  "vendor",
  "clerk",
];

export function isShopkeeperJobTitle(job: string): boolean {
  const normalized = job.trim().toLowerCase();
  return SHOPKEEPER_FORBIDDEN_JOB_KEYWORDS.some((keyword) =>
    normalized.includes(keyword),
  );
}
