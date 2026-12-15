import { useEffect, useMemo, useRef, useState } from "react";
import {
  FATE_ZERO_SERVANTS,
  computeServantDerived,
  getCivilianAppearance,
  getServantRank,
  type RoomSnapshot,
} from "@hgw/shared";
import { playCharacterSfx, playSfxCue } from "../audio/soundEngine.js";
import {
  CIVILIAN_CANVAS_HEIGHT,
  CIVILIAN_CANVAS_WIDTH,
  renderCivilianStandeeCanvas,
} from "../renderer/civilianSprites.js";
import {
  GrailCupIcon,
  HexMagicCircleSvg,
  IgwLaurelTitle,
  IgwOrnateFrame,
  IgwTitleLogo,
  MainMenuBackdrop,
} from "./MainMenuBackdrop.js";
import { SemanticTagBadge, SemanticText } from "./SemanticText.js";

export type MatchIntroPhase = "LOADING" | "APPEARANCE_REVEAL" | "SUMMONING";

export interface MatchIntroSequenceProps {
  snapshot: RoomSnapshot;
  playerId: string;
  onClientIntroReady?: (phase: MatchIntroPhase) => void;
}

const INTRO_STEPS: ReadonlyArray<{ id: MatchIntroPhase; label: string }> = [
  { id: "LOADING", label: "1. INITIALIZATION" },
  { id: "APPEARANCE_REVEAL", label: "2. DISGUISE" },
  { id: "SUMMONING", label: "3. SUMMONING" },
];

function CivilianStandeeCanvas({
  appearanceId,
  job,
  masterId,
}: {
  appearanceId: string;
  job?: string;
  masterId?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      const animPhase = (elapsedSec * 0.45) % 1;
      renderCivilianStandeeCanvas(canvas, {
        citizenInput: {
          appearanceId,
          job,
          isShopkeeper: false,
          isPlayerDisguise: true,
          masterId,
        },
        pose: "idle",
        animPhase,
        ringColor: 0xd4af6a,
      });
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [appearanceId, job, masterId]);

  return (
    <canvas
      ref={canvasRef}
      width={CIVILIAN_CANVAS_WIDTH}
      height={CIVILIAN_CANVAS_HEIGHT}
      className="h-56 w-44 object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.85)] sm:h-64 sm:w-52"
    />
  );
}

