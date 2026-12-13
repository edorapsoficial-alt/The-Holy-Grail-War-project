import { describe, expect, it } from "vitest";
import {
  CREST_WORMS_OOC_REGEN_HP,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  SPY_SWARM_DURATION_TURNS,
  addConsumableToInventory,
  areSectorsSameOrAdjacent,
  buildPlayerView,
  computeCrestWormsManaPayment,
  computeFinalDamage,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  getBuildingAt,
  getEffectiveServantStats,
  getSectorAt,
  getStartingYen,
  isTileWalkable,
  resolveCombatTurn,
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

function findWalkableInSector(map: SectorMapData, sectorId: number): GridCoord {
  const sec = map.sectors?.find((s) => s.id === sectorId);
  if (!sec) throw new Error(`Sector ${sectorId} not found`);
  for (let r = 0; r <= 18; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sec.centerPoint.x + dx;
        const y = sec.centerPoint.y + dy;
        if (getBuildingAt(map, x, y)) continue;
        if (isTileWalkable(map, x, y, 0) && getSectorAt(map, x, y)?.id === sectorId) {
          return { x, y, z: 0 };
        }
      }
    }
  }
  throw new Error(`No walkable outdoor tile found in sector ${sectorId}`);
}

describe("Subphase 2.4.4 — Master: Kariya Matou (The Cursed Heir)", () => {
  const map = createCityMap("A");

  it("Master definition matches Fate/Zero canonical stats and Crest Worms flag", () => {
    const kariya = FATE_ZERO_MASTERS.find((m) => m.id === "kariya")!;
    expect(kariya).toBeDefined();
    expect(kariya.stats).toEqual({ str: 20, agi: 55, mc: 90, end: 35, int: 40, aim: 60 });
    expect(kariya.passiveFlags?.crestWormsHpToMana).toBe(true);
    const derived = computeMasterDerived(kariya.stats, kariya.passiveFlags);
    expect(derived.hpMax).toBe(188);
    expect(derived.manaMax).toBe(370);
    expect(derived.staminaMax).toBe(153);
  });

  it("Passive Crest Worms (Part 1): converts HP to Mana at 1 HP = 1.5 Mana, enforces 1 HP minimum, and supports Mana Transfer", () => {
    // Exact JSON skill cost conversions when Mana === 0
    expect(computeCrestWormsManaPayment("kariya", 0, 188, 30)).toEqual({
      canAfford: true,
      manaSpent: 0,
      hpSpent: 20,
      usedCrestWorms: true,
    });
    expect(computeCrestWormsManaPayment("kariya", 0, 188, 40)).toEqual({
      canAfford: true,
      manaSpent: 0,
      hpSpent: 27,
      usedCrestWorms: true,
    });
    expect(computeCrestWormsManaPayment("kariya", 0, 188, 35)).toEqual({
      canAfford: true,
      manaSpent: 0,
      hpSpent: 24,
      usedCrestWorms: true,
    });
    // Hybrid Mana + HP payment
    expect(computeCrestWormsManaPayment("kariya", 15, 188, 30)).toEqual({
      canAfford: true,
      manaSpent: 15,
      hpSpent: 10,
      usedCrestWorms: true,
    });
    // Cannot self-kill (must leave >= 1 HP)
    expect(computeCrestWormsManaPayment("kariya", 0, 20, 30).canAfford).toBe(false);
    expect(computeCrestWormsManaPayment("kariya", 0, 21, 30)).toEqual({
      canAfford: true,
      manaSpent: 0,
      hpSpent: 20,
      usedCrestWorms: true,
    });

    // Live turn check: Kariya at 0 Mana casts Spy Swarm (30M -> 20 HP) and Mana Transfer (2x HP cost: 30M -> 40 HP)
    const line = findOpenStreetCorridor(map, 6);
    const kariya1 = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0], line[0], true);
    kariya1.mana = 0;
    kariya1.hp = 188;
    kariya1.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetTile: line[2],
    };

    const out1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariya1],
      traps: [],
    });
    const afterSwarm = out1.players[0];
    expect(afterSwarm.mana).toBe(0);
    expect(afterSwarm.hp).toBe(188 - 20 + CREST_WORMS_OOC_REGEN_HP); // Paid 20 HP, +9.5 OOC regen = 177.5 HP
    expect(out1.spySwarms).toHaveLength(1);

    // Mana Transfer with 0 Mana pays Crest Worms HP
    const kariya2 = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0], line[0], true);
    kariya2.mana = 0;
    kariya2.hp = 150;
    kariya2.movementMode = "COMBAT";
    kariya2.combatCooldownTurns = 2; // disable OOC regen to check exact HP deduction
    kariya2.servantMana = 50;
    kariya2.pendingMasterAction = {
      actor: "MASTER",
      slot: "MANA_TRANSFER",
      manaTransferAmount: 30,
    };
    const out2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariya2],
      traps: [],
    });
    expect(out2.players[0].hp).toBe(110); // 150 - 40 HP (2x Crest Worms cost on Mana Transfer)
    expect(out2.players[0].servantMana).toBe(80); // 50 + 30 Mana
    expect(computeCrestWormsManaPayment("kariya", 0, 150, 30, 0, 2).hpSpent).toBe(40);

    // Safety floor: Kariya at 10 HP cannot pay 20 HP for Spy Swarm (no swarm spawned)
    const kariyaLow = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0]);
    kariyaLow.mana = 0;
    kariyaLow.hp = 10;
    kariyaLow.movementMode = "COMBAT";
    kariyaLow.combatCooldownTurns = 2;
    kariyaLow.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetTile: line[2],
    };
    const outLow = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariyaLow],
      traps: [],
    });
    expect(outLow.spySwarms).toHaveLength(0);
    expect(outLow.players[0].hp).toBe(10);
  });

  it("Passive Crest Worms (Part 2): regenerates +9.5 HP/turn out of combat only", () => {
    const line = findOpenStreetCorridor(map, 4);
    const oocPlayer = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0]);
    oocPlayer.hp = 100;
    oocPlayer.movementMode = "EXPLORATION";
    oocPlayer.combatCooldownTurns = 0;

    const outOoc = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [oocPlayer],
      traps: [],
    });
    expect(outOoc.players[0].hp).toBe(100 + CREST_WORMS_OOC_REGEN_HP);

    // In combat: zero OOC regen
    const combatPlayer = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0]);
    combatPlayer.hp = 100;
    combatPlayer.movementMode = "COMBAT";
    combatPlayer.combatCooldownTurns = 2;

    const outCombat = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [combatPlayer],
      traps: [],
    });
    expect(outCombat.players[0].hp).toBe(100);
  });

  it("Skill 1 — Spy Swarm: summons max 1 invisible familiar, grants radius-3 Fog vision, moves & tails in adjacent sectors, and disperses out of range", () => {
    const line = findOpenStreetCorridor(map, 14);
    const kariya = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0]);
    const suspect = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", line[11], line[11], true);

    // Summon at line[3] (Range 3), suspect is at line[11] -> Kariya has NO LOS from line[0]
    kariya.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_1",
      targetTile: line[3],
    };
    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariya, suspect],
      traps: [],
    });
    expect(t1.spySwarms).toHaveLength(1);
    expect(t1.spySwarms[0].turnsRemaining).toBe(SPY_SWARM_DURATION_TURNS); // 6 full turns left
    expect(t1.players[0].mana).toBe(370 - 30);
    expect(t1.players[0].masterCooldowns["SKILL_1"]).toBe(3); // 4 -> 3

    // Advance swarm by tailing suspect: Turn 2 moves 6 tiles toward line[11] (from x+3 -> x+9)
    const swarmTail = [{ ...t1.spySwarms[0], tailTargetPlayerId: suspect.playerId }];
    const npcInSwarmVision: AuthoritativeNpcState = {
      npcId: "npc_test_1",
      publicEntityId: "npc_pub_1",
      fullName: "Test Pedestrian",
      appearanceId: "civ_01",
      homeSectorId: getSectorAt(map, line[10].x, line[10].y)?.id ?? 1,
      nightShift: true,
      pos: line[10],
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1,
      lastMoveDistance: 0,
      alive: true,
    };

    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: t1.players,
      spySwarms: swarmTail,
      traps: [],
      npcs: [npcInSwarmVision],
    });
    expect(t2.spySwarms).toHaveLength(1);
    expect(t2.spySwarms[0].pos.x).toBe(line[9].x); // moved 6 tiles from line[3] to line[9]!

    // Spy Swarm at line[9] (distance 2 to Tokiomi at line[11] & 1 to NPC at line[10]) exposes BOTH through Fog of Knowledge!
    const kariyaAfter = t2.players[0];
    const suspectAfter = t2.players[1];
    const viewForKariya = buildPlayerView({
      map,
      viewer: { playerId: kariyaAfter.playerId, pos: kariyaAfter.pos, servantPos: null },
      allPlayers: [
        {
          slotIndex: 1,
          playerId: kariyaAfter.playerId,
          publicEntityId: kariyaAfter.publicEntityId,
          publicServantId: kariyaAfter.publicServantId,
          appearanceId: "civ_01",
          displayName: kariyaAfter.displayName,
          masterId: kariyaAfter.masterId,
          masterTitle: "The Cursed Heir",
          servantId: kariyaAfter.servantId,
          servantClass: "BERSERKER",
          servantTrueName: "Lancelot",
          pos: kariyaAfter.pos,
          lastMoveDistance: 0,
          sprintedLastTurn: false,
          servantMaterialized: false,
          servantPos: kariyaAfter.pos,
        },
        {
          slotIndex: 2,
          playerId: suspectAfter.playerId,
          publicEntityId: suspectAfter.publicEntityId,
          publicServantId: suspectAfter.publicServantId,
          appearanceId: "civ_02",
          displayName: suspectAfter.displayName,
          masterId: suspectAfter.masterId,
          masterTitle: "Tohsaka Head",
          servantId: suspectAfter.servantId,
          servantClass: "ARCHER",
          servantTrueName: "Gilgamesh",
          pos: suspectAfter.pos,
          lastMoveDistance: 0,
          sprintedLastTurn: false,
          servantMaterialized: true,
          servantPos: suspectAfter.servantPos,
        },
      ],
      npcs: t2.npcs,
      ownSpySwarm: t2.spySwarms[0],
      includeDebugGm: false,
    });
    expect(viewForKariya.visibleCivilians.some((c) => c.publicEntityId === suspectAfter.publicEntityId)).toBe(true);
    expect(viewForKariya.visibleCivilians.some((c) => c.publicEntityId === "npc_pub_1")).toBe(true);
    expect(viewForKariya.visibleServants).toHaveLength(1);

    // Spy Swarm can also tail an active normal NPC identically to a suspect player
    const npcTailSwarm = [
      {
        ...t2.spySwarms[0],
        pos: line[2],
        tailTargetPlayerId: null,
        tailTargetNpcId: "npc_1",
      },
    ];
    const t2NpcTail = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [t1.players[0]],
      spySwarms: npcTailSwarm,
      traps: [],
      npcs: [
        {
          ...npcInSwarmVision,
          npcId: "npc_1",
          pos: line[10],
        },
      ],
    });
    expect(t2NpcTail.spySwarms).toHaveLength(1);
    expect(t2NpcTail.spySwarms[0].pos.x).toBe(line[8].x);
    expect(t2NpcTail.log.phases[2].details.some((d) => d.includes("tailed suspect"))).toBe(true);

    // Confirm swarm cannot persist if Kariya moves beyond Adjacent Sector
    const farSectorId = (map.sectors ?? []).find((s) => {
      const kSec = getSectorAt(map, t2.spySwarms[0].pos.x, t2.spySwarms[0].pos.y)?.id ?? 1;
      return !areSectorsSameOrAdjacent(map, s.id, kSec);
    })!.id;
    const farTile = findWalkableInSector(map, farSectorId);
    const movedPlayers = t2.players.map((pl) => ({ ...pl }));
    movedPlayers[0].pos = farTile;

    const t3 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: movedPlayers,
      spySwarms: t2.spySwarms,
      traps: [],
    });
    expect(t3.spySwarms).toHaveLength(0);
    expect(t3.personalAlerts.some((a) => a.kind === "SPY_SWARM_UPDATE")).toBe(true);
  });

  it("Skill 2 — Blood Sacrifice: sacrifices 60 HP -> +194 Servant Mana (or +97 under Seal Broken) and +15% STR/AGI for 2 turns", () => {
    const line = findOpenStreetCorridor(map, 8);
    const kariya = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0], line[4], true);
    kariya.hp = 188;
    kariya.servantMana = 10;
    kariya.pendingMasterAction = { actor: "MASTER", slot: "SKILL_2" };

    const out = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariya],
      traps: [],
    });
    const kAfter = out.players[0];
    // 188 - 60 HP = 128, + 9.5 OOC regen = 137.5 HP
    expect(kAfter.hp).toBe(188 - 60 + CREST_WORMS_OOC_REGEN_HP);
    // 140 + (90 * 0.6) = +194 Servant Mana -> 10 + 194 = 204
    expect(kAfter.servantMana).toBe(204);
    expect(kAfter.masterCooldowns["SKILL_2"]).toBe(5); // 6 -> 5
    const bloodBuff = kAfter.servantStatuses.find((s) => s.kind === "BLOOD_SACRIFICE");
    expect(bloodBuff?.turnsRemaining).toBe(2);

    // Check +15% STR & +15% AGI on Servant stats
    const lancelotBase = FATE_ZERO_SERVANTS.find((s) => s.id === "lancelot")!.stats;
    const buffedStats = getEffectiveServantStats(lancelotBase, false, false, true);
    expect(buffedStats.str).toBe(Math.round(lancelotBase.str * 1.15));
    expect(buffedStats.agi).toBe(Math.round(lancelotBase.agi * 1.15));

    // Check Kirei's Seal Broken halves Servant Mana gain (194 -> 97)
    const sealedKariya = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0], line[0], true);
    sealedKariya.hp = 188;
    sealedKariya.servantMana = 10;
    sealedKariya.masterStatuses = [{ kind: "SEAL_BROKEN", turnsRemaining: 2 }];
    sealedKariya.pendingMasterAction = { actor: "MASTER", slot: "SKILL_2" };

    const sealedOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [sealedKariya],
      traps: [],
    });
    expect(sealedOut.players[0].servantMana).toBe(10 + 97);
  });

  it("Skill 3 — Insect Plague: deals 47 raw Magical DoT across 3x3 for exact 3 ticks (no double tick), breaks Optical Cloak, applies REVEALED, and honors Ranged Evasion", () => {
    const line = findOpenStreetCorridor(map, 10);
    const kariya = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0]);
    const victim = createTestPlayer("p2", "Waver", "waver", "artoria", line[4]);
    victim.masterStatuses = [{ kind: "OPTICAL_CLOAK", turnsRemaining: 2 }];
    const wMaster = FATE_ZERO_MASTERS.find((m) => m.id === "waver")!;
    const wEndRed = computeMasterDerived(wMaster.stats, wMaster.passiveFlags).endDamageReduction;
    const expectedTickDmg = computeFinalDamage({
      rawDamage: 47, // 15 + 35% of 90 MC
      critMult: 1,
      entityMult: 1,
      targetEndReductionPct: wEndRed,
    });

    kariya.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_3",
      targetTile: line[4],
    };

    // Turn 1: Cast turn (Tick #1 immediate in Phase 4, NO double tick from Phase 3)
    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariya, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(t1.insectPlagueZones).toHaveLength(1);
    expect(t1.insectPlagueZones[0].turnsRemaining).toBe(2); // 3 -> 2 at end of turn 1
    expect(t1.players[1].hp).toBe(victim.hpMax - expectedTickDmg); // Exactly 1 tick on cast turn
    expect(t1.players[1].masterStatuses.some((s) => s.kind === "OPTICAL_CLOAK")).toBe(false);
    expect(t1.players[1].masterStatuses.some((s) => s.kind === "REVEALED")).toBe(true);

    // Check REVEALED breaks Fog of Knowledge in buildPlayerView even without LOS
    const farKariya = { ...t1.players[0], pos: findWalkableInSector(map, 8) };
    const view = buildPlayerView({
      map,
      viewer: { playerId: farKariya.playerId, pos: farKariya.pos, servantPos: null },
      allPlayers: [
        {
          slotIndex: 1,
          playerId: farKariya.playerId,
          publicEntityId: farKariya.publicEntityId,
          publicServantId: farKariya.publicServantId,
          appearanceId: "civ_01",
          displayName: farKariya.displayName,
          masterId: farKariya.masterId,
          masterTitle: "The Cursed Heir",
          servantId: farKariya.servantId,
          servantClass: "BERSERKER",
          servantTrueName: "Lancelot",
          pos: farKariya.pos,
          lastMoveDistance: 0,
          sprintedLastTurn: false,
          servantMaterialized: false,
          servantPos: farKariya.pos,
        },
        {
          slotIndex: 2,
          playerId: t1.players[1].playerId,
          publicEntityId: t1.players[1].publicEntityId,
          publicServantId: t1.players[1].publicServantId,
          appearanceId: "civ_02",
          displayName: t1.players[1].displayName,
          masterId: t1.players[1].masterId,
          masterTitle: "The Boy Prodigy",
          servantId: t1.players[1].servantId,
          servantClass: "SABER",
          servantTrueName: "Artoria",
          pos: t1.players[1].pos,
          lastMoveDistance: 0,
          sprintedLastTurn: false,
          servantMaterialized: false,
          servantPos: t1.players[1].servantPos,
        },
      ],
      npcs: [],
      plagueRevealedTargetKeys: new Set([`MASTER:${t1.players[1].playerId}`]),
      includeDebugGm: false,
    });
    const revealedCiv = view.visibleCivilians.find((c) => c.publicEntityId === t1.players[1].publicEntityId);
    expect(revealedCiv?.plagueRevealed).toBe(true);

    // Turn 2: Tick #2
    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: t1.players,
      insectPlagueZones: t1.insectPlagueZones,
      traps: [],
    });
    expect(t2.insectPlagueZones[0].turnsRemaining).toBe(1);
    expect(t2.players[1].hp).toBe(victim.hpMax - expectedTickDmg * 2);

    // Turn 3: Tick #3 and zone expires
    const t3 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: t2.players,
      insectPlagueZones: t2.insectPlagueZones,
      traps: [],
    });
    expect(t3.insectPlagueZones).toHaveLength(0);
    expect(t3.players[1].hp).toBe(victim.hpMax - expectedTickDmg * 3);

    // Ranged Evasion on cast turn when victim runs out of 3x3 area
    const kariya2 = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0]);
    const runner = createTestPlayer("p2", "Ryuunosuke", "ryuunosuke", "gilles", line[4]);
    kariya2.pendingMasterAction = { actor: "MASTER", slot: "SKILL_3", targetTile: line[4] };
    runner.pendingMovePath = [line[5], line[6]]; // steps outside Chebyshev radius 1 (line[3..5]) -> line[6]

    const evadeOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariya2, runner],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evadeOut.players[1].hp).toBe(runner.hpMax);
    expect(evadeOut.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });

  it("Skill 4 — Silent Parasite: deals 39 raw Magical DoT + drains 25 Mana/t into Kariya's Servant for 3 ticks, honors Ranged Evasion, and is cleansed by Church Blessing / Medkit", () => {
    const line = findOpenStreetCorridor(map, 8);
    const kariya = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0], line[0], true);
    kariya.servantMana = 10;
    const victim = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", line[3]);
    victim.mana = 200;
    const tMaster = FATE_ZERO_MASTERS.find((m) => m.id === "tokiomi")!;
    const tEndRed = computeMasterDerived(tMaster.stats, tMaster.passiveFlags).endDamageReduction;
    const expectedTickDmg = computeFinalDamage({
      rawDamage: 39, // 12 + 30% of 90 MC
      critMult: 1,
      entityMult: 1,
      targetEndReductionPct: tEndRed,
    });

    kariya.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_4",
      targetTile: victim.pos,
      targetEntityId: victim.publicEntityId,
    };

    // Turn 1: Cast turn (Tick #1 immediate + 25 Mana drained into Lancelot)
    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kariya, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(t1.players[1].hp).toBe(victim.hpMax - expectedTickDmg);
    expect(t1.players[1].mana).toBe(175);
    expect(t1.players[0].servantMana).toBe(35); // 10 + 25
    expect(t1.players[1].masterStatuses.find((s) => s.kind === "SILENT_PARASITE")?.turnsRemaining).toBe(2);

    // Turn 2: Tick #2
    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: t1.players,
      traps: [],
    });
    expect(t2.players[1].hp).toBe(victim.hpMax - expectedTickDmg * 2);
    expect(t2.players[1].mana).toBe(150);
    expect(t2.players[0].servantMana).toBe(60);

    // Turn 3: Tick #3 and parasite expires
    const t3 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: t2.players,
      traps: [],
    });
    expect(t3.players[1].hp).toBe(victim.hpMax - expectedTickDmg * 3);
    expect(t3.players[1].mana).toBe(125);
    expect(t3.players[0].servantMana).toBe(85);
    expect(t3.players[1].masterStatuses.some((s) => s.kind === "SILENT_PARASITE")).toBe(false);

    // Cleanse check with Combat Medkit in Phase 2 prevents Phase 3 Tick #2
    const medkitCleanse = t1.players.map((pl) => ({ ...pl, masterStatuses: pl.masterStatuses.map((s) => ({ ...s })) }));
    medkitCleanse[1].inventory = addConsumableToInventory(medkitCleanse[1].inventory!, "COMBAT_MEDKIT", 1).inventory;
    medkitCleanse[1].pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "COMBAT_MEDKIT",
    };
    const tClean = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: medkitCleanse,
      traps: [],
    });
    expect(tClean.players[1].masterStatuses.some((s) => s.kind === "SILENT_PARASITE")).toBe(false);
    expect(tClean.players[1].mana).toBe(175); // No Phase 3 mana drain!

    // Ranged Evasion on cast turn when target moves away
    const kEvade = createTestPlayer("p1", "Kariya", "kariya", "lancelot", line[0]);
    const dodger = createTestPlayer("p2", "Ryuunosuke", "ryuunosuke", "gilles", line[3]);
    kEvade.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_4",
      targetTile: dodger.pos,
      targetEntityId: dodger.publicEntityId,
    };
    dodger.pendingMovePath = [line[4]];
    const evadeOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [kEvade, dodger],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evadeOut.players[1].hp).toBe(dodger.hpMax);
    expect(evadeOut.players[1].masterStatuses.some((s) => s.kind === "SILENT_PARASITE")).toBe(false);
    expect(evadeOut.reactionResolutions.some((r) => r.kind === "RANGED_EVADE_PASS")).toBe(true);
  });
});
