import * as THREE from "three";
import type {
  ClientTurnReplay,
  GridCoord,
  ServantClass,
  ServantVisualState,
  TurnReplayActionCue,
  TurnReplayMoveTrack,
} from "@hgw/shared";
import { getCitizenVisualProfile, type CitizenVisualProfileInput } from "./civilianSprites.js";
import type { ServantVisualToggles } from "./servantSprites.js";
import {
  createCharacterRigAssetPool,
  createCivilianRig3D,
  createServantRig3D,
  type CharacterRigAssetPool,
  type CharacterRigBones,
  type OverheadBadgeParams,
} from "./characterRig3D.js";

const FLOOR_H = 2.6;

export type RigAnimClip =
  | "IDLE"
  | "WALK"
  | "SPRINT"
  | "INVESTIGATE"
  | "CAST_SKILL"
  | "HIT_REACT"
  | "SLEEP"
  | "DEATHSTRUCK"
  | "CORPSE";

export interface RigEntitySpec {
  key: string;
  kind: "SELF_MASTER" | "SELF_SERVANT" | "ENEMY_SERVANT" | "CIVILIAN";
  entityId: string | null;
  pos: GridCoord;
  desiredClip: RigAnimClip;
  sprintedLastTurn?: boolean;
  ringColor: number;
  overhead: OverheadBadgeParams;
  /** Visual identity signature; rebuilding only happens when this changes. */
  visualSignature: string;
  /** If defined, builds a Civilian/Disguised Master rig from ONLY CitizenVisualProfile. */
  citizenInput?: CitizenVisualProfileInput;
  /** If defined, builds a Servant rig (HIDDEN / CLASS / REVEALED). */
  servantSpec?: {
    servantId?: string;
    servantClass?: ServantClass;
    visualState: ServantVisualState;
    toggles?: ServantVisualToggles;
  };
}

export interface PureAnimState {
  clip: RigAnimClip;
  prevClip: RigAnimClip;
  blendT: number;
  blendDur: number;
  clipTime: number;
  phaseOffset: number;
  lastGridPos: GridCoord;
  posFromX: number;
  posFromY: number;
  posFromZ: number;
  posToX: number;
  posToY: number;
  posToZ: number;
  moveT: number;
  moveDur: number;
  yaw: number;
  targetYaw: number;
}

