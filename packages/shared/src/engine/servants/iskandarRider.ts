import { getBuildingAt, getTileAt, isTileWalkable } from "../../data/maps/mvpSector.js";
import type { GridCoord, HeightLayer, SectorMapData } from "../../types/map.js";
import { isPosInsideBuildingInterior } from "../boundedFields.js";
import type { SkillExecutionSpec } from "../effectRunner.js";
import { getServantMoveBudget, type MovementMode } from "../formulas.js";
import { getLineCoords, hasUnobstructedRay, tileKey } from "../visibility.js";
import {
  CHARIOT_FLIGHT_RANGE,
  CONQUERORS_CHARISMA_HIT_DEBUFF_PCT,
  CONQUERORS_CHARISMA_RADIUS,
  CONQUERORS_CHARISMA_RESIST_PCT,
  CONQUERORS_CHARISMA_STAMINA,
  CONQUERORS_CHARISMA_TURNS,
  IONIOI_ARENA_RADIUS,
  IONIOI_ARENA_TURNS,
  IONIOI_SOLDIER_COUNT,
  IONIOI_SOLDIER_STATS,
  ISKANDAR_DISMOUNTED_MOV,
  type IonioiArenaRecord,
  type SummonedUnitRecord,
} from "./types.js";

export const ISKANDAR_MOUNTED_MOV = 11;
export const ISKANDAR_STATUS_CONQUERORS_CHARISMA = "CONQUERORS_CHARISMA";
export const ISKANDAR_STATUS_INTIMIDATED_HIT = "INTIMIDATED_HIT";
export const ISKANDAR_GORDIUS_FALL_DAMAGE = 35;
export const ISKANDAR_GORDIUS_WALL_COLLISION_DAMAGE = 25;
export const ISKANDAR_CHARIOT_FLIGHT_PHASE = 3 as const;

export const ISKANDAR_SKILL_SPECS: Record<string, SkillExecutionSpec> = {
  "SERVANT:iskandar:SKILL_1": {
    key: "SERVANT:iskandar:SKILL_1",
    actor: "SERVANT",
    slot: "SKILL_1",
    name: "Gordius Wheel",
    phase: 4,
    targetType: "LINE",
    range: 5,
    aoeRadius: 0,
    lineWidth: 1,
    manaCost: 60,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 3,
    damageType: "PHYSICAL",
  },
  "SERVANT:iskandar:SKILL_2": {
    key: "SERVANT:iskandar:SKILL_2",
    actor: "SERVANT",
    slot: "SKILL_2",
    name: "Conqueror's Charisma",
    phase: 2,
    targetType: "SELF",
    range: CONQUERORS_CHARISMA_RADIUS,
    aoeRadius: CONQUERORS_CHARISMA_RADIUS,
    lineWidth: 0,
    manaCost: 45,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
    instantOnSelfClick: true,
  },
  "SERVANT:iskandar:SKILL_3": {
    key: "SERVANT:iskandar:SKILL_3",
    actor: "SERVANT",
    slot: "SKILL_3",
    name: "Chariot Flight",
    phase: 3 as SkillExecutionSpec["phase"],
    targetType: "TILE_AREA",
    range: CHARIOT_FLIGHT_RANGE,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 55,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
  },
  "SERVANT:iskandar:SKILL_4": {
    key: "SERVANT:iskandar:SKILL_4",
    actor: "SERVANT",
    slot: "SKILL_4",
    name: "Via Expugnatio",
    phase: 4,
    targetType: "TILE_AREA",
    range: 4,
    aoeRadius: 1,
    lineWidth: 0,
    manaCost: 85,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
    damageType: "MAGICAL",
  },
  "SERVANT:iskandar:NP": {
    key: "SERVANT:iskandar:NP",
    actor: "SERVANT",
    slot: "NP",
    name: "Ionioi Hetairoi",
    phase: 2,
    targetType: "SELF",
    range: IONIOI_ARENA_RADIUS,
    aoeRadius: IONIOI_ARENA_RADIUS,
    lineWidth: 0,
    manaCost: 260,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 12,
    instantOnSelfClick: true,
  },
};

export interface StatusLike {
  kind: string;
  turnsRemaining: number;
  sourcePlayerId?: string;
}

function hasActiveStatus(statuses: ReadonlyArray<StatusLike>, kind: string): boolean {
  return statuses.some((s) => s.kind === kind && s.turnsRemaining > 0);
}

