/**
 * Bespoke 100% procedural WebAudio SFX pack for all 15 Fate/Zero Masters & Servants.
 * Zero external audio assets; every cue is synthesized in real time via AudioContext.
 */

export type MasterSfxKind =
  | "master_kiritsugu"
  | "master_kirei"
  | "master_tokiomi"
  | "master_kayneth"
  | "master_waver"
  | "master_kariya"
  | "master_ryuunosuke";

export type ServantSfxKind =
  | "servant_artoria"
  | "servant_gilgamesh"
  | "servant_diarmuid"
  | "servant_iskandar"
  | "servant_gilles"
  | "servant_hassan"
  | "servant_lancelot"
  | "servant_bb";

export type CharacterSfxKind = MasterSfxKind | ServantSfxKind;

export interface CharacterSfxMetadataEntry {
  id: CharacterSfxKind;
  label: string;
  group: "MASTER" | "SERVANT";
  characterId: string;
  signatureName: string;
}

export const CHARACTER_SFX_METADATA: ReadonlyArray<CharacterSfxMetadataEntry> = [
  {
    id: "master_kiritsugu",
    label: "Kiritsugu Emiya",
    group: "MASTER",
    characterId: "kiritsugu",
    signatureName: "Contender Origin Shot",
  },
  {
    id: "master_kirei",
    label: "Kirei Kotomine",
    group: "MASTER",
    characterId: "kirei",
    signatureName: "Black Keys & Bajiquan",
  },
  {
    id: "master_tokiomi",
    label: "Tokiomi Tohsaka",
    group: "MASTER",
    characterId: "tokiomi",
    signatureName: "Mana Jewel & Flame",
  },
  {
    id: "master_kayneth",
    label: "Kayneth El-Melloi",
    group: "MASTER",
    characterId: "kayneth",
    signatureName: "Volumen Hydrargyrum",
  },
  {
    id: "master_waver",
    label: "Waver Velvet",
    group: "MASTER",
    characterId: "waver",
    signatureName: "Clock Tower Analysis",
  },
  {
    id: "master_kariya",
    label: "Kariya Matou",
    group: "MASTER",
    characterId: "kariya",
    signatureName: "Crest Worm Swarm",
  },
  {
    id: "master_ryuunosuke",
    label: "Ryuunosuke Uryuu",
    group: "MASTER",
    characterId: "ryuunosuke",
    signatureName: "Chilling Ripper Slash",
  },
  {
    id: "servant_artoria",
    label: "Artoria Pendragon",
    group: "SERVANT",
    characterId: "artoria",
    signatureName: "Excalibur Wind & Beam",
  },
  {
    id: "servant_gilgamesh",
    label: "Gilgamesh",
    group: "SERVANT",
    characterId: "gilgamesh",
    signatureName: "Gate of Babylon & Enkidu",
  },
  {
    id: "servant_diarmuid",
    label: "Diarmuid Ua Duibhne",
    group: "SERVANT",
    characterId: "diarmuid",
    signatureName: "Twin Spears & Crimson Dispel",
  },
  {
    id: "servant_iskandar",
    label: "Iskandar",
    group: "SERVANT",
    characterId: "iskandar",
    signatureName: "Gordius Chariot & Horn",
  },
  {
    id: "servant_gilles",
    label: "Gilles de Rais",
    group: "SERVANT",
    characterId: "gilles",
    signatureName: "Prelati Abyssal Rift",
  },
  {
    id: "servant_hassan",
    label: "Hassan of the Hundred Personas",
    group: "SERVANT",
    characterId: "hassan",
    signatureName: "Shadow Smoke & Twin Daggers",
  },
  {
    id: "servant_lancelot",
    label: "Lancelot",
    group: "SERVANT",
    characterId: "lancelot",
    signatureName: "Arondight Cursed Overload",
  },
  {
    id: "servant_bb",
    label: "B.B.",
    group: "SERVANT",
    characterId: "bb",
    signatureName: "Moon Cell Reality Warp",
  },
] as const;

