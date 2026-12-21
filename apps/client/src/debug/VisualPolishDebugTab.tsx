import { useState } from "react";
import {
  CHARACTER_SFX_METADATA,
  CORE_SFX_METADATA,
  playCharacterSfx,
  playHoverSfx,
  playSfxCue,
  startGameMusic,
  stopGameMusic,
  type CoreSfxKind,
  type MusicTrackMode,
} from "../audio/soundEngine.js";
import { ALL_VFX_EFFECT_KINDS, VFX_PRESET_CATALOG } from "../vfx/vfxCatalog.js";
import type { FloatingPopupKind, VfxEffectKind } from "../vfx/vfxTypes.js";
import type { RigAnimClip } from "../renderer/characterRigAnimator.js";
import type { GraphicsQualityPreset, RendererPerfStats } from "../renderer/graphicsQuality.js";
import { resetTutorialCompleted } from "../tutorial/tutorialSteps.js";
import type { SpriteShowcaseTab } from "./SpriteShowcaseModal.js";

export type LightingPreviewMode = "AUTO" | "DAY" | "SUNSET" | "NIGHT" | "INTERIORS";
export type DebugMusicOverride = "AUTO" | MusicTrackMode;

export type UiScreenPreviewTarget =
  | "MAIN_MENU"
  | "WAITING_ROOM"
  | "NOTEBOOK"
  | "ID_CARD"
  | "NEWSPAPER"
  | "CHURCH_CONTRACTS"
  | "SHOP"
  | "VICTORY";

export interface VisualPolishDebugTabProps {
  lightingPreviewMode: LightingPreviewMode;
  onChangeLightingPreviewMode: (mode: LightingPreviewMode) => void;
  onJumpLandmark: (landmark: "SHRINE_TORII" | "HARBOR_CRANES" | "DOWNTOWN_NEON" | "CHURCH_HILL") => void;
  onOpenSpriteShowcase: (tab: SpriteShowcaseTab) => void;
  onTriggerBoutiqueSwap: () => void;
  onOpenSkillIconAtlas: () => void;
  onTriggerVfx: (kind: VfxEffectKind) => void;
  onTriggerPopup: (kind: FloatingPopupKind) => void;
  onOpenUiScreen: (screen: UiScreenPreviewTarget) => void;
  onSimulatePhaseBanner: () => void;
  onSimulateWatchedAlert: () => void;
  onSimulateInvalidTarget: () => void;
  onTestSfxChime: () => void;
  showHudSafeArea: boolean;
  onToggleHudSafeArea: (enabled: boolean) => void;
  onLaunchInteractiveTutorial?: () => void;
  onResetTutorialFlag?: () => void;
  debugMusicOverride?: DebugMusicOverride;
  onChangeDebugMusicOverride?: (mode: DebugMusicOverride) => void;
  debugRigPoseOverride?: RigAnimClip | "AUTO";
  onChangeDebugRigPoseOverride?: (mode: RigAnimClip | "AUTO") => void;
  graphicsQuality?: GraphicsQualityPreset;
  onChangeGraphicsQuality?: (preset: GraphicsQualityPreset) => void;
  perfStats?: RendererPerfStats | null;
  turnReplaySummary?: { turnNumber: number; moveCount: number; cueCount: number } | null;
  debugReplaySpeedMult?: number;
  onChangeDebugReplaySpeedMult?: (speed: number) => void;
  onReplayLastTurn?: () => void;
}

const LIGHTING_MODES: ReadonlyArray<{ id: LightingPreviewMode; label: string }> = [
  { id: "AUTO", label: "Auto" },
  { id: "DAY", label: "Day" },
  { id: "SUNSET", label: "Sunset" },
  { id: "NIGHT", label: "Night" },
  { id: "INTERIORS", label: "Interiors" },
];

