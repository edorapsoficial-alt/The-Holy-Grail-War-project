import { CIVILIAN_APPEARANCES, getCitizenNameByIndex } from "../data/civilians.js";
import {
  ALL_HANDCRAFTED_CITIZENS,
  getActiveRoutineSlot,
  getCitizenById,
} from "../data/npcs/index.js";
import type {
  CitizenRoutineSlot,
  CivilianProfile,
  DebugNpcRouteOverlay,
  HandcraftedCitizenProfile,
} from "../data/npcs/types.js";
import {
  areSectorsSameOrAdjacent,
  canUsePublicTransit,
  getNearestWalkableTile,
  getReachableTransitDestinations,
  getSectorAt,
} from "../data/maps/cityMap.js";
import { getTileAt, isTileWalkable } from "../data/maps/mvpSector.js";
import type { GridCoord, SectorMapData, TransitStationDefinition } from "../types/map.js";
import type { ShopType } from "./economyShops.js";
import { NPC_CIVILIAN_MAX_MOV, NPC_CIVILIAN_MIN_MOV, type DayPhase } from "./formulas.js";
import { findShortestPath } from "./turnResolver.js";
import { tileKey } from "./visibility.js";

export const NIGHT_NPCS_PER_DISTRICT = 4; // 3-5 per district per GDD/TDD

export interface AuthoritativeNpcState {
  npcId: string;
  publicEntityId: string;
  appearanceId: string;
  fullName: string;
  homeSectorId: number;
  nightShift: boolean;
  pos: GridCoord;
  routeIndex: number;
  waypointIndex: number;
  direction: 1 | -1;
  lastMoveDistance: number;
  alive: boolean;
  /** If set, this NPC was lured by Trail of Terror and holds stationary until `currentTurnNumber > luredHoldUntilTurn`. */
  luredHoldUntilTurn?: number;
  citizenId?: string;
  age?: number;
  birthplace?: string;
  job?: string;
  hobby?: string;
  bio?: string;
  shopkeeperOf?: ShopType;
  routine?: CitizenRoutineSlot[];
  currentActivity?: string;
  targetSectorId?: number;
}

export function isNpcActiveInPhase(
  npc: Pick<AuthoritativeNpcState, "alive" | "nightShift">,
  dayPhase: DayPhase = "DAY",
): boolean {
  if (!npc.alive) return false;
  return dayPhase === "DAY" || Boolean(npc.nightShift);
}

/**
 * 6 non-overlapping Layer 0 pedestrian routes spanning avenues, sidewalks, and the park plaza
 * in the 32x32 Vertical Slice sector.
 */
export const SECTOR_01_NPC_ROUTES: ReadonlyArray<ReadonlyArray<GridCoord>> = [
  // Route 0: Main East-West Avenue
  [
    { x: 2, y: 15, z: 0 },
    { x: 14, y: 15, z: 0 },
    { x: 27, y: 15, z: 0 },
    { x: 27, y: 16, z: 0 },
    { x: 14, y: 16, z: 0 },
    { x: 2, y: 16, z: 0 },
  ],
  // Route 1: Main North-South Avenue
  [
    { x: 14, y: 2, z: 0 },
    { x: 14, y: 14, z: 0 },
    { x: 14, y: 27, z: 0 },
    { x: 15, y: 27, z: 0 },
    { x: 15, y: 14, z: 0 },
    { x: 15, y: 2, z: 0 },
  ],
  // Route 2: Northwest Diner Perimeter
  [
    { x: 1, y: 1, z: 0 },
    { x: 12, y: 1, z: 0 },
    { x: 12, y: 12, z: 0 },
    { x: 1, y: 12, z: 0 },
  ],
  // Route 3: Northeast Warehouse Perimeter
  [
    { x: 17, y: 1, z: 0 },
    { x: 28, y: 1, z: 0 },
    { x: 28, y: 12, z: 0 },
    { x: 17, y: 12, z: 0 },
  ],
  // Route 4: Southeast Informant Bar & Park Perimeter
  [
    { x: 17, y: 18, z: 0 },
    { x: 28, y: 18, z: 0 },
    { x: 28, y: 27, z: 0 },
    { x: 17, y: 27, z: 0 },
  ],
  // Route 5: Southwest Apartment Perimeter
  [
    { x: 1, y: 18, z: 0 },
    { x: 12, y: 18, z: 0 },
    { x: 12, y: 27, z: 0 },
    { x: 1, y: 27, z: 0 },
  ],
];

const RESERVED_SPAWN_KEYS = new Set([
  "14,15,0",
  "15,15,0",
  "14,16,0",
  "15,16,0",
  "13,15,0",
  "16,15,0",
  "13,16,0",
  "12,21,0",
  "13,21,0",
  "11,21,0",
  "12,22,0",
]);

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function packCoordKey(x: number, y: number): number {
  return ((x & 0xffff) << 16) | (y & 0xffff);
}

function isOutdoorPedestrianTile(map: SectorMapData, x: number, y: number): boolean {
  if (!isTileWalkable(map, x, y, 0)) return false;
  const kind = getTileAt(map, x, y, 0);
  return kind === "SIDEWALK" || kind === "PARK" || kind === "STREET" || kind === "BRIDGE";
}

interface SectorTilePool {
  sidewalkTiles: GridCoord[];
  parkTiles: GridCoord[];
  outdoorTiles: GridCoord[];
}

const sectorTilePoolCache = new WeakMap<SectorMapData, Map<number, SectorTilePool>>();

function getSectorTilePools(map: SectorMapData): Map<number, SectorTilePool> {
  const existing = sectorTilePoolCache.get(map);
  if (existing) return existing;

  const pools = new Map<number, SectorTilePool>();
  if (!map.sectors) {
    sectorTilePoolCache.set(map, pools);
    return pools;
  }

  for (const s of map.sectors) {
    const sidewalkTiles: GridCoord[] = [];
    const parkTiles: GridCoord[] = [];
    const outdoorTiles: GridCoord[] = [];
    const minX = Math.max(0, s.bounds.x);
    const maxX = Math.min(map.width - 1, s.bounds.x + s.bounds.width - 1);
    const minY = Math.max(0, s.bounds.y);
    const maxY = Math.min(map.height - 1, s.bounds.y + s.bounds.height - 1);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (RESERVED_SPAWN_KEYS.has(tileKey(x, y, 0))) continue;
        if (!isTileWalkable(map, x, y, 0)) continue;
        if (getSectorAt(map, x, y)?.id !== s.id) continue;
        const kind = getTileAt(map, x, y, 0);
        if (kind === "SIDEWALK") {
          const coord = { x, y, z: 0 as const };
          sidewalkTiles.push(coord);
          outdoorTiles.push(coord);
        } else if (kind === "PARK") {
          const coord = { x, y, z: 0 as const };
          parkTiles.push(coord);
          outdoorTiles.push(coord);
        } else if (kind === "STREET" || kind === "BRIDGE") {
          outdoorTiles.push({ x, y, z: 0 as const });
        }
      }
    }

    pools.set(s.id, { sidewalkTiles, parkTiles, outdoorTiles });
  }

  sectorTilePoolCache.set(map, pools);
  return pools;
}

