import { describe, expect, it } from "vitest";
import {
  buildPersonalizedTurnReplay,
  clipPathToContiguousVisibleTail,
  type AuthoritativeTurnReplayData,
} from "./turnReplay.js";
import type { GridCoord } from "../types/map.js";

function makeBaseReplayData(): AuthoritativeTurnReplayData {
  return {
    turnNumber: 7,
    playerMasterPaths: {
      p1: [
        { x: 10, y: 10, z: 0 },
        { x: 11, y: 10, z: 0 },
        { x: 12, y: 10, z: 0 },
      ],
      p2: [
        { x: 1, y: 10, z: 0 }, // hidden behind wall
        { x: 2, y: 10, z: 0 }, // hidden behind wall
        { x: 13, y: 10, z: 0 }, // ignore jump, replace in specific test
      ],
      p3: [
        { x: 40, y: 40, z: 0 },
        { x: 41, y: 40, z: 0 },
      ],
    },
    playerMasterSprinted: {
      p1: false,
      p2: true,
      p3: false,
    },
    playerServantPaths: {
      p1: [
        { x: 10, y: 11, z: 0 },
        { x: 11, y: 11, z: 0 },
      ],
      p2: [
        { x: 15, y: 10, z: 0 },
        { x: 16, y: 10, z: 0 },
      ],
      p3: [
        { x: 45, y: 45, z: 0 },
        { x: 46, y: 45, z: 0 },
      ],
    },
    playerServantMaterialized: {
      p1: true,
      p2: true,
      p3: true,
    },
    playerServantPresenceConcealed: {
      p1: false,
      p2: false,
      p3: false,
    },
    playerServantRevealed: {
      p1: true,
      p2: true,
      p3: false,
    },
    playerPublicEntityIds: {
      p1: "ent_p1_secret",
      p2: "ent_rival_02",
      p3: "ent_hidden_03",
    },
    playerPublicServantIds: {
      p1: "srv_p1_secret",
      p2: "srv_rival_02",
      p3: "srv_hidden_03",
    },
    playerEndPos: {
      p1: { x: 12, y: 10, z: 0 },
      p2: { x: 13, y: 10, z: 0 },
      p3: { x: 41, y: 40, z: 0 },
    },
    playerEndServantPos: {
      p1: { x: 11, y: 11, z: 0 },
      p2: { x: 16, y: 10, z: 0 },
      p3: { x: 46, y: 45, z: 0 },
    },
    npcPathsByEntityId: {
      ent_npc_vis: [
        { x: 12, y: 12, z: 0 },
        { x: 13, y: 12, z: 0 },
        { x: 14, y: 12, z: 0 },
      ],
      ent_npc_hidden: [
        { x: 50, y: 50, z: 0 },
        { x: 51, y: 50, z: 0 },
      ],
    },
    events: [
      {
        phase: 4,
        visibility: "INVOLVED_OR_LOS",
        kind: "ATTACK_HIT",
        actorPlayerId: "p1",
        actorKind: "SERVANT",
        targetPlayerId: "p2",
        targetKind: "SERVANT",
        pos: { x: 11, y: 11, z: 0 },
        targetPos: { x: 16, y: 10, z: 0 },
        damage: 80,
      },
    ],
    queuedActionCues: [
      {
        playerId: "p1",
        actorKind: "MASTER",
        phase: 2,
        clip: "INVESTIGATE",
        pos: { x: 10, y: 10, z: 0 },
        targetPos: { x: 12, y: 12, z: 0 },
      },
      {
        // Covert rival Master action: MUST NEVER leak into replay!
        playerId: "p2",
        actorKind: "MASTER",
        phase: 2,
        clip: "INVESTIGATE",
        pos: { x: 13, y: 10, z: 0 },
        targetPos: { x: 12, y: 10, z: 0 },
      },
      {
        // Hidden rival Servant action: out of visibleServantIds -> MUST be stripped
        playerId: "p3",
        actorKind: "SERVANT",
        phase: 2,
        clip: "CAST_SKILL",
        pos: { x: 46, y: 45, z: 0 },
      },
    ],
  };
}

