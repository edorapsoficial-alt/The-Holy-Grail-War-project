import { describe, expect, it, vi } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  TURNS_PER_DAY,
  applySelfModificationDuration,
  computeProgressiveTetherUpkeep,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  getBuildingAt,
  getSectorAt,
  isPosInsideBuildingInterior,
  isTileWalkable,
  resolveCombatTurn,
  type CombatPlayerState,
  type GridCoord,
  type NotebookProgressRecord,
  type SectorMapData,
} from "../index.js";
import {
  AUREA_POCULUM_MANA_DRAIN,
  AUREA_POCULUM_TURNS,
  BUG_INJECTION_MAX_ACTIVE,
  BUG_INJECTION_REVEAL_TURNS,
  CCC_MANA_DRAIN,
  DOMINA_CORONAM_NOTEBOOK_DROP_PTS,
  TEN_CROWNS_MASTER_HEAL,
  type BugInjectionTrap,
} from "./servants/types.js";
import {
  BB_SKILL_SPECS,
  BB_SLOWED_STATUS,
  applyBbSelfModification,
  plantBbBugInjection,
  resolveBbAureaPoculum,
  resolveBbBasicAttack,
  resolveBbBugInjectionTriggers,
  resolveBbCursedCuttingCrater,
  resolveBbDominaCoronamAtDawn,
  resolveBbTenCrowns,
} from "./servants/bbExtra.js";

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

function findTileInDifferentSector(map: SectorMapData, sectorId: number): GridCoord {
  for (let y = 4; y < map.height - 4; y++) {
    for (let x = 4; x < map.width - 4; x++) {
      const sec = getSectorAt(map, x, y);
      if (sec && sec.id !== sectorId && isTileWalkable(map, x, y, 0) && !getBuildingAt(map, x, y)) {
        return { x, y, z: 0 };
      }
    }
  }
  throw new Error("Could not find tile in a different sector");
}

