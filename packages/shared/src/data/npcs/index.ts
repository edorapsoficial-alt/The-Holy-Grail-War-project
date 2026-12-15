import type { ShopType } from "../../engine/economyShops.js";
import sector01Json from "./sector_01.json";
import sector02Json from "./sector_02.json";
import sector03Json from "./sector_03.json";
import sector04Json from "./sector_04.json";
import sector05Json from "./sector_05.json";
import sector06Json from "./sector_06.json";
import sector07Json from "./sector_07.json";
import sector08Json from "./sector_08.json";
import sector09Json from "./sector_09.json";
import {
  isShopkeeperJobTitle,
  type CitizenRoutineSlot,
  type HandcraftedCitizenProfile,
} from "./types.js";

const ALL_SHOP_TYPES: ReadonlyArray<ShopType> = [
  "DINER",
  "BLACK_MARKET",
  "SHRINE",
  "INFORMANT_BAR",
  "BOUTIQUE",
  "CHURCH",
  "FLORIST",
  "JEWELER",
  "BIKE_SHOP",
];

const SECTOR_01_CITIZENS = sector01Json as HandcraftedCitizenProfile[];
const SECTOR_02_CITIZENS = sector02Json as HandcraftedCitizenProfile[];
const SECTOR_03_CITIZENS = sector03Json as HandcraftedCitizenProfile[];
const SECTOR_04_CITIZENS = sector04Json as HandcraftedCitizenProfile[];
const SECTOR_05_CITIZENS = sector05Json as HandcraftedCitizenProfile[];
const SECTOR_06_CITIZENS = sector06Json as HandcraftedCitizenProfile[];
const SECTOR_07_CITIZENS = sector07Json as HandcraftedCitizenProfile[];
const SECTOR_08_CITIZENS = sector08Json as HandcraftedCitizenProfile[];
const SECTOR_09_CITIZENS = sector09Json as HandcraftedCitizenProfile[];

export const ALL_HANDCRAFTED_CITIZENS: ReadonlyArray<HandcraftedCitizenProfile> = [
  ...SECTOR_01_CITIZENS,
  ...SECTOR_02_CITIZENS,
  ...SECTOR_03_CITIZENS,
  ...SECTOR_04_CITIZENS,
  ...SECTOR_05_CITIZENS,
  ...SECTOR_06_CITIZENS,
  ...SECTOR_07_CITIZENS,
  ...SECTOR_08_CITIZENS,
  ...SECTOR_09_CITIZENS,
];

export const CITIZENS_BY_SECTOR: Readonly<Record<number, ReadonlyArray<HandcraftedCitizenProfile>>> = {
  1: SECTOR_01_CITIZENS,
  2: SECTOR_02_CITIZENS,
  3: SECTOR_03_CITIZENS,
  4: SECTOR_04_CITIZENS,
  5: SECTOR_05_CITIZENS,
  6: SECTOR_06_CITIZENS,
  7: SECTOR_07_CITIZENS,
  8: SECTOR_08_CITIZENS,
  9: SECTOR_09_CITIZENS,
};

const CITIZEN_BY_ID = new Map<string, HandcraftedCitizenProfile>(
  ALL_HANDCRAFTED_CITIZENS.map((citizen) => [citizen.id, citizen]),
);

const CITIZEN_BY_NAME = new Map<string, HandcraftedCitizenProfile>(
  ALL_HANDCRAFTED_CITIZENS.map((citizen) => [citizen.name.trim().toLowerCase(), citizen]),
);

const SHOPKEEPER_BY_SHOP_TYPE = new Map<ShopType, HandcraftedCitizenProfile>();
for (const citizen of ALL_HANDCRAFTED_CITIZENS) {
  if (citizen.shopkeeperOf) {
    SHOPKEEPER_BY_SHOP_TYPE.set(citizen.shopkeeperOf, citizen);
  }
}

export function getCitizenById(id: string): HandcraftedCitizenProfile | undefined {
  return CITIZEN_BY_ID.get(id);
}

export function getCitizenByName(name: string): HandcraftedCitizenProfile | undefined {
  return CITIZEN_BY_NAME.get(name.trim().toLowerCase());
}

export function getShopkeeperCitizen(shopType: ShopType): HandcraftedCitizenProfile | undefined {
  return SHOPKEEPER_BY_SHOP_TYPE.get(shopType);
}

/**
 * Returns the active routine slot for a 24-turn day (`turnInDay` in 1..24).
 */
export function getActiveRoutineSlot(
  routine: ReadonlyArray<CitizenRoutineSlot>,
  turnInDay: number,
): CitizenRoutineSlot | undefined {
  if (routine.length === 0) return undefined;
  const normalizedTurn = (((Math.floor(turnInDay) - 1) % 24) + 24) % 24 + 1;
  let active = routine[0];
  for (const slot of routine) {
    if (slot.startTurn <= normalizedTurn) {
      active = slot;
    } else {
      break;
    }
  }
  return active;
}

/**
 * Validates the 180 handcrafted Fuyuki citizens dataset.
 * Returns an array of human-readable error strings (empty when valid).
 */
