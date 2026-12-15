import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  TURNS_PER_DAY,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  createMvpSectorMap,
  getBuildingAt,
  getEffectiveServantStats,
  getSectorAt,
  isTileWalkable,
  resolveCombatTurn,
  type CombatPlayerState,
  type GridCoord,
  type ResolveCombatTurnOutput,
  type ResolveCombatTurnParams,
  type SectorMapData,
} from "../index.js";
import type { ProfaneRitualZone, SummonedUnitRecord } from "./servants/types.js";
import {
  GILLES_SKILL_SPECS,
  applyPrelatiManaRegen,
  canSpawnGiantHorrorAt,
  computeGillesBasicAttackRawDamage,
  computeSacrificeDetonationRawDamage,
  computeTentacleSpiralRawDamage,
  createProfaneRitualZone,
  filterGillesImmuneStatuses,
  getGiantHorrorFootprintTiles,
  getProfaneRitualPenaltiesForUnit,
  getSummonZocTileKeys,
  isGillesImmuneToStatus,
  isInsideProfaneRitualZone,
  pullUnitTowardCenter,
  resolveGiantHorrorAttack,
  resolveSacrificeTheSummoned,
  spawnGiantHorror,
  summonSeaHorrors,
  tickProfaneRitualZones,
  tickSummonedUnits,
} from "./servants/gillesCaster.js";

describe("Gilles Caster — pure helper unit tests", () => {
  const mvpMap = createMvpSectorMap();
  const cityMap = createCityMap("A");

  it("enforces Sea Horror max-2 cap, Profane Ritual ticking, and cross-sector Sacrifice filtering", () => {
    const first = summonSeaHorrors(mvpMap, "ryu", { x: 14, y: 15, z: 0 }, 1, new Set(), []);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.spawned).toHaveLength(2);

    // If 1 dies, summoning again spawns 1 (reaching max 2)
    const oneAlive = [first.spawned[0]];
    const refill = summonSeaHorrors(mvpMap, "ryu", { x: 14, y: 15, z: 0 }, 2, new Set(), oneAlive);
    expect(refill.ok).toBe(true);
    if (refill.ok) expect(refill.spawned).toHaveLength(1);

    // Cross-sector Sea Horror on cityMap is ignored by Sacrifice
    const sec1 = cityMap.sectors![0].centerPoint;
    const sec2 = cityMap.sectors![1].centerPoint;
    const farHorror: SummonedUnitRecord = {
      ...first.spawned[0],
      pos: { ...sec2 },
    };
    const crossSac = resolveSacrificeTheSummoned({
      map: cityMap,
      ownerPlayerId: "ryu",
      casterPos: sec1,
      effectiveMana: 470,
      phase: 2,
      summons: [farHorror],
      targetUnits: [],
      casterHitRanged: 96,
      casterCritPct: 2,
      applyHeal: () => 0,
    });
    expect(crossSac.ok).toBe(false);

    const pz = createProfaneRitualZone(mvpMap, "ryu", { x: 14, y: 15, z: 0 }, { x: 16, y: 15, z: 0 }, 1);
    expect(pz.ok).toBe(true);
    if (pz.ok) {
      expect(tickProfaneRitualZones([pz.zone])[0].turnsRemaining).toBe(3);
      expect(tickProfaneRitualZones([{ ...pz.zone, turnsRemaining: 1 }])).toHaveLength(0);
    }

    expect(tickSummonedUnits(first.spawned)[0].turnsRemaining).toBe(3);
  });
});

type Wave3ResolveParams = ResolveCombatTurnParams & {
  summons?: SummonedUnitRecord[];
  profaneRitualZones?: ProfaneRitualZone[];
};

