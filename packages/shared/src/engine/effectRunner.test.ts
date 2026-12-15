import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  buildReactionNoticesForViewer,
  computeMasterDerived,
  computeReachableTiles,
  computeServantDerived,
  computeTetherUpkeepForServant,
  computeZocTileKeys,
  createMvpSectorMap,
  redactTurnLogForViewer,
  resolveCombatTurn,
  type AuthoritativeNpcState,
  type CombatPlayerState,
  type NotebookProgressRecord,
} from "../index.js";

function createTestCombatPlayer(
  id: string,
  name: string,
  masterId: string,
  servantId: string,
  pos: { x: number; y: number; z: 0 | 1 | 2 },
  servantPos = pos,
  servantMaterialized = true,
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
    movementMode: "COMBAT",
    combatCooldownTurns: 2,
    eliminated: false,
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: {
      originBullets: masterId === "kiritsugu" ? 3 : 0,
      c4Charges: masterId === "kiritsugu" ? 2 : 0,
    },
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

describe("Data-Driven EffectRunner & Tactical Combat (Subphase 1.5.1)", () => {
  const map = createMvpSectorMap();

  it("blocks Strike Air while Artoria's Invisible Air is ON, and knocks off Rooftops (+35 Fall) once toggled OFF", () => {
    const p1 = createTestCombatPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 20, y: 5, z: 2 },
      { x: 21, y: 5, z: 2 },
    );
    const p2 = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 24, y: 5, z: 2 },
      { x: 25, y: 5, z: 2 },
    );

    // 1) Try Strike Air with Invisible Air still ON -> blocked
    p1.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      targetTile: { x: 25, y: 5, z: 2 },
    };
    const blocked = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [p1, p2],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(blocked.players[1].servantHp).toBe(p2.servantHp);

    // 2) Toggle Invisible Air OFF and cast Strike Air pushing Waver off B2 Warehouse east rooftop edge (x=25 -> x=27 falls to Layer 0!)
    const p1Turn2 = blocked.players[0];
    const p2Turn2 = blocked.players[1];
    p1Turn2.invisibleAirActive = false;
    p1Turn2.servantCooldowns = {};
    p2Turn2.servantPos = { x: 26, y: 5, z: 2 }; // Right on east roof edge (B2 Warehouse x=19..26)
    p1Turn2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4",
      targetTile: { x: 26, y: 5, z: 2 },
    };

    const resolved = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1Turn2, p2Turn2],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const victim = resolved.players[1];
    expect(victim.servantPos).toEqual({ x: 27, y: 5, z: 0 }); // Knocked off roof onto Layer 0 sidewalk
    expect(victim.servantHp).toBeLessThan(p2.servantHp - 100); // Strike Air dmg + 35 flat fall damage
    expect(resolved.log.phases[3].details.some((d) => d.includes("Rooftop Fall"))).toBe(true);
  });

  it("applies Waver's Decipher Legend (+200+ Servant Notebook -> instant Class) and Kiritsugu Origin Bullet Silence", () => {
    const kirit = createTestCombatPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 10, y: 5, z: 2 }, // Rooftop Sniper!
      { x: 11, y: 5, z: 0 },
    );
    const waver = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 15, y: 5, z: 0 },
      { x: 15, y: 6, z: 0 },
    );

    kirit.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2", // Origin Bullet (Range 7 + Rooftop +2 = 9)
      targetEntityId: waver.publicEntityId,
    };
    waver.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2", // Decipher Legend on Kiritsugu's Artoria
      targetEntityId: kirit.publicServantId,
    };

    const out = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [kirit, waver],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const outWaver = out.players[1];
    expect(outWaver.hp).toBeLessThan(waver.hp);
    expect(outWaver.masterStatuses.some((s) => s.kind === "SILENCED")).toBe(true);

    const waverDelta = out.notebookDeltas.find(
      (d) => d.viewerPlayerId === "p2" && d.targetPlayerId === "p1",
    );
    expect(waverDelta).toBeDefined();
    expect(waverDelta!.servantDelta).toBeGreaterThanOrEqual(200);
  });

  it("enforces ZoC Agility escape contest (+15% retry), Gilgamesh Enkidu/Golden Armor/Basic, Master->Servant dmg, and Tether upkeep", () => {
    const kirit = createTestCombatPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 14, y: 15, z: 0 },
      { x: 13, y: 15, z: 0 },
    );
    const waver = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 18, y: 17, z: 0 },
      { x: 15, y: 15, z: 0 }, // Gilgamesh orthogonally adjacent -> holds ZoC over Kiritsugu at (14,15)
    );
    kirit.movementMode = "COMBAT";
    waver.movementMode = "COMBAT";

    kirit.pendingMovePath = [
      { x: 13, y: 15, z: 0 },
      { x: 12, y: 15, z: 0 },
    ];
    // Turn 1: FORCE_MISS -> fails ZoC escape -> locked at (14,15), attempts becomes 1 (+15% next try)
    const locked = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [kirit, waver],
      traps: [],
      rngMode: "FORCE_MISS",
    });
    expect(locked.players[0].pos).toEqual({ x: 14, y: 15, z: 0 });
    expect(locked.players[0].masterZocAttempts).toBe(1);
    expect(locked.personalAlerts.some((a) => a.kind === "ZOC_LOCKED")).toBe(true);

    // Turn 2: FORCE_HIT -> passes ZoC escape -> moves freely + resets attempts to 0; Strike Air flat-ground push + Enkidu
    const p1T2 = locked.players[0];
    const p2T2 = locked.players[1];
    p1T2.pos = { x: 14, y: 15, z: 0 };
    p1T2.pendingMovePath = [{ x: 13, y: 15, z: 0 }];
    p1T2.servantPos = { x: 14, y: 15, z: 0 };
    p1T2.invisibleAirActive = false;
    p1T2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4", // Strike Air toward east (Gilgamesh at 15,15 -> pushed to 17,15)
      targetTile: { x: 15, y: 15, z: 0 },
    };

    p2T2.servantStatuses = [{ kind: "GOLDEN_ARMOR", turnsRemaining: 2 }];
    p2T2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2", // Enkidu (Chains of Heaven)
      targetEntityId: p1T2.publicServantId,
    };

    const escaped = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1T2, p2T2],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(escaped.players[0].pos).toEqual({ x: 13, y: 15, z: 0 });
    expect(escaped.players[0].masterZocAttempts).toBe(0);
    // Artoria Strike Air pushed Gilgamesh 2 tiles east on flat ground (15,15 -> 17,15) and damaged through Golden Armor
    expect(escaped.players[1].servantPos).toEqual({ x: 17, y: 15, z: 0 });
    expect(escaped.players[1].servantHp).toBeLessThan(p2T2.servantHp);
    // Enkidu Rooted Artoria for 2 turns
    expect(escaped.players[0].servantStatuses.some((s) => s.kind === "ROOTED")).toBe(true);

    // Turn 3: Master BASIC -> Enemy Servant adjacent (Range 1t, Master->Servant 50%) deals damage
    const p1T3 = escaped.players[0];
    const p2T3 = escaped.players[1];
    p1T3.pos = { x: 16, y: 15, z: 0 };
    p1T3.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: { x: 17, y: 15, z: 0 },
      targetEntityId: p2T3.publicServantId,
    };
    p2T3.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 16, y: 15, z: 0 },
      targetEntityId: p1T3.publicEntityId,
    };
    const crossAttack = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [p1T3, p2T3],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(crossAttack.players[1].servantHp).toBeLessThan(p2T3.servantHp);
    expect(crossAttack.players[0].hp).toBeLessThan(p1T3.hp);
    expect(
      crossAttack.notebookDeltas.find(
        (d) => d.viewerPlayerId === "p2" && d.targetPlayerId === "p1",
      )?.masterDelta,
    ).toBe(53);

    // Tether upkeep: Artoria limit 15t (20t = 5 excess -> 1.5x = 15 Mana/t) vs Gilgamesh 35t (0 upkeep at 20t)
    expect(computeTetherUpkeepForServant("artoria", 15, 15)).toBe(0);
    expect(computeTetherUpkeepForServant("artoria", 20, 15)).toBe(15);
    expect(computeTetherUpkeepForServant("gilgamesh", 20, 35)).toBe(0);
    expect(computeTetherUpkeepForServant("gilgamesh", 40, 35)).toBe(13);
  });

  it("grants +5 movement on Kiritsugu Time Alter and supports both Artoria Mana Burst modes", () => {
    const kirit = createTestCombatPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 18, y: 6, z: 0 }, // Outdoor sidewalk west of B2 Warehouse
    );
    const enemy = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 25, y: 15, z: 0 },
      { x: 26, y: 15, z: 0 },
    );

    // Pre-activated Time Alter (+5 mov -> 10 tiles total in COMBAT with zero sprint cost)
    kirit.masterStatuses.push({ kind: "TIME_ALTER", turnsRemaining: 1 });
    kirit.pendingMovePath = Array.from({ length: 10 }, (_, idx) => ({
      x: 11 + idx,
      y: 15,
      z: 0 as const,
    }));

    // Artoria Rooftop Leap onto B2 Warehouse rooftop (z=2)
    kirit.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP",
      targetTile: { x: 20, y: 6, z: 2 },
    };

    const out = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [kirit, enemy],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(out.players[0].pos).toEqual({ x: 20, y: 15, z: 0 });
    expect(out.players[0].servantPos).toEqual({ x: 20, y: 6, z: 2 });

    // Artoria Mode 1: Power Surge (+45% melee) persists into next turn basic strike
    const p1Next = out.players[0];
    p1Next.servantCooldowns = {};
    p1Next.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "DAMAGE_BOOST",
    };

    const surged = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1Next, out.players[1]],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(surged.players[0].servantStatuses.some((s) => s.kind === "MANA_BURST")).toBe(true);
  });

  it("supports bidirectional Artoria Mana Burst Leap (Street <-> Rooftop), carrying adjacent Master, and blocks building interiors", () => {
    const enemy = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 25, y: 15, z: 0 },
      { x: 26, y: 15, z: 0 },
    );

    // 1) Street (z=0) -> Rooftop (z=2) carrying adjacent Master
    const teamA = createTestCombatPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 18, y: 7, z: 0 }, // Adjacent to Artoria on outdoor sidewalk
      { x: 18, y: 6, z: 0 },
    );
    teamA.pendingMovePath = [{ x: 17, y: 7, z: 0 }]; // Should be cleared by carried leap
    teamA.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP_WITH_MASTER",
      targetTile: { x: 20, y: 6, z: 2 },
    };

    const upRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [teamA, enemy],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(upRes.players[0].servantPos).toEqual({ x: 20, y: 6, z: 2 });
    expect(upRes.players[0].pos.z).toBe(2);
    expect(upRes.players[0].pos).not.toEqual(upRes.players[0].servantPos);
    expect(
      Math.max(
        Math.abs(upRes.players[0].pos.x - upRes.players[0].servantPos.x),
        Math.abs(upRes.players[0].pos.y - upRes.players[0].servantPos.y),
      ),
    ).toBeLessThanOrEqual(1);

    // 2) Rooftop (z=2) -> Outdoor Street (z=0) carrying adjacent Master
    const teamDown = upRes.players[0];
    teamDown.servantCooldowns = {};
    teamDown.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP_WITH_MASTER",
      targetTile: { x: 18, y: 6, z: 0 },
    };
    const downWithMaster = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [teamDown, upRes.players[1]],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(downWithMaster.players[0].servantPos).toEqual({ x: 18, y: 6, z: 0 });
    expect(downWithMaster.players[0].pos.z).toBe(0);
    expect(downWithMaster.players[0].pos).not.toEqual(downWithMaster.players[0].servantPos);

    // 3) Rooftop (z=2) -> Outdoor Street (z=0) solo leap
    const soloRoof = createTestCombatPlayer(
      "p3",
      "KiritSolo",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 20, y: 6, z: 2 },
    );
    soloRoof.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP",
      targetTile: { x: 18, y: 6, z: 0 },
    };
    const soloDown = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [soloRoof, enemy],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(soloDown.players[0].servantPos).toEqual({ x: 18, y: 6, z: 0 });
    expect(soloDown.players[0].pos).toEqual({ x: 10, y: 15, z: 0 });

    // 4) Reject carry-Master leap when Master is NOT adjacent
    const nonAdj = createTestCombatPlayer(
      "p4",
      "KiritFar",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 18, y: 6, z: 0 },
    );
    nonAdj.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP_WITH_MASTER",
      targetTile: { x: 20, y: 6, z: 2 },
    };
    const nonAdjRes = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [nonAdj, enemy],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(nonAdjRes.players[0].servantPos).toEqual({ x: 18, y: 6, z: 0 });
    expect(nonAdjRes.players[0].servantMana).toBe(nonAdj.servantMana - 15); // Invisible Air upkeep only; 70 Mana not spent
    expect(nonAdjRes.players[0].servantCooldowns["SKILL_2"] ?? 0).toBe(0);

    // 5) Reject leaping from inside a building (z=0 FLOOR_INTERIOR or z=1 2F)
    const insideGround = createTestCombatPlayer(
      "p5",
      "KiritInside",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 20, y: 7, z: 0 }, // Inside B2 Warehouse
    );
    insideGround.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP",
      targetTile: { x: 20, y: 7, z: 2 },
    };
    const insideGroundRes = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [insideGround, enemy],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(insideGroundRes.players[0].servantPos).toEqual({ x: 20, y: 7, z: 0 });
    expect(insideGroundRes.players[0].servantMana).toBe(insideGround.servantMana - 15);
    expect(insideGroundRes.players[0].servantCooldowns["SKILL_2"] ?? 0).toBe(0);

    const insideSecondFloor = createTestCombatPlayer(
      "p6",
      "Kirit2F",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 20, y: 7, z: 1 }, // Inside B2 Warehouse 2F
    );
    insideSecondFloor.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP",
      targetTile: { x: 18, y: 7, z: 0 },
    };
    const inside2FRes = resolveCombatTurn({
      map,
      turnNumber: 6,
      day: 1,
      turnInDay: 16,
      trigger: "ALL_READY",
      players: [insideSecondFloor, enemy],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(inside2FRes.players[0].servantPos).toEqual({ x: 20, y: 7, z: 1 });
    expect(inside2FRes.players[0].servantMana).toBe(insideSecondFloor.servantMana - 15);
    expect(inside2FRes.players[0].servantCooldowns["SKILL_2"] ?? 0).toBe(0);

    // 6) Reject leaping from Rooftop (z=2) into a building interior (z=0 FLOOR_INTERIOR)
    const roofToInterior = createTestCombatPlayer(
      "p7",
      "KiritRoofToIn",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 20, y: 6, z: 2 },
    );
    roofToInterior.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP",
      targetTile: { x: 20, y: 7, z: 0 }, // Inside B2 Warehouse
    };
    const roofToInteriorRes = resolveCombatTurn({
      map,
      turnNumber: 7,
      day: 1,
      turnInDay: 17,
      trigger: "ALL_READY",
      players: [roofToInterior, enemy],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(roofToInteriorRes.players[0].servantPos).toEqual({ x: 20, y: 6, z: 2 });
    expect(roofToInteriorRes.players[0].servantMana).toBe(roofToInterior.servantMana - 15);
    expect(roofToInteriorRes.players[0].servantCooldowns["SKILL_2"] ?? 0).toBe(0);
  });

  it("runs Investigate People with Notebook speed, -15 consecutive penalty, +5% leak on fail, 3-turn reset, and Servant stairs", () => {
    const waver = createTestCombatPlayer(
      "p1",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 14, y: 15, z: 0 },
      { x: 21, y: 5, z: 0 }, // Warehouse L0 -> L1 stair
    );
    const kirit = createTestCombatPlayer(
      "p2",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 16, y: 15, z: 0 },
      { x: 17, y: 15, z: 0 },
    );

    // 1) Turn 1: Unnoticed Investigate People (Waver 1.75x => +175 Master pts) + Servant independent stair climb
    waver.pendingMasterAction = { actor: "MASTER", slot: "INVESTIGATE_PEOPLE" };
    waver.pendingServantStairTarget = { x: 21, y: 5, z: 1 };

    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 5,
      trigger: "ALL_READY",
      players: [waver, kirit],
      traps: [],
      rng: () => 0.1, // roll = 11 < 100 (unnoticed)
    });

    const w1 = t1.players[0];
    expect(w1.investigationStreak).toBe(1);
    expect(w1.servantPos).toEqual({ x: 21, y: 5, z: 1 });
    expect(t1.notebookDeltas.find((d) => d.viewerPlayerId === "p1")?.masterDelta).toBe(175);
    expect(t1.notebookDeltas.find((d) => d.viewerPlayerId === "p2")?.masterDelta ?? 0).toBe(0);
    expect(t1.personalAlerts.find((a) => a.recipientPlayerId === "p1")?.kind).toBe(
      "INVESTIGATION_SUCCESS",
    );
    expect(t1.personalAlerts.find((a) => a.recipientPlayerId === "p2")).toBeUndefined();

    // 2) Turn 2: Consecutive test (target = 100 - 15 = 85); roll = 90 >= 85 -> Noticed & +5% (50) leak
    w1.pendingMasterAction = { actor: "MASTER", slot: "INVESTIGATE_PEOPLE" };
    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 6,
      trigger: "ALL_READY",
      players: [w1, t1.players[1]],
      traps: [],
      rng: () => 0.89, // roll = 90 >= 85
    });

    expect(t2.players[0].investigationStreak).toBe(2);
    expect(t2.notebookDeltas.find((d) => d.viewerPlayerId === "p1")?.masterDelta).toBe(175);
    expect(t2.notebookDeltas.find((d) => d.viewerPlayerId === "p2")?.masterDelta).toBe(50);
    expect(t2.personalAlerts.find((a) => a.recipientPlayerId === "p1")?.kind).toBe(
      "INVESTIGATION_NOTICED",
    );
    expect(t2.personalAlerts.find((a) => a.recipientPlayerId === "p2")?.message).toBe(
      "You are being watched.",
    );

    // 3) 3 consecutive turns without investigating -> streak resets to 0
    let cur = t2.players;
    for (let i = 0; i < 3; i++) {
      const next = resolveCombatTurn({
        map,
        turnNumber: 3 + i,
        day: 1,
        turnInDay: 7 + i,
        trigger: "ALL_READY",
        players: cur,
        traps: [],
      });
      cur = next.players;
    }
    expect(cur[0].investigationStreak).toBe(0);
    expect(cur[0].turnsSinceInvestigation).toBe(0);
  });

  it("redacts rival Master names, Servant True Names, private enemy upkeeps, and hidden HP in TurnResolutionLog", () => {
    const map = createMvpSectorMap();
    const ray = createTestCombatPlayer(
      "p1",
      "Ray",
      "kiritsugu",
      "artoria",
      { x: 14, y: 15, z: 0 },
      { x: 14, y: 14, z: 0 },
    );
    const yar = createTestCombatPlayer(
      "p2",
      "Yar",
      "waver",
      "gilgamesh",
      { x: 16, y: 15, z: 0 },
      { x: 15, y: 14, z: 0 },
    );
    ray.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 15, y: 14, z: 0 },
      targetEntityId: yar.publicServantId,
    };
    yar.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 14, y: 14, z: 0 },
      targetEntityId: ray.publicServantId,
    };

    const out = resolveCombatTurn({
      map,
      turnNumber: 13,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [ray, yar],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const playersMeta = [
      {
        playerId: "p1",
        displayName: "Ray",
        servantClass: "SABER" as const,
        servantTrueName: "Artoria Pendragon",
      },
      {
        playerId: "p2",
        displayName: "Yar",
        servantClass: "ARCHER" as const,
        servantTrueName: "Gilgamesh",
      },
    ];

    // 1) Zero Notebook intel on rival -> Ray must NOT see "Gilgamesh", "Yar", or enemy HP
    const rayView0 = redactTurnLogForViewer({
      baseLog: out.log,
      events: out.events,
      viewer: { playerId: "p1", pos: out.players[0].pos, servantPos: out.players[0].servantPos },
      players: playersMeta,
      notebookByTargetId: new Map(),
      map,
    });
    const rayText0 = rayView0.phases.flatMap((p) => p.details).join("\n");
    expect(rayText0).toContain("Invisible Air upkeep");
    expect(rayText0).toContain("Unknown Servant");
    expect(rayText0).not.toContain("Gilgamesh");
    expect(rayText0).not.toContain("Yar");
    expect(rayText0).not.toContain(`/${yar.servantHpMax}`);

    // Zero Notebook intel for Yar -> Yar must NOT see Ray's private Invisible Air or "Artoria"
    const yarView0 = redactTurnLogForViewer({
      baseLog: out.log,
      events: out.events,
      viewer: { playerId: "p2", pos: out.players[1].pos, servantPos: out.players[1].servantPos },
      players: playersMeta,
      notebookByTargetId: new Map(),
      map,
    });
    const yarText0 = yarView0.phases.flatMap((p) => p.details).join("\n");
    expect(yarText0).not.toContain("Invisible Air");
    expect(yarText0).not.toContain("Artoria");
    expect(yarText0).not.toContain("Ray");

    // 2) At 200 Servant intel -> Ray sees "Enemy ARCHER" (still no "Gilgamesh")
    const nb200 = new Map<string, NotebookProgressRecord>([
      ["p2", { masterPts: 0, servantPts: 200, basePts: 0, servantIdentified: false }],
    ]);
    const rayView200 = redactTurnLogForViewer({
      baseLog: out.log,
      events: out.events,
      viewer: { playerId: "p1", pos: out.players[0].pos, servantPos: out.players[0].servantPos },
      players: playersMeta,
      notebookByTargetId: nb200,
      map,
    });
    const rayText200 = rayView200.phases.flatMap((p) => p.details).join("\n");
    expect(rayText200).toContain("Enemy ARCHER");
    expect(rayText200).not.toContain("Gilgamesh");

    // 3) At 1000 Servant intel -> Ray sees "Gilgamesh" and enemy HP
    const nb1000 = new Map<string, NotebookProgressRecord>([
      ["p2", { masterPts: 0, servantPts: 1000, basePts: 0, servantIdentified: true }],
    ]);
    const rayView1000 = redactTurnLogForViewer({
      baseLog: out.log,
      events: out.events,
      viewer: { playerId: "p1", pos: out.players[0].pos, servantPos: out.players[0].servantPos },
      players: playersMeta,
      notebookByTargetId: nb1000,
      map,
    });
    const rayText1000 = rayView1000.phases.flatMap((p) => p.details).join("\n");
    expect(rayText1000).toContain("Gilgamesh");
    expect(rayText1000).toContain(`/${yar.servantHpMax}`);
  });

  it("triggers Daytime Combat Penalty (3t alert +350/+350 Notebook + repeat offense) and 50% Yen kill loot on elimination", () => {
    const map = createMvpSectorMap();
    const p1 = createTestCombatPlayer(
      "p1",
      "Ray",
      "kiritsugu",
      "artoria",
      { x: 14, y: 15, z: 0 },
      { x: 14, y: 14, z: 0 },
    );
    p1.yen = 300;
    const p2 = createTestCombatPlayer(
      "p2",
      "Yar",
      "waver",
      "gilgamesh",
      { x: 15, y: 15, z: 0 },
      { x: 15, y: 14, z: 0 },
    );
    p2.yen = 400;
    p2.hp = 5;
    p2.deathstruckTokens = 0;

    // 1) Daytime attack (turnInDay = 2 -> DAY) -> eliminates p2, awards 50% Yen loot (+200), triggers 3t Daytime alert & +350/+350 Notebook when a civilian witness has LOS
    const dayWitnessNpc: AuthoritativeNpcState = {
      npcId: "npc_day_witness",
      publicEntityId: "civ_npc_day_witness",
      appearanceId: "civ_01",
      fullName: "Daytime Witness",
      homeSectorId: 1,
      nightShift: false,
      pos: { x: 15, y: 12, z: 0 },
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1,
      lastMoveDistance: 0,
      alive: true,
    };
    p1.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 15, y: 15, z: 0 },
      targetEntityId: p2.publicEntityId,
    };

    const dayOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [p1, p2],
      npcs: [{ ...dayWitnessNpc }],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(dayOut.daytimeBreaches).toHaveLength(1);
    expect(dayOut.daytimeBreaches[0].offenderPlayerId).toBe("p1");
    expect(dayOut.daytimeBreaches[0].repeatOffense).toBe(false);
    expect(dayOut.daytimeAlerts).toHaveLength(1);
    expect(dayOut.daytimeAlerts[0].turnsRemaining).toBe(3);
    expect(dayOut.eliminations).toHaveLength(1);
    expect(dayOut.eliminations[0].lootYen).toBe(200);
    expect(dayOut.players[0].yen).toBe(500);
    expect(dayOut.players[1].eliminated).toBe(true);

    // 2) Night attack (turnInDay = 12 -> NIGHT) -> ticks alert down from 3 to 2 and does NOT trigger new Daytime breach
    const p3 = createTestCombatPlayer(
      "p3",
      "Tokiomi",
      "tokiomi",
      "gilgamesh",
      { x: 16, y: 15, z: 0 },
      { x: 16, y: 14, z: 0 },
    );
    const p1Night = dayOut.players[0];
    p1Night.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 16, y: 14, z: 0 },
      targetEntityId: p3.publicServantId,
    };
    const nightOut = resolveCombatTurn({
      map,
      turnNumber: 12,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1Night, p3],
      traps: [],
      daytimeAlerts: dayOut.daytimeAlerts,
      rngMode: "FORCE_HIT",
    });
    expect(nightOut.daytimeBreaches).toHaveLength(0);
    expect(nightOut.daytimeAlerts[0].turnsRemaining).toBe(2);

    // 3) Repeat Daytime offense increments daytimeOffenses -> repeatOffense = true and +350/+350 Notebook
    const p1Repeat = nightOut.players[0];
    const p3Next = nightOut.players[1];
    p3Next.servantPos = { x: 15, y: 14, z: 0 };
    p1Repeat.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 15, y: 14, z: 0 },
      targetEntityId: p3Next.publicServantId,
    };
    const repeatOut = resolveCombatTurn({
      map,
      turnNumber: 25,
      day: 2,
      turnInDay: 1,
      trigger: "ALL_READY",
      players: [p1Repeat, p3Next],
      npcs: [{ ...dayWitnessNpc }],
      traps: [],
      daytimeAlerts: nightOut.daytimeAlerts,
      rngMode: "FORCE_HIT",
    });
    expect(repeatOut.daytimeBreaches).toHaveLength(1);
    expect(repeatOut.daytimeBreaches[0].repeatOffense).toBe(true);
    const p3Delta = repeatOut.notebookDeltas.find(
      (d) => d.viewerPlayerId === "p3" && d.targetPlayerId === "p1",
    );
    expect(p3Delta?.masterDelta).toBeGreaterThanOrEqual(350);
    expect(p3Delta?.servantDelta).toBeGreaterThanOrEqual(350);
  });

  it("resolves Gilgamesh Enkidu via 1d100 < Target AGI (FAIL cancels move & Mana Burst Leap in Phase 1; PASS moves first then gets bound)", () => {
    const map = createMvpSectorMap();

    // 1) FAIL (roll >= targetAGI): even high-AGI Artoria (62) is bound in Phase 1, canceling move & Mana Burst Leap
    const gilOwner = createTestCombatPlayer(
      "p1",
      "Ray",
      "kiritsugu",
      "gilgamesh",
      { x: 10, y: 15, z: 0 },
      { x: 14, y: 15, z: 0 },
    );
    const targetTeam = createTestCombatPlayer(
      "p2",
      "Tokiomi",
      "tokiomi",
      "artoria",
      { x: 16, y: 15, z: 0 },
      { x: 18, y: 6, z: 0 }, // Outdoor sidewalk west of B2 Warehouse
    );
    gilOwner.servantPos = { x: 16, y: 6, z: 0 };
    targetTeam.pendingServantMovePath = [
      { x: 17, y: 6, z: 0 },
      { x: 16, y: 6, z: 0 },
    ];
    targetTeam.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      skillMode: "ROOFTOP_LEAP",
      targetTile: { x: 20, y: 6, z: 2 },
    };
    gilOwner.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetTile: { x: 18, y: 6, z: 0 },
      targetEntityId: targetTeam.publicServantId,
    };

    const failOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [gilOwner, targetTeam],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });

    expect(failOut.players[1].servantPos).toEqual({ x: 18, y: 6, z: 0 });
    expect(failOut.players[1].servantStatuses.some((s) => s.kind === "ROOTED")).toBe(true);
    expect(failOut.players[1].servantHp).toBeLessThan(targetTeam.servantHp);
    expect(failOut.reactionResolutions).toHaveLength(1);
    expect(failOut.reactionResolutions[0].kind).toBe("ENKIDU_AGI_FAIL");
    expect(failOut.reactionResolutions[0].passed).toBe(false);

    // 2) PASS (roll < targetAGI): even low-AGI Tokiomi (30) completes Phase 3 move first, then is struck & ROOTED at destination
    const gilOwner2 = createTestCombatPlayer(
      "p1",
      "Ray",
      "kiritsugu",
      "gilgamesh",
      { x: 10, y: 15, z: 0 },
      { x: 14, y: 15, z: 0 },
    );
    const slowerMaster = createTestCombatPlayer(
      "p2",
      "Tokiomi",
      "tokiomi",
      "artoria",
      { x: 16, y: 15, z: 0 },
      { x: 20, y: 15, z: 0 },
    );
    slowerMaster.pendingMovePath = [
      { x: 17, y: 15, z: 0 },
      { x: 18, y: 15, z: 0 },
    ];
    gilOwner2.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_2",
      targetTile: { x: 16, y: 15, z: 0 },
      targetEntityId: slowerMaster.publicEntityId,
    };

    const passOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [gilOwner2, slowerMaster],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });

    expect(passOut.players[1].pos).toEqual({ x: 18, y: 15, z: 0 });
    expect(passOut.players[1].masterStatuses.some((s) => s.kind === "ROOTED")).toBe(true);
    expect(passOut.players[1].hp).toBeLessThan(slowerMaster.hp);
    expect(passOut.reactionResolutions).toHaveLength(1);
    expect(passOut.reactionResolutions[0].kind).toBe("ENKIDU_AGI_PASS");
    expect(passOut.reactionResolutions[0].passed).toBe(true);
  });

  it("enforces Ranged Movement Evasion (1d100 < AGI) for SINGLE_ENEMY, TILE_AREA, and LINE, ignores Melee, and redacts dual-player notices", () => {
    const map = createMvpSectorMap();

    // A) SINGLE_ENEMY ranged (Kiritsugu Contender Range 7): PASS evades (0 dmg, no Silence); FAIL takes dmg + Silence
    const sniper = createTestCombatPlayer(
      "p1",
      "Kiritsugu",
      "kiritsugu",
      "artoria",
      { x: 12, y: 15, z: 0 },
      { x: 12, y: 14, z: 0 },
      false,
    );
    const runner = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 16, y: 15, z: 0 },
      { x: 16, y: 14, z: 0 },
      false,
    );
    runner.pendingMovePath = [
      { x: 17, y: 15, z: 0 },
      { x: 18, y: 15, z: 0 },
    ];
    sniper.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_2", // Contender (Origin Bullet)
      targetTile: { x: 16, y: 15, z: 0 },
      targetEntityId: runner.publicEntityId,
    };

    const evadePass = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [sniper, runner],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    expect(evadePass.players[1].pos).toEqual({ x: 18, y: 15, z: 0 });
    expect(evadePass.players[1].hp).toBe(runner.hp);
    expect(evadePass.players[1].masterStatuses.some((s) => s.kind === "SILENCED")).toBe(false);
    expect(evadePass.reactionResolutions[0].kind).toBe("RANGED_EVADE_PASS");

    const evadeFail = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [sniper, runner],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(evadeFail.players[1].pos).toEqual({ x: 18, y: 15, z: 0 });
    expect(evadeFail.players[1].hp).toBeLessThan(runner.hp);
    expect(evadeFail.players[1].masterStatuses.some((s) => s.kind === "SILENCED")).toBe(true);
    expect(evadeFail.reactionResolutions[0].kind).toBe("RANGED_EVADE_FAIL");

    // Verify dual-player notices & Fog of Knowledge redaction
    const defenderNotices = buildReactionNoticesForViewer({
      records: evadeFail.reactionResolutions,
      viewerPlayerId: "p2",
      players: [
        { playerId: "p1", displayName: "Kiritsugu", servantClass: "SABER", servantTrueName: "Artoria Pendragon" },
        { playerId: "p2", displayName: "Waver", servantClass: "ARCHER", servantTrueName: "Gilgamesh" },
      ],
      notebookByTargetId: new Map(),
    });
    expect(defenderNotices).toHaveLength(1);
    expect(defenderNotices[0].durationMs).toBe(6000);
    expect(defenderNotices[0].threshold).toBe(60); // Waver AGI
    expect(defenderNotices[0].message).toContain("Unknown Figure"); // Attacker hidden

    const attackerNotices = buildReactionNoticesForViewer({
      records: evadeFail.reactionResolutions,
      viewerPlayerId: "p1",
      players: [
        { playerId: "p1", displayName: "Kiritsugu", servantClass: "SABER", servantTrueName: "Artoria Pendragon" },
        { playerId: "p2", displayName: "Waver", servantClass: "ARCHER", servantTrueName: "Gilgamesh" },
      ],
      notebookByTargetId: new Map(),
    });
    expect(attackerNotices).toHaveLength(1);
    expect(attackerNotices[0].threshold).toBeUndefined(); // Defender AGI hidden without 100% Notebook
    expect(attackerNotices[0].message).toContain("Unknown Figure");

    // B) TILE_AREA (Gate of Babylon 3x3): moving out triggers AGI check
    const gil = createTestCombatPlayer(
      "p1",
      "Tokiomi",
      "tokiomi",
      "gilgamesh",
      { x: 10, y: 15, z: 0 },
      { x: 12, y: 15, z: 0 },
    );
    const dodger = createTestCombatPlayer(
      "p2",
      "Ray",
      "kiritsugu",
      "artoria",
      { x: 16, y: 15, z: 0 },
      { x: 16, y: 14, z: 0 },
      false,
    );
    dodger.pendingMovePath = [
      { x: 17, y: 15, z: 0 },
      { x: 18, y: 15, z: 0 }, // outside 3x3 centered on (16,15)
    ];
    gil.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_1", // Gate of Babylon
      targetTile: { x: 16, y: 15, z: 0 },
    };

    const gobPass = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [gil, dodger],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    expect(gobPass.players[1].hp).toBe(dodger.hp);
    expect(gobPass.reactionResolutions[0].kind).toBe("RANGED_EVADE_PASS");

    const gobFail = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [gil, dodger],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(gobFail.players[1].hp).toBeLessThan(dodger.hp);
    expect(gobFail.reactionResolutions[0].kind).toBe("RANGED_EVADE_FAIL");

    // C) LINE (Strike Air Range 5): moving off the line triggers AGI check
    const saber = createTestCombatPlayer(
      "p1",
      "Ray",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 12, y: 15, z: 0 },
    );
    saber.invisibleAirActive = false;
    const lineTarget = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 15, y: 15, z: 0 },
      { x: 15, y: 14, z: 0 },
      false,
    );
    lineTarget.pendingMovePath = [{ x: 15, y: 17, z: 0 }]; // steps off y=15 line? Use adjacent step to y=16
    lineTarget.pendingMovePath = [{ x: 15, y: 16, z: 0 }];
    saber.pendingServantAction = {
      actor: "SERVANT",
      slot: "SKILL_4", // Strike Air toward east along y=15
      targetTile: { x: 16, y: 15, z: 0 },
    };

    const linePass = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 16,
      trigger: "ALL_READY",
      players: [saber, lineTarget],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    expect(linePass.players[1].hp).toBe(lineTarget.hp);
    expect(linePass.reactionResolutions[0].kind).toBe("RANGED_EVADE_PASS");

    const lineFail = resolveCombatTurn({
      map,
      turnNumber: 6,
      day: 1,
      turnInDay: 17,
      trigger: "ALL_READY",
      players: [saber, lineTarget],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(lineFail.players[1].hp).toBeLessThan(lineTarget.hp);
    expect(lineFail.reactionResolutions[0].kind).toBe("RANGED_EVADE_FAIL");

    // D) Melee (Range <= 2, Artoria Basic) does NOT trigger Ranged Movement Evasion
    const meleeAttacker = createTestCombatPlayer(
      "p1",
      "Ray",
      "kiritsugu",
      "artoria",
      { x: 10, y: 15, z: 0 },
      { x: 14, y: 15, z: 0 },
    );
    const meleeTarget = createTestCombatPlayer(
      "p2",
      "Waver",
      "waver",
      "gilgamesh",
      { x: 15, y: 15, z: 0 },
      { x: 15, y: 14, z: 0 },
      false,
    );
    meleeTarget.pendingMovePath = [{ x: 16, y: 15, z: 0 }];
    meleeAttacker.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: { x: 15, y: 15, z: 0 },
      targetEntityId: meleeTarget.publicEntityId,
    };
    const meleeOut = resolveCombatTurn({
      map,
      turnNumber: 7,
      day: 1,
      turnInDay: 18,
      trigger: "ALL_READY",
      players: [meleeAttacker, meleeTarget],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_PASS",
    });
    expect(meleeOut.reactionResolutions).toHaveLength(0);
  });

  it("Masters exert ZoC when non-eliminated and non-sleeping, and summons support pendingStairTarget", () => {
    const mover = createTestCombatPlayer(
      "p1",
      "Waver",
      "waver",
      "iskandar",
      { x: 14, y: 15, z: 0 },
      { x: 10, y: 15, z: 0 },
      false,
    );
    const enemyMaster = createTestCombatPlayer(
      "p2",
      "Tokiomi",
      "tokiomi",
      "gilgamesh",
      { x: 15, y: 15, z: 0 },
      { x: 20, y: 20, z: 0 },
      false,
    );
    mover.movementMode = "EXPLORATION";
    mover.combatCooldownTurns = 0;
    enemyMaster.movementMode = "EXPLORATION";
    enemyMaster.combatCooldownTurns = 0;
    mover.pendingMovePath = [{ x: 13, y: 15, z: 0 }];

    // Out-of-combat (EXPLORATION): walking past an adjacent rival Master does NOT trigger ZoC or leak identity
    const exploreRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [mover, enemyMaster],
      traps: [],
      rngMode: "FORCE_MISS",
    });
    expect(exploreRes.players[0].pos).toEqual({ x: 13, y: 15, z: 0 });
    expect(exploreRes.players[0].masterZocAttempts).toBe(0);
    expect(exploreRes.players[0].movementMode).toBe("EXPLORATION");
    expect(exploreRes.personalAlerts.some((a) => a.kind === "ZOC_LOCKED")).toBe(false);

    // Force ZoC lock against enemy Master when BOTH are in COMBAT
    mover.pos = { x: 14, y: 15, z: 0 };
    mover.movementMode = "COMBAT";
    enemyMaster.movementMode = "COMBAT";
    mover.pendingMovePath = [{ x: 13, y: 15, z: 0 }];
    const lockedRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [mover, enemyMaster],
      traps: [],
      rngMode: "FORCE_MISS",
    });
    expect(lockedRes.players[0].pos).toEqual({ x: 14, y: 15, z: 0 });
    expect(lockedRes.players[0].movementMode).toBe("COMBAT");

    // Eliminated enemy Master does NOT exert ZoC
    enemyMaster.eliminated = true;
    mover.pendingMovePath = [{ x: 13, y: 15, z: 0 }];
    const freeRes = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [mover, enemyMaster],
      traps: [],
      rngMode: "FORCE_MISS",
    });
    expect(freeRes.players[0].pos).toEqual({ x: 13, y: 15, z: 0 });

    // Summon pendingStairTarget moves Hassan clone onto rooftop z=2
    const hassan = createTestCombatPlayer(
      "p3",
      "Kirei",
      "kirei",
      "hassan",
      { x: 10, y: 15, z: 0 },
      { x: 10, y: 15, z: 0 },
      true,
    );
    const stairOut = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 4,
      trigger: "ALL_READY",
      players: [hassan, enemyMaster],
      traps: [],
      summons: [
        {
          id: "hc1",
          publicEntityId: "pub_hc1",
          ownerPlayerId: "p3",
          kind: "HASSAN_RECON_CLONE",
          pos: { x: 19, y: 6, z: 0 },
          hp: 1,
          hpMax: 1,
          dodgePct: 28,
          hitPct: 0,
          damage: 0,
          damageType: "PHYSICAL",
          range: 0,
          mov: 7,
          aoeRadius: 0,
          footprintRadius: 0,
          turnsRemaining: 999,
          appliesZoc: false,
          canAttack: false,
          canInvestigate: true,
          immuneToTether: true,
          spoofOwnerHp: true,
          pendingStairTarget: { x: 20, y: 6, z: 2 },
        },
      ],
    });
    expect(stairOut.summons?.[0].pos).toEqual({ x: 20, y: 6, z: 2 });
    expect(stairOut.summons?.[0].pendingStairTarget).toBeNull();
  });
});
