import { describe, expect, it } from "vitest";
import {
  ALL_HANDCRAFTED_CITIZENS,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  addConsumableToInventory,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  generatePlayerCoverProfile,
  getCitizenById,
  getShopkeeperCitizen,
  hasLineOfSight,
  isTileWalkable,
  resolveCombatTurn,
  spawnInitialNpcs,
  type AuthoritativeNpcState,
  type CombatPlayerState,
  type GridCoord,
} from "../index.js";

function createTestPlayer(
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
    ammo: {
      originBullets: 0,
      c4Charges: 0,
      blackKeys: 0,
      pistolAmmo: 0,
      sniperAmmo: 0,
    },
    inventory: createEmptyInventory(),
    boundedFieldKits: { lv2: 0, lv3: 0, lv4: 0 },
    boundedRebuildCooldownTurns: 0,
    commandSeals: 3,
    campingTurns: 0,
    pendingMovePath: [],
    pendingSprint: false,
    pendingStairTarget: null,
    pendingServantMovePath: [],
    pendingServantStairTarget: null,
    investigationStreak: 0,
    turnsSinceInvestigation: 0,
    masterZocAttempts: 0,
    servantZocAttempts: 0,
    pendingMasterAction: null,
    pendingServantAction: null,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
  };
}

function giveInvestigateItem(player: CombatPlayerState, qty = 2): void {
  const res = addConsumableToInventory(
    player.inventory ?? createEmptyInventory(),
    "INVESTIGATE_PERSON",
    qty,
  );
  player.inventory = res.inventory;
}

function countInvestigateItem(player: CombatPlayerState): number {
  return (
    player.inventory?.consumables.find((c) => c.itemId === "INVESTIGATE_PERSON")
      ?.quantity ?? 0
  );
}

function findClearPositions(
  map: ReturnType<typeof createCityMap>,
  dx: number,
  requireLos = true,
): [GridCoord, GridCoord] {
  for (let y = 5; y < map.height - 5; y++) {
    for (let x = 5; x < map.width - dx - 5; x++) {
      const a: GridCoord = { x, y, z: 0 };
      const b: GridCoord = { x: x + dx, y, z: 0 };
      if (
        isTileWalkable(map, a.x, a.y, 0) &&
        isTileWalkable(map, b.x, b.y, 0) &&
        (!requireLos || hasLineOfSight(map, a, b).visible)
      ) {
        return [a, b];
      }
    }
  }
  throw new Error(`Could not find clear positions with dx=${dx}`);
}

