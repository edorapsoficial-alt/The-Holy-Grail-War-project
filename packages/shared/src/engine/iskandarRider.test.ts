import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  createMvpSectorMap,
  getBuildingAt,
  getTileAt,
  isTileWalkable,
  resolveCombatTurn,
  type CombatPlayerState,
  type GridCoord,
  type ResolveCombatTurnOutput,
  type ResolveCombatTurnParams,
  type SectorMapData,
} from "../index.js";
import type { IonioiArenaRecord, SummonedUnitRecord } from "./servants/types.js";
import {
  ISKANDAR_GORDIUS_FALL_DAMAGE,
  ISKANDAR_GORDIUS_WALL_COLLISION_DAMAGE,
  ISKANDAR_SKILL_SPECS,
  areBothInsideSameIonioiArena,
  canMasterMountIskandar,
  clampPathToIonioiArenas,
  computeGordiusWheelLineTiles,
  computeGordiusWheelRawDamage,
  computeViaExpugnatioFootprint,
  computeViaExpugnatioRawDamage,
  computeViaExpugnatioSplitDamage,
  createIonioiArenaRecord,
  getConquerorsCharismaDamageReductionPct,
  getIntimidatedHitPenaltyPct,
  getIskandarMoveBudget,
  isInsideIonioiArena,
  isIskandarMounted,
  isShotBlockedByIonioiArena,
  pushUnitPerpendicularSideways,
  resolveConquerorsCharisma,
  spawnIonioiSoldiers,
  syncIskandarCarriedMaster,
  tickIonioiArenas,
  validateChariotFlightTarget,
} from "./servants/iskandarRider.js";

describe("Iskandar Rider — pure helper unit tests", () => {
  const mvpMap = createMvpSectorMap();

  it("validates Riding carry-Master sync, dismount on Spirit Form/death, and Chariot Flight bounds", () => {
    const carrier = createTestPlayer("c", "Waver", "waver", "iskandar", { x: 14, y: 15, z: 0 }, { x: 14, y: 15, z: 0 }, true);
    carrier.ridingCarryActive = true;
    carrier.servantPos = { x: 19, y: 15, z: 0 };
    const syncOk = syncIskandarCarriedMaster(carrier, { x: 14, y: 15, z: 0 });
    expect(syncOk.carried).toBe(true);
    expect(carrier.pos).toEqual({ x: 19, y: 15, z: 0 });

    carrier.servantHp = 0;
    const syncDead = syncIskandarCarriedMaster(carrier, { x: 19, y: 15, z: 0 });
    expect(syncDead.carried).toBe(false);
    expect(carrier.ridingCarryActive).toBe(false);

    // Cannot land on WATER (y=28), CAN fly over WATER onto walkable tile
    expect(validateChariotFlightTarget(mvpMap, { x: 14, y: 26, z: 0 }, { x: 14, y: 29, z: 0 }, []).valid).toBe(false);
    expect(validateChariotFlightTarget(mvpMap, { x: 11, y: 5, z: 0 }, { x: 9, y: 5, z: 2 }, []).valid).toBe(true);
    expect(validateChariotFlightTarget(mvpMap, { x: 14, y: 15, z: 0 }, { x: 25, y: 15, z: 0 }, []).valid).toBe(false);
  });

  it("handles Gordius Wheel line clipping vs Ionioi Arena, Via Expugnatio footprint, and arena lifecycle", () => {
    const arena = createIonioiArenaRecord("isk", { x: 10, y: 7, z: 0 }, 1);
    // Inside arena, line passes through building wall at x=10,y=6 -> nullified!
    const arenaLine = computeGordiusWheelLineTiles(
      mvpMap,
      { x: 10, y: 8, z: 0 },
      { x: 10, y: 3, z: 0 },
      undefined,
      undefined,
      [arena],
    );
    expect(arenaLine.length).toBe(5);

    const fp = computeViaExpugnatioFootprint({ x: 10, y: 15, z: 0 }, { x: 10, y: 12, z: 0 }, mvpMap.width, mvpMap.height);
    expect(fp).toHaveLength(6);

    expect(tickIonioiArenas([arena])[0].turnsRemaining).toBe(3);
    expect(tickIonioiArenas([{ ...arena, turnsRemaining: 1 }])).toHaveLength(0);
  });
});

