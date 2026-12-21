import { describe, expect, it } from "vitest";
import {
  DAY_TURNS,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  NIGHT_TURNS,
  SEMANTIC_COLORS,
  TURNS_PER_DAY,
  computeBoundedBreachTarget,
  computeFinalDamage,
  computeHitChance,
  computeIdentifyServantTarget,
  computeMasterDerived,
  computeServantDerived,
  computeSprintStaminaCost,
  computeTetherUpkeepMultiplier,
  getAffordableSprintSteps,
  getMasterMoveBudget,
  getMasterRank,
  getMinSprintStepCost,
  getServantMoveBudget,
  getServantRank,
  getTurnTimeInfo,
  parseSemanticText,
  validateMasterPool,
} from "../index.js";

describe("Set 01 Fate/Zero data & formulas", () => {
  it("validates all 7 Masters have exact 300 point pool and valid bounds", () => {
    expect(FATE_ZERO_MASTERS).toHaveLength(7);
    for (const master of FATE_ZERO_MASTERS) {
      const check = validateMasterPool(master.stats);
      expect(check.errors, `Master ${master.id} errors`).toEqual([]);
      expect(check.valid).toBe(true);
      expect(check.total).toBe(300);
    }
  });

  it("computes exact rank boundaries for Masters (0-100) and Servants (0-1000)", () => {
    expect(getMasterRank(5)).toBe("E-");
    expect(getMasterRank(10)).toBe("E");
    expect(getMasterRank(35)).toBe("C-");
    expect(getMasterRank(65)).toBe("B+");
    expect(getMasterRank(95)).toBe("S");
    expect(getMasterRank(100)).toBe("S+");

    expect(getServantRank(140)).toBe("E+");
    expect(getServantRank(580)).toBe("B");
    expect(getServantRank(600)).toBe("B+");
    expect(getServantRank(920)).toBe("S");
    expect(getServantRank(980)).toBe("S+");
  });

  it("computes exact derived stats for Kiritsugu, Kirei, and Waver", () => {
    const kiritsugu = FATE_ZERO_MASTERS.find((m) => m.id === "kiritsugu")!;
    const kirei = FATE_ZERO_MASTERS.find((m) => m.id === "kirei")!;
    const waver = FATE_ZERO_MASTERS.find((m) => m.id === "waver")!;

    const kiritDerived = computeMasterDerived(kiritsugu.stats, kiritsugu.passiveFlags);
    expect(kiritDerived.hpMax).toBe(200);
    expect(kiritDerived.manaMax).toBe(160);
    expect(kiritDerived.staminaMax).toBe(160);
    expect(kiritDerived.hitRanged).toBe(102);
    expect(kiritDerived.mov).toBe(5);
    expect(kiritDerived.combatSprintMov).toBe(10);
    expect(kiritDerived.explorationMov).toBe(10);
    expect(kiritDerived.explorationSprintMov).toBe(18);

    const kireiDerived = computeMasterDerived(kirei.stats, kirei.passiveFlags);
    expect(kireiDerived.hpMax).toBe(460);
    expect(kireiDerived.staminaMax).toBe(340);

    const waverDerived = computeMasterDerived(waver.stats, waver.passiveFlags);
    expect(waverDerived.notebookSpeed).toBe(1.75);
    expect(
      computeBoundedBreachTarget(waver.stats.int, 4, waver.passiveFlags?.waverBreachBonus ?? 0),
    ).toBe(72);
  });

  it("validates all 8 Servants including Artoria and Gilgamesh", () => {
    expect(FATE_ZERO_SERVANTS).toHaveLength(8);
    const artoria = FATE_ZERO_SERVANTS.find((s) => s.id === "artoria")!;
    const gilga = FATE_ZERO_SERVANTS.find((s) => s.id === "gilgamesh")!;

    const artoriaDerived = computeServantDerived(artoria.stats, artoria);
    expect(artoriaDerived.hpMax).toBe(900);
    expect(artoriaDerived.manaMax).toBe(940);
    expect(artoriaDerived.mov).toBe(6);
    expect(artoriaDerived.explorationMov).toBe(12);

    const gilgaDerived = computeServantDerived(gilga.stats, gilga);
    expect(gilgaDerived.tetherRange).toBe(35);
    expect(computeTetherUpkeepMultiplier(40, gilgaDerived.tetherRange)).toBe(1.5);
    expect(computeTetherUpkeepMultiplier(20, 15)).toBe(1.5);
  });

  it("computes hit chance, damage, and identify servant targets", () => {
    expect(computeHitChance(93, 28, 10)).toBe(75);
    expect(computeHitChance(150, 5, 0)).toBe(98);
    expect(computeHitChance(10, 50, 0)).toBe(20);

    expect(
      computeFinalDamage({
        rawDamage: 100,
        critMult: 2,
        entityMult: 1,
        targetEndReductionPct: 20,
      }),
    ).toBe(160);

    expect(computeIdentifyServantTarget(100, 20)).toBe(0);
    expect(computeIdentifyServantTarget(100, 49)).toBe(0);
    expect(computeIdentifyServantTarget(100, 50)).toBe(65);
    expect(computeIdentifyServantTarget(100, 80)).toBe(90);
    expect(computeIdentifyServantTarget(40, 100)).toBe(100);
    expect(computeIdentifyServantTarget(35, 20)).toBe(0);
    expect(computeIdentifyServantTarget(35, 50)).toBe(33);
  });

  it("parses all 12 semantic tokens and preserves plain text", () => {
    const tokens = Object.keys(SEMANTIC_COLORS);
    expect(tokens).toHaveLength(12);

    const sample = tokens.map((t) => `{{${t}:val-${t}}}`).join(" | ");
    const parsed = parseSemanticText(`Start ${sample} End`);

    expect(parsed[0]).toEqual({ text: "Start " });
    const tokenized = parsed.filter((seg) => seg.token);
    expect(tokenized).toHaveLength(12);
    expect(parsed[parsed.length - 1]).toEqual({ text: " End" });
  });

  it("maps 24-turn day clock (10 Day + 14 Night) and Exploration vs Combat movement budgets", () => {
    expect(DAY_TURNS + NIGHT_TURNS).toBe(TURNS_PER_DAY);
    expect(TURNS_PER_DAY).toBe(24);

    expect(getTurnTimeInfo(1)).toEqual({
      turnInDay: 1,
      phase: "DAY",
      clockText: "06:00",
      minutesFromStart: 0,
    });
    expect(getTurnTimeInfo(10)).toEqual({
      turnInDay: 10,
      phase: "DAY",
      clockText: "16:48",
      minutesFromStart: 648,
    });
    expect(getTurnTimeInfo(11)).toEqual({
      turnInDay: 11,
      phase: "NIGHT",
      clockText: "18:00",
      minutesFromStart: 720,
    });
    expect(getTurnTimeInfo(24).phase).toBe("NIGHT");
    expect(getTurnTimeInfo(24).clockText).toBe("05:09");

    expect(getMasterMoveBudget("EXPLORATION", false)).toBe(10);
    expect(getMasterMoveBudget("EXPLORATION", true)).toBe(18);
    expect(getMasterMoveBudget("COMBAT", false)).toBe(5);
    expect(getMasterMoveBudget("COMBAT", true)).toBe(10);

    expect(getServantMoveBudget(6, "EXPLORATION")).toBe(12);
    expect(getServantMoveBudget(6, "COMBAT")).toBe(6);

    // Proportional Sprint Stamina scaling (cap 50 Sta)
    expect(computeSprintStaminaCost(10, "EXPLORATION")).toBe(0);
    expect(computeSprintStaminaCost(11, "EXPLORATION")).toBe(6);
    expect(computeSprintStaminaCost(14, "EXPLORATION")).toBe(25);
    expect(computeSprintStaminaCost(18, "EXPLORATION")).toBe(50);

    expect(computeSprintStaminaCost(5, "COMBAT")).toBe(0);
    expect(computeSprintStaminaCost(6, "COMBAT")).toBe(10);
    expect(computeSprintStaminaCost(10, "COMBAT")).toBe(50);

    expect(getMinSprintStepCost("EXPLORATION")).toBe(6);
    expect(getMinSprintStepCost("COMBAT")).toBe(10);
    expect(getAffordableSprintSteps("EXPLORATION", 25)).toBe(14);
    expect(getAffordableSprintSteps("EXPLORATION", 50)).toBe(18);
    expect(getAffordableSprintSteps("COMBAT", 30)).toBe(8);
  });

  it("defaults turn duration to 35s and clamps configurable durations to [30s, 60s]", async () => {
    const { TURN_DURATION_MS, clampTurnDurationMs } = await import("./formulas.js");
    expect(TURN_DURATION_MS).toBe(35_000);
    expect(clampTurnDurationMs(undefined)).toBe(35_000);
    expect(clampTurnDurationMs(Number.NaN)).toBe(35_000);
    expect(clampTurnDurationMs(10_000)).toBe(30_000);
    expect(clampTurnDurationMs(30_000)).toBe(30_000);
    expect(clampTurnDurationMs(35_000)).toBe(35_000);
    expect(clampTurnDurationMs(44_600)).toBe(45_000);
    expect(clampTurnDurationMs(60_000)).toBe(60_000);
    expect(clampTurnDurationMs(120_000)).toBe(60_000);
  });
});