describe("INVESTIGATE_PERSON & Civilian Dossier System", () => {
  it("inspects a normal NPC within Range 8 LOS, returns full profile, and consumes 1 item", () => {
    const map = createCityMap("A");
    const [viewerPos, npcPos] = findClearPositions(map, 4);

    const citizen = getCitizenById("s01_02")!;
    expect(citizen.shopkeeperOf).toBeUndefined();

    const viewer = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", viewerPos);
    giveInvestigateItem(viewer, 2);
    viewer.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "INVESTIGATE_PERSON",
      targetEntityId: "npc_s01_02",
      targetTile: npcPos,
    };

    const npcs: AuthoritativeNpcState[] = [
      {
        npcId: "npc_s01_02",
        publicEntityId: "npc_s01_02",
        appearanceId: "npc_m_02",
        fullName: citizen.name,
        homeSectorId: citizen.homeSectorId,
        nightShift: citizen.nightShift,
        pos: { ...npcPos },
        routeIndex: 0,
        waypointIndex: 0,
        direction: 1,
        lastMoveDistance: 0,
        alive: true,
        citizenId: citizen.id,
        age: citizen.age,
        birthplace: citizen.birthplace,
        job: citizen.job,
        hobby: citizen.hobby,
        bio: citizen.bio,
        routine: citizen.routine,
      },
    ];

    const out = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 8,
      trigger: "ALL_READY",
      players: [viewer],
      traps: [],
      npcs,
    });

    const updatedViewer = out.players.find((p) => p.playerId === "p1")!;
    expect(countInvestigateItem(updatedViewer)).toBe(1);
    expect(out.inspectedDossiers).toHaveLength(1);

    const entry = out.inspectedDossiers![0];
    expect(entry.viewerPlayerId).toBe("p1");
    expect(entry.dossier.fullName).toBe(citizen.name);
    expect(entry.dossier.age).toBe(citizen.age);
    expect(entry.dossier.birthplace).toBe(citizen.birthplace);
    expect(entry.dossier.job).toBe(citizen.job);
    expect(entry.dossier.hobby).toBe(citizen.hobby);
    expect(entry.dossier.isShopkeeper).toBe(false);
    expect(entry.dossier.shopkeeperOf).toBeUndefined();
    expect(entry.dossier.publicEntityId).toBe("npc_s01_02");
    expect(entry.dossier.inspectedAtTurn).toBe(1);

    const alert = out.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "PERSON_DOSSIER_RESULT",
    );
    expect(alert).toBeDefined();
    expect(alert!.message).toContain(citizen.name);
  });

  it("inspects a Shopkeeper NPC and includes isShopkeeper: true & shopkeeperOf", () => {
    const map = createCityMap("A");
    const [viewerPos, npcPos] = findClearPositions(map, 3);

    const keeper = getShopkeeperCitizen("DINER")!;
    expect(keeper).toBeDefined();
    expect(keeper.shopkeeperOf).toBe("DINER");

    const viewer = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", viewerPos);
    giveInvestigateItem(viewer, 1);
    viewer.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "INVESTIGATE_PERSON",
      targetTile: npcPos,
    };

    const npcs = spawnInitialNpcs(map, 180).filter((n) => n.citizenId === keeper.id);
    expect(npcs).toHaveLength(1);
    npcs[0].pos = { ...npcPos };
    npcs[0].nightShift = false;

    const out = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 9,
      trigger: "ALL_READY",
      players: [viewer],
      traps: [],
      npcs,
    });

    const updatedViewer = out.players.find((p) => p.playerId === "p1")!;
    expect(countInvestigateItem(updatedViewer)).toBe(0);
    expect(out.inspectedDossiers).toHaveLength(1);
    expect(out.inspectedDossiers![0].dossier.isShopkeeper).toBe(true);
    expect(out.inspectedDossiers![0].dossier.shopkeeperOf).toBe("DINER");
    expect(out.inspectedDossiers![0].dossier.fullName).toBe(keeper.name);
  });

  it("inspects a disguised Rival Player and returns their non-shopkeeper civilianProfile with zero Master/Servant leak", () => {
    const map = createCityMap("A");
    const [viewerPos, rivalPos] = findClearPositions(map, 5);

    const usedNames = new Set(ALL_HANDCRAFTED_CITIZENS.map((c) => c.name));
    const rivalCover = generatePlayerCoverProfile({
      usedNames,
      appearanceId: "npc_f_04",
      rng: () => 0.42,
    });

    const viewer = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", viewerPos);
    giveInvestigateItem(viewer, 1);
    viewer.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "INVESTIGATE_PERSON",
      targetEntityId: "civ_p2",
    };

    const rival = createTestPlayer("p2", "Waver Velvet", "waver", "iskandar", rivalPos);
    rival.civilianProfile = rivalCover;

    const out = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 10,
      trigger: "ALL_READY",
      players: [viewer, rival],
      traps: [],
      npcs: [],
    });

    const updatedViewer = out.players.find((p) => p.playerId === "p1")!;
    expect(countInvestigateItem(updatedViewer)).toBe(0);
    expect(out.inspectedDossiers).toHaveLength(1);

    const dossier = out.inspectedDossiers![0].dossier;
    expect(dossier.fullName).toBe(rivalCover.fullName);
    expect(dossier.age).toBe(rivalCover.age);
    expect(dossier.birthplace).toBe(rivalCover.birthplace);
    expect(dossier.job).toBe(rivalCover.job);
    expect(dossier.hobby).toBe(rivalCover.hobby);
    expect(dossier.isShopkeeper).toBe(false);
    expect(dossier.shopkeeperOf).toBeUndefined();
    expect(dossier.publicEntityId).toBe("civ_p2");
    expect(dossier.currentActivity).toBe("Walking through district");

    const serialized = JSON.stringify(dossier).toLowerCase();
    expect(serialized).not.toContain("waver");
    expect(serialized).not.toContain("iskandar");
    expect(serialized).not.toContain("master");
    expect(serialized).not.toContain("servant");
    expect(serialized).not.toContain("player");

    const alert = out.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "PERSON_DOSSIER_RESULT",
    );
    expect(alert).toBeDefined();
    expect(alert!.message).toContain(rivalCover.fullName);
    expect(alert!.message.toLowerCase()).not.toContain("waver");
    expect(alert!.message.toLowerCase()).not.toContain("master");
  });

  it("fails cleanly without consuming INVESTIGATE_PERSON when target is out of range (> 8t) or LOS-blocked", () => {
    const map = createCityMap("A");
    const [viewerPos, farPos] = findClearPositions(map, 10, false);

    const citizen = getCitizenById("s01_03")!;
    const viewer = createTestPlayer("p1", "Kirei", "kirei", "hassan", viewerPos);
    giveInvestigateItem(viewer, 1);
    viewer.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "INVESTIGATE_PERSON",
      targetEntityId: "npc_far",
    };

    const farNpc: AuthoritativeNpcState = {
      npcId: "npc_far",
      publicEntityId: "npc_far",
      appearanceId: "npc_m_03",
      fullName: citizen.name,
      homeSectorId: citizen.homeSectorId,
      nightShift: false,
      pos: { ...farPos },
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1,
      lastMoveDistance: 0,
      alive: true,
      citizenId: citizen.id,
    };

    const outFar = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 8,
      trigger: "ALL_READY",
      players: [viewer],
      traps: [],
      npcs: [farNpc],
    });

    const viewerAfterFar = outFar.players.find((p) => p.playerId === "p1")!;
    expect(countInvestigateItem(viewerAfterFar)).toBe(1);
    expect(outFar.inspectedDossiers).toHaveLength(0);
    expect(
      outFar.personalAlerts.some(
        (a) => a.recipientPlayerId === "p1" && a.kind === "PERSON_DOSSIER_RESULT",
      ),
    ).toBe(true);

    // LOS-blocked by smoke cloud between viewer and nearby NPC
    const [smokeViewerPos, nearPos] = findClearPositions(map, 3);
    const viewerSmoke = createTestPlayer("p1", "Kirei", "kirei", "hassan", smokeViewerPos);
    giveInvestigateItem(viewerSmoke, 1);
    viewerSmoke.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "INVESTIGATE_PERSON",
      targetEntityId: "npc_near",
    };

    const nearNpc: AuthoritativeNpcState = {
      ...farNpc,
      npcId: "npc_near",
      publicEntityId: "npc_near",
      pos: { ...nearPos },
    };

    const outSmoke = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 8,
      trigger: "ALL_READY",
      players: [viewerSmoke],
      traps: [],
      npcs: [nearNpc],
      smokeClouds: [
        {
          id: "smoke_block",
          ownerPlayerId: "p1",
          center: { x: smokeViewerPos.x + 1, y: smokeViewerPos.y, z: 0 },
          radius: 1,
          turnsRemaining: 2,
        },
      ],
    });

    const viewerAfterSmoke = outSmoke.players.find((p) => p.playerId === "p1")!;
    expect(countInvestigateItem(viewerAfterSmoke)).toBe(1);
    expect(outSmoke.inspectedDossiers).toHaveLength(0);
    expect(
      outSmoke.personalAlerts.some(
        (a) => a.recipientPlayerId === "p1" && a.kind === "PERSON_DOSSIER_RESULT",
      ),
    ).toBe(true);
  });

  describe("Investigate Life — INT Check, Daily Lockout & Blind Counter-Intel", () => {
    it("succeeds on NPC and rival Player (false cover dossier) without alerting rival", () => {
      const map = createCityMap("A");
      const [viewerPos, targetPos] = findClearPositions(map, 4);
      const citizen = ALL_HANDCRAFTED_CITIZENS[0];

      const viewer = createTestPlayer("p1", "Waver", "waver", "iskandar", viewerPos);
      viewer.pendingMasterAction = {
        actor: "MASTER",
        slot: "INVESTIGATE_LIFE",
        targetEntityId: "npc_life_1",
        targetTile: targetPos,
      };

      const npc: AuthoritativeNpcState = {
        npcId: citizen.id,
        citizenId: citizen.id,
        publicEntityId: "npc_life_1",
        appearanceId: "civ_coat_01",
        fullName: citizen.name,
        homeSectorId: citizen.homeSectorId,
        nightShift: false,
        pos: { ...targetPos },
        routeIndex: 0,
        waypointIndex: 0,
        direction: 1,
        lastMoveDistance: 1,
        alive: true,
        age: citizen.age,
        birthplace: citizen.birthplace,
        job: citizen.job,
        hobby: citizen.hobby,
        bio: citizen.bio,
        routine: citizen.routine,
      };

      const outNpc = resolveCombatTurn({
        map,
        turnNumber: 2,
        day: 1,
        turnInDay: 2,
        trigger: "ALL_READY",
        players: [viewer],
        traps: [],
        npcs: [npc],
        rngMode: "FORCE_HIT",
      });

      expect(outNpc.inspectedDossiers).toHaveLength(1);
      expect(outNpc.inspectedDossiers![0].dossier.fullName).toBe(citizen.name);
      expect(outNpc.players[0].investigateLifeFailedDayByEntity).toEqual({});

      // Success on rival Player: returns FALSE cover profile and sends NO BEING_WATCHED alert
      const cover = generatePlayerCoverProfile({ usedNames: new Set() });
      const rival = createTestPlayer("p2", "RealRival", "kariya", "lancelot", targetPos);
      rival.civilianProfile = cover;
      viewer.pendingMasterAction = {
        actor: "MASTER",
        slot: "INVESTIGATE_LIFE",
        targetEntityId: rival.publicEntityId,
        targetTile: targetPos,
      };

      const outRival = resolveCombatTurn({
        map,
        turnNumber: 3,
        day: 1,
        turnInDay: 3,
        trigger: "ALL_READY",
        players: [viewer, rival],
        traps: [],
        npcs: [],
        rngMode: "FORCE_HIT",
      });

      expect(outRival.inspectedDossiers).toHaveLength(1);
      expect(outRival.inspectedDossiers![0].dossier.fullName).toBe(cover.fullName);
      expect(outRival.inspectedDossiers![0].dossier.fullName).not.toBe("RealRival");
      expect(outRival.personalAlerts.some((a) => a.kind === "BEING_WATCHED")).toBe(false);
    });

    it("locks retrying until next Day on failure, alerts rival BEING_WATCHED, and hides target type from investigator", () => {
      const map = createCityMap("A");
      const [viewerPos, targetPos] = findClearPositions(map, 4);
      const citizen = ALL_HANDCRAFTED_CITIZENS[1];

      const viewerNpc = createTestPlayer("p1", "Waver", "waver", "iskandar", viewerPos);
      viewerNpc.pendingMasterAction = {
        actor: "MASTER",
        slot: "INVESTIGATE_LIFE",
        targetEntityId: "npc_fail_1",
        targetTile: targetPos,
      };
      const npc: AuthoritativeNpcState = {
        npcId: citizen.id,
        citizenId: citizen.id,
        publicEntityId: "npc_fail_1",
        appearanceId: "civ_coat_01",
        fullName: citizen.name,
        homeSectorId: citizen.homeSectorId,
        nightShift: false,
        pos: { ...targetPos },
        routeIndex: 0,
        waypointIndex: 0,
        direction: 1,
        lastMoveDistance: 1,
        alive: true,
      };

      const outNpcFail = resolveCombatTurn({
        map,
        turnNumber: 4,
        day: 1,
        turnInDay: 4,
        trigger: "ALL_READY",
        players: [viewerNpc],
        traps: [],
        npcs: [npc],
        rngMode: "FORCE_MISS",
      });
      expect(outNpcFail.inspectedDossiers).toHaveLength(0);
      expect(outNpcFail.players[0].investigateLifeFailedDayByEntity?.["npc_fail_1"]).toBe(1);
      const npcFailAlert = outNpcFail.personalAlerts.find(
        (a) => a.recipientPlayerId === "p1" && a.kind === "PERSON_DOSSIER_RESULT",
      )!;

      // Failure on rival Player: sends BEING_WATCHED to target, identical alert to investigator
      const viewerRival = createTestPlayer("p1", "Waver", "waver", "iskandar", viewerPos);
      const rival = createTestPlayer("p2", "Kirei", "kirei", "hassan", targetPos);
      rival.civilianProfile = generatePlayerCoverProfile({ usedNames: new Set() });
      viewerRival.pendingMasterAction = {
        actor: "MASTER",
        slot: "INVESTIGATE_LIFE",
        targetEntityId: rival.publicEntityId,
        targetTile: targetPos,
      };

      const outRivalFail = resolveCombatTurn({
        map,
        turnNumber: 4,
        day: 1,
        turnInDay: 4,
        trigger: "ALL_READY",
        players: [viewerRival, rival],
        traps: [],
        npcs: [],
        rngMode: "FORCE_MISS",
      });
      expect(outRivalFail.inspectedDossiers).toHaveLength(0);
      expect(outRivalFail.players[0].investigateLifeFailedDayByEntity?.[rival.publicEntityId]).toBe(1);
      const rivalWatched = outRivalFail.personalAlerts.find(
        (a) => a.recipientPlayerId === "p2" && a.kind === "BEING_WATCHED",
      );
      expect(rivalWatched?.message).toBe("You are being watched.");
      const rivalFailAlert = outRivalFail.personalAlerts.find(
        (a) => a.recipientPlayerId === "p1" && a.kind === "PERSON_DOSSIER_RESULT",
      )!;
      // Investigator gets the exact same failure message regardless of NPC vs rival Player
      expect(rivalFailAlert.message).toBe(npcFailAlert.message);

      // Same-day retry is blocked even with FORCE_HIT and does NOT re-alert target
      const viewerRetrySameDay = outRivalFail.players.find((p) => p.playerId === "p1")!;
      viewerRetrySameDay.pendingMasterAction = {
        actor: "MASTER",
        slot: "INVESTIGATE_LIFE",
        targetEntityId: rival.publicEntityId,
        targetTile: targetPos,
      };
      const outSameDay = resolveCombatTurn({
        map,
        turnNumber: 5,
        day: 1,
        turnInDay: 5,
        trigger: "ALL_READY",
        players: [viewerRetrySameDay, rival],
        traps: [],
        npcs: [],
        rngMode: "FORCE_HIT",
      });
      expect(outSameDay.inspectedDossiers).toHaveLength(0);
      expect(outSameDay.personalAlerts.some((a) => a.kind === "BEING_WATCHED")).toBe(false);

      // Next day (day: 2) unlocks retry and succeeds
      const viewerNextDay = outSameDay.players.find((p) => p.playerId === "p1")!;
      viewerNextDay.pendingMasterAction = {
        actor: "MASTER",
        slot: "INVESTIGATE_LIFE",
        targetEntityId: rival.publicEntityId,
        targetTile: targetPos,
      };
      const outNextDay = resolveCombatTurn({
        map,
        turnNumber: 13,
        day: 2,
        turnInDay: 1,
        trigger: "ALL_READY",
        players: [viewerNextDay, rival],
        traps: [],
        npcs: [],
        rngMode: "FORCE_HIT",
      });
      expect(outNextDay.inspectedDossiers).toHaveLength(1);
      expect(outNextDay.inspectedDossiers![0].dossier.fullName).toBe(
        rival.civilianProfile.fullName,
      );
    });

    it("does not set daily lockout or alert target when out of range or LOS-blocked", () => {
      const map = createCityMap("A");
      const [viewerPos, farPos] = findClearPositions(map, 11, false);
      const viewer = createTestPlayer("p1", "Waver", "waver", "iskandar", viewerPos);
      const rival = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", farPos);
      viewer.pendingMasterAction = {
        actor: "MASTER",
        slot: "INVESTIGATE_LIFE",
        targetEntityId: rival.publicEntityId,
        targetTile: farPos,
      };

      const outFar = resolveCombatTurn({
        map,
        turnNumber: 6,
        day: 1,
        turnInDay: 6,
        trigger: "ALL_READY",
        players: [viewer, rival],
        traps: [],
        npcs: [],
        rngMode: "FORCE_MISS",
      });
      expect(outFar.inspectedDossiers).toHaveLength(0);
      expect(outFar.players[0].investigateLifeFailedDayByEntity).toEqual({});
      expect(outFar.personalAlerts.some((a) => a.kind === "BEING_WATCHED")).toBe(false);
    });
  });
});
