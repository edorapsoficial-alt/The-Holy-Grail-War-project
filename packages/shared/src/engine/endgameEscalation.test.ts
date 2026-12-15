import { describe, expect, it } from "vitest";
import { createCityMap, getSectorAt } from "../data/maps/cityMap.js";
import type { GridCoord } from "../types/map.js";
import {
  applyDay14GrailStormDrain,
  buildEndgameEscalationForViewer,
  pickGrailSectorId,
} from "./endgameEscalation.js";
import { buildPlayerView, type NotebookProgressRecord, type PlayerViewPlayerSource } from "./fogOfKnowledge.js";

function findSectorCenter(map: ReturnType<typeof createCityMap>, sectorId: number): GridCoord {
  const sec = map.sectors?.find((s) => s.id === sectorId);
  if (!sec) throw new Error(`Missing sector ${sectorId}`);
  const x = sec.hexCenter ? Math.round(sec.hexCenter.x) : Math.floor(sec.bounds.x + sec.bounds.width / 2);
  const y = sec.hexCenter ? Math.round(sec.hexCenter.y) : Math.floor(sec.bounds.y + sec.bounds.height / 2);
  return { x, y, z: 0 };
}

describe("endgameEscalation", () => {
  const map = createCityMap("PRESET_A");

  it("pickGrailSectorId is deterministic and bounded 1..9", () => {
    const a1 = pickGrailSectorId("ROOM_ALPHA_SEED");
    const a2 = pickGrailSectorId("ROOM_ALPHA_SEED");
    expect(a1).toBe(a2);
    expect(a1).toBeGreaterThanOrEqual(1);
    expect(a1).toBeLessThanOrEqual(9);

    for (let i = 0; i < 30; i++) {
      const s = pickGrailSectorId(`seed_${i}_test`);
      expect(s).toBeGreaterThanOrEqual(1);
      expect(s).toBeLessThanOrEqual(9);
    }
  });

  it("Day 10 exposes exact district alive counts and Fog-redacted knownMasters (100% Notebook only)", () => {
    const s1 = findSectorCenter(map, 1);
    const s3 = findSectorCenter(map, 3);
    expect(getSectorAt(map, s1.x, s1.y)?.id).toBe(1);
    expect(getSectorAt(map, s3.x, s3.y)?.id).toBe(3);

    const players = [
      {
        playerId: "p1",
        slotIndex: 1,
        displayName: "Kiritsugu",
        masterTitle: "Magus Killer",
        pos: s1,
        eliminated: false,
      },
      {
        playerId: "p2",
        slotIndex: 2,
        displayName: "Kirei",
        masterTitle: "Executor",
        pos: s3,
        eliminated: false,
      },
      {
        playerId: "p3",
        slotIndex: 3,
        displayName: "Waver",
        masterTitle: "Clock Tower",
        pos: s3,
        eliminated: false,
      },
      {
        playerId: "p4",
        slotIndex: 4,
        displayName: "Tokiomi",
        masterTitle: "Tohsaka",
        pos: s3,
        eliminated: true,
      },
    ];

    const notebook = new Map<string, NotebookProgressRecord>([
      ["p2", { masterPts: 1000, servantPts: 200, basePts: 0, servantIdentified: false }],
      ["p3", { masterPts: 650, servantPts: 0, basePts: 0, servantIdentified: false }],
    ]);

    const day9 = buildEndgameEscalationForViewer({
      map,
      day: 9,
      dayPhase: "NIGHT",
      grailSectorId: 5,
      players,
      viewerPlayerId: "p1",
      notebookByTargetId: notebook,
    });
    expect(day9.day10Active).toBe(false);
    expect(day9.day12Active).toBe(false);
    expect(day9.grailSectorId).toBeNull();
    expect(day9.districtCounts).toHaveLength(0);

    const day10 = buildEndgameEscalationForViewer({
      map,
      day: 10,
      dayPhase: "DAY",
      grailSectorId: 5,
      players,
      viewerPlayerId: "p1",
      notebookByTargetId: notebook,
    });
    expect(day10.day10Active).toBe(true);
    expect(day10.day12Active).toBe(false);
    expect(day10.day14NightActive).toBe(false);
    expect(day10.grailSectorId).toBeNull();
    expect(day10.districtCounts).toHaveLength(9);

    const sec1 = day10.districtCounts.find((d) => d.sectorId === 1)!;
    expect(sec1.aliveMasterCount).toBe(1);
    expect(sec1.knownMasters.map((m) => m.displayName)).toEqual(["Kiritsugu"]);

    const sec3 = day10.districtCounts.find((d) => d.sectorId === 3)!;
    // p2 (alive) + p3 (alive) = 2; p4 is eliminated so excluded
    expect(sec3.aliveMasterCount).toBe(2);
    // Only p2 is at 100% (1000 pts); p3 (650 pts) must NOT leak
    expect(sec3.knownMasters).toEqual([
      { slotIndex: 2, displayName: "Kirei", masterTitle: "Executor" },
    ]);
  });

  it("Day 12 reveals Grail sector and enables universal LOS highlight preserving known vs redacted labels", () => {
    const origin = findSectorCenter(map, 5);
    const nearby1: GridCoord = { x: origin.x + 1, y: origin.y, z: 0 };
    const nearby2: GridCoord = { x: origin.x, y: origin.y + 1, z: 0 };

    const escalation = buildEndgameEscalationForViewer({
      map,
      day: 12,
      dayPhase: "DAY",
      grailSectorId: 5,
      players: [],
      viewerPlayerId: "p1",
    });
    expect(escalation.day12Active).toBe(true);
    expect(escalation.grailSectorId).toBe(5);
    expect(escalation.grailSectorName).toBeTruthy();

    const makePlayer = (
      playerId: string,
      slotIndex: number,
      displayName: string,
      pos: GridCoord,
    ): PlayerViewPlayerSource => ({
      slotIndex,
      playerId,
      publicEntityId: `ent_${playerId}`,
      publicServantId: `srv_${playerId}`,
      appearanceId: "civ_01",
      displayName,
      masterId: "kiritsugu",
      masterTitle: "Magus Killer",
      servantId: "artoria",
      servantClass: "SABER",
      servantTrueName: "Artoria Pendragon",
      pos,
      lastMoveDistance: 0,
      sprintedLastTurn: false,
      servantMaterialized: false,
      servantPos: pos,
    });

    const allPlayers: PlayerViewPlayerSource[] = [
      makePlayer("p1", 1, "Kiritsugu", origin),
      makePlayer("p2", 2, "Kirei", nearby1),
      makePlayer("p3", 3, "Waver", nearby2),
    ];

    const notebook = new Map<string, NotebookProgressRecord>([
      ["p2", { masterPts: 1000, servantPts: 0, basePts: 0, servantIdentified: false }],
      ["p3", { masterPts: 300, servantPts: 0, basePts: 0, servantIdentified: false }],
    ]);

    const view = buildPlayerView({
      map,
      viewer: { playerId: "p1", pos: origin },
      allPlayers,
      npcs: [],
      notebookByTargetId: notebook,
      dayPhase: "DAY",
      day12UniversalHighlight: true,
      includeDebugGm: false,
    });

    const p2Civ = view.visibleCivilians.find((c) => c.publicEntityId === "ent_p2");
    const p3Civ = view.visibleCivilians.find((c) => c.publicEntityId === "ent_p3");
    expect(p2Civ?.highlightedMasterName).toBe("Kirei");
    expect(p3Civ?.highlightedMasterName).toBe("Rival Master #3");
  });

  it("Day 14 Night drains -15% Max HP/Mana outside Grail sector, spares inside, and triggers elimination / Spirit Form", () => {
    const grailPos = findSectorCenter(map, 5);
    const outsidePos = findSectorCenter(map, 2);

    const makeDrainPlayer = (overrides: Partial<Parameters<typeof applyDay14GrailStormDrain>[0]["players"][number]>) => ({
      playerId: "p_default",
      displayName: "Master",
      pos: outsidePos,
      hp: 100,
      hpMax: 100,
      mana: 100,
      manaMax: 100,
      eliminated: false,
      servantMaterialized: false,
      servantPos: outsidePos,
      servantHp: 200,
      servantHpMax: 200,
      servantMana: 200,
      servantManaMax: 200,
      ...overrides,
    });

    // Day 14 DAY does not trigger storm
    const dayResult = applyDay14GrailStormDrain({
      map,
      day: 14,
      dayPhase: "DAY",
      grailSectorId: 5,
      turnNumber: 100,
      players: [makeDrainPlayer({ playerId: "p_day" })],
    });
    expect(dayResult.active).toBe(false);

    const safeInside = makeDrainPlayer({
      playerId: "p_safe",
      displayName: "SafeMaster",
      pos: grailPos,
      servantMaterialized: true,
      servantPos: grailPos,
    });
    const drainedOutside = makeDrainPlayer({
      playerId: "p_out",
      displayName: "OutMaster",
      pos: outsidePos,
      servantMaterialized: true,
      servantPos: outsidePos,
      servantMana: 20, // 15% of 200 = 30 -> collapses Servant to Spirit Form
    });
    const lethalOutside = makeDrainPlayer({
      playerId: "p_lethal",
      displayName: "LethalMaster",
      pos: outsidePos,
      hp: 10, // 15% of 100 = 15 -> eliminated
      hpMax: 100,
      deathstruckTokens: 0,
      servantMaterialized: true,
      servantPos: outsidePos,
    });

    const nightResult = applyDay14GrailStormDrain({
      map,
      day: 14,
      dayPhase: "NIGHT",
      grailSectorId: 5,
      turnNumber: 112,
      players: [safeInside, drainedOutside, lethalOutside],
    });

    expect(nightResult.active).toBe(true);

    // Inside Grail sector: completely immune
    expect(safeInside.hp).toBe(100);
    expect(safeInside.mana).toBe(100);
    expect(safeInside.servantHp).toBe(200);
    expect(safeInside.servantMana).toBe(200);
    expect(nightResult.alerts.some((a) => a.recipientPlayerId === "p_safe")).toBe(false);

    // Outside Grail sector: -15% Max HP & -15% Max Mana on Master + materialized Servant
    expect(drainedOutside.hp).toBe(85);
    expect(drainedOutside.mana).toBe(85);
    expect(drainedOutside.servantHp).toBe(170);
    expect(drainedOutside.servantMana).toBe(0);
    expect(drainedOutside.servantMaterialized).toBe(false);
    expect(nightResult.alerts.some((a) => a.recipientPlayerId === "p_out" && a.kind === "GRAIL_STORM_DRAIN")).toBe(true);

    // Lethal drain eliminates Master and dematerializes Servant
    expect(lethalOutside.hp).toBe(0);
    expect(lethalOutside.eliminated).toBe(true);
    expect(lethalOutside.servantMaterialized).toBe(false);
    expect(nightResult.eliminations.map((e) => e.victimPlayerId)).toEqual(["p_lethal"]);
  });
});
