import { getNearbyStairDestination, isTileWalkable } from "../data/maps/mvpSector.js";
import type { GridCoord, SectorMapData } from "../types/map.js";
import type {
  PhaseLogEntry,
  TurnResolutionLog,
  TurnTrigger,
} from "../types/protocol.js";
import {
  STAMINA_REGEN_PER_TURN,
  TURNS_PER_DAY,
  computeSprintStaminaCost,
  getAffordableSprintSteps,
  getMasterMoveBudget,
  getTurnTimeInfo,
  type MovementMode,
  type TurnTimeInfo,
} from "./formulas.js";
import { tileKey } from "./visibility.js";

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export interface TurnPlayerInput {
  playerId: string;
  displayName: string;
  masterId: string;
  agi: number;
  pos: GridCoord;
  stamina: number;
  staminaMax: number;
  movementMode: MovementMode;
  pendingMovePath: GridCoord[];
  pendingSprint: boolean;
  pendingStairTarget: GridCoord | null;
}

export interface TurnPlayerResult {
  playerId: string;
  pos: GridCoord;
  stamina: number;
  effectiveSprint: boolean;
  distanceMoved: number;
  collidedWith: string | null;
}

export interface ResolveTurnParams {
  map: SectorMapData;
  turnNumber: number;
  day: number;
  turnInDay: number;
  trigger: TurnTrigger;
  players: TurnPlayerInput[];
  resolvedAt?: number;
}

export interface ResolveTurnOutput {
  results: TurnPlayerResult[];
  nextTurnNumber: number;
  nextDay: number;
  nextTurnInDay: number;
  nextTimeInfo: TurnTimeInfo;
  log: TurnResolutionLog;
}

export interface PathSearchOptions {
  zocTiles?: Set<string>;
  ignoreZoc?: boolean;
  blockedTiles?: ReadonlySet<string>;
}

function getStepMoveCost(from: GridCoord, options?: PathSearchOptions): number {
  if (!options?.zocTiles || options.ignoreZoc || options.zocTiles.size === 0) {
    return 1;
  }
  return options.zocTiles.has(tileKey(from.x, from.y, from.z)) ? 3 : 1;
}

/**
 * Computes total movement cost of `path` starting from `origin`, counting +2 extra movement
 * whenever leaving a Zone of Control (ZoC) tile unless `ignoreZoc` is set.
 */
export function computePathMoveCost(
  origin: GridCoord,
  path: GridCoord[],
  options?: PathSearchOptions,
): number {
  let total = 0;
  let prev = origin;
  for (const step of path) {
    total += getStepMoveCost(prev, options);
    prev = step;
  }
  return total;
}

/**
 * Computes all walkable tiles reachable from `origin` on its current height layer
 * within `maxSteps` movement budget (respecting +2 ZoC leave cost when provided).
 */
export function computeReachableTiles(
  map: SectorMapData,
  origin: GridCoord,
  maxSteps: number,
  options?: PathSearchOptions,
): Map<string, number> {
  const distances = new Map<string, number>();
  const originKey = tileKey(origin.x, origin.y, origin.z);
  distances.set(originKey, 0);

  if (maxSteps <= 0) return distances;

  const buckets: Array<Array<GridCoord>> = Array.from({ length: maxSteps + 1 }, () => []);
  buckets[0].push(origin);

  for (let cost = 0; cost <= maxSteps; cost++) {
    const bucket = buckets[cost];
    for (let i = 0; i < bucket.length; i++) {
      const cur = bucket[i];
      const curKey = tileKey(cur.x, cur.y, cur.z);
      if ((distances.get(curKey) ?? Infinity) < cost) continue;

      const stepCost = getStepMoveCost(cur, options);
      const nextCost = cost + stepCost;
      if (nextCost > maxSteps) continue;

      for (const [dx, dy] of ORTHO_DIRS) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!isTileWalkable(map, nx, ny, origin.z)) continue;
        const key = tileKey(nx, ny, origin.z);
        if (options?.blockedTiles?.has(key)) continue;
        const prevBest = distances.get(key);
        if (prevBest !== undefined && prevBest <= nextCost) continue;

        distances.set(key, nextCost);
        buckets[nextCost].push({ x: nx, y: ny, z: origin.z });
      }
    }
  }

  return distances;
}

/**
 * Finds a lowest-cost orthogonal path on `origin.z` from `origin` to `destination`
 * within `maxSteps` movement budget (respecting ZoC when provided).
 */
