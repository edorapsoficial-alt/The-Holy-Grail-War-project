import { getBuildingAt, getTileAt } from "../data/maps/mvpSector.js";
import type { BuildingDefinition, GridCoord, HeightLayer, SectorMapData } from "../types/map.js";
import type { IonioiArenaRecord } from "./servants/types.js";

export const BASE_VISION_RADIUS = 8;
export const LAYER1_VISION_BONUS = 1;
export const ROOFTOP_VISION_BONUS = 3;

export type LosBlockReason =
  | "OK"
  | "OUT_OF_RANGE"
  | "HIGHER_LAYER"
  | "BLOCKED_WALL"
  | "CLOSED_INTERIOR";

export interface LosResult {
  visible: boolean;
  reason: LosBlockReason;
}

export function getVisionRadius(z: HeightLayer): number {
  if (z === 2) return BASE_VISION_RADIUS + ROOFTOP_VISION_BONUS;
  if (z === 1) return BASE_VISION_RADIUS + LAYER1_VISION_BONUS;
  return BASE_VISION_RADIUS;
}

/**
 * Enforces strict hierarchical layer visibility:
 * - Layer -1 (Underground Subway) sees Layer -1 only (isolated from surface)
 * - Layer 0 (Ground) sees Layer 0 only
 * - Layer 1 (2nd Floor) sees Layers 1 & 0
 * - Layer 2 (Rooftop) sees Layers 2, 1 & 0
 */
export function canObserverSeeLayer(
  observerZ: HeightLayer,
  targetZ: HeightLayer,
): boolean {
  if (observerZ === -1 || targetZ === -1) {
    return observerZ === targetZ;
  }
  return targetZ <= observerZ;
}

/**
 * Classic integer Bresenham line algorithm between two 2D grid coordinates.
 */
export function getLineCoords(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [];
  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    points.push({ x: cx, y: cy });
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }

  return points;
}

function isPosInsideActiveIonioiArena(
  pos: GridCoord,
  arena: IonioiArenaRecord,
): boolean {
  if (arena.turnsRemaining <= 0) return false;
  if (pos.z !== arena.center.z) return false;
  return Math.hypot(pos.x - arena.center.x, pos.y - arena.center.y) <= arena.radius + 0.5;
}

function isRayBlockedByIonioiArena(
  from: GridCoord,
  to: GridCoord,
  arenas: ReadonlyArray<IonioiArenaRecord>,
): boolean {
  for (const arena of arenas) {
    if (arena.turnsRemaining <= 0) continue;
    const fromIn = isPosInsideActiveIonioiArena(from, arena);
    const toIn = isPosInsideActiveIonioiArena(to, arena);
    if (fromIn !== toIn) return true;
    if (!fromIn && !toIn && from.z === arena.center.z && to.z === arena.center.z) {
      const pts = getLineCoords(from.x, from.y, to.x, to.y);
      for (let i = 1; i < pts.length - 1; i++) {
        if (isPosInsideActiveIonioiArena({ x: pts[i].x, y: pts[i].y, z: from.z }, arena)) {
          return true;
        }
      }
    }
  }
  return false;
}

function areCoordsInSameActiveIonioiArena(
  a: GridCoord,
  b: GridCoord,
  arenas: ReadonlyArray<IonioiArenaRecord>,
): boolean {
  return arenas.some(
    (arena) => isPosInsideActiveIonioiArena(a, arena) && isPosInsideActiveIonioiArena(b, arena),
  );
}

function isDoorAlignedCorridor(
  building: BuildingDefinition,
  doorX: number,
  doorY: number,
  from: GridCoord,
  to: GridCoord,
): boolean {
  const onHorizontalWall =
    (doorY === building.y || doorY === building.y + building.height - 1) &&
    doorX > building.x &&
    doorX < building.x + building.width - 1;
  if (onHorizontalWall) {
    return from.x === doorX && to.x === doorX;
  }

  const onVerticalWall =
    (doorX === building.x || doorX === building.x + building.width - 1) &&
    doorY > building.y &&
    doorY < building.y + building.height - 1;
  if (onVerticalWall) {
    return from.y === doorY && to.y === doorY;
  }

  return (from.x === doorX && to.x === doorX) || (from.y === doorY && to.y === doorY);
}

