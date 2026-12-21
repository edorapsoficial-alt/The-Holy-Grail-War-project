import { describe, expect, it } from "vitest";
import {
  ALL_SHOP_TYPES,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  MOBILITY_GEAR_DURATION_TURNS,
  PISTOL_INITIAL_AMMO,
  PISTOL_MAX_AMMO,
  SHOP_DEFINITIONS,
  SNIPER_INITIAL_AMMO,
  SNIPER_MAX_AMMO,
  addConsumableToInventory,
  computeMasterDerived,
  computeServantDerived,
  computeSprintStaminaCost,
  createCityMap,
  createEmptyInventory,
  findShopCounterInteractionTile,
  getBoutiqueDisguisePrice,
  getItemEffectivePrice,
  getMobilityGearMoveBonus,
  getMobilityGearSprintMultiplier,
  getNearbyInteractiveShop,
  getPawnSellValue,
  getSkillExecutionSpec,
  hasLineOfSight,
  removeConsumableFromInventory,
  resolveCombatTurn,
  type CombatPlayerState,
  type GridCoord,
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
    invisibleAirActive: servantId === "artoria",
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
      blackKeys: masterId === "kirei" ? 3 : 0,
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
    yen: 300,
    pendingMasterAction: null,
    pendingServantAction: null,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
  };
}

