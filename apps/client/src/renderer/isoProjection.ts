import type { HeightLayer } from "@hgw/shared";

export const TILE_W = 64;
export const TILE_H = 32;
export const LAYER_Z_PX = 42;

export interface ScreenPoint {
  sx: number;
  sy: number;
}

/**
 * Converts isometric grid coordinates (x, y, z) into world pixel coordinates.
 */
export function isoToScreen(x: number, y: number, z: HeightLayer): ScreenPoint {
  return {
    sx: (x - y) * (TILE_W / 2),
    sy: (x + y) * (TILE_H / 2) - z * LAYER_Z_PX,
  };
}

/**
 * Converts world pixel coordinates back into integer tile coordinates on the active height layer.
 */
export function screenToIso(
  worldX: number,
  worldY: number,
  z: HeightLayer,
): { x: number; y: number } {
  const adjustedY = worldY + z * LAYER_Z_PX;
  const halfW = TILE_W / 2;
  const halfH = TILE_H / 2;

  const xFloat = (worldX / halfW + adjustedY / halfH) / 2;
  const yFloat = (adjustedY / halfH - worldX / halfW) / 2;

  return {
    x: Math.floor(xFloat),
    y: Math.floor(yFloat),
  };
}