/**
 * Riding (A+): Iskandar rides his chariot outdoors and on rooftops (Mov 9),
 * and dismounts to foot speed (Mov 6) inside building interiors (Layer 0/1) or underground.
 */
export function isIskandarMounted(
  map: SectorMapData,
  servantPos: GridCoord,
  mountedOverride?: boolean,
): boolean {
  if (mountedOverride !== undefined) return mountedOverride;
  if (servantPos.z < 0) return false;
  if (servantPos.z < 2) {
    const building = getBuildingAt(map, servantPos.x, servantPos.y);
    if (building && isPosInsideBuildingInterior(map, building, servantPos)) {
      return false;
    }
  }
  return true;
}

/**
 * Returns Iskandar's effective movement budget accounting for mounted (11) vs dismounted (8)
 * status, Exploration/Combat mode scaling, Tactical Plan (+2), and Sprint (+4 Combat / +6 Exploration when mounted).
 */
export function getIskandarMoveBudget(
  map: SectorMapData,
  servantPos: GridCoord,
  mode: MovementMode,
  opts?: {
    mountedOverride?: boolean;
    tacticalPlanActive?: boolean;
    sprint?: boolean;
    ridingCarryActive?: boolean;
  },
): number {
  const mounted = isIskandarMounted(map, servantPos, opts?.mountedOverride);
  const baseMov = mounted ? ISKANDAR_MOUNTED_MOV : ISKANDAR_DISMOUNTED_MOV;
  const sprintBonus =
    opts?.sprint && (mounted || opts?.ridingCarryActive)
      ? mode === "EXPLORATION"
        ? 6
        : 4
      : 0;
  return getServantMoveBudget(baseMov, mode) + (opts?.tacticalPlanActive ? 2 : 0) + sprintBonus;
}

/**
 * Master may mount Iskandar's chariot if on the same height layer and within 2 tiles (Chebyshev).
 */
export function canMasterMountIskandar(
  masterPos: GridCoord,
  servantPos: GridCoord,
): boolean {
  return (
    masterPos.z === servantPos.z &&
    Math.max(Math.abs(masterPos.x - servantPos.x), Math.abs(masterPos.y - servantPos.y)) <= 2
  );
}

/**
 * Returns true when Iskandar is alive, materialized, and has carry-Master mode enabled.
 */
export function canIskandarCarryMaster(player: {
  servantId: string;
  servantMaterialized: boolean;
  eliminated: boolean;
  servantHp: number;
  ridingCarryActive?: boolean;
}): boolean {
  return (
    player.servantId === "iskandar" &&
    !player.eliminated &&
    player.servantMaterialized &&
    player.servantHp > 0 &&
    Boolean(player.ridingCarryActive)
  );
}

/**
 * Synchronizes carried Master position with Iskandar across Phase 3 movement and Chariot Flight.
 * Automatically dismounts Master if Iskandar died, entered Spirit Form, or toggle was turned off.
 */
export function syncIskandarCarriedMaster(
  player: {
    servantId: string;
    servantMaterialized: boolean;
    eliminated: boolean;
    servantHp: number;
    pos: GridCoord;
    servantPos: GridCoord;
    ridingCarryActive?: boolean;
    pendingMovePath: GridCoord[];
    pendingStairTarget: GridCoord | null;
    masterStatuses: Array<{ kind: string; turnsRemaining: number }>;
  },
  prevServantPos: GridCoord,
): { carried: boolean; dismountedReason?: string } {
  if (player.servantId !== "iskandar") {
    return { carried: false };
  }
  if (player.eliminated || !player.servantMaterialized || player.servantHp <= 0) {
    if (player.ridingCarryActive) {
      player.ridingCarryActive = false;
      return {
        carried: false,
        dismountedReason:
          player.servantHp <= 0 || player.eliminated
            ? "Iskandar fell in battle — Master dismounted."
            : "Iskandar entered Spirit Form — Master dismounted.",
      };
    }
    return { carried: false };
  }
  if (!player.ridingCarryActive) {
    return { carried: false };
  }
  if (hasActiveStatus(player.masterStatuses, "ROOTED") || hasActiveStatus(player.masterStatuses, "STUNNED")) {
    player.ridingCarryActive = false;
    return { carried: false, dismountedReason: "Master is Rooted/Stunned and cannot ride." };
  }

  const wasSharingOrAdjacent =
    canMasterMountIskandar(player.pos, prevServantPos) ||
    canMasterMountIskandar(player.pos, player.servantPos);
  if (!wasSharingOrAdjacent) {
    return { carried: false };
  }

  player.pos = { ...player.servantPos };
  player.pendingMovePath = [];
  player.pendingStairTarget = null;
  const perchIdx = player.masterStatuses.findIndex((s) => s.kind === "SNIPER_PERCH");
  if (perchIdx >= 0) {
    player.masterStatuses.splice(perchIdx, 1);
  }
  return { carried: true };
}

