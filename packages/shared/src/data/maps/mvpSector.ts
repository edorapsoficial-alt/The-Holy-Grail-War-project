import type {
  BuildingDefinition,
  GridCoord,
  HeightLayer,
  SectorMapData,
  StairLink,
  TileKind,
} from "../../types/map.js";

export const ALL_HEIGHT_LAYERS: readonly HeightLayer[] = [-1, 0, 1, 2];

const WALKABLE_TILES: ReadonlySet<TileKind> = new Set([
  "STREET",
  "SIDEWALK",
  "PARK",
  "BRIDGE",
  "FLOOR_INTERIOR",
  "BALCONY",
  "ROOF",
  "SUBWAY_PLATFORM",
  "STAIRS_UP",
  "STAIRS_DOWN",
  "DOOR",
]);

export function getLayerGrid(
  map: SectorMapData,
  z: HeightLayer,
): TileKind[][] | undefined {
  if (z === -1) return map.undergroundLayer;
  return map.layers[z];
}

export function getTileAt(
  map: SectorMapData,
  x: number,
  y: number,
  z: HeightLayer,
): TileKind {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return "EMPTY";
  const grid = getLayerGrid(map, z);
  return grid?.[y]?.[x] ?? "EMPTY";
}

const blockedPropCache = new WeakMap<SectorMapData, Set<string>>();

function getBlockedPropKeys(map: SectorMapData): Set<string> | null {
  if (!map.props || map.props.length === 0) return null;
  let cached = blockedPropCache.get(map);
  if (!cached) {
    cached = new Set<string>();
    for (const prop of map.props) {
      if (prop.blocksMovement) {
        cached.add(`${prop.x},${prop.y},${prop.z}`);
      }
    }
    blockedPropCache.set(map, cached);
  }
  return cached;
}

