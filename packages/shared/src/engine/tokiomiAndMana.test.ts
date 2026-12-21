import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  addConsumableToInventory,
  computeFinalDamage,
  computeMasterDerived,
  computeServantDerived,
  computeTetherUpkeepForServant,
  createCityMap,
  createEmptyInventory,
  getBuildingAt,
  getDailyStipendYen,
  getEffectiveMasterStats,
  getEffectiveServantStats,
  getItemEffectivePrice,
  getServantDailyManaUpkeep,
  getStartingYen,
  getTileAt,
  isTileWalkable,
  resolveCombatTurn,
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

  let inventory = createEmptyInventory();
  if (masterId === "tokiomi") {
    inventory = addConsumableToInventory(inventory, "MANA_JEWEL", 3).inventory;
  }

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
    inventory,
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

function findDoorCoverShotSetup(map: SectorMapData): {
  attackerPos: GridCoord;
  targetPos: GridCoord;
} {
  for (const b of map.buildings) {
    for (const door of b.doors) {
      const dirs: ReadonlyArray<readonly [number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dy] of dirs) {
        const ax = door.x - dx * 2;
        const ay = door.y - dy * 2;
        const tx = door.x + dx;
        const ty = door.y + dy;
        if (
          isTileWalkable(map, ax, ay, 0) &&
          isTileWalkable(map, tx, ty, 0) &&
          getTileAt(map, door.x, door.y, 0) === "DOOR" &&
          !getBuildingAt(map, ax, ay) &&
          Boolean(getBuildingAt(map, tx, ty))
        ) {
          return {
            attackerPos: { x: ax, y: ay, z: 0 },
            targetPos: { x: tx, y: ty, z: 0 },
          };
        }
      }
    }
  }
  throw new Error("Could not find valid door cover geometry");
}