type Wave3CombatPlayerState = CombatPlayerState & {
  ridingCarryActive?: boolean;
};

type Wave3ResolveParams = ResolveCombatTurnParams & {
  summons?: SummonedUnitRecord[];
  ionioiArenas?: IonioiArenaRecord[];
};

type Wave3ResolveOutput = ResolveCombatTurnOutput & {
  players: Wave3CombatPlayerState[];
  summons?: SummonedUnitRecord[];
  ionioiArenas?: IonioiArenaRecord[];
};

function resolveTurnWave3(params: Wave3ResolveParams): Wave3ResolveOutput {
  return resolveCombatTurn(params) as Wave3ResolveOutput;
}

function createTestPlayer(
  id: string,
  name: string,
  masterId: string,
  servantId: string,
  pos: GridCoord,
  servantPos = pos,
  servantMaterialized = true,
): Wave3CombatPlayerState {
  const m = FATE_ZERO_MASTERS.find((x) => x.id === masterId)!;
  const s = FATE_ZERO_SERVANTS.find((x) => x.id === servantId)!;
  const md = {
    hpMax: Math.round(100 + m.stats.end * 2.5),
    manaMax: Math.round(100 + m.stats.mc * 3.0),
    staminaMax: Math.round(100 + m.stats.end * 1.5),
  };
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
    movementMode: "COMBAT",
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
    lastMoveDistance: 0,
    sprintedLastTurn: false,
    pendingMasterAction: null,
    pendingServantAction: null,
    ridingCarryActive: false,
  };
}

function findOpenStreetCorridor(map: SectorMapData, minLen: number): GridCoord[] {
  for (let y = 4; y < map.height - 4; y++) {
    let run: GridCoord[] = [];
    for (let x = 4; x < map.width - 4; x++) {
      if (isTileWalkable(map, x, y, 0) && !getBuildingAt(map, x, y)) {
        run.push({ x, y, z: 0 });
        if (run.length >= minLen) return run;
      } else {
        run = [];
      }
    }
  }
  throw new Error(`Could not find open street corridor of length ${minLen}`);
}

