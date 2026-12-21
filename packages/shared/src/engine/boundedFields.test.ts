import { describe, expect, it } from "vitest";
import {
  BOUNDED_NIGHT_CONCEAL_TARGET,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  buildPlayerView,
  buildReactionNoticesForViewer,
  buildVisibleBoundedFieldsForViewer,
  computeBoundedBreachTarget,
  computeMasterDerived,
  computeServantDerived,
  createCityMap,
  createMvpSectorMap,
  findShortestPath,
  getBlockedDoorKeysForPlayer,
  getBoundedFieldBuildCost,
  getBoundedFieldDamageMultiplier,
  getBoundedFieldMaxHp,
  getBoundedFieldUpgradeTurns,
  hasLineOfSight,
  isPosInsideBuildingInterior,
  isPublicNamedBuilding,
  isTileWalkable,
  resolveCombatTurn,
  type AuthoritativeBoundedField,
  type CombatPlayerState,
  type NotebookProgressRecord,
} from "../index.js";

function createTestPlayer(
  id: string,
  name: string,
  masterId: string,
  servantId: string,
  pos: { x: number; y: number; z: 0 | 1 | 2 },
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
    },
    boundedFieldKits: { lv2: 0, lv3: 0, lv4: 0 },
    wokenByAlarm: false,
    yen: 500,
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

