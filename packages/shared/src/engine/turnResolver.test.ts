import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  STAMINA_REGEN_PER_TURN,
  computeMasterDerived,
  computeReachableTiles,
  computeSprintStaminaCost,
  createMvpSectorMap,
  findShortestPath,
  resolveSimultaneousTurn,
  tileKey,
} from "../index.js";

describe("WEGO 4-Phase Turn Resolver", () => {
  const map = createMvpSectorMap();
  const kiritsugu = FATE_ZERO_MASTERS.find((m) => m.id === "kiritsugu")!;
  const waver = FATE_ZERO_MASTERS.find((m) => m.id === "waver")!;

  it("enforces Exploration (10 / 18) vs Combat (5 / 10) reachability and walls", () => {
    const origin = { x: 14, y: 15, z: 0 as const };

    const combatReach = computeReachableTiles(map, origin, 5);
    expect(combatReach.has(tileKey(19, 15, 0))).toBe(true);
    expect(combatReach.has(tileKey(20, 15, 0))).toBe(false);

    const explReach = computeReachableTiles(map, origin, 10);
    expect(explReach.has(tileKey(24, 15, 0))).toBe(true);
    expect(explReach.has(tileKey(25, 15, 0))).toBe(false);

    const validPath = findShortestPath(map, origin, { x: 24, y: 15, z: 0 }, 10);
    expect(validPath).toHaveLength(10);

    const blockedByWater = findShortestPath(map, origin, { x: 14, y: 29, z: 0 }, 18);
    expect(blockedByWater).toBeNull();
  });

  it("resolves same-tile collisions in favor of higher Master AGI", () => {
    const contested = { x: 15, y: 15, z: 0 as const };
    const kiritDerived = computeMasterDerived(kiritsugu.stats, kiritsugu.passiveFlags);
    const waverDerived = computeMasterDerived(waver.stats, waver.passiveFlags);

    const output = resolveSimultaneousTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 1,
      trigger: "ALL_READY",
      players: [
        {
          playerId: "p_waver",
          displayName: "Waver",
          masterId: waver.id,
          agi: waver.stats.agi, // 60
          pos: { x: 13, y: 15, z: 0 },
          stamina: waverDerived.staminaMax,
          staminaMax: waverDerived.staminaMax,
          movementMode: "EXPLORATION",
          pendingMovePath: [
            { x: 14, y: 15, z: 0 },
            contested,
          ],
          pendingSprint: false,
          pendingStairTarget: null,
        },
        {
          playerId: "p_kirit",
          displayName: "Kiritsugu",
          masterId: kiritsugu.id,
          agi: kiritsugu.stats.agi, // 75
          pos: { x: 17, y: 15, z: 0 },
          stamina: kiritDerived.staminaMax,
          staminaMax: kiritDerived.staminaMax,
          movementMode: "EXPLORATION",
          pendingMovePath: [
            { x: 16, y: 15, z: 0 },
            contested,
          ],
          pendingSprint: false,
          pendingStairTarget: null,
        },
      ],
    });

    const resKirit = output.results.find((r) => r.playerId === "p_kirit")!;
    const resWaver = output.results.find((r) => r.playerId === "p_waver")!;

    expect(resKirit.pos).toEqual(contested);
    expect(resKirit.collidedWith).toBeNull();

    // Waver stops one tile short of contested destination
    expect(resWaver.pos).toEqual({ x: 14, y: 15, z: 0 });
    expect(resWaver.collidedWith).toBe("Kiritsugu");
    expect(output.log.phases[2].details.some((d) => d.includes("Collision at (15,15,z=0)"))).toBe(
      true,
    );
  });

  it("uses shorter distance moved as secondary tiebreak when AGI is equal", () => {
    const contested = { x: 15, y: 15, z: 0 as const };

    const output = resolveSimultaneousTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2,
      trigger: "TIMER_EXPIRED",
      players: [
        {
          playerId: "p_far",
          displayName: "Runner",
          masterId: "kiritsugu",
          agi: 60,
          pos: { x: 12, y: 15, z: 0 },
          stamina: 160,
          staminaMax: 160,
          movementMode: "EXPLORATION",
          pendingMovePath: [
            { x: 13, y: 15, z: 0 },
            { x: 14, y: 15, z: 0 },
            contested,
          ],
          pendingSprint: false,
          pendingStairTarget: null,
        },
        {
          playerId: "p_holder",
          displayName: "Camper",
          masterId: "waver",
          agi: 60,
          pos: contested,
          stamina: 160,
          staminaMax: 160,
          movementMode: "EXPLORATION",
          pendingMovePath: [],
          pendingSprint: false,
          pendingStairTarget: null,
        },
      ],
    });

    expect(output.results.find((r) => r.playerId === "p_holder")!.pos).toEqual(contested);
    expect(output.results.find((r) => r.playerId === "p_far")!.pos).toEqual({
      x: 14,
      y: 15,
      z: 0,
    });
  });

  it("deducts proportional Sprint Stamina (up to 50 max) and regens otherwise", () => {
    const start = { x: 2, y: 15, z: 0 as const };
    const sprintPath14 = findShortestPath(map, start, { x: 16, y: 15, z: 0 }, 18)!;
    expect(sprintPath14).toHaveLength(14); // > 10 Exploration normal walk -> 25 Sta
    const sprintPath18 = findShortestPath(map, start, { x: 20, y: 15, z: 0 }, 18)!;
    expect(sprintPath18).toHaveLength(18); // max Sprint -> 50 Sta

    const afterMidSprint = resolveSimultaneousTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [
        {
          playerId: "p_sprinter",
          displayName: "Sprinter",
          masterId: "kiritsugu",
          agi: 75,
          pos: start,
          stamina: 100,
          staminaMax: 160,
          movementMode: "EXPLORATION",
          pendingMovePath: sprintPath14,
          pendingSprint: true,
          pendingStairTarget: null,
        },
      ],
    });

    expect(afterMidSprint.results[0].effectiveSprint).toBe(true);
    expect(afterMidSprint.results[0].stamina).toBe(
      100 - computeSprintStaminaCost(14, "EXPLORATION"),
    );
    expect(afterMidSprint.results[0].pos).toEqual({ x: 16, y: 15, z: 0 });

    const afterMaxSprint = resolveSimultaneousTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 4,
      trigger: "ALL_READY",
      players: [
        {
          playerId: "p_sprinter",
          displayName: "Sprinter",
          masterId: "kiritsugu",
          agi: 75,
          pos: start,
          stamina: 100,
          staminaMax: 160,
          movementMode: "EXPLORATION",
          pendingMovePath: sprintPath18,
          pendingSprint: true,
          pendingStairTarget: null,
        },
      ],
    });

    expect(afterMaxSprint.results[0].effectiveSprint).toBe(true);
    expect(afterMaxSprint.results[0].stamina).toBe(50);

    const afterRest = resolveSimultaneousTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 24,
      trigger: "DEBUG_FORCE",
      players: [
        {
          playerId: "p_sprinter",
          displayName: "Sprinter",
          masterId: "kiritsugu",
          agi: 75,
          pos: { x: 16, y: 15, z: 0 },
          stamina: 75,
          staminaMax: 160,
          movementMode: "COMBAT",
          pendingMovePath: [],
          pendingSprint: false,
          pendingStairTarget: null,
        },
      ],
    });

    expect(afterRest.results[0].stamina).toBe(75 + STAMINA_REGEN_PER_TURN);
    expect(afterRest.nextDay).toBe(2);
    expect(afterRest.nextTurnInDay).toBe(1);
    expect(afterRest.nextTimeInfo).toEqual({
      turnInDay: 1,
      phase: "DAY",
      clockText: "06:00",
      minutesFromStart: 0,
    });
  });
});