export function findShortestPath(
  map: SectorMapData,
  origin: GridCoord,
  destination: GridCoord,
  maxSteps: number,
  options?: PathSearchOptions,
): GridCoord[] | null {
  if (origin.z !== destination.z) return null;
  if (origin.x === destination.x && origin.y === destination.y) return [];
  if (maxSteps <= 0 || !isTileWalkable(map, destination.x, destination.y, origin.z)) {
    return null;
  }
  if (options?.blockedTiles?.has(tileKey(destination.x, destination.y, destination.z))) {
    return null;
  }

  const originKey = tileKey(origin.x, origin.y, origin.z);
  const destKey = tileKey(destination.x, destination.y, destination.z);
  const bestCost = new Map<string, number>([[originKey, 0]]);
  const parent = new Map<string, GridCoord | null>([[originKey, null]]);
  const coordByKey = new Map<string, GridCoord>([[originKey, origin]]);

  const buckets: Array<Array<GridCoord>> = Array.from({ length: maxSteps + 1 }, () => []);
  buckets[0].push(origin);
  let found = false;

  for (let cost = 0; cost <= maxSteps; cost++) {
    const bucket = buckets[cost];
    for (let i = 0; i < bucket.length; i++) {
      const cur = bucket[i];
      const curKey = tileKey(cur.x, cur.y, cur.z);
      if (curKey === destKey) {
        found = true;
        break;
      }
      if ((bestCost.get(curKey) ?? Infinity) < cost) continue;

      const stepCost = getStepMoveCost(cur, options);
      const nextCost = cost + stepCost;
      if (nextCost > maxSteps) continue;

      for (const [dx, dy] of ORTHO_DIRS) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!isTileWalkable(map, nx, ny, origin.z)) continue;

        const nextCoord: GridCoord = { x: nx, y: ny, z: origin.z };
        const key = tileKey(nx, ny, origin.z);
        if (options?.blockedTiles?.has(key)) continue;
        const prevBest = bestCost.get(key);
        if (prevBest !== undefined && prevBest <= nextCost) continue;

        bestCost.set(key, nextCost);
        parent.set(key, cur);
        coordByKey.set(key, nextCoord);
        buckets[nextCost].push(nextCoord);
      }
    }
    if (found) break;
  }

  if (!found && !bestCost.has(destKey)) return null;

  const reversed: GridCoord[] = [];
  let traceKey: string | null = destKey;
  while (traceKey && traceKey !== originKey) {
    const step = coordByKey.get(traceKey);
    if (!step) break;
    reversed.push(step);
    const prev = parent.get(traceKey);
    traceKey = prev ? tileKey(prev.x, prev.y, prev.z) : null;
  }

  return reversed.reverse();
}

/**
 * Validates that every step in `path` is on `origin.z`, orthogonally adjacent to the previous
 * tile, walkable, and within `maxSteps` total movement cost (including ZoC penalties).
 */
export function validateMovePath(
  map: SectorMapData,
  origin: GridCoord,
  path: GridCoord[],
  maxSteps: number,
  options?: PathSearchOptions,
): boolean {
  if (path.length > maxSteps) return false;
  let prev = origin;
  let totalCost = 0;
  for (const step of path) {
    if (step.z !== origin.z) return false;
    const manhattan = Math.abs(step.x - prev.x) + Math.abs(step.y - prev.y);
    if (manhattan !== 1) return false;
    if (!isTileWalkable(map, step.x, step.y, step.z)) return false;
    if (options?.blockedTiles?.has(tileKey(step.x, step.y, step.z))) return false;
    totalCost += getStepMoveCost(prev, options);
    if (totalCost > maxSteps) return false;
    prev = step;
  }
  return true;
}

/**
 * Executes the deterministic 4-phase simultaneous (WEGO) turn resolution pipeline:
 * 1) Reactions & Command Seals
 * 2) Buffs, Utility & Stamina (Sprint deduction or regen)
 * 3) Simultaneous Movement (highest Master AGI wins collisions; shorter move ties second)
 * 4) Attacks, Offensive Skills & Noble Phantasms
 */