export function validateHandcraftedCitizens(
  citizens: ReadonlyArray<HandcraftedCitizenProfile> = ALL_HANDCRAFTED_CITIZENS,
): string[] {
  const errors: string[] = [];

  if (citizens.length !== 180) {
    errors.push(`Expected 180 citizens total, found ${citizens.length}.`);
  }

  const sectorCounts = new Map<number, number>();
  const seenIds = new Map<string, string>();
  const seenNames = new Map<string, string>();
  const shopkeepersBySector = new Map<number, HandcraftedCitizenProfile[]>();
  const shopkeepersByType = new Map<ShopType, HandcraftedCitizenProfile[]>();

  for (const citizen of citizens) {
    if (citizen.homeSectorId < 1 || citizen.homeSectorId > 9 || !Number.isInteger(citizen.homeSectorId)) {
      errors.push(`Citizen ${citizen.id} (${citizen.name}) has invalid homeSectorId ${citizen.homeSectorId}.`);
    } else {
      sectorCounts.set(citizen.homeSectorId, (sectorCounts.get(citizen.homeSectorId) ?? 0) + 1);
    }

    const existingId = seenIds.get(citizen.id);
    if (existingId) {
      errors.push(`Duplicate citizen id "${citizen.id}" (${existingId} vs ${citizen.name}).`);
    } else {
      seenIds.set(citizen.id, citizen.name);
    }

    const normalizedName = citizen.name.trim().toLowerCase();
    const existingNameId = seenNames.get(normalizedName);
    if (existingNameId) {
      errors.push(`Duplicate permanent citizen name "${citizen.name}" (${existingNameId} vs ${citizen.id}).`);
    } else {
      seenNames.set(normalizedName, citizen.id);
    }

    if (!Array.isArray(citizen.routine) || citizen.routine.length === 0) {
      errors.push(`Citizen ${citizen.id} (${citizen.name}) has an empty routine.`);
    } else {
      if (citizen.routine[0].startTurn !== 1) {
        errors.push(`Citizen ${citizen.id} (${citizen.name}) routine must start at turn 1 (got ${citizen.routine[0].startTurn}).`);
      }

      let prevStartTurn = 0;
      const distinctSectors = new Set<number>();
      for (const slot of citizen.routine) {
        if (!Number.isInteger(slot.startTurn) || slot.startTurn < 1 || slot.startTurn > 24) {
          errors.push(`Citizen ${citizen.id} (${citizen.name}) has out-of-range startTurn ${slot.startTurn}.`);
        }
        if (slot.startTurn <= prevStartTurn) {
          errors.push(
            `Citizen ${citizen.id} (${citizen.name}) routine startTurn is not strictly ascending (${prevStartTurn} -> ${slot.startTurn}).`,
          );
        }
        prevStartTurn = slot.startTurn;

        if (!Number.isInteger(slot.sectorId) || slot.sectorId < 1 || slot.sectorId > 9) {
          errors.push(`Citizen ${citizen.id} (${citizen.name}) routine references invalid sectorId ${slot.sectorId}.`);
        } else {
          distinctSectors.add(slot.sectorId);
        }
      }

      if (distinctSectors.size < 3 || distinctSectors.size > 4) {
        errors.push(
          `Citizen ${citizen.id} (${citizen.name}) must visit 3-4 distinct sectors (visits ${distinctSectors.size}: [${[...distinctSectors].join(", ")}]).`,
        );
      }
    }

    if (citizen.shopkeeperOf) {
      const listBySector = shopkeepersBySector.get(citizen.homeSectorId) ?? [];
      listBySector.push(citizen);
      shopkeepersBySector.set(citizen.homeSectorId, listBySector);

      const listByType = shopkeepersByType.get(citizen.shopkeeperOf) ?? [];
      listByType.push(citizen);
      shopkeepersByType.set(citizen.shopkeeperOf, listByType);

      const hasShopShift = citizen.routine.some(
        (slot) =>
          slot.locationKind === "SHOP" &&
          slot.shopType === citizen.shopkeeperOf &&
          slot.sectorId === citizen.homeSectorId,
      );
      if (!hasShopShift) {
        errors.push(
          `Shopkeeper ${citizen.id} (${citizen.name}) is missing a SHOP routine slot for ${citizen.shopkeeperOf} in sector ${citizen.homeSectorId}.`,
        );
      }
    } else if (isShopkeeperJobTitle(citizen.job)) {
      errors.push(
        `Non-shopkeeper ${citizen.id} (${citizen.name}) has forbidden shopkeeper job title "${citizen.job}".`,
      );
    }
  }

  for (let sectorId = 1; sectorId <= 9; sectorId++) {
    const count = sectorCounts.get(sectorId) ?? 0;
    if (count !== 20) {
      errors.push(`Sector ${sectorId} expected 20 citizens, found ${count}.`);
    }

    const sectorShopkeepers = shopkeepersBySector.get(sectorId) ?? [];
    if (sectorShopkeepers.length !== 1) {
      errors.push(
        `Sector ${sectorId} expected exactly 1 shopkeeper, found ${sectorShopkeepers.length} (${sectorShopkeepers.map((c) => c.id).join(", ")}).`,
      );
    }
  }

  for (const shopType of ALL_SHOP_TYPES) {
    const keepers = shopkeepersByType.get(shopType) ?? [];
    if (keepers.length !== 1) {
      errors.push(
        `ShopType ${shopType} expected exactly 1 shopkeeper, found ${keepers.length} (${keepers.map((c) => c.id).join(", ")}).`,
      );
    }
  }

  return errors;
}
