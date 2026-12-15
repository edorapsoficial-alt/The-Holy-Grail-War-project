/**
 * Procedural Adaptive WebAudio Music Engine.
 * Zero external audio files; 100% synthesized in real time with smooth 1.8s crossfades.
 */

export type MusicTrackMode = "DAY" | "NIGHT" | "STOP";

const CROSSFADE_SEC = 1.8;
const LOOKAHEAD_SEC = 0.12;
const SCHEDULER_INTERVAL_MS = 35;

// --- MIDI / Frequency Helpers ---

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// --- Engine State ---

let currentMode: MusicTrackMode = "STOP";
let activeCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;
let compressorNode: DynamicsCompressorNode | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;

let lastCtxGetter: (() => AudioContext | null) | null = null;
let lastGetTargetGain: (() => number) | null = null;
let gestureArmed = false;

interface TrackRunner {
  mode: "DAY" | "NIGHT";
  busGain: GainNode;
  fxInput: GainNode;
  timerId: number | null;
  stopTimeoutId: number | null;
  nextNoteTime: number;
  stepIndex: number;
  lastSaxMidi: number | null;
  cleanupNodes: AudioNode[];
}

let dayRunner: TrackRunner | null = null;
let nightRunner: TrackRunner | null = null;

// --- SSR-Safe Context & Master Bus ---

function clampGain(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function ensureMasterBus(ctx: AudioContext, initialGain: number): AudioNode {
  if (activeCtx !== ctx || !masterGainNode || !compressorNode) {
    activeCtx = ctx;
    sharedNoiseBuffer = null;

    compressorNode = ctx.createDynamicsCompressor();
    compressorNode.threshold.setValueAtTime(-16, ctx.currentTime);
    compressorNode.knee.setValueAtTime(18, ctx.currentTime);
    compressorNode.ratio.setValueAtTime(3, ctx.currentTime);
    compressorNode.attack.setValueAtTime(0.01, ctx.currentTime);
    compressorNode.release.setValueAtTime(0.2, ctx.currentTime);

    masterGainNode = ctx.createGain();
    masterGainNode.gain.setValueAtTime(clampGain(initialGain), ctx.currentTime);

    compressorNode.connect(masterGainNode);
    masterGainNode.connect(ctx.destination);
  }
  return compressorNode;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && activeCtx === ctx) {
    return sharedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Slightly softened white noise for warmer percussion and sax breath
  let prev = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    prev = prev * 0.25 + white * 0.75;
    data[i] = prev;
  }
  sharedNoiseBuffer = buffer;
  return buffer;
}

// --- Gesture Unlock ---

function disarmGestureUnlock(): void {
  if (typeof window === "undefined" || !gestureArmed) return;
  gestureArmed = false;
  window.removeEventListener("pointerdown", onFirstUserGesture);
  window.removeEventListener("keydown", onFirstUserGesture);
}

function onFirstUserGesture(): void {
  disarmGestureUnlock();
  if (currentMode === "STOP" || !lastCtxGetter || !lastGetTargetGain) {
    return;
  }
  const ctx = lastCtxGetter();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx.resume()
      .then(() => {
        if (currentMode !== "STOP" && lastCtxGetter && lastGetTargetGain) {
          activateModeOnContext(ctx, currentMode, lastGetTargetGain());
        }
      })
      .catch(() => {});
  } else {
    activateModeOnContext(ctx, currentMode, lastGetTargetGain());
  }
}

function armGestureUnlock(): void {
  if (typeof window === "undefined" || gestureArmed) return;
  gestureArmed = true;
  window.addEventListener("pointerdown", onFirstUserGesture, { passive: true });
  window.addEventListener("keydown", onFirstUserGesture, { passive: true });
}

// --- DAY Track: Calm City Pop (~98 BPM) ---
// Progression: Fmaj7 -> Em7 -> Dm7 -> Cmaj7 -> Bbmaj7 -> Am7 -> Gm7 -> C9sus4

const DAY_BPM = 98;
const DAY_SIXTEENTH_SEC = 60 / DAY_BPM / 4;
const DAY_BARS = 8;
const DAY_STEPS_PER_BAR = 16;
const DAY_TOTAL_STEPS = DAY_BARS * DAY_STEPS_PER_BAR;

