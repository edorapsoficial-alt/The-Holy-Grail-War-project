import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  NIGHT_NPCS_PER_DISTRICT,
  advanceNpcsOneTurn,
  buildPlayerView,
  computeIdentifyServantTarget,
  computeInvestigatePeopleTarget,
  computeMasterDerived,
  computeSearchFootprintsTarget,
  computeServantDerived,
  createCityMap,
  isNpcActiveInPhase,
  isPosInsideBuildingInterior,
  isPosOnBuildingFootprint,
  isTileWalkable,
  isValidCommandSealTeleportTarget,
  resolveCombatTurn,
  spawnInitialNpcs,
  type AuthoritativeBoundedField,
  type CombatPlayerState,
  type GridCoord,
} from "../index.js";

function makePlayer(
  id: string,
  name: string,
  masterId: string,
  servantId: string,
  pos: GridCoord,
  servantPos = pos,
  servantMaterialized = false,
): CombatPlayerState {
  const m = FATE_ZERO_MASTERS.find((x) => x.id === masterId)!;
  const s = FATE_ZERO_SERVANTS.find((x) => x.id === servantId)!;
  const md = computeMasterDerived(m.stats, m.passiveFlags);
  const sd = computeServantDerived(s.stats, s);

  return {
    playerId: id,
    publicEntityId: `civ_${id}`,
    publicServantId: `srv_${id}`,
    displayName: name,
    masterId,
    servantId,
    pos: { ...pos },
    servantPos: { ...servantPos },
    servantMaterialized,
    hp: md.hpMax,
    hpMax: md.hpMax,
    mana: md.manaMax,
    manaMax: md.manaMax,
    stamina: md.staminaMax,
    staminaMax: md.staminaMax,
    shield: 0,
    servantHp: sd.hpMax,
    servantHpMax: sd.hpMax,
    servantMana: sd.manaMax,
    servantManaMax: sd.manaMax,
    servantShield: 0,
    invisibleAirActive: false,
    movementMode: "EXPLORATION",
    combatCooldownTurns: 0,
    eliminated: false,
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: {
      originBullets: masterId === "kiritsugu" ? 3 : 0,
      c4Charges: masterId === "kiritsugu" ? 2 : 0,
    },
    boundedFieldKits: { lv2: 0, lv3: 0, lv4: 0 },
    commandSeals: 3,
    isSleeping: false,
    sleepHealServant: false,
    campingTurns: 0,
    wokenByAlarm: false,
    yen: 300,
    pendingMovePath: [],
    pendingSprint: false,
    pendingStairTarget: null,
    pendingServantMovePath: [],
    pendingMasterAction: null,
    pendingServantAction: null,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
  };
}

function getInteriorTile(
  map: ReturnType<typeof createCityMap>,
  buildingId: string,
): { x: number; y: number; z: 0 } {
  const b = map.buildings.find((bld) => bld.id === buildingId)!;
  for (let ty = b.y + 1; ty < b.y + b.height - 1; ty++) {
    for (let tx = b.x + 1; tx < b.x + b.width - 1; tx++) {
      const c = { x: tx, y: ty, z: 0 as const };
      if (isPosInsideBuildingInterior(map, b, c) && isTileWalkable(map, tx, ty, 0)) {
        return c;
      }
    }
  }
  return { x: b.x + 1, y: b.y + 1, z: 0 };
}

function getOutsideDoorTile(
  map: ReturnType<typeof createCityMap>,
  b: ReturnType<typeof createCityMap>["buildings"][number],
  stepsOutside = 1,
): { x: number; y: number; z: 0 } {
  const d = b.doors[0];
  for (const [dx, dy] of [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ] as const) {
    const first = { x: d.x + dx, y: d.y + dy, z: 0 as const };
    if (!isPosOnBuildingFootprint(b, first) && isTileWalkable(map, first.x, first.y, 0)) {
      const target = { x: d.x + dx * stepsOutside, y: d.y + dy * stepsOutside, z: 0 as const };
      if (isTileWalkable(map, target.x, target.y, 0)) {
        return target;
      }
      return first;
    }
  }
  return { x: d.x, y: d.y - stepsOutside, z: 0 };
}

