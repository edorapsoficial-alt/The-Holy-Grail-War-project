import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  buildCommandSealNoticesForViewer,
  buildVisibleChurchContractsForViewer,
  canMasterSleepAt,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  findShortestPath,
  getEffectiveServantStats,
  isInsideChurchBuilding,
  isPosInsideBuildingInterior,
  isPosOnBuildingFootprint,
  isTileWalkable,
  resolveCombatTurn,
  type AuthoritativeBoundedField,
  type AuthoritativeChurchContract,
  type CombatPlayerState,
  type GridCoord,
  type NotebookProgressRecord,
} from "../index.js";

function createTestPlayer(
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
    invisibleAirActive: servantId === "artoria",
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

function getFirstInteriorTile(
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
  const door = b.doors[0];
  for (const [dx, dy] of [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ] as const) {
    const first = { x: door.x + dx, y: door.y + dy, z: 0 as const };
    if (!isPosOnBuildingFootprint(b, first) && isTileWalkable(map, first.x, first.y, 0)) {
      const target = { x: door.x + dx * stepsOutside, y: door.y + dy * stepsOutside, z: 0 as const };
      if (isTileWalkable(map, target.x, target.y, 0)) {
        return target;
      }
      return first;
    }
  }
  return { x: door.x, y: door.y - stepsOutside, z: 0 };
}

describe("Sleep System, Command Seals & Anti-Camping Contracts (Subphase 2.2.2)", () => {
  const map = createCityMap("PRESET_A");
  const hotel = map.buildings.find((b) => b.category === "HOTEL")!;
  const church = map.buildings.find((b) => b.shopType === "CHURCH")!;
  const emptyBase = map.buildings.find((b) => b.isEmptyForBase && !b.isLockedPreset)!;
  const hotelPos = getFirstInteriorTile(map, hotel.id);
  const churchPos = getFirstInteriorTile(map, church.id);
  const basePos = getFirstInteriorTile(map, emptyBase.id);

  it("validates Nighttime Sleep locations, recovers HP/Mana/Stamina + optional Servant heal, and wakes at Dawn", () => {
    // Rejects Daytime, Combat, or outdoors
    expect(canMasterSleepAt(map, hotelPos, "DAY", false, null).ok).toBe(false);
    expect(canMasterSleepAt(map, hotelPos, "NIGHT", true, null).ok).toBe(false);
    expect(canMasterSleepAt(map, map.spawnPoint, "NIGHT", false, null).ok).toBe(false);

    // Allowed in Hotel at Night
    expect(canMasterSleepAt(map, hotelPos, "NIGHT", false, null).ok).toBe(true);

    // Allowed in Own Active Bounded Field interior at Night
    const ownField: AuthoritativeBoundedField = {
      id: "bf_own",
      publicFieldId: "bf_pub_own",
      ownerPlayerId: "p1",
      buildingId: emptyBase.id,
      sectorId: emptyBase.sectorId ?? 1,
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
    expect(canMasterSleepAt(map, basePos, "NIGHT", false, ownField).ok).toBe(true);

    // Per-turn Sleep recovery + optional Servant heal toggle
    const sleeper = createTestPlayer("p1", "Sleeper", "waver", "iskandar", hotelPos);
    sleeper.hp = 50;
    sleeper.mana = 100;
    sleeper.stamina = 40;
    sleeper.servantHp = Math.round(sleeper.servantHpMax * 0.5);
    sleeper.isSleeping = true;
    sleeper.sleepHealServant = true;

    const restTurn = resolveCombatTurn({
      map,
      turnNumber: 12,
      day: 1,
      turnInDay: 24, // Last turn of Night -> next turn is Dawn (Day 2 Turn 1)
      trigger: "ALL_READY",
      players: [sleeper],
      traps: [],
    });

    const pAfter = restTurn.players[0];
    expect(pAfter.hp).toBeGreaterThan(50);
    expect(pAfter.stamina).toBe(75); // 40 + 35 sleep stamina
    expect(pAfter.servantHp).toBeGreaterThan(Math.round(sleeper.servantHpMax * 0.5));
    // Auto-woke at Dawn (nextTurnInDay === 1)
    expect(restTurn.nextTurnInDay).toBe(1);
    expect(pAfter.isSleeping).toBe(false);
    expect(restTurn.personalAlerts.some((a) => a.kind === "SLEEP_WOKE_UP")).toBe(true);
  });

  it("guarantees 100% hit and 2x damage on Sleep Ambush and wakes victim immediately (including Brute Force vs Silent Breach)", () => {
    const sleeper = createTestPlayer("p1", "Victim", "waver", "iskandar", hotelPos);
    sleeper.isSleeping = true;
    const awakeClone = createTestPlayer("p1", "AwakeRef", "waver", "iskandar", hotelPos);

    // Place attacker next to sleeper inside Hotel
    const attacker = createTestPlayer("p2", "Attacker", "kiritsugu", "artoria", {
      x: hotelPos.x + 1,
      y: hotelPos.y,
      z: 0,
    });
    attacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetEntityId: sleeper.publicEntityId,
      targetTile: hotelPos,
    };

    const awakeAttacker = createTestPlayer("p2", "Attacker", "kiritsugu", "artoria", {
      x: hotelPos.x + 1,
      y: hotelPos.y,
      z: 0,
    });
    awakeAttacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetEntityId: awakeClone.publicEntityId,
      targetTile: hotelPos,
    };

    // Even under FORCE_MISS, attacking a sleeping victim hits guaranteed with 2x damage!
    const ambushRes = resolveCombatTurn({
      map,
      turnNumber: 15,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [sleeper, attacker],
      traps: [],
      rngMode: "FORCE_MISS",
    });

    const normalHitRes = resolveCombatTurn({
      map,
      turnNumber: 15,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [awakeClone, awakeAttacker],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const sleepDmg = sleeper.hp - ambushRes.players[0].hp;
    const normalDmg = awakeClone.hp - normalHitRes.players[0].hp;
    expect(sleepDmg).toBeGreaterThanOrEqual(normalDmg * 2);
    expect(sleepDmg).toBeLessThanOrEqual(normalDmg * 2 + 1);
    expect(ambushRes.players[0].isSleeping).toBe(false);
    expect(ambushRes.players[0].wokenByAlarm).toBe(true);
    expect(
      ambushRes.personalAlerts.some(
        (a) => a.recipientPlayerId === "p1" && a.kind === "SLEEP_AMBUSH_WOKEN",
      ),
    ).toBe(true);
  });

  it("resolves all 3 Command Seals in Phase 1 (Recharge +50%, Teleport 10t in LOS only, Overdrive +30% all Servant stats 3t)", () => {
    const wallBlockedOutsideTile = { x: emptyBase.x - 2, y: emptyBase.y + 2, z: 0 as const };
    const trappedInside = createTestPlayer("p0", "Trapped", "kiritsugu", "artoria", basePos, basePos, false);
    trappedInside.pendingMasterAction = {
      actor: "MASTER",
      slot: "COMMAND_SEAL_TELEPORT",
      targetTile: isTileWalkable(map, wallBlockedOutsideTile.x, wallBlockedOutsideTile.y, 0)
        ? wallBlockedOutsideTile
        : map.spawnPoint,
    };
    const blockedWallTp = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [trappedInside],
      traps: [],
    });
    // Cannot teleport through walls from inside a building to outside
    expect(blockedWallTp.players[0].commandSeals).toBe(3);
    expect(blockedWallTp.players[0].pos).toEqual(basePos);

    const p1 = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", map.spawnPoint, map.spawnPoint, true);
    p1.invisibleAirActive = false;
    p1.servantMana = 100;
    p1.pendingMasterAction = { actor: "MASTER", slot: "COMMAND_SEAL_RECHARGE" };

    // Seal #1: Emergency Recharge (+50% Servant Max Mana)
    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1],
      traps: [],
    });
    expect(t1.players[0].commandSeals).toBe(2);
    expect(t1.players[0].servantMana).toBe(100 + Math.round(p1.servantManaMax * 0.5));

    // Seal #2: Tactical Teleport (Master + Servant <= 10 tiles in clear LOS, clears ROOTED)
    const p1T2 = t1.players[0];
    p1T2.masterStatuses = [{ kind: "ROOTED", turnsRemaining: 2 }];
    p1T2.servantStatuses = [{ kind: "ROOTED", turnsRemaining: 2 }];
    const destCandidates = findShortestPath(
      map,
      p1T2.pos,
      { x: p1T2.pos.x + 5, y: p1T2.pos.y, z: 0 },
      10,
    );
    const teleportDest =
      destCandidates && destCandidates.length > 0
        ? destCandidates[destCandidates.length - 1]
        : { x: p1T2.pos.x + 1, y: p1T2.pos.y, z: 0 as const };

    // Verify > 10 tiles fails without spending seal
    p1T2.pendingMasterAction = {
      actor: "MASTER",
      slot: "COMMAND_SEAL_TELEPORT",
      targetTile: { x: p1T2.pos.x + 15, y: p1T2.pos.y, z: 0 },
    };
    const badTp = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [p1T2],
      traps: [],
    });
    expect(badTp.players[0].commandSeals).toBe(2);

    const p1T3 = badTp.players[0];
    p1T3.pendingMasterAction = {
      actor: "MASTER",
      slot: "COMMAND_SEAL_TELEPORT",
      targetTile: teleportDest,
    };
    const okTp = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [p1T3],
      traps: [],
    });
    expect(okTp.players[0].commandSeals).toBe(1);
    expect(okTp.players[0].pos).toEqual(teleportDest);
    expect(Math.hypot(okTp.players[0].servantPos.x - teleportDest.x, okTp.players[0].servantPos.y - teleportDest.y)).toBeLessThanOrEqual(2);
    expect(okTp.players[0].masterStatuses.some((s) => s.kind === "ROOTED")).toBe(false);
    expect(okTp.players[0].servantStatuses.some((s) => s.kind === "ROOTED")).toBe(false);

    // Seal #3: Power Overdrive (+30% ALL 6 Servant Stats for 3 turns)
    const artoriaBase = FATE_ZERO_SERVANTS.find((s) => s.id === "artoria")!.stats;
    const overStats = getEffectiveServantStats(artoriaBase, true);
    expect(overStats.str).toBe(Math.round(artoriaBase.str * 1.3));
    expect(overStats.end).toBe(Math.round(artoriaBase.end * 1.3));
    expect(overStats.agi).toBe(Math.round(artoriaBase.agi * 1.3));
    expect(overStats.mana).toBe(Math.round(artoriaBase.mana * 1.3));
    expect(overStats.lck).toBe(Math.round(artoriaBase.lck * 1.3));
    expect(overStats.aim).toBe(Math.round(artoriaBase.aim * 1.3));

    const p1T4 = okTp.players[0];
    p1T4.pendingMasterAction = { actor: "MASTER", slot: "COMMAND_SEAL_OVERDRIVE" };
    const overTurn = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [p1T4],
      traps: [],
    });
    expect(overTurn.players[0].commandSeals).toBe(0);
    // Buff applied in Phase 1 (3t) ticks once at end of Turn 4 -> 2t remaining after turn 4
    expect(
      overTurn.players[0].servantStatuses.find((s) => s.kind === "COMMAND_SEAL_OVERDRIVE")
        ?.turnsRemaining,
    ).toBe(2);
  });

  it("enforces Church Neutral Zone, hides Contract location outside Church, triggers >24t no-PvP Contract, and awards +1 Seal + ¥200", () => {
    expect(isInsideChurchBuilding(map, churchPos)).toBe(true);

    // Church Neutral Zone blocks attacks
    const churchTarget = createTestPlayer("p1", "Target", "waver", "iskandar", churchPos);
    const churchAttacker = createTestPlayer("p2", "Attacker", "kiritsugu", "artoria", {
      x: churchPos.x + 1,
      y: churchPos.y,
      z: 0,
    });
    churchAttacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetEntityId: churchTarget.publicEntityId,
      targetTile: churchPos,
    };
    const churchRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [churchTarget, churchAttacker],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(churchRes.players[0].hp).toBe(churchTarget.hp);

    // Master with >24 consecutive turns without fighting another Master/Servant gets Church Seal Contract on turn 25
    const camper = createTestPlayer("p1", "Camper", "kayneth", "diarmuid", basePos);
    const hunter = createTestPlayer("p2", "Hunter", "kiritsugu", "gilgamesh", churchPos, {
      x: churchPos.x + 1,
      y: churchPos.y,
      z: 0,
    }, true);
    hunter.commandSeals = 1;
    hunter.yen = 100;

    const field: AuthoritativeBoundedField = {
      id: "bf_camp",
      publicFieldId: "bf_pub_camp",
      ownerPlayerId: "p1",
      buildingId: emptyBase.id,
      sectorId: emptyBase.sectorId ?? 1,
      level: 1,
      hp: 100,
      hpMax: 200,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };

    let curPlayers = [camper, hunter];
    let contracts: AuthoritativeChurchContract[] = [];
    // Days 1-2: anti-camping never triggers and campingTurns stays 0
    for (let t = 1; t <= 25; t++) {
      const res = resolveCombatTurn({
        map,
        turnNumber: t,
        day: t <= 13 ? 1 : 2,
        turnInDay: ((11 + t - 1) % 24) + 1,
        trigger: "ALL_READY",
        players: curPlayers,
        traps: [],
        boundedFields: [field],
        churchContracts: contracts,
      });
      curPlayers = res.players;
      contracts = res.churchContracts;
    }
    expect(curPlayers[0].campingTurns).toBe(0);
    expect(contracts).toHaveLength(0);

    // Day 3+: 23 turns without PvP does NOT trigger yet (<24)
    for (let t = 26; t <= 48; t++) {
      const res = resolveCombatTurn({
        map,
        turnNumber: t,
        day: 3,
        turnInDay: ((t - 26) % 24) + 1,
        trigger: "ALL_READY",
        players: curPlayers,
        traps: [],
        boundedFields: [field],
        churchContracts: contracts,
      });
      curPlayers = res.players;
      contracts = res.churchContracts;
    }

    expect(curPlayers[0].campingTurns).toBe(23);
    expect(contracts).toHaveLength(0);

    // Turn 24 on Day 3 triggers the Church Seal Contract and omits Sector location from rival alert
    const turn25Res = resolveCombatTurn({
      map,
      turnNumber: 49,
      day: 3,
      turnInDay: 24,
      trigger: "ALL_READY",
      players: curPlayers,
      traps: [],
      boundedFields: [field],
      churchContracts: contracts,
    });
    curPlayers = turn25Res.players;
    contracts = turn25Res.churchContracts;

    expect(curPlayers[0].campingTurns).toBe(24);
    expect(contracts).toHaveLength(2);
    const camperContract = contracts.find((c) => c.targetPlayerId === "p1")!;
    expect(camperContract).toBeDefined();
    expect(camperContract.reason).toBe("CAMPING");
    expect(camperContract.status).toBe("ACTIVE");
    const rivalPostAlert = turn25Res.personalAlerts.find(
      (a) =>
        a.recipientPlayerId === "p2" &&
        a.kind === "CHURCH_CONTRACT_POSTED" &&
        a.id.includes(camperContract.id),
    );
    expect(rivalPostAlert?.message).toBeDefined();
    expect(rivalPostAlert?.message).not.toContain(`Sector 0${camperContract.sectorId}`);

    // Outside Church & unaccepted: contract location & identity stay classified
    const outsideContracts = buildVisibleChurchContractsForViewer({
      contracts: [camperContract],
      viewerPlayerId: "p2",
      viewerInsideChurch: false,
      playersMeta: [
        { playerId: "p1", displayName: "Camper" },
        { playerId: "p2", displayName: "Hunter" },
      ],
      notebookByTargetId: new Map<string, NotebookProgressRecord>(),
    });
    expect(outsideContracts[0].detailsRevealed).toBe(false);
    expect(outsideContracts[0].sectorId).toBeUndefined();
    expect(outsideContracts[0].sectorName).toBeUndefined();
    expect(outsideContracts[0].targetLabel).toBe("Classified Bounty (Visit Church)");
    expect("targetPlayerId" in outsideContracts[0]).toBe(false);

    // Inside Church: sector details revealed while Master identity still obeys Notebook <50% redaction
    const insideChurchContracts = buildVisibleChurchContractsForViewer({
      contracts: [camperContract],
      viewerPlayerId: "p2",
      viewerInsideChurch: true,
      playersMeta: [
        { playerId: "p1", displayName: "Camper" },
        { playerId: "p2", displayName: "Hunter" },
      ],
      notebookByTargetId: new Map<string, NotebookProgressRecord>(),
    });
    expect(insideChurchContracts[0].detailsRevealed).toBe(true);
    expect(insideChurchContracts[0].sectorId).toBe(camperContract.sectorId);
    expect(insideChurchContracts[0].sectorName).toBe(camperContract.sectorName);
    expect(insideChurchContracts[0].targetLabel).toBe("Unidentified Master #1");

    // Hunter accepts contract in Church and destroys Camper's Bounded Field -> +1 Seal, +¥200
    camperContract.acceptedByPlayerIds.push("p2");
    curPlayers[1].pos = getOutsideDoorTile(map, emptyBase, 1);
    curPlayers[1].servantPos = getOutsideDoorTile(map, emptyBase, 2);
    curPlayers[1].pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: basePos,
    };
    const finishRes = resolveCombatTurn({
      map,
      turnNumber: 50,
      day: 3,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: curPlayers,
      traps: [],
      boundedFields: [field],
      churchContracts: contracts,
      notebookByViewer: new Map([
        ["p2", new Map([["p1", { masterPts: 0, servantPts: 0, basePts: 700, servantIdentified: false }]])],
      ]),
    });

    expect(finishRes.boundedFields).toHaveLength(0);
    expect(
      finishRes.churchContracts.find((c) => c.id === camperContract.id)?.status,
    ).toBe("COMPLETED");
    expect(finishRes.players[1].commandSeals).toBe(2);
    // 100 initial + 150 (Day 2 stipend) + 150 (Day 3 stipend) + 200 (Church contract)
    expect(finishRes.players[1].yen).toBe(600);
    expect(finishRes.players[0].eliminated).toBe(false);
    expect(finishRes.players[1].campingTurns).toBe(0);
    expect(
      finishRes.personalAlerts.some(
        (a) => a.recipientPlayerId === "p2" && a.kind === "CHURCH_CONTRACT_COMPLETED",
      ),
    ).toBe(true);
  });

  it("resets the >24 no-PvP turn counter on both sides when Master or Servant fights another Master/Servant for 1 turn", () => {
    const p1MasterPos = { x: map.spawnPoint.x, y: map.spawnPoint.y, z: 0 as const };
    const p1ServantPos = { x: map.spawnPoint.x + 1, y: map.spawnPoint.y, z: 0 as const };
    const p2MasterPos = { x: map.spawnPoint.x + 2, y: map.spawnPoint.y, z: 0 as const };
    const p2ServantPos = { x: map.spawnPoint.x + 2, y: map.spawnPoint.y + 1, z: 0 as const };
    const p1 = createTestPlayer("p1", "Waver", "waver", "iskandar", p1MasterPos, p1ServantPos, true);
    const p2 = createTestPlayer("p2", "Kayneth", "kayneth", "diarmuid", p2MasterPos, p2ServantPos, true);
    p1.campingTurns = 23;
    p2.campingTurns = 22;

    p1.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetEntityId: p2.publicEntityId,
      targetTile: p2MasterPos,
    };

    const fightRes = resolveCombatTurn({
      map,
      turnNumber: 24,
      day: 3,
      turnInDay: 24,
      trigger: "ALL_READY",
      players: [p1, p2],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(fightRes.players[0].campingTurns).toBe(0);
    expect(fightRes.players[1].campingTurns).toBe(0);
  });

  it("emits Combat LOS Command Seal popup notices only to combatants in LOS and redacts caster identity below 50% Master Notebook", () => {
    const p1Pos = { x: map.spawnPoint.x, y: map.spawnPoint.y, z: 0 as const };
    const p2Pos = { x: map.spawnPoint.x + 2, y: map.spawnPoint.y, z: 0 as const };
    const p3FarPos = hotelPos; // out of LOS
    const p4Pos = { x: map.spawnPoint.x + 1, y: map.spawnPoint.y, z: 0 as const };

    const p1 = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", p1Pos, p1Pos, true);
    p1.movementMode = "COMBAT";
    p1.combatCooldownTurns = 2;
    p1.pendingMasterAction = { actor: "MASTER", slot: "COMMAND_SEAL_OVERDRIVE" };

    const p2 = createTestPlayer("p2", "Kirei", "kirei", "gilgamesh", p2Pos, p2Pos, true);
    p2.movementMode = "COMBAT";
    p2.combatCooldownTurns = 2;

    const p3Far = createTestPlayer("p3", "Waver", "waver", "iskandar", p3FarPos, p3FarPos, false);
    p3Far.movementMode = "COMBAT";
    p3Far.combatCooldownTurns = 2;

    const p4NonCombat = createTestPlayer("p4", "Tokiomi", "tokiomi", "gilgamesh", p4Pos, p4Pos, false);
    p4NonCombat.movementMode = "EXPLORATION";
    p4NonCombat.combatCooldownTurns = 0;

    const res = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [p1, p2, p3Far, p4NonCombat],
      traps: [],
    });

    expect(res.commandSealActivations).toHaveLength(1);
    const act = res.commandSealActivations[0];
    expect(act.sealKind).toBe("OVERDRIVE");
    expect(act.recipientPlayerIds).toContain("p1");
    expect(act.recipientPlayerIds).toContain("p2");
    expect(act.recipientPlayerIds).not.toContain("p3");
    expect(act.recipientPlayerIds).not.toContain("p4");

    const meta = [
      { playerId: "p1", displayName: "Kiritsugu" },
      { playerId: "p2", displayName: "Kirei" },
      { playerId: "p3", displayName: "Waver" },
      { playerId: "p4", displayName: "Tokiomi" },
    ];

    const selfNotices = buildCommandSealNoticesForViewer({
      records: res.commandSealActivations,
      viewerPlayerId: "p1",
      playersMeta: meta,
      notebookByTargetId: new Map(),
    });
    expect(selfNotices).toHaveLength(1);
    expect(selfNotices[0].isSelf).toBe(true);
    expect(selfNotices[0].casterLabel).toBe("Your Command Seal");

    const unknownEnemyNotices = buildCommandSealNoticesForViewer({
      records: res.commandSealActivations,
      viewerPlayerId: "p2",
      playersMeta: meta,
      notebookByTargetId: new Map(),
    });
    expect(unknownEnemyNotices).toHaveLength(1);
    expect(unknownEnemyNotices[0].isSelf).toBe(false);
    expect(unknownEnemyNotices[0].casterLabel).toBe("Enemy Master");

    const halfKnownEnemyNotices = buildCommandSealNoticesForViewer({
      records: res.commandSealActivations,
      viewerPlayerId: "p2",
      playersMeta: meta,
      notebookByTargetId: new Map([
        ["p1", { masterPts: 500, servantPts: 0, basePts: 0, servantIdentified: false }],
      ]),
    });
    expect(halfKnownEnemyNotices).toHaveLength(1);
    expect(halfKnownEnemyNotices[0].casterLabel).toBe("Enemy Master");

    const knownEnemyNotices = buildCommandSealNoticesForViewer({
      records: res.commandSealActivations,
      viewerPlayerId: "p2",
      playersMeta: meta,
      notebookByTargetId: new Map([
        ["p1", { masterPts: 1000, servantPts: 0, basePts: 0, servantIdentified: false }],
      ]),
    });
    expect(knownEnemyNotices).toHaveLength(1);
    expect(knownEnemyNotices[0].casterLabel).toBe("Kiritsugu");

    const outOfLosNotices = buildCommandSealNoticesForViewer({
      records: res.commandSealActivations,
      viewerPlayerId: "p3",
      playersMeta: meta,
      notebookByTargetId: new Map(),
    });
    expect(outOfLosNotices).toHaveLength(0);
  });
});