function evaluateRay(
  map: SectorMapData,
  from: GridCoord,
  to: GridCoord,
  blockedDoors: ReadonlySet<string> | undefined,
  enforceVisionRadius: boolean,
  smokeTiles?: ReadonlySet<string>,
  extraVisionRadius = 0,
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>,
  openDoors?: ReadonlySet<string>,
): LosResult {
  if (to.x < 0 || to.y < 0 || to.x >= map.width || to.y >= map.height) {
    return { visible: false, reason: "OUT_OF_RANGE" };
  }

  if (!canObserverSeeLayer(from.z, to.z)) {
    return { visible: false, reason: "HIGHER_LAYER" };
  }

  if (from.x === to.x && from.y === to.y && from.z === to.z) {
    return { visible: true, reason: "OK" };
  }

  if (ionioiArenas && ionioiArenas.length > 0 && isRayBlockedByIonioiArena(from, to, ionioiArenas)) {
    return { visible: false, reason: "BLOCKED_WALL" };
  }

  if (enforceVisionRadius) {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    if (dist > getVisionRadius(from.z) + Math.max(0, extraVisionRadius)) {
      return { visible: false, reason: "OUT_OF_RANGE" };
    }
  }

  const insideSameIonioiArena = Boolean(
    ionioiArenas &&
      ionioiArenas.length > 0 &&
      areCoordsInSameActiveIonioiArena(from, to, ionioiArenas),
  );

  const targetBuilding = to.z >= 0 ? getBuildingAt(map, to.x, to.y) : undefined;
  const observerBuilding = from.z >= 0 ? getBuildingAt(map, from.x, from.y) : undefined;
  const targetTile = getTileAt(map, to.x, to.y, to.z);

  // Solid roofs prevent rooftop observers from peering straight down into interior rooms
  const targetIsInterior =
    !insideSameIonioiArena &&
    to.z >= 0 &&
    to.z < 2 &&
    targetBuilding !== undefined &&
    (targetTile === "FLOOR_INTERIOR" || targetTile === "STAIRS_UP" || targetTile === "STAIRS_DOWN");

  if (targetIsInterior) {
    if (from.z === 2) {
      return { visible: false, reason: "CLOSED_INTERIOR" };
    }
    const sameBuildingSameOrHigher =
      observerBuilding?.id === targetBuilding.id && from.z >= to.z;

    if (!sameBuildingSameOrHigher) {
      // Outsiders can only see into an interior strictly along an open/adjacent DOOR's line
      const line = getLineCoords(from.x, from.y, to.x, to.y);
      let passedDoor = false;
      for (let i = 1; i < line.length; i++) {
        const pt = line[i];
        const tileOnTargetLayer = getTileAt(map, pt.x, pt.y, to.z);
        if (smokeTiles?.has(tileKey(pt.x, pt.y, to.z))) {
          return { visible: false, reason: "BLOCKED_WALL" };
        }
        if (tileOnTargetLayer === "WALL") {
          return { visible: false, reason: "BLOCKED_WALL" };
        }
        if (tileOnTargetLayer === "DOOR") {
          const dKey = tileKey(pt.x, pt.y, to.z);
          if (blockedDoors?.has(dKey)) {
            return { visible: false, reason: "BLOCKED_WALL" };
          }
          const doorBuilding = getBuildingAt(map, pt.x, pt.y);
          if (doorBuilding?.id === targetBuilding.id) {
            if (!isDoorAlignedCorridor(targetBuilding, pt.x, pt.y, from, to)) {
              return { visible: false, reason: "CLOSED_INTERIOR" };
            }
            if (openDoors !== undefined) {
              const isAdjacentToDoor =
                from.z === to.z &&
                Math.abs(from.x - pt.x) + Math.abs(from.y - pt.y) === 1;
              if (!openDoors.has(dKey) && !isAdjacentToDoor) {
                return { visible: false, reason: "CLOSED_INTERIOR" };
              }
            }
            passedDoor = true;
          }
        }
      }
      if (!passedDoor) {
        return { visible: false, reason: "CLOSED_INTERIOR" };
      }
      return { visible: true, reason: "OK" };
    }
  }

  const line = getLineCoords(from.x, from.y, to.x, to.y);

  if (smokeTiles && smokeTiles.size > 0) {
    for (let i = 1; i < line.length; i++) {
      const pt = line[i];
      if (smokeTiles.has(tileKey(pt.x, pt.y, to.z)) || smokeTiles.has(tileKey(pt.x, pt.y, from.z))) {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
    }
  }

  if (insideSameIonioiArena) {
    return { visible: true, reason: "OK" };
  }

  // Walk intermediate tiles along the ray (excluding endpoints)
  for (let i = 1; i < line.length - 1; i++) {
    const pt = line[i];
    const tileOnObsLayer = getTileAt(map, pt.x, pt.y, from.z);
    const tileOnTargetLayer = getTileAt(map, pt.x, pt.y, to.z);

    if (from.z === -1) {
      if (tileOnObsLayer === "WALL") {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
    } else if (from.z === 0) {
      if (tileOnObsLayer === "WALL") {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
      if (
        tileOnObsLayer === "DOOR" &&
        blockedDoors?.has(tileKey(pt.x, pt.y, from.z))
      ) {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
    } else if (from.z === 1) {
      if (tileOnObsLayer === "WALL") {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
      if (to.z === 0 && tileOnTargetLayer === "WALL") {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
      if (
        to.z === 0 &&
        tileOnTargetLayer === "DOOR" &&
        blockedDoors?.has(tileKey(pt.x, pt.y, to.z))
      ) {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
    } else {
      // Layer 2 (Rooftop) looks over low walls except when targeting a lower interior blocked by walls
      if (to.z > 0 && tileOnTargetLayer === "WALL") {
        return { visible: false, reason: "BLOCKED_WALL" };
      }
    }
  }

  return { visible: true, reason: "OK" };
}

/**
 * Evaluates whether `from` has valid line-of-sight to `to`, accounting for:
 * 1) Hierarchical height rules (z=0 cannot see z=1/2; z=1 cannot see z=2)
 * 2) Layer vision radius (8 / 9 / 11)
 * 3) Closed building interiors (roofs block peering from rooftops/outside except through doors)
 * 4) Wall & sealed Bounded-Field door occlusion along the ray
 */
export function hasLineOfSight(
  map: SectorMapData,
  from: GridCoord,
  to: GridCoord,
  blockedDoors?: ReadonlySet<string>,
  smokeTiles?: ReadonlySet<string>,
  extraVisionRadius = 0,
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>,
  openDoors?: ReadonlySet<string>,
): LosResult {
  return evaluateRay(
    map,
    from,
    to,
    blockedDoors,
    true,
    smokeTiles,
    extraVisionRadius,
    ionioiArenas,
    openDoors,
  );
}

/**
 * Same wall, closed-interior, layer, Smoke, and sealed-door occlusion checks as `hasLineOfSight`,
 * without the 8-tile vision-radius cap (used for long-range beams like Excalibur/Enuma Elish).
 */
export function hasUnobstructedRay(
  map: SectorMapData,
  from: GridCoord,
  to: GridCoord,
  blockedDoors?: ReadonlySet<string>,
  smokeTiles?: ReadonlySet<string>,
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>,
  openDoors?: ReadonlySet<string>,
): boolean {
  return evaluateRay(
    map,
    from,
    to,
    blockedDoors,
    false,
    smokeTiles,
    0,
    ionioiArenas,
    openDoors,
  ).visible;
}

export function tileKey(x: number, y: number, z: HeightLayer): string {
  return `${x},${y},${z}`;
}

/**
 * Computes all tile keys ("x,y,z") visible from the observer's current position.
 */
export function computeVisibleTiles(
  map: SectorMapData,
  observer: GridCoord,
  blockedDoors?: ReadonlySet<string>,
  smokeTiles?: ReadonlySet<string>,
  extraVisionRadius = 0,
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>,
  openDoors?: ReadonlySet<string>,
): Set<string> {
  const visible = new Set<string>();
  const radius = getVisionRadius(observer.z) + Math.max(0, extraVisionRadius);
  const minX = Math.max(0, observer.x - radius);
  const maxX = Math.min(map.width - 1, observer.x + radius);
  const minY = Math.max(0, observer.y - radius);
  const maxY = Math.min(map.height - 1, observer.y + radius);

  const layersToScan: HeightLayer[] =
    observer.z === -1
      ? [-1]
      : ([0, 1, 2] as HeightLayer[]).filter((z) => z <= observer.z);

  for (const z of layersToScan) {
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (getTileAt(map, x, y, z) === "EMPTY") continue;
        if (
          hasLineOfSight(
            map,
            observer,
            { x, y, z },
            blockedDoors,
            smokeTiles,
            extraVisionRadius,
            ionioiArenas,
            openDoors,
          ).visible
        ) {
          visible.add(tileKey(x, y, z));
        }
      }
    }
  }

  return visible;
}

export function canSeeEntity(
  map: SectorMapData,
  observer: GridCoord,
  target: GridCoord,
): boolean {
  return hasLineOfSight(map, observer, target).visible;
}
