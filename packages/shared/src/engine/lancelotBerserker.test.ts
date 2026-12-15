import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeProgressiveTetherUpkeep,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  getBoundedFieldDamageMultiplier,
  getBuildingAt,
  getEffectiveServantStats,
  isPosInsideBuildingInterior,
  isTileWalkable,
  resolveCombatTurn,
  type AuthoritativeBoundedField,
  type CombatPlayerState,
  type GridCoord,
  type SectorMapData,
} from "../index.js";
import {
  ARONDIGHT_STAT_VALUE,
  ARONDIGHT_TURNS,
  FOR_SOMEONES_GLORY_NOTEBOOK_MULT,
  KNIGHT_OF_OWNER_CAR_REDUCTION_PCT,
  KNIGHT_OF_OWNER_CAR_SHIELD,
  MAD_ENHANCEMENT_AGI_BONUS,
  MAD_ENHANCEMENT_DAMAGE_MULT,
  MAD_ENHANCEMENT_MASTER_MANA_COST,
  MAD_ENHANCEMENT_STR_BONUS,
  RELENTLESS_FURY_REDUCTION_PCT,
} from "./servants/types.js";
import {
  LANCELOT_ARONDIGHT_STATUS,
  LANCELOT_MAD_ENHANCEMENT_STATUS,
  activateOrRefreshMadEnhancement,
  applyForSomeonesGloryNotebookSlow,
  canUnitMoveOrAct,
  getLancelotEffectiveStats,
  getLancelotIncomingDamageReductionPct,
  getLancelotNotebookSpeedMultiplier,
  getLancelotOutgoingDamageMultiplier,
  isUnitStunned,
  resolveLancelotArondight,
  resolveLancelotCrushingBlow,
  resolveLancelotKnightOfOwner,
  resolveLancelotLamppostAttack,
  resolveLancelotPillarKnockback,
  resolveLancelotRelentlessFury,
  resolveMadEnhancementUpkeep,
  tickLancelotKnightOfOwner,
  type LancelotRuntimeState,
} from "./servants/lancelotBerserker.js";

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