const DAY_CHORDS: readonly number[][] = [
  [53, 57, 60, 64, 67], // Fmaj7 (F3, A3, C4, E4, G4)
  [52, 55, 59, 62, 66], // Em7 (E3, G3, B3, D4, F#4)
  [50, 53, 57, 60, 64], // Dm7 (D3, F3, A3, C4, E4)
  [48, 52, 55, 59, 62], // Cmaj7 (C3, E3, G3, B3, D4)
  [46, 50, 53, 57, 60], // Bbmaj7 (Bb2, D3, F3, A3, C4)
  [45, 48, 52, 55, 59], // Am7 (A2, C3, E3, G3, B3)
  [43, 46, 50, 53, 57], // Gm7 (G2, Bb2, D3, F3, A3)
  [48, 53, 55, 58, 62], // C9sus4 (C3, F3, G3, Bb3, D4)
];

const DAY_BASS_ROOTS: readonly number[] = [
  41, // F2
  40, // E2
  38, // D2
  36, // C2
  34, // Bb1
  33, // A1
  43, // G2
  36, // C2
];

// Sparse, dreamy City Pop bell melody (MIDI note or null, indexed by 8th-note steps within 8 bars = 64 steps)
const DAY_MELODY_EIGHTHS: ReadonlyArray<number | null> = [
  // Bar 0 (Fmaj7)
  null, 72, null, 76, 79, null, 76, null,
  // Bar 1 (Em7)
  74, null, 71, null, null, null, 72, null,
  // Bar 2 (Dm7)
  null, 69, null, 72, 76, null, 74, null,
  // Bar 3 (Cmaj7)
  72, null, 67, null, null, null, null, null,
  // Bar 4 (Bbmaj7)
  null, 70, null, 74, 77, null, 74, null,
  // Bar 5 (Am7)
  76, null, 72, null, 79, null, null, null,
  // Bar 6 (Gm7)
  74, null, 72, null, 70, null, 69, null,
  // Bar 7 (C9sus4)
  67, null, null, 72, 74, null, null, null,
];

function scheduleRhodesChord(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  notes: readonly number[],
  duration: number,
  velocity: number,
): void {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.setValueAtTime(0.7, time);
  filter.frequency.setValueAtTime(1950, time);
  filter.frequency.exponentialRampToValueAtTime(880, time + duration);

  const chordGain = ctx.createGain();
  chordGain.gain.setValueAtTime(0.0001, time);
  chordGain.gain.linearRampToValueAtTime(velocity * 0.14, time + 0.018);
  chordGain.gain.exponentialRampToValueAtTime(velocity * 0.06, time + duration * 0.45);
  chordGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  filter.connect(chordGain);
  chordGain.connect(dest);

  for (let i = 0; i < notes.length; i++) {
    const freq = midiToFreq(notes[i]);

    // Chorused dual sine + triangle body
    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq * 0.9974, time);

    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 1.0026, time);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.32, time);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.04);
    osc2.stop(time + duration + 0.04);
  }

  // Subtle Rhodes tine attack on top voice
  const topFreq = midiToFreq(notes[notes.length - 1]);
  const tine = ctx.createOscillator();
  tine.type = "sine";
  tine.frequency.setValueAtTime(topFreq * 2, time);
  const tineGain = ctx.createGain();
  tineGain.gain.setValueAtTime(0.0001, time);
  tineGain.gain.linearRampToValueAtTime(velocity * 0.03, time + 0.004);
  tineGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
  tine.connect(tineGain);
  tineGain.connect(dest);
  tine.start(time);
  tine.stop(time + 0.065);
}

function scheduleElectricBass(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  midi: number,
  duration: number,
  velocity: number,
): void {
  const freq = midiToFreq(midi);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.setValueAtTime(1.2, time);
  filter.frequency.setValueAtTime(640, time);
  filter.frequency.exponentialRampToValueAtTime(240, time + duration * 0.85);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(velocity * 0.24, time + 0.012);
  amp.gain.exponentialRampToValueAtTime(velocity * 0.14, time + duration * 0.5);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  const tri = ctx.createOscillator();
  tri.type = "triangle";
  tri.frequency.setValueAtTime(freq, time);

  const saw = ctx.createOscillator();
  saw.type = "sawtooth";
  saw.frequency.setValueAtTime(freq, time);
  const sawGain = ctx.createGain();
  sawGain.gain.setValueAtTime(0.22, time);

  tri.connect(filter);
  saw.connect(sawGain);
  sawGain.connect(filter);
  filter.connect(amp);
  amp.connect(dest);

  tri.start(time);
  saw.start(time);
  tri.stop(time + duration + 0.03);
  saw.stop(time + duration + 0.03);
}

