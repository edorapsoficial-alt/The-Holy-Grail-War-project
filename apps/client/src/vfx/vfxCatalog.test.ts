import { describe, expect, it } from "vitest";
import type { GridCoord, PhaseLogEntry } from "@hgw/shared";
import {
  ALL_VFX_EFFECT_KINDS,
  VFX_PRESET_CATALOG,
  extractVfxFromResolutionEvents,
  formatPopupText,
} from "./vfxCatalog.js";
import type { VfxEffectKind } from "./vfxTypes.js";

const ORIGIN: GridCoord = { x: 10, y: 12, z: 0 };
const TARGET: GridCoord = { x: 14, y: 12, z: 0 };

describe("VFX_PRESET_CATALOG", () => {
  it("defines all 12 required VFX presets with valid metadata", () => {
    const expectedKinds: VfxEffectKind[] = [
      "excalibur_beam",
      "gate_of_babylon",
      "enkidu_chains",
      "strike_air",
      "origin_bullet",
      "explosive_blast",
      "jewel_burst",
      "gordius_wheel",
      "ccc_glitch",
      "bounded_field_pulse",
      "basic_slash",
      "disguise_swap",
    ];

    expect(ALL_VFX_EFFECT_KINDS).toHaveLength(12);
    for (const kind of expectedKinds) {
      const preset = VFX_PRESET_CATALOG[kind];
      expect(preset).toBeDefined();
      expect(preset.kind).toBe(kind);
      expect(preset.displayName.length).toBeGreaterThan(0);
      expect(preset.durationMs).toBeGreaterThanOrEqual(400);
      expect(preset.primaryColor).toBeGreaterThanOrEqual(0);
      expect(preset.sfxCue.length).toBeGreaterThan(0);
    }
  });
});

describe("formatPopupText", () => {
  it("formats damage, crit, shield, heal, mana, and status popups", () => {
    expect(formatPopupText("damage", 45)).toBe("-45");
    expect(formatPopupText("crit", 82)).toBe("CRIT -82");
    expect(formatPopupText("shield", 25)).toBe("+25 SHIELD");
    expect(formatPopupText("heal", 30)).toBe("+30 HP");
    expect(formatPopupText("mana", 40)).toBe("+40 MP");
    expect(formatPopupText("mana", -120)).toBe("-120 MP");
    expect(formatPopupText("status", "stunned")).toBe("STUNNED");
  });
});

describe("extractVfxFromResolutionEvents", () => {
  it("extracts all 12 VFX effect kinds from resolution event lines", () => {
    const sampleLines: Array<{ line: string; expected: VfxEffectKind }> = [
      { line: "Saber unleashed Excalibur on target for 140 dmg.", expected: "excalibur_beam" },
      { line: "Gilgamesh fired Gate of Babylon for 90 dmg.", expected: "gate_of_babylon" },
      { line: "Enkidu bound the target at (14,12,z=0) (BOUND).", expected: "enkidu_chains" },
      { line: "Saber released Strike Air for 55 dmg.", expected: "strike_air" },
      { line: "Kiritsugu fired Origin Bullet for 75 dmg.", expected: "origin_bullet" },
      { line: "C4 explosive detonated at (15,10,z=0) for 60 dmg.", expected: "explosive_blast" },
      { line: "Rin cast Jewel burst for 45 dmg.", expected: "jewel_burst" },
      { line: "Iskandar charged with Gordius Wheel for 85 dmg.", expected: "gordius_wheel" },
      { line: "BB triggered Cursed Cutting Crater (CCC) and drained 120 mana.", expected: "ccc_glitch" },
      { line: "Caster pulsed Bounded Field at (8,8,z=0).", expected: "bounded_field_pulse" },
      { line: "Lancelot used Disguise to swap appearance.", expected: "disguise_swap" },
      { line: "Berserker struck with Crushing Blow for 70 dmg.", expected: "basic_slash" },
    ];

    for (const { line, expected } of sampleLines) {
      const bundle = extractVfxFromResolutionEvents([line], ORIGIN, TARGET, 1000);
      expect(bundle.effects.some((e) => e.kind === expected)).toBe(true);
      expect(bundle.sfxCues.length).toBeGreaterThan(0);
    }

    const upkeepBundle = extractVfxFromResolutionEvents(
      ["Master's Invisible Air upkeep (-15 Servant Mana)."],
      ORIGIN,
      TARGET,
      1000,
    );
    expect(upkeepBundle.effects).toHaveLength(0);
  });

  it("extracts damage, crit, shield, heal, mana, and status popups from PhaseLogEntry[]", () => {
    const phases: PhaseLogEntry[] = [
      {
        phase: 2,
        phaseName: "Channeling & Traps",
        summary: "Defensive channeling",
        details: [
          "Kayneth activated Volumen +35 shield and healed 20 HP.",
          "Medea pulsed Bounded Field at (6,9,z=1) and gained +25 MP.",
        ],
      },
      {
        phase: 3,
        phaseName: "Combat & Noble Phantasms",
        summary: "Combat resolved",
        details: [
          "CRIT! Kiritsugu fired Origin Bullet from (4,4,z=0) to (9,5,z=1) for 95 dmg (STUNNED).",
          "BB cast CCC at (11,11,z=0) and drained 120 mana.",
        ],
      },
    ];

    const bundle = extractVfxFromResolutionEvents(phases, ORIGIN, TARGET, 2000);

    expect(bundle.effects.map((e) => e.kind)).toEqual([
      "bounded_field_pulse",
      "origin_bullet",
      "ccc_glitch",
    ]);

    const originBullet = bundle.effects[1];
    expect(originBullet.origin).toEqual({ x: 4, y: 4, z: 0 });
    expect(originBullet.target).toEqual({ x: 9, y: 5, z: 1 });

    expect(bundle.popups.map((p) => ({ kind: p.kind, text: p.text }))).toEqual([
      { kind: "shield", text: "+35 SHIELD" },
      { kind: "heal", text: "+20 HP" },
      { kind: "mana", text: "+25 MP" },
      { kind: "crit", text: "CRIT -95" },
      { kind: "status", text: "STUNNED" },
      { kind: "mana", text: "-120 MP" },
    ]);

    expect(bundle.sfxCues).toContain("crit_hit");
    expect(bundle.sfxCues).toContain("heal_buff");
    expect(bundle.sfxCues).toContain("spell_cast");
  });

  it("uses fallbackOrigin and fallbackTarget when log lines omit coordinates", () => {
    const bundle = extractVfxFromResolutionEvents(
      ["Saber unleashed Excalibur for 110 dmg."],
      ORIGIN,
      TARGET,
      3000,
    );

    expect(bundle.effects).toHaveLength(1);
    expect(bundle.effects[0].origin).toEqual(ORIGIN);
    expect(bundle.effects[0].target).toEqual(TARGET);
    expect(bundle.popups).toHaveLength(1);
    expect(bundle.popups[0].pos).toEqual(TARGET);
    expect(bundle.popups[0].text).toBe("-110");
  });
});
