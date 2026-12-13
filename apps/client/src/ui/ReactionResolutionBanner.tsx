import { useEffect, useRef, useState } from "react";
import type { ClientReactionNotice } from "@hgw/shared";

interface ReactionResolutionBannerProps {
  notices: ClientReactionNotice[];
}

interface VisibleReactionNotice extends ClientReactionNotice {
  shownAt: number;
}

/**
 * Timed dual-player resolution banner for Reaction-phase and Ranged Movement Evasion
 * 1d100 attribute checks. Displays each unseen notice for `durationMs` (~6s) so both
 * attacker and defender clearly understand why a move or hit resolved the way it did.
 */
export function ReactionResolutionBanner({ notices }: ReactionResolutionBannerProps) {
  const [visibleNotices, setVisibleNotices] = useState<VisibleReactionNotice[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const fresh: VisibleReactionNotice[] = [];
    const now = Date.now();

    for (const notice of notices) {
      if (seenIdsRef.current.has(notice.id)) continue;
      seenIdsRef.current.add(notice.id);
      fresh.push({ ...notice, shownAt: now });
    }

    if (fresh.length === 0) return;

    setVisibleNotices((prev) => [...prev, ...fresh]);

    for (const item of fresh) {
      const ttl = Math.max(2500, item.durationMs || 6000);
      const timerId = window.setTimeout(() => {
        setVisibleNotices((prev) => prev.filter((n) => n.id !== item.id));
        timersRef.current.delete(item.id);
      }, ttl);
      timersRef.current.set(item.id, timerId);
    }
  }, [notices]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) {
        window.clearTimeout(t);
      }
      timers.clear();
    };
  }, []);

  if (visibleNotices.length === 0) return null;

  const dismissNotice = (id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setVisibleNotices((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex flex-col items-center gap-2 px-4">
      {visibleNotices.map((notice) => {
        const isBoundedBreach =
          notice.kind === "BOUNDED_BREACH_PASS" || notice.kind === "BOUNDED_BREACH_FAIL";
        const favorableToViewer = isBoundedBreach
          ? notice.passed
          : notice.role === "DEFENDER"
            ? notice.passed
            : !notice.passed;
        const borderClasses = favorableToViewer
          ? "border-emerald-400/80 bg-[#0b1f18]/95 text-emerald-50"
          : "border-rose-400/80 bg-[#250b12]/95 text-rose-50";
        const headerColor = favorableToViewer ? "text-emerald-300" : "text-rose-300";
        const barColor = favorableToViewer ? "bg-emerald-400" : "bg-rose-400";
        const statLabel = isBoundedBreach ? "INT" : "AGI";
        const rollLabel =
          notice.threshold !== undefined
            ? `1d100: ${notice.roll} ${notice.passed ? "<" : "≥"} ${notice.threshold} ${statLabel}`
            : `1d100: ${notice.roll}`;
        const durationMs = Math.max(2500, notice.durationMs || 6000);

        return (
          <div
            key={notice.id}
            className={`pointer-events-auto relative w-full max-w-xl overflow-hidden rounded-xl border-2 px-4 py-3 shadow-2xl backdrop-blur-md ${borderClasses}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-[11px] font-extrabold uppercase tracking-wider ${headerColor}`}>
                    {notice.title}
                  </span>
                  <span className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                    {rollLabel}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#f4ecd8]">{notice.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissNotice(notice.id)}
                aria-label="Dismiss notification"
                className="rounded border border-white/20 px-2 py-0.5 text-xs font-bold text-white/80 hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-black/40">
              <div
                className={`h-full ${barColor} reaction-countdown-bar`}
                style={{ animationDuration: `${durationMs}ms` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