/** Smooth cubic Hermite interpolation in [0, 1]. */
export function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Wraps an angle difference to (-PI, PI] for shortest-arc yaw turning. */
export function shortestAngleDelta(fromRad: number, toRad: number): number {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** Applies smooth exponential shortest-arc yaw damping. */
export function dampYawAngle(current: number, target: number, dt: number, speed = 14): number {
  const factor = 1 - Math.exp(-Math.max(0, dt) * speed);
  return current + shortestAngleDelta(current, target) * factor;
}

/** Advances cross-fade blend progress by dt seconds. */
export function advanceCrossFade(
  blendT: number,
  blendDur: number,
  dt: number,
): number {
  const dur = Math.max(0.05, blendDur);
  return Math.min(1, blendT + Math.max(0, dt) / dur);
}

/**
 * Computes whether a tile change should smoothly interpolate (WALK/SPRINT)
 * or snap instantaneously (layer change or teleport > 4 Manhattan tiles).
 */
export function planTileTransition(
  prev: GridCoord,
  next: GridCoord,
  sprintedLastTurn: boolean,
): { mode: "NONE" | "INTERPOLATE" | "SNAP"; moveDur: number; moveClip: RigAnimClip | null; targetYaw: number | null } {
  if (prev.x === next.x && prev.y === next.y && prev.z === next.z) {
    return { mode: "NONE", moveDur: 0, moveClip: null, targetYaw: null };
  }
  const manhattan = Math.abs(next.x - prev.x) + Math.abs(next.y - prev.y);
  if (prev.z !== next.z || manhattan > 4) {
    return { mode: "SNAP", moveDur: 0, moveClip: null, targetYaw: null };
  }
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  return {
    mode: "INTERPOLATE",
    moveDur: sprintedLastTurn ? 0.38 : 0.45,
    moveClip: sprintedLastTurn ? "SPRINT" : "WALK",
    targetYaw: Math.atan2(dx, dy),
  };
}

export interface ReplayPhaseWindows {
  preStart: number;
  preEnd: number;
  moveStart: number;
  moveEnd: number;
  postStart: number;
  postEnd: number;
  totalDur: number;
}

/**
 * Computes compact, overlapping replay phase windows for a turn replay
 * so players watch buffs/intel -> multi-tile movement -> combat/hit-reacts in ~0.6s–1.85s.
 */
export function computeReplayPhaseWindows(replay: ClientTurnReplay): ReplayPhaseWindows {
  const hasPre = replay.actionCues.some((c) => c.phase === 1 || c.phase === 2);
  const hasMove = replay.moveTracks.some((t) => t.path.length >= 2);
  const hasPost = replay.actionCues.some((c) => c.phase === 4);
  const maxSteps = replay.moveTracks.reduce(
    (m, t) => Math.max(m, Math.max(0, t.path.length - 1)),
    0,
  );
  const preStart = 0;
  const preEnd = hasPre ? 0.42 : 0;
  const moveStart = hasPre ? 0.22 : 0;
  const moveDur = hasMove ? Math.min(1.15, Math.max(0.52, 0.4 + maxSteps * 0.085)) : 0;
  const moveEnd = moveStart + moveDur;
  const postStart = hasMove ? Math.max(0.15, moveEnd - 0.12) : hasPre ? 0.25 : 0;
  const postEnd = hasPost ? postStart + 0.58 : 0;
  const totalDur = Math.max(0.35, Math.min(1.85, Math.max(preEnd, moveEnd, postEnd)));
  return { preStart, preEnd, moveStart, moveEnd, postStart, postEnd, totalDur };
}

/**
 * Samples a world-space position and forward yaw along a multi-waypoint grid path.
 * Follows corners strictly along the polyline (never cutting diagonally across walls).
 */
export function samplePolylinePosition(
  path: ReadonlyArray<GridCoord>,
  progress01: number,
): { worldX: number; worldY: number; worldZ: number; yaw: number } {
  if (path.length === 0) {
    return { worldX: 0, worldY: 0, worldZ: 0, yaw: 0 };
  }
  if (path.length === 1) {
    const p0 = path[0]!;
    return { worldX: p0.x + 0.5, worldY: p0.z * FLOOR_H, worldZ: p0.y + 0.5, yaw: 0 };
  }
  const p = Math.max(0, Math.min(1, progress01));
  const eased = 0.22 * smoothstep01(p) + 0.78 * p;

  let totalLen = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    totalLen += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (totalLen < 1e-6) {
    const last = path[path.length - 1]!;
    return { worldX: last.x + 0.5, worldY: last.z * FLOOR_H, worldZ: last.y + 0.5, yaw: 0 };
  }

  const targetDist = totalLen * eased;
  let accum = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.y - a.y;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1e-6) continue;
    if (accum + segLen >= targetDist || i === path.length - 2) {
      const localT = Math.max(0, Math.min(1, (targetDist - accum) / segLen));
      return {
        worldX: a.x + 0.5 + dx * localT,
        worldY: (a.z + (b.z - a.z) * localT) * FLOOR_H,
        worldZ: a.y + 0.5 + dz * localT,
        yaw: Math.atan2(dx, dz),
      };
    }
    accum += segLen;
  }

  const last = path[path.length - 1]!;
  const prev = path[path.length - 2]!;
  return {
    worldX: last.x + 0.5,
    worldY: last.z * FLOOR_H,
    worldZ: last.y + 0.5,
    yaw: Math.atan2(last.x - prev.x, last.y - prev.y),
  };
}

interface ActiveTurnReplayState {
  replay: ClientTurnReplay;
  elapsed: number;
  speedMult: number;
  windows: ReplayPhaseWindows;
  moveByKey: Map<string, TurnReplayMoveTrack>;
  cuesByKey: Map<string, TurnReplayActionCue[]>;
}

interface RigInstance {
  key: string;
  bones: CharacterRigBones;
  visualSignature: string;
  overheadKey: string;
  ringColor: number;
  servantId?: string;
  desiredClip: RigAnimClip;
  anim: PureAnimState;
}

// Module-scoped scratch pose buffers (zero GC per frame):
// [hipsY, hipsRotX, torsoX, torsoY, headX, headY, armLX, armRX, foreLX, foreRX, thighLX, thighRX, shinLX, shinRX, capeX, skirtX]
const POSE_LEN = 16;
const scratchA = new Float32Array(POSE_LEN);
const scratchB = new Float32Array(POSE_LEN);

export function evalRigClipPose(
  out: Float32Array,
  clip: RigAnimClip,
  t: number,
  phase: number,
  servantId?: string,
): void {
  evalClipInto(out, clip, t, phase, servantId);
}