/**
 * SKILL_1 Gordius Wheel raw physical damage: `65 + 16% STR`.
 */
export function computeGordiusWheelRawDamage(effectiveStr: number): number {
  return Math.round(65 + effectiveStr * 0.16);
}

/**
 * Computes exact 5x1 directional line tiles for Gordius Wheel, stopping at walls,
 * sealed doors, or smoke (unless inside the same active Ionioi Hetairoi arena).
 */
export function computeGordiusWheelLineTiles(
  map: SectorMapData,
  origin: GridCoord,
  target: GridCoord,
  blockedDoors?: ReadonlySet<string>,
  smokeTiles?: ReadonlySet<string>,
  arenas: ReadonlyArray<IonioiArenaRecord> = [],
): GridCoord[] {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  const seen = new Set<string>();
  const tiles: GridCoord[] = [];

  for (let step = 1; step <= 5; step++) {
    const cx = Math.round(origin.x + ux * step);
    const cy = Math.round(origin.y + uy * step);
    if (cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) break;
    const cand: GridCoord = { x: cx, y: cy, z: origin.z };
    if (isShotBlockedByIonioiArena(origin, cand, arenas)) break;

    const ignoreInternalWalls = areBothInsideSameIonioiArena(origin, cand, arenas);
    if (!ignoreInternalWalls) {
      const centerTile = getTileAt(map, cx, cy, origin.z);
      if (centerTile === "WALL") break;
      if (blockedDoors?.has(tileKey(cx, cy, origin.z))) break;
      if (smokeTiles?.has(tileKey(cx, cy, origin.z))) break;
      if (!hasUnobstructedRay(map, origin, cand, blockedDoors, smokeTiles)) break;
    }

    const key = `${cx},${cy}`;
    if (!seen.has(key)) {
      seen.add(key);
      tiles.push(cand);
    }
  }
  return tiles;
}

/**
 * Computes perpendicular unit step vectors `(sideA, sideB)` for Gordius Wheel's directional charge.
 */
function getPerpendicularStepPair(
  origin: GridCoord,
  lineTarget: GridCoord,
): [readonly [number, number], readonly [number, number]] {
  const dx = lineTarget.x - origin.x;
  const dy = lineTarget.y - origin.y;
  if (dx === 0 && dy === 0) {
    return [
      [0, 1],
      [0, -1],
    ];
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    const perpY = dx >= 0 ? 1 : -1;
    return [
      [0, perpY],
      [0, -perpY],
    ];
  }
  const perpX = dy >= 0 ? -1 : 1;
  return [
    [perpX, 0],
    [-perpX, 0],
  ];
}

/**
 * Pushes a unit struck by Gordius Wheel 1 tile perpendicularly sideways.
 * - Prefers a walkable, unoccupied tile on the primary perpendicular side, falling back
 *   to the opposite perpendicular side if primary is blocked by a wall or unit.
 * - Drops off a Rooftop (`z === 2` -> `z === 0`) when the target lands over non-rooftop open street,
 *   inflicting `fallDamage` (default 35).
 * - Applies `wallCollisionDamage` (default 25) if blocked by walls on both sides (or forced into wall).
 */