describe("4-Level Bounded Fields, Concealed Doors, Breach & Brute Force (Subphase 2.2.1)", () => {
  const map = createMvpSectorMap();
  // In createMvpSectorMap(), b2_warehouse is empty/base-eligible at x=19..26, y=3..10,
  // with doors at (22, 10) and (19, 6). Interior floor tile: (22, 7, z=0).
  const warehouse = map.buildings.find((b) => b.id === "b2_warehouse")!;

  it("computes 4-level HP (200/400/800/1200), Kayneth +50% HP & half cost, and Waver +20 Breach targets", () => {
    expect(getBoundedFieldMaxHp(1, "kiritsugu")).toBe(200);
    expect(getBoundedFieldMaxHp(2, "kiritsugu")).toBe(400);
    expect(getBoundedFieldMaxHp(3, "kiritsugu")).toBe(800);
    expect(getBoundedFieldMaxHp(4, "kiritsugu")).toBe(1200);

    expect(getBoundedFieldMaxHp(1, "kayneth")).toBe(300);
    expect(getBoundedFieldMaxHp(2, "kayneth")).toBe(600);
    expect(getBoundedFieldMaxHp(3, "kayneth")).toBe(1200);
    expect(getBoundedFieldMaxHp(4, "kayneth")).toBe(1800);

    const stdCost2 = getBoundedFieldBuildCost(2, "kiritsugu");
    const kaynethCost2 = getBoundedFieldBuildCost(2, "kayneth");
    expect(stdCost2.kitPriceYen).toBe(140);
    expect(kaynethCost2.kitPriceYen).toBe(70);
    expect(kaynethCost2.buildManaCost).toBeLessThan(stdCost2.buildManaCost);
    expect(kaynethCost2.upkeepManaPerDay).toBeLessThan(stdCost2.upkeepManaPerDay);

    expect(getBoundedFieldUpgradeTurns(2, false)).toBe(4);
    expect(getBoundedFieldUpgradeTurns(2, true)).toBe(2);
    expect(getBoundedFieldUpgradeTurns(3, false)).toBe(6);
    expect(getBoundedFieldUpgradeTurns(3, true)).toBe(3);
    expect(getBoundedFieldUpgradeTurns(4, false)).toBe(8);
    expect(getBoundedFieldUpgradeTurns(4, true)).toBe(4);

    // Rebalanced Breach INT Roll targets (accessible across all Masters + Waver +20 bonus)
    expect(computeBoundedBreachTarget(80, 1, 0)).toBe(77);
    expect(computeBoundedBreachTarget(80, 2, 0)).toBe(65);
    expect(computeBoundedBreachTarget(80, 3, 0)).toBe(53);
    expect(computeBoundedBreachTarget(80, 4, 0)).toBe(39);
    expect(computeBoundedBreachTarget(100, 4, 20)).toBe(72);

    // Anti-barrier multipliers
    expect(getBoundedFieldDamageMultiplier("MASTER", "kiritsugu", "SKILL_3")).toBe(3);
    expect(getBoundedFieldDamageMultiplier("SERVANT", "artoria", "NP")).toBe(3);
    expect(getBoundedFieldDamageMultiplier("SERVANT", "gilgamesh", "NP")).toBe(4);
    expect(getBoundedFieldDamageMultiplier("SERVANT", "diarmuid", "SKILL_2")).toBe(4);
    expect(getBoundedFieldDamageMultiplier("SERVANT", "lancelot", "SKILL_4")).toBe(2.5);
  });

  it("builds Lv1 in 1 turn (Mana only), halves Lv1 -> Lv2 upgrade to 2 turns with a Kit, and allows 4-turn Mana-only upgrades with 0 Kits/Yen", () => {
    const owner = createTestPlayer("p1", "Owner", "kiritsugu", "artoria", { x: 22, y: 7, z: 0 });
    owner.boundedFieldKits = { lv2: 1, lv3: 0, lv4: 0 };
    owner.pendingMasterAction = { actor: "MASTER", slot: "BUILD_BOUNDED_FIELD" };

    const t1 = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [owner],
      traps: [],
    });

    expect(t1.boundedFields).toHaveLength(1);
    expect(t1.boundedFields[0].level).toBe(1);
    expect(t1.boundedFields[0].hp).toBe(200);
    expect(t1.boundedFields[0].hpMax).toBe(200);
    expect(t1.boundedFields[0].status).toBe("ACTIVE");
    expect(t1.personalAlerts.some((a) => a.kind === "BOUNDED_FIELD_BUILT")).toBe(true);

    // Turn 2: Start upgrade Lv1 -> Lv2 (2 turns total) and attempt to walk out through door -> blocked inside base
    const ownerT2 = t1.players[0];
    ownerT2.pendingMasterAction = { actor: "MASTER", slot: "UPGRADE_BOUNDED_FIELD" };
    ownerT2.pendingMovePath = [
      { x: 22, y: 8, z: 0 },
      { x: 22, y: 9, z: 0 },
      { x: 22, y: 10, z: 0 },
      { x: 22, y: 11, z: 0 },
    ];
    const t2 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [ownerT2],
      traps: [],
      boundedFields: t1.boundedFields,
    });
    expect(t2.boundedFields[0].level).toBe(1);
    expect(t2.boundedFields[0].upgradeTargetLevel).toBe(2);
    expect(t2.boundedFields[0].upgradeTurnsRemaining).toBe(1);
    expect(t2.players[0].boundedFieldKits?.lv2).toBe(0);
    // Master stayed at interior origin because leaving the base while upgrading is blocked
    expect(isPosInsideBuildingInterior(map, warehouse, t2.players[0].pos)).toBe(true);
    expect(t2.players[0].pos).toEqual({ x: 22, y: 7, z: 0 });

    // If owner is outside on Turn 3, upgrade pauses instead of completing
    const ownerOutside = t2.players[0];
    ownerOutside.pos = { x: 22, y: 12, z: 0 };
    const t3Paused = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [ownerOutside],
      traps: [],
      boundedFields: t2.boundedFields,
    });
    expect(t3Paused.boundedFields[0].level).toBe(1);
    expect(t3Paused.boundedFields[0].upgradeTargetLevel).toBe(2);

    // Once back inside on Turn 4, the upgrade completes -> Lv2 (400 HP)
    const ownerBack = t3Paused.players[0];
    ownerBack.pos = { x: 22, y: 7, z: 0 };
    const t4 = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [ownerBack],
      traps: [],
      boundedFields: t3Paused.boundedFields,
    });
    expect(t4.boundedFields[0].level).toBe(2);
    expect(t4.boundedFields[0].hp).toBe(400);
    expect(t4.boundedFields[0].hpMax).toBe(400);
    expect(t4.boundedFields[0].upgradeTargetLevel).toBeNull();

    // Upgrading without Kits or Yen still works with Mana alone using the full 4-turn base duration
    const manaOwner = createTestPlayer("p_mana", "ManaOwner", "kayneth", "diarmuid", {
      x: 22,
      y: 7,
      z: 0,
    });
    manaOwner.yen = 0;
    manaOwner.boundedFieldKits = { lv2: 0, lv3: 0, lv4: 0 };
    const lv1Field: AuthoritativeBoundedField = {
      id: "bf_mana_only",
      publicFieldId: "bf_pub_mana",
      ownerPlayerId: "p_mana",
      buildingId: warehouse.id,
      sectorId: 1,
      level: 1,
      hp: 300,
      hpMax: 300,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    manaOwner.pendingMasterAction = { actor: "MASTER", slot: "UPGRADE_BOUNDED_FIELD" };
    const manaUpRes = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [manaOwner],
      traps: [],
      boundedFields: [lv1Field],
    });
    expect(manaUpRes.boundedFields[0].upgradeTargetLevel).toBe(2);
    expect(manaUpRes.boundedFields[0].upgradeTurnsRemaining).toBe(3);
  });

  it("conceals <70% Bounded Fields from rivals, keeps 10-tile street aura walkable, and locks door entry/LOS", () => {
    const field: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: warehouse.id,
      sectorId: 1,
      level: 1,
      hp: 200,
      hpMax: 200,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };

    const emptyNotebook = new Map<string, NotebookProgressRecord>();
    const slotById = new Map([
      ["p1", 1],
      ["p2", 2],
    ]);

    const rivalView = buildVisibleBoundedFieldsForViewer({
      map,
      boundedFields: [field],
      viewerPlayerId: "p2",
      viewerMasterId: "waver",
      viewerMasterInt: 100,
      notebookByTargetId: emptyNotebook,
      slotByPlayerId: slotById,
    });

    // Anti-cheat: < 70% gets zero visibleBoundedFields and zero ownerPlayerId leaks
    expect(rivalView.visibleBoundedFields).toHaveLength(0);
    expect(rivalView.sealedDoorTiles.length).toBeGreaterThanOrEqual(2);
    expect(rivalView.sealedDoorTiles).toContainEqual({ x: 22, y: 10, z: 0 });

    // 10-tile street aura around warehouse remains walkable (no invisible wall)
    const blockedDoors = getBlockedDoorKeysForPlayer(map, [field], "p2");
    expect(isTileWalkable(map, 22, 13, 0)).toBe(true);
    const streetWalk = findShortestPath(
      map,
      { x: 20, y: 13, z: 0 },
      { x: 25, y: 13, z: 0 },
      10,
      { blockedTiles: blockedDoors },
    );
    expect(streetWalk).not.toBeNull();

    // Door entry into interior is blocked for rival
    const blockedEntry = findShortestPath(
      map,
      { x: 22, y: 11, z: 0 },
      { x: 22, y: 9, z: 0 },
      6,
      { blockedTiles: blockedDoors },
    );
    expect(blockedEntry).toBeNull();

    // LOS through sealed door is blocked
    expect(
      hasLineOfSight(map, { x: 22, y: 11, z: 0 }, { x: 22, y: 9, z: 0 }, blockedDoors).visible,
    ).toBe(false);
  });

  it("scans Bounded Fields via Inspect Bounded Field (right outside door or up to 3t beyond 10t aura), reveals at 70%, and unlocks Breach at 100%", () => {
    const owner = createTestPlayer("p1", "Owner", "kiritsugu", "artoria", { x: 22, y: 7, z: 0 });
    // Waver (INT 100, Notebook Speed 1.75x -> +438 pts per scan; 2 scans = 876 >= 70%; 3 scans = 1000)
    const waver = createTestPlayer("p2", "Waver", "waver", "iskandar", { x: 22, y: 11, z: 0 });
    const field: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: warehouse.id,
      sectorId: 1,
      level: 1,
      hp: 200,
      hpMax: 200,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };

    const notebookByViewer = new Map<string, Map<string, NotebookProgressRecord>>([
      ["p2", new Map()],
    ]);

    // Too far (> 13 tiles from building at y=10 -> y=25 is dist 15) should NOT detect
    waver.pos = { x: 22, y: 25, z: 0 };
    waver.pendingMasterAction = { actor: "MASTER", slot: "INSPECT_BOUNDED_FIELD" };
    const tooFarRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [owner, waver],
      traps: [],
      boundedFields: [field],
      notebookByViewer,
    });
    expect(tooFarRes.notebookDeltas.find((d) => d.viewerPlayerId === "p2")?.baseDelta ?? 0).toBe(0);

    // Right outside the building door (dist = 1 -> y=11) detects immediately!
    const waverT2 = tooFarRes.players[1];
    waverT2.pos = { x: 22, y: 11, z: 0 };
    waverT2.pendingMasterAction = { actor: "MASTER", slot: "INSPECT_BOUNDED_FIELD" };
    const scan1 = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [tooFarRes.players[0], waverT2],
      traps: [],
      boundedFields: tooFarRes.boundedFields,
      notebookByViewer,
    });
    const gain1 = scan1.notebookDeltas.find((d) => d.viewerPlayerId === "p2")?.baseDelta ?? 0;
    expect(gain1).toBe(438);
    notebookByViewer.get("p2")!.set("p1", {
      masterPts: 0,
      servantPts: 0,
      basePts: gain1,
      servantIdentified: false,
    });

    // Scan 2 crosses 70% (876 >= 700)
    const waverT3 = scan1.players[1];
    waverT3.pendingMasterAction = { actor: "MASTER", slot: "INSPECT_BOUNDED_FIELD" };
    const scan2 = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [scan1.players[0], waverT3],
      traps: [],
      boundedFields: scan1.boundedFields,
      notebookByViewer,
    });
    const totalAfter2 = Math.min(
      1000,
      gain1 + (scan2.notebookDeltas.find((d) => d.viewerPlayerId === "p2")?.baseDelta ?? 0),
    );
    expect(totalAfter2).toBe(876);
    notebookByViewer.get("p2")!.set("p1", {
      masterPts: 0,
      servantPts: 0,
      basePts: totalAfter2,
      servantIdentified: false,
    });

    const revealedView = buildVisibleBoundedFieldsForViewer({
      map,
      boundedFields: scan2.boundedFields,
      viewerPlayerId: "p2",
      viewerMasterId: "waver",
      viewerMasterInt: 100,
      notebookByTargetId: notebookByViewer.get("p2")!,
      slotByPlayerId: new Map([
        ["p1", 1],
        ["p2", 2],
      ]),
    });
    expect(revealedView.visibleBoundedFields).toHaveLength(1);
    expect(revealedView.visibleBoundedFields[0].canSilentBreach).toBe(false);
    expect("ownerPlayerId" in revealedView.visibleBoundedFields[0]).toBe(false);

    // Scan 3 hits 100% (1000) -> Silent Breach unlocked
    const waverT4 = scan2.players[1];
    waverT4.pendingMasterAction = { actor: "MASTER", slot: "INSPECT_BOUNDED_FIELD" };
    const scan3 = resolveCombatTurn({
      map,
      turnNumber: 4,
      day: 1,
      turnInDay: 14,
      trigger: "ALL_READY",
      players: [scan2.players[0], waverT4],
      traps: [],
      boundedFields: scan2.boundedFields,
      notebookByViewer,
    });
    const totalAfter3 = Math.min(
      1000,
      totalAfter2 + (scan3.notebookDeltas.find((d) => d.viewerPlayerId === "p2")?.baseDelta ?? 0),
    );
    expect(totalAfter3).toBe(1000);
  });

  it("supports Brute Force destruction with amplified anti-barrier skills and wakes/alerts the owner", () => {
    const owner = createTestPlayer("p1", "Owner", "waver", "artoria", { x: 25, y: 4, z: 0 });
    const attacker = createTestPlayer(
      "p2",
      "Kiritsugu",
      "kiritsugu",
      "gilgamesh",
      { x: 22, y: 11, z: 0 },
      { x: 22, y: 12, z: 0 },
      true,
    );
    const field: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: warehouse.id,
      sectorId: 1,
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
    const notebookByViewer = new Map<string, Map<string, NotebookProgressRecord>>([
      [
        "p2",
        new Map([
          ["p1", { masterPts: 0, servantPts: 0, basePts: 700, servantIdentified: false }],
        ]),
      ],
    ]);

    // Turn 1: Plant C4 next to warehouse door (x=22, y=10)
    attacker.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_3",
      skillMode: "PLANT_C4",
      targetTile: { x: 22, y: 10, z: 0 },
    };
    const plantTurn = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [owner, attacker],
      traps: [],
      boundedFields: [field],
      notebookByViewer,
    });

    // Turn 2: Detonate C4 (65 * 3 = 195 dmg -> 205/400 HP) once off cooldown
    const atkT2 = plantTurn.players[1];
    atkT2.masterCooldowns = {};
    atkT2.pendingMasterAction = {
      actor: "MASTER",
      slot: "SKILL_3",
      skillMode: "DETONATE_C4",
    };
    const c4Turn = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [plantTurn.players[0], atkT2],
      traps: plantTurn.traps,
      boundedFields: plantTurn.boundedFields,
      notebookByViewer,
    });

    expect(c4Turn.boundedFields).toHaveLength(1);
    expect(c4Turn.boundedFields[0].hp).toBe(205);
    expect(c4Turn.players[0].wokenByAlarm).toBe(true);
    expect(
      c4Turn.personalAlerts.some(
        (a) => a.recipientPlayerId === "p1" && a.kind === "BOUNDED_FIELD_ALARM",
      ),
    ).toBe(true);

    // Turn 3: Gilgamesh Enuma Elish NP (4x vs Bounded Fields) shatters remaining 205 HP
    const atkT3 = c4Turn.players[1];
    atkT3.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: { x: 22, y: 8, z: 0 },
    };
    const smashTurn = resolveCombatTurn({
      map,
      turnNumber: 3,
      day: 1,
      turnInDay: 13,
      trigger: "ALL_READY",
      players: [c4Turn.players[0], atkT3],
      traps: c4Turn.traps,
      boundedFields: c4Turn.boundedFields,
      notebookByViewer,
    });

    expect(smashTurn.boundedFields).toHaveLength(0);
    expect(smashTurn.players[0].wokenByAlarm).toBe(true);
    const ownerAlerts = smashTurn.personalAlerts.filter(
      (a) => a.recipientPlayerId === "p1" && a.kind === "BOUNDED_FIELD_ALARM",
    );
    expect(ownerAlerts.length).toBeGreaterThanOrEqual(1);
    expect(getBlockedDoorKeysForPlayer(map, smashTurn.boundedFields, "p2").size).toBe(0);
  });

  it("allows Silent Breach at 100% (1d100 < INT - Penalty) without waking or alerting the owner", () => {
    const owner = createTestPlayer("p1", "Owner", "kiritsugu", "artoria", { x: 22, y: 7, z: 0 });
    const waver = createTestPlayer("p2", "Waver", "waver", "iskandar", { x: 22, y: 11, z: 0 });
    const field: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: warehouse.id,
      sectorId: 1,
      level: 4,
      hp: 1200,
      hpMax: 1200,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    const notebookByViewer = new Map<string, Map<string, NotebookProgressRecord>>([
      [
        "p2",
        new Map([
          ["p1", { masterPts: 0, servantPts: 0, basePts: 1000, servantIdentified: false }],
        ]),
      ],
    ]);

    // 1) Force Fail -> barrier stays sealed, owner gets 0 alerts/notices
    waver.pendingMasterAction = {
      actor: "MASTER",
      slot: "SILENT_BREACH",
      targetEntityId: field.publicFieldId,
    };
    const failTurn = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [owner, waver],
      traps: [],
      boundedFields: [field],
      notebookByViewer,
      reactionCheckMode: "FORCE_FAIL",
    });

    expect(failTurn.boundedFields[0].breachedByPlayerIds).toHaveLength(0);
    expect(failTurn.players[0].wokenByAlarm).toBe(false);
    expect(
      failTurn.personalAlerts.filter(
        (a) => a.recipientPlayerId === "p1" && a.kind !== "BOUNDED_SENSE_MAGUS",
      ),
    ).toHaveLength(0);
    expect(failTurn.personalAlerts.some((a) => a.kind === "BOUNDED_BREACH_FAIL")).toBe(true);

    // 2) Force Pass -> intruder enters interior silently, owner still gets ZERO alerts/notices
    const waverT2 = failTurn.players[1];
    waverT2.pendingMasterAction = {
      actor: "MASTER",
      slot: "SILENT_BREACH",
      targetEntityId: field.publicFieldId,
    };
    const passTurn = resolveCombatTurn({
      map,
      turnNumber: 2,
      day: 1,
      turnInDay: 12,
      trigger: "ALL_READY",
      players: [failTurn.players[0], waverT2],
      traps: [],
      boundedFields: failTurn.boundedFields,
      notebookByViewer,
      reactionCheckMode: "FORCE_PASS",
    });

    expect(passTurn.boundedFields[0].breachedByPlayerIds).toContain("p2");
    expect(isPosInsideBuildingInterior(map, warehouse, passTurn.players[1].pos)).toBe(true);
    expect(passTurn.players[0].wokenByAlarm).toBe(false);
    expect(
      passTurn.personalAlerts.filter(
        (a) => a.recipientPlayerId === "p1" && a.kind !== "BOUNDED_SENSE_MAGUS",
      ),
    ).toHaveLength(0);
    expect(passTurn.personalAlerts.some((a) => a.kind === "BOUNDED_BREACH_SUCCESS")).toBe(true);

    const playersMeta = [
      {
        playerId: "p1",
        displayName: "Owner",
        servantClass: "SABER" as const,
        servantTrueName: "Artoria Pendragon",
      },
      {
        playerId: "p2",
        displayName: "Waver",
        servantClass: "RIDER" as const,
        servantTrueName: "Iskandar",
      },
    ];
    const ownerNotices = buildReactionNoticesForViewer({
      records: passTurn.reactionResolutions,
      viewerPlayerId: "p1",
      players: playersMeta,
      notebookByTargetId: new Map(),
    });
    const intruderNotices = buildReactionNoticesForViewer({
      records: passTurn.reactionResolutions,
      viewerPlayerId: "p2",
      players: playersMeta,
      notebookByTargetId: notebookByViewer.get("p2")!,
    });
    expect(ownerNotices).toHaveLength(0);
    expect(intruderNotices).toHaveLength(1);
    expect(intruderNotices[0].passed).toBe(true);
    expect(intruderNotices[0].threshold).toBe(72);
  });

  it("hides private building names via isPublicNamedBuilding and omits building names in <70% scans", () => {
    const city = createCityMap("PRESET_A");
    const shops = city.buildings.filter((b) => b.category === "SHOP");
    const hotels = city.buildings.filter((b) => b.category === "HOTEL");
    const privateBuildings = city.buildings.filter(
      (b) =>
        b.category === "BASE_EMPTY" ||
        b.category === "LOCKED" ||
        b.category === "RESIDENTIAL" ||
        b.category === "OFFICE" ||
        b.category === "WAREHOUSE",
    );

    expect(shops.length).toBeGreaterThan(0);
    expect(hotels.length).toBeGreaterThan(0);
    expect(privateBuildings.length).toBeGreaterThan(0);
    expect(shops.every((b) => isPublicNamedBuilding(b))).toBe(true);
    expect(hotels.every((b) => isPublicNamedBuilding(b))).toBe(true);
    expect(privateBuildings.every((b) => !isPublicNamedBuilding(b))).toBe(true);

    // Inspect scan at <70% must not leak building name
    const owner = createTestPlayer("p1", "Owner", "kiritsugu", "artoria", { x: 22, y: 7, z: 0 });
    const waver = createTestPlayer("p2", "Waver", "waver", "iskandar", { x: 22, y: 11, z: 0 });
    const field: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: warehouse.id,
      sectorId: 1,
      level: 1,
      hp: 200,
      hpMax: 200,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    waver.pendingMasterAction = { actor: "MASTER", slot: "INSPECT_BOUNDED_FIELD" };
    const scan = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [owner, waver],
      traps: [],
      boundedFields: [field],
    });
    const inspectAlert = scan.personalAlerts.find((a) => a.kind === "BOUNDED_INSPECT_RESULT");
    expect(inspectAlert).toBeDefined();
    expect(inspectAlert!.message).toContain("Unidentified Bounded Field");
    expect(inspectAlert!.message).not.toContain(warehouse.name);
  });

  it("reveals Bounded Field Level and current/max HP in Notebook entries ONLY at >= 70%", () => {
    const field: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: warehouse.id,
      sectorId: 2,
      level: 3,
      hp: 640,
      hpMax: 800,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };

    const allPlayers = [
      {
        slotIndex: 1,
        playerId: "p1",
        publicEntityId: "civ_1",
        publicServantId: "srv_1",
        appearanceId: "app_1",
        displayName: "Owner",
        masterId: "kiritsugu",
        masterTitle: "Kiritsugu",
        servantId: "artoria",
        servantClass: "SABER" as const,
        servantTrueName: "Artoria",
        pos: { x: 22, y: 7, z: 0 as const },
        lastMoveDistance: 0,
        sprintedLastTurn: false,
        servantMaterialized: false,
        servantPos: { x: 22, y: 7, z: 0 as const },
      },
      {
        slotIndex: 2,
        playerId: "p2",
        publicEntityId: "civ_2",
        publicServantId: "srv_2",
        appearanceId: "app_2",
        displayName: "Viewer",
        masterId: "waver",
        masterTitle: "Waver",
        servantId: "iskandar",
        servantClass: "RIDER" as const,
        servantTrueName: "Iskandar",
        pos: { x: 1, y: 1, z: 0 as const },
        lastMoveDistance: 0,
        sprintedLastTurn: false,
        servantMaterialized: false,
        servantPos: { x: 1, y: 1, z: 0 as const },
      },
    ];

    const view69 = buildPlayerView({
      map,
      viewer: { playerId: "p2", pos: { x: 1, y: 1, z: 0 } },
      allPlayers,
      npcs: [],
      boundedFields: [field],
      notebookByTargetId: new Map([
        ["p1", { masterPts: 0, servantPts: 0, basePts: 699, servantIdentified: false }],
      ]),
      includeDebugGm: false,
    });
    expect(view69.notebookEntries[0].revealedBaseHp).toBeUndefined();
    expect(view69.notebookEntries[0].revealedBaseHpMax).toBeUndefined();
    expect(view69.notebookEntries[0].revealedBaseLevel).toBeUndefined();
    expect(view69.notebookEntries[0].revealedBaseActive).toBeUndefined();

    const view70 = buildPlayerView({
      map,
      viewer: { playerId: "p2", pos: { x: 1, y: 1, z: 0 } },
      allPlayers,
      npcs: [],
      boundedFields: [field],
      notebookByTargetId: new Map([
        ["p1", { masterPts: 0, servantPts: 0, basePts: 700, servantIdentified: false }],
      ]),
      includeDebugGm: false,
    });
    expect(view70.notebookEntries[0].revealedBaseActive).toBe(true);
    expect(view70.notebookEntries[0].revealedBaseLevel).toBe(3);
    expect(view70.notebookEntries[0].revealedBaseHp).toBe(640);
    expect(view70.notebookEntries[0].revealedBaseHpMax).toBe(800);
    expect(view70.notebookEntries[0].revealedBaseSectorId).toBe(2);
  });

  it("enforces 3-turn rebuild cooldown after Brute Force destruction and blocks building in Combat", () => {
    const owner = createTestPlayer("p1", "Owner", "waver", "artoria", { x: 25, y: 4, z: 0 });
    const attacker = createTestPlayer(
      "p2",
      "Attacker",
      "kiritsugu",
      "gilgamesh",
      { x: 22, y: 11, z: 0 },
      { x: 22, y: 12, z: 0 },
      true,
    );
    const field: AuthoritativeBoundedField = {
      id: "bf_1",
      publicFieldId: "bf_pub_1",
      ownerPlayerId: "p1",
      buildingId: warehouse.id,
      sectorId: 1,
      level: 1,
      hp: 100,
      hpMax: 200,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };
    const notebookByViewer = new Map<string, Map<string, NotebookProgressRecord>>([
      ["p2", new Map([["p1", { masterPts: 0, servantPts: 0, basePts: 700, servantIdentified: false }]])],
    ]);

    // Turn 1: Brute-force shatter triggers 3-turn rebuild cooldown on owner
    attacker.pendingServantAction = {
      actor: "SERVANT",
      slot: "NP",
      targetTile: { x: 22, y: 8, z: 0 },
    };
    const destroyRes = resolveCombatTurn({
      map,
      turnNumber: 1,
      day: 1,
      turnInDay: 11,
      trigger: "ALL_READY",
      players: [owner, attacker],
      traps: [],
      boundedFields: [field],
      notebookByViewer,
    });
    expect(destroyRes.boundedFields).toHaveLength(0);
    expect(destroyRes.players[0].boundedRebuildCooldownTurns).toBe(3);

    // Move attacker far away and clear combat state so only rebuild cooldown blocks owner
    let curOwner = destroyRes.players[0];
    curOwner.pos = { x: 22, y: 7, z: 0 };
    curOwner.movementMode = "EXPLORATION";
    curOwner.combatCooldownTurns = 0;

    // Turn 2 (CD 3), Turn 3 (CD 2), Turn 4 (CD 1) -> all blocked from rebuilding!
    for (let turn = 2; turn <= 4; turn++) {
      curOwner.pendingMasterAction = { actor: "MASTER", slot: "BUILD_BOUNDED_FIELD" };
      const attempt = resolveCombatTurn({
        map,
        turnNumber: turn,
        day: 1,
        turnInDay: 10 + turn,
        trigger: "ALL_READY",
        players: [curOwner],
        traps: [],
        boundedFields: [],
      });
      expect(attempt.boundedFields).toHaveLength(0);
      curOwner = attempt.players[0];
      expect(curOwner.boundedRebuildCooldownTurns).toBe(4 - turn);
    }
    expect(curOwner.boundedRebuildCooldownTurns).toBe(0);

    // Attempting to build while in COMBAT mode is ALSO blocked
    curOwner.movementMode = "COMBAT";
    curOwner.combatCooldownTurns = 2;
    curOwner.pendingMasterAction = { actor: "MASTER", slot: "BUILD_BOUNDED_FIELD" };
    const combatAttempt = resolveCombatTurn({
      map,
      turnNumber: 5,
      day: 1,
      turnInDay: 15,
      trigger: "ALL_READY",
      players: [curOwner],
      traps: [],
      boundedFields: [],
    });
    expect(combatAttempt.boundedFields).toHaveLength(0);

    // Turn 6: Outside Combat + CD 0 -> rebuild succeeds
    const readyOwner = combatAttempt.players[0];
    readyOwner.movementMode = "EXPLORATION";
    readyOwner.combatCooldownTurns = 0;
    readyOwner.pendingMasterAction = { actor: "MASTER", slot: "BUILD_BOUNDED_FIELD" };
    const rebuildSuccess = resolveCombatTurn({
      map,
      turnNumber: 6,
      day: 1,
      turnInDay: 16,
      trigger: "ALL_READY",
      players: [readyOwner],
      traps: [],
      boundedFields: [],
    });
    expect(rebuildSuccess.boundedFields).toHaveLength(1);
    expect(rebuildSuccess.boundedFields[0].level).toBe(1);
  });

  it("rolls 1d100 Nightfall concealment per base (harder at higher levels) and alerts only players in that district on failure", () => {
    expect(BOUNDED_NIGHT_CONCEAL_TARGET[1]).toBeGreaterThan(BOUNDED_NIGHT_CONCEAL_TARGET[2]);
    expect(BOUNDED_NIGHT_CONCEAL_TARGET[2]).toBeGreaterThan(BOUNDED_NIGHT_CONCEAL_TARGET[3]);
    expect(BOUNDED_NIGHT_CONCEAL_TARGET[3]).toBeGreaterThan(BOUNDED_NIGHT_CONCEAL_TARGET[4]);

    const city = createCityMap("PRESET_A");
    const s1 = city.sectors!.find((s) => s.id === 1)!;
    const s2 = city.sectors!.find((s) => s.id === 2)!;
    const s1Empty = city.buildings.find((b) => b.sectorId === 1 && b.isEmptyForBase && !b.isLockedPreset)!;

    const owner = createTestPlayer("p1", "Owner", "kayneth", "diarmuid", {
      x: s1Empty.x + 1,
      y: s1Empty.y + 1,
      z: 0,
    });
    const rivalInSameDistrict = createTestPlayer("p2", "SameDist", "waver", "iskandar", {
      x: s1.centerPoint.x,
      y: s1.centerPoint.y,
      z: 0,
    });
    const rivalInOtherDistrict = createTestPlayer("p3", "OtherDist", "kiritsugu", "artoria", {
      x: s2.centerPoint.x,
      y: s2.centerPoint.y,
      z: 0,
    });

    const field: AuthoritativeBoundedField = {
      id: "bf_night_1",
      publicFieldId: "bf_pub_night_1",
      ownerPlayerId: "p1",
      buildingId: s1Empty.id,
      sectorId: 1,
      level: 4,
      hp: 1800,
      hpMax: 1800,
      status: "ACTIVE",
      buildTurnsRemaining: 0,
      upgradeTargetLevel: null,
      upgradeTurnsRemaining: 0,
      breachedByPlayerIds: [],
      createdTurn: 1,
    };

    // Transition from Day turn 10 -> Night turn 11 with FORCE_FAIL
    const failNight = resolveCombatTurn({
      map: city,
      turnNumber: 10,
      day: 1,
      turnInDay: 10,
      trigger: "ALL_READY",
      players: [owner, rivalInSameDistrict, rivalInOtherDistrict],
      traps: [],
      boundedFields: [field],
      reactionCheckMode: "FORCE_FAIL",
    });
    expect(failNight.nextTurnInDay).toBe(11);
    const sameDistAlert = failNight.personalAlerts.find(
      (a) => a.recipientPlayerId === "p2" && a.kind === "BOUNDED_DISTRICT_RUMOR",
    );
    const otherDistAlert = failNight.personalAlerts.find(
      (a) => a.recipientPlayerId === "p3" && a.kind === "BOUNDED_DISTRICT_RUMOR",
    );
    const ownerAlert = failNight.personalAlerts.find(
      (a) => a.recipientPlayerId === "p1" && a.kind === "BOUNDED_DISTRICT_RUMOR",
    );
    expect(sameDistAlert).toBeDefined();
    expect(sameDistAlert!.message).toContain(`Sector 01 (${s1.name})`);
    expect(sameDistAlert!.message).not.toContain(s1Empty.name);
    expect(sameDistAlert!.message).not.toContain("Owner");
    expect(otherDistAlert).toBeUndefined();
    expect(ownerAlert).toBeDefined();

    // FORCE_PASS -> zero district rumor alerts
    const passNight = resolveCombatTurn({
      map: city,
      turnNumber: 10,
      day: 1,
      turnInDay: 10,
      trigger: "ALL_READY",
      players: [owner, rivalInSameDistrict, rivalInOtherDistrict],
      traps: [],
      boundedFields: [field],
      reactionCheckMode: "FORCE_PASS",
    });
    expect(
      passNight.personalAlerts.filter((a) => a.kind === "BOUNDED_DISTRICT_RUMOR"),
    ).toHaveLength(0);
  });
});
