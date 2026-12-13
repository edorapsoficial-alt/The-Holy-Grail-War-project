import { describe, expect, it } from "vitest";
import {
  advanceNpcsOneTurn,
  canHearChat,
  canObserverSeeLayer,
  canUsePublicTransit,
  computeVisibleTiles,
  createCityMap,
  findShortestPath,
  getLeylineAt,
  getNearbyTransitStation,
  getNearestWalkableTile,
  getSectorAt,
  getTileAt,
  hasLineOfSight,
  isTileWalkable,
  resolveCombatTurn,
  spawnInitialNpcs,
  type CombatPlayerState,
  type GridCoord,
} from "../index.js";

describe("Subphase 2.1.1 — 116x136 9-Sector Hexagonal-Cluster Organic City", () => {
  it("builds 116x136 city with 9 hex sectors, 4 Leylines, 9 Hotels, 9 Newspaper Stands, Fuyuki High School, and varied building footprints", () => {
    const map = createCityMap("AAAAAAAAA");
    expect(map.width).toBe(116);
    expect(map.height).toBe(136);
    expect(map.sectors).toHaveLength(9);
    expect(map.leylines).toHaveLength(4);
    expect(map.newspaperStands).toHaveLength(9);

    const shops = map.buildings.filter((b) => b.category === "SHOP");
    const hotels = map.buildings.filter((b) => b.category === "HOTEL");
    expect(shops).toHaveLength(9);
    expect(hotels).toHaveLength(9);

    const schoolSector = map.sectors!.find((s) => s.id === 9);
    expect(schoolSector?.name).toBe("School District");
    const highSchool = map.buildings.find((b) => b.sectorId === 9 && b.category === "SCHOOL");
    expect(highSchool?.name).toBe("Fuyuki High School");
    expect(highSchool?.hasSecondFloor).toBe(true);
    expect(highSchool?.doors.length).toBeGreaterThan(0);

    // Building size diversity: Mall (15x11), Warehouse (12x8), Church (11x9), Small Houses (5x5), etc.
    const footprints = new Set(map.buildings.map((b) => `${b.width}x${b.height}`));
    expect(footprints.size).toBeGreaterThanOrEqual(8);
    expect(footprints.has("15x11")).toBe(true);
    expect(footprints.has("12x8")).toBe(true);
    expect(footprints.has("11x9")).toBe(true);
    expect(footprints.has("5x5")).toBe(true);

    // Every sector has 4 enterable candidate buildings (>= 2 Base-Eligible) + 1 Shop + 1 Hotel
    for (const sector of map.sectors!) {
      expect(sector.hexVertices).toHaveLength(6);
      const enterablePreset = map.buildings.filter(
        (b) =>
          b.sectorId === sector.id &&
          !b.isLockedPreset &&
          b.category !== "SHOP" &&
          b.category !== "HOTEL" &&
          b.category !== "SCHOOL",
      );
      const emptyBases = map.buildings.filter(
        (b) => b.sectorId === sector.id && b.isEmptyForBase,
      );
      expect(enterablePreset).toHaveLength(4);
      expect(emptyBases.length).toBeGreaterThanOrEqual(2);
    }

    // Full city walkability: Sector 1 (Commercial Center) connects to every other sector (S2..S8)
    const hub = getNearestWalkableTile(map, map.spawnPoint);
    expect(getSectorAt(map, hub.x, hub.y)?.id).toBe(1);
    for (const sector of map.sectors!) {
      if (sector.id === 1) continue;
      const dest = getNearestWalkableTile(map, sector.centerPoint);
      const path = findShortestPath(map, hub, dest, 160);
      expect(path, `Sector ${sector.id} (${sector.name}) should be reachable from S1`).not.toBeNull();
      expect(path!.length).toBeGreaterThan(0);
    }

    // Direct crossing across all 3 river bridges (West, Center, East)
    for (const [from, to] of [
      [{ x: 35, y: 60, z: 0 as const }, { x: 31, y: 80, z: 0 as const }],
      [{ x: 58, y: 60, z: 0 as const }, { x: 58, y: 80, z: 0 as const }],
      [{ x: 82, y: 60, z: 0 as const }, { x: 82, y: 80, z: 0 as const }],
    ]) {
      const bridgePath = findShortestPath(map, from, to, 32);
      expect(bridgePath, `Direct crossing at bridge x=${from.x}`).not.toBeNull();
      expect(bridgePath!.length).toBeGreaterThan(0);
    }
  });

  it("rotates locked & base-eligible buildings across presets A, B, and C", () => {
    const mapA = createCityMap("A");
    const mapB = createCityMap("B");
    const mapC = createCityMap("C");

    const lockedA = mapA.buildings.filter((b) => b.isLockedPreset).map((b) => b.id);
    const lockedB = mapB.buildings.filter((b) => b.isLockedPreset).map((b) => b.id);
    const lockedC = mapC.buildings.filter((b) => b.isLockedPreset).map((b) => b.id);

    expect(lockedA).toHaveLength(9);
    expect(lockedB).toHaveLength(9);
    expect(lockedC).toHaveLength(9);
    expect(lockedA).not.toEqual(lockedB);
    expect(lockedB).not.toEqual(lockedC);
  });

  it("populates interior furniture & street props without blocking doors or stairs", () => {
    const map = createCityMap("ABCBACAB");
    const interiorProps = map.props?.filter((p) => Boolean(p.buildingId)) ?? [];
    const streetProps = map.props?.filter((p) => !p.buildingId) ?? [];

    expect(interiorProps.length).toBeGreaterThan(100);
    expect(streetProps.length).toBeGreaterThan(40);

    for (const b of map.buildings) {
      if (b.isLockedPreset || b.doors.length === 0) continue;
      const entry = { x: b.doors[0].x, y: b.doors[0].y, z: 0 as const };
      expect(isTileWalkable(map, entry.x, entry.y, 0)).toBe(true);
      for (const door of b.doors) {
        const p = findShortestPath(map, entry, { x: door.x, y: door.y, z: 0 }, 40);
        expect(p, `Door in ${b.id} reachable`).not.toBeNull();
      }
      const bStairs = map.stairs.filter(
        (s) =>
          s.from.z === 0 &&
          s.from.x >= b.x &&
          s.from.x < b.x + b.width &&
          s.from.y >= b.y &&
          s.from.y < b.y + b.height,
      );
      for (const st of bStairs) {
        const p = findShortestPath(map, entry, st.from, 40);
        expect(p, `Stair in ${b.id} reachable`).not.toBeNull();
      }
    }

    const npcs = spawnInitialNpcs(map, 24);
    expect(npcs).toHaveLength(24);
    const step = advanceNpcsOneTurn(map, npcs, new Set(), () => 0.5);
    expect(step.movedCount).toBeGreaterThan(0);
    expect(Array.isArray(step.visitedDoorCoords)).toBe(true);
  });

  it("gives cafés/bars 12x9 social layouts with open keeper lanes and 4-tile-spaced tables", () => {
    const map = createCityMap("A");
    for (const shopType of ["DINER", "INFORMANT_BAR", "BIKE_SHOP"] as const) {
      const venue = map.buildings.find((b) => b.shopType === shopType);
      expect(venue, `${shopType} should exist`).toBeDefined();
      if (shopType !== "BIKE_SHOP") {
        expect(venue!.width).toBe(12);
        expect(venue!.height).toBe(9);
      }

      const counters = (map.props ?? []).filter(
        (p) => p.buildingId === venue!.id && p.kind === "COUNTER",
      );
      expect(counters.length).toBeGreaterThanOrEqual(3);

      // Every counter has an open walkable keeper lane tile immediately behind it (y - 1)
      for (const c of counters) {
        expect(isTileWalkable(map, c.x, c.y - 1, 0)).toBe(true);
      }

      if (shopType !== "BIKE_SHOP") {
        const tables = (map.props ?? []).filter(
          (p) => p.buildingId === venue!.id && p.kind === "TABLE",
        );
        expect(tables.length).toBeGreaterThanOrEqual(3);
        for (let i = 0; i < tables.length; i++) {
          for (let j = i + 1; j < tables.length; j++) {
            const dist = Math.hypot(tables[i].x - tables[j].x, tables[i].y - tables[j].y);
            expect(dist).toBeGreaterThanOrEqual(4);
          }
        }
      }
    }
  });

  it("regenerates accelerated Master & Servant Mana on Leylines privately", () => {
    const map = createCityMap("A");
    const leyline = map.leylines![0];
    expect(getLeylineAt(map, leyline.center)?.id).toBe(leyline.id);

    const makePlayer = (id: string, pos: GridCoord): CombatPlayerState => ({
      playerId: id,
      publicEntityId: `${id}_pub`,
      publicServantId: `${id}_srv`,
      displayName: id,
      masterId: "waver",
      servantId: "artoria",
      pos,
      servantPos: pos,
      servantMaterialized: true,
      hp: 150,
      hpMax: 150,
      mana: 50,
      manaMax: 300,
      shield: 0,
      stamina: 150,
      staminaMax: 150,
      servantHp: 700,
      servantHpMax: 700,
      servantMana: 100,
      servantManaMax: 500,
      servantShield: 0,
      invisibleAirActive: false,
      masterCooldowns: {},
      servantCooldowns: {},
      masterStatuses: [],
      servantStatuses: [],
      ammo: { originBullets: 0, c4Charges: 0 },
      movementMode: "EXPLORATION",
      combatCooldownTurns: 0,
      eliminated: false,
      pendingMovePath: [],
      pendingSprint: false,
      pendingStairTarget: null,
      pendingTransit: null,
      pendingServantMovePath: [],
      pendingServantStairTarget: null,
      pendingMasterAction: null,
      pendingServantAction: null,
      yen: 300,
      daytimeOffenses: 0,
      masterZocAttempts: 0,
      servantZocAttempts: 0,
      lastMoveDistance: 0,
      sprintedLastTurn: false,
    });

    const p1 = makePlayer("p1", leyline.center);
    const p2 = makePlayer("p2", map.spawnPoint);

    const out = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 1,
      trigger: "ALL_READY",
      players: [p1, p2],
      traps: [],
      daytimeAlerts: [],
      rngMode: "NORMAL",
    });

    const p1After = out.players.find((p) => p.playerId === "p1")!;
    const p2After = out.players.find((p) => p.playerId === "p2")!;

    expect(p1After.mana).toBe(50 + leyline.masterManaPerTurn);
    expect(p1After.servantMana).toBe(100 + leyline.servantManaPerTurn);
    expect(p2After.mana).toBe(50);
    expect(p2After.servantMana).toBe(100);
  });
});

