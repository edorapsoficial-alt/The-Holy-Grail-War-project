import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GridCoord } from "@hgw/shared";
import {
  CHARACTER_SFX_METADATA,
  CORE_SFX_METADATA,
  applyAudioSettings,
  getEffectiveMusicGain,
  getEffectiveSfxGain,
  isAudioSleepMuted,
  playCharacterSfx,
  playHoverSfx,
  playSfxCue,
  resolveCharacterSfxKind,
  setAudioSleepMuted,
  type CoreSfxKind,
  type MasterSfxKind,
  type ServantSfxKind,
} from "./soundEngine.js";
import {
  VFX_PRESET_CATALOG,
  extractVfxFromResolutionEvents,
} from "../vfx/vfxCatalog.js";

interface MockAudioStats {
  oscillators: number;
  gains: number;
  bufferSources: number;
  filters: number;
  starts: number;
}

function createMockAudioContext(stats: MockAudioStats): AudioContext {
  const makeAudioParam = () => ({
    value: 1,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  });

  const makeNode = () => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const ctx = {
    currentTime: 0,
    sampleRate: 44100,
    state: "running",
    destination: makeNode(),
    resume: vi.fn(() => Promise.resolve()),
    createOscillator: vi.fn(() => {
      stats.oscillators += 1;
      return {
        ...makeNode(),
        type: "sine",
        frequency: makeAudioParam(),
        detune: makeAudioParam(),
        start: vi.fn(() => {
          stats.starts += 1;
        }),
        stop: vi.fn(),
      };
    }),
    createGain: vi.fn(() => {
      stats.gains += 1;
      return {
        ...makeNode(),
        gain: makeAudioParam(),
      };
    }),
    createBiquadFilter: vi.fn(() => {
      stats.filters += 1;
      return {
        ...makeNode(),
        type: "lowpass",
        frequency: makeAudioParam(),
        Q: makeAudioParam(),
      };
    }),
    createBuffer: vi.fn((channels: number, length: number, sampleRate: number) => ({
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: vi.fn(() => new Float32Array(length)),
    })),
    createBufferSource: vi.fn(() => {
      stats.bufferSources += 1;
      return {
        ...makeNode(),
        buffer: null,
        start: vi.fn(() => {
          stats.starts += 1;
        }),
        stop: vi.fn(),
      };
    }),
  };

  return ctx as unknown as AudioContext;
}