describe("Mana Upkeep, Active Mana Transfer, and Subphase 2.4.2 — Tokiomi Tohsaka", () => {
  const map = createCityMap();

  it("Dawn Servant Daily Base Mana Upkeep deducts Master -> Servant -> forces Spirit Form + 10% starvation HP penalty, while Gilles costs 0", () => {
    const line = findOpenStreetCorridor(map, 6);
    const paidMaster = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0], line[0], true);
    const overflowServant = createTestPlayer("p2", "Kiritsugu", "kiritsugu", "artoria", line[1], line[1], true);
    overflowServant.mana = 20; // Artoria upkeep = 60 -> 20 Master + 40 Servant
    const starved = createTestPlayer("p3", "Tokiomi", "tokiomi", "diarmuid", line[2], line[3], true);
    starved.mana = 10;
    starved.servantMana = 10; // Diarmuid upkeep = 50 -> short 30
    const gillesPlayer = createTestPlayer("p4", "Ryuunosuke", "ryuunosuke", "gilles", line[4], line[4], true);

    const startP1Mana = paidMaster.mana;
    const startP2SrvMana = overflowServant.servantMana;
    const startP3SrvHp = starved.servantHp;
    const startP4Mana = gillesPlayer.mana;
    const startP4SrvMana = gillesPlayer.servantMana;

    const out = resolveCombatTurn({
      map,
      players: [paidMaster, overflowServant, starved, gillesPlayer],
      traps: [],
      npcs: [],
      turnNumber: 24,
      day: 1,
      turnInDay: 24, // advances to nextTurnInDay === 1 (Dawn)
      trigger: "ALL_READY",
    });

    const p1After = out.players.find((p) => p.playerId === "p1")!;
    const p2After = out.players.find((p) => p.playerId === "p2")!;
    const p3After = out.players.find((p) => p.playerId === "p3")!;
    const p4After = out.players.find((p) => p.playerId === "p4")!;

    expect(getServantDailyManaUpkeep("lancelot")).toBe(70);
    expect(p1After.mana).toBe(startP1Mana - 70);
    expect(p2After.mana).toBe(0);
    expect(p2After.servantMana).toBe(startP2SrvMana - 40);
    expect(p3After.mana).toBe(0);
    expect(p3After.servantMana).toBe(0);
    expect(p3After.servantMaterialized).toBe(false);
    expect(p3After.servantPos).toEqual(p3After.pos);
    expect(p3After.servantHp).toBe(startP3SrvHp - Math.round(starved.servantHpMax * 0.1));
    expect(out.personalAlerts.some((a) => a.recipientPlayerId === "p3" && a.kind === "MANA_UPKEEP")).toBe(true);
    expect(getServantDailyManaUpkeep("gilles")).toBe(0);
    expect(p4After.mana).toBe(startP4Mana);
    expect(p4After.servantMana).toBe(startP4SrvMana);
  });

  it("Post-movement Tether Drain triggers immediately after Phase 3 step out and pays 2× Master cost under SEAL_BROKEN", () => {
    const line = findOpenStreetCorridor(map, 22);
    // Artoria tetherRange = 15. Start Servant at 14t, step out to 17t in Phase 3
    const p = createTestPlayer("p1", "Tokiomi", "tokiomi", "artoria", line[0], line[14], true);
    p.servantMana = 100; // Both Servant and Master pay Tether upkeep (Master pays 2× under SEAL_BROKEN)
    p.masterStatuses.push({ kind: "SEAL_BROKEN", turnsRemaining: 2 });
    p.pendingServantMovePath = [line[15], line[16], line[17]];

    const startMasterMana = p.mana;
    const expectedCost = computeTetherUpkeepForServant("artoria", 17, 15);
    expect(expectedCost).toBeGreaterThan(0);

    const out = resolveCombatTurn({
      map,
      players: [p],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });

    const pAfter = out.players[0];
    expect(pAfter.mana).toBe(startMasterMana - expectedCost * 2);

    // Stepping back within 15t yields 0 Tether drain
    pAfter.pendingServantMovePath = [line[16], line[15], line[14]];
    const manaBeforeReturn = pAfter.mana;
    const outBack = resolveCombatTurn({
      map,
      players: [pAfter],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    expect(outBack.players[0].mana).toBe(manaBeforeReturn);
  });

  it("Phase 2 Active MANA_TRANSFER moves 10–50 Master Mana -> Servant Mana, respects SEAL_BROKEN 0.5×, and rejects out-of-tether or Silenced", () => {
    const line = findOpenStreetCorridor(map, 20);
    const pNorm = createTestPlayer("p1", "Tokiomi", "tokiomi", "artoria", line[0], line[2], true);
    pNorm.servantMana -= 120;
    pNorm.pendingMasterAction = { actor: "MASTER", slot: "MANA_TRANSFER" };

    const pSealed = createTestPlayer("p2", "Kariya", "kariya", "lancelot", line[1], line[3], true);
    pSealed.servantMana -= 120;
    pSealed.masterStatuses.push({ kind: "SEAL_BROKEN", turnsRemaining: 2 });
    pSealed.pendingMasterAction = { actor: "MASTER", slot: "MANA_TRANSFER" };

    const startM1 = pNorm.mana;
    const startS1 = pNorm.servantMana;
    const startM2 = pSealed.mana;
    const startS2 = pSealed.servantMana;

    const out = resolveCombatTurn({
      map,
      players: [pNorm, pSealed],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });

    const p1After = out.players.find((p) => p.playerId === "p1")!;
    const p2After = out.players.find((p) => p.playerId === "p2")!;
    expect(p1After.mana).toBe(startM1 - 50);
    expect(p1After.servantMana).toBe(startS1 + 50);
    expect(p2After.mana).toBe(startM2 - 50);
    expect(p2After.servantMana).toBe(startS2 + 25);

    // Custom manaTransferAmount (25) transfers exact 25
    const pCustom = createTestPlayer("p1b", "Tokiomi", "tokiomi", "gilgamesh", line[0], line[1], true);
    pCustom.servantMana -= 120;
    pCustom.pendingMasterAction = { actor: "MASTER", slot: "MANA_TRANSFER", manaTransferAmount: 25 };
    const cM = pCustom.mana;
    const cS = pCustom.servantMana;
    const outCustom = resolveCombatTurn({
      map,
      players: [pCustom],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outCustom.players[0].mana).toBe(cM - 25);
    expect(outCustom.players[0].servantMana).toBe(cS + 25);

    // Fails if outside Tether Range (Artoria 15t)
    const pFar = createTestPlayer("p3", "Waver", "waver", "artoria", line[0], line[18], true);
    pFar.servantMana -= 100;
    pFar.pendingMasterAction = { actor: "MASTER", slot: "MANA_TRANSFER" };
    const m3Before = pFar.mana;
    const s3Before = pFar.servantMana;
    const outFar = resolveCombatTurn({
      map,
      players: [pFar],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    expect(outFar.players[0].mana).toBe(
      m3Before - computeTetherUpkeepForServant("artoria", 18, 15),
    );
    expect(outFar.players[0].servantMana).toBe(
      s3Before - computeTetherUpkeepForServant("artoria", 18, 15),
    );

    // Rejected if Master is SILENCED
    const pSil = createTestPlayer("p4", "Tokiomi", "tokiomi", "gilgamesh", line[0], line[1], true);
    pSil.servantMana -= 100;
    pSil.masterStatuses.push({ kind: "SILENCED", turnsRemaining: 2 });
    pSil.pendingMasterAction = { actor: "MASTER", slot: "MANA_TRANSFER" };
    const m4Before = pSil.mana;
    const outSil = resolveCombatTurn({
      map,
      players: [pSil],
      traps: [],
      npcs: [],
      turnNumber: 4,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
    });
    expect(outSil.players[0].mana).toBe(m4Before);
  });

  it("Tokiomi Passive (Noble Lineage): +30% starting/daily Yen (¥390 / ¥195), 25% off Mana Jewels (¥90), and 3× starting Mana Jewels", () => {
    expect(getStartingYen("tokiomi")).toBe(390);
    expect(getDailyStipendYen("tokiomi")).toBe(195);
    expect(getItemEffectivePrice("MANA_JEWEL", "tokiomi", 0, false)).toBe(90);
    expect(getItemEffectivePrice("MANA_JEWEL", "kirei", 0, false)).toBe(120);

    const line = findOpenStreetCorridor(map, 2);
    const toki = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", line[0]);
    expect(toki.yen).toBe(390);
    expect(toki.inventory?.consumables.find((c) => c.itemId === "MANA_JEWEL")?.quantity).toBe(3);
  });

  it("Tokiomi Skill 1 (Gandr): 20 + 45% MC (63 raw) Magical, 20 Mana, CD 1t, applies GANDR_CURSE (-15% AGI, -10% AIM 2t), triggers Ranged Evasion, and is cleansed by Church Blessing / Medkit", () => {
    const line = findOpenStreetCorridor(map, 10);
    const toki = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", line[0]);
    const victim = createTestPlayer("p2", "Kiritsugu", "kiritsugu", "artoria", line[4]);
    victim.pendingMovePath = [line[5], line[6], line[7]]; // Steps outside Range 5 -> Ranged Evasion

    toki.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetTile: line[4],
    };

    // Pass evasion check -> dodges all damage & avoids Gandr curse
    const outPass = resolveCombatTurn({
      map,
      players: [toki, victim],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    const vPass = outPass.players.find((p) => p.playerId === "p2")!;
    expect(vPass.hp).toBe(vPass.hpMax);
    expect(vPass.masterStatuses.some((s) => s.kind === "GANDR_CURSE")).toBe(false);
    expect(outPass.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);

    // Fail evasion check -> takes Magical damage & receives GANDR_CURSE (2 subsequent turns)
    const toki2 = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", line[0]);
    const victim2 = createTestPlayer("p2", "Kiritsugu", "kiritsugu", "artoria", line[4]);
    victim2.pendingMovePath = [line[5], line[6], line[7]];
    toki2.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetTile: line[4],
    };

    const tokiDef = FATE_ZERO_MASTERS.find((m) => m.id === "tokiomi")!;
    const vDerived = computeMasterDerived(
      FATE_ZERO_MASTERS.find((m) => m.id === "kiritsugu")!.stats,
      FATE_ZERO_MASTERS.find((m) => m.id === "kiritsugu")!.passiveFlags,
    );
    const rawGandr = Math.round(20 + tokiDef.stats.mc * 0.45); // 63
    expect(rawGandr).toBe(63);
    const expectedDmg = computeFinalDamage({
      rawDamage: rawGandr,
      targetEndReductionPct: vDerived.endDamageReduction,
    });

    const outFail = resolveCombatTurn({
      map,
      players: [toki2, victim2],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });

    const tFail = outFail.players.find((p) => p.playerId === "p1")!;
    const vFail = outFail.players.find((p) => p.playerId === "p2")!;
    expect(tFail.mana).toBe(toki2.manaMax - 20);
    expect(tFail.masterCooldowns["SKILL_1"] ?? 0).toBe(0);
    expect(vFail.hp).toBe(vFail.hpMax - expectedDmg);

    const gandrStatus = vFail.masterStatuses.find((s) => s.kind === "GANDR_CURSE");
    expect(gandrStatus?.turnsRemaining).toBe(2);

    const kiritsuguBase = FATE_ZERO_MASTERS.find((m) => m.id === "kiritsugu")!.stats;
    const cursedStats = getEffectiveMasterStats(kiritsuguBase, vFail.masterStatuses);
    expect(cursedStats.agi).toBe(Math.round(kiritsuguBase.agi * 0.85));
    expect(cursedStats.aim).toBe(Math.round(kiritsuguBase.aim * 0.9));

    const artoriaBase = FATE_ZERO_SERVANTS.find((s) => s.id === "artoria")!.stats;
    const cursedSrvStats = getEffectiveServantStats(artoriaBase, false, true);
    expect(cursedSrvStats.agi).toBe(Math.round(artoriaBase.agi * 0.85));
    expect(cursedSrvStats.aim).toBe(Math.round(artoriaBase.aim * 0.9));

    // Verify Combat Medkit cleanses GANDR_CURSE
    vFail.inventory = addConsumableToInventory(
      vFail.inventory ?? createEmptyInventory(),
      "COMBAT_MEDKIT",
      1,
    ).inventory;
    vFail.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "COMBAT_MEDKIT" };
    const outCleansed = resolveCombatTurn({
      map,
      players: [vFail],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    expect(outCleansed.players[0].masterStatuses.some((s) => s.kind === "GANDR_CURSE")).toBe(false);

    // Verify Kirei's Church Blessing (SKILL_3) also cleanses GANDR_CURSE
    const cursedKirei = createTestPlayer("pk", "Kirei", "kirei", "hassan", line[0]);
    cursedKirei.masterStatuses.push({ kind: "GANDR_CURSE", turnsRemaining: 2 });
    cursedKirei.pendingMasterAction = { actor: "MASTER", slot: "SKILL_3" };
    const outKireiClean = resolveCombatTurn({
      map,
      players: [cursedKirei],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    expect(outKireiClean.players[0].masterStatuses.some((s) => s.kind === "GANDR_CURSE")).toBe(false);
  });

  it("Tokiomi Skill 2 (Jewel Burst Fire): 50 + 95% MC (140 raw) 3×3 Magical, 0.75× vs Servant, 1 Mana Jewel + 40 Mana, CD 3t, ignores Door cover, and scorches ground next turn for 20 Magical", () => {
    const setup = findDoorCoverShotSetup(map);
    const toki = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", setup.attackerPos);
    const enemy = createTestPlayer(
      "p2",
      "Kirei",
      "kirei",
      "hassan",
      setup.targetPos,
      setup.targetPos,
      true,
    );

    toki.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2",
      targetTile: setup.targetPos,
    };

    const tokiDef = FATE_ZERO_MASTERS.find((m) => m.id === "tokiomi")!;
    const rawBurst = Math.round(50 + tokiDef.stats.mc * 0.95); // 140
    expect(rawBurst).toBe(140);

    const kireiDerived = computeMasterDerived(
      FATE_ZERO_MASTERS.find((m) => m.id === "kirei")!.stats,
      FATE_ZERO_MASTERS.find((m) => m.id === "kirei")!.passiveFlags,
    );
    const hassanDerived = computeServantDerived(
      FATE_ZERO_SERVANTS.find((s) => s.id === "hassan")!.stats,
      FATE_ZERO_SERVANTS.find((s) => s.id === "hassan")!,
    );
    const expectedMstDmg = computeFinalDamage({
      rawDamage: rawBurst,
      targetEndReductionPct: kireiDerived.endDamageReduction,
    });
    const expectedSrvDmg = Math.max(
      1,
      Math.round(
        computeFinalDamage({
          rawDamage: rawBurst,
          targetEndReductionPct: hassanDerived.endDamageReduction,
        }) * 0.75,
      ),
    );

    const out = resolveCombatTurn({
      map,
      players: [toki, enemy],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });

    const tAfter = out.players.find((p) => p.playerId === "p1")!;
    const eAfter = out.players.find((p) => p.playerId === "p2")!;

    expect(tAfter.mana).toBe(toki.manaMax - 40);
    expect(tAfter.masterCooldowns["SKILL_2"]).toBe(2); // 3 -> 2 at end of turn
    expect(tAfter.inventory?.consumables.find((c) => c.itemId === "MANA_JEWEL")?.quantity).toBe(2);
    expect(eAfter.hp).toBe(eAfter.hpMax - expectedMstDmg);
    expect(eAfter.servantHp).toBe(eAfter.servantHpMax - expectedSrvDmg);
    expect(out.scorchedZones).toHaveLength(1);
    expect(out.scorchedZones[0].turnsRemaining).toBe(1);

    // Next turn: enemy staying inside 3x3 takes 20 base Magical burn damage, then zone expires
    const hpBeforeBurn = eAfter.hp;
    const srvHpBeforeBurn = eAfter.servantHp;
    const expectedMstBurn = computeFinalDamage({
      rawDamage: 20,
      targetEndReductionPct: kireiDerived.endDamageReduction,
    });
    const expectedSrvBurn = computeFinalDamage({
      rawDamage: 20,
      targetEndReductionPct: hassanDerived.endDamageReduction,
    });

    const outNext = resolveCombatTurn({
      map,
      players: [tAfter, eAfter],
      traps: out.traps,
      smokeClouds: out.smokeClouds,
      scorchedZones: out.scorchedZones,
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });

    const eAfterBurn = outNext.players.find((p) => p.playerId === "p2")!;
    expect(eAfterBurn.hp).toBe(hpBeforeBurn - expectedMstBurn);
    expect(eAfterBurn.servantHp).toBe(srvHpBeforeBurn - expectedSrvBurn);
    expect(outNext.scorchedZones).toHaveLength(0);

    // Moving out of 3x3 triggers Ranged Evasion (1d100 < Target AGI)
    const open = findOpenStreetCorridor(map, 10);
    const tokiEv = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", open[0]);
    const mover = createTestPlayer("p2", "Kiritsugu", "kiritsugu", "artoria", open[4]);
    mover.pendingMovePath = [open[5], open[6], open[7]]; // Steps outside 3x3 around open[4]
    tokiEv.pendingMasterAction = { actor: "MASTER", slot: "SKILL_2", targetTile: open[4] };
    const outEvade = resolveCombatTurn({
      map,
      players: [tokiEv, mover],
      traps: [],
      npcs: [],
      turnNumber: 4,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    expect(outEvade.players.find((p) => p.playerId === "p2")!.hp).toBe(mover.hpMax);
    expect(outEvade.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });

  it("Tokiomi Skill 3 (Elegant Barrier): grants 45 + 70% MC (112) Shield to Self OR Own Servant (Range 4, 55 Mana, CD 4t) and cleanly removes unused barrier after 2 turns", () => {
    const line = findOpenStreetCorridor(map, 4);
    const toki = createTestPlayer("p1", "Tokiomi", "tokiomi", "gilgamesh", line[0], line[2], true);
    toki.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_3",
      skillMode: "TARGET_OWN_SERVANT",
    };

    const outCast = resolveCombatTurn({
      map,
      players: [toki],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });

    let cur = outCast.players[0];
    expect(cur.mana).toBe(toki.manaMax - 55);
    expect(cur.masterCooldowns["SKILL_3"]).toBe(3); // 4 -> 3 at end of turn
    expect(cur.servantShield).toBe(112);
    expect(cur.servantStatuses.find((s) => s.kind === "ELEGANT_BARRIER")?.turnsRemaining).toBe(2);

    // Turn 3 (1 turn remaining): barrier still active
    const outMid = resolveCombatTurn({
      map,
      players: [cur],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    cur = outMid.players[0];
    expect(cur.servantShield).toBe(112);
    expect(cur.servantStatuses.find((s) => s.kind === "ELEGANT_BARRIER")?.turnsRemaining).toBe(1);

    // Turn 4 (expired): remaining unused barrier shield removed cleanly
    const outEnd = resolveCombatTurn({
      map,
      players: [cur],
      traps: [],
      npcs: [],
      turnNumber: 4,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
    });
    expect(outEnd.players[0].servantShield).toBe(0);
    expect(outEnd.players[0].servantStatuses.some((s) => s.kind === "ELEGANT_BARRIER")).toBe(false);
  });

  it("Tokiomi Skill 4 (Aristocrat's Flow): transfers 80 + 60% MC (137, or 69 under SEAL_BROKEN) Servant Mana & gives +1 Range on Servant's next Phase 4 skill in the same turn", () => {
    const line = findOpenStreetCorridor(map, 10);
    // Artoria SKILL_4 (Strike Air) has base Range 5. Put target at 6 tiles!
    const toki = createTestPlayer("p1", "Tokiomi", "tokiomi", "artoria", line[0], line[0], true);
    toki.servantMana -= 200;
    const dummy = createTestPlayer("p2", "Waver", "waver", "iskandar", line[6]);

    toki.pendingMasterAction = { actor: "MASTER", slot: "SKILL_4" };
    toki.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4", // Strike Air: base Range 5 -> boosted to Range 6 in Phase 2 -> hits target at line[6]!
      targetTile: line[6],
    };

    const startSrvMana = toki.servantMana;
    const out = resolveCombatTurn({
      map,
      players: [toki, dummy],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });

    const tAfter = out.players.find((p) => p.playerId === "p1")!;
    const dAfter = out.players.find((p) => p.playerId === "p2")!;

    expect(tAfter.mana).toBe(toki.manaMax - 60);
    expect(tAfter.masterCooldowns["SKILL_4"]).toBe(4); // 5 -> 4 at end of turn
    // +137 from Aristocrat's Flow minus 80 spent by Artoria's Strike Air (SKILL_4)
    expect(tAfter.servantMana).toBe(startSrvMana + 137 - 80);
    expect(dAfter.hp).toBeLessThan(dAfter.hpMax); // Proves Range 5 skill hit at 6 tiles!
    expect(tAfter.servantStatuses.some((s) => s.kind === "ARISTOCRAT_FLOW_RANGE")).toBe(false);

    // Verify SEAL_BROKEN halves Aristocrat's Flow transfer: Math.round(137 * 0.5) = 69
    const tokiSealed = createTestPlayer("p3", "Tokiomi", "tokiomi", "gilgamesh", line[0], line[0], true);
    tokiSealed.servantMana -= 200;
    tokiSealed.masterStatuses.push({ kind: "SEAL_BROKEN", turnsRemaining: 2 });
    tokiSealed.pendingMasterAction = { actor: "MASTER", slot: "SKILL_4" };
    const startSealedSrvMana = tokiSealed.servantMana;
    const outSealed = resolveCombatTurn({
      map,
      players: [tokiSealed],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outSealed.players[0].servantMana).toBe(startSealedSrvMana + 69);
  });

  it("Tether distance upkeep drains BOTH Master and Servant mana, collapses to Spirit Form on 0 or shortfall, and locks rematerialization for 1 turn", () => {
    const line = findOpenStreetCorridor(map, 2);
    const outPos = { x: line[0].x + 20, y: line[0].y, z: 0 as const }; // Artoria tetherRange=15 -> 20t costs 15/turn

    // 1) Both Master and Servant have surplus mana -> BOTH pay 15, Servant stays materialized, cooldown 0
    const bothPaid = createTestPlayer("t1", "Tokiomi", "tokiomi", "artoria", line[0], outPos, true);
    bothPaid.mana = 100;
    bothPaid.servantMana = 100;
    const outBoth = resolveCombatTurn({
      map,
      players: [bothPaid],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outBoth.players[0].mana).toBe(85);
    expect(outBoth.players[0].servantMana).toBe(85);
    expect(outBoth.players[0].servantMaterialized).toBe(true);
    expect(outBoth.players[0].tetherResummonCooldownTurns).toBe(0);

    // 2) Master cannot afford Tether upkeep even though Servant has full mana -> Spirit Form + 1-turn cooldown
    const masterShort = createTestPlayer("t2", "Kiritsugu", "kiritsugu", "artoria", line[0], outPos, true);
    masterShort.mana = 10; // needs 15
    masterShort.servantMana = 200;
    const outMasterShort = resolveCombatTurn({
      map,
      players: [masterShort],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outMasterShort.players[0].servantMaterialized).toBe(false);
    expect(outMasterShort.players[0].servantPos).toEqual(line[0]);
    expect(outMasterShort.players[0].tetherOutTurns).toBe(0);
    expect(outMasterShort.players[0].tetherResummonCooldownTurns).toBe(1);

    // 3) Master hits exactly 0 mana after paying Tether upkeep -> Spirit Form + 1-turn cooldown
    const masterZero = createTestPlayer("t3", "Kiritsugu", "kiritsugu", "artoria", line[0], outPos, true);
    masterZero.mana = 15; // pays 15 -> 0
    masterZero.servantMana = 200;
    const outMasterZero = resolveCombatTurn({
      map,
      players: [masterZero],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outMasterZero.players[0].mana).toBe(0);
    expect(outMasterZero.players[0].servantMaterialized).toBe(false);
    expect(outMasterZero.players[0].tetherResummonCooldownTurns).toBe(1);

    // 4) Servant cannot afford OR hits 0 mana even though Master has full mana -> Spirit Form + 1-turn cooldown
    const srvZero = createTestPlayer("t4", "Tokiomi", "tokiomi", "artoria", line[0], outPos, true);
    srvZero.mana = 200;
    srvZero.servantMana = 15; // pays 15 -> 0
    const outSrvZero = resolveCombatTurn({
      map,
      players: [srvZero],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outSrvZero.players[0].servantMana).toBe(0);
    expect(outSrvZero.players[0].servantMaterialized).toBe(false);
    expect(outSrvZero.players[0].tetherResummonCooldownTurns).toBe(1);

    // 5) Resolving 1 subsequent turn in Spirit Form decrements tetherResummonCooldownTurns from 1 to 0
    const nextTurn = resolveCombatTurn({
      map,
      players: [outSrvZero.players[0]],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    expect(nextTurn.players[0].tetherResummonCooldownTurns).toBe(0);
  });

  it("decrements spiritFormCooldownTurns from 2 -> 1 -> 0 across 2 resolved turns", () => {
    const line = findOpenStreetCorridor(map, 6);
    const p1 = createTestPlayer("sf1", "Kiritsugu", "kiritsugu", "artoria", line[0], line[0], false);
    p1.spiritFormCooldownTurns = 2;

    const t1 = resolveCombatTurn({
      map,
      players: [p1],
      traps: [],
      npcs: [],
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(t1.players[0].spiritFormCooldownTurns).toBe(1);

    const t2 = resolveCombatTurn({
      map,
      players: [t1.players[0]],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
    });
    expect(t2.players[0].spiritFormCooldownTurns).toBe(0);
  });
});
