import { describe, expect, it } from "vitest";
import {
  canSeeEntity,
  computeVisibleTiles,
  createMvpSectorMap,
  getVisionRadius,
  hasLineOfSight,
  tileKey,
} from "../index.js";

describe("Hierarchical 3-Layer Visibility & LOS", () => {
  it("enforces strict layer hierarchy (0->0, 1->1/0, 2->2/1/0)", () => {
    const map = createMvpSectorMap();
    const groundStreet = { x: 14, y: 15, z: 0 as const };
    const skywalkL1 = { x: 21, y: 14, z: 1 as const };
    const warehouseRoof = { x: 20, y: 9, z: 2 as const };

    // Layer 0 cannot see Layer 1 or Layer 2
    expect(hasLineOfSight(map, groundStreet, skywalkL1)).toEqual({
      visible: false,
      reason: "HIGHER_LAYER",
    });
    expect(hasLineOfSight(map, groundStreet, warehouseRoof)).toEqual({
      visible: false,
      reason: "HIGHER_LAYER",
    });

    // Layer 1 sees Layer 0 below, but cannot see Layer 2 above
    expect(hasLineOfSight(map, skywalkL1, groundStreet).visible).toBe(true);
    expect(hasLineOfSight(map, skywalkL1, warehouseRoof)).toEqual({
      visible: false,
      reason: "HIGHER_LAYER",
    });

    // Layer 2 (Rooftop) gets +3 vision radius (11) and sees down to Layer 0 street
    expect(getVisionRadius(0)).toBe(8);
    expect(getVisionRadius(2)).toBe(11);
    expect(canSeeEntity(map, warehouseRoof, groundStreet)).toBe(true);
  });

  it("blocks LOS through walls and prevents rooftops from peering through closed building roofs", () => {
    const map = createMvpSectorMap();

    // Ground observer outside Diner (x=12, y=6, z=0) looking through Diner wall (x=10) at interior (x=6, y=6, z=0)
    const outsideStreet = { x: 12, y: 6, z: 0 as const };
    const dinerInterior = { x: 6, y: 6, z: 0 as const };
    const resWall = hasLineOfSight(map, outsideStreet, dinerInterior);
    expect(resWall.visible).toBe(false);
    expect(resWall.reason).toBe("BLOCKED_WALL");

    // Rooftop observer (z=2) cannot see through solid ceiling into Warehouse interior (z=0)
    const rooftop = { x: 22, y: 6, z: 2 as const };
    const warehouseInterior = { x: 22, y: 6, z: 0 as const };
    expect(hasLineOfSight(map, rooftop, warehouseInterior)).toEqual({
      visible: false,
      reason: "CLOSED_INTERIOR",
    });
  });

  it("computes visible tile set containing observer tile and excluding higher layers", () => {
    const map = createMvpSectorMap();
    const ground = { x: 14, y: 15, z: 0 as const };
    const visible = computeVisibleTiles(map, ground);

    expect(visible.has(tileKey(14, 15, 0))).toBe(true);
    expect(visible.has(tileKey(20, 9, 2))).toBe(false);
  });
});