describe("Procedural Audio Pack & soundEngine facade", () => {
  const stats: MockAudioStats = {
    oscillators: 0,
    gains: 0,
    bufferSources: 0,
    filters: 0,
    starts: 0,
  };

  beforeEach(() => {
    stats.oscillators = 0;
    stats.gains = 0;
    stats.bufferSources = 0;
    stats.filters = 0;
    stats.starts = 0;

    const MockCtxCtor = vi.fn(() => createMockAudioContext(stats));
    vi.stubGlobal("window", {
      AudioContext: MockCtxCtor,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn(),
      setTimeout: vi.fn(() => 1),
      clearTimeout: vi.fn(),
    });

    setAudioSleepMuted(false);
    applyAudioSettings({
      muted: false,
      masterVolume: 80,
      musicVolume: 65,
      sfxVolume: 85,
    });
  });

  afterEach(() => {
    setAudioSleepMuted(false);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("synthesizes all 6 basic combat SFX cues", () => {
    const basicCombatCues: CoreSfxKind[] = [
      "hit",
      "impact",
      "heal",
      "status",
      "shield",
      "crit",
    ];

    for (const cue of basicCombatCues) {
      expect(CORE_SFX_METADATA.some((entry) => entry.id === cue)).toBe(true);
      const beforeStarts = stats.starts;
      playSfxCue(cue);
      expect(stats.starts).toBeGreaterThan(beforeStarts);
    }
  });

  it("synthesizes UI SFX cues (ui_hover, ui_click) and debounces playHoverSfx at 45ms", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);

    const beforeClick = stats.starts;
    playSfxCue("ui_click");
    expect(stats.starts).toBeGreaterThan(beforeClick);

    const beforeHover1 = stats.starts;
    playHoverSfx();
    const afterHover1 = stats.starts;
    expect(afterHover1).toBeGreaterThan(beforeHover1);

    // Within 45ms window: debounced
    vi.advanceTimersByTime(20);
    playHoverSfx();
    expect(stats.starts).toBe(afterHover1);

    // Past 45ms window: fires again
    vi.advanceTimersByTime(30);
    playHoverSfx();
    expect(stats.starts).toBeGreaterThan(afterHover1);
  });

  it("synthesizes all 4 transition SFX cues", () => {
    const transitionCues: CoreSfxKind[] = [
      "transition_screen",
      "transition_day",
      "transition_night",
      "transition_summon",
    ];

    for (const cue of transitionCues) {
      expect(
        CORE_SFX_METADATA.some(
          (entry) => entry.id === cue && entry.category === "TRANSITION",
        ),
      ).toBe(true);
      const beforeStarts = stats.starts;
      playSfxCue(cue);
      expect(stats.starts).toBeGreaterThan(beforeStarts);
    }
  });

  it("synthesizes all 7 Master SFX cues", () => {
    const masterCues: MasterSfxKind[] = [
      "master_kiritsugu",
      "master_kirei",
      "master_tokiomi",
      "master_kayneth",
      "master_waver",
      "master_kariya",
      "master_ryuunosuke",
    ];

    for (const cue of masterCues) {
      expect(
        CHARACTER_SFX_METADATA.some(
          (entry) => entry.id === cue && entry.group === "MASTER",
        ),
      ).toBe(true);
      const beforeStarts = stats.starts;
      playSfxCue(cue);
      expect(stats.starts).toBeGreaterThan(beforeStarts);
    }
  });

  it("synthesizes all 8 Servant SFX cues", () => {
    const servantCues: ServantSfxKind[] = [
      "servant_artoria",
      "servant_gilgamesh",
      "servant_diarmuid",
      "servant_iskandar",
      "servant_gilles",
      "servant_hassan",
      "servant_lancelot",
      "servant_bb",
    ];

    for (const cue of servantCues) {
      expect(
        CHARACTER_SFX_METADATA.some(
          (entry) => entry.id === cue && entry.group === "SERVANT",
        ),
      ).toBe(true);
      const beforeStarts = stats.starts;
      playSfxCue(cue);
      expect(stats.starts).toBeGreaterThan(beforeStarts);
    }
  });

  it("resolves character IDs via resolveCharacterSfxKind and plays them via playCharacterSfx", () => {
    expect(resolveCharacterSfxKind("kiritsugu")).toBe("master_kiritsugu");
    expect(resolveCharacterSfxKind("  ARTORIA  ")).toBe("servant_artoria");
    expect(resolveCharacterSfxKind("ryunosuke")).toBe("master_ryuunosuke");
    expect(resolveCharacterSfxKind("B.B.")).toBe("servant_bb");
    expect(resolveCharacterSfxKind("master_kirei")).toBe("master_kirei");
    expect(resolveCharacterSfxKind("servant_gilgamesh")).toBe("servant_gilgamesh");
    expect(resolveCharacterSfxKind("unknown_hero")).toBeNull();
    expect(resolveCharacterSfxKind(null)).toBeNull();
    expect(resolveCharacterSfxKind(undefined)).toBeNull();

    const beforePlay = stats.starts;
    playCharacterSfx("iskandar");
    expect(stats.starts).toBeGreaterThan(beforePlay);

    const afterPlay = stats.starts;
    playCharacterSfx("nonexistent");
    expect(stats.starts).toBe(afterPlay);
  });

  it("suppresses non-alarm SFX during sleep mute while allowing alert_watched and wake_alarm", () => {
    setAudioSleepMuted(true);
    expect(isAudioSleepMuted()).toBe(true);

    const suppressedCues: Parameters<typeof playSfxCue>[0][] = [
      "hit",
      "ui_click",
      "transition_night",
      "master_kiritsugu",
      "servant_artoria",
    ];
    for (const cue of suppressedCues) {
      const before = stats.starts;
      playSfxCue(cue);
      expect(stats.starts).toBe(before);
    }

    const beforeWatched = stats.starts;
    playSfxCue("alert_watched");
    expect(stats.starts).toBeGreaterThan(beforeWatched);

    const beforeWake = stats.starts;
    playSfxCue("wake_alarm");
    expect(stats.starts).toBeGreaterThan(beforeWake);
  });

  it("computes effective music and SFX gains with clamping and mute override", () => {
    applyAudioSettings({
      muted: false,
      masterVolume: 50,
      musicVolume: 60,
      sfxVolume: 80,
    });
    expect(getEffectiveMusicGain()).toBeCloseTo(0.3, 5);
    expect(getEffectiveSfxGain()).toBeCloseTo(0.4, 5);

    applyAudioSettings({
      muted: true,
      masterVolume: 100,
      musicVolume: 100,
      sfxVolume: 100,
    });
    expect(getEffectiveMusicGain()).toBe(0);
    expect(getEffectiveSfxGain()).toBe(0);

    applyAudioSettings({
      muted: false,
      masterVolume: 150,
      musicVolume: -10,
      sfxVolume: 120,
    });
    expect(getEffectiveMusicGain()).toBe(0);
    expect(getEffectiveSfxGain()).toBe(1);
  });
});