const LANDMARK_BUTTONS: ReadonlyArray<{
  id: "SHRINE_TORII" | "HARBOR_CRANES" | "DOWNTOWN_NEON" | "CHURCH_HILL";
  label: string;
}> = [
  { id: "SHRINE_TORII", label: "Shrine Torii" },
  { id: "HARBOR_CRANES", label: "Harbor Cranes" },
  { id: "DOWNTOWN_NEON", label: "Downtown Neon" },
  { id: "CHURCH_HILL", label: "Church Hill" },
];

const POPUP_BUTTONS: ReadonlyArray<{ kind: FloatingPopupKind; label: string; tone: string }> = [
  { kind: "damage", label: "Damage", tone: "border-rose-400/50 text-rose-200" },
  { kind: "crit", label: "Crit", tone: "border-amber-400/60 text-amber-200" },
  { kind: "shield", label: "Shield", tone: "border-sky-400/50 text-sky-200" },
  { kind: "heal", label: "Heal", tone: "border-emerald-400/50 text-emerald-200" },
  { kind: "status", label: "Status", tone: "border-violet-400/50 text-violet-200" },
];

const UI_SCREEN_BUTTONS: ReadonlyArray<{ id: UiScreenPreviewTarget; label: string }> = [
  { id: "MAIN_MENU", label: "Main Menu" },
  { id: "WAITING_ROOM", label: "Waiting Room" },
  { id: "NOTEBOOK", label: "Notebook" },
  { id: "ID_CARD", label: "Citizen ID Card" },
  { id: "NEWSPAPER", label: "Newspaper" },
  { id: "CHURCH_CONTRACTS", label: "Church Contracts" },
  { id: "SHOP", label: "Shop" },
  { id: "VICTORY", label: "Victory Summary" },
];

const MUSIC_TRACK_BUTTONS: ReadonlyArray<{ id: DebugMusicOverride; label: string }> = [
  { id: "AUTO", label: "Auto" },
  { id: "DAY", label: "Day (City Pop)" },
  { id: "NIGHT", label: "Night (Sax Jazz)" },
  { id: "STOP", label: "Stop" },
];

const COMBAT_SFX_BUTTONS: ReadonlyArray<{ id: CoreSfxKind; label: string }> = [
  { id: "hit", label: "Hit" },
  { id: "impact", label: "Impact" },
  { id: "heal", label: "Heal" },
  { id: "status", label: "Status" },
  { id: "shield", label: "Shield" },
  { id: "crit", label: "Crit" },
];

const UI_TRANSITION_SFX_BUTTONS: ReadonlyArray<{
  id: CoreSfxKind;
  label: string;
  useHoverDebounced?: boolean;
}> = [
  { id: "ui_hover", label: "Hover", useHoverDebounced: true },
  { id: "ui_click", label: "Click" },
  { id: "transition_screen", label: "Screen" },
  { id: "transition_day", label: "Dawn" },
  { id: "transition_night", label: "Nightfall" },
  { id: "transition_summon", label: "Summon" },
];

const CORE_SFX_LABEL_BY_ID = new Map(CORE_SFX_METADATA.map((entry) => [entry.id, entry.label]));
const MASTER_SFX_ENTRIES = CHARACTER_SFX_METADATA.filter((entry) => entry.group === "MASTER");
const SERVANT_SFX_ENTRIES = CHARACTER_SFX_METADATA.filter((entry) => entry.group === "SERVANT");

/**
 * DevPanel (F9) -> "Visuals & UX (2.7)" tab housing all 8 Phase 2.7 debug tools.
 * Strictly gated behind VITE_ENABLE_DEBUG_TOOLS === "true" via DevPanel.
 */