function scheduleCityPopBell(
  ctx: AudioContext,
  dryDest: AudioNode,
  fxDest: AudioNode,
  time: number,
  midi: number,
  duration: number,
): void {
  const freq = midiToFreq(midi);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(0.085, time + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  const osc1 = ctx.createOscillator();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(freq, time);

  const osc2 = ctx.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(freq * 2, time);
  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime(0.18, time);

  osc1.connect(amp);
  osc2.connect(osc2Gain);
  osc2Gain.connect(amp);

  amp.connect(dryDest);
  amp.connect(fxDest);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + duration + 0.03);
  osc2.stop(time + duration + 0.03);
}

function scheduleSoftKick(ctx: AudioContext, dest: AudioNode, time: number, level: number): void {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(112, time);
  osc.frequency.exponentialRampToValueAtTime(45, time + 0.09);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(180, time);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(level * 0.34, time + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

  osc.connect(filter);
  filter.connect(amp);
  amp.connect(dest);

  osc.start(time);
  osc.stop(time + 0.24);
}

function scheduleMutedRimshot(ctx: AudioContext, dest: AudioNode, time: number, level: number): void {
  const body = ctx.createOscillator();
  body.type = "triangle";
  body.frequency.setValueAtTime(205, time);
  body.frequency.exponentialRampToValueAtTime(135, time + 0.045);

  const bodyAmp = ctx.createGain();
  bodyAmp.gain.setValueAtTime(level * 0.11, time);
  bodyAmp.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);

  body.connect(bodyAmp);
  bodyAmp.connect(dest);
  body.start(time);
  body.stop(time + 0.075);

  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(1850, time);
  bp.Q.setValueAtTime(1.4, time);

  const nAmp = ctx.createGain();
  nAmp.gain.setValueAtTime(level * 0.075, time);
  nAmp.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);

  noise.connect(bp);
  bp.connect(nAmp);
  nAmp.connect(dest);
  noise.start(time);
  noise.stop(time + 0.08);
}