describe("vfxCatalog character & combat SFX bindings", () => {
  const ORIGIN: GridCoord = { x: 4, y: 4, z: 0 };
  const TARGET: GridCoord = { x: 8, y: 4, z: 0 };

  it("maps signature VFX presets to bespoke character & basic SFX cues", () => {
    expect(VFX_PRESET_CATALOG.excalibur_beam.sfxCue).toBe("servant_artoria");
    expect(VFX_PRESET_CATALOG.gate_of_babylon.sfxCue).toBe("servant_gilgamesh");
    expect(VFX_PRESET_CATALOG.enkidu_chains.sfxCue).toBe("servant_gilgamesh");
    expect(VFX_PRESET_CATALOG.strike_air.sfxCue).toBe("servant_artoria");
    expect(VFX_PRESET_CATALOG.origin_bullet.sfxCue).toBe("master_kiritsugu");
    expect(VFX_PRESET_CATALOG.explosive_blast.sfxCue).toBe("impact");
    expect(VFX_PRESET_CATALOG.jewel_burst.sfxCue).toBe("master_tokiomi");
    expect(VFX_PRESET_CATALOG.gordius_wheel.sfxCue).toBe("servant_iskandar");
    expect(VFX_PRESET_CATALOG.ccc_glitch.sfxCue).toBe("servant_bb");
    expect(VFX_PRESET_CATALOG.bounded_field_pulse.sfxCue).toBe("shield");
    expect(VFX_PRESET_CATALOG.basic_slash.sfxCue).toBe("hit");
    expect(VFX_PRESET_CATALOG.disguise_swap.sfxCue).toBe("disguise_swap");
  });

  it("emits heal, shield, status, crit, and character SFX cues from resolution event lines", () => {
    const bundle = extractVfxFromResolutionEvents(
      [
        "Kayneth activated Volumen +30 shield.",
        "Artoria healed +25 HP.",
        "Diarmuid struck with Gae Dearg for 50 dmg (SILENCED).",
        "CRIT! Lancelot swung Arondight for 120 dmg.",
        "Kirei threw Black Keys for 35 dmg.",
      ],
      ORIGIN,
      TARGET,
      5000,
    );

    expect(bundle.sfxCues).toContain("shield");
    expect(bundle.sfxCues).toContain("heal");
    expect(bundle.sfxCues).toContain("status");
    expect(bundle.sfxCues).toContain("crit");
    expect(bundle.sfxCues).toContain("crit_hit");
    expect(bundle.sfxCues).toContain("master_kayneth");
    expect(bundle.sfxCues).toContain("servant_artoria");
    expect(bundle.sfxCues).toContain("servant_diarmuid");
    expect(bundle.sfxCues).toContain("servant_lancelot");
    expect(bundle.sfxCues).toContain("master_kirei");
  });
});
