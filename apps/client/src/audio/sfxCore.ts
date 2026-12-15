export type CoreSfxKind =
  // Basic Combat SFX
  | "hit"
  | "impact"
  | "heavy_impact"
  | "heal"
  | "heal_buff"
  | "status"
  | "shield"
  | "crit"
  | "crit_hit"
  // UI SFX
  | "ui_hover"
  | "ui_click"
  // Transition SFX
  | "transition_screen"
  | "transition_day"
  | "transition_night"
  | "transition_summon"
  // System / Tactical / Alert SFX
  | "countdown"
  | "turn_start"
  | "spell_cast"
  | "alert_watched"
  | "wake_alarm"
  | "phase_banner"
  | "disguise_swap"
  | "invalid_target";

export type CoreSfxCategory = "COMBAT" | "UI" | "TRANSITION" | "SYSTEM";

export interface CoreSfxMetadataEntry {
  id: CoreSfxKind;
  label: string;
  category: CoreSfxCategory;
}

export const CORE_SFX_METADATA: ReadonlyArray<CoreSfxMetadataEntry> = [
  // Combat
  { id: "hit", label: "Hit Strike", category: "COMBAT" },
  { id: "impact", label: "Impact", category: "COMBAT" },
  { id: "heavy_impact", label: "Heavy Impact", category: "COMBAT" },
  { id: "heal", label: "Heal Chime", category: "COMBAT" },
  { id: "heal_buff", label: "Heal & Buff", category: "COMBAT" },
  { id: "status", label: "Status Affliction", category: "COMBAT" },
  { id: "shield", label: "Barrier Shield", category: "COMBAT" },
  { id: "crit", label: "Critical Flash", category: "COMBAT" },
  { id: "crit_hit", label: "Critical Hit", category: "COMBAT" },
  // UI
  { id: "ui_hover", label: "UI Hover", category: "UI" },
  { id: "ui_click", label: "UI Click", category: "UI" },
  // Transition
  { id: "transition_screen", label: "Screen Transition", category: "TRANSITION" },
  { id: "transition_day", label: "Dawn Transition (Day)", category: "TRANSITION" },
  { id: "transition_night", label: "Dusk Transition (Night)", category: "TRANSITION" },
  { id: "transition_summon", label: "Servant Summon", category: "TRANSITION" },
  // System / Tactical / Alert
  { id: "countdown", label: "Countdown Tick", category: "SYSTEM" },
  { id: "turn_start", label: "Turn Start", category: "SYSTEM" },
  { id: "spell_cast", label: "Spell Cast", category: "SYSTEM" },
  { id: "alert_watched", label: "Watched Alert", category: "SYSTEM" },
  { id: "wake_alarm", label: "Wake Alarm", category: "SYSTEM" },
  { id: "phase_banner", label: "Phase Banner", category: "SYSTEM" },
  { id: "disguise_swap", label: "Disguise Swap", category: "SYSTEM" },
  { id: "invalid_target", label: "Invalid Target", category: "SYSTEM" },
];

interface ToneOptions {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  delay?: number;
  attack?: number;
  duration: number;
  volume: number;
  detune?: number;
  filterType?: BiquadFilterType;
  filterStartFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
}

interface NoiseOptions {
  delay?: number;
  attack?: number;
  duration: number;
  volume: number;
  filterType: BiquadFilterType;
  filterStartFreq: number;
  filterEndFreq?: number;
  filterQ?: number;
}

const MIN_GAIN = 0.0001;

function createEnvelope(
  ctx: AudioContext,
  startTime: number,
  attack: number,
  duration: number,
  peakVolume: number,
): GainNode {
  const amp = ctx.createGain();
  const safePeak = Math.max(MIN_GAIN, peakVolume);
  const attackTime = Math.min(duration * 0.45, Math.max(0.002, attack));
  const peakTime = startTime + attackTime;
  const endTime = startTime + Math.max(0.01, duration);

  amp.gain.setValueAtTime(MIN_GAIN, startTime);
  amp.gain.linearRampToValueAtTime(safePeak, peakTime);
  amp.gain.exponentialRampToValueAtTime(MIN_GAIN, endTime);
  return amp;
}