function scheduleShaker(ctx: AudioContext, dest: AudioNode, time: number, level: number): void {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(6400, time);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(level * 0.045, time + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

  noise.connect(hp);
  hp.connect(amp);
  amp.connect(dest);
  noise.start(time);
  noise.stop(time + 0.055);
}

function scheduleDayStep(ctx: AudioContext, runner: TrackRunner, step: number, time: number): void {
  const bar = Math.floor(step / DAY_STEPS_PER_BAR) % DAY_BARS;
  const sub = step % DAY_STEPS_PER_BAR;

  // Gentle 16th-note swing on odd 16th steps
  const swingOffset = sub % 2 === 1 ? DAY_SIXTEENTH_SEC * 0.14 : 0;
  const t = time + swingOffset;

  // 1. Warm Rhodes comping
  const chord = DAY_CHORDS[bar];
  if (sub === 0) {
    scheduleRhodesChord(ctx, runner.busGain, t, chord, DAY_SIXTEENTH_SEC * 5.5, 0.9);
  } else if (sub === 6) {
    scheduleRhodesChord(ctx, runner.busGain, t, chord, DAY_SIXTEENTH_SEC * 4.5, 0.72);
  } else if (sub === 14) {
    scheduleRhodesChord(ctx, runner.busGain, t, chord, DAY_SIXTEENTH_SEC * 2.2, 0.55);
  }

  // 2. Bouncy Electric Bass groove
  const root = DAY_BASS_ROOTS[bar];
  if (sub === 0) {
    scheduleElectricBass(ctx, runner.busGain, t, root, DAY_SIXTEENTH_SEC * 3.2, 0.95);
  } else if (sub === 6) {
    scheduleElectricBass(ctx, runner.busGain, t, root + 12, DAY_SIXTEENTH_SEC * 1.8, 0.72);
  } else if (sub === 8) {
    scheduleElectricBass(ctx, runner.busGain, t, root + 7, DAY_SIXTEENTH_SEC * 2.5, 0.8);
  } else if (sub === 11) {
    scheduleElectricBass(ctx, runner.busGain, t, root, DAY_SIXTEENTH_SEC * 2.2, 0.75);
  } else if (sub === 14) {
    const nextRoot = DAY_BASS_ROOTS[(bar + 1) % DAY_BARS];
    const approach = nextRoot > root ? nextRoot - 1 : nextRoot + 1;
    scheduleElectricBass(ctx, runner.busGain, t, approach, DAY_SIXTEENTH_SEC * 1.8, 0.65);
  }

  // 3. Airy City Pop Bell melody (every 2 sixteenth steps = 8th-note grid)
  if (sub % 2 === 0) {
    const eighthIdx = bar * 8 + sub / 2;
    const melodyMidi = DAY_MELODY_EIGHTHS[eighthIdx];
    if (melodyMidi !== null) {
      scheduleCityPopBell(
        ctx,
        runner.busGain,
        runner.fxInput,
        t,
        melodyMidi,
        DAY_SIXTEENTH_SEC * 3.8,
      );
    }
  }

  // 4. Light brushed 80s groove kit
  if (sub === 0 || sub === 8 || sub === 10) {
    scheduleSoftKick(ctx, runner.busGain, t, sub === 0 ? 0.95 : 0.65);
  }
  if (sub === 4 || sub === 12) {
    scheduleMutedRimshot(ctx, runner.busGain, t, 0.85);
  }
  const shakerLevel = sub % 2 === 0 ? 0.85 : 0.42;
  scheduleShaker(ctx, runner.busGain, t, shakerLevel);
}

// --- NIGHT Track: Calm Nighttime Jazz with Tenor Saxophone (~74 BPM) ---
// Progression: Dm9 -> G13 -> Cmaj9 -> A7b9 -> Gm9 -> C13 -> Fmaj9 -> E7#9

const NIGHT_BPM = 74;
const NIGHT_TRIPLET_SEC = 60 / NIGHT_BPM / 3; // 3 triplet-eighths per beat
const NIGHT_BARS = 8;
const NIGHT_STEPS_PER_BAR = 12; // 4 beats * 3 triplets
const NIGHT_TOTAL_STEPS = NIGHT_BARS * NIGHT_STEPS_PER_BAR;

const NIGHT_CHORDS: readonly number[][] = [
  [50, 53, 60, 64, 69], // Dm9
  [43, 53, 59, 64, 69], // G13
  [48, 52, 59, 62, 67], // Cmaj9
  [45, 55, 58, 61, 64], // A7b9
  [43, 46, 53, 57, 62], // Gm9
  [48, 58, 62, 64, 69], // C13
  [41, 48, 52, 55, 60], // Fmaj9
  [40, 50, 56, 62, 67], // E7#9
];

// Walking basslines (4 quarter-notes per bar: beats 0, 1, 2, 3)
const NIGHT_WALKING_BASS: ReadonlyArray<readonly [number, number, number, number]> = [
  [38, 41, 45, 42], // Dm9 -> F -> A -> F# (to G)
  [43, 47, 45, 49], // G13 -> B -> A -> C# (to C)
  [36, 40, 43, 46], // Cmaj9 -> E -> G -> Bb (to A)
  [45, 43, 40, 44], // A7b9 -> G -> E -> G# (to Gm)
  [43, 46, 50, 47], // Gm9 -> Bb -> D -> B (to C)
  [36, 40, 43, 42], // C13 -> E -> G -> F# (to F)
  [41, 45, 48, 42], // Fmaj9 -> A -> C -> F# (to E)
  [40, 44, 47, 39], // E7#9 -> G# -> B -> Eb (to D)
];

interface SaxPhraseNote {
  step: number; // 0..95
  midi: number;
  durationSteps: number;
  velocity: number;
  legato?: boolean;
}

// Soulful, calm midnight dorian/blues phrases with natural rests
const NIGHT_SAX_PHRASES: readonly SaxPhraseNote[] = [
  // Phrase 1 over Dm9 -> G13 -> Cmaj9
  { step: 2, midi: 62, durationSteps: 4, velocity: 0.78 },
  { step: 6, midi: 65, durationSteps: 3, velocity: 0.84, legato: true },
  { step: 9, midi: 69, durationSteps: 5, velocity: 0.9, legato: true },
  { step: 14, midi: 67, durationSteps: 4, velocity: 0.8, legato: true },
  { step: 18, midi: 64, durationSteps: 8, velocity: 0.76, legato: true },
  // Rest on Cmaj9 beat 3-4, pickup into A7b9
  { step: 33, midi: 62, durationSteps: 3, velocity: 0.74 },
  { step: 36, midi: 61, durationSteps: 6, velocity: 0.82, legato: true },
  { step: 42, midi: 58, durationSteps: 4, velocity: 0.72, legato: true },

  // Phrase 2 over Gm9 -> C13 -> Fmaj9 -> E7#9
  { step: 50, midi: 62, durationSteps: 4, velocity: 0.78 },
  { step: 54, midi: 65, durationSteps: 3, velocity: 0.85, legato: true },
  { step: 57, midi: 69, durationSteps: 6, velocity: 0.92, legato: true },
  { step: 63, midi: 67, durationSteps: 3, velocity: 0.8, legato: true },
  { step: 66, midi: 64, durationSteps: 6, velocity: 0.82, legato: true },
  { step: 72, midi: 60, durationSteps: 9, velocity: 0.78, legato: true },
  // Quiet turnaround sigh on E7#9
  { step: 86, midi: 59, durationSteps: 4, velocity: 0.7 },
  { step: 90, midi: 56, durationSteps: 5, velocity: 0.68, legato: true },
];

const NIGHT_SAX_BY_STEP: ReadonlyMap<number, SaxPhraseNote> = new Map(
  NIGHT_SAX_PHRASES.map((note) => [note.step, note]),
);

function scheduleUprightBass(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  midi: number,
  duration: number,
): void {
  const freq = midiToFreq(midi);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.setValueAtTime(0.9, time);
  filter.frequency.setValueAtTime(360, time);
  filter.frequency.exponentialRampToValueAtTime(175, time + duration * 0.7);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(0.28, time + 0.014);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  const tri = ctx.createOscillator();
  tri.type = "triangle";
  tri.frequency.setValueAtTime(freq, time);

  const sub = ctx.createOscillator();
  sub.type = "sine";
  sub.frequency.setValueAtTime(freq, time);
  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.45, time);

  tri.connect(filter);
  sub.connect(subGain);
  subGain.connect(filter);
  filter.connect(amp);
  amp.connect(dest);

  tri.start(time);
  sub.start(time);
  tri.stop(time + duration + 0.03);
  sub.stop(time + duration + 0.03);

  // Subtle acoustic finger-pluck transient
  const pluck = ctx.createBufferSource();
  pluck.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(420, time);
  bp.Q.setValueAtTime(2.0, time);
  const pAmp = ctx.createGain();
  pAmp.gain.setValueAtTime(0.035, time);
  pAmp.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);
  pluck.connect(bp);
  bp.connect(pAmp);
  pAmp.connect(dest);
  pluck.start(time);
  pluck.stop(time + 0.03);
}

