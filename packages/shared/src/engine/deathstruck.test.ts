import { describe, expect, it } from "vitest";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
} from "../index.js";
import type { GridCoord } from "../types/map.js";
import {
  canTriggerMasterDeathstruck,
  isMasterDeathstruck,
  resolveCombatTurn,
  type CombatPlayerState,
} from "./effectRunner.js";
import { applyDay14GrailStormDrain } from "./endgameEscalation.js";
import { addConsumableToInventory, createEmptyInventory } from "./economyShops.js";
import { DEATHSTRUCK_DURATION_TURNS, STARTING_DEATHSTRUCK_TOKENS } from "./sleepAndSeals.js";

function createTestPlayer(
  playerId: string,
  displayName: string,
  masterId: string,
  servantId: string,
  pos: GridCoord,
  servantPos: GridCoord,
): CombatPlayerState {
  const m = FATE_ZERO_MASTERS.find((x) => x.id === masterId) ?? FATE_ZERO_MASTERS[0];
  const s = FATE_ZERO_SERVANTS.find((x) => x.id === servantId) ?? FATE_ZERO_SERVANTS[0];
  const md = computeMasterDerived(m.stats, m.passiveFlags);
  const sd = computeServantDerived(s.stats, s);
  return {
    playerId,
    publicEntityId: `ent_${playerId}`,
    publicServantId: `srv_${playerId}`,
    displayName,
    masterId,
    servantId,
    pos: { ...pos },
    servantPos: { ...servantPos },
    servantMaterialized: true,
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
    movementMode: "COMBAT",
    combatCooldownTurns: 2,
    eliminated: false,
    masterCooldowns: {},
    servantCooldowns: {},
    masterStatuses: [],
    servantStatuses: [],
    ammo: { originBullets: 2, c4Charges: 2, blackKeys: 5, pistolAmmo: 10, sniperAmmo: 5 },
    inventory: createEmptyInventory(),
    commandSeals: 3,
    isSleeping: false,
    sleepHealServant: false,
    campingTurns: 0,
    pendingMovePath: [],
    pendingSprint: false,
    pendingStairTarget: null,
    pendingServantMovePath: [],
    pendingMasterAction: null,
    pendingServantAction: null,
    yen: 300,
    daytimeOffenses: 0,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
  };
}

