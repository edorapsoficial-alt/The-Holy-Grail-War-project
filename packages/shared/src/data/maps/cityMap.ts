import cityConfigJson from "./cityConfig.json";
import type {
  BuildingCategory,
  BuildingDefinition,
  BuildingFacadeStyle,
  GridCoord,
  HeightLayer,
  LeylineDefinition,
  MapProp,
  MapPropKind,
  NewspaperStandDefinition,
  SectorDefinition,
  SectorMapData,
  StairLink,
  TileKind,
  TransitMode,
  TransitRouteDefinition,
  TransitStationDefinition,
} from "../../types/map.js";
import type { DayPhase } from "../../engine/formulas.js";
import { getLayerGrid, isTileWalkable } from "./mvpSector.js";

type PresetCode = "A" | "B" | "C";

interface BuildingBlueprint {
  slot: number;
  role: "SHOP" | "HOTEL" | "SCHOOL" | "CANDIDATE";
  dx: number;
  dy: number;
  width: number;
  height: number;
  hasSecondFloor: boolean;
  doorSide: "NORTH" | "SOUTH" | "EAST" | "WEST";
}

interface SectorPresetConfig {
  lockedPlot: number;
  emptyPlots: [number, number];
  furnishedKinds: Record<string, Exclude<BuildingCategory, "SHOP" | "HOTEL" | "SCHOOL" | "BASE_EMPTY" | "LOCKED">>;
}

interface SectorConfigEntry {
  id: number;
  name: string;
  shopName: string;
  shopType: string;
  hotelName: string;
  npcTraffic: "HIGH" | "LOW" | "ZERO";
  cx: number;
  cy: number;
  accentColor: number;
  shopColors: { roof: number; wall: number };
  hotelColors: { roof: number; wall: number };
  parkRect: { dx: number; dy: number; width: number; height: number };
  leyline: {
    id: string;
    name: string;
    dx: number;
    dy: number;
    radius: number;
    masterManaPerTurn: number;
    servantManaPerTurn: number;
  } | null;
  buildings: BuildingBlueprint[];
  presets: Record<PresetCode, SectorPresetConfig>;
}

interface CityConfigFile {
  width: number;
  height: number;
  hexRadius: number;
  river: {
    baseY: number;
    amplitude: number;
    halfWidth: number;
    bridges: Array<{ id: string; x: number; width: number; yStart: number; yEnd: number }>;
  };
  sectors: SectorConfigEntry[];
}

const CITY_CONFIG = cityConfigJson as unknown as CityConfigFile;
const PRESET_CODES: readonly PresetCode[] = ["A", "B", "C"];

const CATEGORY_COLORS: Record<BuildingCategory, { roof: number; wall: number }> = {
  SHOP: { roof: 0x7c3e2c, wall: 0x4b3b36 },
  HOTEL: { roof: 0x3b495e, wall: 0x2e3746 },
  SCHOOL: { roof: 0x7a4236, wall: 0x54342d },
  BASE_EMPTY: { roof: 0x4a5568, wall: 0x363d4a },
  RESIDENTIAL: { roof: 0x5c463c, wall: 0x3d302a },
  OFFICE: { roof: 0x3c4d63, wall: 0x2a3645 },
  WAREHOUSE: { roof: 0x424a52, wall: 0x2c3138 },
  LOCKED: { roof: 0x2b303a, wall: 0x1e222a },
};

const CONCEALED_LOCKED_PALETTES: ReadonlyArray<{ roof: number; wall: number }> = [
  CATEGORY_COLORS.RESIDENTIAL,
  CATEGORY_COLORS.OFFICE,
  CATEGORY_COLORS.WAREHOUSE,
  CATEGORY_COLORS.BASE_EMPTY,
];

const CONCEALED_LOCKED_FACADES: readonly BuildingFacadeStyle[] = [
  "BRICK",
  "CONCRETE",
  "INDUSTRIAL",
  "TIMBER",
];

function computeBuildingVisuals(
  sectorId: number,
  slot: number,
  category: BuildingCategory,
  shopType: string | undefined,
  isLockedPreset: boolean,
): { visualHeightOffset: number; facadeStyle: BuildingFacadeStyle } {
  if (isLockedPreset) {
    const idx = (sectorId + slot) % 4;
    const heightStep = ((sectorId * 7 + slot * 13) % 10) / 9;
    return {
      visualHeightOffset: Number((0.2 + heightStep * 1.8).toFixed(2)),
      facadeStyle: CONCEALED_LOCKED_FACADES[idx],
    };
  }

  const downtownBonus = sectorId === 1 ? 0.35 : 0;
  const clampHeight = (val: number) => Number(Math.min(1.8, Math.max(0.0, val)).toFixed(2));

  if (category === "SHOP") {
    if (shopType === "BOUTIQUE") {
      return { visualHeightOffset: 1.8, facadeStyle: "COMMERCIAL_TILE" };
    }
    if (shopType === "CHURCH") {
      return { visualHeightOffset: 1.7, facadeStyle: "BRICK" };
    }
    if (shopType === "SHRINE" || shopType === "FLORIST") {
      return {
        visualHeightOffset: clampHeight(0.45 + ((sectorId + slot) % 4) * 0.15),
        facadeStyle: "TIMBER",
      };
    }
    if (shopType === "BLACK_MARKET") {
      return {
        visualHeightOffset: clampHeight(0.5 + ((sectorId + slot) % 4) * 0.15),
        facadeStyle: "INDUSTRIAL",
      };
    }
    return {
      visualHeightOffset: clampHeight(0.5 + ((sectorId + slot) % 4) * 0.15 + downtownBonus),
      facadeStyle: "COMMERCIAL_TILE",
    };
  }

  if (category === "HOTEL") {
    return {
      visualHeightOffset: clampHeight(1.25 + ((sectorId + slot) % 4) * 0.15 + downtownBonus * 0.5),
      facadeStyle: sectorId === 1 || sectorId === 6 ? "COMMERCIAL_TILE" : "CONCRETE",
    };
  }

  if (category === "SCHOOL") {
    return { visualHeightOffset: 1.4, facadeStyle: "BRICK" };
  }

  if (category === "OFFICE") {
    return {
      visualHeightOffset: clampHeight(0.95 + ((sectorId + slot) % 4) * 0.18 + downtownBonus),
      facadeStyle: "CONCRETE",
    };
  }

  if (category === "WAREHOUSE") {
    return {
      visualHeightOffset: clampHeight(0.45 + ((sectorId + slot) % 4) * 0.2),
      facadeStyle: "INDUSTRIAL",
    };
  }

  if (category === "BASE_EMPTY") {
    return {
      visualHeightOffset: clampHeight(((sectorId * 3 + slot * 5) % 6) * 0.18 + downtownBonus),
      facadeStyle: CONCEALED_LOCKED_FACADES[(sectorId + slot) % 4],
    };
  }

  // RESIDENTIAL
  return {
    visualHeightOffset: clampHeight(((sectorId * 3 + slot * 5) % 5) * 0.2 + downtownBonus),
    facadeStyle: (sectorId + slot) % 2 === 0 ? "BRICK" : "TIMBER",
  };
}

function createEmptyGrid(width: number, height: number, fill: TileKind): TileKind[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => fill));
}

function fillRect(
  grid: TileKind[][],
  x: number,
  y: number,
  w: number,
  h: number,
  kind: TileKind,
): void {
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      if (row >= 0 && row < grid.length && col >= 0 && col < grid[0].length) {
        grid[row][col] = kind;
      }
    }
  }
}

function fillStreetSegment(
  grid: TileKind[][],
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      if (row >= 0 && row < grid.length && col >= 0 && col < grid[0].length) {
        if (grid[row][col] !== "WATER") {
          grid[row][col] = "STREET";
        }
      }
    }
  }
}

function strokeBuildingWalls(
  grid: TileKind[][],
  x: number,
  y: number,
  w: number,
  h: number,
  wallKind: TileKind,
  floorKind: TileKind,
): void {
  fillRect(grid, x, y, w, h, floorKind);
  for (let col = x; col < x + w; col++) {
    grid[y][col] = wallKind;
    grid[y + h - 1][col] = wallKind;
  }
  for (let row = y; row < y + h; row++) {
    grid[row][x] = wallKind;
    grid[row][x + w - 1] = wallKind;
  }
}

function isInsidePointyHex(x: number, y: number, cx: number, cy: number, radius: number): boolean {
  const dx = Math.abs(x - cx);
  const dy = Math.abs(y - cy);
  if (dx > radius * 0.8660254) return false;
  return dy + dx / 1.7320508 <= radius;
}

function getHexVertices(cx: number, cy: number, radius: number): Array<{ x: number; y: number }> {
  const verts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 6; i++) {
    const ang = ((60 * i + 30) * Math.PI) / 180;
    verts.push({
      x: Number((cx + radius * Math.cos(ang)).toFixed(2)),
      y: Number((cy + radius * Math.sin(ang)).toFixed(2)),
    });
  }
  return verts;
}

export function normalizeCityPresetSeed(seed?: string): string {
  const count = CITY_CONFIG.sectors.length;
  const clean = (seed ?? "A").toUpperCase().replace(/[^ABC]/g, "");
  if (clean.length === 0) return "A".repeat(count);
  let out = "";
  for (let i = 0; i < count; i++) {
    out += clean[i % clean.length];
  }
  return out;
}