export function VisualPolishDebugTab({
  lightingPreviewMode,
  onChangeLightingPreviewMode,
  onJumpLandmark,
  onOpenSpriteShowcase,
  onTriggerBoutiqueSwap,
  onOpenSkillIconAtlas,
  onTriggerVfx,
  onTriggerPopup,
  onOpenUiScreen,
  onSimulatePhaseBanner,
  onSimulateWatchedAlert,
  onSimulateInvalidTarget,
  onTestSfxChime,
  showHudSafeArea,
  onToggleHudSafeArea,
  onLaunchInteractiveTutorial,
  onResetTutorialFlag,
  debugMusicOverride,
  onChangeDebugMusicOverride,
  debugRigPoseOverride = "AUTO",
  onChangeDebugRigPoseOverride,
  graphicsQuality = "medium",
  onChangeGraphicsQuality,
  perfStats = null,
  turnReplaySummary = null,
  debugReplaySpeedMult = 1,
  onChangeDebugReplaySpeedMult,
  onReplayLastTurn,
}: VisualPolishDebugTabProps) {
  const [localMusicOverride, setLocalMusicOverride] = useState<DebugMusicOverride>("AUTO");
  const effectiveMusicOverride = debugMusicOverride ?? localMusicOverride;

  const handleSelectMusicOverride = (mode: DebugMusicOverride) => {
    if (onChangeDebugMusicOverride) {
      onChangeDebugMusicOverride(mode);
      return;
    }
    setLocalMusicOverride(mode);
    if (mode === "STOP") {
      stopGameMusic();
    } else if (mode === "DAY" || mode === "NIGHT") {
      startGameMusic(mode);
    } else {
      startGameMusic("NIGHT");
    }
  };

  return (
    <div className="space-y-3 text-xs">
      {/* 3D Performance Telemetry & Quality Preset */}
      <div className="space-y-2 rounded-lg border border-emerald-400/25 bg-black/30 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            3D Performance &amp; Quality Preset
          </span>
          <span className="font-mono text-[10px] font-bold text-amber-200">
            {perfStats ? `${perfStats.fps} FPS` : "Measuring…"}
          </span>
        </div>
        {onChangeGraphicsQuality ? (
          <div className="grid grid-cols-3 gap-1">
            {(["low", "medium", "high"] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onChangeGraphicsQuality(q)}
                className={`rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                  graphicsQuality === q
                    ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                    : "border-white/10 bg-white/5 text-[#b8b09c] hover:border-white/25"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        ) : null}
        {perfStats ? (
          <div className="grid grid-cols-3 gap-1 font-mono text-[10px] text-[#cbd5e1]">
            <div className="rounded bg-white/5 px-1.5 py-1">
              <div className="text-[9px] text-[#8f98a8]">Draw Calls</div>
              <div className="font-bold text-sky-200">{perfStats.drawCalls}</div>
            </div>
            <div className="rounded bg-white/5 px-1.5 py-1">
              <div className="text-[9px] text-[#8f98a8]">Triangles</div>
              <div className="font-bold text-sky-200">{perfStats.triangles.toLocaleString()}</div>
            </div>
            <div className="rounded bg-white/5 px-1.5 py-1">
              <div className="text-[9px] text-[#8f98a8]">Shaders</div>
              <div className="font-bold text-violet-200">{perfStats.programs}</div>
            </div>
            <div className="rounded bg-white/5 px-1.5 py-1">
              <div className="text-[9px] text-[#8f98a8]">Geometries</div>
              <div className="font-bold text-amber-200">{perfStats.geometries}</div>
            </div>
            <div className="rounded bg-white/5 px-1.5 py-1">
              <div className="text-[9px] text-[#8f98a8]">Textures</div>
              <div className="font-bold text-amber-200">{perfStats.textures}</div>
            </div>
            <div className="rounded bg-white/5 px-1.5 py-1">
              <div className="text-[9px] text-[#8f98a8]">Preset</div>
              <div className="font-bold uppercase text-emerald-200">{graphicsQuality}</div>
            </div>
          </div>
        ) : null}
      </div>

      {/* 2.7.1 Preview Sector Lighting & Props */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
            2.7.1 Sector Lighting & Props
          </span>
          <span className="font-mono text-[10px] text-[#8f98a8]">
            Mode: {lightingPreviewMode}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {LIGHTING_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeLightingPreviewMode(m.id)}
              className={`rounded border px-1.5 py-1 text-[10px] font-bold transition ${
                lightingPreviewMode === m.id
                  ? "border-amber-400 bg-amber-500/25 text-amber-100"
                  : "border-white/10 bg-white/5 text-[#b8b09c] hover:border-white/25"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          {LANDMARK_BUTTONS.map((lm) => (
            <button
              key={lm.id}
              type="button"
              onClick={() => onJumpLandmark(lm.id)}
              className="rounded border border-cyan-400/35 bg-cyan-950/30 px-2 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-900/40"
            >
              Jump: {lm.label}
            </button>
          ))}
        </div>
        {onChangeDebugRigPoseOverride ? (
          <div className="space-y-1 pt-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              3D Rig Pose Preview (All Characters)
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(["AUTO", "IDLE", "WALK", "SPRINT", "CAST_SKILL", "SLEEP", "DEATHSTRUCK"] as const).map(
                (pose) => (
                  <button
                    key={pose}
                    type="button"
                    onClick={() => onChangeDebugRigPoseOverride(pose)}
                    className={`rounded border px-1.5 py-1 text-[9px] font-bold transition ${
                      debugRigPoseOverride === pose
                        ? "border-sky-400 bg-sky-500/25 text-sky-100"
                        : "border-white/10 bg-white/5 text-[#b8b09c] hover:border-white/25"
                    }`}
                  >
                    {pose}
                  </button>
                ),
              )}
            </div>
          </div>
        ) : null}
        {onReplayLastTurn ? (
          <div className="space-y-1.5 border-t border-white/10 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                End-Turn LOS Replay (30–60 FPS)
              </span>
              <span className="font-mono text-[9px] text-[#8f98a8]">
                {turnReplaySummary
                  ? `T#${turnReplaySummary.turnNumber} · ${turnReplaySummary.moveCount} path · ${turnReplaySummary.cueCount} cue`
                  : "No replay yet"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!turnReplaySummary}
                onClick={onReplayLastTurn}
                className="flex-1 rounded border border-emerald-400/45 bg-emerald-950/35 px-2 py-1 text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-900/45 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Replay Last Turn
              </button>
              {onChangeDebugReplaySpeedMult
                ? ([1, 0.5] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onChangeDebugReplaySpeedMult(spd)}
                      className={`rounded border px-2 py-1 text-[10px] font-bold transition ${
                        debugReplaySpeedMult === spd
                          ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                          : "border-white/10 bg-white/5 text-[#b8b09c] hover:border-white/25"
                      }`}
                    >
                      {spd}×
                    </button>
                  ))
                : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* 2.7.2 & 2.7.3 Sprite Showcase + Boutique Swap */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
          2.7.2 & 2.7.3 Standee & Wardrobe Inspectors
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenSpriteShowcase("SERVANTS")}
            className="rounded border border-[#c8aa6e]/45 bg-[#c8aa6e]/10 px-2 py-1.5 text-[11px] font-semibold text-[#f4ecd8] hover:bg-[#c8aa6e]/20"
          >
            Servant Pose & Fog Showcase
          </button>
          <button
            type="button"
            onClick={() => onOpenSpriteShowcase("CITIZENS")}
            className="rounded border border-[#c8aa6e]/45 bg-[#c8aa6e]/10 px-2 py-1.5 text-[11px] font-semibold text-[#f4ecd8] hover:bg-[#c8aa6e]/20"
          >
            NPC & Disguise Wardrobe
          </button>
        </div>
        <button
          type="button"
          onClick={onTriggerBoutiqueSwap}
          className="w-full rounded border border-violet-400/45 bg-violet-950/35 px-2 py-1 text-[10px] font-bold text-violet-200 hover:bg-violet-900/45"
        >
          Trigger Boutique Disguise Swap Flash
        </button>
      </div>

      {/* 2.7.4 Skill & Icon Atlas Sheet */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
            2.7.4 Skill & Icon Atlas Sheet
          </span>
          <span className="font-mono text-[10px] text-[#8f98a8]">140 SVGs</span>
        </div>
        <button
          type="button"
          onClick={onOpenSkillIconAtlas}
          className="w-full rounded border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
        >
          Open Skill & Icon Atlas Modal
        </button>
      </div>

      {/* 2.7.5 VFX Trigger Playground */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
            2.7.5 PixiJS VFX Playground
          </span>
          <span className="font-mono text-[10px] text-[#8f98a8]">12 Presets</span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          {ALL_VFX_EFFECT_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => onTriggerVfx(kind)}
              className="truncate rounded border border-white/15 bg-white/5 px-2 py-1 text-left text-[10px] font-semibold text-[#e6dec8] hover:border-[#c8aa6e]/60 hover:bg-[#c8aa6e]/15"
            >
              {VFX_PRESET_CATALOG[kind].displayName}
            </button>
          ))}
        </div>
        <div className="pt-1">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            Floating Combat Popups
          </div>
          <div className="grid grid-cols-5 gap-1">
            {POPUP_BUTTONS.map((p) => (
              <button
                key={p.kind}
                type="button"
                onClick={() => onTriggerPopup(p.kind)}
                className={`rounded border bg-black/40 px-1 py-1 text-[10px] font-bold hover:bg-white/10 ${p.tone}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2.7.6 Open Any UI Screen / Theme Check */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
          2.7.6 UI Screen & Theme Launcher
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {UI_SCREEN_BUTTONS.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => onOpenUiScreen(btn.id)}
              className="rounded border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-semibold text-[#e6dec8] hover:border-[#c8aa6e]/60 hover:bg-[#c8aa6e]/15"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2.7.7 Simulate UX Toast / Alert / Phase Banner Stack */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
          2.7.7 Banners, Alerts & SFX
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onSimulatePhaseBanner}
            className="rounded border border-sky-400/45 bg-sky-950/35 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-900/45"
          >
            Phase 1→4 Sequence
          </button>
          <button
            type="button"
            onClick={onSimulateWatchedAlert}
            className="rounded border border-rose-400/50 bg-rose-950/40 px-2 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-900/50"
          >
            "You are being watched."
          </button>
          <button
            type="button"
            onClick={onSimulateInvalidTarget}
            className="rounded border border-amber-400/50 bg-amber-950/35 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-900/45"
          >
            Invalid-Target Toast
          </button>
          <button
            type="button"
            onClick={onTestSfxChime}
            className="rounded border border-emerald-400/50 bg-emerald-950/35 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-900/45"
          >
            WebAudio SFX Chime
          </button>
        </div>
      </div>

      {/* Audio & Music Pack Soundboard */}
      <div className="space-y-2.5 rounded-lg border border-amber-400/25 bg-black/30 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
            Audio & Music Pack Soundboard
          </span>
          <span className="font-mono text-[10px] text-[#8f98a8]">
            Music: {effectiveMusicOverride}
          </span>
        </div>

        {/* Music Tracks */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            Music Tracks
          </div>
          <div className="grid grid-cols-2 gap-1">
            {MUSIC_TRACK_BUTTONS.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => handleSelectMusicOverride(track.id)}
                className={`rounded border px-2 py-1 text-[10px] font-bold transition ${
                  effectiveMusicOverride === track.id
                    ? "border-amber-400 bg-amber-500/25 text-amber-100"
                    : "border-white/10 bg-white/5 text-[#b8b09c] hover:border-white/25"
                }`}
              >
                {track.label}
              </button>
            ))}
          </div>
        </div>

        {/* Basic Combat SFX */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            Basic Combat SFX
          </div>
          <div className="grid grid-cols-3 gap-1">
            {COMBAT_SFX_BUTTONS.map((sfx) => (
              <button
                key={sfx.id}
                type="button"
                title={CORE_SFX_LABEL_BY_ID.get(sfx.id) ?? sfx.label}
                onClick={() => playSfxCue(sfx.id)}
                className="rounded border border-rose-400/35 bg-rose-950/30 px-1.5 py-1 text-[10px] font-semibold text-rose-100 hover:border-rose-300/60 hover:bg-rose-900/45"
              >
                {sfx.label}
              </button>
            ))}
          </div>
        </div>

        {/* UI & Transition SFX */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            UI & Transition SFX
          </div>
          <div className="grid grid-cols-3 gap-1">
            {UI_TRANSITION_SFX_BUTTONS.map((sfx) => (
              <button
                key={sfx.id}
                type="button"
                title={CORE_SFX_LABEL_BY_ID.get(sfx.id) ?? sfx.label}
                onClick={() => (sfx.useHoverDebounced ? playHoverSfx() : playSfxCue(sfx.id))}
                className="rounded border border-sky-400/35 bg-sky-950/30 px-1.5 py-1 text-[10px] font-semibold text-sky-100 hover:border-sky-300/60 hover:bg-sky-900/45"
              >
                {sfx.label}
              </button>
            ))}
          </div>
        </div>

        {/* 7 Master SFX */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            Master SFX ({MASTER_SFX_ENTRIES.length})
          </div>
          <div className="grid grid-cols-2 gap-1">
            {MASTER_SFX_ENTRIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                title={entry.signatureName}
                onClick={() => playCharacterSfx(entry.characterId)}
                className="truncate rounded border border-[#c8aa6e]/35 bg-[#c8aa6e]/10 px-2 py-1 text-left text-[10px] font-semibold text-[#f4ecd8] hover:border-[#c8aa6e]/70 hover:bg-[#c8aa6e]/20"
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        {/* 8 Servant SFX */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            Servant SFX ({SERVANT_SFX_ENTRIES.length})
          </div>
          <div className="grid grid-cols-2 gap-1">
            {SERVANT_SFX_ENTRIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                title={entry.signatureName}
                onClick={() => playCharacterSfx(entry.characterId)}
                className="truncate rounded border border-violet-400/35 bg-violet-950/30 px-2 py-1 text-left text-[10px] font-semibold text-violet-100 hover:border-violet-300/65 hover:bg-violet-900/45"
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2.7.8 HUD Bounds & Safe-Area Grid Overlay */}
      <div className="flex items-center justify-between rounded-lg border border-white/10 bg-black/25 p-2.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
            2.7.8 HUD Safe-Area Overlay
          </div>
          <div className="text-[10px] text-[#8f98a8]">
            1280×720 guides & zone overlap check
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleHudSafeArea(!showHudSafeArea)}
          className={`rounded border px-2.5 py-1 font-mono text-[10px] font-bold transition ${
            showHudSafeArea
              ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
              : "border-white/20 bg-white/5 text-[#9ba3b4] hover:text-white"
          }`}
        >
          {showHudSafeArea ? "ON" : "OFF"}
        </button>
      </div>

      {/* Interactive Offline Tutorial Debug Controls */}
      <div className="space-y-2 rounded-lg border border-[#c8aa6e]/30 bg-black/25 p-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#c8aa6e]">
          Interactive Offline Tutorial
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!onLaunchInteractiveTutorial}
            onClick={() => onLaunchInteractiveTutorial?.()}
            className="rounded border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 px-2 py-1.5 text-[10px] font-bold text-[#f4e4bc] hover:bg-[#c8aa6e]/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Launch Interactive Tutorial
          </button>
          <button
            type="button"
            onClick={() => {
              if (onResetTutorialFlag) {
                onResetTutorialFlag();
              } else {
                resetTutorialCompleted();
              }
            }}
            className="rounded border border-rose-400/45 bg-rose-950/35 px-2 py-1.5 text-[10px] font-bold text-rose-200 hover:bg-rose-900/45"
          >
            Reset Tutorial Seen Flag
          </button>
        </div>
      </div>
    </div>
  );
}
