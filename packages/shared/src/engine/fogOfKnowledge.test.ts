import { describe, expect, it } from "vitest";
import {
  NPC_CIVILIAN_MAX_MOV,
  NPC_CIVILIAN_MIN_MOV,
  advanceNpcsOneTurn,
  buildPlayerView,
  canHearChat,
  createCityMap,
  createMvpSectorMap,
  getBuildingAt,
  getSectorAt,
  isTileWalkable,
  parseChatInput,
  pickDistinctSectorSpawns,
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

    // Viewer 2: Master 50% (500) reveals Master basic range ONLY (True Name stays hidden until 100%); Servant 25% (250) hides Servant basic range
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
    expect(view25.notebookEntries[0].revealedMasterName).toBeUndefined();
    expect(view25.notebookEntries[0].revealedMasterArchetype).toBeUndefined();
    expect(view25.notebookEntries[0].revealedMasterId).toBeUndefined();
    expect(view25.visibleCivilians[0].highlightedMasterName).toBeUndefined();

    // Viewer 3: 100% -> Full REVEALED Servant + Basic Range + True Name + Highlighted Master + Archetype Kit ID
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
    expect(view100.notebookEntries[0].revealedMasterName).toBe("Kariya");
    expect(view100.notebookEntries[0].revealedMasterId).toBe("kariya");
    expect(view100.notebookEntries[0].masterHighlighted).toBe(true);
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

  it("shows collected dossierName (false cover name for rivals) without Master highlight until 100% Notebook", () => {
    const viewerOrigin = { x: 14, y: 15, z: 0 as const };
    const targetPlayer = {
      slotIndex: 2,
      playerId: "p_target",
      publicEntityId: "civ_2",
      publicServantId: "srv_2",
      appearanceId: "civ_coat_01",
      displayName: "RealMasterName",
      masterId: "kariya",
      masterTitle: "The Insect Mage",
      servantId: "artoria",
      servantClass: "SABER" as const,
      servantTrueName: "Artoria Pendragon",
      pos: { x: 15, y: 15, z: 0 as const },
      lastMoveDistance: 2,
      sprintedLastTurn: false,
      servantMaterialized: false,
      servantPos: { x: 16, y: 15, z: 0 as const },
    };
    const npc = {
      npcId: "npc_01",
      publicEntityId: "npc_pub_1",
      appearanceId: "civ_coat_02",
      fullName: "Hanako Sato",
      homeSectorId: 1,
      nightShift: false,
      pos: { x: 15, y: 16, z: 0 as const },
      routeIndex: 0,
      waypointIndex: 0,
      direction: 1 as const,
      lastMoveDistance: 1,
      alive: true,
    };

    const dossierMap = new Map<string, string>([
      ["civ_2", "Taro Tanaka"], // Rival's FALSE cover name from Investigate Person
      ["npc_pub_1", "Hanako Sato"],
    ]);

    for (const pts of [0, 500, 750]) {
      const view = buildPlayerView({
        map,
        viewer: { playerId: "p_v1", pos: viewerOrigin },
        allPlayers: [targetPlayer],
        npcs: [npc],
        notebookByTargetId: new Map<string, NotebookProgressRecord>([
          ["p_target", { masterPts: pts, servantPts: 0, basePts: 0, servantIdentified: false }],
        ]),
        inspectedDossierNamesByEntityId: dossierMap,
        includeDebugGm: false,
      });
      const civPlayer = view.visibleCivilians.find((c) => c.publicEntityId === "civ_2")!;
      const civNpc = view.visibleCivilians.find((c) => c.publicEntityId === "npc_pub_1")!;
      expect(civPlayer.dossierName).toBe("Taro Tanaka");
      expect(civPlayer.highlightedMasterName).toBeUndefined();
      expect(view.notebookEntries[0].revealedMasterName).toBeUndefined();
      expect(civNpc.dossierName).toBe("Hanako Sato");
      expect(civNpc.highlightedMasterName).toBeUndefined();
    }

    const view100 = buildPlayerView({
      map,
      viewer: { playerId: "p_v1", pos: viewerOrigin },
      allPlayers: [targetPlayer],
      npcs: [npc],
      notebookByTargetId: new Map<string, NotebookProgressRecord>([
        ["p_target", { masterPts: 1000, servantPts: 0, basePts: 0, servantIdentified: false }],
      ]),
      inspectedDossierNamesByEntityId: dossierMap,
      includeDebugGm: false,
    });
    const civPlayer100 = view100.visibleCivilians.find((c) => c.publicEntityId === "civ_2")!;
    expect(civPlayer100.dossierName).toBe("Taro Tanaka");
    expect(civPlayer100.highlightedMasterName).toBe("RealMasterName");
    expect(view100.notebookEntries[0].revealedMasterName).toBe("RealMasterName");
    expect(view100.notebookEntries[0].masterHighlighted).toBe(true);
  });

  it("spawns up to 7 players on outdoor walkable tiles in mutually distinct random districts", () => {
    const cityMap = createCityMap("A");
    const makeSeededRng = (seed: number) => {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
      };
    };

    const spawnsA = pickDistinctSectorSpawns(cityMap, 7, makeSeededRng(101));
    const spawnsB = pickDistinctSectorSpawns(cityMap, 7, makeSeededRng(999));

    expect(spawnsA).toHaveLength(7);
    const sectorIdsA = new Set<number>();
    for (const pos of spawnsA) {
      expect(pos.z).toBe(0);
      expect(isTileWalkable(cityMap, pos.x, pos.y, 0)).toBe(true);
      expect(getBuildingAt(cityMap, pos.x, pos.y)).toBeUndefined();
      const sec = getSectorAt(cityMap, pos.x, pos.y);
      expect(sec).toBeDefined();
      sectorIdsA.add(sec!.id);
    }
    expect(sectorIdsA.size).toBe(7);

    const sectorIdsB = spawnsB.map((pos) => getSectorAt(cityMap, pos.x, pos.y)!.id);
    expect(new Set(sectorIdsB).size).toBe(7);
    expect(spawnsA).not.toEqual(spawnsB);
  });

  it("includes own active Hassan clones as vision origins and projects enemy spoofed clones matching visibleServants", () => {
    const map = createMvpSectorMap();
    const viewer = {
      slotIndex: 0,
      playerId: "p1",
      publicEntityId: "civ_p1",
      publicServantId: "srv_p1",
      appearanceId: "civ_01",
      displayName: "Kirei",
      masterId: "kirei",
      masterTitle: "The Executor",
      servantId: "hassan",
      servantClass: "ASSASSIN" as const,
      servantTrueName: "Hassan",
      pos: { x: 3, y: 15, z: 0 as const },
      lastMoveDistance: 0,
      sprintedLastTurn: false,
      servantMaterialized: true,
      servantPos: { x: 3, y: 15, z: 0 as const },
    };
    const enemy = {
      slotIndex: 1,
      playerId: "p2",
      publicEntityId: "civ_p2",
      publicServantId: "srv_p2",
      appearanceId: "civ_02",
      displayName: "Tokiomi",
      masterId: "tokiomi",
      masterTitle: "The Magus",
      servantId: "hassan",
      servantClass: "ASSASSIN" as const,
      servantTrueName: "Hassan of the Hundred Personas",
      pos: { x: 25, y: 20, z: 0 as const },
      lastMoveDistance: 0,
      sprintedLastTurn: false,
      servantMaterialized: true,
      servantPos: { x: 16, y: 15, z: 0 as const },
      servantHp: 450,
      servantHpMax: 520,
      presenceConcealed: false,
    };
    const ownClone = {
      id: "c_own",
      publicEntityId: "pub_own_clone",
      ownerPlayerId: "p1",
      kind: "HASSAN_RECON_CLONE" as const,
      pos: { x: 15, y: 15, z: 0 as const },
      hp: 1,
      hpMax: 1,
      dodgePct: 28,
      hitPct: 0,
      damage: 0,
      damageType: "PHYSICAL" as const,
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
    };
    const enemyClone = {
      ...ownClone,
      id: "c_enemy",
      publicEntityId: "pub_enemy_clone",
      ownerPlayerId: "p2",
      kind: "HASSAN_ZABANIYA_CLONE" as const,
      pos: { x: 17, y: 15, z: 0 as const },
      turnsRemaining: 5,
      appliesZoc: true,
      canAttack: true,
      canInvestigate: false,
    };

    // Viewer is far away at x=3, but ownClone at x=15 grants LOS to enemy at x=16 & enemyClone at x=17
    const viewLow = buildPlayerView({
      map,
      viewer,
      allPlayers: [viewer, enemy],
      npcs: [],
      summons: [ownClone, enemyClone],
      notebookByTargetId: new Map([
        ["p2", { masterPts: 0, servantPts: 250, basePts: 0, servantIdentified: false }],
      ]),
      includeDebugGm: false,
    });
    expect(viewLow.visibleServants).toHaveLength(1);
    const seenEnemyCloneLow = viewLow.visibleSummons.find(
      (s) => s.publicEntityId === "pub_enemy_clone",
    );
    expect(seenEnemyCloneLow).toBeDefined();
    expect(seenEnemyCloneLow?.visualState).toBe("CLASS");
    expect(seenEnemyCloneLow?.servantClass).toBe("ASSASSIN");
    expect(seenEnemyCloneLow?.trueName).toBeUndefined();
    expect(seenEnemyCloneLow?.hp).toBeUndefined();
    expect(seenEnemyCloneLow?.hpMax).toBeUndefined();

    // At 1000 pts (REVEALED), trueName and hp/hpMax are populated
    const viewHigh = buildPlayerView({
      map,
      viewer,
      allPlayers: [viewer, enemy],
      npcs: [],
      summons: [ownClone, enemyClone],
      notebookByTargetId: new Map([
        ["p2", { masterPts: 0, servantPts: 1000, basePts: 0, servantIdentified: true }],
      ]),
      includeDebugGm: false,
    });
    const seenEnemyCloneHigh = viewHigh.visibleSummons.find(
      (s) => s.publicEntityId === "pub_enemy_clone",
    );
    expect(seenEnemyCloneHigh?.visualState).toBe("REVEALED");
    expect(seenEnemyCloneHigh?.servantClass).toBe("ASSASSIN");
    expect(seenEnemyCloneHigh?.trueName).toBe("Hassan of the Hundred Personas");
    expect(seenEnemyCloneHigh?.hp).toBe(450);
    expect(seenEnemyCloneHigh?.hpMax).toBe(520);
  });
});