export function pushUnitPerpendicularSideways(
  map: SectorMapData,
  origin: GridCoord,
  lineTarget: GridCoord,
  unitPos: GridCoord,
  isTileFree: (x: number, y: number, z: HeightLayer) => boolean,
  opts?: {
    preferSide?: 1 | -1;
    fallDamage?: number;
    wallCollisionDamage?: number;
    arenas?: ReadonlyArray<IonioiArenaRecord>;
    unitPlayerId?: string;
  },
): {
  pushedPos: GridCoord;
  moved: boolean;
  fallDamage: number;
  wallCollisionDamage: number;
} {
  const fallDamageAmt = opts?.fallDamage ?? ISKANDAR_GORDIUS_FALL_DAMAGE;
  const wallDamageAmt = opts?.wallCollisionDamage ?? ISKANDAR_GORDIUS_WALL_COLLISION_DAMAGE;
  const [sideA, sideB] = getPerpendicularStepPair(origin, lineTarget);
  const sides = opts?.preferSide === -1 ? [sideB, sideA] : [sideA, sideB];

  for (const [sx, sy] of sides) {
    const nx = unitPos.x + sx;
    const ny = unitPos.y + sy;
    if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;

    const candSameLayer: GridCoord = { x: nx, y: ny, z: unitPos.z };
    if (
      opts?.arenas &&
      opts.unitPlayerId &&
      isMoveBlockedByIonioiArena(opts.unitPlayerId, unitPos, candSameLayer, opts.arenas)
    ) {
      continue;
    }

    if (unitPos.z === 2 && !isTileWalkable(map, nx, ny, 2)) {
      if (isTileWalkable(map, nx, ny, 0) && isTileFree(nx, ny, 0)) {
        const dropPos: GridCoord = { x: nx, y: ny, z: 0 };
        if (
          !opts?.arenas ||
          !opts.unitPlayerId ||
          !isMoveBlockedByIonioiArena(opts.unitPlayerId, unitPos, dropPos, opts.arenas)
        ) {
          return {
            pushedPos: dropPos,
            moved: true,
            fallDamage: fallDamageAmt,
            wallCollisionDamage: 0,
          };
        }
      }
      continue;
    }

    const insideSameArena =
      opts?.arenas &&
      areBothInsideSameIonioiArena(unitPos, candSameLayer, opts.arenas);
    const tileWalkable =
      isTileWalkable(map, nx, ny, unitPos.z) ||
      (Boolean(insideSameArena) &&
        getTileAt(map, nx, ny, unitPos.z) !== "WATER" &&
        getTileAt(map, nx, ny, unitPos.z) !== "EMPTY");

    if (tileWalkable && isTileFree(nx, ny, unitPos.z)) {
      return {
        pushedPos: candSameLayer,
        moved: true,
        fallDamage: 0,
        wallCollisionDamage: 0,
      };
    }
  }

  // Neither perpendicular side was passable: check if blocked by wall / map edge
  const [px, py] = sides[0];
  const tx = unitPos.x + px;
  const ty = unitPos.y + py;
  const hitWall =
    tx < 0 ||
    ty < 0 ||
    tx >= map.width ||
    ty >= map.height ||
    !isTileWalkable(map, tx, ty, unitPos.z);

  return {
    pushedPos: { ...unitPos },
    moved: false,
    fallDamage: 0,
    wallCollisionDamage: hitWall ? wallDamageAmt : 0,
  };
}

/**
 * Returns +15% damage reduction if `CONQUERORS_CHARISMA` status is active on the unit.
 */
export function getConquerorsCharismaDamageReductionPct(
  statuses: ReadonlyArray<StatusLike>,
): number {
  return hasActiveStatus(statuses, ISKANDAR_STATUS_CONQUERORS_CHARISMA)
    ? CONQUERORS_CHARISMA_RESIST_PCT
    : 0;
}

/**
 * Returns -10% Hit penalty if `INTIMIDATED_HIT` status is active on the attacker.
 */
export function getIntimidatedHitPenaltyPct(
  statuses: ReadonlyArray<StatusLike>,
): number {
  return hasActiveStatus(statuses, ISKANDAR_STATUS_INTIMIDATED_HIT)
    ? CONQUERORS_CHARISMA_HIT_DEBUFF_PCT
    : 0;
}

export interface ConquerorsCharismaEnemyTarget {
  playerId: string;
  kind: "MASTER" | "SERVANT";
  servantId?: string;
  pos: GridCoord;
}

export interface ConquerorsCharismaResolution {
  staminaRestored: number;
  teamBuffTurns: number;
  debuffTurns: number;
  affectedEnemies: Array<{ playerId: string; kind: "MASTER" | "SERVANT" }>;
  skippedImmuneGilles: Array<{ playerId: string; kind: "MASTER" | "SERVANT" }>;
}

/**
 * Resolves SKILL_2 Conqueror's Charisma (Phase 2):
 * - Restores +35 Stamina to Iskandar's Master
 * - Grants CONQUERORS_CHARISMA (+15% damage reduction for 2t) on Master & Iskandar
 * - Inflicts INTIMIDATED_HIT (-10% Hit for 2t) on non-immune enemies within radius 4
 */