describe("Master-only Deathstruck System", () => {
  const map = createCityMap("AAAAAAAA");
  const p1Pos: GridCoord = { x: 25, y: 20, z: 0 };
  const p1SrvPos: GridCoord = { x: 25, y: 21, z: 0 };
  const p2Pos: GridCoord = { x: 26, y: 20, z: 0 };
  const p2SrvPos: GridCoord = { x: 26, y: 21, z: 0 };

  it("1-4) triggers Deathstruck on lethal Master hit (1 HP, wakes, 3->2 tokens, 2 full turns immune & cannot deal dmg, expires before Turn T+3, same-day lethal kills)", () => {
    const attacker = createTestPlayer("p1", "Attacker", "kirei", "artoria", p1Pos, p1SrvPos);
    const victim = createTestPlayer("p2", "Victim", "waver", "gilgamesh", p2Pos, p2SrvPos);
    victim.hp = 5;
    victim.isSleeping = true;
    expect(victim.deathstruckTokens ?? STARTING_DEATHSTRUCK_TOKENS).toBe(3);

    // Turn T (turn 1, day 1): lethal hit triggers Deathstruck
    attacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: p2Pos,
      targetEntityId: victim.publicEntityId,
    };

    const resT = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [attacker, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    const vT = resT.players[1];
    expect(vT.eliminated).toBe(false);
    expect(vT.hp).toBe(1);
    expect(vT.isSleeping).toBe(false);
    expect(vT.deathstruckTokens).toBe(2);
    expect(vT.deathstruckUsedDay).toBe(1);
    expect(isMasterDeathstruck(vT)).toBe(true);
    expect(canTriggerMasterDeathstruck(vT, 1)).toBe(false);
    expect(canTriggerMasterDeathstruck(vT, 2)).toBe(true);

    const victimAlert = resT.personalAlerts.find(
      (a) => a.recipientPlayerId === "p2" && a.kind === "DEATHSTRUCK_TRIGGERED",
    );
    expect(victimAlert?.message).toContain("Remaining Deathstruck tokens: 2");
    const killerAlert = resT.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "DEATHSTRUCK_TRIGGERED",
    );
    expect(killerAlert).toBeDefined();

    // Turn T+1 (turn 2, day 1): Victim Master is immune to Master attack & Frag Grenade, AND cannot deal Master dmg; Victim's Servant CAN still deal dmg!
    const a1 = resT.players[0];
    const v1 = resT.players[1];
    const a1HpBefore = a1.hp;
    v1.inventory = addConsumableToInventory(v1.inventory!, "FRAG_GRENADE", 1).inventory;
    v1.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: p1Pos,
      targetEntityId: a1.publicEntityId,
    };
    v1.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: p1Pos,
      targetEntityId: a1.publicEntityId,
    };
    a1.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: p2Pos,
      targetEntityId: v1.publicEntityId,
    };

    const resT1 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [a1, v1],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(resT1.players[1].eliminated).toBe(false);
    expect(resT1.players[1].hp).toBe(1);
    expect(isMasterDeathstruck(resT1.players[1])).toBe(true);
    // Victim's Master basic attack was blocked
    expect(
      resT1.personalAlerts.some(
        (a) => a.recipientPlayerId === "p2" && a.kind === "DEATHSTRUCK_BLOCKED",
      ),
    ).toBe(true);
    // Victim's Servant still dealt damage to Attacker!
    expect(resT1.players[0].hp).toBeLessThan(a1HpBefore);

    // Turn T+2 (turn 3, day 1): Still immune to Master damage & Frag Grenade, and cannot throw Frag Grenade
    const a2 = resT1.players[0];
    const v2 = resT1.players[1];
    a2.hp = 100;
    v2.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "FRAG_GRENADE",
      targetTile: p1Pos,
    };
    a2.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: p2Pos,
      targetEntityId: v2.publicEntityId,
    };

    const resT2 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [a2, v2],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(resT2.players[1].eliminated).toBe(false);
    expect(resT2.players[1].hp).toBe(1);
    // Victim's Frag Grenade was blocked -> Attacker took 0 dmg
    expect(resT2.players[0].hp).toBe(100);
    expect(
      resT2.personalAlerts.some(
        (a) => a.recipientPlayerId === "p2" && a.kind === "DEATHSTRUCK_BLOCKED",
      ),
    ).toBe(true);
    // At the end of Turn T+2, DEATHSTRUCK has expired!
    expect(isMasterDeathstruck(resT2.players[1])).toBe(false);

    // Turn T+3 (turn 4, same day 1): DEATHSTRUCK expired; lethal hit kills permanently due to daily cap!
    const a3 = resT2.players[0];
    const v3 = resT2.players[1];
    a3.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: p2Pos,
      targetEntityId: v3.publicEntityId,
    };

    const resT3 = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [a3, v3],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(resT3.players[1].eliminated).toBe(true);
    expect(resT3.players[1].hp).toBe(0);
    expect(resT3.players[1].deathstruckTokens).toBe(2);
  });

  it("5) Day+1 resets the daily cap without refilling spent Deathstruck tokens", () => {
    const attacker = createTestPlayer("p1", "Attacker", "kirei", "artoria", p1Pos, p1SrvPos);
    const victim = createTestPlayer("p2", "Victim", "waver", "gilgamesh", p2Pos, p2SrvPos);
    victim.hp = 5;
    victim.deathstruckTokens = 2;
    victim.deathstruckUsedDay = 1; // Used on Day 1

    attacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: p2Pos,
      targetEntityId: victim.publicEntityId,
    };

    const resDay2 = resolveCombatTurn({
      map,
      turnNumber: 20,
      day: 2,
      turnInDay: 1, // 06:00 next day
      trigger: "ALL_READY",
      players: [attacker, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(resDay2.players[1].eliminated).toBe(false);
    expect(resDay2.players[1].hp).toBe(1);
    expect(resDay2.players[1].deathstruckTokens).toBe(1);
    expect(resDay2.players[1].deathstruckUsedDay).toBe(2);
  });

  it("6) 0 Deathstruck tokens kills Master permanently", () => {
    const attacker = createTestPlayer("p1", "Attacker", "kirei", "artoria", p1Pos, p1SrvPos);
    const victim = createTestPlayer("p2", "Victim", "waver", "gilgamesh", p2Pos, p2SrvPos);
    victim.hp = 5;
    victim.deathstruckTokens = 0;

    attacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: p2Pos,
      targetEntityId: victim.publicEntityId,
    };

    const res = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [attacker, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(res.players[1].eliminated).toBe(true);
    expect(res.players[1].hp).toBe(0);
  });

  it("7) Servant lethal ignores Deathstruck and eliminates permanently", () => {
    const attacker = createTestPlayer("p1", "Attacker", "kirei", "artoria", p1Pos, p1SrvPos);
    const victim = createTestPlayer("p2", "Victim", "waver", "gilgamesh", p2Pos, p2SrvPos);
    victim.servantHp = 5;
    victim.deathstruckTokens = 3;

    attacker.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: p2SrvPos,
      targetEntityId: victim.publicServantId,
    };

    const res = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [attacker, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });

    expect(res.players[1].eliminated).toBe(true);
    expect(res.players[1].servantHp).toBe(0);
    expect(res.players[1].deathstruckTokens).toBe(3);
  });

  it("8) Day 14 Grail Storm triggers Deathstruck on Master lethal and spares immune Deathstruck Masters", () => {
    const outsidePos: GridCoord = { x: 2, y: 2, z: 0 };
    const stormVictim = {
      playerId: "p_storm",
      displayName: "StormVictim",
      pos: outsidePos,
      hp: 10,
      hpMax: 100,
      mana: 100,
      manaMax: 100,
      eliminated: false,
      servantMaterialized: true,
      servantPos: outsidePos,
      servantHp: 200,
      servantHpMax: 200,
      servantMana: 200,
      servantManaMax: 200,
      masterStatuses: [],
      deathstruckTokens: 3,
      deathstruckUsedDay: null,
    };

    const res1 = applyDay14GrailStormDrain({
      map,
      day: 14,
      dayPhase: "NIGHT",
      grailSectorId: 5,
      turnNumber: 112,
      players: [stormVictim],
    });

    expect(stormVictim.eliminated).toBe(false);
    expect(stormVictim.hp).toBe(1);
    expect(stormVictim.deathstruckTokens).toBe(2);
    expect(stormVictim.deathstruckUsedDay).toBe(14);
    expect(stormVictim.masterStatuses).toEqual([
      { kind: "DEATHSTRUCK", turnsRemaining: DEATHSTRUCK_DURATION_TURNS },
    ]);
    expect(
      res1.alerts.some(
        (a) => a.recipientPlayerId === "p_storm" && a.kind === "DEATHSTRUCK_TRIGGERED",
      ),
    ).toBe(true);

    // Next turn while still DEATHSTRUCK: Master takes 0 drain from Grail Storm
    const res2 = applyDay14GrailStormDrain({
      map,
      day: 14,
      dayPhase: "NIGHT",
      grailSectorId: 5,
      turnNumber: 113,
      players: [stormVictim],
    });
    expect(stormVictim.eliminated).toBe(false);
    expect(stormVictim.hp).toBe(1);
    expect(res2.eliminations).toHaveLength(0);
  });
});
