import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  PRELATI_MANA_REGEN_PER_TURN,
  TRAIL_OF_TERROR_LURE_RANGE,
  addConsumableToInventory,
  advanceNpcsOneTurn,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  getBuildingAt,
  getSectorAt,
  getStartingYen,
  getTileAt,
  hasLineOfSight,
  isInsideChurchBuilding,
  isPosInsideBuildingInterior,
  isTileWalkable,
  resolveCombatTurn,
  tileKey,
  type AuthoritativeNpcState,
  type CombatPlayerState,
  type GridCoord,
  type SectorMapData,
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
    masterBarrierShield: 0,
    volumenCooldownTurns: 0,
    servantHp: sd.hpMax,
    servantHpMax: sd.hpMax,
    servantMana: sd.manaMax,
    servantManaMax: sd.manaMax,
    servantShield: 0,
    servantBarrierShield: 0,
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
      blackKeys: masterId === "kirei" ? 6 : 0,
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
    lastMoveDistance: 0,
    sprintedLastTurn: false,
    yen: getStartingYen(masterId),
    daytimeOffenses: 0,
    pendingMasterAction: null,
    pendingServantAction: null,
  };
}

function findOpenStreetCorridor(map: SectorMapData, lengthNeeded: number): GridCoord[] {
  for (let y = 2; y < map.height - 2; y++) {
    for (let x = 2; x < map.width - lengthNeeded - 2; x++) {
      let ok = true;
      const seq: GridCoord[] = [];
      for (let i = 0; i < lengthNeeded; i++) {
        const cx = x + i;
        if (!isTileWalkable(map, cx, y, 0) || getBuildingAt(map, cx, y)) {
          ok = false;
          break;
        }
        seq.push({ x: cx, y, z: 0 });
      }
      if (ok) return seq;
    }
  }
  throw new Error("Could not find open street corridor on map");
}

function findInteriorAndDoorTile(map: SectorMapData): {
  interior: GridCoord;
  doorTile: GridCoord;
} {
  for (const b of map.buildings) {
    for (let y = b.y; y < b.y + b.height; y++) {
      for (let x = b.x; x < b.x + b.width; x++) {
        const pt: GridCoord = { x, y, z: 0 };
        if (
          isInsideChurchBuilding(map, pt) ||
          !isTileWalkable(map, x, y, 0) ||
          !isPosInsideBuildingInterior(map, b, pt)
        )
          continue;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const sx = x + dx;
          const sy = y + dy;
          if (getTileAt(map, sx, sy, 0) === "DOOR" && isTileWalkable(map, sx, sy, 0)) {
            return { interior: pt, doorTile: { x: sx, y: sy, z: 0 } };
          }
        }
      }
    }
  }
  throw new Error("Could not find walkable building interior adjacent to a DOOR tile");
}

function makeNpc(
  id: string,
  pos: GridCoord,
  sectorId: number,
  nightShift = true,
  routeIndex = 0,
): AuthoritativeNpcState {
  return {
    npcId: id,
    publicEntityId: `civ_${id}`,
    appearanceId: "civ_01",
    fullName: `Citizen ${id}`,
    homeSectorId: sectorId,
    nightShift,
    pos: { ...pos },
    routeIndex,
    waypointIndex: 0,
    direction: 1,
    lastMoveDistance: 0,
    alive: true,
  };
}