export function resolveConquerorsCharisma(
  map: SectorMapData,
  casterPlayerId: string,
  iskandarPos: GridCoord,
  masterStamina: number,
  masterStaminaMax: number,
  enemies: ReadonlyArray<ConquerorsCharismaEnemyTarget>,
  opts?: {
    blockedDoors?: ReadonlySet<string>;
    smokeTiles?: ReadonlySet<string>;
    arenas?: ReadonlyArray<IonioiArenaRecord>;
    isProtectedTile?: (pos: GridCoord) => boolean;
    isGillesImmune?: (servantId: string | undefined, kind: "MASTER" | "SERVANT") => boolean;
    includeEndOfTurnBuffer?: boolean;
  },
): ConquerorsCharismaResolution {
  const prevSta = Math.max(0, masterStamina);
  const nextSta = Math.min(masterStaminaMax, prevSta + CONQUERORS_CHARISMA_STAMINA);
  const durationTurns =
    CONQUERORS_CHARISMA_TURNS + (opts?.includeEndOfTurnBuffer ? 1 : 0);

  const affectedEnemies: Array<{ playerId: string; kind: "MASTER" | "SERVANT" }> = [];
  const skippedImmuneGilles: Array<{ playerId: string; kind: "MASTER" | "SERVANT" }> = [];

  for (const enemy of enemies) {
    if (enemy.playerId === casterPlayerId) continue;
    if (enemy.pos.z !== iskandarPos.z) continue;
    const dist = Math.hypot(enemy.pos.x - iskandarPos.x, enemy.pos.y - iskandarPos.y);
    if (dist > CONQUERORS_CHARISMA_RADIUS + 0.5) continue;
    if (opts?.isProtectedTile?.(enemy.pos)) continue;

    const arenas = opts?.arenas ?? [];
    if (isShotBlockedByIonioiArena(iskandarPos, enemy.pos, arenas)) continue;

    if (!areBothInsideSameIonioiArena(iskandarPos, enemy.pos, arenas)) {
      if (
        !hasUnobstructedRay(
          map,
          iskandarPos,
          enemy.pos,
          opts?.blockedDoors,
          opts?.smokeTiles,
        )
      ) {
        continue;
      }
    }

    const immuneByPrelati =
      opts?.isGillesImmune?.(enemy.servantId, enemy.kind) ??
      (enemy.kind === "SERVANT" && enemy.servantId === "gilles");
    if (immuneByPrelati) {
      skippedImmuneGilles.push({ playerId: enemy.playerId, kind: enemy.kind });
      continue;
    }

    affectedEnemies.push({ playerId: enemy.playerId, kind: enemy.kind });
  }

  return {
    staminaRestored: Math.max(0, nextSta - prevSta),
    teamBuffTurns: durationTurns,
    debuffTurns: durationTurns,
    affectedEnemies,
    skippedImmuneGilles,
  };
}

/**
 * Validates SKILL_3 Chariot Flight (Phase 3 Mobility, Range 6):
 * - Blocked if Iskandar is ROOTED, STUNNED, or sleeping.
 * - Target must be within Range 6 on Layer 0, 1, or 2 (can leap across river/walls & onto rooftops).
 * - Target tile itself must be walkable, unoccupied, and not blocked by a sealed Bounded Field or Arena perimeter.
 */