function evalClipInto(
  out: Float32Array,
  clip: RigAnimClip,
  t: number,
  phase: number,
  servantId?: string,
): void {
  out.fill(0);
  out[0] = 0.62; // base hips Y

  switch (clip) {
    case "IDLE": {
      const breath = Math.sin(t * 2.2 + phase);
      out[0] = 0.62 + breath * 0.014;
      out[2] = breath * 0.03;
      out[5] = Math.sin(t * 0.65 + phase * 1.7) * 0.14;
      out[6] = 0.08 + breath * 0.04;
      out[7] = -0.08 - breath * 0.04;
      out[8] = -0.14;
      out[9] = -0.14;
      out[14] = 0.08 + Math.sin(t * 2.8 + phase) * 0.06;
      break;
    }
    case "WALK": {
      const w = t * 9.5 + phase;
      const s = Math.sin(w);
      out[0] = 0.62 + Math.abs(Math.cos(w)) * 0.045;
      out[2] = 0.08;
      out[3] = -s * 0.12;
      out[6] = -s * 0.48;
      out[7] = s * 0.48;
      out[8] = -0.25 - Math.max(0, -s) * 0.35;
      out[9] = -0.25 - Math.max(0, s) * 0.35;
      out[10] = s * 0.54;
      out[11] = -s * 0.54;
      out[12] = Math.max(0, -s) * 0.72;
      out[13] = Math.max(0, s) * 0.72;
      out[14] = 0.24 + Math.abs(s) * 0.16;
      out[15] = Math.abs(s) * 0.14;
      break;
    }
    case "SPRINT": {
      const w = t * 15.2 + phase;
      const s = Math.sin(w);
      out[0] = 0.60 + Math.abs(Math.cos(w)) * 0.075;
      out[2] = 0.30;
      out[3] = -s * 0.20;
      out[6] = -s * 0.92;
      out[7] = s * 0.92;
      out[8] = -1.15;
      out[9] = -1.15;
      out[10] = s * 0.90;
      out[11] = -s * 0.90;
      out[12] = Math.max(0, -s) * 1.1;
      out[13] = Math.max(0, s) * 1.1;
      out[14] = 0.55 + Math.abs(s) * 0.25;
      out[15] = 0.28;
      break;
    }
    case "INVESTIGATE": {
      out[0] = 0.59;
      out[2] = 0.24;
      out[4] = 0.18;
      out[5] = Math.sin(t * 2.1) * 0.28;
      out[7] = -0.85;
      out[9] = -0.65;
      break;
    }
    case "CAST_SKILL": {
      // Dramatic looping 1.4s casting cycle: wind-up coil -> explosive forward surge -> recovery
      const w = t * 4.5 + phase * 0.35;
      const surge = Math.sin(w);
      const lift = 0.5 + 0.5 * Math.sin(w - 0.6);
      out[0] = 0.60 + lift * 0.09;
      out[2] = -0.20 + surge * 0.26;
      out[3] = surge * 0.28;
      out[4] = -0.10 - lift * 0.10;
      out[6] = -1.35 - lift * 0.55;
      out[7] = -1.65 - Math.max(0, surge) * 0.55;
      out[8] = -0.55 - lift * 0.25;
      out[9] = -0.35 - Math.max(0, -surge) * 0.45;
      out[10] = -0.18 + surge * 0.18;
      out[11] = 0.18 - surge * 0.18;
      out[12] = lift * 0.24;
      out[14] = 0.48 + lift * 0.34;
      out[15] = 0.22 + lift * 0.16;
      break;
    }
    case "HIT_REACT": {
      // Crisp looping stagger cycle so it visibly flinches & recovers in Preview
      const p = Math.pow(Math.max(0, Math.sin(t * 5.0 + phase * 0.2)), 2);
      out[2] = -0.34 * p;
      out[4] = -0.28 * p;
      out[6] = 0.65 * p;
      out[7] = 0.65 * p;
      out[10] = -0.16 * p;
      out[11] = 0.16 * p;
      break;
    }
    case "SLEEP": {
      out[0] = 0.18;
      out[1] = -0.15;
      out[2] = 0.35 + Math.sin(t * 1.2 + phase) * 0.04;
      out[10] = -1.25;
      out[11] = -1.25;
      out[12] = 1.45;
      out[13] = 1.45;
      break;
    }
    case "DEATHSTRUCK": {
      out[0] = 0.58;
      out[2] = 0.12;
      out[6] = -0.95;
      out[7] = -0.95;
      out[8] = -1.25;
      out[9] = -1.25;
      out[10] = -0.25;
      out[11] = 0.25;
      break;
    }
    case "CORPSE": {
      out[0] = 0.12;
      out[1] = -Math.PI / 2;
      out[6] = 0.35;
      out[7] = -0.42;
      out[10] = 0.08;
      out[11] = -0.12;
      break;
    }
  }

  // Bespoke per-Servant hero animation signatures layered on IDLE/CAST
  if (servantId && clip !== "CORPSE" && clip !== "SLEEP") {
    if (servantId === "gilgamesh") {
      out[0] += 0.16 + Math.sin(t * 2.0 + phase) * 0.04;
      if (clip === "IDLE") {
        out[6] = -0.45;
        out[7] = -0.45;
        out[8] = -1.15;
        out[9] = -1.15;
      }
    } else if (servantId === "gilles") {
      out[0] += 0.08 + Math.sin(t * 1.8 + phase) * 0.05;
      out[2] += 0.22;
    } else if (servantId === "hassan") {
      out[0] -= 0.16;
      out[2] += 0.26;
      out[10] += 0.28;
      out[11] -= 0.28;
    } else if (servantId === "lancelot") {
      const twitch = Math.sin(t * 17.0 + phase) * 0.045;
      out[2] += 0.18;
      out[5] += twitch;
      out[6] += twitch * 1.4;
    } else if (servantId === "bb") {
      out[0] += 0.14 + Math.sin(t * 2.8 + phase) * 0.06;
      out[5] += Math.sin(t * 1.9 + phase) * 0.18;
    } else if (servantId === "iskandar") {
      out[2] -= 0.05;
      out[14] += 0.18 + Math.sin(t * 3.4 + phase) * 0.14;
    }
  }
}