describe("Subphase 2.4.5 — Master: Ryuunosuke Uryuu (The Serial Killer)", () => {
  const map = createCityMap("A");

  it("Master definition matches Fate/Zero canonical 300pt stats & Profane Mind flag", () => {
    const ryu = FATE_ZERO_MASTERS.find((m) => m.id === "ryuunosuke")!;
    expect(ryu).toBeDefined();
    expect(ryu.stats).toEqual({ str: 80, agi: 90, mc: 5, end: 65, int: 10, aim: 50 });
    const sum =
      ryu.stats.str + ryu.stats.agi + ryu.stats.mc + ryu.stats.end + ryu.stats.int + ryu.stats.aim;
    expect(sum).toBe(300);
    expect(ryu.passiveFlags?.immuneToMagicSensors).toBe(true);
    const derived = computeMasterDerived(ryu.stats, ryu.passiveFlags);
    expect(derived.hpMax).toBe(263);
    expect(derived.manaMax).toBe(115);
  });

  it("Passive Profane Mind: immune to Mercury Sensors and cuts observational Master Notebook gain by 60% near active NPCs", () => {
    const line = findOpenStreetCorridor(map, 8);
    const sectorId = getSectorAt(map, line[0].x, line[0].y)?.id ?? 1;
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0]);
    const kayneth = createTestPlayer("kay", "Kayneth", "kayneth", "diarmuid", line[6]);
    const waver = createTestPlayer("wav", "Waver", "waver", "iskandar", line[4]);
    ryu.pendingMovePath = [line[1], line[2]];

    // Kayneth Mercury Sensor on line[2] does NOT detect Ryuunosuke
    const sensorRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [ryu, kayneth],
      mercurySensors: [
        {
          id: "ms_test",
          ownerPlayerId: "kay",
          pos: line[2],
          radius: 3,
          createdTurn: 1,
        },
      ],
      traps: [],
    });
    expect(sensorRes.mercurySensorDetections).toHaveLength(0);
    expect(
      sensorRes.personalAlerts.some(
        (a) => a.recipientPlayerId === "kay" && a.kind === "MERCURY_SENSOR_ALERT",
      ),
    ).toBe(false);

    // Waver Investigate People WITHOUT nearby active NPC vs WITH active NPC <= 4.5t
    const wavFar = createTestPlayer("wav", "Waver", "waver", "iskandar", line[4]);
    const ryuFar = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0]);
    wavFar.pendingMasterAction = { actor: "MASTER", slot: "INVESTIGATE_PEOPLE" };
    const outNoNpc = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [wavFar, ryuFar],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    const fullObsDelta =
      outNoNpc.notebookDeltas.find((d) => d.viewerPlayerId === "wav" && d.targetPlayerId === "ryu")
        ?.masterDelta ?? 0;
    expect(fullObsDelta).toBeGreaterThan(0);

    waver.pendingMasterAction = { actor: "MASTER", slot: "INVESTIGATE_PEOPLE" };
    const activeNearbyNpc = makeNpc("crowd_1", line[1], sectorId, false);
    const outNearNpc = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [waver, ryu],
      npcs: [activeNearbyNpc],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    const reducedObsDelta =
      outNearNpc.notebookDeltas.find(
        (d) => d.viewerPlayerId === "wav" && d.targetPlayerId === "ryu",
      )?.masterDelta ?? 0;
    expect(reducedObsDelta).toBe(Math.round(fullObsDelta * 0.4));
  });

  it("SKILL_1 Night Hunt: requires Nighttime & zero rival LOS witnesses, permanently kills adjacent NPC, and restores Servant +120 HP / +100 Mana", () => {
    const line = findOpenStreetCorridor(map, 12);
    const sectorId = getSectorAt(map, line[0].x, line[0].y)?.id ?? 1;

    // Fails during Day
    const ryuDay = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    ryuDay.servantHp = 50;
    ryuDay.servantMana = 10;
    ryuDay.pendingMasterAction = { actor: "MASTER", slot: "SKILL_1", targetTile: line[1] };
    const dayOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2, // DAY
      trigger: "ALL_READY",
      players: [ryuDay],
      npcs: [makeNpc("prey_day", line[1], sectorId, false)],
      traps: [],
    });
    expect(dayOut.npcs[0].alive).toBe(true);
    expect(dayOut.players[0].masterCooldowns["SKILL_1"] ?? 0).toBe(0);

    // Fails at Night when a rival Master has LOS
    const ryuWatched = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    ryuWatched.servantHp = 50;
    ryuWatched.servantMana = 10;
    ryuWatched.pendingMasterAction = { actor: "MASTER", slot: "SKILL_1", targetTile: line[1] };
    const witness = createTestPlayer("wit", "Witness", "waver", "iskandar", line[4]);
    const watchOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18, // NIGHT
      trigger: "ALL_READY",
      players: [ryuWatched, witness],
      npcs: [makeNpc("prey_watch", line[1], sectorId, true)],
      traps: [],
    });
    expect(watchOut.npcs[0].alive).toBe(true);
    expect(watchOut.players[0].masterCooldowns["SKILL_1"] ?? 0).toBe(0);

    // Succeeds at Night with no rival witness
    const ryuNight = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    ryuNight.servantHp = 50;
    ryuNight.servantMana = 10;
    const initSta = ryuNight.stamina;
    ryuNight.pendingMasterAction = { actor: "MASTER", slot: "SKILL_1", targetTile: line[1] };
    const nightOut = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 18, // NIGHT
      trigger: "ALL_READY",
      players: [ryuNight],
      npcs: [makeNpc("prey_night", line[1], sectorId, true)],
      traps: [],
    });
    expect(nightOut.npcs[0].alive).toBe(false);
    expect(nightOut.killedNpcs).toHaveLength(1);
    expect(nightOut.players[0].servantHp).toBe(170); // 50 + 120
    expect(nightOut.players[0].servantMana).toBe(110 + PRELATI_MANA_REGEN_PER_TURN); // 10 + 100 + 25 (Prelati's Spellbook)
    expect(nightOut.players[0].masterCooldowns["SKILL_1"]).toBe(4); // 5t CD ticked down by 1 at end of turn
    expect(nightOut.players[0].stamina).toBeLessThanOrEqual(initSta - 35 + 15);
    expect(
      nightOut.personalAlerts.some(
        (a) => a.recipientPlayerId === "ryu" && a.kind === "NIGHT_HUNT_SUCCESS",
      ),
    ).toBe(true);
  });

  it("SKILL_2 Macabre Ambush: guarantees Crit (1.5x) & inflicts Bleed (15/t for 2t) from Building Interior or outside LOS, and cleanses via Medkit", () => {
    const { interior, doorTile } = findInteriorAndDoorTile(map);

    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", interior);
    const target = createTestPlayer("tgt", "Target", "waver", "iskandar", doorTile);
    target.combatCooldownTurns = 2; // no sleep/regens interfering
    ryu.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2",
      targetTile: doorTile,
      targetEntityId: target.publicEntityId,
    };

    // Even with FORCE_HIT (normally never crits), Interior ambush guarantees 1.5x Crit + Bleed 2t
    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [ryu, target],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });

    // Target starts at 100% HP: took 1.5x crit Macabre Ambush (40 + 0.9*80 = 112 raw -> crit!) + 1st tick of 15 Bleed at end of Turn 1
    const afterT1Target = t1.players[1];
    expect(afterT1Target.masterStatuses.some((s) => s.kind === "BLEEDING")).toBe(true);
    expect(
      t1.events.some(
        (e) => e.kind === "ATTACK_HIT" && e.actorPlayerId === "ryu" && e.crit === true,
      ),
    ).toBe(true);
    expect(
      t1.personalAlerts.some((a) => a.recipientPlayerId === "tgt" && a.kind === "BLEED_TICK"),
    ).toBe(true);

    // Turn 2: 2nd Bleed tick deals 15 HP and expires at end of Turn 2
    const hpBeforeT2 = afterT1Target.hp;
    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
      players: t1.players,
      traps: [],
    });
    expect(t2.players[1].hp).toBe(hpBeforeT2 - 15);
    expect(t2.players[1].masterStatuses.some((s) => s.kind === "BLEEDING")).toBe(false);

    // Medkit cleanly removes BLEEDING before its second tick
    const medVictim = createTestPlayer("med", "MedTarget", "waver", "iskandar", doorTile);
    medVictim.hp = 100;
    medVictim.masterStatuses = [{ kind: "BLEEDING", turnsRemaining: 2, sourcePlayerId: "ryu" }];
    medVictim.inventory = addConsumableToInventory(
      medVictim.inventory ?? createEmptyInventory(),
      "COMBAT_MEDKIT",
      1,
    ).inventory;
    medVictim.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "COMBAT_MEDKIT",
    };
    const medOut = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
      players: [medVictim],
      traps: [],
    });
    expect(medOut.players[0].masterStatuses.some((s) => s.kind === "BLEEDING")).toBe(false);
    expect(medOut.players[0].hp).toBe(200); // full hpMax 200 without taking the 15 Bleed tick
  });

  it("SKILL_3 Trail of Terror: within Range 10 lures ONLY the nearest 1 active NPC toward Ryuunosuke, holds it stationary through next turn, and triggers 3t false Mercury Sensor alerts", () => {
    const line = findOpenStreetCorridor(map, 14);
    expect(TRAIL_OF_TERROR_LURE_RANGE).toBe(10);
    const sectorId = getSectorAt(map, line[0].x, line[0].y)?.id ?? 1;

    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0]);
    const kayneth = createTestPlayer("kay", "Kayneth", "kayneth", "diarmuid", line[13]);
    ryu.pendingMasterAction = { actor: "MASTER", slot: "SKILL_3" };

    const npcNear = makeNpc("near", line[7], sectorId, true, 0);
    const npcFartherInRange = makeNpc("far_in_range", line[9], sectorId, true, 1);
    const npcOutOfRange = makeNpc("too_far", line[12], sectorId, true, 2);

    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [ryu, kayneth],
      npcs: [npcNear, npcFartherInRange, npcOutOfRange],
      mercurySensors: [
        { id: "ms_sec", ownerPlayerId: "kay", pos: line[11], radius: 2, createdTurn: 1 },
      ],
      traps: [],
    });

    const luredNear = t1.npcs.find((n) => n.npcId === "near")!;
    const untouchedFar = t1.npcs.find((n) => n.npcId === "far_in_range")!;
    const untouchedTooFar = t1.npcs.find((n) => n.npcId === "too_far")!;

    // Single nearest active NPC walked all the way adjacent to Ryuunosuke (line[1]) and stays held until end of Turn 2
    expect(luredNear.pos).toEqual(line[1]);
    expect(luredNear.luredHoldUntilTurn).toBe(2);
    expect(untouchedFar.pos).toEqual(line[9]);
    expect(untouchedFar.luredHoldUntilTurn).toBeUndefined();
    expect(untouchedTooFar.pos).toEqual(line[12]);

    // False Mercury Sensor ping in Phase 3 emits a decoy coordinate inside the sensor without leaking Ryuunosuke's position
    expect(t1.trailOfTerrorZones).toHaveLength(1);
    expect(t1.trailOfTerrorZones[0].turnsRemaining).toBe(3);
    const sensorAlerts = t1.personalAlerts.filter(
      (a) => a.recipientPlayerId === "kay" && a.kind === "MERCURY_SENSOR_ALERT",
    );
    expect(sensorAlerts).toHaveLength(1);
    expect(sensorAlerts[0].message).not.toContain(`(${line[0].x},${line[0].y},`);
    expect(sensorAlerts[0].message).not.toContain(`(${line[3].x},${line[3].y},`);
    expect(t1.mercurySensorDetections).toHaveLength(0);

    // End of Turn 1 NPC movement: luredNear MUST remain stationary on line[1]
    const advT1 = advanceNpcsOneTurn(
      map,
      t1.npcs,
      new Set([tileKey(line[0].x, line[0].y, 0)]),
      () => 0,
      undefined,
      "NIGHT",
      1,
    );
    expect(advT1.npcs.find((n) => n.npcId === "near")!.pos).toEqual(line[1]);
    expect(advT1.npcs.find((n) => n.npcId === "near")!.lastMoveDistance).toBe(0);

    // End of Turn 2 NPC movement: luredNear STILL stays stationary until end of next turn!
    const advT2 = advanceNpcsOneTurn(
      map,
      advT1.npcs,
      new Set([tileKey(line[0].x, line[0].y, 0)]),
      () => 0,
      undefined,
      "NIGHT",
      2,
    );
    expect(advT2.npcs.find((n) => n.npcId === "near")!.pos).toEqual(line[1]);
    expect(advT2.npcs.find((n) => n.npcId === "near")!.lastMoveDistance).toBe(0);

    // End of Turn 3 NPC movement: hold expires and NPC is free to walk again
    const advT3 = advanceNpcsOneTurn(
      map,
      advT2.npcs,
      new Set([tileKey(line[0].x, line[0].y, 0)]),
      () => 0,
      undefined,
      "NIGHT",
      3,
    );
    const released = advT3.npcs.find((n) => n.npcId === "near")!;
    expect(released.luredHoldUntilTurn).toBeUndefined();
    expect(released.lastMoveDistance).toBeGreaterThan(0);
  });

  it("SKILL_4 Sadistic Adrenaline: marks visible target (Range 10 LOS), cleanses Root, grants +3 Mov for 3 turns total (1t grace if LOS broken)", () => {
    const line = findOpenStreetCorridor(map, 14);
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[1]);
    const target = createTestPlayer("tgt", "Target", "waver", "iskandar", line[9]);
    ryu.masterStatuses = [{ kind: "ROOTED", turnsRemaining: 2 }];
    ryu.movementMode = "COMBAT";
    const baseCombatMov = computeMasterDerived(
      FATE_ZERO_MASTERS.find((m) => m.id === "ryuunosuke")!.stats,
    ).mov;
    const chaseLen = baseCombatMov + 3;
    ryu.pendingMovePath = line.slice(2, 2 + chaseLen);
    ryu.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_4",
      targetTile: { ...target.pos },
      targetEntityId: target.publicEntityId,
    };

    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [ryu, target],
      traps: [],
    });

    const ryuT1 = t1.players[0];
    expect(ryuT1.masterStatuses.some((s) => s.kind === "ROOTED")).toBe(false);
    const sadisticT1 = ryuT1.masterStatuses.find((s) => s.kind === "SADISTIC_ADRENALINE");
    expect(sadisticT1).toBeDefined();
    expect(sadisticT1?.turnsRemaining).toBe(2);
    expect(sadisticT1?.markedTargetPlayerId).toBe("tgt");
    expect(ryuT1.pos).toEqual(line[1 + chaseLen]);

    // Turn 2: target still in LOS -> +3 Mov works again (remaining moves baseCombatMov+3? Wait: target stayed on line[9], ryu can move back/along corridor)
    const ryuT2 = { ...ryuT1, movementMode: "COMBAT" as const };
    ryuT2.pendingMovePath = line.slice(1 + chaseLen - 1, 1 + chaseLen - 1);
    const t2Path: GridCoord[] = [];
    for (let i = 1; i <= chaseLen; i++) {
      t2Path.push(line[1 + chaseLen - i]);
    }
    ryuT2.pendingMovePath = t2Path;
    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
      players: [ryuT2, t1.players[1]],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(t2.players[0].pos).toEqual(line[1]);
    expect(
      t2.players[0].masterStatuses.find((s) => s.kind === "SADISTIC_ADRENALINE")?.turnsRemaining,
    ).toBe(1);

    // Turn 3 (3rd and final turn while target stays in LOS): still grants +3 Mov, then expires at end of Turn 3
    const ryuT3 = { ...t2.players[0], movementMode: "COMBAT" as const };
    ryuT3.pendingMovePath = line.slice(2, 2 + chaseLen);
    const t3 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
      players: [ryuT3, t2.players[1]],
      traps: [],
    });
    expect(t3.players[0].pos).toEqual(line[1 + chaseLen]);
    expect(t3.players[0].masterStatuses.some((s) => s.kind === "SADISTIC_ADRENALINE")).toBe(false);

    // Grace turn scenario: target moves out of LOS (or behind smoke), leaving at most 1 grace turn
    const ryuGrace = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[chaseLen]);
    const tgtGrace = createTestPlayer("tgt", "Target", "waver", "iskandar", line[13]);
    ryuGrace.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_4",
      targetTile: { ...tgtGrace.pos },
      targetEntityId: tgtGrace.publicEntityId,
    };
    const g1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [ryuGrace, tgtGrace],
      traps: [],
    });
    expect(
      g1.players[0].masterStatuses.find((s) => s.kind === "SADISTIC_ADRENALINE")?.outOfLosGraceTurns,
    ).toBe(0);

    // Turn 2: smoke cloud obscures LOS during Turn 2 -> Turn 2 STILL grants +3 Mov (grace starts at 0) and increments grace -> 1
    const g2Player = { ...g1.players[0], movementMode: "COMBAT" as const };
    const awayFromTarget: GridCoord[] = [];
    for (let i = 1; i <= chaseLen; i++) {
      awayFromTarget.push(line[chaseLen - i]);
    }
    g2Player.pendingMovePath = awayFromTarget;
    const g2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
      players: [g2Player, g1.players[1]],
      smokeClouds: [
        {
          id: "smoke_block",
          ownerPlayerId: "tgt",
          center: line[11],
          radius: 1,
          turnsRemaining: 5,
        },
      ],
      traps: [],
    });
    expect(g2.players[0].pos).toEqual(line[0]);
    expect(
      g2.players[0].masterStatuses.find((s) => s.kind === "SADISTIC_ADRENALINE")?.outOfLosGraceTurns,
    ).toBe(1);

    // Turn 3 (the 1 grace turn allowed out of LOS): +3 Mov STILL accepted, then status removed at end of Turn 3
    const g3Player = { ...g2.players[0], movementMode: "COMBAT" as const };
    g3Player.pendingMovePath = line.slice(1, chaseLen + 1);
    const g3 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
      players: [g3Player, g2.players[1]],
      smokeClouds: g2.smokeClouds,
      traps: [],
    });
    expect(g3.players[0].pos).toEqual(line[chaseLen]);
    expect(g3.players[0].masterStatuses.some((s) => s.kind === "SADISTIC_ADRENALINE")).toBe(false);
    expect(typeof hasLineOfSight).toBe("function");
  });
});