function createEmptyGrid(width: number, height: number, fill: TileKind = "EMPTY"): TileKind[][] {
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

/**
 * Generates the 32x32 Vertical Slice city sector with:
 * - Main avenues, sidewalks, a central park, and a south/east water canal
 * - 4 enterable buildings (at least 2 empty/eligible for Bounded Fields)
 * - Layer 1 interiors & a connecting Skywalk between B2 and B3
 * - Layer 2 walkable rooftops connected via bidirectional stair links
 */
export function createMvpSectorMap(): SectorMapData {
  const width = 32;
  const height = 32;

  const layer0 = createEmptyGrid(width, height, "SIDEWALK");
  const layer1 = createEmptyGrid(width, height, "EMPTY");
  const layer2 = createEmptyGrid(width, height, "EMPTY");

  // South & east canal water
  fillRect(layer0, 0, 28, 32, 4, "WATER");
  fillRect(layer0, 29, 0, 3, 32, "WATER");

  // Main avenues (crossroads)
  fillRect(layer0, 0, 14, 29, 4, "STREET");
  fillRect(layer0, 13, 0, 4, 28, "STREET");

  // Central green park plaza
  fillRect(layer0, 18, 19, 9, 7, "PARK");

  const buildings: BuildingDefinition[] = [
    {
      id: "b1_diner",
      name: "Diner / Café",
      x: 3,
      y: 3,
      width: 8,
      height: 8,
      hasSecondFloor: false,
      hasRooftop: true,
      isEmptyForBase: false,
      doors: [
        { x: 7, y: 10 },
        { x: 10, y: 7 },
      ],
      roofColor: 0x7c3e2c,
      wallColor: 0x4b3b36,
    },
    {
      id: "b2_warehouse",
      name: "Empty Warehouse (Base Eligible)",
      x: 19,
      y: 3,
      width: 8,
      height: 8,
      hasSecondFloor: true,
      hasRooftop: true,
      isEmptyForBase: true,
      doors: [
        { x: 22, y: 10 },
        { x: 19, y: 6 },
      ],
      roofColor: 0x3b495e,
      wallColor: 0x2e3746,
    },
    {
      id: "b3_apartment",
      name: "Empty Apartment (Base Eligible)",
      x: 3,
      y: 19,
      width: 8,
      height: 7,
      hasSecondFloor: true,
      hasRooftop: true,
      isEmptyForBase: true,
      doors: [
        { x: 7, y: 19 },
        { x: 10, y: 22 },
      ],
      roofColor: 0x4a5568,
      wallColor: 0x363d4a,
    },
    {
      id: "b4_bar",
      name: "Informant Bar",
      x: 19,
      y: 19,
      width: 8,
      height: 7,
      hasSecondFloor: true,
      hasRooftop: true,
      isEmptyForBase: false,
      doors: [
        { x: 22, y: 19 },
        { x: 19, y: 22 },
      ],
      roofColor: 0x5c3a69,
      wallColor: 0x3d2a45,
    },
  ];

  // Carve Layer 0 buildings, Layer 1 floors/balconies, and Layer 2 rooftops
  for (const b of buildings) {
    strokeBuildingWalls(layer0, b.x, b.y, b.width, b.height, "WALL", "FLOOR_INTERIOR");
    for (const door of b.doors) {
      layer0[door.y][door.x] = "DOOR";
    }

    if (b.hasSecondFloor) {
      strokeBuildingWalls(layer1, b.x, b.y, b.width, b.height, "WALL", "FLOOR_INTERIOR");
      // Front balcony strip overlooking the street
      fillRect(layer1, b.x + 1, b.y + b.height - 2, b.width - 2, 1, "BALCONY");
    }

    if (b.hasRooftop) {
      fillRect(layer2, b.x, b.y, b.width, b.height, "ROOF");
    }
  }

  // Layer 1 Skywalk connecting B2 (Warehouse, x=19..26, y=3..10) and B4 (Bar, x=19..26, y=19..25)
  // Spanning across the east avenue at x=21..22, y=11..18
  for (let row = 11; row <= 18; row++) {
    layer1[row][21] = "BALCONY";
    layer1[row][22] = "BALCONY";
  }
  // Open the Layer 1 connecting walls into the skywalk
  layer1[10][21] = "DOOR";
  layer1[10][22] = "DOOR";
  layer1[19][21] = "DOOR";
  layer1[19][22] = "DOOR";

  const stairs: StairLink[] = [];
  const addBidirectionalStair = (
    from: GridCoord,
    to: GridCoord,
    labelUp: string,
    labelDown: string,
  ) => {
    const layers = [layer0, layer1, layer2];
    layers[from.z][from.y][from.x] = "STAIRS_UP";
    layers[to.z][to.y][to.x] = "STAIRS_DOWN";
    stairs.push({ from, to, label: labelUp });
    stairs.push({ from: to, to: from, label: labelDown });
  };

  // B1 Diner: unobstructed east sidewalk fire escape directly from Layer 0 to Layer 2 Rooftop
  addBidirectionalStair(
    { x: 11, y: 5, z: 0 },
    { x: 10, y: 5, z: 2 },
    "Diner Fire Escape (Up to Rooftop)",
    "Diner Fire Escape (Down to Street)",
  );

  // B2 Warehouse: clear north-center interior L0 -> L1 stair, and L1 -> L2 roof hatch
  addBidirectionalStair(
    { x: 21, y: 5, z: 0 },
    { x: 21, y: 5, z: 1 },
    "Warehouse Stairs (Up to 2nd Floor)",
    "Warehouse Stairs (Down to Ground)",
  );
  addBidirectionalStair(
    { x: 23, y: 5, z: 1 },
    { x: 23, y: 5, z: 2 },
    "Warehouse Roof Access (Up to Rooftop)",
    "Warehouse Roof Access (Down to 2nd Floor)",
  );

  // B3 Apartment: clear north-center interior L0 -> L1 stair, and east sidewalk L0 -> L2 fire escape
  addBidirectionalStair(
    { x: 5, y: 21, z: 0 },
    { x: 5, y: 21, z: 1 },
    "Apartment Stairs (Up to 2nd Floor)",
    "Apartment Stairs (Down to Ground)",
  );
  addBidirectionalStair(
    { x: 11, y: 21, z: 0 },
    { x: 10, y: 21, z: 2 },
    "Apartment Fire Escape (Up to Rooftop)",
    "Apartment Fire Escape (Down to Street)",
  );

  // B4 Informant Bar: clear north-center interior L0 -> L1 stair, and L1 -> L2 roof access
  addBidirectionalStair(
    { x: 21, y: 21, z: 0 },
    { x: 21, y: 21, z: 1 },
    "Bar Stairs (Up to 2nd Floor)",
    "Bar Stairs (Down to Ground)",
  );
  addBidirectionalStair(
    { x: 23, y: 21, z: 1 },
    { x: 23, y: 21, z: 2 },
    "Bar Roof Hatch (Up to Rooftop)",
    "Bar Roof Hatch (Down to 2nd Floor)",
  );

  return {
    width,
    height,
    name: "Sector 01 — Vertical Slice District",
    layers: [layer0, layer1, layer2],
    buildings,
    stairs,
    spawnPoint: { x: 14, y: 15, z: 0 },
  };
}

export function isTileWalkable(
  map: SectorMapData,
  x: number,
  y: number,
  z: HeightLayer,
): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  const tile = getTileAt(map, x, y, z);
  if (!WALKABLE_TILES.has(tile)) return false;
  const blockedProps = getBlockedPropKeys(map);
  if (blockedProps && blockedProps.has(`${x},${y},${z}`)) return false;
  return true;
}

export function getBuildingAt(
  map: SectorMapData,
  x: number,
  y: number,
): BuildingDefinition | undefined {
  return map.buildings.find(
    (b) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height,
  );
}

export function getStairDestination(
  map: SectorMapData,
  x: number,
  y: number,
  z: HeightLayer,
): StairLink | undefined {
  return map.stairs.find((s) => s.from.x === x && s.from.y === y && s.from.z === z);
}

/**
 * Returns a stair link if the unit is standing directly on a staircase
 * OR orthogonally adjacent to one on the same height layer.
 */
export function getNearbyStairDestination(
  map: SectorMapData,
  x: number,
  y: number,
  z: HeightLayer,
): StairLink | undefined {
  const direct = getStairDestination(map, x, y, z);
  if (direct) return direct;

  const neighbors: Array<[number, number]> = [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ];
  for (const [nx, ny] of neighbors) {
    const adjacent = getStairDestination(map, nx, ny, z);
    if (adjacent) return adjacent;
  }
  return undefined;
}
