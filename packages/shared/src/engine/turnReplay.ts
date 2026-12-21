import type { GridCoord } from "../types/map.js";
import type {
  ClientTurnReplay,
  TurnReplayActionCue,
  TurnReplayActorKey,
  TurnReplayMoveTrack,
} from "../types/protocol.js";
import type {
  AuthoritativeQueuedActionCue,
  CombatActorKind,
  TurnLogEvent,
} from "./effectRunner.js";

export interface AuthoritativeTurnReplayData {
  turnNumber: number;
  playerMasterPaths: Record<string, GridCoord[]>;
  playerMasterSprinted: Record<string, boolean>;
  playerServantPaths: Record<string, GridCoord[]>;
  playerServantMaterialized: Record<string, boolean>;
  playerServantPresenceConcealed: Record<string, boolean>;
  playerServantRevealed: Record<string, boolean>;
  playerPublicEntityIds: Record<string, string>;
  playerPublicServantIds: Record<string, string>;
  playerEndPos: Record<string, GridCoord>;
  playerEndServantPos: Record<string, GridCoord>;
  npcPathsByEntityId: Record<string, GridCoord[]>;
  events: TurnLogEvent[];
  queuedActionCues: AuthoritativeQueuedActionCue[];
}

export interface BuildPersonalizedTurnReplayParams {
  data: AuthoritativeTurnReplayData | null;
  expectedTurnNumber: number;
  viewerPlayerId: string;
  viewerSleeping: boolean;
  viewerVisibleCivilianIds: ReadonlySet<string>;
  viewerVisibleServantIds: ReadonlySet<string>;
  viewerHasLos: (tile: GridCoord) => boolean;
}

function coordsEqual(a: GridCoord, b: GridCoord): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