export function generateRandomCityPresetSeed(rng: () => number = Math.random): string {
  const count = CITY_CONFIG.sectors.length;
  let out = "";
  for (let i = 0; i < count; i++) {
    out += PRESET_CODES[Math.floor(rng() * PRESET_CODES.length)];
  }
  return out;
}

function addPropSafe(
  props: MapProp[],
  occupiedKeys: Set<string>,
  protectedKeys: Set<string>,
  prop: MapProp,
): void {
  const key = `${prop.x},${prop.y},${prop.z}`;
  if (occupiedKeys.has(key)) return;
  if (prop.blocksMovement && protectedKeys.has(key)) return;
  occupiedKeys.add(key);
  props.push(prop);
}

/**
 * Populates each building's interior (Layer 0 & Layer 1) with themed furniture
 * scaled to the building's actual dimensions while keeping doors and stairs clear.
 */
function populateBuildingInterior(
  b: BuildingDefinition,
  stairs: StairLink[],
  props: MapProp[],
  occupiedKeys: Set<string>,
): void {
  if (b.isLockedPreset) return;

  const protectedKeys = new Set<string>();
  for (const d of b.doors) {
    protectedKeys.add(`${d.x},${d.y},0`);
    for (const [ox, oy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      protectedKeys.add(`${d.x + ox},${d.y + oy},0`);
    }
  }
  for (const s of stairs) {
    if (
      s.from.x >= b.x &&
      s.from.x < b.x + b.width &&
      s.from.y >= b.y &&
      s.from.y < b.y + b.height
    ) {
      protectedKeys.add(`${s.from.x},${s.from.y},${s.from.z}`);
      for (const [ox, oy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        protectedKeys.add(`${s.from.x + ox},${s.from.y + oy},${s.from.z}`);
      }
    }
  }

  let idx = 0;
  const place = (kind: MapPropKind, dx: number, dy: number, z: HeightLayer, blocks: boolean) => {
    const px = b.x + dx;
    const py = b.y + dy;
    if (px <= b.x || px >= b.x + b.width - 1 || py <= b.y || py >= b.y + b.height - 1) return;
    addPropSafe(props, occupiedKeys, protectedKeys, {
      id: `${b.id}_p_${idx++}`,
      kind,
      x: px,
      y: py,
      z,
      blocksMovement: blocks,
      buildingId: b.id,
    });
  };

  const maxDx = b.width - 2;
  const maxDy = b.height - 2;

  if (b.category === "BASE_EMPTY") {
    place("CRATE_STACK", 1, maxDy, 0, true);
    place("CHAIR", maxDx, 1, 0, false);
    if (b.hasSecondFloor) {
      place("CRATE_STACK", maxDx, 1, 1, true);
    }
    return;
  }

  if (b.category === "HOTEL") {
    // Open walkable keeper lane at dy = 1 behind the reception counter
    place("COUNTER", 2, 2, 0, true);
    place("COUNTER", 3, 2, 0, true);
    place("RECEPTION_DESK", 4, 2, 0, true);
    place("PLANTER_BOX", 1, 1, 0, false);
    place("FLOWER_STAND", maxDx, 1, 0, false);
    place("SOFA", 1, maxDy, 0, false);
    place("TABLE", 2, maxDy, 0, false);
    place("CHAIR", 3, maxDy, 0, false);
    place("BOOKSHELF", maxDx, maxDy, 0, true);
    if (b.hasSecondFloor) {
      place("BED", 1, 1, 1, true);
      place("DESK", 2, 1, 1, false);
      place("CHAIR", 3, 1, 1, false);
      place("BED", maxDx, 1, 1, true);
      place("CHAIR", maxDx - 1, 1, 1, false);
      place("BOOKSHELF", 1, maxDy, 1, true);
      if (b.width >= 8) {
        place("BED", maxDx, maxDy - 1, 1, true);
        place("TABLE", maxDx - 2, maxDy, 1, false);
      }
    }
    if (b.hasRooftop) {
      place("ROOF_WATER_TANK", 2, 1, 2, true);
    }
    return;
  }

  if (b.category === "SHOP") {
    switch (b.shopType) {
      case "DINER":
        // 12x9 social café: open dy = 1 keeper lane behind counter, 3 tables >= 4t apart
        place("COUNTER", 2, 2, 0, true);
        place("COUNTER", 3, 2, 0, true);
        place("COUNTER", 4, 2, 0, true);
        place("COUNTER", 5, 2, 0, true);
        place("ESPRESSO_MACHINE", 6, 2, 0, true);
        place("BAR_STOOL", 2, 3, 0, false);
        place("BAR_STOOL", 3, 3, 0, false);
        place("BAR_STOOL", 4, 3, 0, false);
        place("BAR_STOOL", 5, 3, 0, false);
        place("PLANTER_BOX", 1, 4, 0, false);
        place("PLANTER_BOX", maxDx, 4, 0, false);
        place("CHAIR", 1, 6, 0, false);
        place("TABLE", 2, 6, 0, false);
        place("SOFA", 3, 6, 0, false);
        place("CHAIR", 5, 6, 0, false);
        place("TABLE", 6, 6, 0, false);
        place("CHAIR", 7, 6, 0, false);
        place("CHAIR", 8, 2, 0, false);
        place("TABLE", 9, 2, 0, false);
        place("SOFA", 10, 2, 0, false);
        place("FLOWER_STAND", 10, 6, 0, false);
        break;
      case "BLACK_MARKET":
        // Open keeper lane at dy = 1 behind counter
        place("COUNTER", 2, 2, 0, true);
        place("COUNTER", 3, 2, 0, true);
        place("WORKBENCH", 1, 3, 0, true);
        place("WEAPON_RACK", 1, 1, 0, true);
        place("WEAPON_RACK", 1, maxDy, 0, true);
        place("CRATE_STACK", maxDx, 1, 0, true);
        place("CRATE_STACK", maxDx, 2, 0, true);
        place("DISPLAY_CASE", 2, maxDy, 0, true);
        place("DESK", maxDx - 1, maxDy, 0, false);
        place("CHAIR", maxDx, maxDy, 0, false);
        break;
      case "SHRINE":
      case "PHARMACY":
        place("ALTAR", Math.floor(b.width / 2), 1, 0, true);
        place("PHARMACY_SHELF", 1, 2, 0, true);
        place("MEDICAL_BED", maxDx, 2, 0, true);
        place("PLANTER_BOX", 1, 1, 0, false);
        place("PEW", 2, 3, 0, false);
        place("PEW", maxDx - 1, 3, 0, false);
        place("BOOKSHELF", 1, maxDy, 0, true);
        place("FLOWER_STAND", maxDx, maxDy, 0, false);
        break;
      case "INFORMANT_BAR":
        // 12x9 social bar: open dy = 1 keeper lane behind counter, 3 tables >= 4t apart
        place("COUNTER", 2, 2, 0, true);
        place("COUNTER", 3, 2, 0, true);
        place("COUNTER", 4, 2, 0, true);
        place("COUNTER", 5, 2, 0, true);
        place("ESPRESSO_MACHINE", 6, 2, 0, true);
        place("BAR_STOOL", 2, 3, 0, false);
        place("BAR_STOOL", 3, 3, 0, false);
        place("BAR_STOOL", 4, 3, 0, false);
        place("BAR_STOOL", 5, 3, 0, false);
        place("PLANTER_BOX", 1, 4, 0, false);
        place("PLANTER_BOX", maxDx, 4, 0, false);
        place("CHAIR", 1, 6, 0, false);
        place("TABLE", 2, 6, 0, false);
        place("SOFA", 3, 6, 0, false);
        place("CHAIR", 5, 6, 0, false);
        place("TABLE", 6, 6, 0, false);
        place("CHAIR", 7, 6, 0, false);
        place("CHAIR", 8, 2, 0, false);
        place("TABLE", 9, 2, 0, false);
        place("SOFA", 10, 2, 0, false);
        place("BOOKSHELF", 10, 6, 0, true);
        break;
      case "BOUTIQUE":
        // Grand 15x11 Mall interior: fountain atrium, mannequins, racks, kiosks, arcade, escalator, open dy=4 lane
        place("DISPLAY_CASE", 1, 1, 0, true);
        place("MANNEQUIN", 2, 1, 0, true);
        place("DISPLAY_CASE", 4, 1, 0, true);
        place("MANNEQUIN", 5, 1, 0, true);
        place("DISPLAY_CASE", maxDx - 3, 1, 0, true);
        place("MANNEQUIN", maxDx - 1, 1, 0, true);
        place("DISPLAY_CASE", maxDx, 1, 0, true);
        place("CLOTHING_RACK", 3, 2, 0, true);
        place("CLOTHING_RACK", 5, 2, 0, true);
        place("FOUNTAIN", Math.floor(b.width / 2), 2, 0, true);
        place("CLOTHING_RACK", maxDx - 4, 2, 0, true);
        place("CLOTHING_RACK", maxDx - 2, 2, 0, true);
        place("ESCALATOR", 2, 3, 0, true);
        place("COUNTER", 3, 5, 0, true);
        place("COUNTER", maxDx - 2, 5, 0, true);
        place("KIOSK", 4, 6, 0, true);
        place("KIOSK", maxDx - 3, 6, 0, true);
        place("ARCADE_CABINET", 1, 6, 0, true);
        place("ARCADE_CABINET", 1, 7, 0, true);
        place("PLANTER_BOX", 1, 4, 0, false);
        place("PLANTER_BOX", maxDx, 4, 0, false);
        place("PLANTER_BOX", 1, maxDy, 0, false);
        place("PLANTER_BOX", maxDx, maxDy, 0, false);
        place("SOFA", Math.floor(b.width / 2), 4, 0, false);
        place("FLOWER_STAND", Math.floor(b.width / 2), 6, 0, false);
        place("TABLE", 2, maxDy - 1, 0, false);
        place("CHAIR", 3, maxDy - 1, 0, false);
        place("SOFA", 6, maxDy - 1, 0, false);
        place("TABLE", 7, maxDy - 1, 0, false);
        place("CHAIR", 8, maxDy - 1, 0, false);
        place("TABLE", maxDx - 1, maxDy - 1, 0, false);
        place("CHAIR", maxDx, maxDy - 1, 0, false);
        if (b.hasSecondFloor) {
          place("DISPLAY_CASE", 2, 2, 1, true);
          place("MANNEQUIN", 3, 1, 1, true);
          place("CLOTHING_RACK", 4, 2, 1, true);
          place("KIOSK", Math.floor(b.width / 2), 1, 1, true);
          place("MANNEQUIN", maxDx - 2, 1, 1, true);
          place("CLOTHING_RACK", maxDx - 3, 2, 1, true);
          place("DISPLAY_CASE", maxDx - 1, 2, 1, true);
          place("ESCALATOR", 2, 3, 1, true);
          place("ARCADE_CABINET", maxDx, 4, 1, true);
          place("PLANTER_BOX", 1, maxDy - 1, 1, false);
          place("PLANTER_BOX", maxDx, maxDy - 1, 1, false);
          place("SOFA", Math.floor(b.width / 2), 3, 1, false);
          place("TABLE", Math.floor(b.width / 2) - 1, 5, 1, false);
          place("CHAIR", Math.floor(b.width / 2) + 1, 5, 1, false);
        }
        if (b.hasRooftop) {
          place("ROOF_WATER_TANK", 2, 1, 2, true);
        }
        break;
      case "CHURCH":
        // Monumental 11x9 Cathedral nave
        place("ALTAR", Math.floor(b.width / 2), 1, 0, true);
        place("PLANTER_BOX", 1, 1, 0, false);
        place("PLANTER_BOX", maxDx, 1, 0, false);
        for (const rowDy of [3, 5]) {
          place("PEW", 2, rowDy, 0, false);
          place("PEW", 3, rowDy, 0, false);
          place("PEW", maxDx - 2, rowDy, 0, false);
          place("PEW", maxDx - 1, rowDy, 0, false);
        }
        place("BOOKSHELF", 1, maxDy, 0, true);
        place("BOOKSHELF", maxDx, maxDy, 0, true);
        break;
      case "FLORIST":
        // Open keeper lane at dy = 1 behind counter
        place("COUNTER", 2, 2, 0, true);
        place("COUNTER", 3, 2, 0, true);
        place("WORKBENCH", 1, 3, 0, true);
        place("FLOWER_STAND", maxDx, 1, 0, false);
        place("PLANTER_BOX", maxDx, 2, 0, false);
        place("FLOWER_STAND", maxDx, 3, 0, false);
        place("FLOWER_STAND", 1, maxDy, 0, false);
        place("PLANTER_BOX", 2, maxDy, 0, false);
        place("FLOWER_STAND", maxDx - 1, maxDy, 0, false);
        break;
      case "BIKE_SHOP":
        // Open keeper lane at dy = 1 behind counter
        place("COUNTER", 2, 2, 0, true);
        place("COUNTER", 3, 2, 0, true);
        place("COUNTER", 4, 2, 0, true);
        place("WORKBENCH", 1, 3, 0, true);
        place("PLANTER_BOX", 1, 1, 0, false);
        place("PALLET_FORKLIFT", maxDx - 1, 2, 0, true);
        place("DISPLAY_CASE", maxDx, 1, 0, true);
        place("DISPLAY_CASE", maxDx, 3, 0, true);
        place("DISPLAY_CASE", 1, maxDy, 0, true);
        place("TABLE", maxDx - 1, maxDy, 0, false);
        place("CHAIR", maxDx, maxDy, 0, false);
        break;
      case "JEWELER":
      default:
        // Open keeper lane at dx = maxDx behind counter
        place("DISPLAY_CASE", 1, 1, 0, true);
        place("DISPLAY_CASE", 3, 1, 0, true);
        place("PLANTER_BOX", 1, 2, 0, false);
        place("COUNTER", maxDx - 1, 2, 0, true);
        place("COUNTER", maxDx - 1, 3, 0, true);
        place("RECEPTION_DESK", maxDx - 1, 4, 0, true);
        place("DISPLAY_CASE", 1, maxDy, 0, true);
        place("DESK", 2, maxDy, 0, false);
        place("CHAIR", 3, maxDy, 0, false);
        break;
    }
    return;
  }

  if (b.category === "SCHOOL") {
    // 1F Reception + Classrooms + Bookcases
    place("RECEPTION_DESK", 1, 2, 0, true);
    place("COUNTER", 2, 2, 0, true);
    place("COUNTER", 3, 2, 0, true);
    place("CHALKBOARD", 4, 1, 0, true);
    place("CHALKBOARD", 6, 1, 0, true);
    place("BOOKSHELF", maxDx, 1, 0, true);
    place("BOOKSHELF", maxDx, 2, 0, true);
    place("DESK", 2, 4, 0, false);
    place("CHAIR", 3, 4, 0, false);
    place("DESK", 5, 4, 0, false);
    place("CHAIR", 6, 4, 0, false);
    place("DESK", maxDx - 1, 4, 0, false);
    place("CHAIR", maxDx, 4, 0, false);
    place("PLANTER_BOX", 1, maxDy, 0, false);
    place("DESK", 2, maxDy, 0, false);
    place("CHAIR", 3, maxDy, 0, false);
    place("TABLE", maxDx - 2, maxDy, 0, false);
    place("CHAIR", maxDx - 1, maxDy, 0, false);
    if (b.hasSecondFloor) {
      // 2F Library + Lecture Classrooms
      place("BOOKSHELF", 1, 1, 1, true);
      place("BOOKSHELF", 2, 1, 1, true);
      place("CHALKBOARD", 5, 1, 1, true);
      place("BOOKSHELF", maxDx, 1, 1, true);
      place("DESK", 4, 2, 1, false);
      place("CHAIR", 5, 2, 1, false);
      place("DESK", 7, 2, 1, false);
      place("CHAIR", 8, 2, 1, false);
      place("DESK", 4, 4, 1, false);
      place("CHAIR", 5, 4, 1, false);
      place("TABLE", 2, maxDy, 1, false);
      place("CHAIR", 3, maxDy, 1, false);
      place("TABLE", maxDx - 1, maxDy, 1, false);
      place("CHAIR", maxDx, maxDy, 1, false);
    }
    if (b.hasRooftop) {
      place("ROOF_WATER_TANK", 2, 1, 2, true);
    }
    return;
  }

  if (b.category === "OFFICE") {
    place("DESK", 1, 1, 0, false);
    place("CHAIR", 2, 1, 0, false);
    place("PLANTER_BOX", 1, 2, 0, false);
    place("RECEPTION_DESK", 3, 2, 0, true);
    place("FLOWER_STAND", Math.floor(b.width / 2), 1, 0, false);
    if (b.width >= 7) {
      place("TABLE", maxDx - 1, 1, 0, false);
      place("CHAIR", maxDx, 1, 0, false);
    }
    place("DESK", maxDx - 1, maxDy, 0, false);
    place("CHAIR", maxDx, maxDy, 0, false);
    place("BOOKSHELF", 1, maxDy, 0, true);
    if (b.hasSecondFloor) {
      place("DESK", 2, 1, 1, false);
      place("CHAIR", 3, 1, 1, false);
      place("BOOKSHELF", maxDx, 1, 1, true);
      place("SOFA", 1, maxDy, 1, false);
      place("TABLE", 2, maxDy, 1, false);
    }
    if (b.hasRooftop) {
      place("ROOF_WATER_TANK", 2, 1, 2, true);
    }
    return;
  }

  if (b.category === "WAREHOUSE") {
    place("CRATE_STACK", 1, 1, 0, true);
    place("PALLET_FORKLIFT", 2, 2, 0, true);
    place("WEAPON_RACK", maxDx - 1, 1, 0, true);
    place("CRATE_STACK", maxDx, 1, 0, true);
    place("WORKBENCH", 2, maxDy, 0, true);
    place("CRATE_STACK", maxDx, maxDy, 0, true);
    if (b.width >= 10) {
      place("CRATE_STACK", Math.floor(b.width / 2), 2, 0, true);
      place("CRATE_STACK", Math.floor(b.width / 2), maxDy - 1, 0, true);
    }
    if (b.hasSecondFloor) {
      place("CRATE_STACK", 1, 1, 1, true);
      place("CRATE_STACK", maxDx, 2, 1, true);
    }
    if (b.hasRooftop) {
      place("ROOF_WATER_TANK", 2, 1, 2, true);
    }
    return;
  }

  // RESIDENTIAL (compact 5x5 / 6x5 / 7x5 houses)
  place("SOFA", 1, 1, 0, false);
  place("TABLE", 2, 1, 0, false);
  place("CHAIR", 3, 1, 0, false);
  place("FLOWER_STAND", maxDx, 1, 0, false);
  place("BOOKSHELF", 1, maxDy, 0, true);
  if (b.width >= 6) {
    place("CHAIR", maxDx - 1, maxDy, 0, false);
    place("DESK", maxDx, maxDy, 0, false);
  }
  if (b.hasSecondFloor) {
    place("BED", 1, 1, 1, true);
    place("DESK", maxDx, 1, 1, false);
    place("CHAIR", maxDx - 1, 1, 1, false);
    place("BOOKSHELF", 1, maxDy, 1, true);
    if (b.width >= 7) {
      place("BED", maxDx, maxDy, 1, true);
    }
  }
}

/**
 * Generates the spacious 116x136 8-Sector Hexagonal-Cluster Fuyuki City (2-3-2-1 layout)
 * with organic varied building footprints, curving river + 3 bridges, harbor piers,
 * 4 fixed Leylines, 8 Shops, 8 Hotels, 8 Newspaper Stands, and 3-preset randomization.
 */
export function createCityMap(presetSeed?: string): SectorMapData {
  const normalizedSeed = normalizeCityPresetSeed(presetSeed);
  const { width, height, hexRadius, river } = CITY_CONFIG;

  const layerUnderground = createEmptyGrid(width, height, "EMPTY");
  const layer0 = createEmptyGrid(width, height, "WATER");
  const layer1 = createEmptyGrid(width, height, "EMPTY");
  const layer2 = createEmptyGrid(width, height, "EMPTY");

  // 1) Carve the 8 Hexagonal Sector Islands on Layer 0 (SIDEWALK base)
  for (const s of CITY_CONFIG.sectors) {
    const rInt = Math.ceil(hexRadius) + 1;
    for (let y = s.cy - rInt; y <= s.cy + rInt; y++) {
      for (let x = s.cx - rInt; x <= s.cx + rInt; x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        if (isInsidePointyHex(x, y, s.cx, s.cy, hexRadius)) {
          layer0[y][x] = "SIDEWALK";
        }
      }
    }
  }

  // 2) Carve Inter-Sector Avenues & Internal District Streets
  // Row 1 (cy=22): S3 (40,22) <-> S7 (75,22)
  fillStreetSegment(layer0, 26, 21, 64, 2);
  fillStreetSegment(layer0, 39, 8, 3, 30); // S3 N-S
  fillStreetSegment(layer0, 74, 8, 3, 30); // S7 N-S
  fillStreetSegment(layer0, 22, 36, 72, 2); // Row1 <-> Row2 collector avenue

  // Row 2 (cy=52): S6 (23,52) <-> S1 (58,52) <-> S2 (93,52)
  fillStreetSegment(layer0, 9, 51, 98, 2);
  fillStreetSegment(layer0, 22, 36, 3, 28); // S6 N-S
  fillStreetSegment(layer0, 57, 36, 3, 29); // S1 N-S (aligns with Central Bridge)
  fillStreetSegment(layer0, 92, 36, 3, 28); // S2 N-S

  // Row 3 (cy=85): S5 (40,85) <-> S4 (75,85)
  fillStreetSegment(layer0, 26, 84, 64, 2);
  fillStreetSegment(layer0, 39, 71, 3, 29); // S5 N-S
  fillStreetSegment(layer0, 74, 71, 3, 29); // S4 N-S
  fillStreetSegment(layer0, 22, 98, 55, 2); // Row3 <-> Row4 collector avenue (connects S9/S5/S4)

  // Row 4 (cy=114): S9 School District (23,114) <-> S8 Harbor (58,114)
  fillStreetSegment(layer0, 9, 113, 64, 2);
  fillStreetSegment(layer0, 22, 98, 3, 29); // S9 N-S avenue
  fillStreetSegment(layer0, 57, 71, 3, 52); // Central spine S1 -> Bridge -> S5/S4 -> S8 Harbor

  // Bridge approach connectors on North & South banks
  fillStreetSegment(layer0, 34, 51, 4, 14); // S6/S1 -> West Bridge
  fillStreetSegment(layer0, 34, 71, 4, 15); // West Bridge -> S5
  fillStreetSegment(layer0, 81, 51, 3, 14); // S2 -> East Bridge
  fillStreetSegment(layer0, 81, 71, 3, 15); // East Bridge -> S4

  // 3) Carve the Curving Fuyuki River between Row 2 and Row 3 + 3 Bridges + 2 Harbor Piers
  for (let x = 0; x < width; x++) {
    const rCenter = Math.round(river.baseY + Math.sin(x * 0.08) * river.amplitude);
    for (let y = rCenter - river.halfWidth; y <= rCenter + river.halfWidth; y++) {
      if (y >= 0 && y < height) {
        layer0[y][x] = "WATER";
      }
    }
  }

  // Trim S1's south hex tip around the central bridge channel so it spans clean open water
  fillRect(layer0, 50, 65, 16, 10, "WATER");

  for (const br of river.bridges) {
    fillRect(layer0, br.x, br.yStart, br.width, br.yEnd - br.yStart + 1, "BRIDGE");
  }

  // Ensure Central Bridge & West Bridge landings connect cleanly to South Bank streets
  fillRect(layer0, 57, 79, 3, 7, "STREET");
  fillRect(layer0, 31, 71, 8, 2, "STREET");
  fillRect(layer0, 31, 72, 2, 14, "STREET");

  // Harbor Wooden Piers extending south into the Bay
  fillRect(layer0, 49, 123, 3, 10, "BRIDGE");
  fillRect(layer0, 65, 123, 3, 11, "BRIDGE");

  const sectors: SectorDefinition[] = [];
  const buildings: BuildingDefinition[] = [];
  const stairs: StairLink[] = [];
  const leylines: LeylineDefinition[] = [];
  const newspaperStands: NewspaperStandDefinition[] = [];
  const props: MapProp[] = [];
  const occupiedPropKeys = new Set<string>();
  const protectedStreetKeys = new Set<string>();

  const getGridForLayer = (z: HeightLayer): TileKind[][] =>
    z === -1 ? layerUnderground : [layer0, layer1, layer2][z];

  const addBidirectionalStair = (
    from: GridCoord,
    to: GridCoord,
    labelUp: string,
    labelDown: string,
  ) => {
    const low = from.z < to.z ? from : to;
    const high = from.z < to.z ? to : from;
    getGridForLayer(low.z)[low.y][low.x] = "STAIRS_UP";
    getGridForLayer(high.z)[high.y][high.x] = "STAIRS_DOWN";
    stairs.push({ from: low, to: high, label: labelUp });
    stairs.push({ from: high, to: low, label: labelDown });
  };

  let streetPropIdx = 0;
  const addStreetProp = (
    kind: MapPropKind,
    x: number,
    y: number,
    z: HeightLayer,
    blocksMovement = false,
    label?: string,
  ) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    if (z === 0 && layer0[y][x] === "WATER") return;
    addPropSafe(props, occupiedPropKeys, protectedStreetKeys, {
      id: `prop_${streetPropIdx++}`,
      kind,
      x,
      y,
      z,
      blocksMovement,
      label,
    });
  };

  // Bridge lamps & bollards
  for (const br of river.bridges) {
    addStreetProp("LAMP_POST", br.x, br.yStart + 1, 0, false);
    addStreetProp("LAMP_POST", br.x + br.width - 1, br.yEnd - 1, 0, false);
    addStreetProp("BOLLARD", br.x, br.yStart, 0, false);
    addStreetProp("BOLLARD", br.x + br.width - 1, br.yEnd, 0, false);
  }

  // 4) Build each Sector's Park, Leyline, Newspaper Stand, Street Props & Organic Buildings
  for (let i = 0; i < CITY_CONFIG.sectors.length; i++) {
    const s = CITY_CONFIG.sectors[i];
    const presetCode = normalizedSeed[i] as PresetCode;
    const preset = s.presets[presetCode];

    const rInt = Math.ceil(hexRadius);
    sectors.push({
      id: s.id,
      name: s.name,
      shopName: s.shopName,
      npcTraffic: s.npcTraffic,
      bounds: {
        x: Math.max(0, s.cx - rInt),
        y: Math.max(0, s.cy - rInt),
        width: rInt * 2,
        height: rInt * 2,
      },
      centerPoint: { x: s.cx, y: s.cy, z: 0 },
      accentColor: s.accentColor,
      presetCode,
      hexCenter: { x: s.cx, y: s.cy },
      hexRadius,
      hexVertices: getHexVertices(s.cx, s.cy, hexRadius),
    });

    // Sector Park / Plaza
    const px = s.cx + s.parkRect.dx;
    const py = s.cy + s.parkRect.dy;
    for (let row = py; row < py + s.parkRect.height; row++) {
      for (let col = px; col < px + s.parkRect.width; col++) {
        if (row >= 0 && row < height && col >= 0 && col < width && layer0[row][col] === "SIDEWALK") {
          layer0[row][col] = "PARK";
        }
      }
    }
    addStreetProp("TREE", px + 1, py + 1, 0, true);
    addStreetProp("TREE", px + s.parkRect.width - 2, py + s.parkRect.height - 2, 0, true);
    addStreetProp("BENCH", px + 2, py + 1, 0, false);
    addStreetProp("TRASH_CAN", px + 1, py + s.parkRect.height - 1, 0, false);

    // Extra lush trees in S3 (Park & Temple) & S7 (Residential)
    if (s.id === 3) {
      addStreetProp("TREE", px + 4, py + 4, 0, true);
      addStreetProp("TREE", px + 2, py + 10, 0, true);
      addStreetProp("TREE", px + 8, py + 11, 0, true);
      addStreetProp("BENCH", px + 6, py + 2, 0, false);
    }

    // Fixed Leyline
    if (s.leyline) {
      const leyCenter: GridCoord = {
        x: s.cx + s.leyline.dx,
        y: s.cy + s.leyline.dy,
        z: 0,
      };
      leylines.push({
        id: s.leyline.id,
        name: s.leyline.name,
        sectorId: s.id,
        center: leyCenter,
        radius: s.leyline.radius,
        masterManaPerTurn: s.leyline.masterManaPerTurn,
        servantManaPerTurn: s.leyline.servantManaPerTurn,
      });
      if (s.id === 3) {
        addStreetProp("TORII_GATE", leyCenter.x, leyCenter.y - 1, 0, false, s.leyline.name);
      } else if (s.id === 6) {
        addStreetProp("GRAVESTONE", leyCenter.x - 1, leyCenter.y - 1, 0, true);
        addStreetProp("GRAVESTONE", leyCenter.x + 1, leyCenter.y + 1, 0, true);
        addStreetProp("GRAVESTONE", leyCenter.x - 2, leyCenter.y + 1, 0, true);
      } else if (s.id === 8) {
        addStreetProp("LIGHTHOUSE_BEACON", 66, 132, 0, false, s.leyline.name);
      }
    }

    // Newspaper Stand (1 per sector near central intersection)
    const standPos: GridCoord = { x: s.cx - 2, y: s.cy - 2, z: 0 };
    newspaperStands.push({ id: `news_s${s.id}`, sectorId: s.id, pos: standPos });
    addStreetProp("NEWS_STAND", standPos.x, standPos.y, 0, false, `Sector ${s.id} Newspaper Stand`);

    // Street furniture around sector avenues
    addStreetProp("LAMP_POST", s.cx - 2, s.cy + 1, 0, false);
    addStreetProp("LAMP_POST", s.cx + 2, s.cy - 2, 0, false);
    addStreetProp("LAMP_POST", s.cx - 8, s.cy - 2, 0, false);
    addStreetProp("LAMP_POST", s.cx + 8, s.cy + 1, 0, false);
    addStreetProp("HYDRANT", s.cx + 2, s.cy + 1, 0, false);
    addStreetProp("TRASH_CAN", s.cx - 2, s.cy + 3, 0, false);
    if (s.npcTraffic === "HIGH") {
      addStreetProp("VENDING_MACHINE", s.cx + 2, s.cy - 3, 0, false);
      addStreetProp("VENDING_MACHINE", s.cx - 3, s.cy + 1, 0, false);
    }
    if (s.id === 2 || s.id === 8) {
      addStreetProp("SHIPPING_CRATE", s.cx - 12, s.cy - 1, 0, true);
      addStreetProp("SHIPPING_CRATE", s.cx + 11, s.cy + 1, 0, true);
    }

    // Build all organic buildings for this sector
    for (const bp of s.buildings) {
      const bx = s.cx + bp.dx;
      const by = s.cy + bp.dy;

      let category: BuildingCategory;
      let name: string;
      let isEmptyForBase = false;
      let isLockedPreset = false;
      let shopType: string | undefined;
      let colors = CATEGORY_COLORS.BASE_EMPTY;

      if (bp.role === "SHOP") {
        category = "SHOP";
        name = s.shopName;
        shopType = s.shopType;
        colors = s.shopColors;
      } else if (bp.role === "HOTEL") {
        category = "HOTEL";
        name = s.hotelName;
        colors = s.hotelColors;
      } else if (bp.role === "SCHOOL") {
        category = "SCHOOL";
        name = "Fuyuki High School";
        colors = CATEGORY_COLORS.SCHOOL;
      } else if (bp.slot === preset.lockedPlot) {
        category = "LOCKED";
        name = `Sealed Building S${s.id}-${bp.slot}`;
        isLockedPreset = true;
        colors = CONCEALED_LOCKED_PALETTES[(s.id + bp.slot) % 4];
      } else if (preset.emptyPlots.includes(bp.slot)) {
        category = "BASE_EMPTY";
        name = `Empty Building S${s.id}-${bp.slot} (Base Eligible)`;
        isEmptyForBase = true;
        colors = CATEGORY_COLORS.BASE_EMPTY;
      } else {
        const furnished = preset.furnishedKinds[String(bp.slot)] ?? "RESIDENTIAL";
        category = furnished;
        name =
          furnished === "OFFICE"
            ? `District Office S${s.id}-${bp.slot}`
            : furnished === "WAREHOUSE"
              ? `Storage Warehouse S${s.id}-${bp.slot}`
              : `Townhouse S${s.id}-${bp.slot}`;
        colors = CATEGORY_COLORS[furnished];
      }

      const mainDoor =
        bp.doorSide === "EAST"
          ? { x: bx + bp.width - 1, y: by + Math.floor(bp.height / 2) }
          : bp.doorSide === "WEST"
            ? { x: bx, y: by + Math.floor(bp.height / 2) }
            : bp.doorSide === "NORTH"
              ? { x: bx + Math.floor(bp.width / 2), y: by }
              : { x: bx + Math.floor(bp.width / 2), y: by + bp.height - 1 };

      const doors = isLockedPreset
        ? []
        : bp.width >= 10
          ? [mainDoor, { x: bx + 2, y: by + bp.height - 1 }, { x: bx + bp.width - 3, y: by + bp.height - 1 }]
          : [mainDoor];

      const visuals = computeBuildingVisuals(s.id, bp.slot, category, shopType, isLockedPreset);

      const building: BuildingDefinition = {
        id: `s${s.id}_b${bp.slot}`,
        name,
        x: bx,
        y: by,
        width: bp.width,
        height: bp.height,
        hasSecondFloor: isLockedPreset ? false : bp.hasSecondFloor,
        hasRooftop: true,
        isEmptyForBase,
        doors,
        roofColor: colors.roof,
        wallColor: colors.wall,
        sectorId: s.id,
        category,
        shopType,
        isLockedPreset,
        presetSlot: bp.slot,
        visualHeightOffset: visuals.visualHeightOffset,
        facadeStyle: visuals.facadeStyle,
      };
      buildings.push(building);

      if (isLockedPreset) {
        strokeBuildingWalls(layer0, bx, by, bp.width, bp.height, "WALL", "WALL");
        fillRect(layer2, bx, by, bp.width, bp.height, "ROOF");
        const extX = bp.doorSide === "EAST" ? bx + bp.width : bx - 1;
        const roofX = bp.doorSide === "EAST" ? bx + bp.width - 1 : bx;
        if (layer0[by + 1]?.[extX] !== "WATER") {
          addBidirectionalStair(
            { x: extX, y: by + 1, z: 0 },
            { x: roofX, y: by + 1, z: 2 },
            `${name} Fire Escape (Up)`,
            `${name} Fire Escape (Down)`,
          );
        }
        addStreetProp("AC_UNIT", bx + 2, by + 2, 2, false);
        continue;
      }

      strokeBuildingWalls(layer0, bx, by, bp.width, bp.height, "WALL", "FLOOR_INTERIOR");
      for (const door of doors) {
        layer0[door.y][door.x] = "DOOR";
        protectedStreetKeys.add(`${door.x},${door.y},0`);
      }

      if (building.hasSecondFloor) {
        strokeBuildingWalls(layer1, bx, by, bp.width, bp.height, "WALL", "FLOOR_INTERIOR");
        fillRect(layer1, bx + 1, by + bp.height - 2, bp.width - 2, 1, "BALCONY");
      }

      fillRect(layer2, bx, by, bp.width, bp.height, "ROOF");
      addStreetProp("AC_UNIT", bx + bp.width - 2, by + 1, 2, false);

      if (building.hasSecondFloor) {
        addBidirectionalStair(
          { x: bx + 1, y: by + 2, z: 0 },
          { x: bx + 1, y: by + 2, z: 1 },
          `${name} Stairs (Up to 2F)`,
          `${name} Stairs (Down to 1F)`,
        );
        addBidirectionalStair(
          { x: bx + bp.width - 2, y: by + 2, z: 1 },
          { x: bx + bp.width - 2, y: by + 2, z: 2 },
          `${name} Roof Access (Up)`,
          `${name} Roof Access (Down)`,
        );
      } else {
        const extX = bp.doorSide === "EAST" ? bx + bp.width : bx - 1;
        const roofX = bp.doorSide === "EAST" ? bx + bp.width - 1 : bx;
        if (layer0[by + 1]?.[extX] !== "WATER") {
          addBidirectionalStair(
            { x: extX, y: by + 1, z: 0 },
            { x: roofX, y: by + 1, z: 2 },
            `${name} Fire Escape (Up)`,
            `${name} Fire Escape (Down)`,
          );
        }
      }

      populateBuildingInterior(building, stairs, props, occupiedPropKeys);
    }
  }

  // Layer 1 Skywalk in Commercial Center (S1) connecting Central Hotel (y=42..49) & Office Tower (y=54..60)
  for (let row = 50; row <= 53; row++) {
    layer1[row][64] = "BALCONY";
    layer1[row][65] = "BALCONY";
  }
  layer1[49][64] = "DOOR";
  layer1[49][65] = "DOOR";
  layer1[54][64] = "DOOR";
  layer1[54][65] = "DOOR";

  // 5) Daytime Public Transit Network: Subway (Layer -1), Bus Loop (Layer 0), Ferry Docks (Layer 0)
  const transitStations: TransitStationDefinition[] = [];
  const subwayDefs = [
    {
      id: "subway_s7",
      name: "Residential Station",
      sectorId: 7,
      entX: 73,
      entY: 17,
      cx0: 69,
      cy0: 14,
    },
    {
      id: "subway_s1",
      name: "Commercial Center Station",
      sectorId: 1,
      entX: 56,
      entY: 47,
      cx0: 52,
      cy0: 44,
    },
    {
      id: "subway_s5",
      name: "Shopping Mall Station",
      sectorId: 5,
      entX: 32,
      entY: 83,
      cx0: 28,
      cy0: 80,
    },
    {
      id: "subway_s8",
      name: "Harbor / Docks Station",
      sectorId: 8,
      entX: 60,
      entY: 117,
      cx0: 56,
      cy0: 114,
    },
  ] as const;

  const allSubwayIds = subwayDefs.map((s) => s.id);

  for (const st of subwayDefs) {
    // 9x7 Underground Station Chamber on Layer -1
    strokeBuildingWalls(layerUnderground, st.cx0, st.cy0, 9, 7, "WALL", "SUBWAY_PLATFORM");
    // South 2 interior rows are rail tracks + tunnel mouths on West & East walls
    fillRect(layerUnderground, st.cx0, st.cy0 + 4, 9, 2, "RAIL_TRACK");

    // Surface entrance tile (ensure walkable sidewalk & protected from blocking props)
    if (layer0[st.entY]?.[st.entX] === "WATER" || !isTileWalkable(
      { width, height, name: "", layers: [layer0, layer1, layer2], buildings, stairs, spawnPoint: { x: 58, y: 52, z: 0 } },
      st.entX,
      st.entY,
      0,
    )) {
      layer0[st.entY][st.entX] = "SIDEWALK";
    }
    protectedStreetKeys.add(`${st.entX},${st.entY},0`);
    protectedStreetKeys.add(`${st.entX},${st.entY},-1`);

    // Bidirectional stairs between Surface (z=0) and Underground Platform (z=-1)
    addBidirectionalStair(
      { x: st.entX, y: st.entY, z: -1 },
      { x: st.entX, y: st.entY, z: 0 },
      "Exit to Street (Layer 0)",
      `${st.name} (Down to Layer -1)`,
    );

    addStreetProp("SUBWAY_ENTRANCE", st.entX, st.entY, 0, false, st.name);
    addPropSafe(props, occupiedPropKeys, protectedStreetKeys, {
      id: `prop_${streetPropIdx++}`,
      kind: "TICKET_GATE",
      x: st.entX - 2,
      y: st.entY - 1,
      z: -1,
      blocksMovement: false,
      label: `${st.name} Gate`,
    });
    addPropSafe(props, occupiedPropKeys, protectedStreetKeys, {
      id: `prop_${streetPropIdx++}`,
      kind: "BENCH",
      x: st.entX + 2,
      y: st.entY - 1,
      z: -1,
      blocksMovement: false,
    });

    transitStations.push({
      id: st.id,
      name: st.name,
      mode: "SUBWAY",
      sectorId: st.sectorId,
      pos: { x: st.entX, y: st.entY - 1, z: -1 },
      surfaceEntrancePos: { x: st.entX, y: st.entY, z: 0 },
      connectedStationIds: allSubwayIds.filter((id) => id !== st.id),
    });
  }

  // Carve connecting underground RAIL_TRACK tunnels on Layer -1
  const carveUndergroundTunnel = (x0: number, y0: number, x1: number, y1: number) => {
    const stepX = x0 <= x1 ? 1 : -1;
    for (let x = x0; x !== x1 + stepX; x += stepX) {
      if (layerUnderground[y0]?.[x] === "EMPTY") {
        layerUnderground[y0][x] = "RAIL_TRACK";
      }
      if (layerUnderground[y0 + 1]?.[x] === "EMPTY") {
        layerUnderground[y0 + 1][x] = "RAIL_TRACK";
      }
    }
    const stepY = y0 <= y1 ? 1 : -1;
    for (let y = y0; y !== y1 + stepY; y += stepY) {
      if (layerUnderground[y]?.[x1] === "EMPTY") {
        layerUnderground[y][x1] = "RAIL_TRACK";
      }
      if (layerUnderground[y]?.[x1 + 1] === "EMPTY") {
        layerUnderground[y][x1 + 1] = "RAIL_TRACK";
      }
    }
  };
  for (let i = 0; i < subwayDefs.length - 1; i++) {
    const a = subwayDefs[i];
    const b = subwayDefs[i + 1];
    carveUndergroundTunnel(a.cx0 + 4, a.cy0 + 4, b.cx0 + 4, b.cy0 + 4);
  }

  // Bus Stops (Circular Outer Loop on Layer 0: S3 <-> S7 <-> S2 <-> S4 <-> S5 <-> S6 <-> S3)
  const busDefs: Array<{
    id: string;
    name: string;
    sectorId: number;
    x: number;
    y: number;
    connected: string[];
  }> = [
    { id: "bus_s3", name: "Park & Temple Bus Stop", sectorId: 3, x: 42, y: 23, connected: ["bus_s6", "bus_s7"] },
    { id: "bus_s7", name: "Residential Bus Stop", sectorId: 7, x: 77, y: 23, connected: ["bus_s3", "bus_s2"] },
    { id: "bus_s2", name: "Industrial Bus Stop", sectorId: 2, x: 95, y: 49, connected: ["bus_s7", "bus_s4"] },
    { id: "bus_s4", name: "Bohemian Bus Stop", sectorId: 4, x: 77, y: 82, connected: ["bus_s2", "bus_s5"] },
    { id: "bus_s5", name: "Shopping Mall Bus Stop", sectorId: 5, x: 42, y: 87, connected: ["bus_s4", "bus_s9"] },
    { id: "bus_s9", name: "School District Bus Stop", sectorId: 9, x: 25, y: 111, connected: ["bus_s5", "bus_s6"] },
    { id: "bus_s6", name: "Church Hill Bus Stop", sectorId: 6, x: 25, y: 48, connected: ["bus_s9", "bus_s3"] },
  ];
  for (const bs of busDefs) {
    if (layer0[bs.y]?.[bs.x] === "WATER") {
      layer0[bs.y][bs.x] = "SIDEWALK";
    }
    protectedStreetKeys.add(`${bs.x},${bs.y},0`);
    addStreetProp("BUS_STOP", bs.x, bs.y, 0, false, bs.name);
    transitStations.push({
      id: bs.id,
      name: bs.name,
      mode: "BUS",
      sectorId: bs.sectorId,
      pos: { x: bs.x, y: bs.y, z: 0 },
      connectedStationIds: bs.connected,
    });
  }

  // Coastal Ferry Docks (Layer 0 Water Crossings: S6 <-> S2 <-> S4 <-> S8)
  fillRect(layer0, 22, 62, 3, 5, "BRIDGE"); // S6 West Ferry Jetty
  fillRect(layer0, 92, 62, 3, 5, "BRIDGE"); // S2 East Ferry Jetty
  fillRect(layer0, 74, 69, 3, 4, "BRIDGE"); // S4 Riverfront Ferry Jetty
  fillRect(layer0, 65, 122, 3, 1, "SIDEWALK"); // Connect East Harbor Pier to S8 street

  const ferryDefs = [
    { id: "ferry_s6", name: "Church Hill West Ferry Dock", sectorId: 6, x: 23, y: 65 },
    { id: "ferry_s2", name: "Industrial East Ferry Dock", sectorId: 2, x: 93, y: 65 },
    { id: "ferry_s4", name: "Bohemian Riverfront Ferry Dock", sectorId: 4, x: 75, y: 70 },
    { id: "ferry_s8", name: "Harbor Main Ferry Terminal", sectorId: 8, x: 66, y: 126 },
  ] as const;
  const allFerryIds = ferryDefs.map((f) => f.id);
  for (const fd of ferryDefs) {
    protectedStreetKeys.add(`${fd.x},${fd.y},0`);
    addStreetProp("FERRY_PIER_SIGN", fd.x, fd.y, 0, false, fd.name);
    transitStations.push({
      id: fd.id,
      name: fd.name,
      mode: "FERRY",
      sectorId: fd.sectorId,
      pos: { x: fd.x, y: fd.y, z: 0 },
      connectedStationIds: allFerryIds.filter((id) => id !== fd.id),
    });
  }

  const transitRoutes: TransitRouteDefinition[] = [
    {
      id: "route_subway",
      name: "Fuyuki Metro Line (Layer -1)",
      mode: "SUBWAY",
      color: 0x818cf8,
      colorHex: "#818cf8",
      isLoop: false,
      stationIds: ["subway_s7", "subway_s1", "subway_s5", "subway_s8"],
    },
    {
      id: "route_bus",
      name: "Outer District Bus Loop",
      mode: "BUS",
      color: 0xf59e0b,
      colorHex: "#f59e0b",
      isLoop: true,
      stationIds: ["bus_s3", "bus_s7", "bus_s2", "bus_s4", "bus_s5", "bus_s9", "bus_s6"],
    },
    {
      id: "route_ferry",
      name: "River & Bay Ferry Line",
      mode: "FERRY",
      color: 0x22d3ee,
      colorHex: "#22d3ee",
      isLoop: true,
      stationIds: ["ferry_s6", "ferry_s2", "ferry_s4", "ferry_s8"],
    },
  ];

  // 6) Expanded Sector Outdoor Landmarks, Scenic Ponds, Construction Zones & Street-Level Neons
  const stairKeys0 = new Set<string>();
  for (const st of stairs) {
    if (st.from.z === 0) stairKeys0.add(`${st.from.x},${st.from.y}`);
    if (st.to.z === 0) stairKeys0.add(`${st.to.x},${st.to.y}`);
  }
  const leylineCenterKeys = new Set<string>(
    leylines.map((l) => `${l.center.x},${l.center.y}`),
  );
  const isInsideAnyBuilding = (x: number, y: number): boolean =>
    buildings.some(
      (b) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height,
    );
  const isOpenOutdoorTile = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const t = layer0[y][x];
    if (t !== "SIDEWALK" && t !== "PARK") return false;
    if (protectedStreetKeys.has(`${x},${y},0`)) return false;
    if (stairKeys0.has(`${x},${y}`)) return false;
    if (leylineCenterKeys.has(`${x},${y}`)) return false;
    if (isInsideAnyBuilding(x, y)) return false;
    return true;
  };
  const addOutdoorLandmark = (
    kind: MapPropKind,
    x: number,
    y: number,
    blocksMovement: boolean,
    label?: string,
  ): void => {
    if (!isOpenOutdoorTile(x, y)) return;
    addStreetProp(kind, x, y, 0, blocksMovement, label);
  };
  const carveScenicPond = (
    x0: number,
    y0: number,
    bridgeX: number,
    label: string,
  ): void => {
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        const px = x0 + dx;
        const py = y0 + dy;
        if (isOpenOutdoorTile(px, py) && !occupiedPropKeys.has(`${px},${py},0`)) {
          layer0[py][px] = "WATER";
        }
      }
    }
    for (let dy = 0; dy < 2; dy++) {
      const py = y0 + dy;
      if (bridgeX >= 0 && bridgeX < width && py >= 0 && py < height) {
        layer0[py][bridgeX] = "BRIDGE";
        protectedStreetKeys.add(`${bridgeX},${py},0`);
      }
    }
    addStreetProp("POND_BRIDGE", bridgeX, y0, 0, false, label);
  };

  // Scenic Outdoor Ponds (WATER 3x2 + POND_BRIDGE + STONE_LANTERN + WOODEN_GAZEBO) in S3 & S7
  carveScenicPond(35, 13, 36, "Temple Shrine Pond Bridge");
  addOutdoorLandmark("STONE_LANTERN", 34, 13, true, "Temple Stone Lantern");
  addOutdoorLandmark("STONE_LANTERN", 38, 14, true, "Temple Stone Lantern");
  addOutdoorLandmark("WOODEN_GAZEBO", 34, 25, false, "Temple Park Gazebo");

  carveScenicPond(66, 31, 67, "Maple Park Pond Bridge");
  addOutdoorLandmark("STONE_LANTERN", 65, 32, true, "Maple Park Stone Lantern");
  addOutdoorLandmark("STONE_LANTERN", 69, 32, true, "Maple Park Stone Lantern");
  addOutdoorLandmark("WOODEN_GAZEBO", 69, 30, false, "Residential Park Gazebo");

  // Outdoor Construction Zones on outer open edges of Downtown (S1), Industrial (S2) & Bohemian (S4)
  addOutdoorLandmark("MINI_CRANE", 72, 41, true, "Downtown Mini Crane");
  addOutdoorLandmark("CONSTRUCTION_SCAFFOLD", 71, 42, true, "Downtown Scaffold");
  addOutdoorLandmark("CONSTRUCTION_SCAFFOLD", 73, 42, true, "Downtown Scaffold");
  addOutdoorLandmark("CONSTRUCTION_BARRIER", 71, 43, true, "Construction Barrier");
  addOutdoorLandmark("CONSTRUCTION_BARRIER", 72, 43, true, "Construction Barrier");

  addOutdoorLandmark("MINI_CRANE", 108, 47, true, "Industrial Mini Crane");
  addOutdoorLandmark("CONSTRUCTION_SCAFFOLD", 107, 48, true, "Industrial Scaffold");
  addOutdoorLandmark("CONSTRUCTION_SCAFFOLD", 109, 48, true, "Industrial Scaffold");
  addOutdoorLandmark("CONSTRUCTION_BARRIER", 107, 49, true, "Industrial Barrier");
  addOutdoorLandmark("CONSTRUCTION_BARRIER", 108, 49, true, "Industrial Barrier");

  addOutdoorLandmark("MINI_CRANE", 88, 95, true, "Bohemian Mini Crane");
  addOutdoorLandmark("CONSTRUCTION_SCAFFOLD", 87, 95, true, "Bohemian Scaffold");
  addOutdoorLandmark("CONSTRUCTION_BARRIER", 87, 96, true, "Bohemian Barrier");
  addOutdoorLandmark("CONSTRUCTION_BARRIER", 89, 96, true, "Bohemian Barrier");

  // Street-Level Neon Signs & Night Market Plazas (z = 0) in S1, S5 & S4
  addOutdoorLandmark("NEON_ARCH_SIGN", 56, 49, false, "Downtown Neon Arch");
  addOutdoorLandmark("NEON_ARCH_SIGN", 60, 50, false, "Commercial Plaza Arch");
  addOutdoorLandmark("NEON_STREET_SIGN", 55, 53, false, "Diner Neon Sign");
  addOutdoorLandmark("NEON_STREET_SIGN", 60, 53, false, "Arcade Neon Sign");
  addOutdoorLandmark("OUTDOOR_CAFE_TABLE", 55, 49, false, "Café Patio Table");
  addOutdoorLandmark("OUTDOOR_CAFE_TABLE", 55, 50, false, "Café Patio Table");
  addOutdoorLandmark("STREET_STALL", 62, 61, false, "Downtown Night Stall");
  addOutdoorLandmark("STREET_STALL", 64, 61, false, "Downtown Night Stall");

  addOutdoorLandmark("NEON_ARCH_SIGN", 38, 82, false, "Mall Promenade Arch");
  addOutdoorLandmark("NEON_ARCH_SIGN", 42, 82, false, "Mall Plaza Arch");
  addOutdoorLandmark("NEON_STREET_SIGN", 37, 86, false, "Boutique Neon Sign");
  addOutdoorLandmark("NEON_STREET_SIGN", 43, 86, false, "Mall Neon Sign");
  addOutdoorLandmark("STREET_STALL", 36, 83, false, "Night Market Stall");
  addOutdoorLandmark("STREET_STALL", 44, 83, false, "Night Market Stall");
  addOutdoorLandmark("OUTDOOR_CAFE_TABLE", 35, 86, false, "Mall Terrace Table");
  addOutdoorLandmark("OUTDOOR_CAFE_TABLE", 45, 86, false, "Mall Terrace Table");

  addOutdoorLandmark("NEON_ARCH_SIGN", 73, 82, false, "Velvet Alley Neon Arch");
  addOutdoorLandmark("NEON_STREET_SIGN", 72, 83, false, "Informant Bar Neon Sign");
  addOutdoorLandmark("NEON_STREET_SIGN", 78, 86, false, "Jazz Club Neon Sign");
  addOutdoorLandmark("OUTDOOR_CAFE_TABLE", 71, 86, false, "Bistro Patio Table");
  addOutdoorLandmark("OUTDOOR_CAFE_TABLE", 73, 86, false, "Bistro Patio Table");
  addOutdoorLandmark("STREET_STALL", 76, 95, false, "Bohemian Night Stall");

  // Distinct Outdoor Ambiance per Remaining Sector
  // S3 (Park & Temple): Paper Lantern Posts & Stone Lanterns
  addOutdoorLandmark("PAPER_LANTERN_POST", 38, 19, false, "Temple Lantern Post");
  addOutdoorLandmark("PAPER_LANTERN_POST", 42, 19, false, "Temple Lantern Post");
  addOutdoorLandmark("PAPER_LANTERN_POST", 38, 25, false, "Park Lantern Post");
  addOutdoorLandmark("STONE_LANTERN", 42, 25, true, "Shrine Path Stone Lantern");

  // S6 (Church Hill): Warm Lanterns & Stone Lanterns
  addOutdoorLandmark("PAPER_LANTERN_POST", 19, 49, false, "Church Hill Lantern");
  addOutdoorLandmark("PAPER_LANTERN_POST", 26, 49, false, "Church Hill Lantern");
  addOutdoorLandmark("STONE_LANTERN", 19, 55, true, "Cemetery Stone Lantern");
  addOutdoorLandmark("STONE_LANTERN", 26, 55, true, "Hilltop Stone Lantern");

  // S8 (Harbor / Docks) & S2 (Industrial): Floodlight Towers & Cargo Containers
  addOutdoorLandmark("CARGO_CONTAINER", 46, 110, true, "Harbor Cargo Container");
  addOutdoorLandmark("CARGO_CONTAINER", 46, 112, true, "Harbor Cargo Container");
  addOutdoorLandmark("CARGO_CONTAINER", 70, 110, true, "Harbor Cargo Container");
  addOutdoorLandmark("CARGO_CONTAINER", 70, 112, true, "Harbor Cargo Container");
  addOutdoorLandmark("FLOODLIGHT_TOWER", 50, 121, true, "West Pier Floodlight");
  addOutdoorLandmark("FLOODLIGHT_TOWER", 67, 121, true, "East Pier Floodlight");

  addOutdoorLandmark("CARGO_CONTAINER", 103, 55, true, "Industrial Cargo Container");
  addOutdoorLandmark("CARGO_CONTAINER", 104, 57, true, "Industrial Cargo Container");
  addOutdoorLandmark("FLOODLIGHT_TOWER", 81, 40, true, "Foundry Yard Floodlight");
  addOutdoorLandmark("FLOODLIGHT_TOWER", 105, 58, true, "Industrial Yard Floodlight");

  // S9 (School District) & S7 (Residential): Bike Racks & Plaza Accents
  addOutdoorLandmark("BIKE_RACK", 25, 116, true, "High School Bike Rack");
  addOutdoorLandmark("BIKE_RACK", 25, 119, true, "Campus Bike Rack");
  addOutdoorLandmark("BIKE_RACK", 20, 108, true, "Cycle Shop Bike Rack");
  addOutdoorLandmark("PAPER_LANTERN_POST", 18, 115, false, "Campus Lantern Post");

  addOutdoorLandmark("BIKE_RACK", 72, 19, true, "Residential Bike Rack");
  addOutdoorLandmark("BIKE_RACK", 78, 19, true, "Inn Bike Rack");
  addOutdoorLandmark("PAPER_LANTERN_POST", 71, 29, false, "Maple Street Lantern");

  return {
    width,
    height,
    name: "Fuyuki City — 9 Hex Sectors (116×136)",
    layers: [layer0, layer1, layer2],
    undergroundLayer: layerUnderground,
    buildings,
    stairs,
    spawnPoint: { x: 58, y: 52, z: 0 },
    presetSeed: normalizedSeed,
    sectors,
    leylines,
    newspaperStands,
    props,
    transitStations,
    transitRoutes,
  };
}