function pickSpreadOutdoorNear(
  map: SectorMapData,
  sectorId: number,
  center: GridCoord,
  seed: number,
  minRadius = 2,
  maxRadius = 6,
): GridCoord {
  const pool = getSectorTilePools(map).get(sectorId);
  const preferred: GridCoord[] = [];
  const fallback: GridCoord[] = [];

  for (let dy = -maxRadius; dy <= maxRadius; dy++) {
    for (let dx = -maxRadius; dx <= maxRadius; dx++) {
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist < minRadius || dist > maxRadius) continue;
      const x = center.x + dx;
      const y = center.y + dy;
      if (RESERVED_SPAWN_KEYS.has(tileKey(x, y, 0))) continue;
      if (!isOutdoorPedestrianTile(map, x, y)) continue;
      if (getSectorAt(map, x, y)?.id !== sectorId) continue;
      const kind = getTileAt(map, x, y, 0);
      if (kind === "SIDEWALK" || kind === "PARK") {
        preferred.push({ x, y, z: 0 });
      } else {
        fallback.push({ x, y, z: 0 });
      }
    }
  }

  if (preferred.length > 0) {
    return preferred[seed % preferred.length];
  }
  if (fallback.length > 0) {
    return fallback[seed % fallback.length];
  }
  if (pool && pool.sidewalkTiles.length > 0) {
    return pool.sidewalkTiles[seed % pool.sidewalkTiles.length];
  }
  if (pool && pool.outdoorTiles.length > 0) {
    return pool.outdoorTiles[seed % pool.outdoorTiles.length];
  }
  return getNearestWalkableTile(map, center, maxRadius);
}

function getNpcRoutesForMap(map: SectorMapData): ReadonlyArray<ReadonlyArray<GridCoord>> {
  if (!map.sectors || map.sectors.length === 0) {
    return SECTOR_01_NPC_ROUTES;
  }
  const routes: Array<Array<GridCoord>> = [];
  for (const s of map.sectors) {
    if (s.npcTraffic === "ZERO") continue;
    if (s.hexCenter) {
      const { x: cx, y: cy } = s.hexCenter;
      const shopDoor = map.buildings.find(
        (b) => b.sectorId === s.id && b.category === "SHOP" && !b.isLockedPreset && b.doors.length > 0,
      )?.doors[0];
      const hotelDoor = map.buildings.find(
        (b) => b.sectorId === s.id && b.category === "HOTEL" && !b.isLockedPreset && b.doors.length > 0,
      )?.doors[0];
      routes.push([
        getNearestWalkableTile(map, { x: cx - 10, y: cy, z: 0 }),
        getNearestWalkableTile(map, { x: cx, y: cy, z: 0 }),
        ...(shopDoor ? [{ x: shopDoor.x, y: shopDoor.y, z: 0 as const }] : []),
        getNearestWalkableTile(map, { x: cx + 10, y: cy, z: 0 }),
        getNearestWalkableTile(map, { x: cx, y: cy + 10, z: 0 }),
      ]);
      if (s.npcTraffic === "HIGH") {
        routes.push([
          getNearestWalkableTile(map, { x: cx, y: cy - 10, z: 0 }),
          ...(hotelDoor ? [{ x: hotelDoor.x, y: hotelDoor.y, z: 0 as const }] : []),
          getNearestWalkableTile(map, { x: cx + 8, y: cy - 1, z: 0 }),
          getNearestWalkableTile(map, { x: cx, y: cy + 8, z: 0 }),
          getNearestWalkableTile(map, { x: cx - 8, y: cy - 1, z: 0 }),
        ]);
      }
      continue;
    }
    const sx = s.bounds.x;
    const sy = s.bounds.y;
    routes.push([
      { x: sx + 1, y: sy + 21, z: 0 },
      { x: sx + 12, y: sy + 21, z: 0 },
      { x: sx + 22, y: sy + 21, z: 0 },
      { x: sx + 22, y: sy + 32, z: 0 },
      { x: sx + 12, y: sy + 32, z: 0 },
      { x: sx + 1, y: sy + 32, z: 0 },
    ]);
    if (s.npcTraffic === "HIGH") {
      routes.push([
        { x: sx + 1, y: sy + 10, z: 0 },
        { x: sx + 12, y: sy + 10, z: 0 },
        { x: sx + 22, y: sy + 10, z: 0 },
        { x: sx + 22, y: sy + 21, z: 0 },
        { x: sx + 12, y: sy + 21, z: 0 },
        { x: sx + 1, y: sy + 21, z: 0 },
      ]);
    }
  }
  return routes.length > 0 ? routes : SECTOR_01_NPC_ROUTES;
}

function collectRouteLoopTiles(
  map: SectorMapData,
  route: ReadonlyArray<GridCoord>,
): Array<{ coord: GridCoord; nextWaypointIndex: number }> {
  const result: Array<{ coord: GridCoord; nextWaypointIndex: number }> = [];
  for (let i = 0; i < route.length; i++) {
    const start = route[i];
    const nextIdx = (i + 1) % route.length;
    const end = route[nextIdx];
    const segment = findShortestPath(map, start, end, 64);
    if (!segment) continue;
    result.push({ coord: start, nextWaypointIndex: nextIdx });
    for (const step of segment) {
      if (step.x === end.x && step.y === end.y) continue;
      result.push({ coord: step, nextWaypointIndex: nextIdx });
    }
  }
  return result;
}

interface CachedRoutes {
  routes: ReadonlyArray<ReadonlyArray<GridCoord>>;
  routeSectorIds: ReadonlyArray<number>;
  loops: ReadonlyArray<Array<{ coord: GridCoord; nextWaypointIndex: number }>>;
}

const routeCache = new WeakMap<SectorMapData, CachedRoutes>();

function getOrBuildRoutesAndLoops(map: SectorMapData): CachedRoutes {
  const existing = routeCache.get(map);
  if (existing) return existing;

  const routes: Array<Array<GridCoord>> = [];
  const routeSectorIds: number[] = [];

  if (!map.sectors || map.sectors.length === 0) {
    for (const r of SECTOR_01_NPC_ROUTES) {
      routes.push([...r]);
      routeSectorIds.push(1);
    }
  } else {
    const pools = getSectorTilePools(map);
    const snapOutdoor = (sectorId: number, raw: GridCoord, seed: number): GridCoord => {
      if (isOutdoorPedestrianTile(map, raw.x, raw.y)) return raw;
      return pickSpreadOutdoorNear(map, sectorId, raw, seed, 0, 5);
    };

    for (const s of map.sectors) {
      if (s.npcTraffic === "ZERO") continue;
      if (s.hexCenter) {
        const { x: cx, y: cy } = s.hexCenter;
        // Route A: Central East-West sidewalk & plaza loop
        routes.push([
          snapOutdoor(s.id, { x: cx - 11, y: cy - 3, z: 0 }, 11),
          snapOutdoor(s.id, { x: cx + 11, y: cy - 3, z: 0 }, 12),
          snapOutdoor(s.id, { x: cx + 11, y: cy + 4, z: 0 }, 13),
          snapOutdoor(s.id, { x: cx - 11, y: cy + 4, z: 0 }, 14),
        ]);
        routeSectorIds.push(s.id);

        // Route B: North-South avenue & park loop
        routes.push([
          snapOutdoor(s.id, { x: cx - 4, y: cy - 11, z: 0 }, 21),
          snapOutdoor(s.id, { x: cx + 4, y: cy - 11, z: 0 }, 22),
          snapOutdoor(s.id, { x: cx + 4, y: cy + 11, z: 0 }, 23),
          snapOutdoor(s.id, { x: cx - 4, y: cy + 11, z: 0 }, 24),
        ]);
        routeSectorIds.push(s.id);

        // Route C: Outer district perimeter loop
        routes.push([
          snapOutdoor(s.id, { x: cx - 12, y: cy - 9, z: 0 }, 31),
          snapOutdoor(s.id, { x: cx + 12, y: cy - 9, z: 0 }, 32),
          snapOutdoor(s.id, { x: cx + 12, y: cy + 9, z: 0 }, 33),
          snapOutdoor(s.id, { x: cx - 12, y: cy + 9, z: 0 }, 34),
        ]);
        routeSectorIds.push(s.id);

        // Route D: Park / sidewalk stroll loop for busy districts
        const pool = pools.get(s.id);
        if (s.npcTraffic === "HIGH" && pool && pool.outdoorTiles.length >= 8) {
          const n = pool.outdoorTiles.length;
          routes.push([
            pool.outdoorTiles[Math.floor(n * 0.1)],
            pool.outdoorTiles[Math.floor(n * 0.35)],
            pool.outdoorTiles[Math.floor(n * 0.65)],
            pool.outdoorTiles[Math.floor(n * 0.9)],
          ]);
          routeSectorIds.push(s.id);
        }
        continue;
      }
      const sx = s.bounds.x;
      const sy = s.bounds.y;
      routes.push([
        { x: sx + 1, y: sy + 21, z: 0 },
        { x: sx + 12, y: sy + 21, z: 0 },
        { x: sx + 22, y: sy + 21, z: 0 },
        { x: sx + 22, y: sy + 32, z: 0 },
        { x: sx + 12, y: sy + 32, z: 0 },
        { x: sx + 1, y: sy + 32, z: 0 },
      ]);
      routeSectorIds.push(s.id);
      if (s.npcTraffic === "HIGH") {
        routes.push([
          { x: sx + 1, y: sy + 10, z: 0 },
          { x: sx + 12, y: sy + 10, z: 0 },
          { x: sx + 22, y: sy + 10, z: 0 },
          { x: sx + 22, y: sy + 21, z: 0 },
          { x: sx + 12, y: sy + 21, z: 0 },
          { x: sx + 1, y: sy + 21, z: 0 },
        ]);
        routeSectorIds.push(s.id);
      }
    }
  }

  const loops = routes.map((r) => collectRouteLoopTiles(map, r));
  const cached: CachedRoutes = { routes, routeSectorIds, loops };
  routeCache.set(map, cached);
  return cached;
}

