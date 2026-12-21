import { describe, expect, it } from "vitest";
import {
  FP_EYE_HEIGHT_MASTER,
  FP_EYE_HEIGHT_SERVANT,
  FP_EYE_HEIGHT_SUMMON,
  FP_EYE_HEIGHT_SWARM,
  FP_MAX_FOV,
  FP_MAX_PITCH,
  FP_MIN_FOV,
  FP_MIN_PITCH,
  applyFirstPersonLookDrag,
  clampFpFov,
  clampFpPitch,
  computeFirstPersonLookTarget,
  getFirstPersonEyeHeight,
  isFirstPersonRayHitValid,
} from "./firstPersonCamera.js";

describe("First-Person Camera Math", () => {
  it("clamps pitch and FOV strictly within configured bounds", () => {
    expect(clampFpPitch(-5)).toBe(FP_MIN_PITCH);
    expect(clampFpPitch(5)).toBe(FP_MAX_PITCH);
    expect(clampFpPitch(0)).toBe(0);

    expect(clampFpFov(10)).toBe(FP_MIN_FOV);
    expect(clampFpFov(120)).toBe(FP_MAX_FOV);
    expect(clampFpFov(68)).toBe(68);
  });

  it("returns appropriate eye heights for each controlled actor kind", () => {
    expect(getFirstPersonEyeHeight("MASTER")).toBe(FP_EYE_HEIGHT_MASTER);
    expect(getFirstPersonEyeHeight("SERVANT")).toBe(FP_EYE_HEIGHT_SERVANT);
    expect(getFirstPersonEyeHeight("SUMMON")).toBe(FP_EYE_HEIGHT_SUMMON);
    expect(getFirstPersonEyeHeight("SWARM")).toBe(FP_EYE_HEIGHT_SWARM);
  });

  it("computes look targets aligned with tactical yaw forward convention", () => {
    // yaw = 0 looks North (-Z)
    const north = computeFirstPersonLookTarget(5, 1.5, 5, 0, 0, 10);
    expect(north.x).toBeCloseTo(5, 4);
    expect(north.y).toBeCloseTo(1.5, 4);
    expect(north.z).toBeCloseTo(-5, 4);

    // yaw = -PI/2 looks East (+X)
    const east = computeFirstPersonLookTarget(5, 1.5, 5, -Math.PI / 2, 0, 10);
    expect(east.x).toBeCloseTo(15, 4);
    expect(east.y).toBeCloseTo(1.5, 4);
    expect(east.z).toBeCloseTo(5, 4);

    // negative pitch looks downward toward street tiles
    const down = computeFirstPersonLookTarget(5, 1.5, 5, 0, -0.5, 10);
    expect(down.y).toBeLessThan(1.5);
  });

  it("turns right on +dx and looks down on +dy while clamping pitch", () => {
    const dragged = applyFirstPersonLookDrag(0, 0, 100, 100);
    expect(dragged.yaw).toBeLessThan(0);
    expect(dragged.pitch).toBeLessThan(0);

    const clampedDown = applyFirstPersonLookDrag(0, FP_MIN_PITCH, 0, 5000);
    expect(clampedDown.pitch).toBe(FP_MIN_PITCH);

    const clampedUp = applyFirstPersonLookDrag(0, FP_MAX_PITCH, 0, -5000);
    expect(clampedUp.pitch).toBe(FP_MAX_PITCH);
  });

  it("accepts nearby ground & elevated rooftop ray hits and rejects distant horizon hits", () => {
    expect(isFirstPersonRayHitValid(10, 1.5, 10, 16, 0, 14)).toBe(true);
    expect(isFirstPersonRayHitValid(10, 1.5, 10, 13, 5.2, 12)).toBe(true);
    expect(isFirstPersonRayHitValid(10, 1.5, 10, 99, 0, 10)).toBe(false);
  });
});