function scheduleJazzPianoComp(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  notes: readonly number[],
  duration: number,
  velocity: number,
): void {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.setValueAtTime(0.6, time);
  filter.frequency.setValueAtTime(1450, time);
  filter.frequency.exponentialRampToValueAtTime(680, time + duration);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(velocity * 0.11, time + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  filter.connect(amp);
  amp.connect(dest);

  for (let i = 0; i < notes.length; i++) {
    const freq = midiToFreq(notes[i]);
    const osc = ctx.createOscillator();
    osc.type = i === 0 ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, time);
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }
}

function scheduleTenorSaxNote(
  ctx: AudioContext,
  dryDest: AudioNode,
  fxDest: AudioNode,
  time: number,
  note: SaxPhraseNote,
  prevMidi: number | null,
): void {
  const duration = note.durationSteps * NIGHT_TRIPLET_SEC;
  const targetFreq = midiToFreq(note.midi);
  const startFreq =
    note.legato && prevMidi !== null ? midiToFreq(prevMidi) : targetFreq * 0.985;

  // Dual formant-shaped warmth (~750Hz & ~1600Hz) + gentle lowpass
  const formant1 = ctx.createBiquadFilter();
  formant1.type = "bandpass";
  formant1.frequency.setValueAtTime(750, time);
  formant1.Q.setValueAtTime(1.8, time);

  const formant2 = ctx.createBiquadFilter();
  formant2.type = "bandpass";
  formant2.frequency.setValueAtTime(1600, time);
  formant2.Q.setValueAtTime(2.2, time);

  const warmLp = ctx.createBiquadFilter();
  warmLp.type = "lowpass";
  warmLp.frequency.setValueAtTime(2150, time);
  warmLp.Q.setValueAtTime(0.7, time);

  const saxAmp = ctx.createGain();
  saxAmp.gain.setValueAtTime(0.0001, time);
  saxAmp.gain.linearRampToValueAtTime(note.velocity * 0.16, time + 0.065);
  saxAmp.gain.setValueAtTime(note.velocity * 0.145, time + Math.max(0.08, duration - 0.12));
  saxAmp.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.06);

  // Sawtooth + Triangle blend
  const saw = ctx.createOscillator();
  saw.type = "sawtooth";
  saw.frequency.setValueAtTime(startFreq, time);
  saw.frequency.exponentialRampToValueAtTime(targetFreq, time + (note.legato ? 0.065 : 0.035));

  const tri = ctx.createOscillator();
  tri.type = "triangle";
  tri.frequency.setValueAtTime(startFreq, time);
  tri.frequency.exponentialRampToValueAtTime(targetFreq, time + (note.legato ? 0.065 : 0.035));

  const sawGain = ctx.createGain();
  sawGain.gain.setValueAtTime(0.55, time);
  const triGain = ctx.createGain();
  triGain.gain.setValueAtTime(0.45, time);

  // Natural delayed-onset vibrato LFO (5.2 Hz)
  const vibratoLfo = ctx.createOscillator();
  vibratoLfo.type = "sine";
  vibratoLfo.frequency.setValueAtTime(5.2, time);

  const vibratoDepth = ctx.createGain();
  vibratoDepth.gain.setValueAtTime(0.0001, time);
  vibratoDepth.gain.setValueAtTime(0.0001, time + Math.min(0.26, duration * 0.35));
  vibratoDepth.gain.linearRampToValueAtTime(
    targetFreq * 0.011,
    time + Math.min(0.55, duration * 0.75),
  );

  vibratoLfo.connect(vibratoDepth);
  vibratoDepth.connect(saw.frequency);
  vibratoDepth.connect(tri.frequency);

  saw.connect(sawGain);
  tri.connect(triGain);

  sawGain.connect(formant1);
  triGain.connect(formant1);
  sawGain.connect(formant2);
  triGain.connect(formant2);

  const f1Gain = ctx.createGain();
  f1Gain.gain.setValueAtTime(0.75, time);
  const f2Gain = ctx.createGain();
  f2Gain.gain.setValueAtTime(0.38, time);

  formant1.connect(f1Gain);
  formant2.connect(f2Gain);
  f1Gain.connect(warmLp);
  f2Gain.connect(warmLp);

  warmLp.connect(saxAmp);
  saxAmp.connect(dryDest);
  saxAmp.connect(fxDest);

  // Subtle breath-noise attack layer
  const breath = ctx.createBufferSource();
  breath.buffer = getNoiseBuffer(ctx);
  const breathBp = ctx.createBiquadFilter();
  breathBp.type = "bandpass";
  breathBp.frequency.setValueAtTime(1450, time);
  breathBp.Q.setValueAtTime(1.5, time);
  const breathAmp = ctx.createGain();
  breathAmp.gain.setValueAtTime(0.0001, time);
  breathAmp.gain.linearRampToValueAtTime(note.velocity * 0.028, time + 0.03);
  breathAmp.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

  breath.connect(breathBp);
  breathBp.connect(breathAmp);
  breathAmp.connect(dryDest);

  const stopAt = time + duration + 0.08;
  saw.start(time);
  tri.start(time);
  vibratoLfo.start(time);
  breath.start(time);

  saw.stop(stopAt);
  tri.stop(stopAt);
  vibratoLfo.stop(stopAt);
  breath.stop(time + 0.16);
}