function scheduleTone(
  ctx: AudioContext,
  now: number,
  masterGain: number,
  opts: ToneOptions,
): void {
  const t0 = now + (opts.delay ?? 0);
  const t1 = t0 + Math.max(0.01, opts.duration);

  const osc = ctx.createOscillator();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(20, opts.startFreq), t0);
  if (opts.endFreq !== undefined && opts.endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t1);
  }
  if (opts.detune !== undefined) {
    osc.detune.setValueAtTime(opts.detune, t0);
  }

  const amp = createEnvelope(
    ctx,
    t0,
    opts.attack ?? 0.006,
    opts.duration,
    opts.volume * masterGain,
  );

  if (opts.filterType && opts.filterStartFreq !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(Math.max(20, opts.filterStartFreq), t0);
    if (opts.filterEndFreq !== undefined && opts.filterEndFreq > 0) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.filterEndFreq), t1);
    }
    if (opts.filterQ !== undefined) {
      filter.Q.setValueAtTime(opts.filterQ, t0);
    }
    osc.connect(filter);
    filter.connect(amp);
  } else {
    osc.connect(amp);
  }

  amp.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t1 + 0.02);
}

function scheduleNoise(
  ctx: AudioContext,
  now: number,
  masterGain: number,
  opts: NoiseOptions,
): void {
  const t0 = now + (opts.delay ?? 0);
  const dur = Math.max(0.015, opts.duration);
  const t1 = t0 + dur;

  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.frequency.setValueAtTime(Math.max(20, opts.filterStartFreq), t0);
  if (opts.filterEndFreq !== undefined && opts.filterEndFreq > 0) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.filterEndFreq), t1);
  }
  if (opts.filterQ !== undefined) {
    filter.Q.setValueAtTime(opts.filterQ, t0);
  }

  const amp = createEnvelope(
    ctx,
    t0,
    opts.attack ?? 0.005,
    dur,
    opts.volume * masterGain,
  );

  source.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  source.start(t0);
  source.stop(t1 + 0.02);
}

function scheduleVibratoTone(
  ctx: AudioContext,
  now: number,
  masterGain: number,
  opts: ToneOptions & { lfoRate: number; lfoDepthHz: number },
): void {
  const t0 = now + (opts.delay ?? 0);
  const t1 = t0 + Math.max(0.02, opts.duration);

  const osc = ctx.createOscillator();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(20, opts.startFreq), t0);
  if (opts.endFreq !== undefined && opts.endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t1);
  }

  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(opts.lfoRate, t0);

  const lfoGain = ctx.createGain();
  lfoGain.gain.setValueAtTime(opts.lfoDepthHz, t0);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  const amp = createEnvelope(
    ctx,
    t0,
    opts.attack ?? 0.02,
    opts.duration,
    opts.volume * masterGain,
  );

  if (opts.filterType && opts.filterStartFreq !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(Math.max(20, opts.filterStartFreq), t0);
    if (opts.filterEndFreq !== undefined && opts.filterEndFreq > 0) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.filterEndFreq), t1);
    }
    if (opts.filterQ !== undefined) {
      filter.Q.setValueAtTime(opts.filterQ, t0);
    }
    osc.connect(filter);
    filter.connect(amp);
  } else {
    osc.connect(amp);
  }

  amp.connect(ctx.destination);
  osc.start(t0);
  lfo.start(t0);
  osc.stop(t1 + 0.02);
  lfo.stop(t1 + 0.02);
}

function playArpeggio(
  ctx: AudioContext,
  now: number,
  gain: number,
  freqs: readonly number[],
  stepDelay: number,
  noteDuration: number,
  volume: number,
  type: OscillatorType = "sine",
): void {
  for (let i = 0; i < freqs.length; i += 1) {
    scheduleTone(ctx, now, gain, {
      type,
      startFreq: freqs[i],
      delay: i * stepDelay,
      attack: 0.008,
      duration: noteDuration,
      volume,
    });
  }
}

