import { describe, expect, it } from "vitest";
import {
  createMvpSectorMap,
  getBuildingAt,
  getStairDestination,
  isTileWalkable,
} from "../index.js";

describe("MVP 32x32 Sector Map", () => {
  it("creates a 32x32 map with 3 height layers and 4 enterable buildings", () => {
    const map = createMvpSectorMap();
    expect(map.width).toBe(32);
    expect(map.height).toBe(32);
    expect(map.layers).toHaveLength(3);

    for (const layer of map.layers) {
      expect(layer).toHaveLength(32);
      for (const row of layer) {
        expect(row).toHaveLength(32);
      }
    }

    expect(map.buildings).toHaveLength(4);
    const emptyBases = map.buildings.filter((b) => b.isEmptyForBase);
    expect(emptyBases.length).toBeGreaterThanOrEqual(2);
  });

  it("ensures spawn is walkable, water/walls are blocked, and all stair links are valid", () => {
    const map = createMvpSectorMap();
    expect(isTileWalkable(map, map.spawnPoint.x, map.spawnPoint.y, map.spawnPoint.z)).toBe(true);
    expect(isTileWalkable(map, 0, 30, 0)).toBe(false); // Water canal
    expect(isTileWalkable(map, 3, 3, 0)).toBe(false); // Building corner wall

    for (const stair of map.stairs) {
      expect(isTileWalkable(map, stair.from.x, stair.from.y, stair.from.z)).toBe(true);
      expect(isTileWalkable(map, stair.to.x, stair.to.y, stair.to.z)).toBe(true);
      const dest = getStairDestination(map, stair.from.x, stair.from.y, stair.from.z);
      expect(dest?.to).toEqual(stair.to);
    }
  });

  it("detects building interior coordinates accurately", () => {
    const map = createMvpSectorMap();
    expect(getBuildingAt(map, 5, 5)?.id).toBe("b1_diner");
    expect(getBuildingAt(map, 22, 6)?.id).toBe("b2_warehouse");
    expect(getBuildingAt(map, 14, 15)).toBeUndefined();
  });
});
