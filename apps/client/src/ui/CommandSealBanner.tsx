import { useEffect, useRef, useState } from "react";
import type { ClientCommandSealNotice, CommandSealKind } from "@hgw/shared";

interface CommandSealBannerProps {
  notices: ClientCommandSealNotice[];
  topOffsetClass?: string;
}

interface VisibleCommandSealNotice extends ClientCommandSealNotice {
  shownAt: number;
}

function getSealRomanNumeral(kind: CommandSealKind): string {
  switch (kind) {
    case "RECHARGE":
      return "I";
    case "TELEPORT":
      return "II";
    case "OVERDRIVE":
      return "III";
  }
}

/**
 * Timed popup banner shown to the caster and all combatants within Line of Sight
 * whenever a Command Seal is invoked during Combat. Designed with explicit seal
 * attributes so a future full-screen animation hook can attach cleanly.
 */
export function CommandSealBanner({
  notices,
  topOffsetClass = "top-16",
}: CommandSealBannerProps) {
  const [visibleNotices, setVisibleNotices] = useState<VisibleCommandSealNotice[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const fresh: VisibleCommandSealNotice[] = [];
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
    <div
      className={`pointer-events-none fixed inset-x-0 ${topOffsetClass} z-[42] flex flex-col items-center gap-2 px-4`}
    >
      {visibleNotices.map((notice) => {
        const durationMs = Math.max(2500, notice.durationMs || 6000);
        const numeral = getSealRomanNumeral(notice.sealKind);

        return (
          <div
            key={notice.id}
            data-seal-kind={notice.sealKind}
            className="pointer-events-auto relative w-full max-w-xl overflow-hidden rounded-xl border-2 border-rose-400/90 bg-gradient-to-r from-[#280710]/95 via-[#180812]/95 to-[#280710]/95 px-4 py-3 text-rose-50 shadow-[0_0_28px_rgba(244,63,94,0.45)] backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-rose-400/70 bg-rose-500/20 font-fate-serif text-base font-extrabold text-rose-200 shadow-inner">
                  {numeral}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-rose-400/60 bg-rose-500/25 px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-rose-200">
                      Command Seal Activated
                    </span>
                    <span className="font-fate-serif text-xs font-bold text-amber-200">
                      {notice.casterLabel}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#f8f1e0]">{notice.effectTitle}</div>
                  <p className="text-[11px] leading-snug text-rose-100/85">
                    {notice.effectSummary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissNotice(notice.id)}
                aria-label="Dismiss command seal notification"
                className="rounded border border-white/20 px-2 py-0.5 text-xs font-bold text-white/80 hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full bg-gradient-to-r from-rose-500 via-red-400 to-amber-300 reaction-countdown-bar"
                style={{ animationDuration: `${durationMs}ms` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
