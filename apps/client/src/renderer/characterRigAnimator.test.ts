import { describe, expect, it } from "vitest";
import {
  advanceCrossFade,
  computeReplayPhaseWindows,
  dampYawAngle,
  evalRigClipPose,
  planTileTransition,
  samplePolylinePosition,
  shortestAngleDelta,
  smoothstep01,
} from "./characterRigAnimator.js";
import { getCitizenVisualProfile } from "./civilianSprites.js";
import { RIG_BASE_HEIGHT_CIVILIAN } from "./characterRig3D.js";

describe("Character Rig Animator & Fog-of-Knowledge Parity", () => {
  it("computes smoothstep easing strictly clamped within [0, 1]", () => {
    expect(smoothstep01(-0.5)).toBe(0);
    expect(smoothstep01(0)).toBe(0);
    expect(smoothstep01(0.5)).toBe(0.5);
    expect(smoothstep01(1)).toBe(1);
    expect(smoothstep01(2)).toBe(1);
  });

  it("wraps yaw angles cleanly along the shortest arc across ±PI", () => {
    const delta = shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1);
    expect(delta).toBeCloseTo(0.2, 4);

    const damped = dampYawAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.05, 14);
    expect(damped).toBeGreaterThan(Math.PI - 0.1);
  });

  it("advances cross-fade blend progress deterministically to 1.0", () => {
    expect(advanceCrossFade(0, 0.2, 0.1)).toBeCloseTo(0.5, 4);
    expect(advanceCrossFade(0.8, 0.2, 0.1)).toBe(1);
  });

  it("interpolates nearby WEGO steps (WALK/SPRINT) and snaps on teleports or layer changes", () => {
    const idleStep = planTileTransition({ x: 10, y: 10, z: 0 }, { x: 10, y: 10, z: 0 }, false);
    expect(idleStep.mode).toBe("NONE");

    const walkStep = planTileTransition({ x: 10, y: 10, z: 0 }, { x: 12, y: 10, z: 0 }, false);
    expect(walkStep.mode).toBe("INTERPOLATE");
    expect(walkStep.moveClip).toBe("WALK");
    expect(walkStep.moveDur).toBe(0.45);
    expect(walkStep.targetYaw).toBeCloseTo(Math.PI / 2, 4);

    const sprintStep = planTileTransition({ x: 10, y: 10, z: 0 }, { x: 10, y: 13, z: 0 }, true);
    expect(sprintStep.mode).toBe("INTERPOLATE");
    expect(sprintStep.moveClip).toBe("SPRINT");
    expect(sprintStep.moveDur).toBe(0.38);
    expect(sprintStep.targetYaw).toBeCloseTo(0, 4);

    const teleportStep = planTileTransition({ x: 10, y: 10, z: 0 }, { x: 25, y: 10, z: 0 }, false);
    expect(teleportStep.mode).toBe("SNAP");

    const layerStep = planTileTransition({ x: 10, y: 10, z: 0 }, { x: 10, y: 10, z: -1 }, false);
    expect(layerStep.mode).toBe("SNAP");
  });

  it("maintains strict Fog-of-Knowledge parity between Civilian NPCs and Disguised Masters", () => {
    const npc = getCitizenVisualProfile({
      appearanceId: "civ_07",
      citizenId: "ent_public_07",
    });
    const disguisedMaster = getCitizenVisualProfile({
      appearanceId: "civ_07",
      citizenId: "ent_public_07",
      isPlayerDisguise: true,
      masterId: "kiritsugu",
    });
    expect(disguisedMaster.hairStyle).toBe(npc.hairStyle);
    expect(disguisedMaster.outfitStyle).toBe(npc.outfitStyle);
    expect(disguisedMaster.hatStyle).toBe(npc.hatStyle);
    expect(disguisedMaster.coatColor).toBe(npc.coatColor);
    expect(RIG_BASE_HEIGHT_CIVILIAN).toBe(1.6);
  });

  it("loops CAST_SKILL and HIT_REACT continuously without freezing at t=5s or t=12s", () => {
    const out5 = new Float32Array(16);
    const out12 = new Float32Array(16);
    evalRigClipPose(out5, "CAST_SKILL", 5.0, 0, "artoria");
    evalRigClipPose(out12, "CAST_SKILL", 12.0, 0, "artoria");
    // Arms should remain raised dynamically (large negative X rotation) well past initial 1.4s cycle
    expect(Math.abs(out5[6])).toBeGreaterThan(1.0);
    expect(Math.abs(out5[7])).toBeGreaterThan(1.0);
    expect(Math.abs(out12[6])).toBeGreaterThan(1.0);
    expect(Math.abs(out12[7])).toBeGreaterThan(1.0);

    evalRigClipPose(out5, "HIT_REACT", 0.3, 0);
    expect(Math.abs(out5[2])).toBeGreaterThan(0.15);
  });

  it("samples multi-waypoint L-turn polylines strictly along corners and updates yaw", () => {
    const lTurn = [
      { x: 0, y: 0, z: 0 as const },
      { x: 4, y: 0, z: 0 as const },
      { x: 4, y: 4, z: 0 as const },
    ];
    const start = samplePolylinePosition(lTurn, 0);
    expect(start.worldX).toBeCloseTo(0.5, 4);
    expect(start.worldZ).toBeCloseTo(0.5, 4);
    expect(start.yaw).toBeCloseTo(Math.PI / 2, 4);

    // At midpoint (0.5), eased = 0.5 -> right at the corner (4.5, 0.5), NOT cutting diagonally to (2.5, 2.5)!
    const mid = samplePolylinePosition(lTurn, 0.5);
    expect(mid.worldX).toBeCloseTo(4.5, 2);
    expect(mid.worldZ).toBeCloseTo(0.5, 2);

    const late = samplePolylinePosition(lTurn, 0.8);
    expect(late.worldX).toBeCloseTo(4.5, 2);
    expect(late.worldZ).toBeGreaterThan(2.0);
    expect(late.yaw).toBeCloseTo(0, 4);

    const end = samplePolylinePosition(lTurn, 1);
    expect(end.worldX).toBeCloseTo(4.5, 4);
    expect(end.worldZ).toBeCloseTo(4.5, 4);
  });

  it("computes compact replay phase windows capped at 1.85s and skips unused phases", () => {
    const moveOnly = computeReplayPhaseWindows({
      turnNumber: 1,
      durationSec: 1.35,
      moveTracks: [
        {
          rigKey: "self_master",
          path: [
            { x: 0, y: 0, z: 0 },
            { x: 1, y: 0, z: 0 },
            { x: 2, y: 0, z: 0 },
          ],
        },
      ],
      actionCues: [],
    });
    expect(moveOnly.preEnd).toBe(0);
    expect(moveOnly.postEnd).toBe(0);
    expect(moveOnly.totalDur).toBeGreaterThan(0.4);
    expect(moveOnly.totalDur).toBeLessThanOrEqual(1.85);

    const fullTurn = computeReplayPhaseWindows({
      turnNumber: 2,
      durationSec: 1.55,
      moveTracks: [
        {
          rigKey: "self_master",
          path: Array.from({ length: 12 }, (_, i) => ({ x: i, y: 0, z: 0 as const })),
        },
      ],
      actionCues: [
        { rigKey: "self_master", phase: 2, clip: "INVESTIGATE" },
        { rigKey: "self_servant", phase: 4, clip: "CAST_SKILL" },
      ],
    });
    expect(fullTurn.preEnd).toBeGreaterThan(0);
    expect(fullTurn.postEnd).toBeGreaterThan(fullTurn.moveEnd);
    expect(fullTurn.totalDur).toBeLessThanOrEqual(1.85);
  });
});