function scheduleRideCymbal(ctx: AudioContext, dest: AudioNode, time: number, accent: boolean): void {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(5200, time);

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(7900, time);
  bp.Q.setValueAtTime(3.2, time);

  const decay = accent ? 0.16 : 0.08;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(accent ? 0.048 : 0.026, time + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  noise.connect(hp);
  hp.connect(bp);
  bp.connect(amp);
  amp.connect(dest);

  noise.start(time);
  noise.stop(time + decay + 0.02);
}

function scheduleBrushedSnare(ctx: AudioContext, dest: AudioNode, time: number): void {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(2200, time);
  bp.Q.setValueAtTime(1.1, time);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(0.032, time + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.095);

  noise.connect(bp);
  bp.connect(amp);
  amp.connect(dest);

  noise.start(time);
  noise.stop(time + 0.11);
}

function scheduleNightStep(ctx: AudioContext, runner: TrackRunner, step: number, time: number): void {
  const bar = Math.floor(step / NIGHT_STEPS_PER_BAR) % NIGHT_BARS;
  const sub = step % NIGHT_STEPS_PER_BAR;

  // 1. Upright Walking Bass on quarter beats (steps 0, 3, 6, 9)
  if (sub % 3 === 0) {
    const beat = sub / 3;
    const bassMidi = NIGHT_WALKING_BASS[bar][beat];
    scheduleUprightBass(ctx, runner.busGain, time, bassMidi, NIGHT_TRIPLET_SEC * 2.85);
  }

  // 2. Relaxed swung Jazz Piano comping
  const chord = NIGHT_CHORDS[bar];
  if (sub === 0) {
    scheduleJazzPianoComp(ctx, runner.busGain, time, chord, NIGHT_TRIPLET_SEC * 3.8, 0.85);
  } else if (sub === 5) {
    scheduleJazzPianoComp(ctx, runner.busGain, time, chord, NIGHT_TRIPLET_SEC * 2.4, 0.65);
  } else if (sub === 11) {
    scheduleJazzPianoComp(ctx, runner.busGain, time, chord, NIGHT_TRIPLET_SEC * 1.8, 0.52);
  }

  // 3. Expressive Warm Tenor Saxophone Lead
  const saxNote = NIGHT_SAX_BY_STEP.get(step);
  if (saxNote) {
    scheduleTenorSaxNote(ctx, runner.busGain, runner.fxInput, time, saxNote, runner.lastSaxMidi);
    runner.lastSaxMidi = saxNote.midi;
  }

  // 4. Soft Swung Ride Cymbal (ding-ding-a-ding: steps 0, 3, 5, 6, 9, 11)
  if (sub === 0 || sub === 3 || sub === 6 || sub === 9) {
    scheduleRideCymbal(ctx, runner.busGain, time, sub === 3 || sub === 9);
  } else if (sub === 5 || sub === 11) {
    scheduleRideCymbal(ctx, runner.busGain, time, false);
  }

  // 5. Subtle brushed snare on beats 2 and 4
  if (sub === 3 || sub === 9) {
    scheduleBrushedSnare(ctx, runner.busGain, time);
  }
}

// --- Track Runner Lifecycle & 1.8s Crossfade ---

function createEchoBus(
  ctx: AudioContext,
  dest: AudioNode,
  delayTime: number,
  feedback: number,
  cutoffHz: number,
  wetLevel: number,
): { input: GainNode; nodes: AudioNode[] } {
  const input = ctx.createGain();
  const delay = ctx.createDelay(1.0);
  delay.delayTime.setValueAtTime(delayTime, ctx.currentTime);

  const fbGain = ctx.createGain();
  fbGain.gain.setValueAtTime(feedback, ctx.currentTime);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(cutoffHz, ctx.currentTime);

  const wet = ctx.createGain();
  wet.gain.setValueAtTime(wetLevel, ctx.currentTime);

  input.connect(delay);
  delay.connect(lp);
  lp.connect(fbGain);
  fbGain.connect(delay);
  lp.connect(wet);
  wet.connect(dest);

  return { input, nodes: [input, delay, fbGain, lp, wet] };
}

function createRunner(
  ctx: AudioContext,
  dest: AudioNode,
  mode: "DAY" | "NIGHT",
): TrackRunner {
  const now = ctx.currentTime;
  const busGain = ctx.createGain();
  busGain.gain.setValueAtTime(0.0001, now);
  busGain.connect(dest);

  const echo =
    mode === "DAY"
      ? createEchoBus(ctx, busGain, DAY_SIXTEENTH_SEC * 3, 0.28, 2200, 0.34)
      : createEchoBus(ctx, busGain, 0.38, 0.22, 1450, 0.28);

  const runner: TrackRunner = {
    mode,
    busGain,
    fxInput: echo.input,
    timerId: null,
    stopTimeoutId: null,
    nextNoteTime: now + 0.05,
    stepIndex: 0,
    lastSaxMidi: null,
    cleanupNodes: [busGain, ...echo.nodes],
  };

  const stepDuration = mode === "DAY" ? DAY_SIXTEENTH_SEC : NIGHT_TRIPLET_SEC;
  const totalSteps = mode === "DAY" ? DAY_TOTAL_STEPS : NIGHT_TOTAL_STEPS;

  const tick = (): void => {
    if (ctx.state !== "running") {
      runner.nextNoteTime = ctx.currentTime + 0.05;
      return;
    }
    while (runner.nextNoteTime < ctx.currentTime + LOOKAHEAD_SEC) {
      if (mode === "DAY") {
        scheduleDayStep(ctx, runner, runner.stepIndex, runner.nextNoteTime);
      } else {
        scheduleNightStep(ctx, runner, runner.stepIndex, runner.nextNoteTime);
      }
      runner.nextNoteTime += stepDuration;
      runner.stepIndex = (runner.stepIndex + 1) % totalSteps;
    }
  };

  if (typeof window !== "undefined") {
    runner.timerId = window.setInterval(tick, SCHEDULER_INTERVAL_MS);
  }
  tick();

  return runner;
}

function fadeInRunner(ctx: AudioContext, runner: TrackRunner): void {
  if (runner.stopTimeoutId !== null && typeof window !== "undefined") {
    window.clearTimeout(runner.stopTimeoutId);
    runner.stopTimeoutId = null;
  }
  const now = ctx.currentTime;
  runner.busGain.gain.cancelScheduledValues(now);
  runner.busGain.gain.setValueAtTime(Math.max(0.0001, runner.busGain.gain.value), now);
  runner.busGain.gain.linearRampToValueAtTime(1.0, now + CROSSFADE_SEC);
}

function fadeOutAndDisposeRunner(
  ctx: AudioContext,
  runner: TrackRunner,
  onDisposed: () => void,
): void {
  const now = ctx.currentTime;
  runner.busGain.gain.cancelScheduledValues(now);
  runner.busGain.gain.setValueAtTime(Math.max(0.0001, runner.busGain.gain.value), now);
  runner.busGain.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_SEC);

  if (runner.stopTimeoutId !== null && typeof window !== "undefined") {
    window.clearTimeout(runner.stopTimeoutId);
  }

  const dispose = (): void => {
    if (runner.timerId !== null && typeof window !== "undefined") {
      window.clearInterval(runner.timerId);
      runner.timerId = null;
    }
    for (const node of runner.cleanupNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    }
    onDisposed();
  };

  if (typeof window !== "undefined") {
    runner.stopTimeoutId = window.setTimeout(dispose, Math.ceil(CROSSFADE_SEC * 1000) + 80);
  } else {
    dispose();
  }
}