function getStationLayer0Pos(
  map: SectorMapData,
  station: TransitStationDefinition,
): GridCoord {
  if (station.surfaceEntrancePos) {
    return getNearestWalkableTile(map, station.surfaceEntrancePos, 4);
  }
  if (station.pos.z === 0) {
    return getNearestWalkableTile(map, station.pos, 4);
  }
  return getNearestWalkableTile(map, { x: station.pos.x, y: station.pos.y, z: 0 }, 4);
}

function countNearbyNpcs(
  crowdCounts: ReadonlyMap<number, number>,
  x: number,
  y: number,
  selfX: number,
  selfY: number,
): number {
  let count = 0;
  for (let dy = -2; dy <= 2; dy++) {
    const maxDx = 2 - Math.abs(dy);
    for (let dx = -maxDx; dx <= maxDx; dx++) {
      const c = crowdCounts.get(packCoordKey(x + dx, y + dy));
      if (c) count += c;
    }
  }
  if (Math.abs(x - selfX) + Math.abs(y - selfY) <= 2) {
    count = Math.max(0, count - 1);
  }
  return count;
}

function findFreeWalkableNear(
  map: SectorMapData,
  target: GridCoord,
  usedKeys: ReadonlySet<string>,
  blockedDoorKeys?: ReadonlySet<string>,
  maxRadius = 6,
  crowdCounts?: ReadonlyMap<number, number>,
  preferOutdoor = false,
): GridCoord {
  const tryTile = (x: number, y: number): GridCoord | null => {
    const key = tileKey(x, y, 0);
    if (usedKeys.has(key) || blockedDoorKeys?.has(key)) return null;
    if (!isTileWalkable(map, x, y, 0)) return null;
    return { x, y, z: 0 };
  };

  if (!crowdCounts && !preferOutdoor) {
    const direct = tryTile(target.x, target.y);
    if (direct) return direct;

    for (let r = 1; r <= maxRadius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const candidate = tryTile(target.x + dx, target.y + dy);
          if (candidate) return candidate;
        }
      }
    }
    return getNearestWalkableTile(map, target, maxRadius);
  }

  let best: GridCoord | null = null;
  let bestScore = Infinity;

  for (let r = 0; r <= maxRadius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (r > 0 && Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const cand = tryTile(target.x + dx, target.y + dy);
        if (!cand) continue;
        const nearby = crowdCounts
          ? countNearbyNpcs(crowdCounts, cand.x, cand.y, -9999, -9999)
          : 0;
        const kind = getTileAt(map, cand.x, cand.y, 0);
        const outdoorPenalty =
          preferOutdoor &&
          kind !== "SIDEWALK" &&
          kind !== "PARK" &&
          kind !== "STREET" &&
          kind !== "BRIDGE"
            ? 20
            : 0;
        const score = nearby * 60 + outdoorPenalty + r * 2;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
          if (nearby === 0 && outdoorPenalty === 0 && r <= 1) {
            return cand;
          }
        }
      }
    }
  }

  return best ?? getNearestWalkableTile(map, target, maxRadius);
}