export function validateChariotFlightTarget(
  map: SectorMapData,
  origin: GridCoord,
  target: GridCoord,
  servantStatuses: ReadonlyArray<StatusLike>,
  opts?: {
    blockedDoors?: ReadonlySet<string>;
    occupiedKeys?: ReadonlySet<string>;
    isSleeping?: boolean;
    arenas?: ReadonlyArray<IonioiArenaRecord>;
    playerId?: string;
  },
): { valid: true } | { valid: false; reason: string } {
  if (opts?.isSleeping) {
    return { valid: false, reason: "Cannot use Chariot Flight while sleeping." };
  }
  if (hasActiveStatus(servantStatuses, "ROOTED") || hasActiveStatus(servantStatuses, "STUNNED")) {
    return { valid: false, reason: "Chariot Flight is blocked while Rooted or Stunned." };
  }
  if (target.z !== 0 && target.z !== 1 && target.z !== 2) {
    return { valid: false, reason: "Chariot Flight can only land on Layer 0, 1, or 2." };
  }
  if (target.x < 0 || target.y < 0 || target.x >= map.width || target.y >= map.height) {
    return { valid: false, reason: "Chariot Flight destination is out of bounds." };
  }
  const dist = Math.hypot(target.x - origin.x, target.y - origin.y);
  if (dist > CHARIOT_FLIGHT_RANGE + 0.5) {
    return {
      valid: false,
      reason: `Chariot Flight destination exceeds Range ${CHARIOT_FLIGHT_RANGE}.`,
    };
  }
  if (!isTileWalkable(map, target.x, target.y, target.z)) {
    return { valid: false, reason: "Chariot Flight destination tile is not walkable." };
  }
  if (opts?.occupiedKeys?.has(tileKey(target.x, target.y, target.z))) {
    return { valid: false, reason: "Chariot Flight destination tile is occupied." };
  }
  if (opts?.blockedDoors && opts.blockedDoors.size > 0 && target.z < 2) {
    const b = getBuildingAt(map, target.x, target.y);
    if (b && isPosInsideBuildingInterior(map, b, target)) {
      const sealed = b.doors.some((d) => opts.blockedDoors!.has(tileKey(d.x, d.y, 0)));
      if (sealed) {
        return { valid: false, reason: "Cannot fly into a sealed Bounded Field interior." };
      }
    }
  }
  if (
    opts?.arenas &&
    opts.playerId &&
    isMoveBlockedByIonioiArena(opts.playerId, origin, target, opts.arenas)
  ) {
    return { valid: false, reason: "Trapped inside Ionioi Hetairoi's perimeter." };
  }

  return { valid: true };
}

/**
 * SKILL_4 Via Expugnatio raw hybrid damage: `50 + 10% STR + 14% MANA`.
 */
export function computeViaExpugnatioRawDamage(
  effectiveStr: number,
  effectiveMana: number,
): number {
  return Math.round(50 + effectiveStr * 0.1 + effectiveMana * 0.14);
}

/**
 * Splits Via Expugnatio hybrid damage into physical (`50 + 10% STR`) and magical (`14% MANA`) parts
 * so Magic Resistance affects only the magical portion if applied separately.
 */
export function computeViaExpugnatioSplitDamage(
  effectiveStr: number,
  effectiveMana: number,
): { physicalPart: number; magicalPart: number; totalRaw: number } {
  const physicalPart = Math.round(50 + effectiveStr * 0.1);
  const magicalPart = Math.round(effectiveMana * 0.14);
  return {
    physicalPart,
    magicalPart,
    totalRaw: computeViaExpugnatioRawDamage(effectiveStr, effectiveMana),
  };
}

/**
 * Computes the exact 2x3 (or 3x2 when charging horizontally) footprint of Via Expugnatio
 * anchored around `targetCenter` along the charge direction from `origin`.
 */
export function computeViaExpugnatioFootprint(
  origin: GridCoord,
  targetCenter: GridCoord,
  mapWidth: number,
  mapHeight: number,
): GridCoord[] {
  const dx = targetCenter.x - origin.x;
  const dy = targetCenter.y - origin.y;
  const tiles: GridCoord[] = [];

  if (Math.abs(dx) >= Math.abs(dy)) {
    // Horizontal charge: 3 tiles along X, 2 tiles along Y
    const sideY = dy < 0 ? -1 : 1;
    const ys = [targetCenter.y, targetCenter.y + sideY];
    for (const y of ys) {
      for (let ox = -1; ox <= 1; ox++) {
        const x = targetCenter.x + ox;
        if (x >= 0 && y >= 0 && x < mapWidth && y < mapHeight) {
          tiles.push({ x, y, z: targetCenter.z });
        }
      }
    }
  } else {
    // Vertical charge: 2 tiles along X, 3 tiles along Y
    const sideX = dx < 0 ? -1 : 1;
    const xs = [targetCenter.x, targetCenter.x + sideX];
    for (let oy = -1; oy <= 1; oy++) {
      const y = targetCenter.y + oy;
      for (const x of xs) {
        if (x >= 0 && y >= 0 && x < mapWidth && y < mapHeight) {
          tiles.push({ x, y, z: targetCenter.z });
        }
      }
    }
  }

  return tiles;
}

/**
 * Returns true iff `pos` is inside Via Expugnatio's 2x3 footprint on the same layer.
 */
export function isPosInViaExpugnatioFootprint(
  pos: GridCoord,
  origin: GridCoord,
  targetCenter: GridCoord,
  mapWidth: number,
  mapHeight: number,
): boolean {
  if (pos.z !== targetCenter.z) return false;
  return computeViaExpugnatioFootprint(origin, targetCenter, mapWidth, mapHeight).some(
    (t) => t.x === pos.x && t.y === pos.y,
  );
}