describe("Subphase 2.4.7 — Servant: Rider (Iskandar)", () => {
  const mvpMap = createMvpSectorMap();
  const cityMap = createCityMap("A");

  it("matches canonical Fate/Zero stats & derived pools (STR 630, END 790, AGI 290, MANA 450, LCK 830, AIM 420)", () => {
    const iskandar = FATE_ZERO_SERVANTS.find((s) => s.id === "iskandar")!;
    expect(iskandar).toBeDefined();
    expect(iskandar.servantClass).toBe("RIDER");
    expect(iskandar.stats).toEqual({
      str: 630,
      end: 790,
      agi: 290,
      mana: 450,
      lck: 830,
      aim: 420,
    });
    expect(iskandar.mov).toBe(8);
    expect(iskandar.movDismounted).toBe(8);
    expect(iskandar.range).toBe(1);
    expect(iskandar.tetherRange).toBe(15);

    const derived = computeServantDerived(iskandar.stats, iskandar);
    expect(derived.hpMax).toBe(1090);
    expect(derived.manaMax).toBe(660);
    expect(derived.mov).toBe(8);
    expect(derived.basicMeleeDamage).toBe(106);

    expect(ISKANDAR_SKILL_SPECS["SERVANT:iskandar:SKILL_1"].manaCost).toBe(60);
    expect(ISKANDAR_SKILL_SPECS["SERVANT:iskandar:SKILL_2"].manaCost).toBe(45);
    expect(ISKANDAR_SKILL_SPECS["SERVANT:iskandar:SKILL_3"].manaCost).toBe(55);
    expect(ISKANDAR_SKILL_SPECS["SERVANT:iskandar:SKILL_4"].manaCost).toBe(85);
    expect(ISKANDAR_SKILL_SPECS["SERVANT:iskandar:NP"].manaCost).toBe(260);
  });

  it("Passive Riding (A+): Mov 11 mounted outdoors vs Mov 8 dismounted indoors, Sprint bonus, Range-2 mount, and carry-Master shares Iskandar's tile across Phase 3", () => {
    const streetTile: GridCoord = { x: 14, y: 15, z: 0 };
    const interiorTile: GridCoord = { x: 21, y: 6, z: 0 }; // inside b2_warehouse
    expect(isIskandarMounted(mvpMap, streetTile)).toBe(true);
    expect(isIskandarMounted(mvpMap, interiorTile)).toBe(false);
    expect(getIskandarMoveBudget(mvpMap, streetTile, "COMBAT")).toBe(11);
    expect(getIskandarMoveBudget(mvpMap, interiorTile, "COMBAT")).toBe(8);
    expect(getIskandarMoveBudget(mvpMap, streetTile, "COMBAT", { sprint: true })).toBe(15);
    expect(getIskandarMoveBudget(mvpMap, streetTile, "EXPLORATION", { sprint: true })).toBe(28);
    expect(canMasterMountIskandar({ x: 14, y: 15, z: 0 }, { x: 16, y: 17, z: 0 })).toBe(true);
    expect(canMasterMountIskandar({ x: 14, y: 15, z: 0 }, { x: 17, y: 15, z: 0 })).toBe(false);
    expect(canMasterMountIskandar({ x: 14, y: 15, z: 0 }, { x: 14, y: 15, z: 2 })).toBe(false);

    const line = findOpenStreetCorridor(mvpMap, 11);
    const rider = createTestPlayer("isk", "Waver", "waver", "iskandar", line[0], line[0], true);
    rider.ridingCarryActive = true;
    const dummy = createTestPlayer("dum", "Tokiomi", "tokiomi", "gilgamesh", { x: 25, y: 20, z: 0 }, { x: 25, y: 20, z: 0 }, false);

    // Move 9 tiles along the street in Phase 3 while carrying Master
    const path9 = line.slice(1, 10);
    expect(path9).toHaveLength(9);
    rider.pendingServantMovePath = path9;

    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, dummy],
      traps: [],
    });

    const iskAfter = res.players[0];
    expect(iskAfter.servantPos).toEqual(path9[8]);
    expect(iskAfter.pos).toEqual(path9[8]);
    expect(iskAfter.ridingCarryActive).toBe(true);

    // Master dismounts cleanly if Iskandar enters Spirit Form or toggle turns off
    const dismountTest = createTestPlayer("isk2", "Waver", "waver", "iskandar", line[9], line[9], false);
    dismountTest.ridingCarryActive = true;
    const syncRes = syncIskandarCarriedMaster(dismountTest, line[9]);
    expect(syncRes.carried).toBe(false);
    expect(dismountTest.ridingCarryActive).toBe(false);
  });

  it("SKILL_1 Gordius Wheel: deals Physical 65 + 16% STR in 5x1 line, pushes perpendicularly sideways (with Rooftop Fall & Wall Collision), and honors Ranged Evasion", () => {
    expect(computeGordiusWheelRawDamage(630)).toBe(166);

    const line = findOpenStreetCorridor(mvpMap, 10);
    const origin = line[0];
    const targetTile = line[5];
    const lineTiles = computeGordiusWheelLineTiles(mvpMap, origin, targetTile);
    expect(lineTiles).toHaveLength(5);

    // Direct helper test: Rooftop fall (+35 dmg) and Wall collision (+25 dmg)
    const roofDrop = pushUnitPerpendicularSideways(
      mvpMap,
      { x: 19, y: 10, z: 2 },
      { x: 24, y: 10, z: 2 },
      { x: 21, y: 10, z: 2 }, // south edge of b2_warehouse rooftop (y=11 z=2 is EMPTY, z=0 is open)
      () => true,
    );
    expect(roofDrop.moved).toBe(true);
    expect(roofDrop.pushedPos.z).toBe(0);
    expect(roofDrop.fallDamage).toBe(ISKANDAR_GORDIUS_FALL_DAMAGE);

    const wallBlock = pushUnitPerpendicularSideways(
      mvpMap,
      { x: 5, y: 20, z: 0 },
      { x: 5, y: 25, z: 0 },
      { x: 4, y: 20, z: 0 },
      () => false,
    );
    expect(wallBlock.moved).toBe(false);
    expect(wallBlock.wallCollisionDamage).toBe(ISKANDAR_GORDIUS_WALL_COLLISION_DAMAGE);

    // Full turn resolution: enemy standing in 5x1 line is damaged and pushed 1 tile perpendicularly
    const rider = createTestPlayer("isk", "Waver", "waver", "iskandar", line[0], line[0], true);
    const victim = createTestPlayer("vic", "Kariya", "kariya", "lancelot", line[8], line[2], true);
    const startVicSrvPos = { ...victim.servantPos };
    rider.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: line[5],
    };

    const hitRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const vicAfter = hitRes.players[1];
    expect(vicAfter.servantHp).toBeLessThan(victim.servantHpMax);
    expect(vicAfter.servantPos.x).toBe(startVicSrvPos.x);
    expect(Math.abs(vicAfter.servantPos.y - startVicSrvPos.y)).toBe(1);
    expect(hitRes.players[0].servantMana).toBe(rider.servantMana - 60);
    expect(hitRes.players[0].servantCooldowns["SKILL_1"]).toBe(2);

    // Ranged Evasion: victim starts on line[2] and moves out sideways during Phase 3
    const rider2 = createTestPlayer("isk2", "Waver", "waver", "iskandar", line[0], line[0], true);
    const evader = createTestPlayer("evd", "Kayneth", "kayneth", "diarmuid", line[8], line[2], true);
    evader.pendingServantMovePath = [{ x: line[2].x, y: line[2].y + 1, z: 0 }];
    rider2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: line[5],
    };

    const evadePass = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [rider2, evader],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evadePass.players[1].servantHp).toBe(evader.servantHpMax);
    expect(evadePass.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);

    const evadeFail = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 3,
      day: 1,
      turnInDay: 4,
      trigger: "ALL_READY",
      players: [rider2, evader],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(evadeFail.players[1].servantHp).toBeLessThan(evader.servantHpMax);
    expect(evadeFail.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_FAIL")).toBe(true);
  });

  it("SKILL_2 Conqueror's Charisma: restores +35 Master Stamina, grants +15% team DR (2t), inflicts -10% Hit (2t) in radius 4, and skips Gilles via Prelati immunity", () => {
    const line = findOpenStreetCorridor(mvpMap, 12);
    const rider = createTestPlayer("isk", "Waver", "waver", "iskandar", line[0], line[0], true);
    rider.stamina = 40;
    const nearEnemy = createTestPlayer("near", "Kayneth", "kayneth", "diarmuid", line[2], line[3], true);
    const gillesEnemy = createTestPlayer("gil", "Ryuunosuke", "ryuunosuke", "gilles", line[4], line[4], true);
    const farEnemy = createTestPlayer("far", "Tokiomi", "tokiomi", "gilgamesh", line[9], line[9], true);

    const direct = resolveConquerorsCharisma(
      mvpMap,
      rider.playerId,
      rider.servantPos,
      rider.stamina,
      rider.staminaMax,
      [
        { playerId: nearEnemy.playerId, kind: "SERVANT", servantId: nearEnemy.servantId, pos: nearEnemy.servantPos },
        { playerId: gillesEnemy.playerId, kind: "SERVANT", servantId: gillesEnemy.servantId, pos: gillesEnemy.servantPos },
        { playerId: farEnemy.playerId, kind: "SERVANT", servantId: farEnemy.servantId, pos: farEnemy.servantPos },
      ],
    );
    expect(direct.staminaRestored).toBe(35);
    expect(direct.affectedEnemies).toEqual([{ playerId: "near", kind: "SERVANT" }]);
    expect(direct.skippedImmuneGilles).toEqual([{ playerId: "gil", kind: "SERVANT" }]);
    expect(getConquerorsCharismaDamageReductionPct([{ kind: "CONQUERORS_CHARISMA", turnsRemaining: 2 }])).toBe(15);
    expect(getIntimidatedHitPenaltyPct([{ kind: "INTIMIDATED_HIT", turnsRemaining: 2 }])).toBe(10);

    rider.pendingServantAction = { actor: "SERVANT", slot: "SKILL_2" };
    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, nearEnemy, gillesEnemy, farEnemy],
      traps: [],
    });

    const iskAfter = res.players[0];
    const nearAfter = res.players[1];
    const gillesAfter = res.players[2];
    const farAfter = res.players[3];

    expect(iskAfter.stamina).toBeGreaterThanOrEqual(75);
    expect(iskAfter.masterStatuses.some((s) => (s.kind as string) === "CONQUERORS_CHARISMA")).toBe(true);
    expect(iskAfter.servantStatuses.some((s) => (s.kind as string) === "CONQUERORS_CHARISMA")).toBe(true);
    expect(nearAfter.servantStatuses.some((s) => (s.kind as string) === "INTIMIDATED_HIT")).toBe(true);
    expect(gillesAfter.servantStatuses.some((s) => (s.kind as string) === "INTIMIDATED_HIT")).toBe(false);
    expect(farAfter.servantStatuses.some((s) => (s.kind as string) === "INTIMIDATED_HIT")).toBe(false);
  });

  it("SKILL_3 Chariot Flight: executes in Phase 3, leaps across canal/walls onto Rooftop Layer 2 carrying Master before Tether check, and is cancelled by Enkidu/Rooted/Stunned", () => {
    expect(ISKANDAR_SKILL_SPECS["SERVANT:iskandar:SKILL_3"].phase).toBe(3);

    // Leap from east sidewalk (x=11, y=5, z=0) over wall onto b1_diner Rooftop (x=9, y=5, z=2)
    const origin: GridCoord = { x: 11, y: 5, z: 0 };
    const roofDest: GridCoord = { x: 9, y: 5, z: 2 };
    expect(validateChariotFlightTarget(mvpMap, origin, roofDest, []).valid).toBe(true);
    expect(
      validateChariotFlightTarget(mvpMap, origin, roofDest, [{ kind: "ROOTED", turnsRemaining: 1 }]).valid,
    ).toBe(false);
    expect(
      validateChariotFlightTarget(mvpMap, origin, roofDest, [{ kind: "STUNNED", turnsRemaining: 1 }]).valid,
    ).toBe(false);

    // Leap across wall onto Rooftop Layer 2 in Phase 3 while carrying Master (0 Tether upkeep since Master rides along)
    const rider = createTestPlayer("isk", "Waver", "waver", "iskandar", origin, origin, true);
    rider.ridingCarryActive = true;
    const manaBeforeFlightMaster = rider.mana;
    const dummy = createTestPlayer("dum", "Tokiomi", "tokiomi", "gilgamesh", { x: 25, y: 20, z: 0 }, { x: 25, y: 20, z: 0 }, false);
    rider.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: roofDest,
    };

    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, dummy],
      traps: [],
    });

    expect(res.players[0].servantPos).toEqual(roofDest);
    expect(res.players[0].pos).toEqual(roofDest);
    expect(res.players[0].servantMana).toBe(rider.servantMana - 55);
    expect(res.players[0].mana).toBe(manaBeforeFlightMaster);
    expect(res.players[0].servantCooldowns["SKILL_3"]).toBe(3);
    expect(
      res.events.some(
        (e) =>
          e.phase === 3 &&
          e.kind === "MOVE_UNIT" &&
          e.actorPlayerId === "isk" &&
          e.actorKind === "SERVANT",
      ),
    ).toBe(true);
    expect(
      res.events.some(
        (e) =>
          e.phase === 3 &&
          e.kind === "MOVE_UNIT" &&
          e.actorPlayerId === "isk" &&
          e.actorKind === "MASTER",
      ),
    ).toBe(true);
    expect(res.events.some((e) => e.phase === 2 && e.kind === "MOVE_UNIT" && e.actorPlayerId === "isk")).toBe(false);

    // Cancelled cleanly when Gilgamesh's Enkidu catches Iskandar in Phase 1 (reaction fail -> Rooted before Phase 3)
    const openCorridor = findOpenStreetCorridor(mvpMap, 12);
    const iskEnkidu = createTestPlayer("isk_e", "Waver", "waver", "iskandar", openCorridor[0], openCorridor[0], true);
    const gilEnkidu = createTestPlayer("gil_e", "Tokiomi", "tokiomi", "gilgamesh", openCorridor[3], openCorridor[3], true);
    iskEnkidu.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: openCorridor[6],
    };
    gilEnkidu.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetEntityId: iskEnkidu.publicServantId,
      targetTile: { ...iskEnkidu.servantPos },
    };
    const enkiduRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [iskEnkidu, gilEnkidu],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(enkiduRes.players[0].servantPos).toEqual(openCorridor[0]);
    expect(enkiduRes.players[0].servantMana).toBe(iskEnkidu.servantMana);
    expect(enkiduRes.players[0].servantCooldowns["SKILL_3"] ?? 0).toBe(0);

    // Blocked when already Rooted — Mana and Cooldown untouched
    const rootedRider = createTestPlayer("isk_r", "Waver", "waver", "iskandar", origin, origin, true);
    rootedRider.servantStatuses = [{ kind: "ROOTED", turnsRemaining: 2 }];
    rootedRider.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: roofDest,
    };
    const rootedRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 3,
      day: 1,
      turnInDay: 4,
      trigger: "ALL_READY",
      players: [rootedRider, dummy],
      traps: [],
    });
    expect(rootedRes.players[0].servantPos).toEqual(origin);
    expect(rootedRes.players[0].servantMana).toBe(rootedRider.servantMana);
    expect(rootedRes.players[0].servantCooldowns["SKILL_3"] ?? 0).toBe(0);
  });

  it("SKILL_4 Via Expugnatio: deals Hybrid 50 + 10% STR + 14% MANA across 2x3 footprint and honors Ranged Evasion", () => {
    expect(computeViaExpugnatioRawDamage(630, 450)).toBe(176);
    const split = computeViaExpugnatioSplitDamage(630, 450);
    expect(split.physicalPart).toBe(113);
    expect(split.magicalPart).toBe(63);

    const footprint = computeViaExpugnatioFootprint(
      { x: 10, y: 15, z: 0 },
      { x: 14, y: 15, z: 0 },
      mvpMap.width,
      mvpMap.height,
    );
    expect(footprint).toHaveLength(6);

    const line = findOpenStreetCorridor(mvpMap, 12);
    const rider = createTestPlayer("isk", "Waver", "waver", "iskandar", line[0], line[0], true);
    const victim = createTestPlayer("vic", "Kariya", "kariya", "lancelot", line[8], line[4], true);
    rider.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      targetTile: line[4],
    };

    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(res.players[1].servantHp).toBeLessThan(victim.servantHpMax);
    expect(res.players[0].servantMana).toBe(rider.servantMana - 85);
    expect(res.players[0].servantCooldowns["SKILL_4"]).toBe(4);

    // Ranged Evasion when moving out of 2x3 footprint
    const rider2 = createTestPlayer("isk2", "Waver", "waver", "iskandar", line[0], line[0], true);
    const evader = createTestPlayer("evd", "Kayneth", "kayneth", "diarmuid", line[9], line[4], true);
    evader.pendingServantMovePath = [
      { x: line[4].x, y: line[4].y + 1, z: 0 },
      { x: line[4].x, y: line[4].y + 2, z: 0 },
      { x: line[4].x, y: line[4].y + 3, z: 0 },
    ];
    rider2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      targetTile: line[4],
    };

    const evRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [rider2, evader],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evRes.players[1].servantHp).toBe(evader.servantHpMax);
    expect(evRes.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });

  it("NP Ionioi Hetairoi: creates radius-6 arena (4t), spawns 4 Elite Soldiers, nullifies internal walls, traps enemies inside, and blocks outside shots", () => {
    const center: GridCoord = { x: 14, y: 15, z: 0 };
    const arena = createIonioiArenaRecord("isk", center, 1);
    expect(isInsideIonioiArena({ x: 19, y: 15, z: 0 }, arena)).toBe(true);
    expect(isInsideIonioiArena({ x: 22, y: 15, z: 0 }, arena)).toBe(false);
    expect(areBothInsideSameIonioiArena({ x: 12, y: 15, z: 0 }, { x: 17, y: 15, z: 0 }, [arena])).toBe(true);
    expect(isShotBlockedByIonioiArena({ x: 24, y: 15, z: 0 }, { x: 15, y: 15, z: 0 }, [arena])).toBe(true);

    const clamp = clampPathToIonioiArenas(
      "enemy",
      { x: 19, y: 15, z: 0 },
      [
        { x: 20, y: 15, z: 0 },
        { x: 21, y: 15, z: 0 },
        { x: 22, y: 15, z: 0 },
      ],
      [arena],
    );
    expect(clamp.blockedByArena).toBe(true);
    expect(clamp.clampedPath.every((p) => isInsideIonioiArena(p, arena))).toBe(true);

    const directSoldiers = spawnIonioiSoldiers(mvpMap, "isk", center, 1, new Set(["14,15,0"]));
    expect(directSoldiers).toHaveLength(4);
    expect(directSoldiers[0].hp).toBe(150);
    expect(directSoldiers[0].dodgePct).toBe(10);
    expect(directSoldiers[0].hitPct).toBe(80);
    expect(directSoldiers[0].damage).toBe(50);
    expect(directSoldiers[0].range).toBe(2);
    expect(directSoldiers[0].mov).toBe(4);
    expect(directSoldiers[0].appliesZoc).toBe(true);

    // Full turn resolution: cast Ionioi Hetairoi near a building wall + trapped enemy + outside sniper
    const rider = createTestPlayer("isk", "Waver", "waver", "iskandar", { x: 12, y: 10, z: 0 }, { x: 12, y: 10, z: 0 }, true);
    const trapped = createTestPlayer("trp", "Kariya", "kariya", "lancelot", { x: 15, y: 10, z: 0 }, { x: 15, y: 10, z: 0 }, true);
    const outsider = createTestPlayer("out", "Tokiomi", "tokiomi", "gilgamesh", { x: 24, y: 10, z: 0 }, { x: 24, y: 10, z: 0 }, true);

    rider.pendingServantAction = { actor: "SERVANT", slot: "NP" };
    // Trapped enemy tries to walk 8 tiles East out of the radius-6 arena in Phase 3
    trapped.pendingServantMovePath = Array.from({ length: 8 }, (_, idx) => ({
      x: 16 + idx,
      y: 10,
      z: 0 as const,
    }));

    const npRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, trapped, outsider],
      traps: [],
    });

    expect(npRes.ionioiArenas).toHaveLength(1);
    const activeArena = npRes.ionioiArenas![0];
    expect(activeArena.turnsRemaining).toBeGreaterThanOrEqual(3);
    const soldiers = (npRes.summons ?? []).filter((s) => s.kind === "IONIOI_SOLDIER");
    expect(soldiers).toHaveLength(4);
    // Trapped enemy remained inside perimeter
    expect(isInsideIonioiArena(npRes.players[1].servantPos, activeArena)).toBe(true);

    // Turn 2: outsider fires Gate of Babylon into the arena -> blocked by perimeter!
    const riderT2 = npRes.players[0];
    const trappedT2 = npRes.players[1];
    const outsiderT2 = npRes.players[2];
    outsiderT2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: { ...riderT2.servantPos },
    };
    const hpBeforeOutsideShot = riderT2.servantHp;
    const shotRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [riderT2, trappedT2, outsiderT2],
      traps: [],
      summons: npRes.summons,
      ionioiArenas: npRes.ionioiArenas,
      rngMode: "FORCE_HIT",
    });
    expect(shotRes.players[0].servantHp).toBe(hpBeforeOutsideShot);

    // Verify cityMap reference compiles cleanly for multi-sector helpers
    expect(getTileAt(cityMap, 0, 0, 0)).toBeDefined();
  });

  it("SKILL_1 Gordius Wheel: charges to final unobstructed walkable tile along line and carries Master if ridingCarryActive", () => {
    const line = findOpenStreetCorridor(mvpMap, 10);
    const rider = createTestPlayer("isk", "Waver", "waver", "iskandar", line[0], line[0], true);
    rider.ridingCarryActive = true;
    const dummy = createTestPlayer(
      "dum",
      "Tokiomi",
      "tokiomi",
      "gilgamesh",
      { x: 25, y: 20, z: 0 },
      { x: 25, y: 20, z: 0 },
      false,
    );
    rider.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: line[5],
    };

    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, dummy],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const iskAfter = res.players[0];
    expect(iskAfter.servantPos).toEqual(line[5]);
    expect(iskAfter.pos).toEqual(line[5]);
  });
});