export function getSectorAt(
  map: SectorMapData,
  x: number,
  y: number,
): SectorDefinition | undefined {
  if (!map.sectors) return undefined;
  let best: SectorDefinition | undefined;
  let bestDist = Infinity;
  for (const s of map.sectors) {
    if (s.hexCenter && s.hexRadius) {
      if (isInsidePointyHex(x, y, s.hexCenter.x, s.hexCenter.y, s.hexRadius)) {
        const d = Math.hypot(x - s.hexCenter.x, y - s.hexCenter.y);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
    } else if (
      x >= s.bounds.x &&
      x < s.bounds.x + s.bounds.width &&
      y >= s.bounds.y &&
      y < s.bounds.y + s.bounds.height
    ) {
      return s;
    }
  }
  return best;
}

export function getLeylineAt(
  map: SectorMapData,
  pos: GridCoord,
): LeylineDefinition | undefined {
  if (!map.leylines || pos.z !== 0) return undefined;
  return map.leylines.find((l) => {
    const dx = Math.abs(pos.x - l.center.x);
    const dy = Math.abs(pos.y - l.center.y);
    return Math.max(dx, dy) <= l.radius;
  });
}

export function getNearestWalkableTile(
  map: SectorMapData,
  pos: GridCoord,
  maxRadius = 10,
): GridCoord {
  if (isTileWalkable(map, pos.x, pos.y, pos.z)) return pos;
  for (let r = 1; r <= maxRadius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = pos.x + dx;
        const ny = pos.y + dy;
        if (isTileWalkable(map, nx, ny, pos.z)) {
          return { x: nx, y: ny, z: pos.z };
        }
      }
    }
  }
  return map.spawnPoint;
}