function activateModeOnContext(
  ctx: AudioContext,
  mode: MusicTrackMode,
  targetGain: number,
): void {
  const dest = ensureMasterBus(ctx, targetGain);
  syncMusicGain(targetGain);

  if (mode === "STOP") {
    if (dayRunner) {
      const r = dayRunner;
      fadeOutAndDisposeRunner(ctx, r, () => {
        if (dayRunner === r) dayRunner = null;
      });
    }
    if (nightRunner) {
      const r = nightRunner;
      fadeOutAndDisposeRunner(ctx, r, () => {
        if (nightRunner === r) nightRunner = null;
      });
    }
    return;
  }

  if (mode === "DAY") {
    if (nightRunner) {
      const r = nightRunner;
      fadeOutAndDisposeRunner(ctx, r, () => {
        if (nightRunner === r) nightRunner = null;
      });
    }
    if (!dayRunner) {
      dayRunner = createRunner(ctx, dest, "DAY");
    }
    fadeInRunner(ctx, dayRunner);
    return;
  }

  if (mode === "NIGHT") {
    if (dayRunner) {
      const r = dayRunner;
      fadeOutAndDisposeRunner(ctx, r, () => {
        if (dayRunner === r) dayRunner = null;
      });
    }
    if (!nightRunner) {
      nightRunner = createRunner(ctx, dest, "NIGHT");
    }
    fadeInRunner(ctx, nightRunner);
  }
}

