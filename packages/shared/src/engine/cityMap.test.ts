import { describe, expect, it } from "vitest";
import {
  advanceNpcsOneTurn,
  canHearChat,
  canObserverSeeLayer,
  canUsePublicTransit,
  computeVisibleTiles,
  createCityMap,
  findShortestPath,
  generateRandomCityPresetSeed,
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
      rngMode: "FORCE_HIT",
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
      rngMode: "FORCE_HIT",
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
      rngMode: "FORCE_HIT",
    });
    expect(nightOut.players[0].pos).toEqual(sub1.pos);
  });

  it("generates distinct 9-sector preset seeds and builds distinct city layouts per seed", () => {
    const makeRng = (seed: number) => {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
      };
    };
    const seedA = generateRandomCityPresetSeed(makeRng(12345));
    const seedB = generateRandomCityPresetSeed(makeRng(67890));
    expect(seedA).toMatch(/^[ABC]{9}$/);
    expect(seedB).toMatch(/^[ABC]{9}$/);
    expect(seedA).not.toBe(seedB);

    const mapA = createCityMap(seedA);
    const mapB = createCityMap(seedB);
    expect(mapA.sectors?.map((s) => s.presetCode)).not.toEqual(
      mapB.sectors?.map((s) => s.presetCode),
    );
  });

  it("enforces strict door-line FOV for building interiors until standing in the doorway or inside", () => {
    const map = createCityMap("A");
    const warehouse = map.buildings.find(
      (b) =>
        !b.isLockedPreset &&
        b.width >= 6 &&
        b.height >= 6 &&
        b.doors.some(
          (d) =>
            d.y === b.y + b.height - 1 &&
            d.x > b.x + 1 &&
            d.x < b.x + b.width - 2 &&
            map.layers[0][d.y - 1]?.[d.x] === "FLOOR_INTERIOR" &&
            map.layers[0][d.y - 2]?.[d.x] === "FLOOR_INTERIOR" &&
            map.layers[0][d.y - 1]?.[d.x - 1] === "FLOOR_INTERIOR",
        ),
    );
    expect(warehouse).toBeDefined();
    if (!warehouse) return;

    // Warehouse south door is at (22, 10, z=0), interior line runs north at x=22 (y=9, 8, ...)
    const southDoor = warehouse.doors.find((d) => d.y === warehouse.y + warehouse.height - 1);
    expect(southDoor).toBeDefined();
    if (!southDoor) return;

    const doorPos = { x: southDoor.x, y: southDoor.y, z: 0 as const };
    const doorKey = `${doorPos.x},${doorPos.y},0`;
    const outsideAlignedFar = { x: doorPos.x, y: doorPos.y + 2, z: 0 as const };
    const outsideAlignedAdj = { x: doorPos.x, y: doorPos.y + 1, z: 0 as const };
    const outsideOffAxis = { x: doorPos.x + 1, y: doorPos.y + 1, z: 0 as const };
    const insideOnLine = { x: doorPos.x, y: doorPos.y - 2, z: 0 as const };
    const insideOffLine = { x: doorPos.x - 1, y: doorPos.y - 1, z: 0 as const };

    // 1) Closed door at >= 2 tiles away: cannot see inside even along the door axis
    expect(
      hasLineOfSight(map, outsideAlignedFar, insideOnLine, undefined, undefined, 0, undefined, new Set()),
    ).toEqual({ visible: false, reason: "CLOSED_INTERIOR" });

    // 2) Open door at >= 2 tiles away: sees strictly along the door line, NOT off-axis interior tiles
    const openSet = new Set([doorKey]);
    expect(
      hasLineOfSight(map, outsideAlignedFar, insideOnLine, undefined, undefined, 0, undefined, openSet),
    ).toEqual({ visible: true, reason: "OK" });
    expect(
      hasLineOfSight(map, outsideAlignedFar, insideOffLine, undefined, undefined, 0, undefined, openSet)
        .visible,
    ).toBe(false);

    // 3) Outside off-axis with open door: cannot peek diagonally into the building (even through the doorway)
    expect(
      hasLineOfSight(map, outsideOffAxis, insideOnLine, undefined, undefined, 0, undefined, openSet)
        .visible,
    ).toBe(false);
    expect(
      hasLineOfSight(map, outsideOffAxis, insideOffLine, undefined, undefined, 0, undefined, openSet),
    ).toEqual({ visible: false, reason: "CLOSED_INTERIOR" });

    // 4) Adjacent outside door (dist=1): sees strictly along the door line unless door is sealed
    expect(
      hasLineOfSight(map, outsideAlignedAdj, insideOnLine, undefined, undefined, 0, undefined, new Set()),
    ).toEqual({ visible: true, reason: "OK" });
    expect(
      hasLineOfSight(map, outsideAlignedAdj, insideOffLine, undefined, undefined, 0, undefined, new Set())
        .visible,
    ).toBe(false);
    expect(
      hasLineOfSight(map, outsideAlignedAdj, insideOnLine, new Set([doorKey]), undefined, 0, undefined, openSet),
    ).toEqual({ visible: false, reason: "BLOCKED_WALL" });

    // 5) Standing ON the door tile: full interior FOV (including off-axis interior tiles)
    expect(
      hasLineOfSight(map, doorPos, insideOffLine, undefined, undefined, 0, undefined, openSet),
    ).toEqual({ visible: true, reason: "OK" });
  });

  it("conceals sealed buildings with normal district palettes, assigns height/facade styles, and populates rich mall & interior props", () => {
    const validFacades = new Set(["BRICK", "CONCRETE", "COMMERCIAL_TILE", "TIMBER", "INDUSTRIAL"]);

    for (const seed of ["A", "B", "C"] as const) {
      const map = createCityMap(seed);
      const locked = map.buildings.filter((b) => b.isLockedPreset);
      expect(locked.length).toBeGreaterThan(0);

      for (const b of locked) {
        expect(b.roofColor).not.toBe(0x2b303a);
        expect(b.wallColor).not.toBe(0x1e222a);
        expect(b.hasSecondFloor).toBe(false);
        expect(b.visualHeightOffset).toBeGreaterThanOrEqual(0.2);
        expect(b.visualHeightOffset).toBeLessThanOrEqual(2.0);
      }

      for (const b of map.buildings) {
        expect(typeof b.visualHeightOffset).toBe("number");
        expect(b.visualHeightOffset!).toBeGreaterThanOrEqual(0);
        expect(b.visualHeightOffset!).toBeLessThanOrEqual(2.0);
        expect(validFacades.has(b.facadeStyle!)).toBe(true);
      }
    }

    const map = createCityMap("A");
    const props = map.props ?? [];

    const mall = map.buildings.find((b) => b.shopType === "BOUTIQUE")!;
    expect(mall).toBeDefined();
    const mallKinds = new Set(props.filter((p) => p.buildingId === mall.id).map((p) => p.kind));
    for (const expectedKind of [
      "FOUNTAIN",
      "MANNEQUIN",
      "CLOTHING_RACK",
      "KIOSK",
      "PLANTER_BOX",
      "ARCADE_CABINET",
      "ESCALATOR",
      "ROOF_WATER_TANK",
    ] as const) {
      expect(mallKinds.has(expectedKind), `Mall should include ${expectedKind}`).toBe(true);
    }

    // Mall keeper lanes (y - 1 behind counters) remain open & walkable
    const mallCounters = props.filter((p) => p.buildingId === mall.id && p.kind === "COUNTER");
    for (const c of mallCounters) {
      expect(isTileWalkable(map, c.x, c.y - 1, 0)).toBe(true);
    }

    // Mall 1F social tables remain >= 4 tiles apart
    const mallTables = props.filter((p) => p.buildingId === mall.id && p.z === 0 && p.kind === "TABLE");
    expect(mallTables.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < mallTables.length; i++) {
      for (let j = i + 1; j < mallTables.length; j++) {
        expect(Math.hypot(mallTables[i].x - mallTables[j].x, mallTables[i].y - mallTables[j].y)).toBeGreaterThanOrEqual(4);
      }
    }

    // Verify all 15 new prop kinds appear across the city
    const allPropKinds = new Set(props.map((p) => p.kind));
    for (const kind of [
      "MANNEQUIN",
      "CLOTHING_RACK",
      "FOUNTAIN",
      "KIOSK",
      "PLANTER_BOX",
      "ARCADE_CABINET",
      "ESCALATOR",
      "ESPRESSO_MACHINE",
      "PHARMACY_SHELF",
      "MEDICAL_BED",
      "WEAPON_RACK",
      "RECEPTION_DESK",
      "CHALKBOARD",
      "PALLET_FORKLIFT",
      "ROOF_WATER_TANK",
    ] as const) {
      expect(allPropKinds.has(kind), `City should include ${kind}`).toBe(true);
    }

    // Zero blocked doors or stairs in any enterable building
    for (const b of map.buildings) {
      if (b.isLockedPreset || b.doors.length === 0) continue;
      const entry = { x: b.doors[0].x, y: b.doors[0].y, z: 0 as const };
      for (const door of b.doors) {
        expect(findShortestPath(map, entry, { x: door.x, y: door.y, z: 0 }, 40)).not.toBeNull();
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
        expect(findShortestPath(map, entry, st.from, 40)).not.toBeNull();
      }
    }
  });

  it("expands hex sectors to 22.2 and populates outdoor ponds, construction zones, neons, and district lights without blocking doors, stairs, or transit", () => {
    const map = createCityMap("AAAAAAAAA");
    for (const sector of map.sectors!) {
      expect(sector.hexRadius).toBeCloseTo(22.2, 5);
    }

    const outdoorProps = (map.props ?? []).filter((p) => !p.buildingId);
    const outdoorKinds = new Set(outdoorProps.map((p) => p.kind));

    const expectedKinds = [
      "CONSTRUCTION_SCAFFOLD",
      "CONSTRUCTION_BARRIER",
      "MINI_CRANE",
      "STONE_LANTERN",
      "WOODEN_GAZEBO",
      "POND_BRIDGE",
      "OUTDOOR_CAFE_TABLE",
      "NEON_STREET_SIGN",
      "NEON_ARCH_SIGN",
      "PAPER_LANTERN_POST",
      "FLOODLIGHT_TOWER",
      "CARGO_CONTAINER",
      "STREET_STALL",
      "BIKE_RACK",
    ] as const;

    for (const kind of expectedKinds) {
      expect(outdoorKinds.has(kind), `Outdoor map should include ${kind}`).toBe(true);
    }

    // Street-level neons sit at z = 0
    for (const p of outdoorProps.filter(
      (prop) => prop.kind === "NEON_STREET_SIGN" || prop.kind === "NEON_ARCH_SIGN",
    )) {
      expect(p.z).toBe(0);
    }

    // Scenic ponds in S3 (35..37, 13..14) and S7 (66..68, 31..32) have WATER + walkable BRIDGE
    expect(getTileAt(map, 35, 13, 0)).toBe("WATER");
    expect(getTileAt(map, 36, 13, 0)).toBe("BRIDGE");
    expect(isTileWalkable(map, 36, 13, 0)).toBe(true);

    expect(getTileAt(map, 66, 31, 0)).toBe("WATER");
    expect(getTileAt(map, 67, 31, 0)).toBe("BRIDGE");
    expect(isTileWalkable(map, 67, 31, 0)).toBe(true);

    // Zero blocked doors or stairs in any enterable building
    for (const b of map.buildings) {
      if (b.isLockedPreset || b.doors.length === 0) continue;
      const entry = { x: b.doors[0].x, y: b.doors[0].y, z: 0 as const };
      expect(isTileWalkable(map, entry.x, entry.y, 0)).toBe(true);
      for (const door of b.doors) {
        expect(findShortestPath(map, entry, { x: door.x, y: door.y, z: 0 }, 40)).not.toBeNull();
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
        expect(findShortestPath(map, entry, st.from, 40)).not.toBeNull();
      }
    }

    // Zero blocked transit entrances / stops / ferry docks
    const hub = getNearestWalkableTile(map, map.spawnPoint);
    for (const st of map.transitStations ?? []) {
      const surfacePos = st.surfaceEntrancePos ?? st.pos;
      expect(isTileWalkable(map, surfacePos.x, surfacePos.y, surfacePos.z)).toBe(true);
      if (surfacePos.z === 0) {
        expect(
          findShortestPath(map, hub, surfacePos, 180),
          `Transit station ${st.id} should be reachable`,
        ).not.toBeNull();
      }
    }
  });
});