const CHARACTER_ID_TO_SFX: Readonly<Record<string, CharacterSfxKind>> = {
  kiritsugu: "master_kiritsugu",
  master_kiritsugu: "master_kiritsugu",
  kirei: "master_kirei",
  master_kirei: "master_kirei",
  tokiomi: "master_tokiomi",
  master_tokiomi: "master_tokiomi",
  kayneth: "master_kayneth",
  master_kayneth: "master_kayneth",
  waver: "master_waver",
  master_waver: "master_waver",
  kariya: "master_kariya",
  master_kariya: "master_kariya",
  ryuunosuke: "master_ryuunosuke",
  ryunosuke: "master_ryuunosuke",
  master_ryuunosuke: "master_ryuunosuke",
  artoria: "servant_artoria",
  servant_artoria: "servant_artoria",
  gilgamesh: "servant_gilgamesh",
  servant_gilgamesh: "servant_gilgamesh",
  diarmuid: "servant_diarmuid",
  servant_diarmuid: "servant_diarmuid",
  iskandar: "servant_iskandar",
  servant_iskandar: "servant_iskandar",
  gilles: "servant_gilles",
  servant_gilles: "servant_gilles",
  hassan: "servant_hassan",
  servant_hassan: "servant_hassan",
  lancelot: "servant_lancelot",
  servant_lancelot: "servant_lancelot",
  bb: "servant_bb",
  "b.b.": "servant_bb",
  servant_bb: "servant_bb",
};

export function resolveCharacterSfxKind(
  characterId?: string | null,
): CharacterSfxKind | null {
  if (!characterId) return null;
  const normalized = characterId.trim().toLowerCase();
  return CHARACTER_ID_TO_SFX[normalized] ?? null;
}

function clampGain(gain: number): number {
  if (!Number.isFinite(gain) || gain <= 0) return 0;
  return Math.min(1, gain);
}

interface FilterOptions {
  type: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  q?: number;
}

interface ToneOptions {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  linearRamp?: boolean;
  delay?: number;
  duration: number;
  attack?: number;
  volume: number;
  filter?: FilterOptions;
}

function scheduleTone(
  ctx: AudioContext,
  now: number,
  gain: number,
  opts: ToneOptions,
): void {
  const delay = opts.delay ?? 0;
  const t0 = now + delay;
  const t1 = t0 + Math.max(0.015, opts.duration);
  const peak = Math.max(0.0001, opts.volume * gain);
  const attack = Math.min(opts.attack ?? 0.005, opts.duration * 0.4);

  const osc = ctx.createOscillator();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(20, opts.startFreq), t0);
  if (opts.endFreq !== undefined && opts.endFreq > 0) {
    if (opts.linearRamp) {
      osc.frequency.linearRampToValueAtTime(Math.max(20, opts.endFreq), t1);
    } else {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t1);
    }
  }

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t1);

  if (opts.filter) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filter.type;
    filter.Q.setValueAtTime(opts.filter.q ?? 1, t0);
    filter.frequency.setValueAtTime(Math.max(20, opts.filter.startFreq), t0);
    if (opts.filter.endFreq !== undefined && opts.filter.endFreq > 0) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.filter.endFreq),
        t1,
      );
    }
    osc.connect(filter);
    filter.connect(amp);
  } else {
    osc.connect(amp);
  }

  amp.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t1 + 0.015);
}

interface FmToneOptions {
  carrierType?: OscillatorType;
  carrierStartFreq: number;
  carrierEndFreq?: number;
  modType?: OscillatorType;
  modFreq: number;
  modEndFreq?: number;
  modDepth: number;
  delay?: number;
  duration: number;
  attack?: number;
  volume: number;
  filter?: FilterOptions;
}

function scheduleFmTone(
  ctx: AudioContext,
  now: number,
  gain: number,
  opts: FmToneOptions,
): void {
  const delay = opts.delay ?? 0;
  const t0 = now + delay;
  const t1 = t0 + Math.max(0.02, opts.duration);
  const peak = Math.max(0.0001, opts.volume * gain);
  const attack = Math.min(opts.attack ?? 0.006, opts.duration * 0.4);

  const carrier = ctx.createOscillator();
  carrier.type = opts.carrierType ?? "sine";
  carrier.frequency.setValueAtTime(Math.max(20, opts.carrierStartFreq), t0);
  if (opts.carrierEndFreq !== undefined && opts.carrierEndFreq > 0) {
    carrier.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.carrierEndFreq),
      t1,
    );
  }

  const mod = ctx.createOscillator();
  mod.type = opts.modType ?? "sine";
  mod.frequency.setValueAtTime(Math.max(1, opts.modFreq), t0);
  if (opts.modEndFreq !== undefined && opts.modEndFreq > 0) {
    mod.frequency.exponentialRampToValueAtTime(Math.max(1, opts.modEndFreq), t1);
  }

  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(opts.modDepth, t0);
  modGain.gain.exponentialRampToValueAtTime(Math.max(1, opts.modDepth * 0.25), t1);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t1);

  if (opts.filter) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filter.type;
    filter.Q.setValueAtTime(opts.filter.q ?? 1, t0);
    filter.frequency.setValueAtTime(Math.max(20, opts.filter.startFreq), t0);
    if (opts.filter.endFreq !== undefined && opts.filter.endFreq > 0) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.filter.endFreq),
        t1,
      );
    }
    carrier.connect(filter);
    filter.connect(amp);
  } else {
    carrier.connect(amp);
  }

  amp.connect(ctx.destination);
  carrier.start(t0);
  mod.start(t0);
  carrier.stop(t1 + 0.015);
  mod.stop(t1 + 0.015);
}

