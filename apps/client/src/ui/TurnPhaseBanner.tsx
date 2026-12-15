import { useEffect, useMemo, useState } from "react";
import type { ClientPersonalAlert, TurnResolutionLog } from "@hgw/shared";

export interface TurnPhaseToast {
  id: string;
  title?: string;
  message: string;
  variant: "COUNTER_INTEL" | "INVALID_TARGET" | "INFO";
}

export interface TurnPhaseBannerProps {
  lastTurnLog?: TurnResolutionLog | null;
  activePhase?: 1 | 2 | 3 | 4 | null;
  alerts?: ClientPersonalAlert[];
  toasts?: TurnPhaseToast[];
  onDismissToast?: (id: string) => void;
  defaultLogOpen?: boolean;
  sealContractsCount?: number;
  onOpenSealContracts?: () => void;
}

const PHASE_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: "Phase 1: Reactions & Command Seals",
  2: "Phase 2: Buffs, Utility & Stamina",
  3: "Phase 3: Simultaneous Movement",
  4: "Phase 4: Combat & Noble Phantasms",
};

const PHASE_ACCENTS: Record<1 | 2 | 3 | 4, string> = {
  1: "border-amber-400/60 text-amber-200",
  2: "border-sky-400/60 text-sky-200",
  3: "border-emerald-400/60 text-emerald-200",
  4: "border-rose-400/65 text-rose-200",
};

/**
 * Turn Phase Resolution Banner, Collapsible Combat Log & Counter-Intel Toast Stack (Subphase 2.7.7).
 */
