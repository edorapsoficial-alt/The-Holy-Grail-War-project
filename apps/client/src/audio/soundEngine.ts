import type { UserSettings } from "../ui/MainMenuOverlay.js";
import {
  CHARACTER_SFX_METADATA,
  playCharacterSfxCue,
  resolveCharacterSfxKind,
  type CharacterSfxKind,
  type MasterSfxKind,
  type ServantSfxKind,
} from "./characterSfx.js";
import {
  getCurrentMusicMode,
  isMusicActive,
  startMusicTrack,
  stopMusic,
  syncMusicGain,
  type MusicTrackMode,
} from "./musicEngine.js";
import {
  CORE_SFX_METADATA,
  playCoreSfx,
  type CoreSfxKind,
} from "./sfxCore.js";

export {
  CHARACTER_SFX_METADATA,
  CORE_SFX_METADATA,
  resolveCharacterSfxKind,
  type CharacterSfxKind,
  type CoreSfxKind,
  type MasterSfxKind,
  type MusicTrackMode,
  type ServantSfxKind,
};

let audioCtx: AudioContext | null = null;
let audioSleepMuted = false;
const HOVER_DEBOUNCE_MS = 45;
let lastHoverAtMs = -HOVER_DEBOUNCE_MS;

let currentAudioSettings: Pick<
  UserSettings,
  "muted" | "masterVolume" | "musicVolume" | "sfxVolume"
> = {
  muted: false,
  masterVolume: 80,
  musicVolume: 65,
  sfxVolume: 85,
};

export function setAudioSleepMuted(sleeping: boolean): void {
  audioSleepMuted = sleeping;
  syncMusicGain(sleeping ? 0 : getEffectiveMusicGain());
}

export function isAudioSleepMuted(): boolean {
  return audioSleepMuted;
}

export function applyAudioSettings(
  settings: Pick<UserSettings, "muted" | "masterVolume" | "musicVolume" | "sfxVolume">,
): void {
  currentAudioSettings = {
    muted: settings.muted,
    masterVolume: settings.masterVolume,
    musicVolume: settings.musicVolume,
    sfxVolume: settings.sfxVolume,
  };
  syncMusicGain(audioSleepMuted ? 0 : getEffectiveMusicGain());
}

export function getEffectiveSfxGain(): number {
  if (currentAudioSettings.muted) return 0;
  return (
    Math.max(0, Math.min(1, currentAudioSettings.masterVolume / 100)) *
    Math.max(0, Math.min(1, currentAudioSettings.sfxVolume / 100))
  );
}

export function getEffectiveMusicGain(): number {
  if (currentAudioSettings.muted) return 0;
  return (
    Math.max(0, Math.min(1, currentAudioSettings.masterVolume / 100)) *
    Math.max(0, Math.min(1, currentAudioSettings.musicVolume / 100))
  );
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type SfxCueKind = CoreSfxKind | CharacterSfxKind;

const SLEEP_ALLOWED_CUES: ReadonlySet<SfxCueKind> = new Set([
  "alert_watched",
  "wake_alarm",
]);

const CHARACTER_SFX_SET: ReadonlySet<string> = new Set(
  CHARACTER_SFX_METADATA.map((entry) => entry.id),
);

export function playSfxCue(kind: SfxCueKind): void {
  if (audioSleepMuted && !SLEEP_ALLOWED_CUES.has(kind)) {
    return;
  }
  const gain = getEffectiveSfxGain();
  if (gain <= 0.005) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (CHARACTER_SFX_SET.has(kind)) {
      playCharacterSfxCue(ctx, kind as CharacterSfxKind, gain);
      return;
    }
    playCoreSfx(ctx, kind as CoreSfxKind, gain);
  } catch {
    // Ignore autoplay/audio restriction errors
  }
}

export function playHoverSfx(): void {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastHoverAtMs < HOVER_DEBOUNCE_MS) {
    return;
  }
  lastHoverAtMs = now;
  playSfxCue("ui_hover");
}

export function playCharacterSfx(characterId?: string | null): void {
  const kind = resolveCharacterSfxKind(characterId);
  if (kind) {
    playSfxCue(kind);
  }
}

export function startGameMusic(mode: MusicTrackMode): void {
  startMusicTrack(mode, getAudioContext, () =>
    audioSleepMuted ? 0 : getEffectiveMusicGain(),
  );
}

export function stopGameMusic(): void {
  stopMusic();
}

export function getGameMusicMode(): MusicTrackMode {
  return getCurrentMusicMode();
}

export function isGameMusicPlaying(): boolean {
  return isMusicActive();
}