function playImpactCue(ctx: AudioContext, now: number, gain: number, heavy: boolean): void {
  const subDur = heavy ? 0.36 : 0.24;
  const debrisDur = heavy ? 0.28 : 0.16;
  const subVol = heavy ? 0.18 : 0.13;

  // Deep sub-bass boom
  scheduleTone(ctx, now, gain, {
    type: "sine",
    startFreq: heavy ? 115 : 135,
    endFreq: heavy ? 34 : 44,
    attack: 0.004,
    duration: subDur,
    volume: subVol,
  });
  // Punchy mid-low body
  scheduleTone(ctx, now, gain, {
    type: "triangle",
    startFreq: heavy ? 190 : 220,
    endFreq: 52,
    attack: 0.003,
    duration: heavy ? 0.2 : 0.14,
    volume: heavy ? 0.11 : 0.08,
    filterType: "lowpass",
    filterStartFreq: 900,
    filterEndFreq: 180,
  });
  // Filtered debris burst
  scheduleNoise(ctx, now, gain, {
    attack: 0.003,
    duration: debrisDur,
    volume: heavy ? 0.1 : 0.07,
    filterType: "bandpass",
    filterStartFreq: heavy ? 1100 : 1400,
    filterEndFreq: 260,
    filterQ: 1.1,
  });
}

function playHealCue(ctx: AudioContext, now: number, gain: number, withBuff: boolean): void {
  // C5 - E5 - G5 - B5 - C6 crystalline harp/chime arpeggio
  const arp = [523.25, 659.25, 783.99, 987.77, 1046.5];
  playArpeggio(ctx, now, gain, arp, 0.055, 0.28, 0.065, "sine");
  // Delicate octave shimmer overtones
  playArpeggio(ctx, now + 0.015, gain, [1046.5, 1318.51, 1567.98], 0.08, 0.24, 0.028, "triangle");

  if (withBuff) {
    // Warm rising fifth halo swell
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 523.25,
      delay: 0.12,
      attack: 0.06,
      duration: 0.38,
      volume: 0.045,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 783.99,
      delay: 0.16,
      attack: 0.06,
      duration: 0.36,
      volume: 0.035,
      filterType: "lowpass",
      filterStartFreq: 2200,
    });
  }
}

function playCritCue(ctx: AudioContext, now: number, gain: number, withStrike: boolean): void {
  // Sharp metallic ring
  scheduleTone(ctx, now, gain, {
    type: "triangle",
    startFreq: 1318.51,
    endFreq: 1975.53,
    attack: 0.002,
    duration: 0.18,
    volume: 0.08,
  });
  scheduleTone(ctx, now, gain, {
    type: "sine",
    startFreq: 2637.02,
    delay: 0.01,
    attack: 0.002,
    duration: 0.24,
    volume: 0.045,
  });
  // Rising flash sweep
  scheduleTone(ctx, now, gain, {
    type: "sawtooth",
    startFreq: 420,
    endFreq: 1680,
    attack: 0.004,
    duration: 0.12,
    volume: 0.055,
    filterType: "bandpass",
    filterStartFreq: 1200,
    filterEndFreq: 3600,
    filterQ: 2.2,
  });
  // Punchy sub strike
  scheduleTone(ctx, now, gain, {
    type: "sine",
    startFreq: withStrike ? 170 : 140,
    endFreq: 46,
    delay: 0.015,
    attack: 0.002,
    duration: withStrike ? 0.22 : 0.16,
    volume: withStrike ? 0.14 : 0.1,
  });
  if (withStrike) {
    scheduleNoise(ctx, now, gain, {
      delay: 0.01,
      attack: 0.002,
      duration: 0.09,
      volume: 0.075,
      filterType: "highpass",
      filterStartFreq: 1800,
    });
  }
}