/**
 * Returns true iff `pos` lies inside the circular Ionioi Hetairoi arena on its surface layer.
 */
export function isInsideIonioiArena(
  pos: GridCoord,
  arena: IonioiArenaRecord,
): boolean {
  if (arena.turnsRemaining <= 0) return false;
  if (pos.z !== arena.center.z) return false;
  return Math.hypot(pos.x - arena.center.x, pos.y - arena.center.y) <= arena.radius + 0.5;
}

/**
 * Returns true iff `pos` lies inside any active Ionioi Hetairoi arena.
 */
export function isInsideAnyIonioiArena(
  pos: GridCoord,
  arenas: ReadonlyArray<IonioiArenaRecord>,
): boolean {
  return arenas.some((arena) => isInsideIonioiArena(pos, arena));
}

/**
 * Returns true iff `a` and `b` are inside the same active Ionioi Hetairoi arena
 * (internal walls and cover are nullified inside the arena).
 */
export function areBothInsideSameIonioiArena(
  a: GridCoord,
  b: GridCoord,
  arenas: ReadonlyArray<IonioiArenaRecord>,
): boolean {
  return arenas.some((arena) => isInsideIonioiArena(a, arena) && isInsideIonioiArena(b, arena));
}

/**
 * Returns true iff a shot/ray from `from` to `to` crosses an active Ionioi Hetairoi perimeter
 * (outside firing in, inside firing out, or an external ray passing through the dome).
 */