interface NoiseOptions {
  delay?: number;
  duration: number;
  volume: number;
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  q?: number;
  envelope?: "sharp" | "swell";
}

function scheduleNoiseBurst(
  ctx: AudioContext,
  now: number,
  gain: number,
  opts: NoiseOptions,
): void {
  const delay = opts.delay ?? 0;
  const t0 = now + delay;
  const dur = Math.max(0.02, opts.duration);
  const t1 = t0 + dur;
  const peak = Math.max(0.0001, opts.volume * gain);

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
  filter.Q.setValueAtTime(opts.q ?? 1, t0);
  filter.frequency.setValueAtTime(Math.max(20, opts.startFreq), t0);
  if (opts.endFreq !== undefined && opts.endFreq > 0) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t1);
  }

  const amp = ctx.createGain();
  if (opts.envelope === "swell") {
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + dur * 0.35);
    amp.gain.exponentialRampToValueAtTime(0.0001, t1);
  } else {
    amp.gain.setValueAtTime(peak, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t1);
  }

  source.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  source.start(t0);
  source.stop(t1 + 0.01);
}

const CHARACTER_SYNTH_HANDLERS: Readonly<
  Record<CharacterSfxKind, (ctx: AudioContext, now: number, gain: number) => void>
> = {
  // Sharp Contender rifle crack + supersonic tracer zip + shell clink.
  master_kiritsugu: (ctx, now, gain) => {
    scheduleNoiseBurst(ctx, now, gain, {
      duration: 0.085,
      volume: 0.34,
      filterType: "bandpass",
      startFreq: 2400,
      endFreq: 480,
      q: 1.4,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 240,
      endFreq: 46,
      duration: 0.1,
      attack: 0.002,
      volume: 0.3,
    });
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 1950,
      endFreq: 320,
      delay: 0.035,
      duration: 0.16,
      volume: 0.14,
      filter: { type: "bandpass", startFreq: 1800, endFreq: 520, q: 2.2 },
    });
    scheduleFmTone(ctx, now, gain, {
      carrierStartFreq: 3650,
      modFreq: 740,
      modDepth: 120,
      delay: 0.21,
      duration: 0.065,
      volume: 0.12,
    });
    scheduleFmTone(ctx, now, gain, {
      carrierStartFreq: 4820,
      modFreq: 910,
      modDepth: 90,
      delay: 0.265,
      duration: 0.055,
      volume: 0.09,
    });
  },

  // Triple whistling Black Key throws + deep Bajiquan palm impact.
  master_kirei: (ctx, now, gain) => {
    const throws = [0, 0.065, 0.13];
    for (const delay of throws) {
      scheduleTone(ctx, now, gain, {
        type: "triangle",
        startFreq: 2450,
        endFreq: 1080,
        delay,
        duration: 0.075,
        attack: 0.003,
        volume: 0.12,
      });
      scheduleNoiseBurst(ctx, now, gain, {
        delay,
        duration: 0.07,
        volume: 0.14,
        filterType: "bandpass",
        startFreq: 3200,
        endFreq: 1750,
        q: 3.5,
      });
    }
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 150,
      endFreq: 34,
      delay: 0.21,
      duration: 0.22,
      attack: 0.003,
      volume: 0.34,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.21,
      duration: 0.13,
      volume: 0.24,
      filterType: "lowpass",
      startFreq: 950,
      endFreq: 180,
    });
  },

  // Crystalline Mana Jewel chime shatter + warm flame whoosh.
  master_tokiomi: (ctx, now, gain) => {
    const chimes = [
      { freq: 1318.5, delay: 0 },
      { freq: 1975.5, delay: 0.015 },
      { freq: 2637.0, delay: 0.03 },
      { freq: 3520.0, delay: 0.045 },
    ];
    for (const c of chimes) {
      scheduleTone(ctx, now, gain, {
        type: "sine",
        startFreq: c.freq,
        endFreq: c.freq * 0.99,
        delay: c.delay,
        duration: 0.18,
        volume: 0.11,
      });
    }
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.02,
      duration: 0.1,
      volume: 0.14,
      filterType: "highpass",
      startFreq: 3600,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.07,
      duration: 0.32,
      volume: 0.22,
      filterType: "bandpass",
      startFreq: 340,
      endFreq: 1050,
      q: 1.3,
      envelope: "swell",
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 220,
      endFreq: 130,
      delay: 0.08,
      duration: 0.28,
      volume: 0.14,
      filter: { type: "lowpass", startFreq: 680, endFreq: 220 },
    });
  },

  // Liquid silver mercury morph shimmer + resonant metallic whip slash.
  master_kayneth: (ctx, now, gain) => {
    scheduleFmTone(ctx, now, gain, {
      carrierType: "sine",
      carrierStartFreq: 520,
      carrierEndFreq: 920,
      modFreq: 21,
      modDepth: 145,
      duration: 0.23,
      volume: 0.18,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 1560,
      endFreq: 2180,
      delay: 0.03,
      duration: 0.18,
      volume: 0.08,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.14,
      duration: 0.17,
      volume: 0.24,
      filterType: "bandpass",
      startFreq: 900,
      endFreq: 3400,
      q: 3.8,
    });
    scheduleFmTone(ctx, now, gain, {
      carrierStartFreq: 1220,
      carrierEndFreq: 680,
      modFreq: 310,
      modDepth: 160,
      delay: 0.16,
      duration: 0.18,
      volume: 0.15,
    });
  },

  // Crisp Clock Tower compass chime + resonant tactical radar ping.
  master_waver: (ctx, now, gain) => {
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 659.25,
      delay: 0,
      duration: 0.14,
      volume: 0.15,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 987.77,
      delay: 0.07,
      duration: 0.16,
      volume: 0.16,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 1318.5,
      endFreq: 1312,
      delay: 0.15,
      duration: 0.3,
      volume: 0.2,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 2637,
      delay: 0.15,
      duration: 0.22,
      volume: 0.07,
    });
  },

  // Eerie insect swarm buzz swell + dark visceral arcane pulse.
  master_kariya: (ctx, now, gain) => {
    const swarmFreqs = [168, 177, 233];
    for (const freq of swarmFreqs) {
      scheduleTone(ctx, now, gain, {
        type: "sawtooth",
        startFreq: freq,
        endFreq: freq * 0.94,
        duration: 0.34,
        attack: 0.06,
        volume: 0.09,
        filter: { type: "bandpass", startFreq: 480, endFreq: 1250, q: 2.4 },
      });
    }
    scheduleFmTone(ctx, now, gain, {
      carrierType: "sawtooth",
      carrierStartFreq: 210,
      carrierEndFreq: 165,
      modFreq: 34,
      modDepth: 65,
      delay: 0.04,
      duration: 0.28,
      volume: 0.12,
      filter: { type: "bandpass", startFreq: 750, endFreq: 420, q: 1.8 },
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 94,
      endFreq: 44,
      delay: 0.16,
      duration: 0.25,
      volume: 0.28,
    });
  },

  // Sinister discordant glass scrape + quick chilling slash.
  master_ryuunosuke: (ctx, now, gain) => {
    scheduleFmTone(ctx, now, gain, {
      carrierStartFreq: 1480,
      carrierEndFreq: 1860,
      modFreq: 317,
      modDepth: 420,
      duration: 0.16,
      volume: 0.15,
      filter: { type: "highpass", startFreq: 1100 },
    });
    scheduleNoiseBurst(ctx, now, gain, {
      duration: 0.14,
      volume: 0.16,
      filterType: "bandpass",
      startFreq: 2900,
      endFreq: 3600,
      q: 5.5,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.15,
      duration: 0.12,
      volume: 0.26,
      filterType: "bandpass",
      startFreq: 3800,
      endFreq: 720,
      q: 2.0,
    });
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 622.25,
      endFreq: 440,
      delay: 0.16,
      duration: 0.15,
      volume: 0.13,
      filter: { type: "lowpass", startFreq: 2200, endFreq: 700 },
    });
  },

  // Swirling emerald wind-sheath vortex + radiant golden Excalibur beam blast.
  servant_artoria: (ctx, now, gain) => {
    scheduleNoiseBurst(ctx, now, gain, {
      duration: 0.24,
      volume: 0.2,
      filterType: "bandpass",
      startFreq: 280,
      endFreq: 1450,
      q: 2.5,
      envelope: "swell",
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 440,
      endFreq: 880,
      duration: 0.19,
      attack: 0.03,
      volume: 0.12,
    });
    const beamChord = [220, 329.63, 440, 659.25];
    for (const freq of beamChord) {
      scheduleTone(ctx, now, gain, {
        type: "sawtooth",
        startFreq: freq,
        endFreq: freq * 1.01,
        delay: 0.14,
        duration: 0.38,
        attack: 0.025,
        volume: 0.085,
        filter: { type: "lowpass", startFreq: 2800, endFreq: 900 },
      });
    }
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 110,
      endFreq: 52,
      delay: 0.14,
      duration: 0.36,
      volume: 0.28,
    });
  },

  // Golden Gate of Babylon portal chimes + rapid volley of whistling blades + divine chain clink.
  servant_gilgamesh: (ctx, now, gain) => {
    const portalChimes = [880, 1318.5, 1760, 2349.3];
    portalChimes.forEach((freq, idx) => {
      scheduleTone(ctx, now, gain, {
        type: "sine",
        startFreq: freq,
        delay: idx * 0.02,
        duration: 0.18,
        volume: 0.11,
      });
    });
    const volleyDelays = [0.09, 0.13, 0.17, 0.21];
    volleyDelays.forEach((delay, idx) => {
      scheduleTone(ctx, now, gain, {
        type: "triangle",
        startFreq: 2250 - idx * 140,
        endFreq: 680,
        delay,
        duration: 0.065,
        volume: 0.12,
      });
    });
    scheduleFmTone(ctx, now, gain, {
      carrierStartFreq: 2950,
      modFreq: 640,
      modDepth: 220,
      delay: 0.26,
      duration: 0.085,
      volume: 0.14,
    });
    scheduleFmTone(ctx, now, gain, {
      carrierStartFreq: 3420,
      modFreq: 710,
      modDepth: 180,
      delay: 0.31,
      duration: 0.08,
      volume: 0.11,
    });
  },

  // Twin sweeping spear whooshes + cursed crimson dispel crackle.
  servant_diarmuid: (ctx, now, gain) => {
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0,
      duration: 0.13,
      volume: 0.22,
      filterType: "bandpass",
      startFreq: 1650,
      endFreq: 420,
      q: 2.8,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.105,
      duration: 0.13,
      volume: 0.24,
      filterType: "bandpass",
      startFreq: 2150,
      endFreq: 520,
      q: 2.8,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.2,
      duration: 0.18,
      volume: 0.2,
      filterType: "highpass",
      startFreq: 2400,
      endFreq: 1200,
    });
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 311.13,
      endFreq: 155.56,
      delay: 0.2,
      duration: 0.18,
      volume: 0.15,
      filter: { type: "bandpass", startFreq: 1400, endFreq: 480, q: 2.0 },
    });
  },

  // Chariot thunderclap + crackling lightning arcs + heroic brass horn call.
  servant_iskandar: (ctx, now, gain) => {
    scheduleNoiseBurst(ctx, now, gain, {
      duration: 0.34,
      volume: 0.28,
      filterType: "lowpass",
      startFreq: 520,
      endFreq: 95,
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 96,
      endFreq: 32,
      duration: 0.32,
      volume: 0.3,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.04,
      duration: 0.08,
      volume: 0.16,
      filterType: "highpass",
      startFreq: 3500,
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.12,
      duration: 0.075,
      volume: 0.14,
      filterType: "highpass",
      startFreq: 3800,
    });
    const hornNotes = [
      { freq: 196.0, delay: 0.1, dur: 0.12 },
      { freq: 293.66, delay: 0.19, dur: 0.12 },
      { freq: 392.0, delay: 0.28, dur: 0.22 },
    ];
    for (const note of hornNotes) {
      scheduleTone(ctx, now, gain, {
        type: "sawtooth",
        startFreq: note.freq,
        delay: note.delay,
        duration: note.dur,
        attack: 0.015,
        volume: 0.16,
        filter: { type: "lowpass", startFreq: 1450, endFreq: 850 },
      });
    }
  },

  // Deep abyssal eldritch groan + bubbling dark summoning rift.
  servant_gilles: (ctx, now, gain) => {
    scheduleFmTone(ctx, now, gain, {
      carrierType: "sawtooth",
      carrierStartFreq: 112,
      carrierEndFreq: 52,
      modFreq: 37,
      modDepth: 55,
      duration: 0.42,
      attack: 0.04,
      volume: 0.22,
      filter: { type: "lowpass", startFreq: 620, endFreq: 210 },
    });
    scheduleTone(ctx, now, gain, {
      type: "sine",
      startFreq: 56,
      endFreq: 36,
      duration: 0.4,
      volume: 0.24,
    });
    const bubbles = [
      { delay: 0.08, s: 260, e: 520 },
      { delay: 0.15, s: 190, e: 410 },
      { delay: 0.22, s: 310, e: 620 },
      { delay: 0.29, s: 220, e: 480 },
    ];
    for (const b of bubbles) {
      scheduleTone(ctx, now, gain, {
        type: "sine",
        startFreq: b.s,
        endFreq: b.e,
        delay: b.delay,
        duration: 0.07,
        volume: 0.13,
      });
    }
  },

  // Ghostly vanishing smoke whoosh + razor-sharp twin shadow dagger slice.
  servant_hassan: (ctx, now, gain) => {
    scheduleNoiseBurst(ctx, now, gain, {
      duration: 0.22,
      volume: 0.18,
      filterType: "bandpass",
      startFreq: 1450,
      endFreq: 360,
      q: 1.8,
      envelope: "swell",
    });
    const slices = [0.14, 0.21];
    for (const delay of slices) {
      scheduleNoiseBurst(ctx, now, gain, {
        delay,
        duration: 0.065,
        volume: 0.22,
        filterType: "highpass",
        startFreq: 3400,
      });
      scheduleFmTone(ctx, now, gain, {
        carrierStartFreq: 3100,
        carrierEndFreq: 1380,
        modFreq: 480,
        modDepth: 220,
        delay,
        duration: 0.07,
        attack: 0.002,
        volume: 0.14,
      });
    }
  },

  // Distorted metallic cursed roar + dark plasma overload surge.
  servant_lancelot: (ctx, now, gain) => {
    scheduleFmTone(ctx, now, gain, {
      carrierType: "sawtooth",
      carrierStartFreq: 148,
      carrierEndFreq: 76,
      modType: "square",
      modFreq: 63,
      modDepth: 190,
      duration: 0.32,
      attack: 0.015,
      volume: 0.22,
      filter: { type: "lowpass", startFreq: 1100, endFreq: 420 },
    });
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 110,
      endFreq: 66,
      duration: 0.3,
      volume: 0.16,
      filter: { type: "lowpass", startFreq: 950 },
    });
    scheduleTone(ctx, now, gain, {
      type: "sawtooth",
      startFreq: 185,
      endFreq: 940,
      delay: 0.12,
      duration: 0.16,
      volume: 0.16,
      filter: { type: "bandpass", startFreq: 850, endFreq: 2900, q: 2.0 },
    });
    scheduleNoiseBurst(ctx, now, gain, {
      delay: 0.14,
      duration: 0.24,
      volume: 0.22,
      filterType: "bandpass",
      startFreq: 1800,
      endFreq: 4200,
      q: 2.4,
    });
  },

  // Cyber Moon Cell glitch arpeggio + digital reality warp chirp.
  servant_bb: (ctx, now, gain) => {
    const arp = [523.25, 783.99, 1046.5, 1567.98];
    arp.forEach((freq, idx) => {
      scheduleTone(ctx, now, gain, {
        type: "square",
        startFreq: freq,
        delay: idx * 0.042,
        duration: 0.055,
        attack: 0.002,
        volume: 0.11,
        filter: { type: "lowpass", startFreq: 3600 },
      });
    });
    scheduleFmTone(ctx, now, gain, {
      carrierType: "sine",
      carrierStartFreq: 660,
      carrierEndFreq: 1980,
      modType: "square",
      modFreq: 120,
      modEndFreq: 42,
      modDepth: 360,
      delay: 0.175,
      duration: 0.2,
      volume: 0.17,
    });
    scheduleTone(ctx, now, gain, {
      type: "triangle",
      startFreq: 1980,
      endFreq: 440,
      delay: 0.28,
      duration: 0.12,
      volume: 0.12,
    });
  },
};

export function playCharacterSfxCue(
  ctx: AudioContext,
  kind: CharacterSfxKind,
  gain: number,
): void {
  const effectiveGain = clampGain(gain);
  if (effectiveGain <= 0) return;

  const handler = CHARACTER_SYNTH_HANDLERS[kind];
  if (!handler) return;

  handler(ctx, ctx.currentTime, effectiveGain);
}