const CUE_HANDLERS: Record<CoreSfxKind, (ctx: AudioContext, now: number, gain: number) => void> = {
  // ── Basic Combat SFX ────────────────────────────────────────────────────────
  hit: (ctx, now, gain) => {
    // Crisp tactile strike thud + snappy bite
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 185,
      endFreq: 58,
      attack: 0.002,
      duration: 0.11,
      volume: 0.12,
    });
    scheduleNoise(ctx, now, gain, {
      attack: 0.002,
      duration: 0.065,
      volume: 0.08,
      filterType: "bandpass",
      filterStartFreq: 2200,
      filterEndFreq: 900,
      filterQ: 1.4,
    });
  },

  impact: (ctx, now, gain) => playImpactCue(ctx, now, gain, false),

  heavy_impact: (ctx, now, gain) => playImpactCue(ctx, now, gain, true),

  heal: (ctx, now, gain) => playHealCue(ctx, now, gain, false),

  heal_buff: (ctx, now, gain) => playHealCue(ctx, now, gain, true),

  status: (ctx, now, gain) => {
    // Eerie detuned dual-oscillator arcane warble + resonant filter sweep
    scheduleVibratoTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 246.94,
      endFreq: 207.65,
      attack: 0.03,
      duration: 0.36,
      volume: 0.055,
      lfoRate: 7.5,
      lfoDepthHz: 11,
      filterType: "bandpass",
      filterStartFreq: 1500,
      filterEndFreq: 420,
      filterQ: 4.5,
    });
    scheduleVibratoTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 254,
      endFreq: 214,
      delay: 0.02,
      attack: 0.03,
      duration: 0.34,
      volume: 0.05,
      lfoRate: 6.2,
      lfoDepthHz: 9,
      filterType: "lowpass",
      filterStartFreq: 1400,
      filterEndFreq: 480,
      filterQ: 3.0,
    });
  },

  shield: (ctx, now, gain) => {
    // Crystalline barrier lock-in chime + shimmering harmonic resonance
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 587.33,
      attack: 0.004,
      duration: 0.18,
      volume: 0.075,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 880,
      delay: 0.04,
      attack: 0.005,
      duration: 0.24,
      volume: 0.06,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 1760,
      delay: 0.06,
      attack: 0.02,
      duration: 0.32,
      volume: 0.035,
    });
  },

  crit: (ctx, now, gain) => playCritCue(ctx, now, gain, false),

  crit_hit: (ctx, now, gain) => playCritCue(ctx, now, gain, true),

  // ── UI SFX ──────────────────────────────────────────────────────────────────
  ui_hover: (ctx, now, gain) => {
    // Ultra-subtle silky parchment/glass hover tick
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 1180,
      endFreq: 1420,
      attack: 0.003,
      duration: 0.035,
      volume: 0.022,
    });
    scheduleNoise(ctx, now, gain, {
      attack: 0.002,
      duration: 0.022,
      volume: 0.012,
      filterType: "highpass",
      filterStartFreq: 3400,
    });
  },

  ui_click: (ctx, now, gain) => {
    // Crisp ceremonial gold/glass confirmation click
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 784,
      endFreq: 1046.5,
      attack: 0.002,
      duration: 0.055,
      volume: 0.05,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 1568,
      delay: 0.008,
      attack: 0.002,
      duration: 0.045,
      volume: 0.022,
    });
  },

  // ── Transition SFX ──────────────────────────────────────────────────────────
  transition_screen: (ctx, now, gain) => {
    // Airy soft whoosh + warm golden shimmer swell
    scheduleNoise(ctx, now, gain, {
      attack: 0.05,
      duration: 0.34,
      volume: 0.045,
      filterType: "bandpass",
      filterStartFreq: 420,
      filterEndFreq: 1650,
      filterQ: 1.2,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 440,
      delay: 0.03,
      attack: 0.08,
      duration: 0.34,
      volume: 0.04,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 659.25,
      delay: 0.07,
      attack: 0.08,
      duration: 0.32,
      volume: 0.03,
      filterType: "lowpass",
      filterStartFreq: 1900,
    });
  },

  transition_day: (ctx, now, gain) => {
    // Bright rising morning City Pop maj9 chime chord (Fmaj9: F4-A4-C5-E5-G5)
    playArpeggio(ctx, now, gain, [349.23, 440, 523.25, 659.25, 783.99], 0.045, 0.45, 0.052, "sine");
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 1046.5,
      delay: 0.18,
      attack: 0.04,
      duration: 0.36,
      volume: 0.025,
      filterType: "lowpass",
      filterStartFreq: 2400,
    });
  },

  transition_night: (ctx, now, gain) => {
    // Moody midnight jazz minor-9th vibraphone (Dm9: D4-F4-A4-C5-E5) + breathy sax swell
    playArpeggio(ctx, now, gain, [293.66, 349.23, 440, 523.25, 659.25], 0.06, 0.52, 0.045, "sine");
    scheduleVibratoTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 293.66,
      endFreq: 261.63,
      delay: 0.14,
      attack: 0.12,
      duration: 0.54,
      volume: 0.038,
      lfoRate: 5.0,
      lfoDepthHz: 3.5,
      filterType: "bandpass",
      filterStartFreq: 780,
      filterEndFreq: 1150,
      filterQ: 1.8,
    });
    scheduleNoise(ctx, now, gain, {
      delay: 0.14,
      attack: 0.08,
      duration: 0.32,
      volume: 0.018,
      filterType: "bandpass",
      filterStartFreq: 1400,
      filterQ: 2.0,
    });
  },

  transition_summon: (ctx, now, gain) => {
    // Dramatic rising magic-circle resonance + radiant summoning flash chord
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 146.83,
      endFreq: 587.33,
      attack: 0.06,
      duration: 0.46,
      volume: 0.055,
      filterType: "lowpass",
      filterStartFreq: 360,
      filterEndFreq: 3200,
      filterQ: 3.2,
    });
    scheduleNoise(ctx, now, gain, {
      attack: 0.08,
      duration: 0.42,
      volume: 0.045,
      filterType: "bandpass",
      filterStartFreq: 500,
      filterEndFreq: 2800,
      filterQ: 1.8,
    });
    // Radiant summoning flash chord at peak
    playArpeggio(ctx, now + 0.34, gain, [440, 554.37, 659.25, 880, 1108.73], 0.02, 0.48, 0.055, "triangle");
  },

  // ── System / Tactical / Alert SFX ───────────────────────────────────────────
  countdown: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 523.25,
      endFreq: 392,
      attack: 0.004,
      duration: 0.16,
      volume: 0.08,
    });
  },

  turn_start: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 440,
      endFreq: 659.25,
      attack: 0.008,
      duration: 0.24,
      volume: 0.085,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 880,
      delay: 0.06,
      attack: 0.01,
      duration: 0.2,
      volume: 0.035,
    });
  },

  spell_cast: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 330,
      endFreq: 880,
      attack: 0.01,
      duration: 0.22,
      volume: 0.07,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 660,
      endFreq: 1174.66,
      delay: 0.06,
      attack: 0.01,
      duration: 0.2,
      volume: 0.05,
    });
  },

  alert_watched: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 740,
      endFreq: 587.33,
      attack: 0.005,
      duration: 0.11,
      volume: 0.06,
      filterType: "lowpass",
      filterStartFreq: 2200,
    });
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 740,
      endFreq: 554.37,
      delay: 0.13,
      attack: 0.005,
      duration: 0.13,
      volume: 0.06,
      filterType: "lowpass",
      filterStartFreq: 2200,
    });
  },

  wake_alarm: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 880,
      endFreq: 1174.66,
      attack: 0.005,
      duration: 0.12,
      volume: 0.085,
      filterType: "lowpass",
      filterStartFreq: 2800,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 1174.66,
      endFreq: 880,
      delay: 0.14,
      attack: 0.005,
      duration: 0.12,
      volume: 0.085,
    });
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 987.77,
      endFreq: 1318.51,
      delay: 0.28,
      attack: 0.005,
      duration: 0.16,
      volume: 0.09,
      filterType: "lowpass",
      filterStartFreq: 3000,
    });
  },

  phase_banner: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 293.66,
      attack: 0.01,
      duration: 0.16,
      volume: 0.06,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 440,
      delay: 0.08,
      attack: 0.01,
      duration: 0.22,
      volume: 0.07,
    });
  },

  disguise_swap: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 480,
      endFreq: 720,
      attack: 0.006,
      duration: 0.12,
      volume: 0.05,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 720,
      endFreq: 360,
      delay: 0.09,
      attack: 0.006,
      duration: 0.14,
      volume: 0.05,
    });
  },

  invalid_target: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "square",
      startFreq: 196,
      endFreq: 146.83,
      attack: 0.004,
      duration: 0.1,
      volume: 0.05,
      filterType: "lowpass",
      filterStartFreq: 900,
    });
    scheduleTone(ctx, now, gain, {
      type: "square",
      startFreq: 164.81,
      endFreq: 130.81,
      delay: 0.09,
      attack: 0.004,
      duration: 0.11,
      volume: 0.045,
      filterType: "lowpass",
      filterStartFreq: 800,
    });
  },
};

export function playCoreSfx(ctx: AudioContext, kind: CoreSfxKind, gain: number): void {
  if (!Number.isFinite(gain) || gain <= 0.001) return;
  const safeGain = Math.min(1.5, Math.max(0, gain));
  try {
    const now = ctx.currentTime;
    const handler = CUE_HANDLERS[kind];
    handler(ctx, now, safeGain);
  } catch {
    // Ignore WebAudio autoplay or closed-context errors
  }
}