export function isShotBlockedByIonioiArena(
  from: GridCoord,
  to: GridCoord,
  arenas: ReadonlyArray<IonioiArenaRecord>,
): boolean {
  for (const arena of arenas) {
    if (arena.turnsRemaining <= 0) continue;
    const fromIn = isInsideIonioiArena(from, arena);
    const toIn = isInsideIonioiArena(to, arena);
    if (fromIn !== toIn) return true;
    if (!fromIn && !toIn && from.z === arena.center.z && to.z === arena.center.z) {
      const pts = getLineCoords(from.x, from.y, to.x, to.y);
      for (let i = 1; i < pts.length - 1; i++) {
        if (
          isInsideIonioiArena(
            { x: pts[i].x, y: pts[i].y, z: from.z },
            arena,
          )
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Returns true iff an enemy unit starting inside an Ionioi Hetairoi arena tries to step outside it.
 * (Iskandar's own team is not trapped by their own Reality Marble perimeter.)
 */
export function isMoveBlockedByIonioiArena(
  playerId: string,
  from: GridCoord,
  to: GridCoord,
  arenas: ReadonlyArray<IonioiArenaRecord>,
): boolean {
  for (const arena of arenas) {
    if (arena.turnsRemaining <= 0) continue;
    if (arena.ownerPlayerId === playerId) continue;
    if (isInsideIonioiArena(from, arena) && !isInsideIonioiArena(to, arena)) {
      return true;
    }
  }
  return false;
}

/**
 * Clamps a planned Phase 3 movement path so an enemy trapped inside an active Ionioi Hetairoi
 * arena cannot step outside its perimeter.
 */
export function clampPathToIonioiArenas(
  playerId: string,
  origin: GridCoord,
  path: GridCoord[],
  arenas: ReadonlyArray<IonioiArenaRecord>,
): { clampedPath: GridCoord[]; blockedByArena: boolean } {
  if (arenas.length === 0 || path.length === 0) {
    return { clampedPath: path, blockedByArena: false };
  }
  const clamped: GridCoord[] = [];
  let prev = origin;
  for (const step of path) {
    if (isMoveBlockedByIonioiArena(playerId, prev, step, arenas)) {
      return { clampedPath: clamped, blockedByArena: true };
    }
    clamped.push(step);
    prev = step;
  }
  return { clampedPath: clamped, blockedByArena: false };
}

/**
 * Creates an authoritative `IonioiArenaRecord` centered on Iskandar for 4 turns.
 */
export function createIonioiArenaRecord(
  ownerPlayerId: string,
  center: GridCoord,
  turnNumber: number,
  opts?: { includeEndOfTurnBuffer?: boolean },
): IonioiArenaRecord {
  return {
    id: `ionioi_arena_${turnNumber}_${ownerPlayerId}`,
    ownerPlayerId,
    center: { ...center },
    radius: IONIOI_ARENA_RADIUS,
    turnsRemaining: IONIOI_ARENA_TURNS + (opts?.includeEndOfTurnBuffer ? 1 : 0),
  };
}

/**
 * Spawns up to 4 Elite Soldiers on free walkable tiles within radius 6 of `center`.
 * Respects `occupiedKeys` and avoids spawning on top of existing summons or impassable tiles.
 */
export function spawnIonioiSoldiers(
  map: SectorMapData,
  ownerPlayerId: string,
  center: GridCoord,
  turnNumber: number,
  occupiedKeys: ReadonlySet<string>,
  existingSummons: ReadonlyArray<SummonedUnitRecord> = [],
  opts?: { includeEndOfTurnBuffer?: boolean },
): SummonedUnitRecord[] {
  const taken = new Set<string>(occupiedKeys);
  for (const s of existingSummons) {
    if (s.hp > 0 && s.turnsRemaining > 0) {
      taken.add(tileKey(s.pos.x, s.pos.y, s.pos.z));
    }
  }

  const candidates: Array<{ coord: GridCoord; dist: number }> = [];
  const r = IONIOI_ARENA_RADIUS;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx === 0 && dy === 0) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > r + 0.5) continue;
      const tx = center.x + dx;
      const ty = center.y + dy;
      if (!isTileWalkable(map, tx, ty, center.z)) continue;
      const key = tileKey(tx, ty, center.z);
      if (taken.has(key)) continue;
      candidates.push({ coord: { x: tx, y: ty, z: center.z }, dist });
    }
  }

  // Prefer ring distances around 2..3 tiles from Iskandar so soldiers flank cleanly without crowding
  candidates.sort((a, b) => {
    const aScore = Math.abs(a.dist - 2.2);
    const bScore = Math.abs(b.dist - 2.2);
    if (Math.abs(aScore - bScore) > 0.01) return aScore - bScore;
    if (a.coord.y !== b.coord.y) return a.coord.y - b.coord.y;
    return a.coord.x - b.coord.x;
  });

  const spawned: SummonedUnitRecord[] = [];
  const turns = IONIOI_SOLDIER_STATS.turnsRemaining + (opts?.includeEndOfTurnBuffer ? 1 : 0);

  for (const cand of candidates) {
    if (spawned.length >= IONIOI_SOLDIER_COUNT) break;
    const key = tileKey(cand.coord.x, cand.coord.y, cand.coord.z);
    if (taken.has(key)) continue;
    taken.add(key);

    const idx = spawned.length + 1;
    spawned.push({
      id: `ionioi_soldier_${turnNumber}_${ownerPlayerId}_${idx}`,
      publicEntityId: `summon_ionioi_${turnNumber}_${ownerPlayerId}_${idx}`,
      ownerPlayerId,
      kind: "IONIOI_SOLDIER",
      pos: cand.coord,
      hp: IONIOI_SOLDIER_STATS.hpMax,
      hpMax: IONIOI_SOLDIER_STATS.hpMax,
      dodgePct: IONIOI_SOLDIER_STATS.dodgePct,
      hitPct: IONIOI_SOLDIER_STATS.hitPct,
      damage: IONIOI_SOLDIER_STATS.damage,
      damageType: IONIOI_SOLDIER_STATS.damageType,
      range: IONIOI_SOLDIER_STATS.range,
      mov: IONIOI_SOLDIER_STATS.mov,
      aoeRadius: IONIOI_SOLDIER_STATS.aoeRadius,
      footprintRadius: IONIOI_SOLDIER_STATS.footprintRadius,
      turnsRemaining: turns,
      appliesZoc: IONIOI_SOLDIER_STATS.appliesZoc,
      canAttack: IONIOI_SOLDIER_STATS.canAttack,
      canInvestigate: IONIOI_SOLDIER_STATS.canInvestigate,
      immuneToTether: IONIOI_SOLDIER_STATS.immuneToTether,
      spoofOwnerHp: IONIOI_SOLDIER_STATS.spoofOwnerHp,
      pendingMovePath: [],
      pendingAction: null,
    });
  }

  return spawned;
}

/**
 * Decrements active Ionioi Hetairoi arena durations at end of turn and removes expired arenas.
 */
export function tickIonioiArenas(
  arenas: ReadonlyArray<IonioiArenaRecord>,
): IonioiArenaRecord[] {
  return arenas
    .map((a) => ({ ...a, turnsRemaining: a.turnsRemaining - 1 }))
    .filter((a) => a.turnsRemaining > 0);
}