describe("Subphase 2.3.1 — Investigation, Night NPCs, Permanent Deaths, Newspaper & Strict Skill LOS", () => {
  const map = createCityMap("PRESET_A");
  const baseBuilding = map.buildings.find((b) => b.isEmptyForBase && !b.isLockedPreset)!;
  const baseInterior = getInteriorTile(map, baseBuilding.id);
  const door = baseBuilding.doors[0];

  it("records multi-player colored LOS footprints, halves Kiritsugu night trails, reveals on Search Footprints, and clears at Dawn", () => {
    // Pick a contiguous 3-tile walkable street row near spawnPoint
    let rowY = map.spawnPoint.y;
    let baseX = map.spawnPoint.x;
    outer: for (let y = Math.max(2, map.spawnPoint.y - 4); y <= map.spawnPoint.y + 4; y++) {
      for (let x = Math.max(2, map.spawnPoint.x - 4); x <= map.spawnPoint.x + 4; x++) {
        if (
          isTileWalkable(map, x, y, 0) &&
          isTileWalkable(map, x + 1, y, 0) &&
          isTileWalkable(map, x + 2, y, 0) &&
          isTileWalkable(map, x + 3, y, 0) &&
          isTileWalkable(map, x + 2, y + 1, 0) &&
          isTileWalkable(map, x + 2, y - 1, 0)
        ) {
          baseX = x;
          rowY = y;
          break outer;
        }
      }
    }
    const trackerPos = { x: baseX, y: rowY, z: 0 as const };
    const sharedTile = { x: baseX + 2, y: rowY, z: 0 as const };

    const p1 = makePlayer("p1", "Waver", "waver", "iskandar", trackerPos);
    const walkerA = makePlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", {
      x: baseX + 1,
      y: rowY,
      z: 0,
    });
    const walkerB = makePlayer("p3", "Kiritsugu", "kiritsugu", "artoria", {
      x: baseX + 2,
      y: rowY + 1,
      z: 0,
    });

    // Daytime attempt works now (anytime Tracks), requiring marked dossiers to reveal footprints
    p1.pendingMasterAction = { actor: "MASTER", slot: "SEARCH_FOOTPRINTS" };
    const dayNoMarks = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 5,
      trigger: "ALL_READY",
      players: [p1, walkerA],
      traps: [],
    });
    const dayNoMarksAlert = dayNoMarks.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "FOOTPRINTS_RESULT",
    );
    expect(dayNoMarksAlert?.message).toContain("No marked dossiers");

    // Daytime attempt WITH marked dossiers succeeds and reveals footprints within 15t
    const p1Night = makePlayer("p1", "Waver", "waver", "iskandar", trackerPos);
    p1Night.markedDossierEntityIds = [walkerA.publicEntityId, walkerB.publicEntityId];
    p1Night.pendingMasterAction = { actor: "MASTER", slot: "SEARCH_FOOTPRINTS" };
    walkerA.pendingMovePath = [sharedTile, { x: baseX + 3, y: rowY, z: 0 }];
    walkerB.pendingMovePath = [sharedTile, { x: baseX + 2, y: rowY - 1, z: 0 }];

    const nightPass = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [p1Night, walkerA, walkerB],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    const passAlert = nightPass.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "FOOTPRINTS_RESULT",
    );
    expect(passAlert?.message).toContain("marked footprint mark(s)");
    expect(nightPass.players[0].footprintsRevealedUntilTurn).toBe(3);

    // Tokiomi left 2 marks (step 1 & 2); Kiritsugu at Night skipped step 1 and left step 2 (1 mark)
    const tokMarks = nightPass.footprints.filter((f) => f.ownerPlayerId === "p2");
    const kirMarks = nightPass.footprints.filter((f) => f.ownerPlayerId === "p3");
    expect(tokMarks).toHaveLength(2);
    expect(kirMarks).toHaveLength(1);
    expect(tokMarks[0].colorHex).not.toBe(kirMarks[0].colorHex);
    expect(tokMarks[0].markedSlot).toBe(1);
    expect(kirMarks[0].markedSlot).toBe(2);

    // Next turn, Dawn rollover (turnInDay 24 -> 1) clears all accumulated footprints
    const dawnRes = resolveCombatTurn({
      map,
      turnNumber: 24,
      day: 1,
      turnInDay: 24,
      trigger: "ALL_READY",
      players: nightPass.players,
      traps: nightPass.traps,
      footprints: nightPass.footprints,
    });
    expect(dawnRes.footprints).toHaveLength(0);
    expect(dawnRes.players[0].footprintsRevealedUntilTurn).toBe(0);

    // Nighttime FORCE_FAIL fails cleanly when targets are marked
    const p1Fail = makePlayer("p1", "Waver", "waver", "iskandar", trackerPos);
    p1Fail.markedDossierEntityIds = [walkerA.publicEntityId];
    p1Fail.pendingMasterAction = { actor: "MASTER", slot: "SEARCH_FOOTPRINTS" };
    const nightFail = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [p1Fail, walkerA],
      traps: [],
      reactionCheckMode: "FORCE_FAIL",
    });
    const failAlert = nightFail.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "FOOTPRINTS_RESULT",
    );
    expect(failAlert?.message).toContain("failed");
  });

  it("computes rebalanced Identify Servant, Investigate People & Footprints INT targets, grants +5%/Day global Master progress at Dawn, and blocks Investigate People through sealed Bounded Fields", () => {
    expect(computeIdentifyServantTarget(100, 20)).toBe(0);
    expect(computeIdentifyServantTarget(100, 40)).toBe(0);
    expect(computeIdentifyServantTarget(100, 50)).toBe(65);
    expect(computeIdentifyServantTarget(100, 60)).toBe(78);
    expect(computeIdentifyServantTarget(100, 80)).toBe(90);
    expect(computeIdentifyServantTarget(65, 20)).toBe(0);
    expect(computeIdentifyServantTarget(65, 50)).toBe(48);
    expect(computeIdentifyServantTarget(65, 80)).toBe(73);
    expect(computeInvestigatePeopleTarget(35, 0)).toBe(53);
    expect(computeSearchFootprintsTarget(35)).toBe(48);

    // Master-only LOS on Investigate People + Dawn +5% (+50 pts) global Master delta
    const camper = makePlayer("p1", "Camper", "kayneth", "diarmuid", {
      x: door.x,
      y: door.y - 1,
      z: 0,
    });
    const field: AuthoritativeBoundedField = {
      id: "bf_sec",
      publicFieldId: "bf_pub_sec",
      ownerPlayerId: "p1",
      buildingId: baseBuilding.id,
      sectorId: baseBuilding.sectorId ?? 1,
      level: 1,
      hp: 200,
      hpMax: 200,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    const investigator = makePlayer(
      "p2",
      "Waver",
      "waver",
      "iskandar",
      { x: door.x, y: door.y + 1, z: 0 },
      { x: door.x, y: door.y + 1, z: 0 },
      false,
    );
    investigator.pendingMasterAction = { actor: "MASTER", slot: "INVESTIGATE_PEOPLE" };

    // On turnInDay = 24 -> nextDay = 2 (Dawn rollover grants +50 Master pts globally)
    const dawnRes = resolveCombatTurn({
      map,
      turnNumber: 24,
      day: 1,
      turnInDay: 24,
      trigger: "ALL_READY",
      players: [camper, investigator],
      traps: [],
      boundedFields: [field],
      reactionCheckMode: "FORCE_PASS",
    });

    // Blocked by sealed Bounded Field door: Investigate People finds 0 targets, only Dawn +50 applies
    const invToCamper = dawnRes.notebookDeltas.find(
      (d) => d.viewerPlayerId === "p2" && d.targetPlayerId === "p1",
    );
    expect(invToCamper?.masterDelta).toBe(50);
    expect(dawnRes.nextDay).toBe(2);
  });

  it("spawns 20/district Day NPCs and 4/district Night NPCs, filters Night view, and persists Permanent NPC Deaths into killedNpcs", () => {
    const npcs = spawnInitialNpcs(map, 140);
    expect(npcs).toHaveLength(140);

    const nightNpcs = npcs.filter((n) => isNpcActiveInPhase(n, "NIGHT"));
    const dayNpcs = npcs.filter((n) => isNpcActiveInPhase(n, "DAY"));
    expect(dayNpcs).toHaveLength(140);
    // 4 night-shift NPCs per active district route (3-5/district per GDD)
    const activeDistrictsCount = new Set(npcs.map((n) => n.homeSectorId)).size;
    expect(nightNpcs).toHaveLength(activeDistrictsCount * NIGHT_NPCS_PER_DISTRICT);

    const { movedCount } = advanceNpcsOneTurn(
      map,
      npcs,
      new Set(),
      () => 0.5,
      undefined,
      "NIGHT",
    );
    expect(movedCount).toBeLessThanOrEqual(nightNpcs.length);

    // Pick a walkable street tile adjacent to spawnPoint and test Permanent NPC Death via Gate of Babylon
    const targetStreet = { x: map.spawnPoint.x + 2, y: map.spawnPoint.y, z: 0 as const };
    const doomedNpc = {
      ...npcs[0],
      alive: true,
      nightShift: true,
      pos: targetStreet,
    };
    const offShiftNpc = {
      ...npcs[1],
      alive: true,
      nightShift: false,
      pos: { x: map.spawnPoint.x + 1, y: map.spawnPoint.y, z: 0 as const },
    };

    // Night view excludes off-shift NPCs
    const nightView = buildPlayerView({
      map,
      viewer: { playerId: "p1", pos: map.spawnPoint },
      allPlayers: [],
      npcs: [doomedNpc, offShiftNpc],
      dayPhase: "NIGHT",
      includeDebugGm: false,
    });
    expect(nightView.visibleCivilians.map((c) => c.publicEntityId)).toEqual([
      doomedNpc.publicEntityId,
    ]);

    const gil = makePlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", map.spawnPoint, map.spawnPoint, true);
    gil.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1", // Gate of Babylon 3x3
      targetTile: targetStreet,
    };

    const killTurn = resolveCombatTurn({
      map,
      turnNumber: 12,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [gil],
      traps: [],
      npcs: [doomedNpc],
    });

    expect(killTurn.killedNpcs).toHaveLength(1);
    expect(killTurn.killedNpcs[0].fullName).toBe(doomedNpc.fullName);
    expect(killTurn.npcs[0].alive).toBe(false);
    expect(isNpcActiveInPhase(killTurn.npcs[0], "DAY")).toBe(false);
  });

  it("blocks Gate of Babylon, Enuma Elish, Single Attacks, and Command Seal Teleport across walls or into Bounded Fields", () => {
    const outsideOrigin = getOutsideDoorTile(map, baseBuilding, 2);
    const northWallX =
      door.y === baseBuilding.y && door.x === baseBuilding.x + 2
        ? baseBuilding.x + 3
        : baseBuilding.x + 2;
    const northOutsidePos = { x: northWallX, y: baseBuilding.y - 1, z: 0 as const };
    const northInsidePos = { x: northWallX, y: baseBuilding.y + 1, z: 0 as const };
    const insideTarget = makePlayer("p1", "Kayneth", "kayneth", "diarmuid", baseInterior, northInsidePos, false);
    const attacker = makePlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", outsideOrigin, outsideOrigin, true);

    const activeField: AuthoritativeBoundedField = {
      id: "bf_wall",
      publicFieldId: "bf_pub_wall",
      ownerPlayerId: "p1",
      buildingId: baseBuilding.id,
      sectorId: baseBuilding.sectorId ?? 1,
      level: 1,
      hp: 400,
      hpMax: 400,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };

    // 1) Command Seal Teleport from inside building out to street across wall/door is blocked
    expect(
      isValidCommandSealTeleportTarget(
        map,
        baseInterior,
        outsideOrigin,
        new Set([`${door.x},${door.y},0`]),
      ),
    ).toBe(false);

    // 2) Gate of Babylon (TILE_AREA) cannot drop swords inside unrevealed Bounded Field or closed building
    attacker.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: baseInterior,
    };
    const gobBlocked = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [insideTarget, attacker],
      traps: [],
      boundedFields: [activeField],
      rngMode: "FORCE_HIT",
    });
    expect(gobBlocked.players[0].hp).toBe(insideTarget.hp);
    expect(gobBlocked.players[0].servantHp).toBe(insideTarget.servantHp);

    // 3) Enuma Elish (NP LINE) stops at wall / Bounded Field — does NOT pierce unrevealed building to kill interior units!
    const atk3 = makePlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", outsideOrigin, outsideOrigin, true);
    atk3.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: baseInterior,
    };
    const eaBlocked = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [insideTarget, atk3],
      traps: [],
      boundedFields: [activeField],
      rngMode: "FORCE_HIT",
    });
    expect(eaBlocked.players[0].hp).toBe(insideTarget.hp);
    expect(eaBlocked.players[0].servantHp).toBe(insideTarget.servantHp);
    expect(eaBlocked.boundedFields[0].hp).toBe(400);

    // 4) Even without a Bounded Field, firing Gate of Babylon outside a building wall does NOT splash inside through the wall
    const atk4 = makePlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", northOutsidePos, northOutsidePos, true);
    atk4.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: northOutsidePos,
    };
    const behindWallTarget = makePlayer("p1", "Kayneth", "kayneth", "diarmuid", northInsidePos);
    const splashBlocked = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 16,
      trigger: "ALL_READY",
      players: [behindWallTarget, atk4],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(splashBlocked.players[0].hp).toBe(behindWallTarget.hp);
  });
});