type Wave3ResolveOutput = ResolveCombatTurnOutput & {
  summons?: SummonedUnitRecord[];
  profaneRitualZones?: ProfaneRitualZone[];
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

describe("Subphase 2.4.8 — Servant: Caster (Gilles de Rais)", () => {
  const mvpMap = createMvpSectorMap();
  const cityMap = createCityMap("A");

  it("matches canonical Fate/Zero stats & derived pools (STR 240, END 140, AGI 260, MANA 470, LCK 120, AIM 560)", () => {
    const gilles = FATE_ZERO_SERVANTS.find((s) => s.id === "gilles")!;
    expect(gilles).toBeDefined();
    expect(gilles.servantClass).toBe("CASTER");
    expect(gilles.stats).toEqual({
      str: 240,
      end: 140,
      agi: 260,
      mana: 470,
      lck: 120,
      aim: 560,
    });
    expect(gilles.mov).toBe(4);
    expect(gilles.range).toBe(4);
    expect(gilles.tetherRange).toBe(15);

    const derived = computeServantDerived(gilles.stats, gilles);
    expect(derived.hpMax).toBe(440);
    expect(derived.manaMax).toBe(676);
    expect(computeGillesBasicAttackRawDamage(gilles.stats.mana)).toBe(81);

    expect(GILLES_SKILL_SPECS["SERVANT:gilles:SKILL_1"].manaCost).toBe(70);
    expect(GILLES_SKILL_SPECS["SERVANT:gilles:SKILL_2"].manaCost).toBe(55);
    expect(GILLES_SKILL_SPECS["SERVANT:gilles:SKILL_3"].manaCost).toBe(60);
    expect(GILLES_SKILL_SPECS["SERVANT:gilles:SKILL_4"].manaCost).toBe(30);
    expect(GILLES_SKILL_SPECS["SERVANT:gilles:NP"].manaCost).toBe(250);
  });

  it("Passive Prelati's Spellbook: +25 Mana/turn regen, 0 basic Dawn upkeep, and immunity to mental/fear CC (LOVE_SPOT, INTIMIDATED_HIT, PROFANE_RITUAL)", () => {
    const gillesState = {
      servantId: "gilles",
      eliminated: false,
      servantMana: 100,
      servantManaMax: 676,
    };
    expect(applyPrelatiManaRegen(gillesState)).toBe(25);
    expect(gillesState.servantMana).toBe(125);

    expect(isGillesImmuneToStatus("gilles", "LOVE_SPOT")).toBe(true);
    expect(isGillesImmuneToStatus("gilles", "INTIMIDATED_HIT")).toBe(true);
    expect(isGillesImmuneToStatus("gilles", "PROFANE_RITUAL")).toBe(true);
    expect(isGillesImmuneToStatus("gilles", "ROOTED")).toBe(false);
    expect(
      filterGillesImmuneStatuses("gilles", [
        { kind: "LOVE_SPOT", turnsRemaining: 2 },
        { kind: "ROOTED", turnsRemaining: 1 },
      ]),
    ).toEqual([{ kind: "ROOTED", turnsRemaining: 1 }]);

    const line = findOpenStreetCorridor(mvpMap, 10);
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    ryu.servantMana = 100;
    const masterManaStart = ryu.mana;
    const diarmuid = createTestPlayer("dia", "Kayneth", "kayneth", "diarmuid", line[2], line[2], true);

    // Diarmuid casts Love Spot within radius 3 on Dawn turn -> Gilles resists via Prelati & gains +25 Mana & pays 0 Dawn upkeep!
    diarmuid.pendingServantAction = { actor: "SERVANT", slot: "SKILL_4" };

    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: TURNS_PER_DAY,
      trigger: "ALL_READY",
      players: [ryu, diarmuid],
      traps: [],
    });

    const ryuAfter = res.players[0];
    expect(ryuAfter.servantMana).toBe(125);
    expect(ryuAfter.mana).toBe(masterManaStart); // 0 Dawn basic upkeep
    expect(ryuAfter.servantStatuses.some((s) => s.kind === "LOVE_SPOT")).toBe(false);
  });

  it("SKILL_1 Summon Sea Horrors: spawns up to 2 Sea Horrors (max 2 alive, 4t, HP 120, 45 Phys, applies ZoC)", () => {
    const line = findOpenStreetCorridor(mvpMap, 10);
    const spawn1 = summonSeaHorrors(mvpMap, "ryu", line[0], 1, new Set(), []);
    expect(spawn1.ok).toBe(true);
    if (!spawn1.ok) return;
    expect(spawn1.spawned).toHaveLength(2);
    expect(spawn1.spawned[0].hp).toBe(120);
    expect(spawn1.spawned[0].damage).toBe(45);
    expect(spawn1.spawned[0].mov).toBe(3);
    expect(spawn1.spawned[0].appliesZoc).toBe(true);

    // Max 2 alive cap
    const spawnCap = summonSeaHorrors(mvpMap, "ryu", line[0], 2, new Set(), spawn1.spawned);
    expect(spawnCap.ok).toBe(false);

    // Full turn resolution
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    const enemy = createTestPlayer("enm", "Kayneth", "kayneth", "diarmuid", line[8], line[8], true);
    ryu.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1",
      targetTile: line[2],
    };

    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [ryu, enemy],
      traps: [],
    });

    const horrors = (res.summons ?? []).filter((s) => s.kind === "SEA_HORROR");
    expect(horrors).toHaveLength(2);
    expect(res.players[0].servantMana).toBe(ryu.servantMana - 70 + 25); // -70 cost +25 Prelati regen
    expect(res.players[0].servantCooldowns["SKILL_1"]).toBe(3);
  });

  it("SKILL_2 Tentacle Spiral: deals Magical 50 + 18% MANA in 3x3 area, pulls 1 tile toward center, and honors Ranged Evasion", () => {
    expect(computeTentacleSpiralRawDamage(470)).toBe(135);

    const center: GridCoord = { x: 15, y: 15, z: 0 };
    const pulled = pullUnitTowardCenter(
      mvpMap,
      { x: 16, y: 16, z: 0 },
      center,
      () => true,
      1,
    );
    expect(pulled).toEqual(center);

    const line = findOpenStreetCorridor(mvpMap, 12);
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    const victim = createTestPlayer("vic", "Kariya", "kariya", "lancelot", line[9], line[5], true);
    // Victim stands at (line[4].x + 1, line[4].y) inside 3x3 centered on line[4]
    ryu.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetTile: line[4],
    };

    const hitRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [ryu, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(hitRes.players[1].servantHp).toBeLessThan(victim.servantHpMax);
    expect(hitRes.players[1].servantPos).toEqual(line[4]); // pulled 1 tile onto center
    expect(hitRes.players[0].servantCooldowns["SKILL_2"]).toBe(2);

    // Ranged Evasion: victim moves out of 3x3 area in Phase 3
    const ryu2 = createTestPlayer("ryu2", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    const evader = createTestPlayer("evd", "Kayneth", "kayneth", "diarmuid", line[10], line[5], true);
    evader.pendingServantMovePath = [line[6], line[7]];
    ryu2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetTile: line[4],
    };

    const evPass = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [ryu2, evader],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evPass.players[1].servantHp).toBe(evader.servantHpMax);
    expect(evPass.players[1].servantPos).toEqual(line[7]); // NOT pulled back when evaded
    expect(evPass.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });

  it("SKILL_3 Profane Ritual: creates radius-3 zone (4t) inflicting -20% AIM and -1 Mov on enemies while skipping Gilles", () => {
    const line = findOpenStreetCorridor(mvpMap, 12);
    const zoneRes = createProfaneRitualZone(mvpMap, "ryu", line[0], line[3], 1);
    expect(zoneRes.ok).toBe(true);
    if (!zoneRes.ok) return;

    expect(isInsideProfaneRitualZone(line[4], zoneRes.zone)).toBe(true);
    const enemyPen = getProfaneRitualPenaltiesForUnit("diarmuid", "enm", line[4], [zoneRes.zone]);
    expect(enemyPen).toEqual({ affected: true, aimMultiplier: 0.8, movPenalty: 1 });

    // Prelati's Spellbook immunity skips enemy Gilles as well as owner Gilles
    const gillesPen = getProfaneRitualPenaltiesForUnit("gilles", "enm", line[4], [zoneRes.zone]);
    expect(gillesPen).toEqual({ affected: false, aimMultiplier: 1, movPenalty: 0 });

    const baseDia = FATE_ZERO_SERVANTS.find((s) => s.id === "diarmuid")!.stats;
    const effDia = getEffectiveServantStats(baseDia, false, false, false, false, {
      profaneRitualActive: true,
    });
    expect(effDia.aim).toBe(Math.round(baseDia.aim * 0.8));

    // Full turn resolution
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    const enemy = createTestPlayer("enm", "Kayneth", "kayneth", "diarmuid", line[8], line[4], true);
    ryu.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_3",
      targetTile: line[3],
    };

    const res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [ryu, enemy],
      traps: [],
    });

    expect(res.profaneRitualZones).toHaveLength(1);
    expect(res.players[0].servantCooldowns["SKILL_3"]).toBe(4);
    // On Turn 2, enemy inside Profane Ritual has -1 Mov (Diarmuid Mov 7 -> 6, cannot complete 7-tile move)
    const enemyT2 = res.players[1];
    enemyT2.pendingServantMovePath = line.slice(5, 12); // 7 steps
    const t2Res = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [res.players[0], enemyT2],
      traps: [],
      profaneRitualZones: res.profaneRitualZones,
    });
    // 7-step path rejected or clamped to <= 6 steps when -1 Mov penalty applies
    expect(Math.abs(t2Res.players[1].servantPos.x - line[4].x)).toBeLessThanOrEqual(6);
  });

  it("SKILL_4 Sacrifice the Summoned: detonates active Sea Horrors (or targeted Giant Horror) for Radius-2 Magical 65 + 15% MANA, heals Gilles 60 HP/Horror (respecting CURSED_WOUND), and honors Phase 4 Ranged Evasion", () => {
    expect(computeSacrificeDetonationRawDamage(470)).toBe(136);

    const line = findOpenStreetCorridor(mvpMap, 12);
    const spawn = summonSeaHorrors(mvpMap, "ryu", line[2], 1, new Set(), []);
    expect(spawn.ok).toBe(true);
    if (!spawn.ok) return;

    // Cross-sector safety check on multi-sector cityMap
    const sec1Tile = cityMap.sectors![0].centerPoint;
    const sec2Tile = cityMap.sectors![1].centerPoint;
    expect(getSectorAt(cityMap, sec1Tile.x, sec1Tile.y)?.id).not.toBe(
      getSectorAt(cityMap, sec2Tile.x, sec2Tile.y)?.id,
    );

    // Direct helper check: Phase 4 detonation + Ranged Evasion + Heal
    let gillesHp = 250;
    const directSac = resolveSacrificeTheSummoned({
      map: mvpMap,
      ownerPlayerId: "ryu",
      casterPos: line[0],
      effectiveMana: 470,
      phase: 4,
      summons: spawn.spawned,
      targetUnits: [
        {
          playerId: "enm",
          kind: "SERVANT",
          pos: { ...spawn.spawned[0].pos },
          startPos: { ...spawn.spawned[0].pos },
          normalizedAgi: 60,
          isSleeping: false,
          dodge: 10,
          endDamageReduction: 10,
          otherDamageReduction: 0,
        },
      ],
      casterHitRanged: 96,
      casterCritPct: 2,
      rngMode: "FORCE_HIT",
      applyHeal: (amt) => {
        const next = Math.min(440, gillesHp + amt);
        const gained = next - gillesHp;
        gillesHp = next;
        return gained;
      },
    });
    expect(directSac.ok).toBe(true);
    if (directSac.ok) {
      expect(directSac.sacrificedHorrors).toHaveLength(2);
      expect(directSac.healRequested).toBe(120);
      expect(directSac.healApplied).toBe(120);
      expect(gillesHp).toBe(370);
      expect(directSac.hits.some((h) => h.hit && h.damage > 0)).toBe(true);
    }

    // Full turn resolution: Gilles sacrifices 2 Sea Horrors while damaged & tests CURSED_WOUND block
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    ryu.servantHp = 220;
    const target = createTestPlayer("tgt", "Kariya", "kariya", "lancelot", line[10], spawn.spawned[0].pos, true);
    ryu.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
    };

    const sacRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [ryu, target],
      traps: [],
      summons: spawn.spawned,
      rngMode: "FORCE_HIT",
    });

    expect((sacRes.summons ?? []).filter((s) => s.kind === "SEA_HORROR")).toHaveLength(0);
    expect(sacRes.players[0].servantHp).toBe(340); // 220 + 120
    expect(sacRes.players[1].servantHp).toBeLessThan(target.servantHpMax);

    // CURSED_WOUND blocks Sacrifice healing via applyUnitHpHeal
    const ryuCursed = createTestPlayer("ryu_c", "Ryuunosuke", "ryuunosuke", "gilles", line[0], line[0], true);
    ryuCursed.servantHp = 200;
    ryuCursed.servantStatuses = [{ kind: "CURSED_WOUND", turnsRemaining: 3 }];
    const cursedHorrors = summonSeaHorrors(mvpMap, "ryu_c", line[2], 2, new Set(), []);
    expect(cursedHorrors.ok).toBe(true);
    if (!cursedHorrors.ok) return;

    ryuCursed.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      skillMode: "TARGET_SELF", // Phase 2 immediate detonation
    };
    const cursedRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [ryuCursed, target],
      traps: [],
      summons: cursedHorrors.spawned,
      rngMode: "FORCE_HIT",
    });
    expect(cursedRes.players[0].servantHp).toBe(200);
    expect(
      cursedRes.personalAlerts.some(
        (a) => a.recipientPlayerId === "ryu_c" && a.kind === "CURSED_WOUND_BLOCKED",
      ),
    ).toBe(true);
  });

  it("NP Giant Horror: spawns 3x3 colossal summon (5t, HP 750, 110 Magical AoE radius 2, Range 3, applies ZoC) and honors Range-3 AoE Ranged Evasion", () => {
    const center: GridCoord = { x: 22, y: 22, z: 0 }; // inside open Central Park (x=18..26, y=19..25)
    const footprint = getGiantHorrorFootprintTiles(center);
    expect(footprint).toHaveLength(9);
    expect(canSpawnGiantHorrorAt(mvpMap, { x: 20, y: 22, z: 0 }, center, new Set()).valid).toBe(true);

    // Wall overlap blocks 3x3 spawn
    expect(canSpawnGiantHorrorAt(mvpMap, { x: 2, y: 3, z: 0 }, { x: 3, y: 3, z: 0 }, new Set()).valid).toBe(false);

    const ghSpawn = spawnGiantHorror(mvpMap, "ryu", { x: 20, y: 22, z: 0 }, center, 1, new Set());
    expect(ghSpawn.ok).toBe(true);
    if (!ghSpawn.ok) return;
    expect(ghSpawn.summon.hp).toBe(750);
    expect(ghSpawn.summon.footprintRadius).toBe(1);
    expect(ghSpawn.summon.aoeRadius).toBe(2);
    expect(ghSpawn.summon.range).toBe(3);

    const zocKeys = getSummonZocTileKeys(mvpMap, ghSpawn.summon);
    expect(zocKeys.length).toBeGreaterThanOrEqual(8);

    // Range-3 AoE Ranged Evasion direct helper check
    const evadeRes = resolveGiantHorrorAttack({
      map: mvpMap,
      horror: ghSpawn.summon,
      targetCenter: { x: 24, y: 22, z: 0 },
      targetUnits: [
        {
          playerId: "enm",
          kind: "SERVANT",
          pos: { x: 26, y: 25, z: 0 }, // moved outside AoE radius 2 around (24,22)
          startPos: { x: 24, y: 23, z: 0 }, // started inside AoE
          normalizedAgi: 83,
          isSleeping: false,
          dodge: 10,
          endDamageReduction: 10,
          otherDamageReduction: 0,
        },
      ],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evadeRes.ok).toBe(true);
    if (evadeRes.ok) {
      expect(evadeRes.hits[0].evaded).toBe(true);
      expect(evadeRes.hits[0].damage).toBe(0);
    }

    // Full turn resolution: spawn Giant Horror in Central Park and attack with it on Turn 2
    const ryu = createTestPlayer("ryu", "Ryuunosuke", "ryuunosuke", "gilles", { x: 19, y: 22, z: 0 }, { x: 19, y: 22, z: 0 }, true);
    const enemy = createTestPlayer("enm", "Kariya", "kariya", "lancelot", { x: 26, y: 22, z: 0 }, { x: 24, y: 22, z: 0 }, true);
    ryu.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: { x: 21, y: 22, z: 0 },
    };

    const npRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [ryu, enemy],
      traps: [],
    });

    const giant = (npRes.summons ?? []).find((s) => s.kind === "GIANT_HORROR");
    expect(giant).toBeDefined();
    expect(giant!.hp).toBe(750);
    expect(giant!.turnsRemaining).toBeGreaterThanOrEqual(4);
    expect(npRes.players[0].servantCooldowns["NP"]).toBe(11);

    // Turn 2: Giant Horror executes Range-3 AoE Radius-2 attack on enemy
    giant!.pendingAction = {
      type: "ATTACK",
      targetTile: { ...npRes.players[1].servantPos },
      targetEntityId: npRes.players[1].publicServantId,
    };

    const atkRes = resolveTurnWave3({
      map: mvpMap,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: npRes.players,
      traps: [],
      summons: npRes.summons,
      rngMode: "FORCE_HIT",
    });

    expect(atkRes.players[1].servantHp).toBeLessThan(enemy.servantHpMax);
  });
});