// --- Public API ---

export function startMusicTrack(
  mode: MusicTrackMode,
  ctxGetter: () => AudioContext | null,
  getTargetGain: () => number,
): void {
  currentMode = mode;
  lastCtxGetter = ctxGetter;
  lastGetTargetGain = getTargetGain;

  if (typeof window === "undefined") {
    return;
  }

  if (mode === "STOP") {
    disarmGestureUnlock();
    const ctx = activeCtx ?? ctxGetter();
    if (ctx) {
      activateModeOnContext(ctx, "STOP", getTargetGain());
    }
    return;
  }

  const ctx = ctxGetter();
  if (!ctx || ctx.state === "suspended") {
    armGestureUnlock();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume()
        .then(() => {
          if (currentMode === mode) {
            disarmGestureUnlock();
            activateModeOnContext(ctx, mode, getTargetGain());
          }
        })
        .catch(() => {});
    }
    return;
  }

  disarmGestureUnlock();
  activateModeOnContext(ctx, mode, getTargetGain());
}

export function syncMusicGain(targetGain: number): void {
  if (typeof window === "undefined") return;
  if (!activeCtx || !masterGainNode) return;

  const clamped = clampGain(targetGain);
  const now = activeCtx.currentTime;
  masterGainNode.gain.cancelScheduledValues(now);
  masterGainNode.gain.setTargetAtTime(clamped, now, 0.04);
}

export function stopMusic(): void {
  currentMode = "STOP";
  disarmGestureUnlock();

  if (typeof window === "undefined") {
    return;
  }

  const ctx = activeCtx ?? (lastCtxGetter ? lastCtxGetter() : null);
  if (ctx) {
    const gain = lastGetTargetGain ? lastGetTargetGain() : 0;
    activateModeOnContext(ctx, "STOP", gain);
  }
}

export function getCurrentMusicMode(): MusicTrackMode {
  return currentMode;
}

export function isMusicActive(): boolean {
  return currentMode !== "STOP" && (dayRunner !== null || nightRunner !== null);
}
