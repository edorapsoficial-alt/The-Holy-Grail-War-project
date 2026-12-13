import { CIVILIAN_APPEARANCES, getCitizenNameByIndex } from "../data/civilians.js";
import { getNearestWalkableTile, getSectorAt } from "../data/maps/cityMap.js";
import { getTileAt, isTileWalkable } from "../data/maps/mvpSector.js";
import type { GridCoord, SectorMapData } from "../types/map.js";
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
        routeSectorIds.push(s.id);
        if (s.npcTraffic === "HIGH") {
          routes.push([
            getNearestWalkableTile(map, { x: cx, y: cy - 10, z: 0 }),
            ...(hotelDoor ? [{ x: hotelDoor.x, y: hotelDoor.y, z: 0 as const }] : []),
            getNearestWalkableTile(map, { x: cx + 8, y: cy - 1, z: 0 }),
            getNearestWalkableTile(map, { x: cx, y: cy + 8, z: 0 }),
            getNearestWalkableTile(map, { x: cx - 8, y: cy - 1, z: 0 }),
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

/**
 * Spawns `count` (default 20; 140 across 7 populated districts on the City Map) waypoint-driven
 * civilian NPCs, marking `NIGHT_NPCS_PER_DISTRICT` (4) per district as Night-shift residents
 * so Night reduces civilian street density from 20/district down to 3-5/district.
 */
export function spawnInitialNpcs(
  map: SectorMapData,
  count = 20,
  idFactory?: () => string,
): AuthoritativeNpcState[] {
  const { routes, routeSectorIds, loops } = getOrBuildRoutesAndLoops(map);
  const usedKeys = new Set<string>(RESERVED_SPAWN_KEYS);
  const npcs: AuthoritativeNpcState[] = [];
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

/**
 * Advances active civilian NPCs by 9-11 tiles/turn along their waypoint loops.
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
): { npcs: AuthoritativeNpcState[]; movedCount: number; visitedDoorCoords: GridCoord[] } {
  const speedSpan = NPC_CIVILIAN_MAX_MOV - NPC_CIVILIAN_MIN_MOV + 1;
  let movedCount = 0;
  const visitedDoorCoords: GridCoord[] = [];

  const { routes } = getOrBuildRoutesAndLoops(map);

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

    const route = routes[baseNpc.routeIndex % routes.length];
    if (!route || route.length === 0) return { ...baseNpc, lastMoveDistance: 0 };

    const budget = NPC_CIVILIAN_MIN_MOV + Math.floor(rng() * speedSpan);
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

    // Stop at the furthest step not occupied by another unit
    let finalPos = baseNpc.pos;
    let movedDist = 0;
    for (let i = steps.length - 1; i >= 0; i--) {
      const candidate = steps[i];
      const key = tileKey(candidate.x, candidate.y, candidate.z);
      if (!occupiedKeys.has(key) && !blockedDoorKeys?.has(key)) {
        finalPos = candidate;
        movedDist = i + 1;
        break;
      }
    }

    for (let i = 0; i < movedDist; i++) {
      const st = steps[i];
      if (getTileAt(map, st.x, st.y, st.z) === "DOOR") {
        visitedDoorCoords.push(st);
      }
    }
    if (getTileAt(map, finalPos.x, finalPos.y, finalPos.z) === "DOOR") {
      visitedDoorCoords.push(finalPos);
    }

    occupiedKeys.add(tileKey(finalPos.x, finalPos.y, finalPos.z));
    if (movedDist > 0) movedCount += 1;

    return {
      ...baseNpc,
      pos: finalPos,
      waypointIndex: wpIdx,
      lastMoveDistance: movedDist,
    };
  });

  return { npcs: updated, movedCount, visitedDoorCoords };
}