function resolveRoutineAnchor(
  map: SectorMapData,
  slot: CitizenRoutineSlot,
  seedKey?: string,
): GridCoord {
  const sector = map.sectors?.find((s) => s.id === slot.sectorId);
  if (!sector) {
    return getNearestWalkableTile(map, { x: 14, y: 15, z: 0 }, 8);
  }
  const seed = seedKey ? hashSeed(seedKey) : 0;

  if (slot.locationKind === "SHOP" && slot.shopType) {
    const shopBuilding =
      map.buildings.find(
        (b) =>
          b.sectorId === slot.sectorId &&
          b.category === "SHOP" &&
          b.shopType === slot.shopType &&
          !b.isLockedPreset,
      ) ??
      map.buildings.find((b) => b.shopType === slot.shopType && !b.isLockedPreset);

    if (shopBuilding) {
      const counter = map.props?.find(
        (p) => p.buildingId === shopBuilding.id && p.kind === "COUNTER" && p.z === 0,
      );
      if (counter) {
        const keeperLane: GridCoord = { x: counter.x, y: counter.y - 1, z: 0 };
        if (isTileWalkable(map, keeperLane.x, keeperLane.y, 0)) {
          return keeperLane;
        }
        return getNearestWalkableTile(map, { x: counter.x, y: counter.y, z: 0 }, 4);
      }

      const altar = map.props?.find(
        (p) => p.buildingId === shopBuilding.id && p.kind === "ALTAR" && p.z === 0,
      );
      if (altar) {
        return getNearestWalkableTile(map, { x: altar.x, y: altar.y + 1, z: 0 }, 4);
      }

      if (shopBuilding.doors.length > 0) {
        const d = shopBuilding.doors[0];
        return getNearestWalkableTile(map, { x: d.x, y: d.y, z: 0 }, 4);
      }
    }
  }

  const cx = sector.hexCenter?.x ?? sector.bounds.x + Math.floor(sector.bounds.width / 2);
  const cy = sector.hexCenter?.y ?? sector.bounds.y + Math.floor(sector.bounds.height / 2);

  // Respect ZERO npcTraffic restricted cores for non-shopkeeper slots
  if (sector.npcTraffic === "ZERO") {
    const station = map.transitStations?.find((s) => s.sectorId === slot.sectorId);
    if (station) {
      const basePos = getStationLayer0Pos(map, station);
      return seedKey
        ? pickSpreadOutdoorNear(map, slot.sectorId, basePos, seed, 1, 4)
        : basePos;
    }
    const rimCandidates: GridCoord[] = [
      { x: cx - 12, y: cy + 10, z: 0 },
      { x: cx + 12, y: cy - 10, z: 0 },
      { x: cx - 10, y: cy - 12, z: 0 },
      { x: cx + 10, y: cy + 12, z: 0 },
    ];
    const startIdx = seed % rimCandidates.length;
    for (let offset = 0; offset < rimCandidates.length; offset++) {
      const cand = rimCandidates[(startIdx + offset) % rimCandidates.length];
      const walkable = getNearestWalkableTile(map, cand, 6);
      if (getSectorAt(map, walkable.x, walkable.y)?.id === slot.sectorId) {
        return walkable;
      }
    }
  }

  if (slot.locationKind === "PARK") {
    const pool = getSectorTilePools(map).get(slot.sectorId);
    if (seedKey && pool && pool.parkTiles.length > 0) {
      return pool.parkTiles[seed % pool.parkTiles.length];
    }
    if (seedKey) {
      return pickSpreadOutdoorNear(map, slot.sectorId, { x: cx, y: cy, z: 0 }, seed, 2, 10);
    }
    return getNearestWalkableTile(map, { x: cx, y: cy, z: 0 }, 8);
  }

  if (slot.locationKind === "TRANSIT") {
    const station = map.transitStations?.find((s) => s.sectorId === slot.sectorId);
    if (station) {
      const basePos = getStationLayer0Pos(map, station);
      return seedKey
        ? pickSpreadOutdoorNear(map, slot.sectorId, basePos, seed, 1, 3)
        : basePos;
    }
  }

  if (slot.locationKind === "DOCKS") {
    const ferry = map.transitStations?.find(
      (s) => s.sectorId === slot.sectorId && s.mode === "FERRY",
    );
    if (ferry) {
      const basePos = getStationLayer0Pos(map, ferry);
      return seedKey
        ? pickSpreadOutdoorNear(map, slot.sectorId, basePos, seed, 1, 3)
        : basePos;
    }
  }

  if (slot.locationKind === "SCHOOL") {
    const school = map.buildings.find(
      (b) => b.sectorId === slot.sectorId && b.category === "SCHOOL" && !b.isLockedPreset,
    );
    if (school?.doors[0]) {
      const d = school.doors[seed % school.doors.length];
      return seedKey
        ? pickSpreadOutdoorNear(map, slot.sectorId, { x: d.x, y: d.y, z: 0 }, seed, 2, 5)
        : getNearestWalkableTile(map, { x: d.x, y: d.y, z: 0 }, 4);
    }
  }

  if (slot.locationKind === "CHURCH") {
    const church = map.buildings.find(
      (b) =>
        b.sectorId === slot.sectorId &&
        b.category === "SHOP" &&
        (b.shopType === "CHURCH" || b.shopType === "SHRINE") &&
        !b.isLockedPreset,
    );
    if (church?.doors[0]) {
      const d = church.doors[seed % church.doors.length];
      return seedKey
        ? pickSpreadOutdoorNear(map, slot.sectorId, { x: d.x, y: d.y, z: 0 }, seed, 2, 5)
        : getNearestWalkableTile(map, { x: d.x, y: d.y, z: 0 }, 4);
    }
  }

  if (slot.locationKind === "HOME") {
    const homes = map.buildings.filter(
      (b) =>
        b.sectorId === slot.sectorId &&
        (b.category === "RESIDENTIAL" || b.category === "HOTEL") &&
        !b.isLockedPreset &&
        b.doors.length > 0,
    );
    if (homes.length > 0) {
      const home = homes[seed % homes.length];
      const d = home.doors[(seed >>> 3) % home.doors.length];
      return seedKey
        ? pickSpreadOutdoorNear(map, slot.sectorId, { x: d.x, y: d.y, z: 0 }, seed, 2, 6)
        : getNearestWalkableTile(map, { x: d.x, y: d.y, z: 0 }, 4);
    }
  }

  if (slot.locationKind === "WORK") {
    const works = map.buildings.filter(
      (b) =>
        b.sectorId === slot.sectorId &&
        (b.category === "OFFICE" || b.category === "WAREHOUSE" || b.category === "SHOP") &&
        !b.isLockedPreset &&
        b.doors.length > 0,
    );
    if (works.length > 0) {
      const work = works[seed % works.length];
      const d = work.doors[(seed >>> 3) % work.doors.length];
      return seedKey
        ? pickSpreadOutdoorNear(map, slot.sectorId, { x: d.x, y: d.y, z: 0 }, seed, 2, 6)
        : getNearestWalkableTile(map, { x: d.x, y: d.y, z: 0 }, 4);
    }
  }

  const fallbacks = map.buildings.filter(
    (b) => b.sectorId === slot.sectorId && !b.isLockedPreset && b.doors.length > 0,
  );
  if (fallbacks.length > 0) {
    const fb = fallbacks[seed % fallbacks.length];
    const d = fb.doors[(seed >>> 3) % fb.doors.length];
    return seedKey
      ? pickSpreadOutdoorNear(map, slot.sectorId, { x: d.x, y: d.y, z: 0 }, seed, 2, 6)
      : getNearestWalkableTile(map, { x: d.x, y: d.y, z: 0 }, 4);
  }

  return seedKey
    ? pickSpreadOutdoorNear(map, slot.sectorId, { x: cx, y: cy, z: 0 }, seed, 2, 10)
    : getNearestWalkableTile(map, { x: cx, y: cy, z: 0 }, 8);
}

function findBestTransitBoarding(
  map: SectorMapData,
  pos: GridCoord,
  fromSectorId: number,
  targetSectorId: number,
  targetAnchor: GridCoord,
): { boardingPos: GridCoord; destPos: GridCoord } | null {
  const stations = map.transitStations;
  if (!stations || stations.length === 0) return null;

  const localStations = stations.filter((s) => s.sectorId === fromSectorId);
  const candidates = localStations.length > 0 ? localStations : stations;

  let bestBoarding: TransitStationDefinition | undefined;
  let bestDest: TransitStationDefinition | undefined;
  let bestScore = Infinity;

  for (const st of candidates) {
    const bPos = getStationLayer0Pos(map, st);
    const walkToBoard = Math.hypot(bPos.x - pos.x, bPos.y - pos.y);
    const reachable = getReachableTransitDestinations(map, st);
    for (const dest of reachable) {
      const dPos = getStationLayer0Pos(map, dest);
      const sectorBonus = dest.sectorId === targetSectorId ? 0 : 35;
      const distToGoal = Math.hypot(targetAnchor.x - dPos.x, targetAnchor.y - dPos.y);
      const score = walkToBoard * 0.6 + distToGoal + sectorBonus;
      if (score < bestScore) {
        bestScore = score;
        bestBoarding = st;
        bestDest = dest;
      }
    }
  }

  if (!bestBoarding || !bestDest) return null;
  return {
    boardingPos: getStationLayer0Pos(map, bestBoarding),
    destPos: getStationLayer0Pos(map, bestDest),
  };
}

function stepTowardTarget(
  map: SectorMapData,
  origin: GridCoord,
  target: GridCoord,
  budget: number,
  blockedDoorKeys?: ReadonlySet<string>,
): GridCoord[] {
  const blockedOpts = blockedDoorKeys ? { blockedTiles: blockedDoorKeys } : undefined;
  const dist = Math.abs(target.x - origin.x) + Math.abs(target.y - origin.y);
  if (dist === 0 || budget <= 0) return [];

  if (dist <= 150) {
    const direct = findShortestPath(map, origin, target, 160, blockedOpts);
    if (direct && direct.length > 0) {
      return direct.slice(0, budget);
    }
  }

  // Long-distance cross-sector fallback: aim for an intermediate walkable tile
  const ratio = Math.min(1, 40 / Math.max(1, dist));
  const midRaw: GridCoord = {
    x: Math.round(origin.x + (target.x - origin.x) * ratio),
    y: Math.round(origin.y + (target.y - origin.y) * ratio),
    z: origin.z,
  };
  const mid = getNearestWalkableTile(map, midRaw, 10);
  if (mid.x !== origin.x || mid.y !== origin.y) {
    const seg = findShortestPath(map, origin, mid, 70, blockedOpts);
    if (seg && seg.length > 0) {
      return seg.slice(0, budget);
    }
  }

  // Greedy local step fallback so blocked doors or water never freeze the NPC
  const steps: GridCoord[] = [];
  let cursor = origin;
  const visited = new Set<string>([tileKey(origin.x, origin.y, origin.z)]);
  for (let i = 0; i < budget; i++) {
    const neighbors: GridCoord[] = [
      { x: cursor.x + 1, y: cursor.y, z: cursor.z },
      { x: cursor.x - 1, y: cursor.y, z: cursor.z },
      { x: cursor.x, y: cursor.y + 1, z: cursor.z },
      { x: cursor.x, y: cursor.y - 1, z: cursor.z },
    ].filter((n) => {
      const k = tileKey(n.x, n.y, n.z);
      return (
        !visited.has(k) &&
        !blockedDoorKeys?.has(k) &&
        isTileWalkable(map, n.x, n.y, n.z)
      );
    });
    if (neighbors.length === 0) break;
    neighbors.sort(
      (a, b) =>
        Math.hypot(a.x - target.x, a.y - target.y) -
        Math.hypot(b.x - target.x, b.y - target.y),
    );
    cursor = neighbors[0];
    visited.add(tileKey(cursor.x, cursor.y, cursor.z));
    steps.push(cursor);
    if (cursor.x === target.x && cursor.y === target.y) break;
  }
  return steps;
}

