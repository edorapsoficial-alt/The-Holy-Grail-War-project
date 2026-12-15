import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  addConsumableToInventory,
  computeFinalDamage,
  computeHitChance,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  findShopCounterInteractionTile,
  getBuildingAt,
  getItemEffectivePrice,
  getMasterManaTransferMultiplier,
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
    yen: 1000,
    daytimeOffenses: 0,
    pendingMasterAction: null,
    pendingServantAction: null,
  };
}

function findOpenStreetCorridor(
  map: SectorMapData,
  lengthNeeded: number,
): GridCoord[] {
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

function findWallPushSetup(map: SectorMapData): {
  kireiPos: GridCoord;
  enemyPos: GridCoord;
  wallPos: GridCoord;
} {
  for (let y = 3; y < map.height - 3; y++) {
    for (let x = 3; x < map.width - 3; x++) {
      const kPos: GridCoord = { x, y, z: 0 };
      const ePos: GridCoord = { x: x + 1, y, z: 0 };
      const wPos: GridCoord = { x: x + 2, y, z: 0 };
      if (
        isTileWalkable(map, kPos.x, kPos.y, 0) &&
        !getBuildingAt(map, kPos.x, kPos.y) &&
        isTileWalkable(map, ePos.x, ePos.y, 0) &&
        !getBuildingAt(map, ePos.x, ePos.y) &&
        !isTileWalkable(map, wPos.x, wPos.y, 0)
      ) {
        return { kireiPos: kPos, enemyPos: ePos, wallPos: wPos };
      }
    }
  }
  throw new Error("Could not find wall push test geometry");
}

function findRooftopFallPushSetup(map: SectorMapData): {
  kireiPos: GridCoord;
  enemyPos: GridCoord;
  dropPos: GridCoord;
} {
  for (let y = 3; y < map.height - 3; y++) {
    for (let x = 3; x < map.width - 3; x++) {
      const kPos: GridCoord = { x, y, z: 2 };
      const ePos: GridCoord = { x: x + 1, y, z: 2 };
      const dPos: GridCoord = { x: x + 2, y, z: 0 };
      if (
        isTileWalkable(map, kPos.x, kPos.y, 2) &&
        isTileWalkable(map, ePos.x, ePos.y, 2) &&
        !isTileWalkable(map, dPos.x, dPos.y, 2) &&
        isTileWalkable(map, dPos.x, dPos.y, 0)
      ) {
        return { kireiPos: kPos, enemyPos: ePos, dropPos: dPos };
      }
    }
  }
  throw new Error("Could not find rooftop fall push test geometry");
}

describe("Subphase 2.4.1 — Kirei Kotomine (The Executor) Audit", () => {
  const map = createCityMap();

  it("Passive Iron Will sets HP = 100 + END × 4.5 (460), Stamina = 100 + END × 3.0 (340), and 6 Black Keys", () => {
    const kireiDef = FATE_ZERO_MASTERS.find((m) => m.id === "kirei")!;
    expect(kireiDef.stats).toEqual({
      str: 85,
      agi: 50,
      mc: 25,
      end: 80,
      int: 15,
      aim: 45,
    });
    const derived = computeMasterDerived(kireiDef.stats, kireiDef.passiveFlags);
    expect(derived.hpMax).toBe(460);
    expect(derived.staminaMax).toBe(340);
    expect(derived.basicAttackDamage).toBe(Math.round(10 + 85 * 0.35));

    const kirei = createTestPlayer("kirei1", "Kirei", "kirei", "hassan", { x: 10, y: 10, z: 0 });
    expect(kirei.hpMax).toBe(460);
    expect(kirei.staminaMax).toBe(340);
    expect(kirei.ammo.blackKeys).toBe(6);
  });

  it("Skill 1 (Black Keys): hits ONLY the 1st enemy in 5-tile line, roots for 1t, costs 1 Key + 15 Sta + 10 Mana, CD 2t, does not clear traps", () => {
    const line = findOpenStreetCorridor(map, 6);
    const kirei = createTestPlayer("p1", "Kirei", "kirei", "hassan", line[0]);
    const frontEnemy = createTestPlayer("p2", "Front", "waver", "iskandar", line[2]);
    const backEnemy = createTestPlayer("p3", "Back", "tokiomi", "gilgamesh", line[4]);

    const frontDef = FATE_ZERO_MASTERS.find((m) => m.id === "waver")!;
    const frontDerived = computeMasterDerived(frontDef.stats, frontDef.passiveFlags);
    const expectedDmg = computeFinalDamage({
      rawDamage: Math.round(30 + 85 * 0.2), // 47
      critMult: 1,
      entityMult: 1,
      targetEndReductionPct: frontDerived.endDamageReduction,
      otherReductionsPct: 0,
    });

    kirei.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetTile: line[4],
    };

    const startHpFront = frontEnemy.hp;
    const startHpBack = backEnemy.hp;
    const startMana = kirei.mana;
    const startSta = kirei.stamina;

    const out = resolveCombatTurn({
      map,
      players: [kirei, frontEnemy, backEnemy],
      traps: [
        {
          id: "trap_in_line",
          ownerPlayerId: "p1",
          kind: "C4",
          pos: { ...line[1] },
          revealedTo: ["p1"],
        },
      ],
      npcs: [],
      turnNumber: 2, // night so no daytime alert noise
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });

    const kAfter = out.players.find((p) => p.playerId === "p1")!;
    const frontAfter = out.players.find((p) => p.playerId === "p2")!;
    const backAfter = out.players.find((p) => p.playerId === "p3")!;

    expect(frontAfter.hp).toBe(startHpFront - expectedDmg);
    expect(backAfter.hp).toBe(startHpBack); // Stopped at 1st target!
    expect(kAfter.ammo.blackKeys).toBe(5);
    expect(kAfter.mana).toBe(startMana - 10);
    // Phase 2 non-sprint regen clamps at staminaMax (340), then Phase 4 deducts 15 Stamina -> 325
    expect(kAfter.stamina).toBe(Math.min(kirei.staminaMax, startSta + 15) - 15);
    expect(kAfter.masterCooldowns["SKILL_1"]).toBe(1); // 2 set in Phase 4 -> ticks to 1 at end of turn
    expect(out.traps).toHaveLength(1); // Black Keys do NOT clear traps

    // ROOTED status should remain 1t on the next turn and block movement
    const frontRoot = frontAfter.masterStatuses.find((s) => s.kind === "ROOTED");
    expect(frontRoot?.turnsRemaining).toBe(1);

    // Next turn: Rooted Front tries to move away along street, Kirei at 0 Black Keys cannot cast Black Keys
    kAfter.ammo.blackKeys = 0;
    kAfter.masterCooldowns["SKILL_1"] = 0;
    kAfter.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetTile: line[2],
    };
    frontAfter.pendingMovePath = [line[3], line[4]];

    const outNext = resolveCombatTurn({
      map,
      players: [kAfter, frontAfter, backAfter],
      traps: [],
      npcs: [],
      turnNumber: 3,
      day: 1,
      turnInDay: 19,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });

    const frontTurn3 = outNext.players.find((p) => p.playerId === "p2")!;
    expect(frontTurn3.pos).toEqual(line[2]); // Blocked by Rooted!
    expect(frontTurn3.hp).toBe(frontAfter.hp); // 0 Black Keys prevented throw!
  });

  it("Skill 1 (Black Keys): triggers 1d100 < Target AGI Ranged Evasion + dual-player notices when front target dodges out of line", () => {
    const line = findOpenStreetCorridor(map, 6);
    // Find perpendicular walkable step beside line[2]
    const dodgeStep = isTileWalkable(map, line[2].x, line[2].y + 1, 0)
      ? { x: line[2].x, y: line[2].y + 1, z: 0 as const }
      : { x: line[2].x, y: line[2].y - 1, z: 0 as const };

    const makePlayers = () => {
      const k = createTestPlayer("p1", "Kirei", "kirei", "hassan", line[0]);
      const front = createTestPlayer("p2", "Front", "kiritsugu", "artoria", line[2]);
      const back = createTestPlayer("p3", "Back", "tokiomi", "gilgamesh", line[4]);
      k.pendingMasterAction = { actor: "MASTER", slot: "SKILL_1", targetTile: line[4] };
      front.pendingMovePath = [dodgeStep];
      return { k, front, back };
    };

    // FORCE_PASS -> Front dodges out of line, dual notice emitted, Key continues and hits Back!
    const passCase = makePlayers();
    const outPass = resolveCombatTurn({
      map,
      players: [passCase.k, passCase.front, passCase.back],
      traps: [],
      npcs: [],
      turnNumber: 4,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    const frontPass = outPass.players.find((p) => p.playerId === "p2")!;
    const backPass = outPass.players.find((p) => p.playerId === "p3")!;
    expect(frontPass.hp).toBe(frontPass.hpMax);
    expect(backPass.hp).toBeLessThan(backPass.hpMax);
    expect(
      outPass.reactionResolutions.some(
        (r) =>
          r.kind === "RANGED_EVADE_PASS" &&
          r.attackerPlayerId === "p1" &&
          r.targetPlayerId === "p2" &&
          r.passed === true,
      ),
    ).toBe(true);

    // FORCE_FAIL -> Front fails AGI check, gets hit + Rooted, stops the Key (Back takes 0)
    const failCase = makePlayers();
    const outFail = resolveCombatTurn({
      map,
      players: [failCase.k, failCase.front, failCase.back],
      traps: [],
      npcs: [],
      turnNumber: 4,
      day: 1,
      turnInDay: 20,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    const frontFail = outFail.players.find((p) => p.playerId === "p2")!;
    const backFail = outFail.players.find((p) => p.playerId === "p3")!;
    expect(frontFail.hp).toBeLessThan(frontFail.hpMax);
    expect(frontFail.masterStatuses.some((s) => s.kind === "ROOTED")).toBe(true);
    expect(backFail.hp).toBe(backFail.hpMax);
    expect(
      outFail.reactionResolutions.some(
        (r) =>
          r.kind === "RANGED_EVADE_FAIL" &&
          r.attackerPlayerId === "p1" &&
          r.targetPlayerId === "p2" &&
          r.passed === false,
      ),
    ).toBe(true);
  });

  it("Skill 2 (Bajiquan): deals 35 + 85% STR (107 raw), pushes 2 tiles, and deals +25 bonus on Wall collision OR Rooftop fall", () => {
    const tokiomiDef = FATE_ZERO_MASTERS.find((m) => m.id === "tokiomi")!;
    const tokiomiDerived = computeMasterDerived(tokiomiDef.stats, tokiomiDef.passiveFlags);
    const expectedBaseDmg = computeFinalDamage({
      rawDamage: Math.round(35 + 85 * 0.85), // 107
      critMult: 1,
      entityMult: 1,
      targetEndReductionPct: tokiomiDerived.endDamageReduction,
      otherReductionsPct: 0,
    });

    // 1) Open street 2-tile push (0 bonus)
    const street = findOpenStreetCorridor(map, 5);
    const kOpen = createTestPlayer("p1", "Kirei", "kirei", "hassan", street[0]);
    const eOpen = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", street[1]);
    kOpen.stamina = 200;
    kOpen.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2",
      targetEntityId: eOpen.publicEntityId,
    };
    const outOpen = resolveCombatTurn({
      map,
      players: [kOpen, eOpen],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const kOpenAfter = outOpen.players.find((p) => p.playerId === "p1")!;
    const eOpenAfter = outOpen.players.find((p) => p.playerId === "p2")!;
    expect(eOpenAfter.pos).toEqual(street[3]); // Pushed exactly 2 tiles!
    expect(eOpenAfter.hp).toBe(eOpenAfter.hpMax - expectedBaseDmg);
    expect(kOpenAfter.stamina).toBe(200 - 35 + 15);
    expect(kOpenAfter.masterCooldowns["SKILL_2"]).toBe(2); // 3 -> 2 at end of turn

    // 2) Wall collision (+25 bonus physical damage)
    const wallSetup = findWallPushSetup(map);
    const kWall = createTestPlayer("p1", "Kirei", "kirei", "hassan", wallSetup.kireiPos);
    const eWall = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", wallSetup.enemyPos);
    kWall.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2",
      targetEntityId: eWall.publicEntityId,
    };
    const outWall = resolveCombatTurn({
      map,
      players: [kWall, eWall],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const eWallAfter = outWall.players.find((p) => p.playerId === "p2")!;
    expect(eWallAfter.pos).toEqual(wallSetup.enemyPos); // Stopped before wall!
    expect(eWallAfter.hp).toBe(eWallAfter.hpMax - (expectedBaseDmg + 25));

    // 3) Rooftop fall (+25 bonus physical damage)
    const roofSetup = findRooftopFallPushSetup(map);
    const kRoof = createTestPlayer("p1", "Kirei", "kirei", "hassan", roofSetup.kireiPos);
    const eRoof = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", roofSetup.enemyPos);
    kRoof.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2",
      targetEntityId: eRoof.publicEntityId,
    };
    const outRoof = resolveCombatTurn({
      map,
      players: [kRoof, eRoof],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const eRoofAfter = outRoof.players.find((p) => p.playerId === "p2")!;
    expect(eRoofAfter.pos).toEqual(roofSetup.dropPos); // Dropped from z=2 to z=0!
    expect(eRoofAfter.hp).toBe(eRoofAfter.hpMax - (expectedBaseDmg + 25));
  });

  it("Skill 3 (Church Blessing): castable while SILENCED, heals 25 + 30% END (49 HP), cleanses ALL debuffs, reduces Church costs by 30% for 3 full turns", () => {
    const churchCounterTile = findShopCounterInteractionTile(map, "CHURCH")!;
    const kirei = createTestPlayer("p1", "Kirei", "kirei", "hassan", churchCounterTile);
    kirei.hp = 300;
    const startMana = kirei.mana;
    kirei.masterStatuses = [
      { kind: "SILENCED", turnsRemaining: 2 },
      { kind: "ROOTED", turnsRemaining: 2 },
      { kind: "BLINDED", turnsRemaining: 2 },
      { kind: "POISONED", turnsRemaining: 2 },
      { kind: "SEAL_BROKEN", turnsRemaining: 2 },
    ];
    kirei.pendingMasterAction = { actor: "MASTER", slot: "SKILL_3" };

    const out = resolveCombatTurn({
      map,
      players: [kirei],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    const kAfter = out.players[0];
    expect(kAfter.hp).toBe(300 + Math.round(25 + 80 * 0.3)); // +49 HP, no poison tick!
    expect(kAfter.mana).toBe(startMana - 30);
    expect(kAfter.masterCooldowns["SKILL_3"]).toBe(4); // 5 -> 4 at end of turn
    expect(kAfter.masterStatuses.some((s) => s.kind === "SILENCED")).toBe(false);
    expect(kAfter.masterStatuses.some((s) => s.kind === "ROOTED")).toBe(false);
    expect(kAfter.masterStatuses.some((s) => s.kind === "BLINDED")).toBe(false);
    expect(kAfter.masterStatuses.some((s) => s.kind === "POISONED")).toBe(false);
    expect(kAfter.masterStatuses.some((s) => s.kind === "SEAL_BROKEN")).toBe(false);

    const discountStatus = kAfter.masterStatuses.find((s) => s.kind === "KIREI_CHURCH_DISCOUNT");
    expect(discountStatus?.turnsRemaining).toBe(3); // 3 full turns remaining!

    // Check Church service price reduction (-30%: ¥100 -> ¥70)
    expect(getItemEffectivePrice("CHURCH_BLESSING", "kirei", 0, false)).toBe(100);
    expect(getItemEffectivePrice("CHURCH_BLESSING", "kirei", 0, true)).toBe(70);
    expect(getItemEffectivePrice("FREE_BLACK_KEYS", "kirei", 0, true)).toBe(0);

    // Ticks down across 3 turns: 3 -> 2 -> 1 -> removed
    let sim = kAfter;
    for (const expectedLeft of [2, 1, 0]) {
      const step = resolveCombatTurn({
        map,
        players: [sim],
        traps: [],
        npcs: [],
        turnNumber: 3,
        day: 1,
        turnInDay: 19,
      trigger: "ALL_READY",
      });
      sim = step.players[0];
      const rem =
        sim.masterStatuses.find((s) => s.kind === "KIREI_CHURCH_DISCOUNT")?.turnsRemaining ?? 0;
      expect(rem).toBe(expectedLeft);
    }
  });

  it("Skill 4 (Seal Breaker): Range 3 Magical (33 raw), drains 50 Mana, triggers Ranged Evasion, and halves Master -> Servant Mana transfer across ALL 5 paths for 2 turns", () => {
    const street = findOpenStreetCorridor(map, 6);
    const tokiomiDef = FATE_ZERO_MASTERS.find((m) => m.id === "tokiomi")!;
    const tokiomiDerived = computeMasterDerived(tokiomiDef.stats, tokiomiDef.passiveFlags);
    const expectedMagDmg = computeFinalDamage({
      rawDamage: Math.round(20 + 25 * 0.5), // 33
      critMult: 1,
      entityMult: 1,
      targetEndReductionPct: tokiomiDerived.endDamageReduction,
      otherReductionsPct: 0,
    });

    // 1) Hit -> deals 33 raw Magical, drains 50 Mana, applies SEAL_BROKEN (2t)
    const kHit = createTestPlayer("p1", "Kirei", "kirei", "hassan", street[0]);
    const tHit = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", street[3]);
    const startKireiMana = kHit.mana;
    const startTokiomiMana = tHit.mana;
    kHit.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_4",
      targetEntityId: tHit.publicEntityId,
    };

    const outHit = resolveCombatTurn({
      map,
      players: [kHit, tHit],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
    });
    const kHitAfter = outHit.players.find((p) => p.playerId === "p1")!;
    const tHitAfter = outHit.players.find((p) => p.playerId === "p2")!;
    expect(kHitAfter.mana).toBe(startKireiMana - 35);
    expect(kHitAfter.masterCooldowns["SKILL_4"]).toBe(4); // 5 -> 4
    expect(tHitAfter.hp).toBe(tHitAfter.hpMax - expectedMagDmg);
    expect(tHitAfter.mana).toBe(startTokiomiMana - 50);
    expect(
      tHitAfter.masterStatuses.find((s) => s.kind === "SEAL_BROKEN")?.turnsRemaining,
    ).toBe(2);
    expect(getMasterManaTransferMultiplier(tHitAfter.masterStatuses)).toBe(0.5);

    // 2) Ranged Evasion when target walks out of Range 3
    const kEvade = createTestPlayer("p1", "Kirei", "kirei", "hassan", street[0]);
    const tEvade = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", street[3]);
    kEvade.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_4",
      targetEntityId: tEvade.publicEntityId,
    };
    tEvade.pendingMovePath = [street[4], street[5]];
    const outEvadePass = resolveCombatTurn({
      map,
      players: [kEvade, tEvade],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    const tEvadePass = outEvadePass.players.find((p) => p.playerId === "p2")!;
    expect(tEvadePass.hp).toBe(tEvadePass.hpMax);
    expect(tEvadePass.mana).toBe(startTokiomiMana);
    expect(tEvadePass.masterStatuses.some((s) => s.kind === "SEAL_BROKEN")).toBe(false);
    expect(outEvadePass.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);

    // 3) Verify ALL 5 Master -> Servant Mana transfer paths are halved while SEAL_BROKEN is active:
    // Path 1: COMMAND_SEAL_RECHARGE (+25% Servant Max Mana instead of +50%)
    const csTarget = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", street[3]);
    csTarget.servantMana = 100;
    csTarget.masterStatuses = [{ kind: "SEAL_BROKEN", turnsRemaining: 2 }];
    csTarget.pendingMasterAction = { actor: "MASTER", slot: "COMMAND_SEAL_RECHARGE" };
    const outCs = resolveCombatTurn({
      map,
      players: [csTarget],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outCs.players[0].servantMana).toBe(
      100 + Math.round(csTarget.servantManaMax * 0.5 * 0.5),
    );

    // Path 2: SERVANT_ETHER_VIAL (+90 Servant Mana instead of +180)
    const vialTarget = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", street[3]);
    vialTarget.servantMana = 100;
    vialTarget.servantHp = 200;
    vialTarget.inventory = addConsumableToInventory(
      createEmptyInventory(),
      "SERVANT_ETHER_VIAL",
      1,
    ).inventory;
    vialTarget.masterStatuses = [{ kind: "SEAL_BROKEN", turnsRemaining: 2 }];
    vialTarget.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "SERVANT_ETHER_VIAL",
    };
    const outVial = resolveCombatTurn({
      map,
      players: [vialTarget],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    expect(outVial.players[0].servantMana).toBe(100 + 90);

    // Path 3: Sleep healServant (50% Servant HP transfer effectiveness)
    const hotelTile = (() => {
      const hotel = map.buildings.find((b) => b.category === "HOTEL")!;
      for (let ty = hotel.y + 1; ty < hotel.y + hotel.height - 1; ty++) {
        for (let tx = hotel.x + 1; tx < hotel.x + hotel.width - 1; tx++) {
          if (isTileWalkable(map, tx, ty, 0)) return { x: tx, y: ty, z: 0 as const };
        }
      }
      throw new Error("No hotel tile");
    })();
    const sleepNormal = createTestPlayer("pN", "Norm", "tokiomi", "gilgamesh", hotelTile);
    sleepNormal.isSleeping = true;
    sleepNormal.sleepHealServant = true;
    sleepNormal.servantHp = 200;
    const sleepBroken = createTestPlayer("pB", "Broken", "tokiomi", "gilgamesh", hotelTile);
    sleepBroken.isSleeping = true;
    sleepBroken.sleepHealServant = true;
    sleepBroken.servantHp = 200;
    sleepBroken.masterStatuses = [{ kind: "SEAL_BROKEN", turnsRemaining: 2 }];
    const outSleep = resolveCombatTurn({
      map,
      players: [sleepNormal, sleepBroken],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    const normHealed = outSleep.players[0].servantHp - 200;
    const brokenHealed = outSleep.players[1].servantHp - 200;
    expect(brokenHealed).toBe(Math.max(1, Math.round(normHealed * 0.5)));

    // Path 4: Tether Master Mana upkeep (costs 2x Master Mana when Seal Broken)
    const tetherNorm = createTestPlayer(
      "tN",
      "TNorm",
      "tokiomi",
      "artoria",
      street[0],
      { x: street[0].x + 18, y: street[0].y, z: 0 },
      true,
    );
    tetherNorm.servantMana = 200; // sufficient Servant Mana so both Master and Servant pay Tether upkeep
    const tetherBroken = createTestPlayer(
      "tB",
      "TBroken",
      "tokiomi",
      "artoria",
      street[0],
      { x: street[0].x + 18, y: street[0].y, z: 0 },
      true,
    );
    tetherBroken.servantMana = 200;
    tetherBroken.masterStatuses = [{ kind: "SEAL_BROKEN", turnsRemaining: 2 }];
    const startTMana = tetherNorm.mana;
    const outTether = resolveCombatTurn({
      map,
      players: [tetherNorm, tetherBroken],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    const normalPaid = startTMana - outTether.players[0].mana;
    const brokenPaid = startTMana - outTether.players[1].mana;
    expect(normalPaid).toBeGreaterThan(0);
    expect(brokenPaid).toBe(normalPaid * 2);

    // Path 5: Spirit-form Leyline Servant Mana regen (50% when Seal Broken)
    const leyNode = (map.leylines ?? [])[0]!;
    const leyNorm = createTestPlayer("lN", "LNorm", "tokiomi", "gilgamesh", {
      ...leyNode.center,
    });
    leyNorm.servantMaterialized = false;
    leyNorm.servantMana = 100;
    const leyBroken = createTestPlayer("lB", "LBroken", "tokiomi", "gilgamesh", {
      ...leyNode.center,
    });
    leyBroken.servantMaterialized = false;
    leyBroken.servantMana = 100;
    leyBroken.masterStatuses = [{ kind: "SEAL_BROKEN", turnsRemaining: 2 }];
    const outLey = resolveCombatTurn({
      map,
      players: [leyNorm, leyBroken],
      traps: [],
      npcs: [],
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
    });
    const normLeyGain = outLey.players[0].servantMana - 100;
    const brokenLeyGain = outLey.players[1].servantMana - 100;
    expect(normLeyGain).toBe(leyNode.servantManaPerTurn);
    expect(brokenLeyGain).toBe(Math.round(leyNode.servantManaPerTurn * 0.5));
  });
});