export class CharacterRigManager {
  public readonly rootGroup = new THREE.Group();
  private readonly pool: CharacterRigAssetPool = createCharacterRigAssetPool();
  private readonly rigs = new Map<string, RigInstance>();
  private lastPoseOverride: RigAnimClip | "AUTO" = "AUTO";
  private activeReplay: ActiveTurnReplayState | null = null;
  private lastAutoPlayedTurn = -1;
  private hiddenRigKey: string | null = null;
  private castShadowsEnabled = true;

  public setCastShadowsEnabled(enabled: boolean): void {
    this.castShadowsEnabled = enabled;
    for (const inst of this.rigs.values()) {
      this.applyRigShadowFlag(inst);
    }
  }

  private applyRigShadowFlag(inst: RigInstance): void {
    inst.bones.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.origCastShadow === undefined) {
        obj.userData.origCastShadow = obj.castShadow;
      }
      if (obj.userData.origCastShadow) {
        obj.castShadow = this.castShadowsEnabled;
      }
    });
  }

  /**
   * Hides a specific rig (e.g. controlled Master/Servant in First-Person mode)
   * and excludes its hitbox from raycasting so clicking near your feet hits the ground.
   */
  public setHiddenRigKey(key: string | null): void {
    this.hiddenRigKey = key;
    for (const inst of this.rigs.values()) {
      inst.bones.root.visible = inst.key !== this.hiddenRigKey;
    }
  }

  public getRigWorldPosition(key: string): THREE.Vector3 | null {
    return this.rigs.get(key)?.bones.root.position ?? null;
  }

  public isRigMoving(key: string): boolean {
    if (
      this.activeReplay !== null &&
      this.activeReplay.moveByKey.has(key) &&
      this.activeReplay.elapsed >= this.activeReplay.windows.moveStart &&
      this.activeReplay.elapsed < this.activeReplay.windows.moveEnd
    ) {
      return true;
    }
    return (this.rigs.get(key)?.anim.moveT ?? 1) < 1;
  }

  /**
   * Begins a smooth 30–60 FPS multi-waypoint LOS-filtered end-turn replay.
   * Each turn number auto-plays once unless `options.force` is true (e.g. DevPanel Replay button).
   */
  public startTurnReplay(
    replay: ClientTurnReplay,
    options?: { force?: boolean; speedMult?: number },
  ): boolean {
    if (!options?.force && replay.turnNumber === this.lastAutoPlayedTurn) {
      return false;
    }
    this.lastAutoPlayedTurn = replay.turnNumber;

    const moveByKey = new Map<string, TurnReplayMoveTrack>();
    for (const track of replay.moveTracks) {
      if (track.path.length >= 2) {
        moveByKey.set(track.rigKey, track);
      }
    }
    const cuesByKey = new Map<string, TurnReplayActionCue[]>();
    for (const cue of replay.actionCues) {
      const list = cuesByKey.get(cue.rigKey);
      if (list) list.push(cue);
      else cuesByKey.set(cue.rigKey, [cue]);
    }

    if (moveByKey.size === 0 && cuesByKey.size === 0) {
      this.activeReplay = null;
      return false;
    }

    const windows = computeReplayPhaseWindows(replay);
    this.activeReplay = {
      replay,
      elapsed: 0,
      speedMult: Math.max(0.25, Math.min(2, options?.speedMult ?? 1)),
      windows,
      moveByKey,
      cuesByKey,
    };

    for (const [key, track] of moveByKey.entries()) {
      const inst = this.rigs.get(key);
      if (!inst) continue;
      const startSample = samplePolylinePosition(track.path, 0);
      inst.bones.root.position.set(startSample.worldX, startSample.worldY, startSample.worldZ);
      inst.anim.yaw = startSample.yaw;
      inst.anim.targetYaw = startSample.yaw;
      inst.anim.moveT = 1;
    }
    return true;
  }

  public isReplayActive(): boolean {
    return this.activeReplay !== null;
  }

  public reconcile(specs: ReadonlyArray<RigEntitySpec>): void {
    const seen = new Set<string>();

    for (const spec of specs) {
      seen.add(spec.key);
      const overheadKey = `${spec.overhead.topLabel ?? ""}|${spec.overhead.topColor ?? ""}|${spec.overhead.hp ?? ""}|${spec.overhead.hpMax ?? ""}|${spec.overhead.shield ?? ""}`;
      let inst = this.rigs.get(spec.key);

      if (inst && inst.visualSignature !== spec.visualSignature) {
        this.disposeRig(inst);
        inst = undefined;
      }

      if (!inst) {
        const bones = spec.servantSpec
          ? createServantRig3D(
              {
                servantId: spec.servantSpec.servantId,
                servantClass: spec.servantSpec.servantClass,
                visualState: spec.servantSpec.visualState,
                toggles: spec.servantSpec.toggles,
                ringColor: spec.ringColor,
              },
              this.pool,
            )
          : createCivilianRig3D(
              getCitizenVisualProfile(spec.citizenInput ?? {}),
              spec.ringColor,
              this.pool,
            );

        const worldX = spec.pos.x + 0.5;
        const worldY = spec.pos.z * FLOOR_H;
        const worldZ = spec.pos.y + 0.5;
        bones.root.position.set(worldX, worldY, worldZ);

        const tex = this.pool.createOverheadTexture(spec.overhead);
        bones.overheadSprite.material.map = tex;
        bones.overheadSprite.material.needsUpdate = true;

        inst = {
          key: spec.key,
          bones,
          visualSignature: spec.visualSignature,
          overheadKey,
          ringColor: spec.ringColor,
          servantId:
            spec.servantSpec?.visualState === "REVEALED" ? spec.servantSpec.servantId : undefined,
          desiredClip: spec.desiredClip,
          anim: {
            clip: spec.desiredClip,
            prevClip: spec.desiredClip,
            blendT: 1,
            blendDur: 0.18,
            clipTime: 0,
            phaseOffset: ((spec.pos.x * 13 + spec.pos.y * 7) % 16) * 0.4,
            lastGridPos: { ...spec.pos },
            posFromX: worldX,
            posFromY: worldY,
            posFromZ: worldZ,
            posToX: worldX,
            posToY: worldY,
            posToZ: worldZ,
            moveT: 1,
            moveDur: 0.45,
            yaw: 0,
            targetYaw: 0,
          },
        };
        this.rootGroup.add(bones.root);
        this.rigs.set(spec.key, inst);
        this.applyRigShadowFlag(inst);
      } else {
        // Update ring color if changed
        if (inst.ringColor !== spec.ringColor) {
          (inst.bones.groundRing.material as THREE.MeshBasicMaterial).color.setHex(spec.ringColor);
          inst.ringColor = spec.ringColor;
        }
        // Update overhead badge texture only when content changes
        if (inst.overheadKey !== overheadKey) {
          const oldMap = inst.bones.overheadSprite.material.map;
          const nextMap = this.pool.createOverheadTexture(spec.overhead);
          inst.bones.overheadSprite.material.map = nextMap;
          inst.bones.overheadSprite.material.needsUpdate = true;
          if (oldMap && !oldMap.userData?.pooled) {
            oldMap.dispose();
          }
          inst.overheadKey = overheadKey;
        }

        inst.desiredClip = spec.desiredClip;

        // Check tile movement transition
        const tr = planTileTransition(
          inst.anim.lastGridPos,
          spec.pos,
          Boolean(spec.sprintedLastTurn),
        );
        const destX = spec.pos.x + 0.5;
        const destY = spec.pos.z * FLOOR_H;
        const destZ = spec.pos.y + 0.5;
        const holdForActiveReplay = this.activeReplay !== null && tr.mode === "NONE";
        if (!holdForActiveReplay) {
          if (tr.mode === "SNAP") {
            inst.bones.root.position.set(destX, destY, destZ);
            inst.anim.posFromX = destX;
            inst.anim.posFromY = destY;
            inst.anim.posFromZ = destZ;
            inst.anim.posToX = destX;
            inst.anim.posToY = destY;
            inst.anim.posToZ = destZ;
            inst.anim.moveT = 1;
          } else if (tr.mode === "INTERPOLATE") {
            inst.anim.posFromX = inst.bones.root.position.x;
            inst.anim.posFromY = inst.bones.root.position.y;
            inst.anim.posFromZ = inst.bones.root.position.z;
            inst.anim.posToX = destX;
            inst.anim.posToY = destY;
            inst.anim.posToZ = destZ;
            inst.anim.moveT = 0;
            inst.anim.moveDur = tr.moveDur;
            if (tr.targetYaw !== null) inst.anim.targetYaw = tr.targetYaw;
            if (tr.moveClip && inst.anim.clip !== tr.moveClip) {
              inst.anim.prevClip = inst.anim.clip;
              inst.anim.clip = tr.moveClip;
              inst.anim.blendT = 0;
              inst.anim.blendDur = 0.14;
            }
          }
          inst.anim.lastGridPos = { ...spec.pos };

          // Update steady-state clip when not actively interpolating a step
          if (inst.anim.moveT >= 1 && inst.anim.clip !== spec.desiredClip) {
            inst.anim.prevClip = inst.anim.clip;
            inst.anim.clip = spec.desiredClip;
            inst.anim.blendT = 0;
            inst.anim.blendDur =
              spec.desiredClip === "SPRINT" || spec.desiredClip === "HIT_REACT" ? 0.14 : 0.2;
          }
        }
      }

      // Always keep authoritative hitProxy metadata synced immediately
      inst.bones.root.visible = inst.key !== this.hiddenRigKey;
      inst.bones.hitProxy.userData = {
        kind: spec.kind,
        entityId: spec.entityId,
        pos: { ...spec.pos },
      };
    }

    for (const [key, inst] of this.rigs.entries()) {
      if (!seen.has(key)) {
        this.disposeRig(inst);
        this.rigs.delete(key);
      }
    }
  }

  public getHitTargets(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const inst of this.rigs.values()) {
      if (inst.key === this.hiddenRigKey) continue;
      out.push(inst.bones.hitProxy);
    }
    return out;
  }

  public updateFrame(
    elapsed: number,
    dt: number,
    cameraPos: THREE.Vector3,
    frameCount: number,
    poseOverride?: RigAnimClip | "AUTO",
    lodDistance = 26,
    farFrameSkip = 2,
  ): void {
    const activeOverride = poseOverride ?? "AUTO";
    const overrideChanged = activeOverride !== this.lastPoseOverride;
    this.lastPoseOverride = activeOverride;
    const replay = this.activeReplay;
    const lodDistSq = lodDistance * lodDistance;
    let rt = 0;
    if (replay) {
      replay.elapsed += dt * replay.speedMult;
      rt = replay.elapsed;
    }
    let idx = 0;
    for (const inst of this.rigs.values()) {
      idx += 1;
      const a = inst.anim;
      const root = inst.bones.root;
      if (overrideChanged) {
        a.clipTime = 0;
      }

      const replayTrack = replay ? replay.moveByKey.get(inst.key) : undefined;
      const replayCues = replay ? replay.cuesByKey.get(inst.key) : undefined;
      const isReplayingUnit = Boolean(replayTrack || replayCues);

      // Update position even when hidden (keeps First-Person self-rig anchor moving!)
      if (!root.visible && !isReplayingUnit && a.moveT >= 1) {
        continue;
      }

      if (replay && replayTrack) {
        const w = replay.windows;
        if (rt <= w.moveStart) {
          const s0 = samplePolylinePosition(replayTrack.path, 0);
          root.position.set(s0.worldX, s0.worldY, s0.worldZ);
          a.targetYaw = s0.yaw;
        } else if (rt < w.moveEnd) {
          const moveProg = (rt - w.moveStart) / Math.max(0.05, w.moveEnd - w.moveStart);
          const s = samplePolylinePosition(replayTrack.path, moveProg);
          root.position.set(s.worldX, s.worldY, s.worldZ);
          a.targetYaw = s.yaw;
        } else {
          const sEnd = samplePolylinePosition(replayTrack.path, 1);
          root.position.set(sEnd.worldX, sEnd.worldY, sEnd.worldZ);
        }
      } else if (a.moveT < 1) {
        // Fallback single-step interpolation when no turnReplay track exists
        a.moveT = Math.min(1, a.moveT + dt / Math.max(0.05, a.moveDur));
        const u = smoothstep01(a.moveT);
        root.position.set(
          a.posFromX + (a.posToX - a.posFromX) * u,
          a.posFromY + (a.posToY - a.posFromY) * u,
          a.posFromZ + (a.posToZ - a.posFromZ) * u,
        );
        if (a.moveT >= 1 && (a.clip === "WALK" || a.clip === "SPRINT")) {
          a.prevClip = a.clip;
          a.clip = "IDLE";
          a.blendT = 0;
          a.blendDur = 0.2;
        }
      }

      if (replay && isReplayingUnit && activeOverride === "AUTO") {
        const w = replay.windows;
        let matchedCue: TurnReplayActionCue | undefined;
        if (replayCues) {
          for (const cue of replayCues) {
            const delay = cue.delaySec ?? 0;
            const winStart =
              cue.phase === 1 || cue.phase === 2
                ? w.preStart + delay
                : cue.phase === 3
                  ? w.moveStart + delay
                  : w.postStart + delay;
            const winEnd =
              cue.phase === 1 || cue.phase === 2
                ? w.preEnd
                : cue.phase === 3
                  ? w.moveEnd
                  : w.postEnd;
            if (rt >= winStart && rt <= winEnd) {
              matchedCue = cue;
              break;
            }
          }
        }
        let nextClip: RigAnimClip;
        if (matchedCue) {
          nextClip = matchedCue.clip;
          if (matchedCue.facePos) {
            const fdx = matchedCue.facePos.x + 0.5 - root.position.x;
            const fdz = matchedCue.facePos.y + 0.5 - root.position.z;
            if (fdx * fdx + fdz * fdz > 0.01) {
              a.targetYaw = Math.atan2(fdx, fdz);
            }
          }
        } else if (replayTrack && rt >= w.moveStart && rt < w.moveEnd) {
          nextClip = replayTrack.sprint ? "SPRINT" : "WALK";
        } else {
          // Keep fatal victims standing briefly until Phase 4 HIT_REACT completes
          nextClip = inst.desiredClip === "CORPSE" ? "IDLE" : inst.desiredClip;
        }
        if (a.clip !== nextClip) {
          a.prevClip = a.clip;
          a.clip = nextClip;
          a.blendT = 0;
          a.blendDur = nextClip === "HIT_REACT" || nextClip === "CAST_SKILL" ? 0.1 : 0.16;
          if (nextClip === "CAST_SKILL" || nextClip === "HIT_REACT" || nextClip === "INVESTIGATE") {
            a.clipTime = 0;
          }
        }
      }

      // Smooth shortest-arc yaw rotation (skip exp() when already aligned)
      if (Math.abs(shortestAngleDelta(a.yaw, a.targetYaw)) > 1e-4) {
        a.yaw = dampYawAngle(a.yaw, a.targetYaw, dt, isReplayingUnit ? 20 : 14);
        root.rotation.y = a.yaw;
      }

      // Skip bone animation math for hidden rigs (e.g. First-Person self rig)
      if (!root.visible) {
        continue;
      }

      // Freeze settled CORPSE rigs to save CPU
      if (
        !isReplayingUnit &&
        (!poseOverride || poseOverride === "AUTO") &&
        a.clip === "CORPSE" &&
        a.blendT >= 1 &&
        a.moveT >= 1
      ) {
        continue;
      }

      // Distance-based LOD throttle (bypassed during active replay for smooth 60 FPS)
      if (!isReplayingUnit && farFrameSkip > 1) {
        const dx = root.position.x - cameraPos.x;
        const dz = root.position.z - cameraPos.z;
        if (dx * dx + dz * dz > lodDistSq && (frameCount + idx) % farFrameSkip !== 0) {
          continue;
        }
      }

      a.clipTime += dt;
      a.blendT = advanceCrossFade(a.blendT, a.blendDur, dt);
      const blendU = smoothstep01(a.blendT);

      const targetClip =
        poseOverride && poseOverride !== "AUTO" ? poseOverride : a.clip;
      const fromClip =
        poseOverride && poseOverride !== "AUTO" ? poseOverride : a.prevClip;

      const b = inst.bones;
      if (blendU >= 0.999 || fromClip === targetClip) {
        // Single-clip fast path (skips 2nd trig pass & lerp ~98% of frames)
        evalClipInto(scratchB, targetClip, a.clipTime, a.phaseOffset, inst.servantId);
        b.hips.position.y = scratchB[0];
        b.hips.rotation.x = scratchB[1];
        b.torso.rotation.x = scratchB[2];
        b.torso.rotation.y = scratchB[3];
        b.head.rotation.x = scratchB[4];
        b.head.rotation.y = scratchB[5];
        b.armL.rotation.x = scratchB[6];
        b.armR.rotation.x = scratchB[7];
        b.forearmL.rotation.x = scratchB[8];
        b.forearmR.rotation.x = scratchB[9];
        b.thighL.rotation.x = scratchB[10];
        b.thighR.rotation.x = scratchB[11];
        b.shinL.rotation.x = scratchB[12];
        b.shinR.rotation.x = scratchB[13];
        if (b.cape) b.cape.rotation.x = scratchB[14];
        if (b.skirt) b.skirt.rotation.x = scratchB[15];
      } else {
        evalClipInto(scratchA, fromClip, a.clipTime, a.phaseOffset, inst.servantId);
        evalClipInto(scratchB, targetClip, a.clipTime, a.phaseOffset, inst.servantId);

        b.hips.position.y = scratchA[0] + (scratchB[0] - scratchA[0]) * blendU;
        b.hips.rotation.x = scratchA[1] + (scratchB[1] - scratchA[1]) * blendU;
        b.torso.rotation.x = scratchA[2] + (scratchB[2] - scratchA[2]) * blendU;
        b.torso.rotation.y = scratchA[3] + (scratchB[3] - scratchA[3]) * blendU;
        b.head.rotation.x = scratchA[4] + (scratchB[4] - scratchA[4]) * blendU;
        b.head.rotation.y = scratchA[5] + (scratchB[5] - scratchA[5]) * blendU;
        b.armL.rotation.x = scratchA[6] + (scratchB[6] - scratchA[6]) * blendU;
        b.armR.rotation.x = scratchA[7] + (scratchB[7] - scratchA[7]) * blendU;
        b.forearmL.rotation.x = scratchA[8] + (scratchB[8] - scratchA[8]) * blendU;
        b.forearmR.rotation.x = scratchA[9] + (scratchB[9] - scratchA[9]) * blendU;
        b.thighL.rotation.x = scratchA[10] + (scratchB[10] - scratchA[10]) * blendU;
        b.thighR.rotation.x = scratchA[11] + (scratchB[11] - scratchA[11]) * blendU;
        b.shinL.rotation.x = scratchA[12] + (scratchB[12] - scratchA[12]) * blendU;
        b.shinR.rotation.x = scratchA[13] + (scratchB[13] - scratchA[13]) * blendU;
        if (b.cape) {
          b.cape.rotation.x = scratchA[14] + (scratchB[14] - scratchA[14]) * blendU;
        }
        if (b.skirt) {
          b.skirt.rotation.x = scratchA[15] + (scratchB[15] - scratchA[15]) * blendU;
        }
      }

      // Spin & pulse orbiting Servant fxAnchor (Gate of Babylon, Prelati's Spellbook, BB cyber ring, Lancelot miasma)
      if (b.fxAnchor && inst.servantId) {
        if (targetClip === "CAST_SKILL") {
          const pulse = 1.0 + 0.24 * (0.5 + 0.5 * Math.sin(a.clipTime * 7.2 + a.phaseOffset));
          b.fxAnchor.scale.setScalar(pulse);
        } else {
          b.fxAnchor.scale.setScalar(1.0);
        }
        if (inst.servantId === "gilgamesh") {
          b.fxAnchor.rotation.y = Math.sin(elapsed * 0.9 + a.phaseOffset) * 0.25;
        } else if (inst.servantId === "bb" || inst.servantId === "gilles" || inst.servantId === "lancelot") {
          b.fxAnchor.rotation.y = elapsed * (targetClip === "CAST_SKILL" ? 3.2 : 1.4) + a.phaseOffset;
        }
      }
    }

    // Finalize completed replay: snap cleanly to authoritative final positions & settle clips
    if (replay && rt >= replay.windows.totalDur) {
      for (const inst of this.rigs.values()) {
        if (replay.moveByKey.has(inst.key)) {
          inst.bones.root.position.set(
            inst.anim.lastGridPos.x + 0.5,
            inst.anim.lastGridPos.z * FLOOR_H,
            inst.anim.lastGridPos.y + 0.5,
          );
          inst.anim.moveT = 1;
        }
        if (inst.anim.clip !== inst.desiredClip) {
          inst.anim.prevClip = inst.anim.clip;
          inst.anim.clip = inst.desiredClip;
          inst.anim.blendT = 0;
          inst.anim.blendDur = 0.2;
        }
      }
      this.activeReplay = null;
    }
  }

  private disposeRig(inst: RigInstance): void {
    this.rootGroup.remove(inst.bones.root);
    inst.bones.root.traverse((obj) => {
      const meshOrSprite = obj as THREE.Mesh | THREE.Sprite;
      if (
        "geometry" in meshOrSprite &&
        meshOrSprite.geometry &&
        !meshOrSprite.geometry.userData?.pooled
      ) {
        meshOrSprite.geometry.dispose();
      }
      const mat = meshOrSprite.material;
      if (!mat) return;
      const list = Array.isArray(mat) ? mat : [mat];
      for (const m of list) {
        if ("map" in m && m.map instanceof THREE.Texture && !m.map.userData?.pooled) {
          m.map.dispose();
        }
        if (!m.userData?.pooled) {
          m.dispose();
        }
      }
    });
  }

  public dispose(): void {
    for (const inst of this.rigs.values()) {
      this.disposeRig(inst);
    }
    this.rigs.clear();
    this.pool.dispose();
  }
}