/**
 * Computes a DevPanel-ready daily route overlay for any handcrafted citizen.
 */
export function computeNpcDailyRoutePoints(
  map: SectorMapData,
  citizen: HandcraftedCitizenProfile,
): DebugNpcRouteOverlay {
  const sectorsVisited: number[] = [];
  for (const slot of citizen.routine) {
    if (!sectorsVisited.includes(slot.sectorId)) {
      sectorsVisited.push(slot.sectorId);
    }
  }

  const homeSectorName =
    map.sectors?.find((s) => s.id === citizen.homeSectorId)?.name ??
    `Sector ${citizen.homeSectorId}`;

  const routineSummary = citizen.routine
    .map((s) => `T${s.startTurn}: ${s.activity} (S${s.sectorId})`)
    .join(" -> ");

  const profile: CivilianProfile = {
    fullName: citizen.name,
    age: citizen.age,
    birthplace: citizen.birthplace,
    job: citizen.job,
    hobby: citizen.hobby,
    homeSectorId: citizen.homeSectorId,
    homeSectorName,
    isShopkeeper: Boolean(citizen.shopkeeperOf),
    ...(citizen.shopkeeperOf ? { shopkeeperOf: citizen.shopkeeperOf } : {}),
    bio: citizen.bio,
    routineSummary,
  };

  const waypoints = citizen.routine.map((slot) => ({
    turn: slot.startTurn,
    sectorId: slot.sectorId,
    sectorName:
      map.sectors?.find((s) => s.id === slot.sectorId)?.name ??
      `Sector ${slot.sectorId}`,
    pos: resolveRoutineAnchor(map, slot, citizen.id),
    activity: slot.activity,
    ...(slot.usesTransit !== undefined ? { usesTransit: slot.usesTransit } : {}),
  }));

  return {
    npcId: `npc_${citizen.id}`,
    citizenId: citizen.id,
    fullName: citizen.name,
    homeSectorId: citizen.homeSectorId,
    sectorsVisited,
    ...(citizen.shopkeeperOf ? { shopkeeperOf: citizen.shopkeeperOf } : {}),
    profile,
    routine: [...citizen.routine],
    waypoints,
  };
}

/**
 * Spawns `count` civilian NPCs. On the full 9-sector City Map with `count >= 180`
 * (or `count === ALL_HANDCRAFTED_CITIZENS.length`), spawns all 180 handcrafted citizens
 * with permanent names/profiles and `rng`-varied `appearanceId`s.
 */
export function spawnInitialNpcs(
  map: SectorMapData,
  count = 20,
  idFactory?: () => string,
  rng: () => number = Math.random,
): AuthoritativeNpcState[] {
  const { routes, routeSectorIds, loops } = getOrBuildRoutesAndLoops(map);
  const usedKeys = new Set<string>(RESERVED_SPAWN_KEYS);
  const npcs: AuthoritativeNpcState[] = [];

  const isFullHandcraftedRoster =
    ((map.sectors && map.sectors.length >= 9 && count >= 180) ||
      count === ALL_HANDCRAFTED_CITIZENS.length) &&
    ALL_HANDCRAFTED_CITIZENS.length > 0;

  if (isFullHandcraftedRoster) {
    const spawnCrowdCounts = new Map<number, number>();
    for (let i = 0; i < ALL_HANDCRAFTED_CITIZENS.length; i++) {
      const citizen = ALL_HANDCRAFTED_CITIZENS[i];
      const initialSlot =
        getActiveRoutineSlot(citizen.routine, 1) ?? citizen.routine[0];
      const anchor = initialSlot
        ? resolveRoutineAnchor(map, initialSlot, citizen.id)
        : getNearestWalkableTile(map, map.spawnPoint, 10);
      const isShopkeeperSlot =
        Boolean(citizen.shopkeeperOf) &&
        initialSlot?.locationKind === "SHOP" &&
        initialSlot?.shopType === citizen.shopkeeperOf;
      const pos = findFreeWalkableNear(
        map,
        anchor,
        usedKeys,
        undefined,
        6,
        spawnCrowdCounts,
        !isShopkeeperSlot,
      );
      usedKeys.add(tileKey(pos.x, pos.y, pos.z));
      const packed = packCoordKey(pos.x, pos.y);
      spawnCrowdCounts.set(packed, (spawnCrowdCounts.get(packed) ?? 0) + 1);

      const appearanceIdx = Math.min(
        CIVILIAN_APPEARANCES.length - 1,
        Math.max(0, Math.floor(rng() * CIVILIAN_APPEARANCES.length)),
      );
      const appearanceId = CIVILIAN_APPEARANCES[appearanceIdx].id;
      const routeIndex = i % routes.length;
      const publicEntityId = idFactory ? idFactory() : `civ_${citizen.id}`;

      npcs.push({
        npcId: `npc_${citizen.id}`,
        publicEntityId,
        appearanceId,
        fullName: citizen.name,
        homeSectorId: citizen.homeSectorId,
        nightShift: citizen.nightShift,
        pos,
        routeIndex,
        waypointIndex: 0,
        direction: i % 2 === 0 ? 1 : -1,
        lastMoveDistance: 0,
        alive: true,
        citizenId: citizen.id,
        age: citizen.age,
        birthplace: citizen.birthplace,
        job: citizen.job,
        hobby: citizen.hobby,
        bio: citizen.bio,
        ...(citizen.shopkeeperOf ? { shopkeeperOf: citizen.shopkeeperOf } : {}),
        routine: [...citizen.routine],
        currentActivity: initialSlot?.activity,
        targetSectorId: initialSlot?.sectorId ?? citizen.homeSectorId,
      });
    }
    return npcs;
  }

  const nightCountBySector = new Map<number, number>();

  for (let i = 0; i < count; i++) {
    const routeIndex = i % routes.length;
    const loop = loops[routeIndex];
    const slotWithinRoute = Math.floor(i / routes.length);
    const totalPerRoute = Math.max(1, Math.ceil(count / routes.length));
    const preferredIdx =
      loop.length > 0
        ? Math.floor((slotWithinRoute / totalPerRoute) * loop.length) % loop.length
        : 0;

    let chosen = loop[preferredIdx];
    if (loop.length > 0) {
      for (let offset = 0; offset < loop.length; offset++) {
        const candidate = loop[(preferredIdx + offset) % loop.length];
        const key = tileKey(candidate.coord.x, candidate.coord.y, candidate.coord.z);
        if (!usedKeys.has(key) && isTileWalkable(map, candidate.coord.x, candidate.coord.y, 0)) {
          chosen = candidate;
          break;
        }
      }
    }

    const pos = chosen?.coord ?? { x: 1, y: 1, z: 0 };
    usedKeys.add(tileKey(pos.x, pos.y, pos.z));

    const sectorId =
      getSectorAt(map, pos.x, pos.y)?.id ?? routeSectorIds[routeIndex] ?? 1;
    const curNight = nightCountBySector.get(sectorId) ?? 0;
    const nightShift = curNight < NIGHT_NPCS_PER_DISTRICT;
    if (nightShift) {
      nightCountBySector.set(sectorId, curNight + 1);
    }

    const suffix = String(i + 1).padStart(3, "0");
    const publicEntityId = idFactory
      ? idFactory()
      : `civ_npc_${suffix}_${routeIndex}`;
    const appearanceId = CIVILIAN_APPEARANCES[i % CIVILIAN_APPEARANCES.length].id;

    npcs.push({
      npcId: `npc_${suffix}`,
      publicEntityId,
      appearanceId,
      fullName: getCitizenNameByIndex(i),
      homeSectorId: sectorId,
      nightShift,
      pos,
      routeIndex,
      waypointIndex: chosen?.nextWaypointIndex ?? 0,
      direction: i % 2 === 0 ? 1 : -1,
      lastMoveDistance: 0,
      alive: true,
    });
  }

  return npcs;
}