function manhattanDist2D(a: GridCoord, b: GridCoord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Deduplicates consecutive identical coords, enforces teleport/layer safety,
 * and returns ONLY the contiguous visible suffix ending at the unit's end position.
 */
export function clipPathToContiguousVisibleTail(
  rawPath: ReadonlyArray<GridCoord>,
  endPos: GridCoord | null,
  isTileVisible: (tile: GridCoord) => boolean,
): GridCoord[] {
  const deduped: GridCoord[] = [];
  for (const pt of rawPath) {
    if (deduped.length === 0 || !coordsEqual(deduped[deduped.length - 1]!, pt)) {
      deduped.push({ x: pt.x, y: pt.y, z: pt.z });
    }
  }
  if (deduped.length < 2) return [];

  if (endPos) {
    const last = deduped[deduped.length - 1]!;
    if (!coordsEqual(last, endPos)) {
      if (endPos.z === last.z && manhattanDist2D(endPos, last) <= 2) {
        deduped.push({ x: endPos.x, y: endPos.y, z: endPos.z });
      } else {
        // Post-move teleport, swap, or knockback jump: never slide through walls
        return [];
      }
    }
  }

  const suffixReversed: GridCoord[] = [];
  let prevKept: GridCoord | null = null;
  for (let i = deduped.length - 1; i >= 0; i--) {
    const curr = deduped[i]!;
    if (!isTileVisible(curr)) break;
    if (prevKept !== null) {
      if (curr.z !== prevKept.z || manhattanDist2D(curr, prevKept) > 2) {
        break;
      }
    }
    suffixReversed.push(curr);
    prevKept = curr;
  }

  if (suffixReversed.length < 2) return [];
  suffixReversed.reverse();
  return suffixReversed;
}

const OVERT_COMBAT_EVENT_KINDS = new Set<TurnLogEvent["kind"]>([
  "ATTACK_HIT",
  "ATTACK_MISS",
  "ATTACK_BYSTANDER",
  "ATTACK_EMPTY",
  "AREA_EMPTY",
  "LINE_EMPTY",
  "TRAP_HIT",
  "REACTION_CHECK",
]);

/**
 * Builds a strictly Fog-of-Knowledge-safe, per-viewer LOS-filtered end-turn replay.
 * Uses only publicEntityId / publicServantId so disguised rival Masters and NPCs are
 * completely indistinguishable.
 */
export function buildPersonalizedTurnReplay({
  data,
  expectedTurnNumber,
  viewerPlayerId,
  viewerSleeping,
  viewerVisibleCivilianIds,
  viewerVisibleServantIds,
  viewerHasLos,
}: BuildPersonalizedTurnReplayParams): ClientTurnReplay | null {
  if (!data || viewerSleeping || data.turnNumber !== expectedTurnNumber) {
    return null;
  }

  const moveTracks: TurnReplayMoveTrack[] = [];

  // Self Master
  const selfMasterClipped = clipPathToContiguousVisibleTail(
    data.playerMasterPaths[viewerPlayerId] ?? [],
    data.playerEndPos[viewerPlayerId] ?? null,
    () => true,
  );
  if (selfMasterClipped.length >= 2) {
    moveTracks.push({
      rigKey: "self_master",
      path: selfMasterClipped,
      ...(data.playerMasterSprinted[viewerPlayerId] ? { sprint: true } : {}),
    });
  }

  // Self Servant
  if (data.playerServantMaterialized[viewerPlayerId]) {
    const selfSrvClipped = clipPathToContiguousVisibleTail(
      data.playerServantPaths[viewerPlayerId] ?? [],
      data.playerEndServantPos[viewerPlayerId] ?? null,
      () => true,
    );
    if (selfSrvClipped.length >= 2) {
      moveTracks.push({
        rigKey: "self_servant",
        path: selfSrvClipped,
      });
    }
  }

  // Visible Rival Masters (strictly keyed by publicEntityId, identical to NPCs)
  for (const [pid, pubId] of Object.entries(data.playerPublicEntityIds)) {
    if (pid === viewerPlayerId || !pubId) continue;
    if (!viewerVisibleCivilianIds.has(pubId)) continue;
    const clipped = clipPathToContiguousVisibleTail(
      data.playerMasterPaths[pid] ?? [],
      data.playerEndPos[pid] ?? null,
      viewerHasLos,
    );
    if (clipped.length >= 2) {
      moveTracks.push({
        rigKey: `civ:${pubId}`,
        path: clipped,
        ...(data.playerMasterSprinted[pid] ? { sprint: true } : {}),
      });
    }
  }

  // Visible Civilian NPCs
  for (const [pubId, npcPath] of Object.entries(data.npcPathsByEntityId)) {
    if (!viewerVisibleCivilianIds.has(pubId) || npcPath.length < 2) continue;
    const clipped = clipPathToContiguousVisibleTail(
      npcPath,
      npcPath[npcPath.length - 1] ?? null,
      viewerHasLos,
    );
    if (clipped.length >= 2) {
      moveTracks.push({
        rigKey: `civ:${pubId}`,
        path: clipped,
      });
    }
  }

  // Visible Rival Servants (strictly keyed by publicServantId)
  for (const [pid, pubSrvId] of Object.entries(data.playerPublicServantIds)) {
    if (pid === viewerPlayerId || !pubSrvId) continue;
    if (!data.playerServantMaterialized[pid]) continue;
    if (!viewerVisibleServantIds.has(pubSrvId)) continue;
    const clipped = clipPathToContiguousVisibleTail(
      data.playerServantPaths[pid] ?? [],
      data.playerEndServantPos[pid] ?? null,
      viewerHasLos,
    );
    if (clipped.length >= 2) {
      moveTracks.push({
        rigKey: `srv:${pubSrvId}`,
        path: clipped,
      });
    }
  }

  const actionCues: TurnReplayActionCue[] = [];
  const seenCueKeys = new Set<string>();

  const pushCue = (cue: TurnReplayActionCue): void => {
    const dedupeKey = `${cue.rigKey}|${cue.phase}|${cue.clip}`;
    if (seenCueKeys.has(dedupeKey)) return;
    seenCueKeys.add(dedupeKey);
    actionCues.push(cue);
  };

  const resolveRigKeyIfVisible = (
    playerId: string | undefined,
    kind: CombatActorKind | undefined,
    pos?: GridCoord,
  ): TurnReplayActorKey | null => {
    if (!playerId || !kind) return null;
    if (playerId === viewerPlayerId) {
      return kind === "MASTER" ? "self_master" : "self_servant";
    }
    if (kind === "MASTER") {
      const pubId = data.playerPublicEntityIds[playerId];
      if (!pubId || !viewerVisibleCivilianIds.has(pubId)) return null;
      if (pos && !viewerHasLos(pos)) return null;
      return `civ:${pubId}`;
    }
    const pubSrvId = data.playerPublicServantIds[playerId];
    if (!pubSrvId || !viewerVisibleServantIds.has(pubSrvId)) return null;
    if (pos && !viewerHasLos(pos)) return null;
    return `srv:${pubSrvId}`;
  };

  // Queued action cues:
  // - Self: always emit (Master & Servant)
  // - Rival Servants: emit only if visible
  // - Rival Masters: NEVER emit covert queued cues (prevents leaking disguised players!)
  for (const q of data.queuedActionCues) {
    if (q.playerId !== viewerPlayerId && q.actorKind === "MASTER") continue;
    const rigKey = resolveRigKeyIfVisible(q.playerId, q.actorKind, q.pos);
    if (!rigKey) continue;
    pushCue({
      rigKey,
      phase: q.phase,
      clip: q.clip,
      ...(q.targetPos ? { facePos: { x: q.targetPos.x, y: q.targetPos.y, z: q.targetPos.z } } : {}),
    });
  }

  // Overt combat / trap / reaction events
  for (const ev of data.events) {
    if (!OVERT_COMBAT_EVENT_KINDS.has(ev.kind)) continue;
    if (ev.actorPlayerId && ev.actorKind) {
      const actorKey = resolveRigKeyIfVisible(ev.actorPlayerId, ev.actorKind, ev.pos);
      if (actorKey) {
        pushCue({
          rigKey: actorKey,
          phase: ev.phase,
          clip: "CAST_SKILL",
          ...(ev.targetPos
            ? { facePos: { x: ev.targetPos.x, y: ev.targetPos.y, z: ev.targetPos.z } }
            : {}),
        });
      }
    }
    const isHitEvent =
      ev.kind === "ATTACK_HIT" ||
      ev.kind === "TRAP_HIT" ||
      (ev.kind === "REACTION_CHECK" && (ev.damage ?? 0) > 0);
    if (isHitEvent && ev.targetPlayerId && ev.targetKind) {
      const targetKey = resolveRigKeyIfVisible(ev.targetPlayerId, ev.targetKind, ev.targetPos);
      if (targetKey) {
        pushCue({
          rigKey: targetKey,
          phase: ev.phase,
          clip: "HIT_REACT",
          ...(ev.pos ? { facePos: { x: ev.pos.x, y: ev.pos.y, z: ev.pos.z } } : {}),
          delaySec: 0.16,
        });
      }
    }
  }

  if (moveTracks.length === 0 && actionCues.length === 0) {
    return null;
  }

  const hasPre = actionCues.some((c) => c.phase === 1 || c.phase === 2);
  const hasPost = actionCues.some((c) => c.phase === 4);
  const maxSteps = moveTracks.reduce((m, t) => Math.max(m, Math.max(0, t.path.length - 1)), 0);
  const durationSec = hasPre && hasPost && maxSteps >= 5 ? 1.55 : 1.35;

  return {
    turnNumber: data.turnNumber,
    durationSec,
    moveTracks,
    actionCues,
  };
}