describe("Subphase 2.4.11 — Servant: Extra / Moon Cancer (B.B.)", () => {
  const map = createCityMap("A");

  it("Passive Self-Modification (EX): reduces suffered Debuff & CC durations by 1 turn (min 1t) without reducing buffs or other Servants", () => {
    expect(applySelfModificationDuration("bb", 3)).toBe(2);
    expect(applySelfModificationDuration("bb", 2)).toBe(1);
    expect(applySelfModificationDuration("bb", 1)).toBe(1);
    expect(applySelfModificationDuration("artoria", 3)).toBe(3);

    expect(applyBbSelfModification("bb", "DEBUFF", 3)).toBe(2);
    expect(applyBbSelfModification("bb", "CC", 1)).toBe(1);
    expect(applyBbSelfModification("bb", "BUFF", 3)).toBe(3);
  });

  it("SKILL_1 Domina Coronam: at Start of Day (turnInDay===1), reduces Base and Servant Notebook pts of opponents in B.B.'s current district by 10% (-100, min 0)", () => {
    const corridor = findOpenStreetCorridor(map, 8);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    const sameSector = getSectorAt(map, corridor[0].x, corridor[0].y)!;
    const sameDistrictRival = createTestPlayer(
      "p2",
      "Tokiomi",
      "tokiomi",
      "gilgamesh",
      corridor[3],
      corridor[3],
    );
    const otherDistrictPos = findTileInDifferentSector(map, sameSector.id);
    const otherDistrictRival = createTestPlayer(
      "p3",
      "Kirei",
      "kirei",
      "hassan",
      otherDistrictPos,
      otherDistrictPos,
    );

    const nbMap = new Map<string, Map<string, NotebookProgressRecord>>();
    nbMap.set(
      sameDistrictRival.playerId,
      new Map([
        [
          bbPlayer.playerId,
          { masterPts: 350, servantPts: 450, basePts: 80, servantIdentified: false },
        ],
      ]),
    );
    nbMap.set(
      otherDistrictRival.playerId,
      new Map([
        [
          bbPlayer.playerId,
          { masterPts: 200, servantPts: 300, basePts: 200, servantIdentified: false },
        ],
      ]),
    );

    // Does not trigger when turnInDay !== 1
    const midday = resolveBbDominaCoronamAtDawn({
      map,
      turnInDay: 5,
      turnNumber: 5,
      bbOwner: bbPlayer,
      allPlayers: [bbPlayer, sameDistrictRival, otherDistrictRival],
      notebookByViewer: nbMap,
    });
    expect(midday.triggered).toBe(false);

    // Triggers at Dawn (turnInDay === 1)
    const dawn = resolveBbDominaCoronamAtDawn({
      map,
      turnInDay: 1,
      turnNumber: TURNS_PER_DAY + 1,
      bbOwner: bbPlayer,
      allPlayers: [bbPlayer, sameDistrictRival, otherDistrictRival],
      notebookByViewer: nbMap,
    });
    expect(dawn.triggered).toBe(true);
    expect(dawn.districtSectorId).toBe(sameSector.id);
    expect(dawn.affectedRivalIds).toEqual([sameDistrictRival.playerId]);

    const rivalRec = nbMap.get(sameDistrictRival.playerId)!.get(bbPlayer.playerId)!;
    expect(rivalRec.servantPts).toBe(450 - DOMINA_CORONAM_NOTEBOOK_DROP_PTS);
    expect(rivalRec.basePts).toBe(0); // clamped min 0
    expect(rivalRec.masterPts).toBe(350); // Master pts untouched

    // Other district rival untouched
    const otherRec = nbMap.get(otherDistrictRival.playerId)!.get(bbPlayer.playerId)!;
    expect(otherRec.servantPts).toBe(300);
    expect(otherRec.basePts).toBe(200);
    expect(dawn.alerts.some((a) => (a.kind as string) === "DOMINA_CORONAM")).toBe(true);
  });

  it("SKILL_2 Ten Crowns: cleanses all debuffs/CC from B.B. and Master within Range 5, and heals B.B. (100 + 8% MANA) & Master (50 HP) via applyUnitHpHeal", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[2]);
    bbPlayer.hp -= 80;
    bbPlayer.servantHp -= 250;
    bbPlayer.masterStatuses.push(
      { kind: "SILENCED", turnsRemaining: 2 },
      { kind: "CURSED_WOUND", turnsRemaining: 3 },
      { kind: "AEGIS_WARD", turnsRemaining: 2 },
    );
    bbPlayer.servantStatuses.push(
      { kind: "ROOTED", turnsRemaining: 2 },
      { kind: "CURSED_WOUND", turnsRemaining: 3 },
      { kind: "COMMAND_SEAL_OVERDRIVE", turnsRemaining: 2 },
    );

    const healSpy = vi.fn((owner: CombatPlayerState, kind: "MASTER" | "SERVANT", amount: number) => {
      if (kind === "MASTER") {
        const before = owner.hp;
        owner.hp = Math.min(owner.hpMax, owner.hp + amount);
        return owner.hp - before;
      }
      const before = owner.servantHp;
      owner.servantHp = Math.min(owner.servantHpMax, owner.servantHp + amount);
      return owner.servantHp - before;
    });

    const res = resolveBbTenCrowns({
      player: bbPlayer,
      turnNumber: 2,
      applyUnitHpHeal: healSpy,
    });

    expect(res.ok).toBe(true);
    expect(res.masterInRange).toBe(true);
    expect(res.cleansedMasterCount).toBe(2);
    expect(res.cleansedServantCount).toBe(2);
    // Buffs preserved
    expect(bbPlayer.masterStatuses.some((s) => s.kind === "AEGIS_WARD")).toBe(true);
    expect(bbPlayer.servantStatuses.some((s) => s.kind === "COMMAND_SEAL_OVERDRIVE")).toBe(true);
    // applyUnitHpHeal invoked for both Master (50) and Servant (100 + 8% of 980 = 178)
    expect(healSpy).toHaveBeenCalledTimes(2);
    expect(res.masterHealed).toBe(TEN_CROWNS_MASTER_HEAL);
    expect(res.servantHealed).toBe(Math.round(100 + 980 * 0.08));
  });

  it("SKILL_3 Aurea Poculum: 3x3 Range 5 AIM Magical 55 + 16% MANA, applies SILENCED/SLOWED/40 Mana Drain, honors Ranged Evasion", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    const center = corridor[4];
    const enemy = createTestPlayer("p2", "Tokiomi", "tokiomi", "artoria", corridor[4], corridor[5]);

    // Check SILENCED
    const resSilence = resolveBbAureaPoculum({
      map,
      attacker: bbPlayer,
      targetCenter: center,
      allPlayers: [bbPlayer, enemy],
      turnNumber: 1,
      forcedEffect: "SILENCED",
      rngMode: "FORCE_HIT",
    });
    expect(resSilence.executed).toBe(true);
    expect(resSilence.hits.length).toBeGreaterThanOrEqual(1);
    expect(enemy.masterStatuses.some((s) => s.kind === "SILENCED" && s.turnsRemaining === AUREA_POCULUM_TURNS)).toBe(true);

    // Check SLOWED (-2 Mov)
    bbPlayer.servantCooldowns["SKILL_3"] = 0;
    const resSlow = resolveBbAureaPoculum({
      map,
      attacker: bbPlayer,
      targetCenter: center,
      allPlayers: [bbPlayer, enemy],
      turnNumber: 2,
      forcedEffect: "SLOWED",
      rngMode: "FORCE_HIT",
    });
    expect(resSlow.executed).toBe(true);
    expect(enemy.masterStatuses.some((s) => (s.kind as string) === BB_SLOWED_STATUS)).toBe(true);

    // Check 40 Mana Drain
    bbPlayer.servantCooldowns["SKILL_3"] = 0;
    const prevEnemyMana = enemy.mana;
    const resDrain = resolveBbAureaPoculum({
      map,
      attacker: bbPlayer,
      targetCenter: center,
      allPlayers: [bbPlayer, enemy],
      turnNumber: 3,
      forcedEffect: "MANA_DRAIN",
      rngMode: "FORCE_HIT",
    });
    expect(resDrain.executed).toBe(true);
    expect(enemy.mana).toBe(prevEnemyMana - AUREA_POCULUM_MANA_DRAIN);

    // Check Ranged Evasion when enemy moves out of 3x3 area
    bbPlayer.servantCooldowns["SKILL_3"] = 0;
    const movedOut = corridor[7];
    const prePositions = new Map<string, GridCoord>([
      [`MASTER:${enemy.playerId}`, center],
      [`SERVANT:${enemy.playerId}`, center],
    ]);
    enemy.pos = movedOut;
    enemy.servantPos = movedOut;
    const resEvade = resolveBbAureaPoculum({
      map,
      attacker: bbPlayer,
      targetCenter: center,
      allPlayers: [bbPlayer, enemy],
      preUnitPositions: prePositions,
      turnNumber: 4,
      reactionCheckMode: "FORCE_PASS",
    });
    expect(resEvade.executed).toBe(true);
    expect(resEvade.evadedCount).toBe(2);
    expect(resEvade.hits).toHaveLength(0);
    expect(resEvade.reactionResolutions.every((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });

  it("SKILL_4 Bug Injection: max 2 active traps on Tile/Shop, triggers on step or purchase for Magical 60 + 14% MANA + REVEALED 2t", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[1]);
    const victim = createTestPlayer("p2", "Kirei", "kirei", "hassan", corridor[8], corridor[8]);
    const traps: BugInjectionTrap[] = [];

    // Plant 1st trap on tile
    const t1 = plantBbBugInjection({
      map,
      player: bbPlayer,
      targetTile: corridor[3],
      bugTraps: traps,
      turnNumber: 1,
    });
    expect(t1.ok).toBe(true);
    expect(t1.replacedOldest).toBe(false);

    // Plant 2nd trap on a Shop
    bbPlayer.servantCooldowns["SKILL_4"] = 0;
    const t2 = plantBbBugInjection({
      map,
      player: bbPlayer,
      targetTile: corridor[4],
      bugTraps: traps,
      turnNumber: 2,
      shopTypeOverride: "BLACK_MARKET",
    });
    expect(t2.ok).toBe(true);
    expect(traps).toHaveLength(BUG_INJECTION_MAX_ACTIVE);

    // Plant 3rd trap -> replaces oldest (t1)
    bbPlayer.servantCooldowns["SKILL_4"] = 0;
    const t3 = plantBbBugInjection({
      map,
      player: bbPlayer,
      targetTile: corridor[5],
      bugTraps: traps,
      turnNumber: 3,
    });
    expect(t3.ok).toBe(true);
    expect(t3.replacedOldest).toBe(true);
    expect(traps).toHaveLength(BUG_INJECTION_MAX_ACTIVE);

    // Trigger shop trap via shop purchase & tile trap via step
    victim.pos = corridor[5];
    const trig = resolveBbBugInjectionTriggers({
      bugTraps: traps,
      bbOwner: bbPlayer,
      enemies: [victim],
      shopPurchasesThisTurn: [{ playerId: victim.playerId, shopType: "BLACK_MARKET" }],
      turnNumber: 4,
    });
    expect(trig.triggered).toHaveLength(2);
    expect(traps).toHaveLength(0);
    expect(victim.hp).toBeLessThan(victim.hpMax);
    expect(
      victim.masterStatuses.some(
        (s) => s.kind === "REVEALED" && s.turnsRemaining === BUG_INJECTION_REVEAL_TURNS,
      ),
    ).toBe(true);
    expect(trig.alerts.some((a) => (a.kind as string) === "BUG_INJECTION_TRIGGERED")).toBe(true);
  });

  it("NP C.C.C. (Cursed Cutting Crater): 5x5 Range 6 Magical 160 + 24% MANA, drains 120 Mana, shuffles hit enemies within walkable 5x5 tiles, honors Ranged Evasion", () => {
    const corridor = findOpenStreetCorridor(map, 12);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    const center = corridor[5];
    const enemyA = createTestPlayer("p2", "Tokiomi", "tokiomi", "diarmuid", corridor[4], corridor[5]);
    const enemyB = createTestPlayer("p3", "Kirei", "kirei", "lancelot", corridor[6], corridor[7]);

    const prevManaA = enemyA.mana;
    const prevSrvManaA = enemyA.servantMana;

    const cccRes = resolveBbCursedCuttingCrater({
      map,
      attacker: bbPlayer,
      targetCenter: center,
      allPlayers: [bbPlayer, enemyA, enemyB],
      turnNumber: 5,
      rngMode: "FORCE_HIT",
      rng: () => 0.35,
    });

    expect(cccRes.executed).toBe(true);
    expect(cccRes.hits.length).toBeGreaterThanOrEqual(2);
    expect(bbPlayer.servantMana).toBe(bbPlayer.servantManaMax - 340);
    expect(bbPlayer.servantCooldowns["NP"]).toBe(13);

    // 120 Mana drained from hit units
    expect(enemyA.mana).toBe(Math.max(0, prevManaA - CCC_MANA_DRAIN));
    expect(enemyA.servantMana).toBe(Math.max(0, prevSrvManaA - CCC_MANA_DRAIN));

    // Shuffled positions must remain walkable within the 5x5 area and not inside Church
    for (const h of cccRes.hits) {
      expect(Math.abs(h.shuffledPos.x - center.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(h.shuffledPos.y - center.y)).toBeLessThanOrEqual(2);
      expect(isTileWalkable(map, h.shuffledPos.x, h.shuffledPos.y, center.z)).toBe(true);
      const b = getBuildingAt(map, h.shuffledPos.x, h.shuffledPos.y);
      if (b) {
        expect(isPosInsideBuildingInterior(map, b, h.shuffledPos) && b.shopType === "CHURCH").toBe(
          false,
        );
      }
    }

    // Ranged Evasion test when target moves out of 5x5 area
    bbPlayer.servantMana = bbPlayer.servantManaMax;
    bbPlayer.servantCooldowns["NP"] = 0;
    const outOf5x5 = corridor[9];
    const preMap = new Map<string, GridCoord>([
      [`MASTER:${enemyB.playerId}`, center],
      [`SERVANT:${enemyB.playerId}`, center],
    ]);
    enemyB.pos = outOf5x5;
    enemyB.servantPos = outOf5x5;

    const cccEvade = resolveBbCursedCuttingCrater({
      map,
      attacker: bbPlayer,
      targetCenter: center,
      allPlayers: [bbPlayer, enemyB],
      preUnitPositions: preMap,
      turnNumber: 6,
      reactionCheckMode: "FORCE_PASS",
    });
    expect(cccEvade.executed).toBe(true);
    expect(cccEvade.evadedCount).toBe(2);
    expect(cccEvade.hits).toHaveLength(0);
    expect(cccEvade.reactionResolutions.every((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });

  it("B.B. Basic Attack (Range 4 AIM Magical) + Progressive Tether & resolveCombatTurn Dawn rollover readiness", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    const enemy = createTestPlayer("p2", "Tokiomi", "tokiomi", "iskandar", corridor[4], corridor[3]);

    const basicHit = resolveBbBasicAttack({
      map,
      attacker: bbPlayer,
      target: enemy,
      targetKind: "MASTER",
      turnNumber: 1,
      rngMode: "FORCE_HIT",
    });
    expect(basicHit.executed).toBe(true);
    expect(basicHit.hit).toBe(true);
    expect(basicHit.damage).toBeGreaterThan(0);

    // Progressive Tether upkeep for B.B. (tetherRange = 15)
    expect(computeProgressiveTetherUpkeep("bb", 15, 15, 1)).toBe(0);
    expect(computeProgressiveTetherUpkeep("bb", 20, 15, 2)).toBe(21);

    // resolveCombatTurn Dawn rollover check (turnInDay = TURNS_PER_DAY -> nextTurnInDay = 1)
    const out = resolveCombatTurn({
      map,
      turnNumber: TURNS_PER_DAY,
      day: 1,
      turnInDay: TURNS_PER_DAY,
      trigger: "ALL_READY",
      players: [bbPlayer, enemy],
      traps: [],
    });
    expect(out.nextDay).toBe(2);
    expect(out.nextTurnInDay).toBe(1);
  });

  it("resolveCombatTurn integration: Aurea Poculum & C.C.C. Ranged Evasion when moving out of AoE", () => {
    const corridor = findOpenStreetCorridor(map, 12);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    const center = corridor[4];
    const targetAurea = createTestPlayer("p2", "Tokiomi", "tokiomi", "diarmuid", center, center);
    targetAurea.pendingMovePath = [corridor[5], corridor[6]];
    targetAurea.pendingServantMovePath = [corridor[5], corridor[6], corridor[7]];
    bbPlayer.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: center,
    };

    const aureaOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [bbPlayer, targetAurea],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(
      aureaOut.reactionResolutions.some(
        (r) => r.kind === "RANGED_EVADE_PASS" && r.skillLabel === "Aurea Poculum",
      ),
    ).toBe(true);

    // C.C.C. Ranged Evasion (5x5 -> move 4 tiles outside center)
    const bbNp = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    const targetCcc = createTestPlayer("p2", "Tokiomi", "tokiomi", "diarmuid", center, center);
    targetCcc.pendingMovePath = [corridor[5], corridor[6], corridor[7], corridor[8]];
    targetCcc.pendingServantMovePath = [corridor[5], corridor[6], corridor[7], corridor[8]];
    bbNp.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: center,
    };

    const cccOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [bbNp, targetCcc],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(
      cccOut.reactionResolutions.some(
        (r) =>
          r.kind === "RANGED_EVADE_PASS" &&
          r.skillLabel === "C.C.C. (Cursed Cutting Crater)",
      ),
    ).toBe(true);
  });

  it("resolveCombatTurn integration: Dawn Domina Coronam drops basePts & servantPts (not masterPts) and Self-Modification reduces suffered debuffs", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const bbPlayer = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    const rival = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", corridor[3], corridor[3]);
    const notebookByViewer = new Map<string, Map<string, NotebookProgressRecord>>([
      [
        rival.playerId,
        new Map([
          [
            bbPlayer.playerId,
            { masterPts: 200, servantPts: 350, basePts: 250, servantIdentified: false },
          ],
        ]),
      ],
    ]);

    const dawnOut = resolveCombatTurn({
      map,
      turnNumber: TURNS_PER_DAY,
      day: 1,
      turnInDay: TURNS_PER_DAY,
      trigger: "ALL_READY",
      players: [bbPlayer, rival],
      traps: [],
      notebookByViewer,
    });
    const dominaDelta = dawnOut.notebookDeltas.find(
      (d) => d.viewerPlayerId === rival.playerId && d.targetPlayerId === bbPlayer.playerId,
    );
    expect(dominaDelta).toBeDefined();
    // +50 Dawn Global Master intel, -100 Servant intel, -100 Base intel
    expect(dominaDelta!.masterDelta).toBe(50);
    expect(dominaDelta!.servantDelta).toBe(-100);
    expect(dominaDelta!.baseDelta).toBe(-100);

    // Self-Modification (EX) via resolveCombatTurn: Tokiomi Gandr (Phase 4, 3t GANDR_CURSE) is reduced by 1t on B.B.
    const bbDefender = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[1]);
    const tokiAttacker = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", corridor[3], corridor[4]);
    tokiAttacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetEntityId: bbDefender.publicServantId,
    };

    const bbDebuffOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [bbDefender, tokiAttacker],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    const bbAfter = bbDebuffOut.players.find((p) => p.playerId === "p1")!;
    const bbGandr = bbAfter.servantStatuses.find((s) => s.kind === "GANDR_CURSE");
    expect(bbGandr?.turnsRemaining).toBe(1);

    const artoriaDefender = createTestPlayer("p1", "Waver", "waver", "artoria", corridor[0], corridor[1]);
    const tokiAttacker2 = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", corridor[3], corridor[4]);
    tokiAttacker2.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetEntityId: artoriaDefender.publicServantId,
    };

    const artoriaDebuffOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [artoriaDefender, tokiAttacker2],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    const artoriaAfter = artoriaDebuffOut.players.find((p) => p.playerId === "p1")!;
    const artoriaGandr = artoriaAfter.servantStatuses.find((s) => s.kind === "GANDR_CURSE");
    expect(artoriaGandr?.turnsRemaining).toBe(2);
  });

  it("SKILL_2 Ten Crowns: instantOnSelfClick is enabled and rejects eliminated/dead B.B.", () => {
    expect(BB_SKILL_SPECS.SKILL_2.instantOnSelfClick).toBe(true);
    const corridor = findOpenStreetCorridor(map, 4);
    const deadBb = createTestPlayer("p1", "Waver", "waver", "bb", corridor[0], corridor[0]);
    deadBb.servantHp = 0;
    const res = resolveBbTenCrowns({ player: deadBb, turnNumber: 1 });
    expect(res.ok).toBe(false);
  });
});