function pickCrowdAwareDestination(
  map: SectorMapData,
  origin: GridCoord,
  steps: ReadonlyArray<GridCoord>,
  goal: GridCoord,
  occupiedKeys: ReadonlySet<string>,
  liveNpcKeys: ReadonlySet<string>,
  crowdCounts: ReadonlyMap<number, number>,
  blockedDoorKeys: ReadonlySet<string> | undefined,
  npcSeed: number,
  preferOutdoor: boolean,
): { finalPos: GridCoord; movedDist: number } {
  const originKey = tileKey(origin.x, origin.y, origin.z);
  const currentNearby = countNearbyNpcs(
    crowdCounts,
    origin.x,
    origin.y,
    origin.x,
    origin.y,
  );

  const candidates = new Map<string, { coord: GridCoord; movedDist: number }>();
  const addCandidate = (coord: GridCoord, movedDist: number) => {
    const key = tileKey(coord.x, coord.y, 0);
    if (key === originKey) return;
    if (occupiedKeys.has(key) || liveNpcKeys.has(key) || blockedDoorKeys?.has(key)) {
      return;
    }
    if (!isTileWalkable(map, coord.x, coord.y, 0)) return;
    if (!candidates.has(key)) {
      candidates.set(key, { coord, movedDist });
    }
  };

  for (let i = steps.length - 1; i >= 0; i--) {
    addCandidate(steps[i], i + 1);
  }

  // Lateral sidewalk lane shifting around the end of the stride
  const anchorIndices = new Set<number>();
  if (steps.length > 0) {
    anchorIndices.add(steps.length - 1);
    if (steps.length >= 2) anchorIndices.add(steps.length - 2);
  }
  for (const idx of anchorIndices) {
    const base = steps[idx];
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const manh = Math.abs(dx) + Math.abs(dy);
        if (manh === 0 || manh > 2) continue;
        addCandidate({ x: base.x + dx, y: base.y + dy, z: 0 }, idx + 1);
      }
    }
  }

  // Disperse from crowded spots or when already near destination
  if (steps.length === 0 || currentNearby >= 2) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const manh = Math.abs(dx) + Math.abs(dy);
        if (manh === 0 || manh > 3) continue;
        addCandidate({ x: origin.x + dx, y: origin.y + dy, z: 0 }, manh);
      }
    }
  }

  const scoreTile = (coord: GridCoord, movedDist: number): number => {
    const nearby = countNearbyNpcs(
      crowdCounts,
      coord.x,
      coord.y,
      origin.x,
      origin.y,
    );
    const crowdPenalty =
      nearby === 0 ? 0 : nearby === 1 ? 14 : 120 * nearby;
    let kindPenalty = 0;
    if (preferOutdoor) {
      const kind = getTileAt(map, coord.x, coord.y, 0);
      if (kind === "SIDEWALK" || kind === "PARK") kindPenalty = 0;
      else if (kind === "STREET" || kind === "BRIDGE") kindPenalty = 3;
      else if (kind === "FLOOR_INTERIOR") kindPenalty = 10;
      else if (kind === "DOOR") kindPenalty = 22;
      else kindPenalty = 15;
    }
    const distToGoal = Math.hypot(coord.x - goal.x, coord.y - goal.y);
    const strideBonus = movedDist * 1.5;
    const laneBias = ((npcSeed + coord.x * 3 + coord.y * 7) % 5) * 0.35;
    return crowdPenalty + kindPenalty + distToGoal * 0.75 + laneBias - strideBonus;
  };

  let bestPos = origin;
  let bestDist = 0;
  // Slightly bias staying put if origin is already open and we had no path steps
  let bestScore = scoreTile(origin, 0) + (steps.length > 0 ? 6 : 0);

  for (const { coord, movedDist } of candidates.values()) {
    const s = scoreTile(coord, movedDist);
    if (s < bestScore) {
      bestScore = s;
      bestPos = coord;
      bestDist = movedDist;
    }
  }

  return { finalPos: bestPos, movedDist: bestDist };
}

/**
 * Advances active civilian NPCs by 9-11 tiles/turn along their routine schedules or waypoint loops.
 * During Night, only Night-shift NPCs (3-5/district) patrol the streets.
 */
