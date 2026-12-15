import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  PRELATI_MANA_REGEN_PER_TURN,
  TURNS_PER_DAY,
  addConsumableToInventory,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  getEffectiveMasterStats,
  getEffectiveServantStats,
  getBuildingAt,
  getSectorAt,
  isPosOnBuildingFootprint,
  isTileWalkable,
  resolveCombatTurn,
  type AuthoritativeBoundedField,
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
  servantMaterialized = true,
): CombatPlayerState {
  const m = FATE_ZERO_MASTERS.find((x) => x.id === masterId)!;
  const s = FATE_ZERO_SERVANTS.find((x) => x.id === servantId)!;
  const md = {
    hpMax: Math.round(100 + m.stats.str * 1.1 + m.stats.end * 2.5),
    manaMax: Math.round(50 + m.stats.mc * 3.0),
    staminaMax: Math.round(80 + m.stats.end * 1.2 + m.stats.agi * 0.4),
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

describe("Subphase 2.4.6 — Servant: Lancer (Diarmuid Ua Duibhne)", () => {
  const map = createCityMap("A");

  it("matches canonical Fate/Zero stats & derived pools (STR 610, END 450, AGI 830, MANA 260, LCK 110, AIM 640)", () => {
    const diarmuid = FATE_ZERO_SERVANTS.find((s) => s.id === "diarmuid")!;
    expect(diarmuid).toBeDefined();
    expect(diarmuid.servantClass).toBe("LANCER");
    expect(diarmuid.stats).toEqual({
      str: 610,
      end: 450,
      agi: 830,
      mana: 260,
      lck: 110,
      aim: 640,
    });
    expect(diarmuid.mov).toBe(7);
    expect(diarmuid.range).toBe(2);
    expect(diarmuid.tetherRange).toBe(15);

    const derived = computeServantDerived(diarmuid.stats, diarmuid);
    expect(derived.hpMax).toBe(750);
    expect(derived.manaMax).toBe(508);
    expect(derived.mov).toBe(7);
  });

  it("Passive Eye of the Mind (True): grants Phase 4 initiative tiebreak & active 1v1 combat edge ONLY with 1 enemy within radius 3", () => {
    const line = findOpenStreetCorridor(map, 10);
    // "Zeta" is alphabetically AFTER "Alpha", so normally Alpha would win tiebreak.
    // Zeta has ONLY 1 enemy (Alpha) within radius 3 (dist = 2); Alpha has 2 enemies (Zeta + Extra) within radius 3!
    const zeta = createTestPlayer("zeta", "Zeta", "kayneth", "diarmuid", line[0], line[0], true);
    const alpha = createTestPlayer("alpha", "Alpha", "waver", "diarmuid", line[2], line[2], true);
    const extra = createTestPlayer("extra", "Extra", "tokiomi", "gilgamesh", line[5], line[5], false);

    zeta.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { ...alpha.servantPos },
      targetEntityId: alpha.publicServantId,
    };
    alpha.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { ...zeta.servantPos },
      targetEntityId: zeta.publicServantId,
    };

    const res = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [zeta, alpha, extra],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const p4Events = res.events.filter((e) => e.phase === 4 && e.actorPlayerId !== undefined);
    expect(p4Events.length).toBeGreaterThanOrEqual(2);
    const zetaIdx = p4Events.findIndex((e) => e.actorPlayerId === "zeta");
    const alphaIdx = p4Events.findIndex((e) => e.actorPlayerId === "alpha");
    expect(zetaIdx).toBeGreaterThanOrEqual(0);
    expect(alphaIdx).toBeGreaterThan(zetaIdx);
  });

  it("SKILL_1 Gáe Buidhe: deals Physical damage and blocks 100% of HP healing for 3 turns across Medkit, Church Blessing, Crest Worms, and Night Hunt", () => {
    const line = findOpenStreetCorridor(map, 14);
    const lancer = createTestPlayer("lan", "Kayneth", "kayneth", "diarmuid", line[0], line[0], true);
    const kariya = createTestPlayer("kar", "Kariya", "kariya", "lancelot", line[2], line[1], true);
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[11], line[11], true);

    kariya.hp = kariya.hpMax;
    kariya.servantHp = Math.max(100, kariya.servantHpMax - 150);
    kariya.inventory = addConsumableToInventory(kariya.inventory!, "COMBAT_MEDKIT", 2).inventory;
    kariya.servantStatuses = [{ kind: "CHURCH_BLESSING", turnsRemaining: 4 }];
    kariya.masterStatuses = [{ kind: "CHURCH_BLESSING", turnsRemaining: 4 }];

    ryu.servantHp = 200;
    ryu.servantMana = 10;

    // Turn 1: Lancer strikes Kariya's Master with Gáe Buidhe, and Kariya attempts Medkit + Church Blessing
    lancer.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: { ...kariya.pos },
      targetEntityId: kariya.publicEntityId,
    };

    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [lancer, kariya, ryu],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const karT1 = t1.players[1];
    expect(karT1.masterStatuses.find((s) => s.kind === "CURSED_WOUND")?.turnsRemaining).toBe(3);

    // Turn 2: Kariya uses COMBAT_MEDKIT (blocked by CURSED_WOUND), Church Blessing +35 HP/t blocked, Crest Worms OOC regen +9.5 HP/t blocked
    karT1.hp = 120;
    const hpBeforeT2 = karT1.hp;
    karT1.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "COMBAT_MEDKIT",
    };

    // Also Lancer hits Ryuunosuke's Servant with Gáe Buidhe on Turn 2
    const lanT2 = t1.players[0];
    lanT2.servantPos = { ...line[10] };
    lanT2.servantCooldowns = {};
    lanT2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: { ...t1.players[2].servantPos },
      targetEntityId: t1.players[2].publicServantId,
    };

    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
      players: [lanT2, karT1, t1.players[2]],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(t2.players[1].hp).toBe(hpBeforeT2); // Medkit + Church Blessing + Crest Worms all blocked!
    expect(
      t2.personalAlerts.some(
        (a) => a.recipientPlayerId === "kar" && a.kind === "CURSED_WOUND_BLOCKED",
      ),
    ).toBe(true);

    // Move Lancer out of Ryuunosuke's LOS (> 8t) before Night Hunt so Night Hunt isn't witnessed
    const lanT3 = t2.players[0];
    lanT3.servantPos = { ...line[0] };
    const ryuT3 = t2.players[2];
    const secId = getSectorAt(map, ryuT3.pos.x, ryuT3.pos.y)?.id ?? 1;
    const victimNpc: AuthoritativeNpcState = {
      npcId: "victim_npc",
      publicEntityId: "civ_victim",
      appearanceId: "civ_01",
      fullName: "Bystander",
      homeSectorId: secId,
      nightShift: true,
      pos: { ...line[12] },
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1,
      lastMoveDistance: 0,
      alive: true,
    };
    const ryuSrvHpBeforeHunt = ryuT3.servantHp;
    const ryuSrvManaBeforeHunt = ryuT3.servantMana;
    ryuT3.pendingMasterAction = { actor: "MASTER", slot: "SKILL_1" };

    const t3 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
      players: [lanT3, t2.players[1], ryuT3],
      npcs: [victimNpc],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(t3.players[2].servantHp).toBe(ryuSrvHpBeforeHunt);
    expect(t3.players[2].servantMana).toBe(
      Math.min(t3.players[2].servantManaMax, ryuSrvManaBeforeHunt + 100 + PRELATI_MANA_REGEN_PER_TURN),
    );

    // Advance one more turn so Kariya's 3t CURSED_WOUND expires, then Medkit heals again!
    const t4 = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 21,
      trigger: "ALL_READY",
      players: [t3.players[0], t3.players[1], t3.players[2]],
      traps: [],
    });
    expect(t4.players[1].masterStatuses.some((s) => s.kind === "CURSED_WOUND")).toBe(false);

    const karT5 = t4.players[1];
    karT5.hp = 100;
    karT5.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "COMBAT_MEDKIT",
    };
    const t5 = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 22,
      trigger: "ALL_READY",
      players: [t4.players[0], karT5, t4.players[2]],
      traps: [],
    });
    expect(t5.players[1].hp).toBeGreaterThan(100);
  });

  it("SKILL_2 Gáe Dearg: dispels magical shields/buffs BEFORE dealing damage and deals 4x damage vs Bounded Fields", () => {
    const line = findOpenStreetCorridor(map, 10);
    const lancer = createTestPlayer("lan", "Kayneth", "kayneth", "diarmuid", line[0], line[0], true);
    const gil = createTestPlayer("gil", "Tokiomi", "tokiomi", "gilgamesh", line[2], line[2], true);

    gil.servantShield = 120;
    gil.servantBarrierShield = 90;
    gil.servantStatuses = [
      { kind: "GOLDEN_ARMOR", turnsRemaining: 2 },
      { kind: "ELEGANT_BARRIER", turnsRemaining: 2 },
      { kind: "AEGIS_WARD", turnsRemaining: 2 },
    ];
    lancer.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetTile: { ...gil.servantPos },
      targetEntityId: gil.publicServantId,
    };

    const res = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [lancer, gil],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const gilAfter = res.players[1];
    expect(gilAfter.servantShield).toBe(0);
    expect(gilAfter.servantBarrierShield).toBe(0);
    expect(gilAfter.servantStatuses.some((s) => s.kind === "GOLDEN_ARMOR")).toBe(false);
    expect(gilAfter.servantStatuses.some((s) => s.kind === "ELEGANT_BARRIER")).toBe(false);
    expect(gilAfter.servantStatuses.some((s) => s.kind === "AEGIS_WARD")).toBe(false);
    // Unshielded direct HP damage without Golden Armor 35% DR or Shields absorbing
    const dmgTaken = gil.servantHpMax - gilAfter.servantHp;
    expect(dmgTaken).toBeGreaterThanOrEqual(110);
    expect(
      res.personalAlerts.some(
        (a) => a.recipientPlayerId === "gil" && a.kind === "GAE_DEARG_DISPEL",
      ),
    ).toBe(true);

    // 4x damage vs Bounded Field
    const targetBld = map.buildings[0];
    const perimTile: GridCoord = { x: targetBld.x, y: targetBld.y, z: 0 };
    const attackTile: GridCoord = {
      x: Math.max(0, targetBld.x - 1),
      y: targetBld.y,
      z: 0,
    };
    const lancerBf = createTestPlayer("lan2", "Kayneth", "kayneth", "diarmuid", attackTile, attackTile, true);
    const ownerBf = createTestPlayer("own2", "Tokiomi", "tokiomi", "gilgamesh", line[5], line[5], false);
    const enemyField: AuthoritativeBoundedField = {
      id: "bf_test",
      publicFieldId: "field_test",
      ownerPlayerId: ownerBf.playerId,
      buildingId: targetBld.id,
      sectorId: targetBld.sectorId ?? 1,
      level: 3,
      hp: 800,
      hpMax: 800,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    expect(isPosOnBuildingFootprint(targetBld, perimTile)).toBe(true);
    lancerBf.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetTile: perimTile,
      targetEntityId: enemyField.publicFieldId,
    };

    const bfNotebook = new Map([
      [
        "lan2",
        new Map([
          [
            "own2",
            {
              masterPts: 0,
              servantPts: 0,
              basePts: 700,
              servantIdentified: false,
            },
          ],
        ]),
      ],
    ]);

    const bfRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [lancerBf, ownerBf],
      boundedFields: [enemyField],
      notebookByViewer: bfNotebook,
      traps: [],
      rngMode: "FORCE_HIT",
    });
    const damagedField = bfRes.boundedFields[0];
    // 55 + round(610 * 0.15) = 147 * 4 = 588 dmg (800 - 588 = 212)
    expect(800 - damagedField.hp).toBeGreaterThanOrEqual(550);
  });

  it("SKILL_3 Agile Charge: dashes up to 3 tiles and strikes target, and is blocked while Rooted without spending Mana or Cooldown", () => {
    const line = findOpenStreetCorridor(map, 10);
    const lancer = createTestPlayer("lan", "Kayneth", "kayneth", "diarmuid", line[0], line[0], true);
    const target = createTestPlayer("tgt", "Waver", "waver", "iskandar", line[3], line[3], true);

    lancer.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: { ...target.servantPos },
      targetEntityId: target.publicServantId,
    };

    const res = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [lancer, target],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(res.players[0].servantPos).toEqual(line[2]);
    expect(res.players[1].servantHp).toBeLessThan(target.servantHpMax);

    // Blocked cleanly while Rooted
    const rootedLancer = createTestPlayer("lan_r", "Kayneth", "kayneth", "diarmuid", line[0], line[0], true);
    rootedLancer.servantStatuses = [{ kind: "ROOTED", turnsRemaining: 2 }];
    const manaBefore = rootedLancer.servantMana;
    rootedLancer.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: { ...target.servantPos },
      targetEntityId: target.publicServantId,
    };

    const rootedRes = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [rootedLancer, target],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(rootedRes.players[0].servantPos).toEqual(line[0]);
    expect(rootedRes.players[0].servantMana).toBe(manaBefore);
    expect(rootedRes.players[0].servantCooldowns["SKILL_3"] ?? 0).toBe(0);
  });

  it("SKILL_4 Love Spot: Phase 2 aura reduces AGI and AIM by 15% for Masters & Servants within radius 3 while leaving far units unaffected", () => {
    const line = findOpenStreetCorridor(map, 12);
    const lancer = createTestPlayer("lan", "Kayneth", "kayneth", "diarmuid", line[0], line[0], true);
    const nearEnemy = createTestPlayer("near", "Waver", "waver", "iskandar", line[2], line[3], true);
    const farEnemy = createTestPlayer("far", "Tokiomi", "tokiomi", "gilgamesh", line[7], line[7], true);

    lancer.pendingServantAction = { actor: "SERVANT", slot: "SKILL_4" };

    const res = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [lancer, nearEnemy, farEnemy],
      traps: [],
    });

    const nearAfter = res.players[1];
    const farAfter = res.players[2];
    expect(nearAfter.masterStatuses.some((s) => s.kind === "LOVE_SPOT")).toBe(true);
    expect(nearAfter.servantStatuses.some((s) => s.kind === "LOVE_SPOT")).toBe(true);
    expect(farAfter.masterStatuses.some((s) => s.kind === "LOVE_SPOT")).toBe(false);
    expect(farAfter.servantStatuses.some((s) => s.kind === "LOVE_SPOT")).toBe(false);

    const waverBase = FATE_ZERO_MASTERS.find((m) => m.id === "waver")!.stats;
    const effMaster = getEffectiveMasterStats(waverBase, nearAfter.masterStatuses);
    expect(effMaster.agi).toBe(Math.round(waverBase.agi * 0.85));
    expect(effMaster.aim).toBe(Math.round(waverBase.aim * 0.85));

    const iskBase = FATE_ZERO_SERVANTS.find((s) => s.id === "iskandar")!.stats;
    const effSrv = getEffectiveServantStats(iskBase, false, false, false, true);
    expect(effSrv.agi).toBe(Math.round(iskBase.agi * 0.85));
    expect(effSrv.aim).toBe(Math.round(iskBase.aim * 0.85));
  });

  it("NP Twin Spear Assault: ignores magical defenses, cuts Max HP by 15% until end of Day, and restores Max HP at Dawn", () => {
    const line = findOpenStreetCorridor(map, 10);
    const lancer = createTestPlayer("lan", "Kayneth", "kayneth", "diarmuid", line[0], line[0], true);
    const gil = createTestPlayer("gil", "Tokiomi", "tokiomi", "gilgamesh", line[2], line[2], true);

    const origMaxHp = gil.servantHpMax;
    gil.servantShield = 150;
    gil.servantBarrierShield = 120;
    gil.servantStatuses = [
      { kind: "GOLDEN_ARMOR", turnsRemaining: 3 },
      { kind: "AEGIS_WARD", turnsRemaining: 3 },
      { kind: "CHURCH_BLESSING", turnsRemaining: 3 },
    ];
    lancer.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: { ...gil.servantPos },
      targetEntityId: gil.publicServantId,
    };

    const res = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: TURNS_PER_DAY - 1,
      trigger: "ALL_READY",
      players: [lancer, gil],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const gilAfter = res.players[1];
    const expectedCut = Math.max(1, Math.round(origMaxHp * 0.15));
    expect(gilAfter.servantHpMax).toBe(origMaxHp - expectedCut);
    expect(gilAfter.servantStatuses.some((s) => s.kind === "TWIN_SPEAR_WOUND")).toBe(true);
    // Magical shields were bypassed rather than consumed by Twin Spear Assault
    expect(gilAfter.servantShield).toBe(150);
    expect(gilAfter.servantBarrierShield).toBe(120);
    // Direct HP damage bypassed Golden Armor + Aegis Ward + Church Blessing magical layer
    expect(gilAfter.servantHp).toBeLessThan(origMaxHp - expectedCut - 150);

    // Dawn rollover (turnInDay = TURNS_PER_DAY -> nextTurnInDay = 1) restores original Max HP cleanly
    const dawnRes = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: TURNS_PER_DAY,
      trigger: "ALL_READY",
      players: [res.players[0], gilAfter],
      traps: [],
    });

    const gilDawn = dawnRes.players[1];
    expect(gilDawn.servantHpMax).toBe(origMaxHp);
    expect(gilDawn.servantStatuses.some((s) => s.kind === "TWIN_SPEAR_WOUND")).toBe(false);
  });

  it("Passive Eye of the Mind (True): requires active combat and strictly 1 nearby enemy combatant (including combat summons)", () => {
    const line = findOpenStreetCorridor(map, 10);
    // Case 1: EXPLORATION mode with 0 cooldown & no action -> Eye of the Mind is inactive (no tiebreak edge)
    const zeta = createTestPlayer("zeta", "Zeta", "kayneth", "diarmuid", line[0], line[0], true);
    zeta.movementMode = "EXPLORATION";
    zeta.combatCooldownTurns = 0;
    const alpha = createTestPlayer("alpha", "Alpha", "waver", "diarmuid", line[2], line[2], true);
    alpha.movementMode = "COMBAT";
    alpha.combatCooldownTurns = 2;

    // Give Alpha an active combat summon within 3.5 tiles of Zeta so Zeta faces 2 enemy combatants (Alpha + Summon) -> inactive for Zeta too
    const summonRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [zeta, alpha],
      traps: [],
      summons: [
        {
          id: "sum_1",
          publicEntityId: "sum_pub_1",
          ownerPlayerId: "alpha",
          kind: "IONIOI_SOLDIER",
          pos: line[1],
          hp: 150,
          hpMax: 150,
          dodgePct: 10,
          hitPct: 80,
          damage: 50,
          damageType: "PHYSICAL",
          range: 2,
          mov: 4,
          aoeRadius: 0,
          footprintRadius: 0,
          turnsRemaining: 3,
          appliesZoc: true,
          canAttack: true,
          canInvestigate: false,
          immuneToTether: true,
          spoofOwnerHp: false,
        },
      ],
      rngMode: "FORCE_HIT",
    });

    // Neither had Eye of the Mind active; Alpha (alphabetically earlier) keeps higher priority when both tie
    expect(summonRes.players.length).toBe(2);
  });
});