describe("Subphase 2.4.10 — Servant: Berserker (Lancelot)", () => {
  const map = createCityMap("A");
  const lancelotDef = FATE_ZERO_SERVANTS.find((s) => s.id === "lancelot")!;

  it("Passive Mad Enhancement (C): normal stats out of combat; activates/refreshes for 2t (+120 STR, +100 AGI, +10% dmg) and drains 15 Master Mana/t with Kariya Crest Worms HP fallback", () => {
    const corridor = findOpenStreetCorridor(map, 6);
    const kariya = createTestPlayer("p1", "Kariya", "kariya", "lancelot", corridor[0], corridor[1]);

    // Normal out of combat
    const baseEff = getLancelotEffectiveStats(kariya).effStats;
    expect(baseEff.str).toBe(lancelotDef.stats.str);
    expect(baseEff.agi).toBe(lancelotDef.stats.agi);

    // Activate on dealing/taking damage
    const act = activateOrRefreshMadEnhancement(kariya, 1);
    expect(act.activated).toBe(true);
    expect(act.refreshed).toBe(false);
    expect(act.alerts.some((a) => (a.kind as string) === "MAD_ENHANCEMENT")).toBe(true);

    const madStatus = kariya.servantStatuses.find(
      (s) => (s.kind as string) === LANCELOT_MAD_ENHANCEMENT_STATUS,
    );
    expect(madStatus?.turnsRemaining).toBe(2);

    const activeEff = getLancelotEffectiveStats(kariya).effStats;
    expect(activeEff.str).toBe(lancelotDef.stats.str + MAD_ENHANCEMENT_STR_BONUS);
    expect(activeEff.agi).toBe(lancelotDef.stats.agi + MAD_ENHANCEMENT_AGI_BONUS);
    expect(
      getLancelotOutgoingDamageMultiplier({
        madEnhancementActive: true,
        knightOfOwnerMode: null,
        isMelee: true,
      }),
    ).toBeCloseTo(MAD_ENHANCEMENT_DAMAGE_MULT, 4);

    // Upkeep drains 15 Master Mana when sufficient
    const manaBefore = kariya.mana;
    const upkeep1 = resolveMadEnhancementUpkeep(kariya, 2);
    expect(upkeep1.active).toBe(true);
    expect(upkeep1.paidMana).toBe(MAD_ENHANCEMENT_MASTER_MANA_COST);
    expect(upkeep1.usedCrestWorms).toBe(false);
    expect(kariya.mana).toBe(manaBefore - 15);

    // Kariya Crest Worms fallback when Master Mana < 15 (1 HP = 1.5 Mana -> 15 Mana = 10 HP)
    kariya.mana = 0;
    const hpBefore = kariya.hp;
    const upkeep2 = resolveMadEnhancementUpkeep(kariya, 3);
    expect(upkeep2.active).toBe(true);
    expect(upkeep2.usedCrestWorms).toBe(true);
    expect(upkeep2.paidHp).toBe(10);
    expect(kariya.hp).toBe(hpBefore - 10);
    expect(upkeep2.alerts.some((a) => a.kind === "CREST_WORMS_PAID")).toBe(true);

    // Non-Kariya Master with 0 Mana loses Mad Enhancement cleanly
    const waver = createTestPlayer("p2", "Waver", "waver", "lancelot", corridor[2], corridor[2]);
    activateOrRefreshMadEnhancement(waver, 3);
    waver.mana = 5;
    const waverFail = resolveMadEnhancementUpkeep(waver, 4);
    expect(waverFail.active).toBe(false);
    expect(waverFail.deactivatedForLackOfMana).toBe(true);
  });

  it("SKILL_1 Knight of Owner: Pillar (+25% melee + 1-tile knockback), Lamppost (Range 5 AIM + Ranged Evasion), Car (+180 Shield & -15% dmg)", () => {
    const corridor = findOpenStreetCorridor(map, 10);
    const lancelot = createTestPlayer("p1", "Kariya", "kariya", "lancelot", corridor[0], corridor[1]);
    const enemy = createTestPlayer("p2", "Tokiomi", "tokiomi", "artoria", corridor[2], corridor[2]);
    const runtime: LancelotRuntimeState = {
      knightOfOwnerMode: null,
      knightOfOwnerTurns: 0,
      carShieldGranted: 0,
    };

    // Mode 1: PILLAR
    const pillarRes = resolveLancelotKnightOfOwner({
      player: lancelot,
      mode: "PILLAR",
      runtime,
    });
    expect(pillarRes.ok).toBe(true);
    expect(runtime.knightOfOwnerMode).toBe("PILLAR");
    expect(runtime.knightOfOwnerTurns).toBe(5);
    expect(
      getLancelotOutgoingDamageMultiplier({
        madEnhancementActive: false,
        knightOfOwnerMode: "PILLAR",
        isMelee: true,
      }),
    ).toBeCloseTo(1.25, 4);

    const push = resolveLancelotPillarKnockback({
      map,
      attackerPos: lancelot.servantPos,
      target: enemy,
      targetKind: "SERVANT",
    });
    expect(push.pushed).toBe(true);
    expect(push.pushedTo).toEqual(corridor[3]);
    expect(enemy.servantPos).toEqual(corridor[3]);

    // Mode 2: LAMPPOST (Range 5 AIM + Ranged Evasion)
    lancelot.servantCooldowns["SKILL_1"] = 0;
    const lampRes = resolveLancelotKnightOfOwner({
      player: lancelot,
      mode: "LAMPPOST",
      runtime,
    });
    expect(lampRes.ok).toBe(true);
    expect(runtime.knightOfOwnerMode).toBe("LAMPPOST");

    const prePos = corridor[4];
    enemy.servantPos = corridor[5];
    const lampEvade = resolveLancelotLamppostAttack({
      map,
      attacker: lancelot,
      target: enemy,
      targetKind: "SERVANT",
      runtime,
      preTargetPos: prePos,
      targetedTile: prePos,
      turnNumber: 2,
      reactionCheckMode: "FORCE_PASS",
    });
    expect(lampEvade.executed).toBe(true);
    expect(lampEvade.evaded).toBe(true);
    expect(lampEvade.damage).toBe(0);
    expect(lampEvade.reactionResolution?.kind).toBe("RANGED_EVADE_PASS");

    const lampHit = resolveLancelotLamppostAttack({
      map,
      attacker: lancelot,
      target: enemy,
      targetKind: "SERVANT",
      runtime,
      preTargetPos: prePos,
      targetedTile: prePos,
      turnNumber: 3,
      reactionCheckMode: "FORCE_FAIL",
      rngMode: "FORCE_HIT",
    });
    expect(lampHit.executed).toBe(true);
    expect(lampHit.hit).toBe(true);
    expect(lampHit.damage).toBeGreaterThan(0);
    expect(lampHit.reactionResolution?.kind).toBe("RANGED_EVADE_FAIL");

    // Mode 3: CAR (+180 Shield, -15% incoming dmg, expires cleanly)
    lancelot.servantCooldowns["SKILL_1"] = 0;
    const carRes = resolveLancelotKnightOfOwner({
      player: lancelot,
      mode: "CAR",
      runtime,
    });
    expect(carRes.ok).toBe(true);
    expect(carRes.shieldGranted).toBe(KNIGHT_OF_OWNER_CAR_SHIELD);
    expect(lancelot.servantShield).toBe(KNIGHT_OF_OWNER_CAR_SHIELD);
    expect(
      getLancelotIncomingDamageReductionPct({
        knightOfOwnerMode: runtime.knightOfOwnerMode,
        relentlessFuryActive: false,
      }),
    ).toBe(KNIGHT_OF_OWNER_CAR_REDUCTION_PCT);

    for (let t = 0; t < 5; t++) {
      tickLancelotKnightOfOwner(lancelot, runtime);
    }
    expect(runtime.knightOfOwnerMode).toBeNull();
    expect(lancelot.servantShield).toBe(0);
  });

  it("SKILL_2 For Someone's Glory & NP Arondight: 0.80x Notebook slow disabled when Arondight sets STR/END/AGI to 960", () => {
    const corridor = findOpenStreetCorridor(map, 6);
    const lancelot = createTestPlayer("p1", "Kariya", "kariya", "lancelot", corridor[0], corridor[0]);

    // Passive active before Arondight
    expect(getLancelotNotebookSpeedMultiplier(false)).toBe(FOR_SOMEONES_GLORY_NOTEBOOK_MULT);
    expect(applyForSomeonesGloryNotebookSlow(100, false)).toBe(80);

    // Cast Arondight (210 Mana, CD 11t, 3t)
    const arondight = resolveLancelotArondight(lancelot);
    expect(arondight.ok).toBe(true);
    expect(arondight.turnsRemaining).toBe(ARONDIGHT_TURNS);
    expect(arondight.trueNameRevealed).toBe(true);
    expect(arondight.forSomeonesGloryDisabled).toBe(true);
    expect(lancelot.servantMana).toBe(lancelot.servantManaMax - 210);
    expect(lancelot.servantCooldowns["NP"]).toBe(11);

    const arStatus = lancelot.servantStatuses.find(
      (s) => (s.kind as string) === LANCELOT_ARONDIGHT_STATUS,
    );
    expect(arStatus?.turnsRemaining).toBe(3);

    const eff = getEffectiveServantStats(
      lancelotDef.stats,
      false,
      false,
      false,
      false,
      { arondightActive: true },
    );
    expect(eff.str).toBe(ARONDIGHT_STAT_VALUE);
    expect(eff.end).toBe(ARONDIGHT_STAT_VALUE);
    expect(eff.agi).toBe(ARONDIGHT_STAT_VALUE);

    // For Someone's Glory disabled while Arondight is active
    expect(getLancelotNotebookSpeedMultiplier(true)).toBe(1.0);
    expect(applyForSomeonesGloryNotebookSlow(100, true)).toBe(100);
  });

  it("SKILL_3 Relentless Fury & SKILL_4 Crushing Blow: ignores ZoC/slows + -25% dmg, 2.5x vs Bounded Fields, inflicts STUNNED 1t", () => {
    const corridor = findOpenStreetCorridor(map, 6);
    const lancelot = createTestPlayer("p1", "Kariya", "kariya", "lancelot", corridor[0], corridor[1]);
    const enemy = createTestPlayer("p2", "Kayneth", "kayneth", "diarmuid", corridor[2], corridor[2]);

    const fury = resolveLancelotRelentlessFury(lancelot);
    expect(fury.ok).toBe(true);
    expect(fury.ignoresZoc).toBe(true);
    expect(fury.ignoresMovementSlows).toBe(true);
    expect(fury.damageReductionPct).toBe(RELENTLESS_FURY_REDUCTION_PCT);
    expect(
      getLancelotIncomingDamageReductionPct({
        knightOfOwnerMode: "CAR",
        relentlessFuryActive: true,
      }),
    ).toBe(KNIGHT_OF_OWNER_CAR_REDUCTION_PCT + RELENTLESS_FURY_REDUCTION_PCT);

    // Crushing Blow vs Servant inflicts STUNNED 1t
    const crush = resolveLancelotCrushingBlow({
      map,
      attacker: lancelot,
      target: enemy,
      targetKind: "SERVANT",
      turnNumber: 2,
      rngMode: "FORCE_HIT",
    });
    expect(crush.executed).toBe(true);
    expect(crush.hit).toBe(true);
    expect(crush.stunnedApplied).toBe(true);
    expect(isUnitStunned(enemy.servantStatuses)).toBe(true);
    expect(canUnitMoveOrAct(enemy.servantStatuses)).toBe(false);
    expect(crush.alerts.some((a) => (a.kind as string) === "CRUSHING_STUN")).toBe(true);

    // Crushing Blow vs Bounded Field deals 2.5x damage
    lancelot.servantCooldowns["SKILL_4"] = 0;
    expect(getBoundedFieldDamageMultiplier("SERVANT", "lancelot", "SKILL_4")).toBe(2.5);
    const bld = map.buildings.find((b) => b.isEmptyForBase) ?? map.buildings[0];
    const bf: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "pub_bf_1",
      ownerPlayerId: enemy.playerId,
      buildingId: bld.id,
      sectorId: 1,
      level: 2,
      hp: 1000,
      hpMax: 1000,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    const crushBf = resolveLancelotCrushingBlow({
      map,
      attacker: lancelot,
      targetBoundedField: bf,
      turnNumber: 3,
    });
    expect(crushBf.executed).toBe(true);
    expect(crushBf.boundedFieldDamage).toBeGreaterThan(400);
    expect(bf.hp).toBe(1000 - crushBf.boundedFieldDamage!);
  });

  it("Progressive Tether Escalation & resolveCombatTurn baseline compatibility", () => {
    // Lancelot tetherRange = 15
    expect(computeProgressiveTetherUpkeep("lancelot", 15, 15, 1)).toBe(0);
    expect(computeProgressiveTetherUpkeep("lancelot", 20, 15, 1)).toBe(15);
    expect(computeProgressiveTetherUpkeep("lancelot", 20, 15, 3)).toBe(27);

    const corridor = findOpenStreetCorridor(map, 6);
    const p1 = createTestPlayer("p1", "Kariya", "kariya", "lancelot", corridor[0], corridor[1]);
    const p2 = createTestPlayer("p2", "Waver", "waver", "diarmuid", corridor[2], corridor[2]);
    p1.pendingServantAction = { actor: "SERVANT", slot: "BASIC", targetEntityId: p2.publicServantId };

    const out = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [p1, p2],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const p2After = out.players.find((p) => p.playerId === "p2")!;
    expect(p2After.servantHp).toBeLessThan(p2After.servantHpMax);
    expect(isPosInsideBuildingInterior(map, map.buildings[0], corridor[0])).toBe(false);
  });
});
