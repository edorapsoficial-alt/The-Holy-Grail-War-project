import { describe, expect, it } from "vitest";
import {
  ALL_SHOP_TYPES,
  createCityMap,
  findShortestPath,
  getNearbyInteractiveShop,
  isTileWalkable,
  type ShopCatalogItemId,
  type ShopType,
} from "@hgw/shared";
import { OfflineTutorialEngine } from "./offlineTutorialEngine.js";
import { TUTORIAL_STEPS } from "./tutorialSteps.js";

const SAMPLE_PURCHASE_BY_SHOP: Record<ShopType, ShopCatalogItemId> = {
  DINER: "QUICK_MEAL",
  INFORMANT_BAR: "SECTOR_RUMOR",
  SHRINE: "ETHER_INFUSION",
  BLACK_MARKET: "AMMO_PISTOL_ROUNDS",
  BOUTIQUE: "DISGUISE_SWAP",
  CHURCH: "CHURCH_BLESSING",
  FLORIST: "BOUNDED_KIT_LV2",
  JEWELER: "MANA_JEWEL",
  BIKE_SHOP: "SKATEBOARD",
};

describe("OfflineTutorialEngine", () => {
  const map = createCityMap("TUTORIAL_TEST_SEED");

  it("boots cleanly with a valid RoomSnapshot, 3 bot teams, and ~36 NPCs including 9 shopkeepers", () => {
    const engine = new OfflineTutorialEngine(map);
    const snap = engine.getSnapshot();

    expect(snap.roomCode).toBe("TUTORIAL");
    expect(snap.status).toBe("ACTIVE");
    expect(snap.totalTeams).toBe(4);
    expect(snap.aliveCount).toBe(4);
    expect(snap.players).toHaveLength(1);
    expect(snap.players[0]!.masterId).toBe("kiritsugu");
    expect(snap.players[0]!.servantId).toBe("artoria");
    expect(snap.matchRoster).toHaveLength(4);
    expect(snap.notebookEntries).toHaveLength(3);
    expect(snap.totalNpcCount).toBe(36);
    expect(snap.visibleCivilians.length).toBeGreaterThanOrEqual(36);
    expect(snap.churchContracts.length).toBeGreaterThanOrEqual(1);
    expect(snap.newspapers?.length).toBeGreaterThanOrEqual(1);
    expect(snap.blackMarketStock?.length).toBe(6);
  });

  it("places player and units cleanly on walkable tiles across all 17 tutorial steps", () => {
    expect(TUTORIAL_STEPS).toHaveLength(17);
    const engine = new OfflineTutorialEngine(map);

    for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
      engine.setupStepScene(i);
      const state = engine.getState();
      const player = state.snapshot.players[0]!;
      expect(state.stepIndex).toBe(i);
      expect(player.yen).toBeGreaterThanOrEqual(2500);
      expect(isTileWalkable(map, player.pos.x, player.pos.y, player.pos.z)).toBe(true);

      for (const civ of state.snapshot.visibleCivilians.slice(0, 10)) {
        expect(isTileWalkable(map, civ.pos.x, civ.pos.y, civ.pos.z)).toBe(true);
      }
    }
  });

  it("Teleports to and purchases items from all 9 shop types offline", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(10); // Step 11 (shops_services)

    for (const shopType of ALL_SHOP_TYPES) {
      engine.teleportToShop(shopType);
      const playerPos = engine.getSnapshot().players[0]!.pos;
      const nearby = getNearbyInteractiveShop(map, playerPos);
      expect(nearby?.shopType).toBe(shopType);

      const beforeYen = engine.getSnapshot().players[0]!.yen;
      const itemId = SAMPLE_PURCHASE_BY_SHOP[shopType];
      engine.buyShopItem(shopType, itemId);
      const afterYen = engine.getSnapshot().players[0]!.yen;
      expect(afterYen).toBeLessThan(beforeYen);
    }

    const state = engine.getState();
    for (const shopType of ALL_SHOP_TYPES) {
      expect(state.visitedShops).toContain(shopType);
    }
  });

  it("resolves Move + Ready turns with a 4-phase TurnResolutionLog and completes Step 1", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(0);
    const startPos = engine.getSnapshot().players[0]!.pos;
    const target = { x: startPos.x + 1, y: startPos.y, z: startPos.z };
    const path = findShortestPath(map, startPos, target, 10) ?? [target];

    engine.setMovePath(path);
    engine.setReady(true);

    const state = engine.getState();
    expect(state.stepCompleted).toBe(true);
    expect(state.snapshot.lastTurnLog).not.toBeNull();
    expect(state.snapshot.lastTurnLog!.phases).toHaveLength(4);
    expect(state.snapshot.players[0]!.ready).toBe(false);
  });

  it("supports Materialize + Mana Transfer and updates Servant Mana", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(6); // Step 7 (master_servant_basics)
    const beforeMasterMana = engine.getSnapshot().players[0]!.mana;
    const beforeServantMana = engine.getSnapshot().players[0]!.servantMana;

    engine.setServantMaterialized(true);
    expect(engine.getSnapshot().players[0]!.servantMaterialized).toBe(true);
    expect(engine.getState().stepCompleted).toBe(true);

    engine.queueManaTransfer(30);
    engine.setReady(true);

    const afterPlayer = engine.getSnapshot().players[0]!;
    expect(afterPlayer.mana).toBe(beforeMasterMana - 30);
    expect(afterPlayer.servantMana).toBe(
      Math.min(afterPlayer.servantManaMax, beforeServantMana + 30),
    );
  });

  it("updates Notebook entries and inspected dossiers after Investigation", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(4); // Step 5 (investigate_civilians)

    engine.setInvestigationAction({
      actor: "MASTER",
      slot: "INVESTIGATE_LIFE",
      targetEntityId: "civ-bot-1",
    });
    engine.setReady(true);

    const state = engine.getState();
    expect(state.stepCompleted).toBe(true);
    const slot1 = state.snapshot.notebookEntries.find((e) => e.slotIndex === 1)!;
    expect(slot1.masterPts).toBeGreaterThan(0);
    expect(state.snapshot.inspectedDossiers?.length).toBeGreaterThan(0);
  });

  it("resolves Combat strikes, emits reaction notices, and logs Phase 4 combat", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(7); // Step 8 (combat_zoc_checks)

    engine.setCombatAction({
      actor: "SERVANT",
      slot: "BASIC",
      targetEntityId: "srv-bot-2",
    });
    engine.setReady(true);

    const state = engine.getState();
    expect(state.stepCompleted).toBe(true);
    expect(state.snapshot.reactionNotices.length).toBeGreaterThan(0);
    expect(state.snapshot.lastTurnLog?.phases[3].summary).toContain("Artoria");
  });

  it("scans a rival Bounded Field on Step 15 and reveals it in visibleBoundedFields", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(14); // Step 15 (bounded_fields)

    engine.setInvestigationAction({
      actor: "MASTER",
      slot: "INSPECT_BOUNDED_FIELD",
    });
    engine.setReady(true);

    const state = engine.getState();
    expect(state.stepCompleted).toBe(true);
    expect(state.snapshot.visibleBoundedFields.some((bf) => !bf.isOwn)).toBe(true);
  });

  it("swaps Boutique disguise, changes appearanceId, and triggers flash timestamp", () => {
    const engine = new OfflineTutorialEngine(map);
    const beforeApp = engine.getSnapshot().players[0]!.appearanceId;

    engine.swapBoutiqueDisguise();

    const state = engine.getState();
    expect(state.snapshot.players[0]!.appearanceId).not.toBe(beforeApp);
    expect(state.snapshot.boutiqueDisguiseCount).toBe(1);
    expect(state.boutiqueFlashAt).not.toBeNull();
  });

  it("previews Day 12 Greater Grail reveal and Day 14 Night Grail Storm", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(15); // Step 16 (endgame_and_reconnect)

    engine.previewEndgameDay(12);
    let snap = engine.getSnapshot();
    expect(snap.day).toBe(12);
    expect(snap.endgameEscalation?.day12Active).toBe(true);
    expect(snap.endgameEscalation?.grailSectorId).not.toBeNull();

    engine.previewEndgameDay(14);
    snap = engine.getSnapshot();
    expect(snap.day).toBe(14);
    expect(snap.dayPhase).toBe("NIGHT");
    expect(snap.endgameEscalation?.day14NightActive).toBe(true);
    expect(engine.getState().stepCompleted).toBe(true);
  });

  it("enforces strict Act I boundary gating until startNextAct() and supports replayCurrentAct()", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(0);
    expect(engine.getState().activeActId).toBe(1);

    // prevStep clamped at first lesson of Act I
    engine.prevStep();
    expect(engine.getState().stepIndex).toBe(0);

    // Advance through Act I lessons (0 -> 1 -> 2 -> 3)
    engine.nextStep();
    expect(engine.getState().stepIndex).toBe(1);
    engine.nextStep();
    expect(engine.getState().stepIndex).toBe(2);
    engine.nextStep();
    expect(engine.getState().stepIndex).toBe(3);
    expect(engine.getState().actCompleted).toBe(false);

    // Calling nextStep() on last lesson of Act I marks actCompleted without crossing into Act II
    engine.nextStep();
    expect(engine.getState().activeActId).toBe(1);
    expect(engine.getState().stepIndex).toBe(3);
    expect(engine.getState().actCompleted).toBe(true);
    expect(engine.getState().stepCompleted).toBe(true);

    // replayCurrentAct resets back to lesson 0 of Act I
    engine.replayCurrentAct();
    expect(engine.getState().activeActId).toBe(1);
    expect(engine.getState().stepIndex).toBe(0);
    expect(engine.getState().actCompleted).toBe(false);

    // startNextAct advances cleanly into Act II (stepIndex 4)
    engine.setupStepScene(3);
    engine.nextStep();
    engine.startNextAct();
    expect(engine.getState().activeActId).toBe(2);
    expect(engine.getState().stepIndex).toBe(4);
    expect(engine.getState().actCompleted).toBe(false);
  });

  it("simulates Deathstruck survival on Lesson 9 and resets cleanly on step change", () => {
    const engine = new OfflineTutorialEngine(map);
    engine.setupStepScene(8); // Step 9 (deathstruck_survival)

    expect(engine.getSnapshot().players[0]!.deathstruckTokens).toBe(3);
    engine.simulateDeathstruckHit();

    const state = engine.getState();
    const player = state.snapshot.players[0]!;
    expect(player.hp).toBe(1);
    expect(player.deathstruckTokens).toBe(2);
    expect(player.deathstruckUsedDay).toBe(state.snapshot.day);
    expect(player.masterStatuses).toEqual([{ kind: "DEATHSTRUCK", turnsRemaining: 2 }]);
    expect(state.snapshot.personalAlerts[0]?.kind).toBe("DEATHSTRUCK_TRIGGERED");
    expect(state.stepCompleted).toBe(true);
    expect(state.completedChecklistIds).toContain("inspect_ds_badge");

    // Switching steps resets HP and Deathstruck tokens cleanly
    engine.setupStepScene(9);
    const resetPlayer = engine.getSnapshot().players[0]!;
    expect(resetPlayer.hp).toBe(resetPlayer.hpMax);
    expect(resetPlayer.deathstruckTokens).toBe(3);
    expect(resetPlayer.masterStatuses).toHaveLength(0);
  });

  it("computes activeMapHighlight and tracks completedChecklistIds across lessons", () => {
    const engine = new OfflineTutorialEngine(map);

    // Step 1: MOVE_TILE + ready-btn
    engine.setupStepScene(0);
    const moveHighlight = engine.getState().activeMapHighlight;
    expect(moveHighlight).not.toBeNull();
    expect(isTileWalkable(map, moveHighlight!.pos.x, moveHighlight!.pos.y, moveHighlight!.pos.z)).toBe(true);

    engine.setMovePath([moveHighlight!.pos]);
    expect(engine.getState().completedChecklistIds).toContain("move_tile");
    engine.setReady(true);
    expect(engine.getState().completedChecklistIds).toContain("ready_turn");

    // Step 2: STAIRS highlight
    engine.setupStepScene(1);
    expect(engine.getState().activeMapHighlight?.label).toBe("Stairs [E]");

    // Step 3: notifyMapOpened
    engine.setupStepScene(2);
    engine.notifyMapOpened();
    expect(engine.getState().completedChecklistIds).toContain("open_city_map");
    expect(engine.getState().stepCompleted).toBe(true);

    // Step 4: notifyIdCardOpened & sendProximityChat
    engine.setupStepScene(3);
    engine.notifyIdCardOpened();
    engine.sendProximityChat("Checking proximity chat");
    expect(engine.getState().completedChecklistIds).toContain("open_id_card");
    expect(engine.getState().completedChecklistIds).toContain("send_prox_chat");

    // Step 5: NPC_SUSPECT highlight
    engine.setupStepScene(4);
    expect(engine.getState().activeMapHighlight?.label).toBe("Suspect");

    // Step 8: ENEMY_TARGET highlight & notifySkillAltInspected
    engine.setupStepScene(7);
    expect(engine.getState().activeMapHighlight?.label).toBe("Enemy Target");
    engine.notifySkillAltInspected();
    expect(engine.getState().completedChecklistIds).toContain("inspect_and_queue_skill");

    // Step 14: SHOP_COUNTER & notifyContractsOpened
    engine.setupStepScene(13);
    expect(engine.getState().activeMapHighlight?.label).toBe("Shop Counter");
    engine.notifyContractsOpened();
    expect(engine.getState().completedChecklistIds).toContain("open_contracts");

    // Step 15: BOUNDED_BUILDING highlight
    engine.setupStepScene(14);
    expect(engine.getState().activeMapHighlight?.label).toBe("Bounded Field");
  });
});
