import { describe, expect, it } from "vitest";
import {
  BOUNDED_INTRUDER_WARN_RADIUS,
  BOUNDED_OWNER_SENSE_RADIUS,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  MAX_MARKED_DOSSIERS,
  MOBILITY_GEAR_DURATION_TURNS,
  SENSE_MAGIC_COOLDOWN_TURNS,
  SENSE_MAGIC_LOS_PING_RADIUS,
  SENSE_MAGIC_MANA_COST,
  SENSE_MAGIC_NO_LOS_PING_RADIUS,
  SENSE_MAGIC_RANGE,
  TRACKS_SEARCH_RADIUS,
  buildMorningActivityHotspots,
  buildVisibleBoundedFieldsForViewer,
  computeMasterDerived,
  computeSenseMagicTarget,
  computeServantDerived,
  createCityMap,
  createMvpSectorMap,
  getBoundedIntruderWarnRadius,
  getBoundedOwnerSenseRadius,
  hasLineOfSight,
  isTileWalkable,
  recordMarkedNpcFootprint,
  resolveCombatTurn,
  type AuthoritativeBoundedField,
  type AuthoritativeFootprintMark,
  type AuthoritativeNpcState,
  type CombatPlayerState,
  type GridCoord,
} from "../index.js";

function makePlayer(
  id: string,
  name: string,
  masterId: string,
  servantId: string,
  pos: GridCoord,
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
    servantPos: { ...pos },
    servantMaterialized: false,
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
    ammo: { originBullets: 0, c4Charges: 0 },
    boundedFieldKits: { lv2: 0, lv3: 0, lv4: 0 },
    commandSeals: 3,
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

function findOpenPair(
  map: ReturnType<typeof createCityMap>,
  dx: number,
): [GridCoord, GridCoord] {
  for (let y = 6; y < map.height - 6; y++) {
    for (let x = 6; x < map.width - dx - 6; x++) {
      const a: GridCoord = { x, y, z: 0 };
      const b: GridCoord = { x: x + dx, y, z: 0 };
      if (
        isTileWalkable(map, a.x, a.y, 0) &&
        isTileWalkable(map, b.x, b.y, 0) &&
        hasLineOfSight(map, a, b).visible
      ) {
        return [a, b];
      }
    }
  }
  throw new Error(`Could not find open pair with dx=${dx}`);
}

describe("Shared Overhaul: Sense Magic, Marked Dossiers, Tracks, Bounded Passive Sense & Hotspots", () => {
  it("exports expected overhaul constants and helper functions", () => {
    expect(MOBILITY_GEAR_DURATION_TURNS).toBe(48);
    expect(SENSE_MAGIC_RANGE).toBe(10);
    expect(SENSE_MAGIC_COOLDOWN_TURNS).toBe(3);
    expect(SENSE_MAGIC_MANA_COST).toBe(10);
    expect(SENSE_MAGIC_LOS_PING_RADIUS).toBe(2);
    expect(SENSE_MAGIC_NO_LOS_PING_RADIUS).toBe(4);
    expect(MAX_MARKED_DOSSIERS).toBe(2);
    expect(TRACKS_SEARCH_RADIUS).toBe(15);

    expect(computeSenseMagicTarget(1)).toBe(5);
    expect(computeSenseMagicTarget(62)).toBe(62);
    expect(computeSenseMagicTarget(120)).toBe(95);

    expect(BOUNDED_OWNER_SENSE_RADIUS).toEqual({ 1: 7, 2: 8, 3: 10, 4: 12 });
    expect(BOUNDED_INTRUDER_WARN_RADIUS).toEqual({ 1: 5, 2: 6, 3: 7, 4: 8 });
    expect(getBoundedOwnerSenseRadius(3)).toBe(10);
    expect(getBoundedIntruderWarnRadius(4)).toBe(8);
  });

  it("resolves SENSE_MAGIC with 10 Mana, 3t CD, 2t LOS ping, 4t no-LOS ping, and Ryuunosuke weak signature", () => {
    const map = createCityMap("A");
    const [casterPos, rivalPos] = findOpenPair(map, 5);

    // 1) No rivals in range
    const soloCaster = makePlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", casterPos);
    const farRival = makePlayer("p2", "Waver", "waver", "iskandar", {
      x: Math.min(map.width - 2, casterPos.x + 25),
      y: Math.min(map.height - 2, casterPos.y + 25),
      z: 0,
    });
    soloCaster.pendingMasterAction = { actor: "MASTER", slot: "SENSE_MAGIC" };

    const emptyOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [soloCaster, farRival],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });

    expect(emptyOut.players[0].mana).toBe(soloCaster.mana - SENSE_MAGIC_MANA_COST);
    expect(emptyOut.players[0].senseMagicCooldownTurns).toBe(SENSE_MAGIC_COOLDOWN_TURNS - 1);
    expect(emptyOut.senseMagicPulses).toHaveLength(1);
    expect(emptyOut.senseMagicPulses[0].detectedCount).toBe(0);
    expect(emptyOut.senseMagicPulses[0].pings).toHaveLength(0);
    expect(emptyOut.senseMagicPulses[0].message).toBe("No Magi detected within 10 tiles.");
    expect(
      emptyOut.personalAlerts.some(
        (a) => a.recipientPlayerId === "p1" && a.kind === "SENSE_MAGIC_RESULT",
      ),
    ).toBe(true);

    // 2) Cooldown blocks immediate recast
    const onCd = emptyOut.players[0];
    onCd.pendingMasterAction = { actor: "MASTER", slot: "SENSE_MAGIC" };
    const cdOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [onCd, farRival],
      traps: [],
    });
    expect(cdOut.senseMagicPulses).toHaveLength(0);
    expect(cdOut.players[0].senseMagicCooldownTurns).toBe(SENSE_MAGIC_COOLDOWN_TURNS - 2);

    // 3) Rival in LOS -> 2t ping & Notebook Master progress
    const casterLos = makePlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", casterPos);
    const rivalLos = makePlayer("p2", "Waver", "waver", "iskandar", rivalPos);
    casterLos.pendingMasterAction = { actor: "MASTER", slot: "SENSE_MAGIC" };

    const losOut = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 5,
      trigger: "ALL_READY",
      players: [casterLos, rivalLos],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });

    expect(losOut.senseMagicPulses).toHaveLength(1);
    expect(losOut.senseMagicPulses[0].detectedCount).toBe(1);
    expect(losOut.senseMagicPulses[0].pings).toHaveLength(1);
    expect(losOut.senseMagicPulses[0].pings[0].inLos).toBe(true);
    expect(losOut.senseMagicPulses[0].pings[0].radius).toBe(2);
    expect(losOut.senseMagicPulses[0].message).toBe("A Magus was detected within 10 tiles!");
    expect(
      losOut.notebookDeltas.find((d) => d.viewerPlayerId === "p1" && d.targetPlayerId === "p2")
        ?.masterDelta,
    ).toBeGreaterThan(0);

    // 4) Out-of-LOS via smoke cloud: regular rival emits 4t ping; Ryuunosuke emits NO ping & weak signature
    const smokeCenter: GridCoord = {
      x: Math.round((casterPos.x + rivalPos.x) / 2),
      y: Math.round((casterPos.y + rivalPos.y) / 2),
      z: 0,
    };

    const casterSmokeA = makePlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", casterPos);
    const regularRival = makePlayer("p2", "Kayneth", "kayneth", "diarmuid", rivalPos);
    casterSmokeA.pendingMasterAction = { actor: "MASTER", slot: "SENSE_MAGIC" };
    const noLosRegularOut = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 6,
      trigger: "ALL_READY",
      players: [casterSmokeA, regularRival],
      traps: [],
      smokeClouds: [
        { id: "sm1", ownerPlayerId: "p1", center: smokeCenter, radius: 1, turnsRemaining: 2 },
      ],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(noLosRegularOut.senseMagicPulses[0].pings).toHaveLength(1);
    expect(noLosRegularOut.senseMagicPulses[0].pings[0].inLos).toBe(false);
    expect(noLosRegularOut.senseMagicPulses[0].pings[0].radius).toBe(4);
    expect(noLosRegularOut.senseMagicPulses[0].weakSignatureCount).toBe(0);

    const casterSmokeB = makePlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", casterPos);
    const ryuuRival = makePlayer("p3", "Ryuunosuke", "ryuunosuke", "gilles", rivalPos);
    casterSmokeB.pendingMasterAction = { actor: "MASTER", slot: "SENSE_MAGIC" };
    const ryuuOut = resolveCombatTurn({
      map,
      turnNumber: 6,
      day: 1,
      turnInDay: 7,
      trigger: "ALL_READY",
      players: [casterSmokeB, ryuuRival],
      traps: [],
      smokeClouds: [
        { id: "sm2", ownerPlayerId: "p1", center: smokeCenter, radius: 1, turnsRemaining: 2 },
      ],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(ryuuOut.senseMagicPulses[0].detectedCount).toBe(1);
    expect(ryuuOut.senseMagicPulses[0].weakSignatureCount).toBe(1);
    expect(ryuuOut.senseMagicPulses[0].pings).toHaveLength(0);
    expect(ryuuOut.senseMagicPulses[0].message).toContain("extremely faint");

    // 4b) Ryuunosuke in direct LOS -> STILL emits NO ping & weak signature only
    const casterRyuuLos = makePlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", casterPos);
    const ryuuLosRival = makePlayer("p3", "Ryuunosuke", "ryuunosuke", "gilles", rivalPos);
    casterRyuuLos.pendingMasterAction = { actor: "MASTER", slot: "SENSE_MAGIC" };
    const ryuuLosOut = resolveCombatTurn({
      map,
      turnNumber: 6,
      day: 1,
      turnInDay: 7,
      trigger: "ALL_READY",
      players: [casterRyuuLos, ryuuLosRival],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(ryuuLosOut.senseMagicPulses[0].detectedCount).toBe(1);
    expect(ryuuLosOut.senseMagicPulses[0].weakSignatureCount).toBe(1);
    expect(ryuuLosOut.senseMagicPulses[0].pings).toHaveLength(0);
    expect(ryuuLosOut.senseMagicPulses[0].message).toContain("extremely faint");

    // 5) Mixed: both regular rival and Ryuunosuke out of LOS
    const casterMixed = makePlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", casterPos);
    casterMixed.pendingMasterAction = { actor: "MASTER", slot: "SENSE_MAGIC" };
    const mixedOut = resolveCombatTurn({
      map,
      turnNumber: 7,
      day: 1,
      turnInDay: 8,
      trigger: "ALL_READY",
      players: [casterMixed, regularRival, ryuuRival],
      traps: [],
      smokeClouds: [
        { id: "sm3", ownerPlayerId: "p1", center: smokeCenter, radius: 1, turnsRemaining: 2 },
      ],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(mixedOut.senseMagicPulses[0].detectedCount).toBe(2);
    expect(mixedOut.senseMagicPulses[0].weakSignatureCount).toBe(1);
    expect(mixedOut.senseMagicPulses[0].pings).toHaveLength(1);
    expect(mixedOut.senseMagicPulses[0].message).toContain("extremely faint signature that could not be pinpointed");
  });

  it("supports anytime Tracks (DAY & NIGHT) with max 2 marked dossiers, marked NPC footprints, and pruning dead targets", () => {
    const map = createCityMap("A");
    const [trackerPos, nearPos] = findOpenPair(map, 6);

    const tracker = makePlayer("p1", "Waver", "waver", "iskandar", trackerPos);
    tracker.markedDossierEntityIds = ["civ_p2", "npc_mark_1"];
    tracker.pendingMasterAction = { actor: "MASTER", slot: "SEARCH_FOOTPRINTS" };

    const rival = makePlayer("p2", "Kirei", "kirei", "hassan", nearPos);
    const deadNpc: AuthoritativeNpcState = {
      npcId: "npc_mark_1",
      publicEntityId: "npc_mark_1",
      appearanceId: "npc_m_01",
      fullName: "Kenji Sato",
      homeSectorId: 1,
      nightShift: false,
      pos: { ...nearPos },
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1,
      lastMoveDistance: 1,
      alive: false, // will be pruned at turn end
    };

    const footprints: AuthoritativeFootprintMark[] = [
      {
        ownerPlayerId: "p2",
        trailIndex: 2,
        colorHex: "#fb7185",
        pos: { ...nearPos },
        dirX: 1,
        dirY: 0,
        turnNumber: 1,
      },
      {
        ownerPlayerId: "p99", // unmarked -> should NOT be tagged
        trailIndex: 5,
        colorHex: "#c084fc",
        pos: { ...nearPos },
        dirX: 0,
        dirY: 1,
        turnNumber: 1,
      },
    ];
    recordMarkedNpcFootprint({
      footprints,
      npcPublicEntityId: "npc_mark_1",
      prevPos: { x: nearPos.x - 1, y: nearPos.y, z: 0 },
      newPos: nearPos,
      turnNumber: 1,
      markedEntityIds: new Set(["npc_mark_1"]),
    });
    recordMarkedNpcFootprint({
      footprints,
      npcPublicEntityId: "npc_unmarked",
      prevPos: { x: nearPos.x - 1, y: nearPos.y, z: 0 },
      newPos: nearPos,
      turnNumber: 1,
      markedEntityIds: new Set(["npc_mark_1"]),
    });
    expect(footprints).toHaveLength(3); // p2, p99, npc_mark_1 (not npc_unmarked)

    // Works during DAY (turnInDay = 4)
    const out = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 4,
      trigger: "ALL_READY",
      players: [tracker, rival],
      traps: [],
      npcs: [deadNpc],
      footprints,
      reactionCheckMode: "FORCE_PASS",
    });

    expect(out.players[0].footprintsRevealedUntilTurn).toBe(3);
    expect(out.footprints.find((f) => f.ownerPlayerId === "p2")?.markedSlot).toBe(1);
    expect(out.footprints.find((f) => f.ownerPlayerId === "npc_mark_1")?.markedSlot).toBe(2);
    expect(out.footprints.find((f) => f.ownerPlayerId === "p99")?.markedSlot).toBeUndefined();
    // Dead NPC pruned from markedDossierEntityIds at turn end
    expect(out.players[0].markedDossierEntityIds).toEqual(["civ_p2"]);

    const alert = out.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "FOOTPRINTS_RESULT",
    );
    expect(alert?.message).toContain("Revealed 2 marked footprint mark(s)");
  });

  it("triggers Bounded Field Passive Sense alerts for owner (7/8/10/12) and Fog-safe warning for intruder (5/6/7/8)", () => {
    const map = createMvpSectorMap();
    const b = map.buildings.find((bld) => bld.id === "b2_warehouse")!;
    const field: AuthoritativeBoundedField = {
      id: "bf_lv1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: b.id,
      sectorId: b.sectorId ?? 1,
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

    // VisibleBoundedField.auraRadius uses BOUNDED_OWNER_SENSE_RADIUS[level]
    const vis = buildVisibleBoundedFieldsForViewer({
      map,
      boundedFields: [field],
      viewerPlayerId: "p1",
      viewerMasterId: "kayneth",
      viewerMasterInt: 70,
      notebookByTargetId: new Map(),
      slotByPlayerId: new Map([["p1", 1]]),
    });
    expect(vis.visibleBoundedFields[0].auraRadius).toBe(7);

    const owner = makePlayer("p1", "Kayneth", "kayneth", "diarmuid", {
      x: b.x + 2,
      y: b.y + 2,
      z: 0,
    });
    // Place intruder 4 tiles away from building perimeter (<= 5 intruder warn & <= 7 owner sense)
    const intruder = makePlayer("p2", "Ryuunosuke", "ryuunosuke", "gilles", {
      x: Math.max(1, b.x - 4),
      y: b.y + 2,
      z: 0,
    });

    const out = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 5,
      trigger: "ALL_READY",
      players: [owner, intruder],
      traps: [],
      boundedFields: [field],
    });

    const ownerAlert = out.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "BOUNDED_SENSE_MAGUS",
    );
    expect(ownerAlert).toBeDefined();
    expect(ownerAlert?.message).toContain("faint magical presence");

    const intruderAlert = out.personalAlerts.find(
      (a) => a.recipientPlayerId === "p2" && a.kind === "BOUNDED_TERRITORY_WARNING",
    );
    expect(intruderAlert).toBeDefined();
    // Fog-safe: no buildingId or owner name leaked
    expect(intruderAlert?.message).not.toContain(b.id);
    expect(intruderAlert?.message.toLowerCase()).not.toContain("kayneth");
  });

  it("builds up to 2 anonymized Morning Newspaper activity hotspots", () => {
    const map = createCityMap("A");
    const hotspots = buildMorningActivityHotspots(map, { 1: 2, 3: 6, 5: 4, 2: 0 });
    expect(hotspots).toHaveLength(2);
    expect(hotspots[0].sectorId).toBe(3);
    expect(hotspots[0].summary).toContain("Heavy");
    expect(hotspots[1].sectorId).toBe(5);
    expect(hotspots[1].summary).toContain("Noticeable");
    expect(buildMorningActivityHotspots(map, undefined)).toEqual([]);
  });
});