export function advanceNpcsOneTurn(
  map: SectorMapData,
  npcs: AuthoritativeNpcState[],
  occupiedKeys: Set<string>,
  rng: () => number = Math.random,
  blockedDoorKeys?: ReadonlySet<string>,
  dayPhase: DayPhase = "DAY",
  currentTurnNumber?: number,
  turnInDay?: number,
): {
  npcs: AuthoritativeNpcState[];
  movedCount: number;
  visitedDoorCoords: GridCoord[];
  npcPathsByEntityId: Record<string, GridCoord[]>;
} {
  const speedSpan = NPC_CIVILIAN_MAX_MOV - NPC_CIVILIAN_MIN_MOV + 1;
  let movedCount = 0;
  const visitedDoorCoords: GridCoord[] = [];
  const npcPathsByEntityId: Record<string, GridCoord[]> = {};

  const recordNpcWalkPath = (
    publicEntityId: string,
    origin: GridCoord,
    steps: readonly GridCoord[],
    finalPos: GridCoord,
    movedDist: number,
  ): void => {
    if (
      movedDist <= 0 ||
      finalPos.z !== origin.z ||
      (finalPos.x === origin.x && finalPos.y === origin.y)
    ) {
      return;
    }
    const raw: GridCoord[] = [{ x: origin.x, y: origin.y, z: origin.z }];
    const exactIdx = steps.findIndex(
      (s) => s.x === finalPos.x && s.y === finalPos.y && s.z === finalPos.z,
    );
    if (exactIdx >= 0) {
      for (let i = 0; i <= exactIdx; i++) {
        const s = steps[i]!;
        raw.push({ x: s.x, y: s.y, z: s.z });
      }
    } else {
      const take = Math.max(0, Math.min(movedDist - 1, steps.length));
      for (let i = 0; i < take; i++) {
        const s = steps[i]!;
        raw.push({ x: s.x, y: s.y, z: s.z });
      }
      raw.push({ x: finalPos.x, y: finalPos.y, z: finalPos.z });
    }
    const deduped: GridCoord[] = [];
    for (const pt of raw) {
      const prev = deduped[deduped.length - 1];
      if (!prev || prev.x !== pt.x || prev.y !== pt.y || prev.z !== pt.z) {
        deduped.push(pt);
      }
    }
    if (deduped.length >= 2) {
      npcPathsByEntityId[publicEntityId] = deduped;
    }
  };

  const { routes, routeSectorIds } = getOrBuildRoutesAndLoops(map);

  const crowdCounts = new Map<number, number>();
  const liveNpcKeys = new Set<string>();
  for (const npc of npcs) {
    if (!isNpcActiveInPhase(npc, dayPhase)) continue;
    liveNpcKeys.add(tileKey(npc.pos.x, npc.pos.y, npc.pos.z));
    const packed = packCoordKey(npc.pos.x, npc.pos.y);
    crowdCounts.set(packed, (crowdCounts.get(packed) ?? 0) + 1);
  }

  const commitPosition = (oldPos: GridCoord, newPos: GridCoord) => {
    if (oldPos.x !== newPos.x || oldPos.y !== newPos.y || oldPos.z !== newPos.z) {
      liveNpcKeys.delete(tileKey(oldPos.x, oldPos.y, oldPos.z));
      const oldPacked = packCoordKey(oldPos.x, oldPos.y);
      const prevCount = crowdCounts.get(oldPacked) ?? 0;
      if (prevCount <= 1) crowdCounts.delete(oldPacked);
      else crowdCounts.set(oldPacked, prevCount - 1);

      liveNpcKeys.add(tileKey(newPos.x, newPos.y, newPos.z));
      const newPacked = packCoordKey(newPos.x, newPos.y);
      crowdCounts.set(newPacked, (crowdCounts.get(newPacked) ?? 0) + 1);
    }
    occupiedKeys.add(tileKey(newPos.x, newPos.y, newPos.z));
  };

  const updated = npcs.map((npc) => {
    if (!isNpcActiveInPhase(npc, dayPhase)) {
      return npc.lastMoveDistance === 0 ? npc : { ...npc, lastMoveDistance: 0 };
    }

    if (
      npc.luredHoldUntilTurn &&
      currentTurnNumber !== undefined &&
      currentTurnNumber <= npc.luredHoldUntilTurn
    ) {
      occupiedKeys.add(tileKey(npc.pos.x, npc.pos.y, npc.pos.z));
      return {
        ...npc,
        lastMoveDistance: 0,
      };
    }

    const baseNpc =
      npc.luredHoldUntilTurn &&
      currentTurnNumber !== undefined &&
      currentTurnNumber > npc.luredHoldUntilTurn
        ? { ...npc, luredHoldUntilTurn: undefined }
        : npc;

    const npcSeedKey = baseNpc.citizenId ?? baseNpc.npcId;
    const npcSeed = hashSeed(npcSeedKey);
    const budget = NPC_CIVILIAN_MIN_MOV + Math.floor(rng() * speedSpan);
    const activeSlot =
      turnInDay !== undefined && baseNpc.routine && baseNpc.routine.length > 0
        ? getActiveRoutineSlot(baseNpc.routine, turnInDay)
        : undefined;

    if (activeSlot) {
      const anchor = resolveRoutineAnchor(map, activeSlot, npcSeedKey);
      const currentSectorId =
        getSectorAt(map, baseNpc.pos.x, baseNpc.pos.y)?.id ?? baseNpc.homeSectorId;
      const isShopkeeperShift =
        Boolean(baseNpc.shopkeeperOf) &&
        activeSlot.locationKind === "SHOP" &&
        activeSlot.shopType === baseNpc.shopkeeperOf;

      // Living shopkeeper shift: route/hold near shop counter/door
      if (isShopkeeperShift) {
        const distToShop =
          Math.abs(baseNpc.pos.x - anchor.x) + Math.abs(baseNpc.pos.y - anchor.y);
        if (distToShop <= 1) {
          occupiedKeys.add(tileKey(baseNpc.pos.x, baseNpc.pos.y, baseNpc.pos.z));
          return {
            ...baseNpc,
            currentActivity: activeSlot.activity,
            targetSectorId: activeSlot.sectorId,
            lastMoveDistance: 0,
          };
        }
      }

      // Daytime Public Transit for cross-sector or transit-marked routine slots
      if (
        currentSectorId !== activeSlot.sectorId &&
        canUsePublicTransit(dayPhase) &&
        (activeSlot.usesTransit ||
          !areSectorsSameOrAdjacent(map, currentSectorId, activeSlot.sectorId))
      ) {
        const boarding = findBestTransitBoarding(
          map,
          baseNpc.pos,
          currentSectorId,
          activeSlot.sectorId,
          anchor,
        );
        if (boarding) {
          const chebToBoard = Math.max(
            Math.abs(baseNpc.pos.x - boarding.boardingPos.x),
            Math.abs(baseNpc.pos.y - boarding.boardingPos.y),
          );
          if (chebToBoard <= 3) {
            const destPos = findFreeWalkableNear(
              map,
              boarding.destPos,
              occupiedKeys,
              blockedDoorKeys,
              6,
              crowdCounts,
              true,
            );
            commitPosition(baseNpc.pos, destPos);
            movedCount += 1;
            return {
              ...baseNpc,
              pos: destPos,
              currentActivity: activeSlot.activity,
              targetSectorId: activeSlot.sectorId,
              lastMoveDistance: 1,
            };
          }

          const toStationSteps = stepTowardTarget(
            map,
            baseNpc.pos,
            boarding.boardingPos,
            budget,
            blockedDoorKeys,
          );
          const { finalPos, movedDist } = pickCrowdAwareDestination(
            map,
            baseNpc.pos,
            toStationSteps,
            boarding.boardingPos,
            occupiedKeys,
            liveNpcKeys,
            crowdCounts,
            blockedDoorKeys,
            npcSeed,
            true,
          );
          commitPosition(baseNpc.pos, finalPos);
          recordNpcWalkPath(baseNpc.publicEntityId, baseNpc.pos, toStationSteps, finalPos, movedDist);
          if (movedDist > 0) movedCount += 1;
          return {
            ...baseNpc,
            pos: finalPos,
            currentActivity: activeSlot.activity,
            targetSectorId: activeSlot.sectorId,
            lastMoveDistance: movedDist,
          };
        }
      }

      const distToAnchor =
        Math.abs(baseNpc.pos.x - anchor.x) + Math.abs(baseNpc.pos.y - anchor.y);

      let steps: GridCoord[] = [];
      let steeringGoal = anchor;
      let nextWaypointIdx = baseNpc.waypointIndex;

      if (currentSectorId !== activeSlot.sectorId || distToAnchor > 5) {
        steps = stepTowardTarget(
          map,
          baseNpc.pos,
          anchor,
          budget,
          blockedDoorKeys,
        );
      } else {
        // Local patrol within the target sector across all sector routes
        const sectorRouteIndices: number[] = [];
        for (let rIdx = 0; rIdx < routeSectorIds.length; rIdx++) {
          if (routeSectorIds[rIdx] === activeSlot.sectorId) {
            sectorRouteIndices.push(rIdx);
          }
        }
        if (sectorRouteIndices.length > 0) {
          const chosenRouteIdx =
            sectorRouteIndices[npcSeed % sectorRouteIndices.length];
          const localRoute = routes[chosenRouteIdx];
          const wp = localRoute[baseNpc.waypointIndex % localRoute.length];
          steeringGoal = wp;
          const currentNearby = countNearbyNpcs(
            crowdCounts,
            baseNpc.pos.x,
            baseNpc.pos.y,
            baseNpc.pos.x,
            baseNpc.pos.y,
          );
          // Varied relaxed stroll stride; linger occasionally if already in an open spot
          const shouldLinger = currentNearby <= 1 && rng() < 0.2;
          if (!shouldLinger) {
            const localStride = Math.max(2, Math.min(5, Math.floor(budget * 0.5)));
            steps = stepTowardTarget(
              map,
              baseNpc.pos,
              wp,
              localStride,
              blockedDoorKeys,
            );
          }
          const distToWp =
            Math.abs(baseNpc.pos.x - wp.x) + Math.abs(baseNpc.pos.y - wp.y);
          if (distToWp <= 3 || rng() < 0.25) {
            nextWaypointIdx = (baseNpc.waypointIndex + 1) % localRoute.length;
          }
        }
      }

      const { finalPos, movedDist } = pickCrowdAwareDestination(
        map,
        baseNpc.pos,
        steps,
        steeringGoal,
        occupiedKeys,
        liveNpcKeys,
        crowdCounts,
        blockedDoorKeys,
        npcSeed,
        !isShopkeeperShift,
      );

      for (let i = 0; i < Math.min(movedDist, steps.length); i++) {
        const st = steps[i];
        if (getTileAt(map, st.x, st.y, st.z) === "DOOR") {
          visitedDoorCoords.push(st);
        }
      }
      if (getTileAt(map, finalPos.x, finalPos.y, finalPos.z) === "DOOR") {
        visitedDoorCoords.push(finalPos);
      }

      commitPosition(baseNpc.pos, finalPos);
      recordNpcWalkPath(baseNpc.publicEntityId, baseNpc.pos, steps, finalPos, movedDist);
      if (movedDist > 0) movedCount += 1;

      return {
        ...baseNpc,
        pos: finalPos,
        waypointIndex: nextWaypointIdx,
        currentActivity: activeSlot.activity,
        targetSectorId: activeSlot.sectorId,
        lastMoveDistance: movedDist,
      };
    }

    const route = routes[baseNpc.routeIndex % routes.length];
    if (!route || route.length === 0) return { ...baseNpc, lastMoveDistance: 0 };

    let cursor = baseNpc.pos;
    let wpIdx = baseNpc.waypointIndex % route.length;
    const steps: GridCoord[] = [];
    let guard = 0;

    while (steps.length < budget && guard < route.length + 2) {
      guard += 1;
      const target = route[wpIdx];
      if (cursor.x === target.x && cursor.y === target.y && cursor.z === target.z) {
        wpIdx = (wpIdx + baseNpc.direction + route.length) % route.length;
        continue;
      }

      const segment = findShortestPath(
        map,
        cursor,
        target,
        64,
        blockedDoorKeys ? { blockedTiles: blockedDoorKeys } : undefined,
      );
      if (!segment || segment.length === 0) {
        wpIdx = (wpIdx + baseNpc.direction + route.length) % route.length;
        continue;
      }

      const remaining = budget - steps.length;
      const slice = segment.slice(0, remaining);
      for (const s of slice) {
        steps.push(s);
      }
      cursor = slice[slice.length - 1];
      if (slice.length === segment.length) {
        wpIdx = (wpIdx + baseNpc.direction + route.length) % route.length;
      }
    }

    const steeringGoal = route[wpIdx] ?? baseNpc.pos;
    const { finalPos, movedDist } = pickCrowdAwareDestination(
      map,
      baseNpc.pos,
      steps,
      steeringGoal,
      occupiedKeys,
      liveNpcKeys,
      crowdCounts,
      blockedDoorKeys,
      npcSeed,
      true,
    );

    for (let i = 0; i < Math.min(movedDist, steps.length); i++) {
      const st = steps[i];
      if (getTileAt(map, st.x, st.y, st.z) === "DOOR") {
        visitedDoorCoords.push(st);
      }
    }
    if (getTileAt(map, finalPos.x, finalPos.y, finalPos.z) === "DOOR") {
      visitedDoorCoords.push(finalPos);
    }

    commitPosition(baseNpc.pos, finalPos);
    recordNpcWalkPath(baseNpc.publicEntityId, baseNpc.pos, steps, finalPos, movedDist);
    if (movedDist > 0) movedCount += 1;

    return {
      ...baseNpc,
      pos: finalPos,
      waypointIndex: wpIdx,
      lastMoveDistance: movedDist,
    };
  });

  return { npcs: updated, movedCount, visitedDoorCoords, npcPathsByEntityId };
}