export function TurnPhaseBanner({
  lastTurnLog = null,
  activePhase = null,
  alerts = [],
  toasts = [],
  onDismissToast,
  defaultLogOpen = false,
  sealContractsCount,
  onOpenSealContracts,
}: TurnPhaseBannerProps) {
  const [sequencePhase, setSequencePhase] = useState<1 | 2 | 3 | 4 | null>(null);
  const [logExpanded, setLogExpanded] = useState(defaultLogOpen);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());

  // Auto-animate Phase 1 -> 2 -> 3 -> 4 sequence whenever a new turn log arrives
  useEffect(() => {
    if (!lastTurnLog) {
      setSequencePhase(null);
      return;
    }

    const activePhases = ([1, 2, 3, 4] as const).filter((phase) =>
      lastTurnLog.phases.some((p) => p.phase === phase && p.details.length > 0),
    );
    const sequence = activePhases.length > 0 ? activePhases : ([1, 2, 3, 4] as const);

    setSequencePhase(sequence[0]);
    const timers: number[] = [];

    sequence.forEach((phase, idx) => {
      if (idx === 0) return;
      timers.push(
        window.setTimeout(() => {
          setSequencePhase(phase);
        }, idx * 950),
      );
    });

    timers.push(
      window.setTimeout(() => {
        setSequencePhase(null);
      }, sequence.length * 950 + 900),
    );

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [lastTurnLog?.turnNumber, lastTurnLog?.resolvedAt]);

  const displayedPhase = activePhase ?? sequencePhase;

  const derivedToasts = useMemo(() => {
    const items: TurnPhaseToast[] = [...toasts];
    for (const alert of alerts) {
      if (alert.kind === "BEING_WATCHED") {
        items.push({
          id: alert.id,
          title: "Counter-Intel",
          message: alert.message || "You are being watched.",
          variant: "COUNTER_INTEL",
        });
      }
    }
    return items.filter((t) => !dismissedIds.has(t.id));
  }, [alerts, toasts, dismissedIds]);

  const centerToasts = useMemo(
    () =>
      derivedToasts.filter(
        (t) => t.variant === "COUNTER_INTEL" || t.variant === "INVALID_TARGET",
      ),
    [derivedToasts],
  );

  const sideToasts = useMemo(
    () =>
      derivedToasts.filter(
        (t) => t.variant !== "COUNTER_INTEL" && t.variant !== "INVALID_TARGET",
      ),
    [derivedToasts],
  );

  const phaseEntriesWithDetails = useMemo(
    () => (lastTurnLog ? lastTurnLog.phases.filter((p) => p.details.length > 0) : []),
    [lastTurnLog],
  );

  const handleDismiss = (id: string) => {
    if (onDismissToast) {
      onDismissToast(id);
    }
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const showSealContractsButton =
    Boolean(onOpenSealContracts) && (sealContractsCount ?? 0) > 0;

  if (
    !displayedPhase &&
    phaseEntriesWithDetails.length === 0 &&
    derivedToasts.length === 0 &&
    !showSealContractsButton
  ) {
    return null;
  }

  return (
    <>
      {/* Center-Screen Counter-Intel & Invalid-Target Toast Stack */}
      {centerToasts.length > 0 ? (
        <div className="pointer-events-none fixed top-1/2 left-1/2 z-45 flex w-[min(90vw,26rem)] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2.5">
          {centerToasts.map((toast) => {
            const isWatched =
              toast.variant === "COUNTER_INTEL" ||
              toast.message.toLowerCase().includes("being watched");
            const isInvalid = toast.variant === "INVALID_TARGET";

            return (
              <div
                key={toast.id}
                className={`pointer-events-auto flex w-full items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs shadow-2xl backdrop-blur-md ${
                  isWatched
                    ? "fate-panel-crimson fate-watched-pulse border-rose-500/85 text-rose-100"
                    : isInvalid
                      ? "border-amber-400/75 bg-[#23190b]/95 text-amber-100"
                      : "fate-panel text-[#e7dec8]"
                }`}
              >
                <div className="min-w-0 flex-1 text-center">
                  <div className="flex items-center justify-center gap-2">
                    {isWatched ? (
                      <span className="h-2.5 w-2.5 animate-ping rounded-full bg-rose-400" />
                    ) : null}
                    <span
                      className={`font-fate-serif text-[11px] font-bold uppercase tracking-[0.16em] ${
                        isWatched
                          ? "text-rose-300"
                          : isInvalid
                            ? "text-amber-300"
                            : "text-[#c8aa6e]"
                      }`}
                    >
                      {toast.title ?? (isWatched ? "Counter-Intel Alert" : "Invalid Target")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium leading-snug">
                    {isWatched && !toast.message ? "You are being watched." : toast.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDismiss(toast.id)}
                  aria-label="Dismiss toast"
                  className="shrink-0 rounded border border-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white/75 hover:bg-white/10 hover:text-white"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      <div
        data-hud-zone="turn-phase-banner"
        className="pointer-events-none fixed top-14 right-3 z-25 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col items-end gap-2"
      >
        {/* Animated Phase 1–4 Resolution Banner */}
        {displayedPhase ? (
          <div
            key={`phase-${displayedPhase}-${lastTurnLog?.turnNumber ?? 0}`}
            className={`fate-panel fate-phase-banner pointer-events-auto w-full rounded-xl px-3.5 py-2 backdrop-blur-md ${PHASE_ACCENTS[displayedPhase]}`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#c8aa6e]">
              <span>Turn Resolution</span>
              {lastTurnLog ? (
                <span className="font-mono tabular-nums text-[#9ba3b4]">
                  T{lastTurnLog.turnNumber} · {lastTurnLog.clockText}
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 font-fate-serif text-xs font-bold tracking-wide">
              {PHASE_LABELS[displayedPhase]}
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {([1, 2, 3, 4] as const).map((step) => (
                <span
                  key={step}
                  className={`h-1 rounded-full transition-all ${
                    step < displayedPhase
                      ? "bg-[#c8aa6e]"
                      : step === displayedPhase
                        ? "bg-[#facc15] shadow-[0_0_8px_rgba(250,204,21,0.7)]"
                        : "bg-white/15"
                  }`}
                />
              ))}
            </div>
          </div>
        ) : null}

        {/* Non-Intrusive Info Toast Stack */}
        {sideToasts.length > 0 ? (
          <div className="flex w-full flex-col gap-1.5">
            {sideToasts.map((toast) => (
              <div
                key={toast.id}
                className="fate-panel pointer-events-auto flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] text-[#e7dec8] shadow-xl backdrop-blur-md"
              >
                <div className="min-w-0">
                  <div className="font-fate-serif text-[10px] font-bold uppercase tracking-wider text-[#c8aa6e]">
                    {toast.title ?? "Notice"}
                  </div>
                  <p className="mt-0.5 leading-snug">{toast.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDismiss(toast.id)}
                  aria-label="Dismiss toast"
                  className="shrink-0 rounded border border-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white/75 hover:bg-white/10 hover:text-white"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {/* Seal Contracts Trigger (above Combat Log in top-right stack) */}
        {showSealContractsButton ? (
          <button
            type="button"
            onClick={onOpenSealContracts}
            data-hud-zone="seal-contracts-button"
            data-tutorial-target="contracts-btn"
            className="fate-panel pointer-events-auto flex items-center gap-1.5 rounded-lg border border-amber-400/55 px-3 py-1.5 font-fate-serif text-[11px] font-bold tracking-wide text-amber-200 shadow-lg backdrop-blur-md transition hover:border-amber-300 hover:bg-amber-500/20 hover:text-amber-100"
          >
            <span>⚔ Seal Contracts ({sealContractsCount})</span>
          </button>
        ) : null}

      {/* Collapsible Scrollable Combat Log Feed */}
      {lastTurnLog && phaseEntriesWithDetails.length > 0 ? (
        <div className="fate-panel pointer-events-auto w-full overflow-hidden rounded-xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setLogExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 bg-black/30 px-3 py-1.5 text-left transition hover:bg-white/5"
          >
            <span className="font-fate-serif text-[11px] font-bold tracking-wide text-[#facc15]">
              Turn <span className="tabular-nums">{lastTurnLog.turnNumber}</span> Combat Log
            </span>
            <span className="font-mono text-[10px] tabular-nums text-[#9ba3b4]">
              {logExpanded
                ? "Collapse"
                : `Expand (${phaseEntriesWithDetails.reduce((sum, p) => sum + p.details.length, 0)})`}
            </span>
          </button>

          {logExpanded ? (
            <div className="max-h-56 space-y-2 overflow-y-auto border-t border-[#c8aa6e]/20 px-3 py-2 text-[11px] text-[#d6cfbf]">
              {phaseEntriesWithDetails.map((phaseEntry) => (
                <div key={phaseEntry.phase} className="space-y-0.5">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-[#c8aa6e]">
                    {PHASE_LABELS[phaseEntry.phase] ?? phaseEntry.phaseName}
                  </div>
                  {phaseEntry.details.map((line, idx) => (
                    <div key={`${phaseEntry.phase}-${idx}`} className="leading-snug text-[#f4ecd8]">
                      {line}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      </div>
    </>
  );
}