describe("Subphase 2.1.2 — Layer -1 Subway, Bus Loop, Ferry Docks & Daytime Transit", () => {
  const makeTransitPlayer = (id: string, pos: GridCoord): CombatPlayerState => ({
    playerId: id,
    publicEntityId: `${id}_pub`,
    publicServantId: `${id}_srv`,
    displayName: id,
    masterId: "waver",
    servantId: "artoria",
    pos,
    servantPos: pos,
    servantMaterialized: false,
    hp: 150,
    hpMax: 150,
    mana: 100,
    manaMax: 300,
    shield: 0,
    stamina: 150,
    staminaMax: 150,
    servantHp: 700,
    servantHpMax: 700,
    servantMana: 200,
    servantManaMax: 500,
    servantShield: 0,
    invisibleAirActive: false,
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: { originBullets: 0, c4Charges: 0 },
    movementMode: "EXPLORATION",
    combatCooldownTurns: 0,
    eliminated: false,
    pendingMovePath: [],
    pendingSprint: false,
    pendingStairTarget: null,
    pendingTransit: null,
    pendingServantMovePath: [],
    pendingServantStairTarget: null,
    pendingMasterAction: null,
    pendingServantAction: null,
    yen: 300,
    daytimeOffenses: 0,
    masterZocAttempts: 0,
    servantZocAttempts: 0,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
  });

  it("builds Layer -1 Subway stations/tunnels, 7 Bus stops, and 4 Ferry docks reachable across presets A, B, C", () => {
    for (const preset of ["A", "B", "C"] as const) {
      const map = createCityMap(preset);
      expect(map.undergroundLayer).toBeDefined();
      expect(map.transitRoutes).toHaveLength(3);
      expect(map.transitStations).toHaveLength(15);

      const subways = map.transitStations!.filter((s) => s.mode === "SUBWAY");
      const buses = map.transitStations!.filter((s) => s.mode === "BUS");
      const ferries = map.transitStations!.filter((s) => s.mode === "FERRY");
      expect(subways).toHaveLength(4);
      expect(buses).toHaveLength(7);
      expect(ferries).toHaveLength(4);
      expect(buses.some((b) => b.id === "bus_s9" && b.sectorId === 9)).toBe(true);

      const hub = getNearestWalkableTile(map, map.spawnPoint);

      for (const st of subways) {
        expect(st.pos.z).toBe(-1);
        expect(isTileWalkable(map, st.pos.x, st.pos.y, -1)).toBe(true);
        expect(getTileAt(map, st.pos.x, st.pos.y, -1)).toBe("SUBWAY_PLATFORM");
        expect(getTileAt(map, st.pos.x, st.pos.y + 2, -1)).toBe("RAIL_TRACK");
        expect(isTileWalkable(map, st.pos.x, st.pos.y + 2, -1)).toBe(false);

        const ent = st.surfaceEntrancePos!;
        expect(ent.z).toBe(0);
        expect(isTileWalkable(map, ent.x, ent.y, 0)).toBe(true);
        const pathToEnt = findShortestPath(map, hub, ent, 180);
        expect(pathToEnt, `Preset ${preset}: ${st.name} entrance reachable`).not.toBeNull();

        const stairDown = map.stairs.find(
          (l) => l.from.x === ent.x && l.from.y === ent.y && l.from.z === 0 && l.to.z === -1,
        );
        const stairUp = map.stairs.find(
          (l) => l.from.x === ent.x && l.from.y === ent.y && l.from.z === -1 && l.to.z === 0,
        );
        expect(stairDown).toBeDefined();
        expect(stairUp).toBeDefined();
      }

      for (const st of [...buses, ...ferries]) {
        expect(st.pos.z).toBe(0);
        expect(isTileWalkable(map, st.pos.x, st.pos.y, 0)).toBe(true);
        const pathToStop = findShortestPath(map, hub, st.pos, 180);
        expect(pathToStop, `Preset ${preset}: ${st.name} reachable`).not.toBeNull();
      }
    }
  });

  it("enforces strict Layer -1 visibility and proximity chat isolation from surface layers", () => {
    const map = createCityMap("A");
    const sub1 = map.transitStations!.find((s) => s.id === "subway_s1")!;

    expect(canObserverSeeLayer(-1, -1)).toBe(true);
    expect(canObserverSeeLayer(-1, 0)).toBe(false);
    expect(canObserverSeeLayer(0, -1)).toBe(false);
    expect(canObserverSeeLayer(2, -1)).toBe(false);

    expect(
      hasLineOfSight(map, sub1.pos, { x: sub1.pos.x, y: sub1.pos.y, z: 0 }).visible,
    ).toBe(false);
    expect(
      hasLineOfSight(map, { x: sub1.pos.x, y: sub1.pos.y, z: 0 }, sub1.pos).visible,
    ).toBe(false);

    const vis = computeVisibleTiles(map, sub1.pos);
    expect(vis.size).toBeGreaterThan(0);
    for (const k of vis) {
      expect(k.endsWith(",-1")).toBe(true);
    }

    // Proximity chat isolation between Layer -1 and Layer 0
    expect(canHearChat(sub1.pos, { x: sub1.pos.x, y: sub1.pos.y, z: 0 }, 3, map)).toBe(false);
    expect(canHearChat(sub1.pos, { x: sub1.pos.x + 1, y: sub1.pos.y, z: -1 }, 3, map)).toBe(true);
  });

  it("resolves Daytime Subway, Bus, and Ferry rides in 1 turn at 0 Mana/Stamina and locks at Night", () => {
    const map = createCityMap("A");
    const sub1 = map.transitStations!.find((s) => s.id === "subway_s1")!;
    const sub8 = map.transitStations!.find((s) => s.id === "subway_s8")!;
    const bus3 = map.transitStations!.find((s) => s.id === "bus_s3")!;
    const bus7 = map.transitStations!.find((s) => s.id === "bus_s7")!;
    const ferry6 = map.transitStations!.find((s) => s.id === "ferry_s6")!;
    const ferry8 = map.transitStations!.find((s) => s.id === "ferry_s8")!;

    expect(canUsePublicTransit("DAY")).toBe(true);
    expect(canUsePublicTransit("NIGHT")).toBe(false);
    expect(getNearbyTransitStation(map, sub1.pos)?.id).toBe(sub1.id);

    // 1) Two riders boarding the same Subway destination during Daytime
    const p1 = makeTransitPlayer("p1", sub1.pos);
    p1.pendingTransit = { fromStationId: sub1.id, toStationId: sub8.id, mode: "SUBWAY" };
    const p2 = makeTransitPlayer("p2", { x: sub1.pos.x + 1, y: sub1.pos.y, z: -1 });
    p2.pendingTransit = { fromStationId: sub1.id, toStationId: sub8.id, mode: "SUBWAY" };

    // Bus & Ferry riders
    const p3 = makeTransitPlayer("p3", bus3.pos);
    p3.pendingTransit = { fromStationId: bus3.id, toStationId: bus7.id, mode: "BUS" };
    const p4 = makeTransitPlayer("p4", ferry6.pos);
    p4.pendingTransit = { fromStationId: ferry6.id, toStationId: ferry8.id, mode: "FERRY" };

    const dayOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [p1, p2, p3, p4],
      traps: [],
      daytimeAlerts: [],
      rngMode: "NORMAL",
    });

    const p1After = dayOut.players.find((p) => p.playerId === "p1")!;
    const p2After = dayOut.players.find((p) => p.playerId === "p2")!;
    const p3After = dayOut.players.find((p) => p.playerId === "p3")!;
    const p4After = dayOut.players.find((p) => p.playerId === "p4")!;

    expect(p1After.pos).toEqual(sub8.pos);
    expect(p1After.mana).toBe(100);
    expect(p1After.stamina).toBe(150);
    expect(p2After.pos.z).toBe(-1);
    expect(Math.max(Math.abs(p2After.pos.x - sub8.pos.x), Math.abs(p2After.pos.y - sub8.pos.y))).toBeLessThanOrEqual(2);
    expect(p3After.pos).toEqual(bus7.pos);
    expect(p4After.pos).toEqual(ferry8.pos);

    // 2) Nighttime (turnInDay = 12) locks transit
    const nightRider = makeTransitPlayer("night", sub1.pos);
    nightRider.pendingTransit = { fromStationId: sub1.id, toStationId: sub8.id, mode: "SUBWAY" };
    const nightOut = resolveCombatTurn({
      map,
      turnNumber: 12,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [nightRider],
      traps: [],
      daytimeAlerts: [],
      rngMode: "NORMAL",
    });
    expect(nightOut.players[0].pos).toEqual(sub1.pos);
  });
});
