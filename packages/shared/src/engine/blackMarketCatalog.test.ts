import { describe, expect, it } from "vitest";
import {
  BLACK_MARKET_AMMO_ITEMS,
  BLACK_MARKET_CATALOG,
  BLACK_MARKET_MIN_WEAPONS,
  BLACK_MARKET_STOCK_SIZE,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  PISTOL_INITIAL_AMMO,
  PISTOL_MAX_AMMO,
  SNIPER_INITIAL_AMMO,
  SNIPER_MAX_AMMO,
  addConsumableToInventory,
  computeFinalDamage,
  computeHitChance,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  createEmptyInventory,
  getWeaponDefinition,
  hasLineOfSight,
  isBlackMarketItemAvailable,
  resolveCombatTurn,
  selectBlackMarketMatchStock,
  type AuthoritativeBoundedField,
  type AuthoritativeNpcState,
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
      blackKeys: masterId === "kirei" ? 3 : 0,
      pistolAmmo: PISTOL_MAX_AMMO,
      sniperAmmo: SNIPER_MAX_AMMO,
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
    yen: 1000,
    pendingMasterAction: null,
    pendingServantAction: null,
    lastMoveDistance: 0,
    sprintedLastTurn: false,
  };
}

describe("24-Item Black Market Catalog & Per-Match 6-Item Stock Rotation", () => {
  it("contains exactly 24 unique contraband items (8 Weapons + 16 Consumables, 0 Ammo items)", () => {
    expect(BLACK_MARKET_CATALOG).toHaveLength(24);
    const ids = new Set(BLACK_MARKET_CATALOG.map((i) => i.id));
    expect(ids.size).toBe(24);

    const weapons = BLACK_MARKET_CATALOG.filter((i) => i.category === "WEAPON");
    const consumables = BLACK_MARKET_CATALOG.filter((i) => i.category === "CONSUMABLE");
    const ammoInPool = BLACK_MARKET_CATALOG.filter((i) => i.category === "AMMO");
    expect(weapons).toHaveLength(8);
    expect(consumables).toHaveLength(16);
    expect(ammoInPool).toHaveLength(0);
    expect(BLACK_MARKET_AMMO_ITEMS).toHaveLength(5);
  });

  it("selects 6 distinct items per match with >= 2 weapons, excludes ammo from cap, and always allows ammo refills", () => {
    const weaponIds = new Set(
      BLACK_MARKET_CATALOG.filter((i) => i.category === "WEAPON").map((i) => i.id),
    );
    const ammoIds = new Set(BLACK_MARKET_AMMO_ITEMS.map((i) => i.id));
    const distinctSnapshots = new Set<string>();

    for (let trial = 0; trial < 200; trial++) {
      const stock = selectBlackMarketMatchStock();
      expect(stock).toHaveLength(BLACK_MARKET_STOCK_SIZE);
      expect(new Set(stock).size).toBe(BLACK_MARKET_STOCK_SIZE);

      let weaponsCount = 0;
      for (const id of stock) {
        expect(ammoIds.has(id)).toBe(false);
        if (weaponIds.has(id)) weaponsCount += 1;
      }
      expect(weaponsCount).toBeGreaterThanOrEqual(BLACK_MARKET_MIN_WEAPONS);

      for (const ammoItem of BLACK_MARKET_AMMO_ITEMS) {
        expect(isBlackMarketItemAvailable(ammoItem.id, stock)).toBe(true);
      }
      const missingItem = BLACK_MARKET_CATALOG.find((i) => !stock.includes(i.id));
      expect(missingItem).toBeDefined();
      expect(isBlackMarketItemAvailable(missingItem!.id, stock)).toBe(false);

      distinctSnapshots.add(stock.join(","));
    }
    expect(distinctSnapshots.size).toBeGreaterThan(20);
  });

  it("verifies Weapons #1–#8 work exactly as described", () => {
    const map = createCityMap("AAAAAAAA");
    const streetA = { x: 25, y: 20, z: 0 as const };
    const streetAdj = { x: 26, y: 20, z: 0 as const };
    const streetFar4 = { x: 29, y: 20, z: 0 as const };
    const streetFar6 = { x: 31, y: 20, z: 0 as const };

    // #1 Tactical Pistol: Range 5, 40 dmg, consumes 1 pistolAmmo
    const p1 = createTestPlayer("p1", "Shooter", "kiritsugu", "artoria", streetA);
    const t1 = createTestPlayer("t1", "Target", "tokiomi", "gilgamesh", streetFar4);
    p1.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    p1.ammo.pistolAmmo = PISTOL_INITIAL_AMMO;
    p1.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetFar4,
      targetEntityId: t1.publicEntityId,
    };
    const r1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p1, t1],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r1.players[0].ammo.pistolAmmo).toBe(PISTOL_INITIAL_AMMO - 1);
    expect(r1.players[1].hp).toBeLessThan(t1.hp);

    // #2 Sniper Rifle: Range 8 (+2t Rooftop), 60 dmg, consumes 1 sniperAmmo
    const sRoof = { x: 8, y: 8, z: 2 as const };
    const sTarget = { x: 18, y: 8, z: 0 as const }; // 10 tiles away on Street (only reachable with +2t Rooftop!)
    const p2 = createTestPlayer("p2", "Sniper", "kiritsugu", "artoria", sRoof);
    const t2 = createTestPlayer("t2", "Victim", "waver", "gilgamesh", sTarget);
    p2.inventory!.equippedWeapon = "SNIPER_RIFLE";
    p2.ammo.sniperAmmo = SNIPER_INITIAL_AMMO;
    expect(getWeaponDefinition("SNIPER_RIFLE").rooftopRangeBonus).toBe(true);
    p2.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: sTarget,
      targetEntityId: t2.publicEntityId,
    };
    const r2 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p2, t2],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r2.players[0].ammo.sniperAmmo).toBe(SNIPER_INITIAL_AMMO - 1);
    expect(r2.players[1].hp).toBeLessThan(t2.hp);

    // #3 Anti-Servant Runic Dagger: Range 1, 100% vs Servants, no ammo
    const p3 = createTestPlayer("p3", "Kirei", "kirei", "artoria", streetA);
    const t3 = createTestPlayer("t3", "Rival", "waver", "gilgamesh", streetFar4, streetAdj, true);
    p3.inventory!.equippedWeapon = "RUNIC_DAGGER";
    p3.ammo.pistolAmmo = 0;
    p3.ammo.sniperAmmo = 0;
    p3.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetAdj,
      targetEntityId: t3.publicServantId,
    };
    const r3 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p3, t3],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(r3.players[1].servantHp).toBeLessThan(t3.servantHp);

    // #4 Sawed-Off Shotgun: Range 2, 62 dmg, knocks target back 1 tile & consumes pistolAmmo
    const p4 = createTestPlayer("p4", "Shotgun", "kiritsugu", "artoria", streetA);
    const t4 = createTestPlayer("t4", "Brawler", "waver", "gilgamesh", streetAdj);
    p4.inventory!.equippedWeapon = "SAWED_OFF_SHOTGUN";
    p4.ammo.pistolAmmo = 6;
    p4.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetAdj,
      targetEntityId: t4.publicEntityId,
    };
    const r4 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p4, t4],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r4.players[0].ammo.pistolAmmo).toBe(5);
    expect(r4.players[1].hp).toBeLessThan(t4.hp);
    expect(r4.players[1].pos).toEqual({ x: 27, y: 20, z: 0 });

    // #5 Suppressed Pistol: Range 4, 34 dmg, no +30% witness intel leak & never triggers Church Daytime Penalty
    const p5 = createTestPlayer("p5", "SMG", "kiritsugu", "artoria", streetA);
    const t5 = createTestPlayer("t5", "Target5", "tokiomi", "gilgamesh", { x: 28, y: 20, z: 0 });
    const witness = createTestPlayer("w5", "Witness", "waver", "iskandar", { x: 27, y: 21, z: 0 });
    p5.inventory!.equippedWeapon = "SUPPRESSED_PISTOL";
    p5.ammo.pistolAmmo = 8;
    p5.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: t5.pos,
      targetEntityId: t5.publicEntityId,
    };
    const r5 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 2, // Daytime!
      trigger: "ALL_READY",
      players: [p5, t5, witness],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r5.players[0].ammo.pistolAmmo).toBe(7);
    expect(r5.players[1].hp).toBeLessThan(t5.hp);
    expect(r5.daytimeBreaches).toHaveLength(0);
    const witnessDeltaOnShooter = r5.notebookDeltas.find(
      (d) => d.viewerPlayerId === "w5" && d.targetPlayerId === "p5",
    );
    expect(witnessDeltaOnShooter?.masterDelta ?? 0).toBe(0);

    // #5b Daytime Penalty scope:
    // - Combat in Daytime triggers Secrecy Breach ONLY if >= 1 active Daytime civilian NPC has LOS
    // - All combat types (Master vs Master, Master vs Servant, Servant vs Servant) count when witnessed
    // - No civilian witness OR using Suppressed Pistol (noDayPenalty) -> NO Daytime Penalty
    const streetWitnessPos = streetAdj;
    const witnessCivilian: AuthoritativeNpcState = {
      npcId: "npc_witness_1",
      publicEntityId: "civ_npc_witness_1",
      appearanceId: "civ_01",
      fullName: "Daytime Bystander",
      homeSectorId: 1,
      nightShift: false,
      pos: streetWitnessPos,
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1,
      lastMoveDistance: 0,
      alive: true,
    };

    const mmAtkNoNpc = createTestPlayer("mm0", "MM_Iso", "kiritsugu", "artoria", streetA);
    const mmDefNoNpc = createTestPlayer("mm0d", "MM_DefIso", "tokiomi", "gilgamesh", streetFar4);
    mmAtkNoNpc.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    mmAtkNoNpc.ammo.pistolAmmo = 8;
    mmAtkNoNpc.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetFar4,
      targetEntityId: mmDefNoNpc.publicEntityId,
    };
    const mmNoNpcOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2, // DAY, no civilian witnesses in LOS
      trigger: "ALL_READY",
      players: [mmAtkNoNpc, mmDefNoNpc],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(mmNoNpcOut.daytimeBreaches).toHaveLength(0);

    const mmAtk = createTestPlayer("mm1", "MM_Atk", "kiritsugu", "artoria", streetA);
    const mmDef = createTestPlayer("mm2", "MM_Def", "tokiomi", "gilgamesh", streetFar4);
    mmAtk.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    mmAtk.ammo.pistolAmmo = 8;
    mmAtk.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetFar4,
      targetEntityId: mmDef.publicEntityId,
    };
    const mmOut = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 2, // DAY with active civilian witness in LOS
      trigger: "ALL_READY",
      players: [mmAtk, mmDef],
      npcs: [{ ...witnessCivilian, pos: { ...streetWitnessPos } }],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(mmOut.daytimeBreaches).toHaveLength(1);
    expect(mmOut.daytimeBreaches[0].offenderPlayerId).toBe("mm1");

    const msAtkLoud = createTestPlayer("ms1", "MS_Loud", "kiritsugu", "artoria", streetA);
    const msDefLoud = createTestPlayer("ms2", "MS_Def", "tokiomi", "gilgamesh", streetFar4, streetAdj, true);
    msAtkLoud.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    msAtkLoud.ammo.pistolAmmo = 8;
    msAtkLoud.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetAdj,
      targetEntityId: msDefLoud.publicServantId,
    };
    const msLoudOut = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 2, // DAY
      trigger: "ALL_READY",
      players: [msAtkLoud, msDefLoud],
      npcs: [{ ...witnessCivilian, pos: { ...streetFar4 } }],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(msLoudOut.daytimeBreaches).toHaveLength(1);
    expect(msLoudOut.daytimeBreaches[0].offenderPlayerId).toBe("ms1");

    const msAtkSilenced = createTestPlayer("ms3", "MS_Suppressed", "kiritsugu", "artoria", streetA);
    const msDefSilenced = createTestPlayer("ms4", "MS_Def2", "tokiomi", "gilgamesh", streetFar4, streetAdj, true);
    msAtkSilenced.inventory!.equippedWeapon = "SUPPRESSED_PISTOL";
    msAtkSilenced.ammo.pistolAmmo = 8;
    msAtkSilenced.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetAdj,
      targetEntityId: msDefSilenced.publicServantId,
    };
    const msSilencedOut = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 2, // DAY, witnessed by civilian, but Suppressed Pistol suppresses penalty
      trigger: "ALL_READY",
      players: [msAtkSilenced, msDefSilenced],
      npcs: [{ ...witnessCivilian, pos: { ...streetFar4 } }],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(msSilencedOut.daytimeBreaches).toHaveLength(0);

    const ssAtk = createTestPlayer("ss1", "SS_Atk", "waver", "artoria", streetA, streetA, true);
    const ssDef = createTestPlayer("ss2", "SS_Def", "tokiomi", "gilgamesh", streetFar4, streetAdj, true);
    ssAtk.pendingServantAction = {
      actor: "SERVANT",
      slot: "BASIC",
      targetTile: streetAdj,
      targetEntityId: ssDef.publicServantId,
    };
    const ssOut = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 2, // DAY, witnessed by civilian
      trigger: "ALL_READY",
      players: [ssAtk, ssDef],
      npcs: [{ ...witnessCivilian, pos: { ...streetFar4 } }],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(ssOut.daytimeBreaches).toHaveLength(1);
    expect(ssOut.daytimeBreaches[0].offenderPlayerId).toBe("ss1");

    // #6 Anti-Materiel Rifle: bypasses Magic Shield & deals 2.5x dmg vs Bounded Fields
    const p6 = createTestPlayer("p6", "AMR", "kiritsugu", "artoria", streetA);
    const t6 = createTestPlayer("t6", "Shielded", "kayneth", "diarmuid", streetFar6);
    t6.shield = 200;
    p6.inventory!.equippedWeapon = "ANTI_MATERIEL_RIFLE";
    p6.ammo.sniperAmmo = 2;
    p6.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetFar6,
      targetEntityId: t6.publicEntityId,
    };
    const r6 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p6, t6],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r6.players[0].ammo.sniperAmmo).toBe(1);
    expect(r6.players[1].shield).toBe(200);
    expect(r6.players[1].hp).toBeLessThan(t6.hp);

    // #6b Anti-Materiel Rifle also deals 75% vs Servants and 2.5x (188 dmg) vs revealed Bounded Fields
    expect(getWeaponDefinition("ANTI_MATERIEL_RIFLE").entityMultVsServant).toBe(0.75);
    const amrBld = map.buildings.find((b) => b.isEmptyForBase && !b.isLockedPreset)!;
    const amrDoor = amrBld.doors[0];
    const amrShooterPos = [
      { x: amrDoor.x + 2, y: amrDoor.y, z: 0 as const },
      { x: amrDoor.x - 2, y: amrDoor.y, z: 0 as const },
      { x: amrDoor.x, y: amrDoor.y + 2, z: 0 as const },
      { x: amrDoor.x, y: amrDoor.y - 2, z: 0 as const },
    ].find(
      (c) =>
        (c.x < amrBld.x ||
          c.x >= amrBld.x + amrBld.width ||
          c.y < amrBld.y ||
          c.y >= amrBld.y + amrBld.height) &&
        c.x >= 0 &&
        c.y >= 0,
    )!;
    const amrShooter = createTestPlayer("p6b", "AMR2", "kiritsugu", "artoria", amrShooterPos);
    const amrOwner = createTestPlayer("o6b", "BaseOwner", "waver", "iskandar", {
      x: amrBld.x + 2,
      y: amrBld.y + 2,
      z: 0,
    });
    amrShooter.inventory!.equippedWeapon = "ANTI_MATERIEL_RIFLE";
    amrShooter.ammo.sniperAmmo = 2;
    const amrField: AuthoritativeBoundedField = {
      id: "bf_amr",
      publicFieldId: "bf_pub_amr",
      ownerPlayerId: "o6b",
      buildingId: amrBld.id,
      sectorId: amrBld.sectorId ?? 1,
      level: 2,
      hp: 400,
      hpMax: 400,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    amrShooter.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: { x: amrDoor.x, y: amrDoor.y, z: 0 },
      targetEntityId: amrField.publicFieldId,
    };
    const r6b = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [amrShooter, amrOwner],
      traps: [],
      boundedFields: [amrField],
      notebookByViewer: new Map([
        [
          "p6b",
          new Map([
            [
              "o6b",
              {
                masterPts: 0,
                servantPts: 0,
                basePts: 800,
                servantIdentified: false,
              },
            ],
          ]),
        ],
      ]),
      rngMode: "FORCE_HIT",
    });
    expect(r6b.boundedFields[0].hp).toBe(400 - Math.round(75 * 2.5));

    const p6s = createTestPlayer("p6s", "AMRServ", "kiritsugu", "artoria", streetA);
    const t6s = createTestPlayer("t6s", "ServTarget", "waver", "gilgamesh", streetFar4, streetAdj, true);
    p6s.inventory!.equippedWeapon = "ANTI_MATERIEL_RIFLE";
    p6s.ammo.sniperAmmo = 2;
    p6s.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetAdj,
      targetEntityId: t6s.publicServantId,
    };
    const r6s = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p6s, t6s],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r6s.players[1].servantHp).toBeLessThan(t6s.servantHp);

    // #7 Tranquilizer Rifle: inflicts ROOTED 2t + SILENCED 2t on hit Master
    const p7 = createTestPlayer("p7", "Tranq", "kiritsugu", "artoria", streetA);
    const t7 = createTestPlayer("t7", "SleeperTarget", "tokiomi", "gilgamesh", streetFar4);
    p7.inventory!.equippedWeapon = "TRANQUILIZER_RIFLE";
    p7.ammo.sniperAmmo = 3;
    p7.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetFar4,
      targetEntityId: t7.publicEntityId,
    };
    const r7 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p7, t7],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r7.players[0].ammo.sniperAmmo).toBe(2);
    expect(r7.players[1].masterStatuses.some((s) => s.kind === "ROOTED")).toBe(true);
    expect(r7.players[1].masterStatuses.some((s) => s.kind === "SILENCED")).toBe(true);

    // #8 Stun Shock Baton: inflicts SILENCED 2t & drains 45 Mana without ammo
    const p8 = createTestPlayer("p8", "Baton", "kirei", "artoria", streetA);
    const t8 = createTestPlayer("t8", "Mage", "tokiomi", "gilgamesh", streetAdj);
    p8.inventory!.equippedWeapon = "SHOCK_BATON";
    p8.ammo.pistolAmmo = 0;
    p8.ammo.sniperAmmo = 0;
    p8.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: streetAdj,
      targetEntityId: t8.publicEntityId,
    };
    const r8 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p8, t8],
      traps: [],
      rngMode: "FORCE_HIT",
    });
    expect(r8.players[1].masterStatuses.some((s) => s.kind === "SILENCED")).toBe(true);
    expect(r8.players[1].mana).toBe(t8.mana - 45);
  });

  it("verifies Offensive, Trap & Tactical Consumables (#9–#14 & #22)", () => {
    const map = createCityMap("AAAAAAAA");
    const posA = { x: 25, y: 20, z: 0 as const };
    const posB = { x: 28, y: 20, z: 0 as const };

    // #9 Arcane Mine (65 Magic Dmg + Rooted)
    const owner9 = createTestPlayer("o9", "Owner", "waver", "artoria", posA);
    const victim9 = createTestPlayer("v9", "Runner", "tokiomi", "gilgamesh", { x: 28, y: 20, z: 0 });
    owner9.inventory = addConsumableToInventory(owner9.inventory!, "ARCANE_MINE", 1).inventory;
    owner9.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "ARCANE_MINE",
      targetTile: { x: 26, y: 20, z: 0 },
    };
    victim9.pendingMovePath = [{ x: 27, y: 20, z: 0 }];
    const r9 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [owner9, victim9],
      traps: [],
    });
    expect(r9.players[1].hp).toBeLessThan(victim9.hp);
    expect(r9.players[1].masterStatuses.some((s) => s.kind === "ROOTED")).toBe(true);

    // #10 Smoke Grenade (blocks 3x3 LOS in Phase 1)
    const p10 = createTestPlayer("p10", "Smoker", "kiritsugu", "artoria", posA);
    p10.inventory = addConsumableToInventory(p10.inventory!, "SMOKE_GRENADE", 1).inventory;
    p10.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "SMOKE_GRENADE",
      targetTile: { x: 27, y: 20, z: 0 },
    };
    const r10 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p10],
      traps: [],
    });
    expect(r10.smokeClouds).toHaveLength(1);
    expect(hasLineOfSight(map, posA, posB, undefined, new Set(["27,20,0"])).visible).toBe(false);

    // #11 Frag Grenade (55 Physical AoE dmg in 3x3)
    const p11 = createTestPlayer("p11", "Grenadier", "waver", "artoria", posA);
    const t11 = createTestPlayer("t11", "Target11", "tokiomi", "gilgamesh", posB);
    p11.inventory = addConsumableToInventory(p11.inventory!, "FRAG_GRENADE", 1).inventory;
    p11.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "FRAG_GRENADE",
      targetTile: posB,
    };
    const r11 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p11, t11],
      traps: [],
    });
    expect(r11.players[1].hp).toBeLessThan(t11.hp);

    // #12 Flashbang Grenade (Phase 1 inflicts BLINDED -30% Hit 2t)
    const p12 = createTestPlayer("p12", "Flash", "waver", "artoria", posA);
    const t12 = createTestPlayer("t12", "Target12", "tokiomi", "gilgamesh", posB);
    p12.inventory = addConsumableToInventory(p12.inventory!, "FLASHBANG_GRENADE", 1).inventory;
    p12.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "FLASHBANG_GRENADE",
      targetTile: posB,
    };
    const r12 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p12, t12],
      traps: [],
    });
    expect(r12.players[1].masterStatuses.some((s) => s.kind === "BLINDED")).toBe(true);
    // Verify BLINDED lowers live Phase 4 hitPct by exactly 30
    const clearAttacker = createTestPlayer("ca12", "ClearShot", "kiritsugu", "artoria", posA);
    const blindAttacker = createTestPlayer("ba12", "BlindShot", "kiritsugu", "artoria", posA);
    blindAttacker.masterStatuses = [{ kind: "BLINDED", turnsRemaining: 2 }];
    const dummy12a = createTestPlayer("d12a", "DummyA", "waver", "gilgamesh", posB);
    const dummy12b = createTestPlayer("d12b", "DummyB", "waver", "gilgamesh", posB);
    clearAttacker.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    blindAttacker.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    clearAttacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posB,
      targetEntityId: dummy12a.publicEntityId,
    };
    blindAttacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posB,
      targetEntityId: dummy12b.publicEntityId,
    };
    const r12Clear = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [clearAttacker, dummy12a],
      traps: [],
      rngMode: "FORCE_MISS",
    });
    const r12Blind = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [blindAttacker, dummy12b],
      traps: [],
      rngMode: "FORCE_MISS",
    });
    const clearHitPct = r12Clear.events.find((e) => e.kind === "ATTACK_MISS")?.hitPct ?? 0;
    const blindHitPct = r12Blind.events.find((e) => e.kind === "ATTACK_MISS")?.hitPct ?? 0;
    expect(clearHitPct - blindHitPct).toBe(30);

    // #13 EMP Jammer (Phase 1 Silences 2t, drains 60 Mana & destroys enemy traps in 3x3)
    const p13 = createTestPlayer("p13", "Hacker", "waver", "artoria", posA);
    const t13 = createTestPlayer("t13", "Target13", "tokiomi", "gilgamesh", posB);
    p13.inventory = addConsumableToInventory(p13.inventory!, "EMP_JAMMER", 1).inventory;
    p13.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "EMP_JAMMER",
      targetTile: posB,
    };
    const r13 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p13, t13],
      traps: [
        {
          id: "enemy_trap",
          ownerPlayerId: "t13",
          kind: "ARCANE_MINE",
          pos: { x: 28, y: 21, z: 0 },
          revealedTo: ["t13"],
        },
      ],
    });
    expect(r13.players[1].masterStatuses.some((s) => s.kind === "SILENCED")).toBe(true);
    expect(r13.players[1].mana).toBe(t13.mana - 60);
    expect(r13.traps).toHaveLength(0);

    // #14 Thermite Breaching Charge (240 dmg to overlapping revealed Bounded Field)
    const emptyBld = map.buildings.find((b) => b.isEmptyForBase && !b.isLockedPreset)!;
    const door = emptyBld.doors[0];
    const outsideDoor = [
      { x: door.x + 1, y: door.y, z: 0 as const },
      { x: door.x - 1, y: door.y, z: 0 as const },
      { x: door.x, y: door.y + 1, z: 0 as const },
      { x: door.x, y: door.y - 1, z: 0 as const },
    ].find(
      (c) =>
        c.x < emptyBld.x ||
        c.x >= emptyBld.x + emptyBld.width ||
        c.y < emptyBld.y ||
        c.y >= emptyBld.y + emptyBld.height,
    )!;
    const breacher = createTestPlayer("br1", "Breacher", "kiritsugu", "artoria", outsideDoor);
    const bfOwner = createTestPlayer("bfo", "Builder", "waver", "iskandar", {
      x: emptyBld.x + 2,
      y: emptyBld.y + 2,
      z: 0,
    });
    const field14: AuthoritativeBoundedField = {
      id: "bf_14",
      publicFieldId: "bf_pub_14",
      ownerPlayerId: "bfo",
      buildingId: emptyBld.id,
      sectorId: emptyBld.sectorId ?? 1,
      level: 2,
      hp: 400,
      hpMax: 400,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    breacher.inventory = addConsumableToInventory(breacher.inventory!, "BREACHING_CHARGE", 1).inventory;
    breacher.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "BREACHING_CHARGE",
      targetTile: { x: door.x, y: door.y, z: 0 },
    };
    const nbMap = new Map([
      [
        "br1",
        new Map([
          [
            "bfo",
            {
              masterPts: 0,
              servantPts: 0,
              basePts: 800,
              servantIdentified: false,
            },
          ],
        ]),
      ],
    ]);
    const r14 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [breacher, bfOwner],
      traps: [],
      boundedFields: [field14],
      notebookByViewer: nbMap,
    });
    expect(r14.boundedFields[0].hp).toBe(160);

    // #14b Breaching Charge without a revealed Bounded Field deals 70 Physical AoE dmg in 3x3
    const b14b = createTestPlayer("br1b", "BreacherB", "waver", "artoria", posA);
    const v14b = createTestPlayer("v14b", "AdjEnemy", "tokiomi", "gilgamesh", {
      x: 26,
      y: 20,
      z: 0,
    });
    b14b.inventory = addConsumableToInventory(b14b.inventory!, "BREACHING_CHARGE", 1).inventory;
    b14b.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "BREACHING_CHARGE",
      targetTile: { x: 26, y: 20, z: 0 },
    };
    const r14b = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [b14b, v14b],
      traps: [],
    });
    const tokiomiEndRed = computeMasterDerived(
      FATE_ZERO_MASTERS.find((m) => m.id === "tokiomi")!.stats,
      FATE_ZERO_MASTERS.find((m) => m.id === "tokiomi")!.passiveFlags,
    ).endDamageReduction;
    expect(v14b.hp - r14b.players[1].hp).toBe(
      computeFinalDamage({
        rawDamage: 70,
        critMult: 1,
        entityMult: 1,
        targetEndReductionPct: tokiomiEndRed,
      }),
    );

    // #22 Venom Caltrops (triggers in Phase 3 for 30 dmg + Rooted 2t + Poisoned 3t @ 20/turn)
    const p22 = createTestPlayer("p22", "Trapper", "kirei", "artoria", posA);
    const t22 = createTestPlayer("t22", "Victim22", "tokiomi", "gilgamesh", { x: 28, y: 20, z: 0 });
    p22.inventory = addConsumableToInventory(p22.inventory!, "VENOM_CALTROPS", 1).inventory;
    p22.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "VENOM_CALTROPS",
      targetTile: { x: 26, y: 20, z: 0 },
    };
    t22.pendingMovePath = [{ x: 27, y: 20, z: 0 }];
    const r22 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p22, t22],
      traps: [],
    });
    expect(r22.players[1].masterStatuses.some((s) => s.kind === "ROOTED")).toBe(true);
    expect(r22.players[1].masterStatuses.some((s) => s.kind === "POISONED")).toBe(true);
    const hpAfterT1 = r22.players[1].hp;
    expect(hpAfterT1).toBeLessThan(t22.hp - 20);
    // Advance Turn 2 & Turn 3 -> 20 true poison dmg per turn, then expires on Turn 4
    const r22T2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: r22.players,
      traps: [],
    });
    expect(r22T2.players[1].hp).toBe(hpAfterT1 - 20);
    const r22T3 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: r22T2.players,
      traps: [],
    });
    expect(r22T3.players[1].hp).toBe(hpAfterT1 - 40);
    expect(r22T3.players[1].masterStatuses.some((s) => s.kind === "POISONED")).toBe(false);
    const r22T4 = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: r22T3.players,
      traps: [],
    });
    expect(r22T4.players[1].hp).toBe(hpAfterT1 - 40);
  });

  it("verifies Support, Stealth & Utility Consumables (#15–#21, #23–#24)", () => {
    const map = createCityMap("AAAAAAAA");
    const posA = { x: 25, y: 20, z: 0 as const };
    const posB = { x: 27, y: 20, z: 0 as const };

    // #15 Adrenaline Syringe: +60 Stamina + +3 free MOV (Combat base 5 -> 8 steps without sprinting!)
    const p15 = createTestPlayer("p15", "Runner", "waver", "artoria", { x: 25, y: 20, z: 0 });
    p15.movementMode = "COMBAT";
    p15.stamina = 40;
    p15.inventory = addConsumableToInventory(p15.inventory!, "ADRENALINE_SYRINGE", 1).inventory;
    p15.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "ADRENALINE_SYRINGE" };
    p15.pendingMovePath = Array.from({ length: 8 }, (_, idx) => ({
      x: 26 + idx,
      y: 20,
      z: 0 as const,
    }));
    const r15 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p15],
      traps: [],
    });
    expect(r15.players[0].pos).toEqual({ x: 33, y: 20, z: 0 });
    expect(r15.players[0].lastMoveDistance).toBe(8);
    expect(r15.players[0].stamina).toBe(115);
    expect(r15.players[0].masterStatuses.some((s) => s.kind === "ADRENALINE_RUSH")).toBe(true);

    // #16 Combat Medkit: +110 HP + cleanses Rooted, Silenced, Blinded, Poisoned
    const p16 = createTestPlayer("p16", "Medic", "kirei", "artoria", posA);
    p16.hp = 100;
    p16.masterStatuses = [
      { kind: "ROOTED", turnsRemaining: 2 },
      { kind: "SILENCED", turnsRemaining: 2 },
      { kind: "BLINDED", turnsRemaining: 2 },
      { kind: "POISONED", turnsRemaining: 2 },
    ];
    p16.inventory = addConsumableToInventory(p16.inventory!, "COMBAT_MEDKIT", 1).inventory;
    p16.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "COMBAT_MEDKIT" };
    const r16 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p16],
      traps: [],
    });
    expect(r16.players[0].hp).toBe(210);
    expect(r16.players[0].masterStatuses).toHaveLength(0);

    // #17 Kevlar Vest (+80 Shield) & #18 Mystic Aegis Charm (+25% Damage Resist 3t)
    const p17 = createTestPlayer("p17", "Tank", "kirei", "artoria", posA);
    p17.inventory = addConsumableToInventory(p17.inventory!, "KEVLAR_VEST", 1).inventory;
    p17.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "KEVLAR_VEST" };
    const r17 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p17],
      traps: [],
    });
    expect(r17.players[0].shield).toBe(80);

    const p18 = createTestPlayer("p18", "Aegis", "kirei", "artoria", posA);
    p18.inventory = addConsumableToInventory(p18.inventory!, "MYSTIC_AEGIS_CHARM", 1).inventory;
    p18.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "MYSTIC_AEGIS_CHARM" };
    const attacker18 = createTestPlayer("a18", "Attacker", "tokiomi", "gilgamesh", posB);
    attacker18.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    attacker18.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posA,
      targetEntityId: p18.publicEntityId,
    };
    const r18 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p18, attacker18],
      traps: [],
      rngMode: "FORCE_HIT",
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(r18.players[0].masterStatuses.some((s) => s.kind === "AEGIS_WARD")).toBe(true);
    const dmgWithAegis = p18.hp - r18.players[0].hp;
    const expectedWithoutAegis = computeFinalDamage({
      rawDamage: 40,
      critMult: 1,
      entityMult: 1,
      targetEndReductionPct: computeMasterDerived(
        FATE_ZERO_MASTERS.find((m) => m.id === "kirei")!.stats,
        FATE_ZERO_MASTERS.find((m) => m.id === "kirei")!.passiveFlags,
      ).endDamageReduction,
      otherReductionsPct: 0,
    });
    expect(dmgWithAegis).toBeLessThan(expectedWithoutAegis);

    // #19 Servant Ether Vial (+180 Servant HP & +180 Servant Mana)
    const p19 = createTestPlayer("p19", "Master19", "waver", "artoria", posA);
    p19.servantHp = 200;
    p19.servantMana = 100;
    p19.inventory = addConsumableToInventory(p19.inventory!, "SERVANT_ETHER_VIAL", 1).inventory;
    p19.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "SERVANT_ETHER_VIAL" };
    const r19 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p19],
      traps: [],
    });
    expect(r19.players[0].servantHp).toBe(380);
    expect(r19.players[0].servantMana).toBe(280);

    // #20 Overclock Elixir (-2t cooldowns, +75 Mana, -20 HP recoil min 1 HP)
    const p20 = createTestPlayer("p20", "Caster", "waver", "artoria", posA);
    p20.mana = 50;
    p20.hp = 100;
    p20.masterCooldowns = { SKILL_1: 3 };
    p20.servantCooldowns = { SKILL_2: 2 };
    p20.inventory = addConsumableToInventory(p20.inventory!, "OVERCLOCK_ELIXIR", 1).inventory;
    p20.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "OVERCLOCK_ELIXIR" };
    const r20 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p20],
      traps: [],
    });
    // Phase 2 -2t reduces SKILL_1 from 3 -> 1, then end-of-turn tick decrements 1 -> 0 (deleted)
    expect(r20.players[0].masterCooldowns["SKILL_1"]).toBeUndefined();
    expect(r20.players[0].servantCooldowns["SKILL_2"]).toBeUndefined();
    expect(r20.players[0].mana).toBe(125);
    expect(r20.players[0].hp).toBe(80);

    // #21 Optical Cloak (Phase 1: no Master footprints in Phase 3 + blocks Investigate People Master gain)
    const p21 = createTestPlayer("p21", "Ghost", "tokiomi", "artoria", { x: 24, y: 20, z: 0 });
    const spy21 = createTestPlayer("s21", "Spy", "waver", "gilgamesh", { x: 26, y: 20, z: 0 });
    p21.inventory = addConsumableToInventory(p21.inventory!, "OPTICAL_CLOAK", 1).inventory;
    p21.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "OPTICAL_CLOAK" };
    p21.pendingMovePath = [{ x: 25, y: 20, z: 0 }];
    spy21.pendingMasterAction = { actor: "MASTER", slot: "INVESTIGATE_PEOPLE" };
    const r21 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p21, spy21],
      traps: [],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(r21.footprints.some((f) => f.ownerPlayerId === "p21")).toBe(false);
    expect(
      r21.notebookDeltas.find((d) => d.viewerPlayerId === "s21" && d.targetPlayerId === "p21")
        ?.masterDelta ?? 0,
    ).toBe(0);
    // Verify Optical Cloak +20% Master Dodge lowers attacker hitPct by 20
    const atkUncloaked = createTestPlayer("au21", "Atk", "kiritsugu", "artoria", posA);
    const atkCloaked = createTestPlayer("ac21", "Atk2", "kiritsugu", "artoria", posA);
    const defUncloaked = createTestPlayer("du21", "DefU", "tokiomi", "gilgamesh", posB);
    const defCloaked = createTestPlayer("dc21", "DefC", "tokiomi", "gilgamesh", posB);
    defCloaked.masterStatuses = [{ kind: "OPTICAL_CLOAK", turnsRemaining: 2 }];
    atkUncloaked.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    atkCloaked.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    atkUncloaked.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posB,
      targetEntityId: defUncloaked.publicEntityId,
    };
    atkCloaked.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posB,
      targetEntityId: defCloaked.publicEntityId,
    };
    const r21UncloakedHit =
      resolveCombatTurn({
        map,
        turnNumber: 1,
        day: 1,
        turnInDay: 12,
        trigger: "ALL_READY",
        players: [atkUncloaked, defUncloaked],
        traps: [],
        rngMode: "FORCE_MISS",
      }).events.find((e) => e.kind === "ATTACK_MISS")?.hitPct ?? 0;
    const r21CloakedHit =
      resolveCombatTurn({
        map,
        turnNumber: 1,
        day: 1,
        turnInDay: 12,
        trigger: "ALL_READY",
        players: [atkCloaked, defCloaked],
        traps: [],
        rngMode: "FORCE_MISS",
      }).events.find((e) => e.kind === "ATTACK_MISS")?.hitPct ?? 0;
    expect(r21UncloakedHit - r21CloakedHit).toBe(20);

    // #23 Thermal Goggles (sets THERMAL_VISION 3t, reveals footprints & traps in LOS, +15% Hit)
    const p23 = createTestPlayer("p23", "Scout", "waver", "artoria", posA);
    p23.inventory = addConsumableToInventory(p23.inventory!, "THERMAL_GOGGLES", 1).inventory;
    p23.pendingMasterAction = { actor: "MASTER", slot: "USE_ITEM", itemId: "THERMAL_GOGGLES" };
    const r23 = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 4, // Daytime!
      trigger: "ALL_READY",
      players: [p23],
      traps: [
        {
          id: "hidden_mine",
          ownerPlayerId: "enemy",
          kind: "ARCANE_MINE",
          pos: { x: 27, y: 20, z: 0 },
          revealedTo: ["enemy"],
        },
      ],
    });
    expect(r23.players[0].masterStatuses.some((s) => s.kind === "THERMAL_VISION")).toBe(true);
    expect(r23.players[0].footprintsRevealedUntilTurn).toBeGreaterThanOrEqual(8);
    expect(r23.traps[0].revealedTo).toContain("p23");
    // Verify Thermal Vision +15% Master Hit in Phase 4 combat
    const thBaseAtk = createTestPlayer("tba", "BaseAtk", "tokiomi", "artoria", posA);
    const thVisAtk = createTestPlayer("tva", "VisAtk", "tokiomi", "artoria", posA);
    thVisAtk.masterStatuses = [{ kind: "THERMAL_VISION", turnsRemaining: 3 }];
    const thDef1 = createTestPlayer("td1", "Def1", "kirei", "gilgamesh", posB);
    const thDef2 = createTestPlayer("td2", "Def2", "kirei", "gilgamesh", posB);
    thBaseAtk.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    thVisAtk.inventory!.equippedWeapon = "TACTICAL_PISTOL";
    thBaseAtk.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posB,
      targetEntityId: thDef1.publicEntityId,
    };
    thVisAtk.pendingMasterAction = {
      actor: "MASTER",
      slot: "BASIC",
      targetTile: posB,
      targetEntityId: thDef2.publicEntityId,
    };
    const r23BaseHit =
      resolveCombatTurn({
        map,
        turnNumber: 1,
        day: 1,
        turnInDay: 12,
        trigger: "ALL_READY",
        players: [thBaseAtk, thDef1],
        traps: [],
        rngMode: "FORCE_MISS",
      }).events.find((e) => e.kind === "ATTACK_MISS")?.hitPct ?? 0;
    const r23ThermalHit =
      resolveCombatTurn({
        map,
        turnNumber: 1,
        day: 1,
        turnInDay: 12,
        trigger: "ALL_READY",
        players: [thVisAtk, thDef2],
        traps: [],
        rngMode: "FORCE_MISS",
      }).events.find((e) => e.kind === "ATTACK_MISS")?.hitPct ?? 0;
    expect(r23ThermalHit - r23BaseHit).toBe(15);

    // #24 Decoy Beacon (+50 Shield, wipes own footprints, drops rivals' Master intel by -100)
    const p24 = createTestPlayer("p24", "Decoy", "tokiomi", "artoria", posA);
    const rival24 = createTestPlayer("rv24", "Tracker", "waver", "gilgamesh", posB);
    p24.inventory = addConsumableToInventory(p24.inventory!, "DECOY_BEACON", 1).inventory;
    p24.pendingMasterAction = {
      actor: "MASTER",
      slot: "USE_ITEM",
      itemId: "DECOY_BEACON",
      targetTile: { x: 26, y: 20, z: 0 },
    };
    const r24 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [p24, rival24],
      traps: [],
      footprints: [
        {
          ownerPlayerId: "p24",
          trailIndex: 1,
          colorHex: "#ff0000",
          pos: { x: 24, y: 20, z: 0 },
          dirX: 1,
          dirY: 0,
          turnNumber: 1,
        },
      ],
    });
    expect(r24.players[0].shield).toBe(50);
    expect(r24.footprints.some((f) => f.ownerPlayerId === "p24")).toBe(false);
    expect(
      r24.notebookDeltas.find((d) => d.viewerPlayerId === "rv24" && d.targetPlayerId === "p24")
        ?.masterDelta,
    ).toBe(-100);
  });
});
