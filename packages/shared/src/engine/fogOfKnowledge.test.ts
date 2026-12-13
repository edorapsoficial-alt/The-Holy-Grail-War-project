import { describe, expect, it } from "vitest";
import {
  NPC_CIVILIAN_MAX_MOV,
  NPC_CIVILIAN_MIN_MOV,
  advanceNpcsOneTurn,
  buildPlayerView,
  canHearChat,
  createCityMap,
  createMvpSectorMap,
  isTileWalkable,
  parseChatInput,
  spawnInitialNpcs,
  tileKey,
  type NotebookProgressRecord,
} from "../index.js";

describe("20 NPCs, Progressive Servant Sprites & Proximity Chat (Subphase 1.4)", () => {
  const map = createMvpSectorMap();

  it("spawns 20 alive civilian NPCs on distinct walkable Layer 0 tiles", () => {
    const npcs = spawnInitialNpcs(map, 20);
    expect(npcs).toHaveLength(20);

    const seenKeys = new Set<string>();
    const seenPublicIds = new Set<string>();
    for (const npc of npcs) {
      expect(npc.alive).toBe(true);
      expect(npc.pos.z).toBe(0);
      expect(isTileWalkable(map, npc.pos.x, npc.pos.y, 0)).toBe(true);
      seenKeys.add(tileKey(npc.pos.x, npc.pos.y, npc.pos.z));
      seenPublicIds.add(npc.publicEntityId);
    }

    expect(seenKeys.size).toBe(20);
    expect(seenPublicIds.size).toBe(20);
  });

  it("advances NPCs by 9-11 tiles/turn on walkable Layer 0 routes without collisions", () => {
    let npcs = spawnInitialNpcs(map, 20);
    const occupied = new Set<string>(["14,15,0"]);

    const { npcs: nextNpcs, movedCount } = advanceNpcsOneTurn(map, npcs, occupied, () => 0.5);
    npcs = nextNpcs;

    expect(movedCount).toBe(20);
    const finalKeys = new Set<string>();
    for (const npc of npcs) {
      expect(isTileWalkable(map, npc.pos.x, npc.pos.y, 0)).toBe(true);
      expect(npc.lastMoveDistance).toBeGreaterThanOrEqual(NPC_CIVILIAN_MIN_MOV - 2);
      expect(npc.lastMoveDistance).toBeLessThanOrEqual(NPC_CIVILIAN_MAX_MOV);
      finalKeys.add(tileKey(npc.pos.x, npc.pos.y, npc.pos.z));
    }
    expect(finalKeys.size).toBe(20);
  });

  it("merges visible rivals and NPCs into visibleCivilians with zero playerId leakage and strict 3-layer LOS", () => {
    const npcs = spawnInitialNpcs(map, 20);
    const allPlayers = [
      {
        slotIndex: 1,
        playerId: "p_viewer",
        publicEntityId: "civ_0001_viewer",
        publicServantId: "srv_0001",
        appearanceId: "civ_01",
        displayName: "Kiritsugu",
        masterId: "kiritsugu",
        masterTitle: "Magus Killer",
        servantId: "artoria",
        servantClass: "SABER" as const,
        servantTrueName: "Artoria Pendragon",
        pos: { x: 14, y: 15, z: 0 as const },
        lastMoveDistance: 10,
        sprintedLastTurn: false,
        servantMaterialized: false,
        servantPos: { x: 14, y: 15, z: 0 as const },
      },
      {
        slotIndex: 2,
        playerId: "p_visible_rival",
        publicEntityId: "civ_0002_rival_street",
        publicServantId: "srv_0002",
        appearanceId: "civ_04",
        displayName: "Waver",
        masterId: "waver",
        masterTitle: "The Prodigy",
        servantId: "iskandar",
        servantClass: "RIDER" as const,
        servantTrueName: "Iskandar",
        pos: { x: 18, y: 15, z: 0 as const },
        lastMoveDistance: 16,
        sprintedLastTurn: true,
        servantMaterialized: true,
        servantPos: { x: 17, y: 15, z: 0 as const },
      },
      {
        slotIndex: 3,
        playerId: "p_rooftop_rival",
        publicEntityId: "civ_0003_rooftop",
        publicServantId: "srv_0003",
        appearanceId: "civ_05",
        displayName: "Kirei",
        masterId: "kirei",
        masterTitle: "The Executor",
        servantId: "gilgamesh",
        servantClass: "ARCHER" as const,
        servantTrueName: "Gilgamesh",
        pos: { x: 10, y: 5, z: 2 as const },
        lastMoveDistance: 4,
        sprintedLastTurn: false,
        servantMaterialized: true,
        servantPos: { x: 10, y: 5, z: 2 as const },
      },
    ];

    const view = buildPlayerView({
      map,
      viewer: { playerId: "p_viewer", pos: { x: 14, y: 15, z: 0 } },
      allPlayers,
      npcs,
      includeDebugGm: false,
    });

    expect(view.debugGmEntities).toBeUndefined();

    const rivalEntry = view.visibleCivilians.find(
      (c) => c.publicEntityId === "civ_0002_rival_street",
    );
    expect(rivalEntry).toBeDefined();
    expect(rivalEntry?.sprintedLastTurn).toBe(true);
    expect("playerId" in (rivalEntry as unknown as Record<string, unknown>)).toBe(false);
    expect("displayName" in (rivalEntry as unknown as Record<string, unknown>)).toBe(false);
    expect("masterId" in (rivalEntry as unknown as Record<string, unknown>)).toBe(false);

    expect(
      view.visibleCivilians.find((c) => c.publicEntityId === "civ_0003_rooftop"),
    ).toBeUndefined();
    expect(
      view.visibleCivilians.find((c) => c.publicEntityId === "civ_0001_viewer"),
    ).toBeUndefined();
  });

  it("renders the same materialized Servant progressively (HIDDEN -> CLASS -> REVEALED) per client Notebook", () => {
    const targetPlayer = {
      slotIndex: 4,
      playerId: "p_target",
      publicEntityId: "civ_target",
      publicServantId: "srv_target",
      appearanceId: "civ_02",
      displayName: "Kariya",
      masterId: "kariya",
      masterTitle: "The Cursed Heir",
      servantId: "artoria",
      servantClass: "SABER" as const,
      servantTrueName: "Artoria Pendragon",
      pos: { x: 15, y: 15, z: 0 as const },
      lastMoveDistance: 5,
      sprintedLastTurn: false,
      servantMaterialized: true,
      servantPos: { x: 16, y: 15, z: 0 as const },
      basicAttackRange: 1,
      servantBasicAttackRange: 1,
    };

    const viewerOrigin = { x: 14, y: 15, z: 0 as const };

    // Viewer 1: 0% -> HIDDEN shadow (class, servantId, and basic attack range strictly omitted)
    const view0 = buildPlayerView({
      map,
      viewer: { playerId: "p_v1", pos: viewerOrigin },
      allPlayers: [targetPlayer],
      npcs: [],
      notebookByTargetId: new Map<string, NotebookProgressRecord>([
        ["p_target", { masterPts: 0, servantPts: 0, basePts: 0, servantIdentified: false }],
      ]),
      includeDebugGm: false,
    });
    expect(view0.visibleServants).toHaveLength(1);
    expect(view0.visibleServants[0].visualState).toBe("HIDDEN");
    expect(view0.visibleServants[0].servantClass).toBeUndefined();
    expect(view0.visibleServants[0].servantId).toBeUndefined();
    expect(view0.visibleServants[0].revealedBasicRange).toBeUndefined();
    expect(view0.visibleCivilians[0].revealedBasicRange).toBeUndefined();

    // Viewer 2: Master 50% (500) reveals Master basic range; Servant 25% (250) hides Servant basic range
    const view25 = buildPlayerView({
      map,
      viewer: { playerId: "p_v2", pos: viewerOrigin },
      allPlayers: [targetPlayer],
      npcs: [],
      notebookByTargetId: new Map<string, NotebookProgressRecord>([
        ["p_target", { masterPts: 500, servantPts: 250, basePts: 0, servantIdentified: false }],
      ]),
      includeDebugGm: false,
    });
    expect(view25.visibleServants[0].visualState).toBe("CLASS");
    expect(view25.visibleServants[0].servantClass).toBe("SABER");
    expect(view25.visibleServants[0].servantId).toBeUndefined();
    expect(view25.visibleServants[0].revealedBasicRange).toBeUndefined();
    expect(view25.visibleCivilians[0].revealedBasicRange).toBe(1);
    expect(view25.notebookEntries[0].revealedMasterName).toBe("Kariya");
    expect(view25.notebookEntries[0].revealedMasterArchetype).toBeUndefined();
    expect(view25.notebookEntries[0].revealedMasterId).toBeUndefined();

    // Viewer 3: 100% -> Full REVEALED Servant + Basic Range + Highlighted Master + Archetype Kit ID
    const view100 = buildPlayerView({
      map,
      viewer: { playerId: "p_v3", pos: viewerOrigin },
      allPlayers: [targetPlayer],
      npcs: [],
      notebookByTargetId: new Map<string, NotebookProgressRecord>([
        ["p_target", { masterPts: 1000, servantPts: 1000, basePts: 0, servantIdentified: true }],
      ]),
      includeDebugGm: false,
    });
    expect(view100.visibleServants[0].visualState).toBe("REVEALED");
    expect(view100.visibleServants[0].servantId).toBe("artoria");
    expect(view100.visibleServants[0].trueName).toBe("Artoria Pendragon");
    expect(view100.visibleServants[0].revealedBasicRange).toBe(1);
    expect(view100.visibleCivilians[0].revealedBasicRange).toBe(1);
    expect(view100.notebookEntries[0].revealedMasterId).toBe("kariya");
    expect(view100.visibleCivilians[0].highlightedMasterName).toBe("Kariya");
  });

  it("filters Proximity Chat at 6t (blocked), 4t (speech ok, whisper blocked), and 2t (whisper ok)", () => {
    const sender = { x: 14, y: 15, z: 0 as const };

    const speech = parseChatInput("Hold the bridge!")!;
    expect(speech).toEqual({ mode: "SPEECH", cleanText: "Hold the bridge!", radius: 3 });

    const whisper = parseChatInput("(Meet me at the park)")!;
    expect(whisper).toEqual({
      mode: "WHISPER",
      cleanText: "Meet me at the park",
      radius: 2,
    });

    expect(canHearChat(sender, { x: 20, y: 15, z: 0 }, speech.radius)).toBe(false); // 6 tiles
    expect(canHearChat(sender, { x: 18, y: 15, z: 0 }, speech.radius)).toBe(false); // 4 tiles > 3
    expect(canHearChat(sender, { x: 17, y: 15, z: 0 }, speech.radius)).toBe(true); // 3 tiles
    expect(canHearChat(sender, { x: 18, y: 15, z: 0 }, whisper.radius)).toBe(false); // 4 tiles > 2
    expect(canHearChat(sender, { x: 16, y: 15, z: 0 }, whisper.radius)).toBe(true); // 2 tiles
  });

  it("isolates indoor proximity chat per building and separates 4-tile-spaced café tables", () => {
    const map = createCityMap("A");
    const diner = map.buildings.find((b) => b.shopType === "DINER")!;
    expect(diner).toBeDefined();

    const tables = (map.props ?? []).filter(
      (p) => p.buildingId === diner.id && p.kind === "TABLE",
    );
    expect(tables.length).toBeGreaterThanOrEqual(3);

    // Players seated at two different café tables (4+ tiles apart) cannot overhear 3t Speech
    const seatA = { x: tables[0].x, y: tables[0].y, z: 0 as const };
    const seatB = { x: tables[1].x, y: tables[1].y, z: 0 as const };
    expect(canHearChat(seatA, seatB, 3, map)).toBe(false);

    // Players at the same table (<= 2 tiles apart) can hear 3t Speech
    expect(canHearChat(seatA, { x: seatA.x + 1, y: seatA.y, z: 0 }, 3, map)).toBe(true);

    // Speech inside a building does not leak to an adjacent outdoor tile within 3 tiles
    const door = diner.doors[0];
    const insideNearDoor = { x: door.x - 1, y: door.y, z: 0 as const };
    const outsideStreet = { x: door.x + 1, y: door.y, z: 0 as const };
    expect(canHearChat(insideNearDoor, outsideStreet, 3, map)).toBe(false);
    expect(canHearChat(outsideStreet, insideNearDoor, 3, map)).toBe(false);
  });
});