function ServantSummoningStandee({
  servantId,
  servantClass,
}: {
  servantId: string;
  servantClass: (typeof FATE_ZERO_SERVANTS)[number]["servantClass"];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    void import("../renderer/servantSprites.js").then((mod) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = mod.SERVANT_CANVAS_WIDTH;
      canvas.height = mod.SERVANT_CANVAS_HEIGHT;
      setLoaded(true);

      const start = performance.now();
      const draw = (now: number) => {
        if (cancelled) return;
        const elapsedSec = (now - start) / 1000;
        const animPhase = (elapsedSec * 0.5) % 1;
        mod.renderServantStandeeCanvas(canvas, {
          servantId,
          servantClass,
          visualState: "REVEALED",
          pose: "idle",
          animPhase,
          ringColor: 0xe11d48,
        });
        rafId = window.requestAnimationFrame(draw);
      };

      rafId = window.requestAnimationFrame(draw);
    });

    return () => {
      cancelled = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [servantId, servantClass]);

  return (
    <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
      {/* Radiant crimson/gold summoning aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 animate-pulse rounded-full bg-radial from-rose-600/35 via-amber-500/15 to-transparent blur-xl"
      />
      <div
        aria-hidden="true"
        className="igw-circle-spin pointer-events-none absolute inset-0 text-rose-500/80 drop-shadow-[0_0_18px_rgba(225,29,72,0.45)]"
      >
        <HexMagicCircleSvg className="h-full w-full" />
      </div>
      <div
        aria-hidden="true"
        className="igw-circle-spin-reverse pointer-events-none absolute inset-7 opacity-75"
      >
        <HexMagicCircleSvg className="h-full w-full" />
      </div>

      {/* Dynamic anime Servant standee canvas */}
      <canvas
        ref={canvasRef}
        width={512}
        height={640}
        className={`relative z-10 h-56 w-44 object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.9)] transition-opacity duration-300 sm:h-64 sm:w-52 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
      {!loaded && (
        <div className="absolute z-10 flex h-16 w-16 items-center justify-center rounded-full border border-[#d4af6a]/60 bg-[#140a10]/90 shadow-[0_0_24px_rgba(225,29,72,0.5)]">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#f6d77d] border-t-transparent" />
        </div>
      )}
    </div>
  );
}

/**
 * Synchronized Match Intro Sequence (Subphase 2.4.12):
 * Drives LOADING -> APPEARANCE_REVEAL -> SUMMONING screens via snapshot.status & snapshot.startPhaseEndsAt.
 */
export function MatchIntroSequence({
  snapshot,
  playerId,
  onClientIntroReady,
}: MatchIntroSequenceProps) {
  const status = snapshot.status;
  const isIntroPhase =
    status === "LOADING" || status === "APPEARANCE_REVEAL" || status === "SUMMONING";

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [ackedPhase, setAckedPhase] = useState<MatchIntroPhase | null>(null);
  const [loadingPct, setLoadingPct] = useState(12);

  useEffect(() => {
    if (!isIntroPhase) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(timer);
  }, [isIntroPhase]);

  useEffect(() => {
    if (status !== "LOADING") return;
    setLoadingPct(12);
    const interval = window.setInterval(() => {
      setLoadingPct((prev) => Math.min(100, prev + 8));
    }, 180);
    return () => window.clearInterval(interval);
  }, [status]);

  // Automatically report client asset readiness on LOADING phase entry
  useEffect(() => {
    if (status === "LOADING" && ackedPhase !== "LOADING") {
      setAckedPhase("LOADING");
      onClientIntroReady?.("LOADING");
    } else if (status === "APPEARANCE_REVEAL" && ackedPhase === "LOADING") {
      setAckedPhase(null);
    } else if (status === "SUMMONING" && ackedPhase === "APPEARANCE_REVEAL") {
      setAckedPhase(null);
    }
  }, [status, ackedPhase, onClientIntroReady]);

  const me = useMemo(
    () => snapshot.players.find((p) => p.playerId === playerId) ?? snapshot.players[0] ?? null,
    [snapshot.players, playerId],
  );

  const servantDef = useMemo(
    () =>
      FATE_ZERO_SERVANTS.find((s) => s.id === me?.servantId) ?? FATE_ZERO_SERVANTS[0],
    [me?.servantId],
  );

  const lastAudioPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isIntroPhase) {
      lastAudioPhaseRef.current = null;
      return;
    }
    if (lastAudioPhaseRef.current === status) return;
    lastAudioPhaseRef.current = status;
    if (status === "LOADING" || status === "APPEARANCE_REVEAL") {
      playSfxCue("transition_screen");
    } else if (status === "SUMMONING") {
      playSfxCue("transition_summon");
      playCharacterSfx(servantDef.id);
    }
  }, [isIntroPhase, status, servantDef.id]);

  if (!isIntroPhase || !me) return null;

  const remainingMs = snapshot.startPhaseEndsAt
    ? Math.max(0, snapshot.startPhaseEndsAt - nowMs)
    : null;
  const remainingSecText =
    remainingMs !== null ? `${(remainingMs / 1000).toFixed(1)}s` : "Syncing...";

  const appearance = getCivilianAppearance(me.appearanceId);
  const civilianProfile = me.civilianProfile;
  const disguiseName = civilianProfile?.fullName || me.displayName;
  const servantDerived = computeServantDerived(servantDef.stats, {
    mov: servantDef.mov,
    range: servantDef.range,
    tetherRange: servantDef.tetherRange,
  });

  const activeStepIdx = INTRO_STEPS.findIndex((s) => s.id === status);

  const confirmPhase = (phase: MatchIntroPhase) => {
    playSfxCue("ui_click");
    setAckedPhase(phase);
    onClientIntroReady?.(phase);
  };

  return (
    <MainMenuBackdrop showSideBanners dimStrength="heavy">
      <div className="flex h-full w-full flex-col items-center justify-start overflow-y-auto px-4 py-4 sm:justify-center sm:px-6 sm:py-6">
        {/* Centered Title Logo above the Ornate Frame */}
        <div className="mb-3 shrink-0 sm:mb-4">
          <IgwTitleLogo compact />
        </div>

        <IgwOrnateFrame className="igw-view-enter w-full max-w-5xl shrink-0">
          {/* Top Status Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d4af6a]/25 bg-[#060914]/75 px-5 py-3 text-xs sm:px-6">
            <div className="flex items-center gap-2.5">
              <span className="rounded border border-[#d4af6a]/45 bg-[#d4af6a]/10 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-[#f6d77d]">
                {snapshot.roomCode}
              </span>
              <span className="text-[#8f98a8]">·</span>
              <span className="font-fate-serif text-sm font-semibold tracking-wide text-[#f4ecd8]">
                {snapshot.roomName || "Fourth Holy Grail War"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {INTRO_STEPS.map((step, idx) => {
                const isActive = status === step.id;
                const isDone = activeStepIdx > idx;
                return (
                  <span
                    key={step.id}
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] transition ${
                      isActive
                        ? "border-[#f6d77d] bg-gradient-to-b from-[#d4af6a]/30 to-[#8f6a28]/20 text-[#fff3cc] shadow-[0_0_12px_rgba(246,215,125,0.35)]"
                        : isDone
                          ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200/90"
                          : "border-white/10 bg-black/35 text-[#6d7688]"
                    }`}
                  >
                    {step.label}
                  </span>
                );
              })}
              <span className="ml-1 rounded-md border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.2)]">
                {remainingSecText}
              </span>
            </div>
          </div>

          {/* STAGE 1: LOADING (1. INITIALIZATION) */}
          {status === "LOADING" ? (
            <div className="flex flex-col items-center justify-center space-y-6 px-6 py-10 text-center sm:px-10 sm:py-12">
              {/* Rotating HexMagicCircleSvg + Glowing GrailCupIcon */}
              <div className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 animate-pulse rounded-full bg-radial from-amber-500/30 via-rose-600/15 to-transparent blur-xl"
                />
                <div className="igw-circle-spin pointer-events-none absolute inset-0">
                  <HexMagicCircleSvg className="h-full w-full" />
                </div>
                <div className="igw-circle-spin-reverse pointer-events-none absolute inset-5 opacity-70">
                  <HexMagicCircleSvg className="h-full w-full" />
                </div>
                <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full border border-[#f6d77d]/75 bg-gradient-to-b from-[#1e1726] to-[#0a0d18] shadow-[0_0_28px_rgba(246,215,125,0.45),inset_0_0_16px_rgba(225,29,72,0.25)]">
                  <GrailCupIcon className="h-8 w-8 text-[#f6d77d] drop-shadow-[0_0_10px_rgba(246,215,125,0.75)]" />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#d4af6a]">
                  INITIALIZING FUYUKI CITY
                </div>
                <IgwLaurelTitle title="Preparing the Holy Grail War" />
                <p className="mx-auto max-w-lg pt-1 text-xs leading-relaxed text-[#b4bece]">
                  Generating sector layout, Leyline nodes, civilian patrols, and Fog of Knowledge
                  encryption for{" "}
                  <strong className="text-[#fff3cc]">
                    {snapshot.matchRoster.length || snapshot.players.length}
                  </strong>{" "}
                  Masters...
                </p>
              </div>

              {/* Diamond-Tipped Golden Energy Progress Bar */}
              <div className="w-full max-w-lg space-y-2.5">
                <div className="relative h-3 w-full rounded-full border border-[#d4af6a]/40 bg-[#05070e]/85 p-0.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)]">
                  <div
                    className="relative h-full rounded-full bg-gradient-to-r from-[#8f6a28] via-[#d4af6a] to-[#fff0b3] shadow-[0_0_14px_rgba(246,215,125,0.55)] transition-all duration-200"
                    style={{ width: `${loadingPct}%` }}
                  >
                    {/* Glowing Diamond Tip */}
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 right-0 h-3.5 w-3.5 translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#fff7d6] bg-[#f6d77d] shadow-[0_0_12px_rgba(255,243,204,0.95)]"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between font-mono text-[11px] text-[#9ba3b4]">
                  <span>Synchronizing Leyline Matrix &amp; Fog of Knowledge...</span>
                  <span className="font-bold tabular-nums text-[#f6d77d]">{loadingPct}%</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* STAGE 2: APPEARANCE_REVEAL (2. DISGUISE) */}
          {status === "APPEARANCE_REVEAL" ? (
            <div className="space-y-5 p-5 sm:p-7">
              <div className="text-center">
                <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.26em] text-[#d4af6a]">
                  MASQUERADE PROTOCOL ✦ CIVILIAN IDENTITY ASSIGNED
                </div>
                <IgwLaurelTitle title="Your Identity in Fuyuki City" />
              </div>

              <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                {/* Left Ornate Gold Portrait Card */}
                <div className="relative flex flex-col items-center justify-between rounded-xl border border-[#d4af6a]/55 bg-gradient-to-b from-[#171d31]/90 via-[#0e1220]/95 to-[#080a12] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.65),inset_0_0_24px_rgba(212,175,106,0.12)] lg:col-span-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#d4af6a]/90">
                    Civilian Disguise Standee
                  </div>

                  <div className="my-2 flex items-center justify-center rounded-lg border border-[#d4af6a]/25 bg-[#070a14]/75 px-4 py-2 shadow-inner">
                    <CivilianStandeeCanvas
                      appearanceId={me.appearanceId}
                      job={civilianProfile?.job}
                      masterId={me.masterId}
                    />
                  </div>

                  {/* Disguise Name + ID Plaque */}
                  <div className="w-full rounded-lg border border-[#d4af6a]/45 bg-[#0a0e1a]/90 px-3 py-2 text-center shadow-inner">
                    <div className="font-fate-serif text-base font-bold tracking-wide text-[#fff3cc]">
                      {disguiseName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px] text-[#9ba3b4]">
                      <span className="text-[#d4af6a]">{appearance.label}</span>
                      <span>·</span>
                      <span>ID: {me.appearanceId}</span>
                    </div>
                  </div>
                </div>

                {/* Right FUYUKI MUNICIPAL IDENTIFICATION Card */}
                <div className="flex flex-col justify-between rounded-xl border border-[#d4af6a]/45 bg-gradient-to-br from-[#141a2b]/95 via-[#0e1320]/95 to-[#090c14] p-5 shadow-xl lg:col-span-8">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#d4af6a]/25 pb-3.5">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#d4af6a]">
                          FUYUKI MUNICIPAL IDENTIFICATION
                        </div>
                        <h3 className="font-fate-serif mt-0.5 text-xl font-bold tracking-wide text-[#fff5d6]">
                          {disguiseName}
                        </h3>
                      </div>
                      <span className="rounded-full border border-emerald-400/55 bg-emerald-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)]">
                        PRIVATE CITIZEN (NON-SHOPKEEPER)
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-white/10 bg-black/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                          Age &amp; Birthplace
                        </div>
                        <div className="mt-1 text-sm font-semibold tabular-nums text-[#f4ecd8]">
                          {civilianProfile
                            ? `${civilianProfile.age} yrs · ${civilianProfile.birthplace}`
                            : "Fuyuki City Resident"}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-black/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                          Home Sector
                        </div>
                        <div className="mt-1 text-sm font-semibold tabular-nums text-sky-200">
                          {civilianProfile
                            ? `S0${civilianProfile.homeSectorId}: ${civilianProfile.homeSectorName}`
                            : "Assigned District"}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-black/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                          Occupation
                        </div>
                        <div className="mt-1 text-sm font-semibold text-amber-200">
                          {civilianProfile?.job ?? "Private Citizen"}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-black/40 p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                          Hobby
                        </div>
                        <div className="mt-1 text-sm font-semibold text-[#f4ecd8]">
                          {civilianProfile?.hobby ?? "Evening Walks"}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 rounded-lg border border-white/10 bg-black/40 p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                        Brief Description
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#dfd5be]">
                        {civilianProfile?.bio ??
                          "Registered Fuyuki City resident with a clean municipal record and no known magecraft ties."}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3.5 py-2 text-[11px] leading-relaxed text-sky-100">
                    <strong className="text-sky-200">Fog of Knowledge:</strong> Rival Masters see
                    only this civilian cover until you are exposed by Investigation or open combat.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d4af6a]/20 pt-4">
                <span className="text-xs text-[#b4bece]">
                  Next: Heroic Spirit Summoning Ritual (
                  <span className="font-mono font-semibold text-[#f6d77d]">
                    {remainingSecText}
                  </span>
                  )
                </span>
                {onClientIntroReady ? (
                  <button
                    type="button"
                    disabled={ackedPhase === "APPEARANCE_REVEAL"}
                    onClick={() => confirmPhase("APPEARANCE_REVEAL")}
                    className="igw-btn-gold font-fate-serif cursor-pointer rounded-lg px-6 py-2.5 text-xs font-bold uppercase tracking-[0.16em]"
                  >
                    {ackedPhase === "APPEARANCE_REVEAL"
                      ? "Ready — Waiting for Masters..."
                      : "PROCEED TO SUMMONING >"}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* STAGE 3: SUMMONING (3. SUMMONING) */}
          {status === "SUMMONING" ? (
            <div className="space-y-5 p-5 sm:p-7">
              <div className="text-center">
                <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.28em] text-rose-400">
                  HEROIC SPIRIT CONTRACT SEALED
                </div>
                <IgwLaurelTitle
                  title={`${servantDef.servantClass} — ${servantDef.trueName}`}
                  subtitle={servantDef.style}
                />
              </div>

              <div className="grid grid-cols-1 items-center gap-6 rounded-xl border border-rose-500/35 bg-gradient-to-br from-[#1d0d16]/90 via-[#101322]/95 to-[#080a12] p-5 shadow-[inset_0_0_32px_rgba(225,29,72,0.12)] lg:grid-cols-12">
                {/* Left Summoning Circle + Dynamic Anime Servant Standee */}
                <div className="flex flex-col items-center justify-center lg:col-span-4">
                  <ServantSummoningStandee
                    servantId={servantDef.id}
                    servantClass={servantDef.servantClass}
                  />
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#d4af6a]/65 bg-gradient-to-b from-[#2b1a23] to-[#121526] px-4 py-1 shadow-[0_0_16px_rgba(212,175,106,0.3)]">
                    <span className="h-1.5 w-1.5 rotate-45 bg-[#f6d77d]" />
                    <span className="font-fate-serif text-xs font-bold uppercase tracking-[0.22em] text-[#fff3cc]">
                      {servantDef.servantClass}
                    </span>
                    <span className="h-1.5 w-1.5 rotate-45 bg-[#f6d77d]" />
                  </div>
                </div>

                {/* Right Parameters + Derived Strip + Noble Phantasm Showcase */}
                <div className="space-y-3.5 lg:col-span-8">
                  {/* 6-Stat Rank Grid */}
                  <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
                    {(
                      [
                        ["STR", servantDef.stats.str],
                        ["END", servantDef.stats.end],
                        ["AGI", servantDef.stats.agi],
                        ["MANA", servantDef.stats.mana],
                        ["LCK", servantDef.stats.lck],
                        ["AIM", servantDef.stats.aim],
                      ] as const
                    ).map(([label, val]) => (
                      <div
                        key={label}
                        className="rounded-lg border border-[#d4af6a]/25 bg-[#070a13]/80 px-2 py-2 shadow-inner"
                      >
                        <div className="text-[10px] font-bold tracking-wider text-[#9ba3b4]">
                          {label}
                        </div>
                        <div className="font-fate-serif mt-0.5 text-lg font-bold text-[#f6d77d]">
                          {getServantRank(val)}
                        </div>
                        <div className="font-mono text-[10px] tabular-nums text-[#7c8598]">
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* HP / Mana / Move-Range / Tether Strip */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    <div className="rounded-lg border border-white/10 bg-black/45 px-3 py-2">
                      <span className="text-[#8f98a8]">HP: </span>
                      <strong className="tabular-nums text-emerald-300">
                        {servantDerived.hpMax}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-black/45 px-3 py-2">
                      <span className="text-[#8f98a8]">Mana: </span>
                      <strong className="tabular-nums text-sky-300">
                        {servantDerived.manaMax}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-black/45 px-3 py-2">
                      <span className="text-[#8f98a8]">Move / Range: </span>
                      <strong className="tabular-nums text-[#f4ecd8]">
                        {servantDef.mov} / {servantDef.range}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-black/45 px-3 py-2">
                      <span className="text-[#8f98a8]">Tether: </span>
                      <strong className="tabular-nums text-amber-300">
                        {servantDef.tetherRange === 0
                          ? "Unlimited"
                          : `${servantDef.tetherRange} tiles`}
                      </strong>
                    </div>
                  </div>

                  {/* Ornate Noble Phantasm Showcase Card */}
                  <div className="relative rounded-xl border border-[#facc15]/55 bg-gradient-to-br from-[#1d170c] via-[#131015] to-[#0a0b12] p-4 text-xs shadow-[0_0_24px_rgba(250,204,21,0.12)]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#facc15]/20 pb-2.5">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#facc15]">
                          NOBLE PHANTASM
                        </span>
                        <h3 className="font-fate-serif mt-0.5 text-base font-bold text-[#fef3c7]">
                          {servantDef.noblePhantasm.name}
                        </h3>
                      </div>
                      <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                        <span className="rounded border border-white/15 bg-black/45 px-2 py-0.5 text-[#e7dec8]">
                          {servantDef.noblePhantasm.range}
                        </span>
                        <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                          {servantDef.noblePhantasm.cost}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2.5 leading-relaxed text-[#e5dcc6]">
                      <SemanticText text={servantDef.noblePhantasm.description} />
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {servantDef.noblePhantasm.tags.map((tag, idx) => (
                        <SemanticTagBadge key={`np-${tag}-${idx}`} tag={tag} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#d4af6a]/20 pt-4">
                <span className="text-xs text-[#b4bece]">
                  All Masters enter Fuyuki City simultaneously (
                  <span className="font-mono font-semibold text-[#f6d77d]">
                    {remainingSecText}
                  </span>
                  )
                </span>
                {onClientIntroReady ? (
                  <button
                    type="button"
                    disabled={ackedPhase === "SUMMONING"}
                    onClick={() => confirmPhase("SUMMONING")}
                    className="igw-btn-gold font-fate-serif cursor-pointer rounded-lg px-7 py-3 text-xs font-bold uppercase tracking-[0.2em]"
                  >
                    {ackedPhase === "SUMMONING"
                      ? "Contract Sealed — Launching..."
                      : "BEGIN HOLY GRAIL WAR"}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </IgwOrnateFrame>
      </div>
    </MainMenuBackdrop>
  );
}
