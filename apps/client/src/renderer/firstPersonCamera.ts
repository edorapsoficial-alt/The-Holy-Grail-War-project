export type CameraViewMode = "TACTICAL" | "FIRST_PERSON";

export const TACTICAL_CAMERA_FOV = 34;
export const TACTICAL_CAMERA_NEAR = 0.5;

export const FP_DEFAULT_FOV = 68;
export const FP_MIN_FOV = 48;
export const FP_MAX_FOV = 84;
export const FP_CAMERA_NEAR = 0.12;

export const FP_MIN_PITCH = -1.18;
export const FP_MAX_PITCH = 0.72;
export const FP_DEFAULT_PITCH = -0.22;

export const FP_MAX_GROUND_RAY_DIST = 32;

export const FP_EYE_HEIGHT_MASTER = 1.48;
export const FP_EYE_HEIGHT_SERVANT = 1.68;
export const FP_EYE_HEIGHT_SUMMON = 1.45;
export const FP_EYE_HEIGHT_SWARM = 1.2;

export function clampFpPitch(pitch: number): number {
  return Math.max(FP_MIN_PITCH, Math.min(FP_MAX_PITCH, pitch));
}

export function clampFpFov(fov: number): number {
  return Math.max(FP_MIN_FOV, Math.min(FP_MAX_FOV, fov));
}

export function getFirstPersonEyeHeight(
  actor: "MASTER" | "SERVANT" | "SWARM" | "SUMMON",
): number {
  switch (actor) {
    case "SERVANT":
      return FP_EYE_HEIGHT_SERVANT;
    case "SUMMON":
      return FP_EYE_HEIGHT_SUMMON;
    case "SWARM":
      return FP_EYE_HEIGHT_SWARM;
    case "MASTER":
    default:
      return FP_EYE_HEIGHT_MASTER;
  }
}

/**
 * Computes the look-at target using the same yaw forward convention as tactical WASD:
 * yaw = 0 faces North (-Z), yaw = -PI/2 faces East (+X).
 */
export function computeFirstPersonLookTarget(
  eyeX: number,
  eyeY: number,
  eyeZ: number,
  yaw: number,
  pitch: number,
  dist = 10,
): { x: number; y: number; z: number } {
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  return {
    x: eyeX + -Math.sin(yaw) * cosP * dist,
    y: eyeY + sinP * dist,
    z: eyeZ + -Math.cos(yaw) * cosP * dist,
  };
}

/**
 * Applies pointer drag deltas in First-Person look mode.
 * Dragging right (+dx) turns right; dragging down (+dy) looks down.
 */
export function applyFirstPersonLookDrag(
  yaw: number,
  pitch: number,
  dx: number,
  dy: number,
): { yaw: number; pitch: number } {
  return {
    yaw: yaw - dx * 0.0055,
    pitch: clampFpPitch(pitch - dy * 0.0045),
  };
}

/**
 * Validates whether a raycast tile intersection is within a comfortable clickable
 * range from the First-Person camera origin (rejecting distant horizon clicks).
 */
export function isFirstPersonRayHitValid(
  originX: number,
  originY: number,
  originZ: number,
  hitX: number,
  hitY: number,
  hitZ: number,
  maxDist = FP_MAX_GROUND_RAY_DIST,
): boolean {
  return Math.hypot(hitX - originX, hitY - originY, hitZ - originZ) <= maxDist;
}