export function getTransitStationById(
  map: SectorMapData,
  stationId: string,
): TransitStationDefinition | undefined {
  return map.transitStations?.find((s) => s.id === stationId);
}

export function getNearbyTransitStation(
  map: SectorMapData,
  pos: GridCoord,
  radius?: number,
): TransitStationDefinition | undefined {
  if (!map.transitStations) return undefined;
  const maxDist = radius ?? (pos.z === -1 ? 2 : 1);
  return map.transitStations.find((s) => {
    if (s.pos.z !== pos.z) return false;
    return Math.max(Math.abs(s.pos.x - pos.x), Math.abs(s.pos.y - pos.y)) <= maxDist;
  });
}

export function getReachableTransitDestinations(
  map: SectorMapData,
  fromStation: TransitStationDefinition,
): TransitStationDefinition[] {
  return fromStation.connectedStationIds
    .map((id) => getTransitStationById(map, id))
    .filter((s): s is TransitStationDefinition => Boolean(s));
}

export function canUsePublicTransit(dayPhase: DayPhase): boolean {
  return dayPhase === "DAY";
}

export function getNearestTransitStation(
  map: SectorMapData,
  pos: GridCoord,
  mode?: TransitMode,
): TransitStationDefinition | undefined {
  const candidates = (map.transitStations ?? []).filter((s) => !mode || s.mode === mode);
  let best: TransitStationDefinition | undefined;
  let bestDist = Infinity;
  for (const st of candidates) {
    const d = Math.hypot(st.pos.x - pos.x, st.pos.y - pos.y);
    if (d < bestDist) {
      bestDist = d;
      best = st;
    }
  }
  return best;
}