describe("Turn Replay (LOS & Fog of Knowledge Safety)", () => {
  it("clips hidden path prefixes behind walls and rejects teleports or layer jumps", () => {
    const path: GridCoord[] = [
      { x: 1, y: 10, z: 0 },
      { x: 2, y: 10, z: 0 },
      { x: 3, y: 10, z: 0 },
      { x: 4, y: 10, z: 0 },
    ];
    // Only tiles with x >= 3 are visible
    const clipped = clipPathToContiguousVisibleTail(
      path,
      { x: 4, y: 10, z: 0 },
      (t) => t.x >= 3,
    );
    expect(clipped).toEqual([
      { x: 3, y: 10, z: 0 },
      { x: 4, y: 10, z: 0 },
    ]);

    // Teleport gap > 2 tiles from last path entry to endPos returns []
    const teleported = clipPathToContiguousVisibleTail(
      path,
      { x: 20, y: 10, z: 0 },
      () => true,
    );
    expect(teleported).toEqual([]);

    // Layer change returns []
    const layerJump = clipPathToContiguousVisibleTail(
      [
        { x: 3, y: 10, z: 0 },
        { x: 3, y: 10, z: -1 },
      ],
      { x: 3, y: 10, z: -1 },
      () => true,
    );
    expect(layerJump).toEqual([]);
  });

  it("returns null when viewer is sleeping or turn number mismatches", () => {
    const data = makeBaseReplayData();
    expect(
      buildPersonalizedTurnReplay({
        data,
        expectedTurnNumber: 7,
        viewerPlayerId: "p1",
        viewerSleeping: true,
        viewerVisibleCivilianIds: new Set(["ent_rival_02"]),
        viewerVisibleServantIds: new Set(["srv_rival_02"]),
        viewerHasLos: () => true,
      }),
    ).toBeNull();

    expect(
      buildPersonalizedTurnReplay({
        data,
        expectedTurnNumber: 8,
        viewerPlayerId: "p1",
        viewerSleeping: false,
        viewerVisibleCivilianIds: new Set(["ent_rival_02"]),
        viewerVisibleServantIds: new Set(["srv_rival_02"]),
        viewerHasLos: () => true,
      }),
    ).toBeNull();
  });

  it("redacts rival identities, strips out-of-LOS entities, and hides covert rival Master cues", () => {
    const data = makeBaseReplayData();
    data.playerMasterPaths.p2 = [
      { x: 8, y: 10, z: 0 }, // hidden
      { x: 9, y: 10, z: 0 }, // hidden
      { x: 12, y: 10, z: 0 }, // gap > 2 -> skip unless contiguous; make contiguous:
    ];
    data.playerMasterPaths.p2 = [
      { x: 10, y: 10, z: 0 }, // hidden
      { x: 11, y: 10, z: 0 }, // visible
      { x: 12, y: 10, z: 0 }, // visible
      { x: 13, y: 10, z: 0 }, // visible
    ];

    const replay = buildPersonalizedTurnReplay({
      data,
      expectedTurnNumber: 7,
      viewerPlayerId: "p1",
      viewerSleeping: false,
      viewerVisibleCivilianIds: new Set(["ent_rival_02", "ent_npc_vis"]),
      viewerVisibleServantIds: new Set(["srv_rival_02"]),
      viewerHasLos: (tile) => tile.x >= 11 && tile.x <= 20,
    });

    expect(replay).not.toBeNull();
    const keys = replay!.moveTracks.map((t) => t.rigKey);
    expect(keys).toContain("self_master");
    expect(keys).toContain("self_servant");
    expect(keys).toContain("civ:ent_rival_02");
    expect(keys).toContain("civ:ent_npc_vis");
    expect(keys).toContain("srv:srv_rival_02");
    expect(keys).not.toContain("civ:ent_hidden_03");
    expect(keys).not.toContain("civ:ent_npc_hidden");
    expect(keys).not.toContain("srv:srv_hidden_03");

    // Rival Master path clipped strictly to LOS suffix (x >= 11)
    const p2Track = replay!.moveTracks.find((t) => t.rigKey === "civ:ent_rival_02")!;
    expect(p2Track.path).toEqual([
      { x: 11, y: 10, z: 0 },
      { x: 12, y: 10, z: 0 },
      { x: 13, y: 10, z: 0 },
    ]);
    expect(p2Track.sprint).toBe(true);

    // Zero playerId leaks in serialized payload
    const json = JSON.stringify(replay);
    expect(json).not.toContain('"p1"');
    expect(json).not.toContain('"p2"');
    expect(json).not.toContain('"p3"');

    // Self INVESTIGATE cue present; covert rival Master INVESTIGATE cue MUST NOT appear
    expect(
      replay!.actionCues.some(
        (c) => c.rigKey === "self_master" && c.clip === "INVESTIGATE" && c.phase === 2,
      ),
    ).toBe(true);
    expect(
      replay!.actionCues.some((c) => c.rigKey === "civ:ent_rival_02"),
    ).toBe(false);

    // Overt combat ATTACK_HIT emits CAST_SKILL on self_servant and HIT_REACT on srv:srv_rival_02
    expect(
      replay!.actionCues.some(
        (c) => c.rigKey === "self_servant" && c.clip === "CAST_SKILL" && c.phase === 4,
      ),
    ).toBe(true);
    expect(
      replay!.actionCues.some(
        (c) => c.rigKey === "srv:srv_rival_02" && c.clip === "HIT_REACT" && c.phase === 4,
      ),
    ).toBe(true);
  });
});