describe("Subphase 2.3.2 — Economy (¥), Inventory & All 9 Interactive Shops", () => {
  it("resolves all 9 interactive shop counters and NPC traffic tiers on the city map", () => {
    const map = createCityMap("AAAAAAAAA");
    expect(ALL_SHOP_TYPES).toHaveLength(9);
    for (const shopType of ALL_SHOP_TYPES) {
      const def = SHOP_DEFINITIONS[shopType];
      expect(def.items.length).toBeGreaterThan(0);
      const tile = findShopCounterInteractionTile(map, shopType);
      expect(tile).toBeDefined();
      const detected = getNearbyInteractiveShop(map, tile!);
      expect(detected?.shopType).toBe(shopType);
    }
  });

  it("applies Tokiomi, Kayneth, and Kirei shop discounts plus 50% Pawn refund values", () => {
    expect(getItemEffectivePrice("MANA_JEWEL", "tokiomi")).toBe(90);
    expect(getItemEffectivePrice("MANA_JEWEL", "kiritsugu")).toBe(120);

    expect(getItemEffectivePrice("BOUNDED_KIT_LV2", "kayneth")).toBe(70);
    expect(getItemEffectivePrice("BOUNDED_KIT_LV3", "kayneth")).toBe(120);
    expect(getItemEffectivePrice("BOUNDED_KIT_LV4", "kayneth")).toBe(190);
    expect(getItemEffectivePrice("BOUNDED_KIT_LV2", "tokiomi")).toBe(140);

    expect(getItemEffectivePrice("FREE_BLACK_KEYS", "kirei")).toBe(0);
    expect(getBoutiqueDisguisePrice(0)).toBe(140);
    expect(getBoutiqueDisguisePrice(1)).toBe(200);
    expect(getBoutiqueDisguisePrice(2)).toBe(260);
    expect(getItemEffectivePrice("DISGUISE_SWAP", "kiritsugu", 2)).toBe(260);
    expect(getPawnSellValue("WEAPON", "TACTICAL_PISTOL")).toBe(90);
    expect(getPawnSellValue("WEAPON", "SNIPER_RIFLE")).toBe(150);
    expect(getPawnSellValue("CONSUMABLE", "SMOKE_GRENADE")).toBe(45);
  });

  it("enforces 4 consumable slots and max stack of 3 per slot", () => {
    let inv = createEmptyInventory();
    const r1 = addConsumableToInventory(inv, "SMOKE_GRENADE", 2);
    expect(r1.ok).toBe(true);
    inv = r1.inventory;

    const r2 = addConsumableToInventory(inv, "SMOKE_GRENADE", 1);
    expect(r2.ok).toBe(true);
    inv = r2.inventory;
    expect(inv.consumables[0]).toEqual({ itemId: "SMOKE_GRENADE", quantity: 3 });

    // Overflowing stack of 3 allocates a second slot cleanly
    const r3 = addConsumableToInventory(inv, "SMOKE_GRENADE", 1);
    expect(r3.ok).toBe(true);
    inv = r3.inventory;
    expect(inv.consumables).toHaveLength(2);

    const r4 = addConsumableToInventory(inv, "TAKEOUT_SNACK", 1);
    expect(r4.ok).toBe(true);
    inv = r4.inventory;

    const r5 = addConsumableToInventory(inv, "ARCANE_MINE", 1);
    expect(r5.ok).toBe(true);
    inv = r5.inventory;
    expect(inv.consumables).toHaveLength(4);

    // 5th distinct item exceeds 4-slot cap
    expect(addConsumableToInventory(inv, "ARCANE_ALARM", 1).ok).toBe(false);

    const rm = removeConsumableFromInventory(inv, "SMOKE_GRENADE", 4);
    expect(rm.ok).toBe(true);
    inv = rm.inventory;
    expect(addConsumableToInventory(inv, "ARCANE_ALARM", 1).ok).toBe(true);
  });

  it("applies Tactical Pistol, Sniper Rifle (Rooftop bonus), and Runic Dagger (100% vs Servants)", () => {
    const map = createCityMap("AAAAAAAA");
    const streetA = { x: 25, y: 20, z: 0 as const };
    const streetB = { x: 26, y: 20, z: 0 as const };
    const rangedTarget = { x: 29, y: 20, z: 0 as const };

    // 1) Tactical Pistol (Range 5, 40 raw dmg) consumes 1 round & blocks firing at 0 ammo
    expect(SNIPER_MAX_AMMO).toBe(5);
    expect(PISTOL_MAX_AMMO).toBe(12);
    expect(SNIPER_MAX_AMMO).toBeLessThan(PISTOL_MAX_AMMO);
    const p1 = createTestPlayer("p1", "Kiritsugu", "kiritsugu", "artoria", streetA);
    const p2 = createTestPlayer("p2", "Tokiomi", "tokiomi", "gilgamesh", rangedTarget);
    p1.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    p1.ammo.pistolAmmo = PISTOL_INITIAL_AMMO;
    p1.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: rangedTarget,
      targetEntityId: p2.publicEntityId,
    };
    const pistolRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1, p2],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(pistolRes.players[1].hp).toBeLessThan(p2.hp);
    expect(pistolRes.players[0].ammo.pistolAmmo).toBe(PISTOL_INITIAL_AMMO - 1);

    // 1b) Tactical Pistol & Sniper Rifle block firing at 0 ammo
    const emptyShooter = createTestPlayer("p1e", "Kiritsugu", "kiritsugu", "artoria", streetA);
    const emptyTarget = createTestPlayer("p2e", "Tokiomi", "tokiomi", "gilgamesh", rangedTarget);
    emptyShooter.inventory!.equippedWeapon = "SNIPER_RIFLE";
    emptyShooter.ammo.sniperAmmo = 0;
    emptyShooter.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: rangedTarget,
      targetEntityId: emptyTarget.publicEntityId,
    };
    const emptyRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [emptyShooter, emptyTarget],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(emptyRes.players[1].hp).toBe(emptyTarget.hp);

    // 2) Runic Dagger deals 100% entity multiplier vs materialized Servants
    const daggerSpec = getSkillExecutionSpec("waver", "MASTER", "BASIC", "RUNIC_DAGGER");
    expect(daggerSpec.entityMultVsServant).toBe(1);
    const k1 = createTestPlayer("k1", "Kirei", "kirei", "artoria", streetA);
    const t2 = createTestPlayer("t2", "Target", "waver", "gilgamesh", rangedTarget, streetB, true);
    k1.inventory!.equippedWeapon = "RUNIC_DAGGER";
    k1.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetB,
      targetEntityId: t2.publicServantId,
    };
    const daggerRes = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [k1, t2],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(daggerRes.players[1].servantHp).toBeLessThan(t2.servantHp);

    // 3) Sniper Rifle grants rooftop bonus range
    const sniperSpec = getSkillExecutionSpec("kiritsugu", "MASTER", "BASIC", "SNIPER_RIFLE");
    expect(sniperSpec.range).toBe(8);
    expect(sniperSpec.rooftopRangeBonus).toBe(true);
  });

  it("resolves Smoke Grenade 2-turn LOS obstruction and all healing/trap consumables", () => {
    const map = createCityMap("AAAAAAAA");
    const posA = { x: 25, y: 20, z: 0 as const };
    const smokeCenter = { x: 27, y: 20, z: 0 as const };
    const posB = { x: 29, y: 20, z: 0 as const };

    const p1 = createTestPlayer("p1", "Alice", "tokiomi", "gilgamesh", posA);
    const p2 = createTestPlayer("p2", "Bob", "kiritsugu", "artoria", posB);
    p1.inventory = addConsumableToInventory(p1.inventory!, "SMOKE_GRENADE", 1).inventory;
    p1.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "SMOKE_GRENADE",
      targetTile: smokeCenter,
    };

    // Bob shoots through the smoke center in Phase 4 — Phase 1 smoke blocks LOS!
    p2.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    p2.ammo.pistolAmmo = PISTOL_INITIAL_AMMO;
    p2.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posA,
      targetEntityId: p1.publicEntityId,
    };

    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1, p2],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    // Phase 1 Smoke spawned (decremented 2 -> 1 at end of turn 1), and Bob's shot had no LOS!
    expect(t1.smokeClouds).toHaveLength(1);
    expect(t1.smokeClouds[0].turnsRemaining).toBe(1);
    expect(t1.players[0].hp).toBe(p1.hp);
    expect(
      hasLineOfSight(map, posA, posB, undefined, new Set(["27,20,0"])).visible,
    ).toBe(false);

    // Next turn: Smoke expires cleanly, and Takeout Snack / Mana Jewel restore HP, Sta & Mana
    t1.players[0].hp = 100;
    t1.players[0].stamina = 40;
    t1.players[0].inventory = addConsumableToInventory(
      t1.players[0].inventory!,
      "TAKEOUT_SNACK",
      1,
    ).inventory;
    t1.players[0].pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "TAKEOUT_SNACK",
    };

    t1.players[1].mana = 10;
    t1.players[1].inventory = addConsumableToInventory(
      t1.players[1].inventory!,
      "MANA_JEWEL",
      1,
    ).inventory;
    t1.players[1].pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "MANA_JEWEL",
    };

    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: t1.players,
      traps: t1.traps,
      smokeClouds: t1.smokeClouds,
    });
    expect(t2.smokeClouds).toHaveLength(0);
    expect(t2.players[0].hp).toBe(150);
    expect(t2.players[1].mana).toBeGreaterThanOrEqual(130);
    expect(t2.log.phases[1].details.some((d) => d.includes("crushed a Mana Jewel (+120 Mana)"))).toBe(
      true,
    );
    expect(t2.players[0].inventory?.consumables).toHaveLength(0);
    expect(t2.players[1].inventory?.consumables).toHaveLength(0);
  });

  it("triggers Arcane Mine (65 Magic Dmg + Root 1t) and Portable Arcane Alarm in Phase 3", () => {
    const map = createCityMap("AAAAAAAA");
    const planterPos = { x: 25, y: 20, z: 0 as const };
    const mineTile = { x: 26, y: 20, z: 0 as const };
    const alarmTile = { x: 25, y: 21, z: 0 as const };
    const runnerStart = { x: 28, y: 20, z: 0 as const };

    const owner = createTestPlayer("p1", "Kayneth", "kayneth", "artoria", planterPos);
    const runner = createTestPlayer("p2", "Waver", "waver", "gilgamesh", runnerStart);
    runner.pendingMovePath = [{ x: 27, y: 20, z: 0 }];

    const out = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [owner, runner],
      traps: [
        {
          id: "mine_1",
          ownerPlayerId: owner.playerId,
          kind: "ARCANE_MINE",
          pos: mineTile,
          revealedTo: [owner.playerId],
        },
        {
          id: "alarm_1",
          ownerPlayerId: owner.playerId,
          kind: "ARCANE_ALARM",
          pos: alarmTile,
          revealedTo: [owner.playerId],
        },
      ],
    });

    // Runner ended at x=27, adjacent to mine at x=26 (damage + Root) while alarm at (25,21) stays armed (dist 2)
    expect(out.players[1].hp).toBeLessThan(runner.hp);
    expect(out.players[1].masterStatuses.some((s) => s.kind === "ROOTED")).toBe(true);
    expect(out.traps.some((t) => t.id === "mine_1")).toBe(false);
    expect(out.traps.some((t) => t.id === "alarm_1")).toBe(true);

    // Move runner next to alarm
    out.players[1].masterStatuses = [];
    out.players[1].pendingMovePath = [
      { x: 26, y: 20, z: 0 },
      { x: 26, y: 21, z: 0 },
    ];
    const out2 = resolveCombatTurn({
      map,
      turnNumber: 6,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: out.players,
      traps: out.traps,
    });
    expect(out2.traps.some((t) => t.id === "alarm_1")).toBe(false);
    expect(out2.personalAlerts.some((a) => a.kind === "ARCANE_ALARM_TRIGGERED")).toBe(true);
  });

  it("drops equipped non-starter weapon & consumables on Master elimination and applies Church Blessing resist", () => {
    const map = createCityMap("AAAAAAAA");
    const killerPos = { x: 25, y: 20, z: 0 as const };
    const victimPos = { x: 26, y: 20, z: 0 as const };

    const blessedA = createTestPlayer("ba", "Blessed", "kirei", "artoria", killerPos);
    const attackerA = createTestPlayer("aa", "Attacker", "kiritsugu", "gilgamesh", victimPos);
    blessedA.masterStatuses.push({ kind: "CHURCH_BLESSING", turnsRemaining: 4 });
    attackerA.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: killerPos,
      targetEntityId: blessedA.publicEntityId,
    };

    const unblessed = createTestPlayer("ub", "Unblessed", "kirei", "artoria", killerPos);
    const attackerB = createTestPlayer("ab", "AttackerB", "kiritsugu", "gilgamesh", victimPos);
    attackerB.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: killerPos,
      targetEntityId: unblessed.publicEntityId,
    };

    const resBlessed = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [blessedA, attackerA],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    const resUnblessed = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [unblessed, attackerB],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    const dmgBlessed = blessedA.hp - resBlessed.players[0].hp;
    const dmgUnblessed = unblessed.hp - resUnblessed.players[0].hp;
    expect(dmgBlessed).toBeLessThan(dmgUnblessed);

    // Elimination ground loot drop
    const killer = createTestPlayer("k", "Killer", "kirei", "artoria", killerPos);
    const victim = createTestPlayer("v", "Victim", "waver", "gilgamesh", victimPos);
    victim.hp = 5;
    victim.deathstruckTokens = 0;
    victim.inventory!.equippedWeapon = "SNIPER_RIFLE";
    victim.ammo.sniperAmmo = 2;
    victim.inventory = addConsumableToInventory(victim.inventory!, "MANA_JEWEL", 2).inventory;
    killer.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: victimPos,
      targetEntityId: victim.publicEntityId,
    };
    const elimOut = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [killer, victim],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(elimOut.players[1].eliminated).toBe(true);
    expect(elimOut.groundDrops).toHaveLength(1);
    expect(elimOut.groundDrops[0].weapon).toBe("SNIPER_RIFLE");
    expect(elimOut.groundDrops[0].weaponAmmo).toBe(2);
    expect(elimOut.groundDrops[0].consumables).toEqual([{ itemId: "MANA_JEWEL", quantity: 2 }]);
    expect(SNIPER_INITIAL_AMMO).toBe(3);
  });

  it("applies Cycle & Skate Shop mobility gear movement bonuses, sprint stamina discounts, ENERGY_DRINK boost, and 50% pawn refund", () => {
    const map = createCityMap("A");
    expect(getMobilityGearMoveBonus("SKATEBOARD", "EXPLORATION")).toBe(2);
    expect(getMobilityGearMoveBonus("SKATEBOARD", "COMBAT")).toBe(1);
    expect(getMobilityGearMoveBonus("INLINE_SKATES", "EXPLORATION")).toBe(2);
    expect(getMobilityGearMoveBonus("INLINE_SKATES", "COMBAT")).toBe(2);
    expect(getMobilityGearMoveBonus("ROAD_BICYCLE", "EXPLORATION")).toBe(4);
    expect(getMobilityGearMoveBonus("ROAD_BICYCLE", "COMBAT")).toBe(1);

    expect(getMobilityGearSprintMultiplier("SKATEBOARD")).toBe(1);
    expect(getMobilityGearSprintMultiplier("INLINE_SKATES")).toBe(0.65);
    expect(getMobilityGearSprintMultiplier("ROAD_BICYCLE")).toBe(0.5);

    const baseCost = computeSprintStaminaCost(20, "EXPLORATION", 1);
    const bikeCost = computeSprintStaminaCost(20, "EXPLORATION", 0.5);
    expect(bikeCost).toBeLessThan(baseCost);

    expect(MOBILITY_GEAR_DURATION_TURNS).toBe(48);
    expect(getItemEffectivePrice("SKATEBOARD", "waver")).toBe(260);
    expect(getItemEffectivePrice("INLINE_SKATES", "waver")).toBe(380);
    expect(getItemEffectivePrice("ROAD_BICYCLE", "waver")).toBe(520);

    expect(getPawnSellValue("MOBILITY_GEAR", "SKATEBOARD")).toBe(130);
    expect(getPawnSellValue("MOBILITY_GEAR", "INLINE_SKATES")).toBe(190);
    expect(getPawnSellValue("MOBILITY_GEAR", "ROAD_BICYCLE")).toBe(260);

    // Master equipped with ROAD_BICYCLE moves +4 tiles free in Exploration (10 + 4 = 14 tiles)
    const rider = createTestPlayer("r1", "RiderMaster", "waver", "artoria", {
      x: 42,
      y: 84,
      z: 0,
    });
    rider.inventory!.equippedMobility = "ROAD_BICYCLE";
    rider.inventory!.equippedMobilityTurnsRemaining = MOBILITY_GEAR_DURATION_TURNS;
    rider.pendingMovePath = Array.from({ length: 14 }, (_, idx) => ({
      x: 43 + idx,
      y: 84,
      z: 0 as const,
    }));
    const other = createTestPlayer("o1", "Other", "kiritsugu", "gilgamesh", {
      x: 10,
      y: 10,
      z: 0,
    });

    const rideOut = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2,
      trigger: "ALL_READY",
      players: [rider, other],
      traps: [],
      rngMode: "NORMAL",
    });
    expect(rideOut.players[0].pos).toEqual({ x: 56, y: 84, z: 0 });
    expect(rideOut.players[0].sprintedLastTurn).toBe(false);
    expect(rideOut.players[0].inventory?.equippedMobilityTurnsRemaining).toBe(47);

    // Tick remaining 47 turns -> wears out cleanly back to NONE with SHOP_NOTICE alert
    let curPlayers = rideOut.players;
    let lastAlerts = rideOut.personalAlerts;
    for (let t = 2; t <= 48; t++) {
      const stepOut = resolveCombatTurn({
        map,
        turnNumber: t,
        day: 1,
        turnInDay: ((t - 1) % 24) + 1,
        trigger: "ALL_READY",
        players: curPlayers,
        traps: [],
        rngMode: "NORMAL",
      });
      curPlayers = stepOut.players;
      lastAlerts = stepOut.personalAlerts;
    }
    expect(curPlayers[0].inventory?.equippedMobility).toBe("NONE");
    expect(curPlayers[0].inventory?.equippedMobilityTurnsRemaining).toBe(0);
    expect(
      lastAlerts.some((a) => a.kind === "SHOP_NOTICE" && a.message.includes("wore out after 48 turns")),
    ).toBe(true);

    // ENERGY_DRINK restores +45 Stamina and applies SPORTS_BOOST (+2 MOV for 2t)
    const drinker = rideOut.players[0];
    drinker.stamina = 40;
    drinker.inventory = addConsumableToInventory(drinker.inventory!, "ENERGY_DRINK", 1).inventory;
    drinker.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "ENERGY_DRINK",
    };
    const drinkOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 3,
      trigger: "ALL_READY",
      players: [drinker, rideOut.players[1]],
      traps: [],
      rngMode: "NORMAL",
    });
    expect(drinkOut.players[0].stamina).toBe(100); // 40 + 45 ENERGY_DRINK + 15 base regen
    expect(
      drinkOut.players[0].masterStatuses.some(
        (s) => s.kind === "SPORTS_BOOST" && s.turnsRemaining > 0,
      ),
    ).toBe(true);
  });
});
