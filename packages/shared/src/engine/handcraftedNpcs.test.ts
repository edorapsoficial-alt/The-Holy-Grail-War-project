import { describe, expect, it } from "vitest";
import { createCityMap, getSectorAt } from "../data/maps/cityMap.js";
import {
  ALL_HANDCRAFTED_CITIZENS,
  CITIZENS_BY_SECTOR,
  getActiveRoutineSlot,
  getCitizenById,
  getCitizenByName,
  getShopkeeperCitizen,
  validateHandcraftedCitizens,
} from "../data/npcs/index.js";
import { generatePlayerCoverProfile } from "../data/npcs/playerCoverGenerator.js";
import { isShopkeeperJobTitle } from "../data/npcs/types.js";
import type { ShopType } from "./economyShops.js";
import {
  advanceNpcsOneTurn,
  computeNpcDailyRoutePoints,
  deserializeCompactNpcs,
  serializeCompactNpcs,
  spawnInitialNpcs,
  type AuthoritativeNpcState,
} from "./npcSim.js";

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe("Handcrafted Fuyuki Citizens (180 NPCs)", () => {
  it("validates all 180 citizens with 0 errors across sectors 1..9", () => {
    const errors = validateHandcraftedCitizens();
    expect(errors).toEqual([]);
    expect(ALL_HANDCRAFTED_CITIZENS).toHaveLength(180);

    for (let sectorId = 1; sectorId <= 9; sectorId++) {
      expect(CITIZENS_BY_SECTOR[sectorId]).toHaveLength(20);
    }

    const uniqueNames = new Set(ALL_HANDCRAFTED_CITIZENS.map((c) => c.name));
    expect(uniqueNames.size).toBe(180);

    const shopTypes: ShopType[] = [
      "DINER",
      "BLACK_MARKET",
      "SHRINE",
      "INFORMANT_BAR",
      "BOUTIQUE",
      "CHURCH",
      "FLORIST",
      "JEWELER",
      "BIKE_SHOP",
    ];
    for (const shopType of shopTypes) {
      const keeper = getShopkeeperCitizen(shopType);
      expect(keeper).toBeDefined();
      expect(keeper?.shopkeeperOf).toBe(shopType);
    }

    for (const citizen of ALL_HANDCRAFTED_CITIZENS) {
      expect(getCitizenById(citizen.id)).toEqual(citizen);
      expect(getCitizenByName(citizen.name)).toEqual(citizen);
      const distinctSectors = new Set(citizen.routine.map((r) => r.sectorId));
      expect(distinctSectors.size).toBeGreaterThanOrEqual(3);
      expect(distinctSectors.size).toBeLessThanOrEqual(4);
    }
  });

  it("resolves active routine slots for every turn in a 24-turn day", () => {
    const haruto = getCitizenById("s01_01");
    expect(haruto).toBeDefined();
    expect(getActiveRoutineSlot(haruto!.routine, 1)?.locationKind).toBe("HOME");
    expect(getActiveRoutineSlot(haruto!.routine, 8)?.locationKind).toBe("SHOP");
    expect(getActiveRoutineSlot(haruto!.routine, 24)?.sectorId).toBe(
      haruto!.routine[haruto!.routine.length - 1].sectorId,
    );
  });

  it("varies appearanceId across rng seeds while keeping permanent fullName for every citizenId", () => {
    const map = createCityMap("A");
    const runA = spawnInitialNpcs(map, 180, undefined, makeSeededRng(101));
    const runB = spawnInitialNpcs(map, 180, undefined, makeSeededRng(909));

    expect(runA).toHaveLength(180);
    expect(runB).toHaveLength(180);

    let appearanceDiffCount = 0;
    for (let i = 0; i < 180; i++) {
      expect(runA[i].citizenId).toBe(ALL_HANDCRAFTED_CITIZENS[i].id);
      expect(runB[i].citizenId).toBe(ALL_HANDCRAFTED_CITIZENS[i].id);
      expect(runA[i].fullName).toBe(ALL_HANDCRAFTED_CITIZENS[i].name);
      expect(runB[i].fullName).toBe(ALL_HANDCRAFTED_CITIZENS[i].name);
      if (runA[i].appearanceId !== runB[i].appearanceId) {
        appearanceDiffCount += 1;
      }
    }

    expect(appearanceDiffCount).toBeGreaterThan(100);
  });

  it("simulates 24 turns across all 180 NPCs without crashes and routes shopkeepers & commuters", () => {
    const map = createCityMap("A");
    let npcs = spawnInitialNpcs(map, 180, undefined, makeSeededRng(42));
    const rng = makeSeededRng(777);

    const visitedSectorsByCitizen = new Map<string, Set<number>>();
    for (const npc of npcs) {
      const sid = getSectorAt(map, npc.pos.x, npc.pos.y)?.id ?? npc.homeSectorId;
      visitedSectorsByCitizen.set(npc.citizenId!, new Set([sid]));
    }

    const shopkeepersReachedShop = new Set<string>();

    for (let turnInDay = 1; turnInDay <= 24; turnInDay++) {
      const dayPhase = turnInDay >= 19 || turnInDay <= 4 ? "NIGHT" : "DAY";
      const result = advanceNpcsOneTurn(
        map,
        npcs,
        new Set<string>(),
        rng,
        undefined,
        dayPhase,
        turnInDay,
        turnInDay,
      );
      npcs = result.npcs;
      expect(npcs).toHaveLength(180);

      for (const npc of npcs) {
        const sid = getSectorAt(map, npc.pos.x, npc.pos.y)?.id;
        if (sid !== undefined) {
          visitedSectorsByCitizen.get(npc.citizenId!)?.add(sid);
        }
        const slot = getActiveRoutineSlot(npc.routine!, turnInDay);
        if (
          npc.shopkeeperOf &&
          slot?.locationKind === "SHOP" &&
          sid === slot.sectorId
        ) {
          shopkeepersReachedShop.add(npc.citizenId!);
        }
      }
    }

    expect([...shopkeepersReachedShop].sort()).toEqual([
      "s01_01",
      "s02_01",
      "s03_01",
      "s04_01",
      "s05_01",
      "s06_01",
      "s07_01",
      "s08_01",
      "s09_01",
    ]);

    const commutersVisitingMultipleSectors = [...visitedSectorsByCitizen.values()].filter(
      (s) => s.size >= 2,
    ).length;
    expect(commutersVisitingMultipleSectors).toBeGreaterThan(120);

    const sampleOverlay = computeNpcDailyRoutePoints(map, ALL_HANDCRAFTED_CITIZENS[0]);
    expect(sampleOverlay.citizenId).toBe(ALL_HANDCRAFTED_CITIZENS[0].id);
    expect(sampleOverlay.sectorsVisited.length).toBeGreaterThanOrEqual(3);
    expect(sampleOverlay.sectorsVisited.length).toBeLessThanOrEqual(4);
    expect(sampleOverlay.waypoints.length).toBe(ALL_HANDCRAFTED_CITIZENS[0].routine.length);
  }, 15000);

  it("keeps civilian crowd density naturally distributed without dense blobs across 24 turns", () => {
    const map = createCityMap("A");
    let npcs = spawnInitialNpcs(map, 180, undefined, makeSeededRng(42));
    const rng = makeSeededRng(1337);

    let worst3x3Count = 0;
    let worstManhattan2Neighbors = 0;

    for (let turnInDay = 1; turnInDay <= 24; turnInDay++) {
      const dayPhase = turnInDay >= 19 || turnInDay <= 4 ? "NIGHT" : "DAY";
      const result = advanceNpcsOneTurn(
        map,
        npcs,
        new Set<string>(),
        rng,
        undefined,
        dayPhase,
        turnInDay,
        turnInDay,
      );
      npcs = result.npcs;

      const active = npcs.filter((n) =>
        dayPhase === "DAY" ? n.alive : n.alive && n.nightShift,
      );

      // Every active NPC must occupy a distinct tile
      const seenTiles = new Set<string>();
      for (const npc of active) {
        const key = `${npc.pos.x},${npc.pos.y},${npc.pos.z}`;
        expect(seenTiles.has(key)).toBe(false);
        seenTiles.add(key);
      }

      // Check 3x3 neighborhood density and Manhattan-2 neighbor counts
      for (const npc of active) {
        let in3x3 = 0;
        let manh2Neighbors = 0;
        for (const other of active) {
          const dx = Math.abs(other.pos.x - npc.pos.x);
          const dy = Math.abs(other.pos.y - npc.pos.y);
          if (dx <= 1 && dy <= 1) in3x3 += 1;
          if (other.npcId !== npc.npcId && dx + dy <= 2) {
            manh2Neighbors += 1;
          }
        }
        if (in3x3 > worst3x3Count) worst3x3Count = in3x3;
        if (manh2Neighbors > worstManhattan2Neighbors) {
          worstManhattan2Neighbors = manh2Neighbors;
        }
      }
    }

    expect(worst3x3Count).toBeLessThanOrEqual(4);
    expect(worstManhattan2Neighbors).toBeLessThanOrEqual(5);
  }, 15000);

  it("generates unique non-shopkeeper player cover profiles that never collide with the 180 NPC names", () => {
    const permanentNames = new Set(ALL_HANDCRAFTED_CITIZENS.map((c) => c.name));
    const usedNames = new Set<string>(permanentNames);
    const rng = makeSeededRng(2026);

    for (let i = 0; i < 30; i++) {
      const profile = generatePlayerCoverProfile({ usedNames, rng });
      expect(profile.isShopkeeper).toBe(false);
      expect(isShopkeeperJobTitle(profile.job)).toBe(false);
      expect(permanentNames.has(profile.fullName)).toBe(false);
      expect(usedNames.has(profile.fullName)).toBe(false);
      usedNames.add(profile.fullName);
    }
  });

  it("round-trips all 180 handcrafted NPCs plus synthetic debug NPCs losslessly in compact JSON under 40 KB", () => {
    const map = createCityMap("A");
    let npcs = spawnInitialNpcs(map, 180, undefined, makeSeededRng(314));
    const rng = makeSeededRng(2718);

    for (let turn = 1; turn <= 3; turn++) {
      npcs = advanceNpcsOneTurn(map, npcs, new Set(), rng, undefined, "DAY", turn, turn + 5).npcs;
    }

    npcs[0] = { ...npcs[0], alive: false };
    npcs[1] = { ...npcs[1], luredHoldUntilTurn: 9 };

    const synthetic: AuthoritativeNpcState = {
      npcId: "dbg_npc_1",
      publicEntityId: "civ_dbg_1",
      appearanceId: "civ_01",
      fullName: "Debug Bystander",
      homeSectorId: 1,
      nightShift: true,
      pos: { x: 10, y: 12, z: 0 },
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1,
      lastMoveDistance: 0,
      alive: true,
      currentActivity: "Standing by",
    };

    const all = [...npcs, synthetic];
    const compact = serializeCompactNpcs(all);
    const json = JSON.stringify(compact);
    expect(json.length).toBeLessThan(40_000);

    const restored = deserializeCompactNpcs(JSON.parse(json));
    expect(restored).toHaveLength(all.length);
    expect(restored[0].alive).toBe(false);
    expect(restored[0].fullName).toBe(all[0].fullName);
    expect(restored[1].luredHoldUntilTurn).toBe(9);
    expect(restored[1].pos).toEqual(all[1].pos);
    expect(restored[1].routine).toEqual(all[1].routine);
    expect(restored[restored.length - 1]).toEqual(synthetic);
  });
});