/**
 * Returns true iff `sectorIdA` and `sectorIdB` are the same sector or share a hexagonal neighbor border.
 */
export function areSectorsSameOrAdjacent(
  map: SectorMapData,
  sectorIdA: number,
  sectorIdB: number,
): boolean {
  if (sectorIdA === sectorIdB) return true;
  if (!map.sectors) return false;
  const sA = map.sectors.find((s) => s.id === sectorIdA);
  const sB = map.sectors.find((s) => s.id === sectorIdB);
  if (!sA || !sB || !sA.hexCenter || !sB.hexCenter) return false;
  return Math.hypot(sA.hexCenter.x - sB.hexCenter.x, sA.hexCenter.y - sB.hexCenter.y) <= 42;
}

/**
 * Picks `playerCount` random outdoor Layer-0 spawn tiles, placing each player
 * in a mutually distinct sector/district whenever `map.sectors` is populated.
 */
export function pickDistinctSectorSpawns(
  map: SectorMapData,
  playerCount: number,
  rng: () => number = Math.random,
): GridCoord[] {
  if (playerCount <= 0) return [];

  const isInsideAnyBuilding = (x: number, y: number): boolean =>
    map.buildings.some(
      (b) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height,
    );

  const layer0 = getLayerGrid(map, 0);
  const usedKeys = new Set<string>();
  const spawns: GridCoord[] = [];
  const sectors = map.sectors ?? [];

  if (sectors.length > 0) {
    const shuffledSectors = [...sectors];
    for (let i = shuffledSectors.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffledSectors[i], shuffledSectors[j]] = [shuffledSectors[j], shuffledSectors[i]];
    }

    for (let i = 0; i < playerCount; i++) {
      const sector = shuffledSectors[i % shuffledSectors.length];
      const minX = Math.max(1, sector.bounds.x);
      const maxX = Math.min(map.width - 2, sector.bounds.x + sector.bounds.width - 1);
      const minY = Math.max(1, sector.bounds.y);
      const maxY = Math.min(map.height - 2, sector.bounds.y + sector.bounds.height - 1);

      const streetCandidates: GridCoord[] = [];
      const fallbackCandidates: GridCoord[] = [];

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const key = `${x},${y},0`;
          if (usedKeys.has(key)) continue;
          if (getSectorAt(map, x, y)?.id !== sector.id) continue;
          if (!isTileWalkable(map, x, y, 0)) continue;
          if (isInsideAnyBuilding(x, y)) continue;

          const tileKind = layer0?.[y]?.[x];
          const coord: GridCoord = { x, y, z: 0 };
          if (tileKind === "STREET" || tileKind === "SIDEWALK") {
            streetCandidates.push(coord);
          } else {
            fallbackCandidates.push(coord);
          }
        }
      }

      const pool = streetCandidates.length > 0 ? streetCandidates : fallbackCandidates;
      let chosen: GridCoord;
      if (pool.length > 0) {
        chosen = pool[Math.floor(rng() * pool.length)];
      } else {
        chosen = getNearestWalkableTile(map, sector.centerPoint, 15);
      }

      usedKeys.add(`${chosen.x},${chosen.y},0`);
      spawns.push(chosen);
    }
    return spawns;
  }

  // Fallback for small test maps without explicit sector definitions
  const outdoorTiles: GridCoord[] = [];
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (isTileWalkable(map, x, y, 0) && !isInsideAnyBuilding(x, y)) {
        outdoorTiles.push({ x, y, z: 0 });
      }
    }
  }
  for (let i = outdoorTiles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [outdoorTiles[i], outdoorTiles[j]] = [outdoorTiles[j], outdoorTiles[i]];
  }
  for (let i = 0; i < playerCount; i++) {
    spawns.push(outdoorTiles[i] ?? { ...map.spawnPoint });
  }
  return spawns;
}

export { getLayerGrid };