export function resolveSimultaneousTurn({
  map,
  turnNumber,
  day,
  turnInDay,
  trigger,
  players,
  resolvedAt = Date.now(),
}: ResolveTurnParams): ResolveTurnOutput {
  const timeInfo = getTurnTimeInfo(turnInDay);

  // Phase 1: Reactions & Command Seals
  const phase1: PhaseLogEntry = {
    phase: 1,
    phaseName: "Reactions & Command Seals",
    summary: "No Command Seals or Reaction skills triggered.",
    details: [],
  };

  // Phase 2: Buffs, Utility & Stamina
  const phase2Details: string[] = [];
  const nextStaminaByPlayer = new Map<string, number>();
  const effectiveSprintByPlayer = new Map<string, boolean>();
  let sprintersCount = 0;

  for (const player of players) {
    const requestedCost =
      player.pendingStairTarget === null
        ? computeSprintStaminaCost(player.pendingMovePath.length, player.movementMode)
        : 0;
    const effectiveSprint =
      player.pendingSprint &&
      requestedCost > 0 &&
      player.stamina >= requestedCost;

    effectiveSprintByPlayer.set(player.playerId, effectiveSprint);

    if (effectiveSprint) {
      const updatedStamina = Math.max(0, player.stamina - requestedCost);
      nextStaminaByPlayer.set(player.playerId, updatedStamina);
      sprintersCount += 1;
      phase2Details.push(
        `${player.displayName} sprinted ${player.pendingMovePath.length}t (-${requestedCost} Sta → ${updatedStamina}/${player.staminaMax}).`,
      );
    } else {
      const updatedStamina = Math.min(
        player.staminaMax,
        player.stamina + STAMINA_REGEN_PER_TURN,
      );
      nextStaminaByPlayer.set(player.playerId, updatedStamina);
      if (updatedStamina > player.stamina) {
        phase2Details.push(
          `${player.displayName} recovered Stamina (+${updatedStamina - player.stamina} → ${updatedStamina}/${player.staminaMax}).`,
        );
      }
    }
  }

  const phase2: PhaseLogEntry = {
    phase: 2,
    phaseName: "Buffs, Utility & Stamina",
    summary:
      sprintersCount > 0
        ? `${sprintersCount} Master(s) sprinted; others regenerated Stamina.`
        : "Standard Stamina regeneration & status upkeep processed.",
    details: phase2Details,
  };

  // Phase 3: Simultaneous Movement with AGI tiebreak
  interface CandidateMove {
    player: TurnPlayerInput;
    fullRoute: GridCoord[];
    distanceMoved: number;
    viaStairs: boolean;
  }

  const candidates: CandidateMove[] = players.map((player) => {
    const effectiveSprint = effectiveSprintByPlayer.get(player.playerId) ?? false;
    const stair = player.pendingStairTarget
      ? getNearbyStairDestination(map, player.pos.x, player.pos.y, player.pos.z)
      : undefined;

    if (
      stair &&
      player.pendingStairTarget &&
      stair.to.x === player.pendingStairTarget.x &&
      stair.to.y === player.pendingStairTarget.y &&
      stair.to.z === player.pendingStairTarget.z
    ) {
      return {
        player,
        fullRoute: [player.pos, stair.to],
        distanceMoved: 1,
        viaStairs: true,
      };
    }

    const maxSteps = effectiveSprint
      ? getAffordableSprintSteps(player.movementMode, player.stamina)
      : getMasterMoveBudget(player.movementMode, false);
    const validPath = validateMovePath(map, player.pos, player.pendingMovePath, maxSteps)
      ? player.pendingMovePath
      : [];

    return {
      player,
      fullRoute: [player.pos, ...validPath],
      distanceMoved: validPath.length,
      viaStairs: false,
    };
  });

  // Highest AGI claims target tiles first; secondary tiebreak favors shorter move distance
  candidates.sort((a, b) => {
    if (b.player.agi !== a.player.agi) return b.player.agi - a.player.agi;
    if (a.distanceMoved !== b.distanceMoved) return a.distanceMoved - b.distanceMoved;
    return a.player.playerId.localeCompare(b.player.playerId);
  });

  const claimedByKey = new Map<string, CandidateMove>();
  const resolvedById = new Map<string, TurnPlayerResult>();
  const phase3Details: string[] = [];
  let collisionCount = 0;

  for (const cand of candidates) {
    const { player, fullRoute, viaStairs } = cand;
    const intendedDest = fullRoute[fullRoute.length - 1];
    let chosenIndex = -1;

    for (let i = fullRoute.length - 1; i >= 0; i--) {
      const step = fullRoute[i];
      const key = tileKey(step.x, step.y, step.z);
      if (!claimedByKey.has(key)) {
        chosenIndex = i;
        break;
      }
    }

    let finalPos: GridCoord;
    let collidedWith: string | null = null;

    if (chosenIndex >= 0) {
      finalPos = fullRoute[chosenIndex];
      if (chosenIndex < fullRoute.length - 1) {
        collisionCount += 1;
        const blocker = claimedByKey.get(
          tileKey(intendedDest.x, intendedDest.y, intendedDest.z),
        );
        collidedWith = blocker ? blocker.player.displayName : "Higher-AGI unit";
        phase3Details.push(
          `Collision at (${intendedDest.x},${intendedDest.y},z=${intendedDest.z}): ${
            blocker
              ? `${blocker.player.displayName} (AGI ${blocker.player.agi})`
              : "Priority unit"
          } held tile; ${player.displayName} (AGI ${player.agi}) stopped at (${finalPos.x},${finalPos.y},z=${finalPos.z}).`,
        );
      } else if (cand.distanceMoved > 0) {
        phase3Details.push(
          viaStairs
            ? `${player.displayName} used stairs to (${finalPos.x},${finalPos.y},z=${finalPos.z}).`
            : `${player.displayName} (${player.movementMode.toLowerCase()}) moved ${cand.distanceMoved}t to (${finalPos.x},${finalPos.y},z=${finalPos.z}).`,
        );
      }
    } else {
      // Fallback: find any adjacent walkable tile on current layer if origin was somehow occupied
      let fallback: GridCoord = player.pos;
      for (const [dx, dy] of ORTHO_DIRS) {
        const nx = player.pos.x + dx;
        const ny = player.pos.y + dy;
        if (!isTileWalkable(map, nx, ny, player.pos.z)) continue;
        if (!claimedByKey.has(tileKey(nx, ny, player.pos.z))) {
          fallback = { x: nx, y: ny, z: player.pos.z };
          break;
        }
      }
      finalPos = fallback;
      collisionCount += 1;
      collidedWith = "Higher-AGI unit";
      phase3Details.push(
        `Displacement at (${player.pos.x},${player.pos.y},z=${player.pos.z}): ${player.displayName} (AGI ${player.agi}) yielded to (${finalPos.x},${finalPos.y},z=${finalPos.z}).`,
      );
    }

    claimedByKey.set(tileKey(finalPos.x, finalPos.y, finalPos.z), cand);
    const actualDistance =
      finalPos.z !== player.pos.z
        ? 1
        : Math.max(0, chosenIndex);

    resolvedById.set(player.playerId, {
      playerId: player.playerId,
      pos: finalPos,
      stamina: nextStaminaByPlayer.get(player.playerId) ?? player.stamina,
      effectiveSprint: effectiveSprintByPlayer.get(player.playerId) ?? false,
      distanceMoved: actualDistance,
      collidedWith,
    });
  }

  const phase3: PhaseLogEntry = {
    phase: 3,
    phaseName: "Simultaneous Movement (AGI Tiebreak)",
    summary:
      collisionCount > 0
        ? `Resolved ${players.length} unit(s) with ${collisionCount} tile collision(s).`
        : phase3Details.length > 0
          ? `Resolved ${phase3Details.length} clean movement(s); 0 collisions.`
          : "All Masters held position.",
    details: phase3Details,
  };

  // Phase 4: Attacks, Offensive Skills & Noble Phantasms
  const phase4: PhaseLogEntry = {
    phase: 4,
    phaseName: "Attacks, Offensive Skills & Noble Phantasms",
    summary: "No offensive skills queued (combat execution unlocks in Subphase 1.5.1).",
    details: [],
  };

  const nextTurnNumber = turnNumber + 1;
  const nextTurnInDay = turnInDay >= TURNS_PER_DAY ? 1 : turnInDay + 1;
  const nextDay = turnInDay >= TURNS_PER_DAY ? day + 1 : day;
  const nextTimeInfo = getTurnTimeInfo(nextTurnInDay);

  const results = players.map((p) => resolvedById.get(p.playerId)!);

  return {
    results,
    nextTurnNumber,
    nextDay,
    nextTurnInDay,
    nextTimeInfo,
    log: {
      turnNumber,
      day,
      turnInDay,
      dayPhase: timeInfo.phase,
      clockText: timeInfo.clockText,
      trigger,
      resolvedAt,
      phases: [phase1, phase2, phase3, phase4],
    },
  };
}