export interface CompactHandcraftedNpcEntry {
  id: string;
  pe: string;
  cid: string;
  ap: string;
  x: number;
  y: number;
  z: GridCoord["z"];
  ri: number;
  wi: number;
  d: 1 | -1;
  lm: number;
  a: 0 | 1;
  lh?: number;
  ca?: string;
  ts?: number;
}

export type CompactNpcEntry = CompactHandcraftedNpcEntry | { full: AuthoritativeNpcState };

/**
 * Serializes NPCs into a compact single-row JSON payload by stripping static
 * handcrafted citizen profile data that can be re-hydrated from `getCitizenById`.
 */
export function serializeCompactNpcs(npcs: readonly AuthoritativeNpcState[]): CompactNpcEntry[] {
  return npcs.map((npc) => {
    const citizen = npc.citizenId ? getCitizenById(npc.citizenId) : undefined;
    const matchesStatic =
      citizen !== undefined &&
      npc.fullName === citizen.name &&
      npc.homeSectorId === citizen.homeSectorId &&
      Boolean(npc.nightShift) === Boolean(citizen.nightShift) &&
      npc.age === citizen.age &&
      npc.birthplace === citizen.birthplace &&
      npc.job === citizen.job &&
      npc.hobby === citizen.hobby &&
      npc.bio === citizen.bio &&
      npc.shopkeeperOf === citizen.shopkeeperOf;

    if (!matchesStatic || !citizen) {
      return { full: npc };
    }

    const entry: CompactHandcraftedNpcEntry = {
      id: npc.npcId,
      pe: npc.publicEntityId,
      cid: citizen.id,
      ap: npc.appearanceId,
      x: npc.pos.x,
      y: npc.pos.y,
      z: npc.pos.z,
      ri: npc.routeIndex,
      wi: npc.waypointIndex,
      d: npc.direction,
      lm: npc.lastMoveDistance,
      a: npc.alive ? 1 : 0,
    };
    if (npc.luredHoldUntilTurn) entry.lh = npc.luredHoldUntilTurn;
    if (npc.currentActivity !== undefined) entry.ca = npc.currentActivity;
    if (npc.targetSectorId !== undefined) entry.ts = npc.targetSectorId;
    return entry;
  });
}

/**
 * Re-hydrates compact NPC entries back into full `AuthoritativeNpcState` objects.
 */
export function deserializeCompactNpcs(entries: readonly CompactNpcEntry[]): AuthoritativeNpcState[] {
  const result: AuthoritativeNpcState[] = [];
  for (const entry of entries) {
    if ("full" in entry) {
      result.push({
        ...entry.full,
        pos: { ...entry.full.pos },
      });
      continue;
    }

    const citizen = getCitizenById(entry.cid);
    if (!citizen) continue;

    result.push({
      npcId: entry.id,
      publicEntityId: entry.pe,
      appearanceId: entry.ap,
      fullName: citizen.name,
      homeSectorId: citizen.homeSectorId,
      nightShift: Boolean(citizen.nightShift),
      pos: { x: entry.x, y: entry.y, z: entry.z },
      routeIndex: entry.ri,
      waypointIndex: entry.wi,
      direction: entry.d,
      lastMoveDistance: entry.lm,
      alive: entry.a === 1,
      ...(entry.lh ? { luredHoldUntilTurn: entry.lh } : {}),
      citizenId: citizen.id,
      age: citizen.age,
      birthplace: citizen.birthplace,
      job: citizen.job,
      hobby: citizen.hobby,
      bio: citizen.bio,
      ...(citizen.shopkeeperOf !== undefined ? { shopkeeperOf: citizen.shopkeeperOf } : {}),
      routine: citizen.routine,
      ...(entry.ca !== undefined ? { currentActivity: entry.ca } : {}),
      ...(entry.ts !== undefined ? { targetSectorId: entry.ts } : {}),
    });
  }
  return result;
}
