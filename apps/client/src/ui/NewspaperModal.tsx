import type { PublishedNewspaperEdition } from "@hgw/shared";

interface NewspaperActivityHotspot {
  sectorId: number;
  sectorName: string;
  summary: string;
}

type NewspaperEditionView = PublishedNewspaperEdition & {
  activityHotspots?: NewspaperActivityHotspot[];
};

interface NewspaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  editions: NewspaperEditionView[];
  pendingObituariesCount?: number;
}

/**
 * Fuyuki Morning Chronicle modal (Subphase 2.3.1):
 * Accessible at all 8 Newspaper Stands (one per sector) via [E].
 * Publishes Name, Sector, and Time of all slain NPCs and eliminated Masters
 * without distinguishing civilians from Magi.
 */
export function NewspaperModal({
  isOpen,
  onClose,
  editions,
  pendingObituariesCount = 0,
}: NewspaperModalProps) {
  if (!isOpen) return null;

  const sortedEditions = [...editions].sort((a, b) => b.editionDay - a.editionDay);
  const latestDay = sortedEditions[0]?.editionDay ?? 1;
  const totalObituaries = sortedEditions.reduce((sum, ed) => sum + ed.entries.length, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm">
      <div className="fate-corner-ornament flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-[#c8aa6e]/65 bg-gradient-to-b from-[#1a1611] via-[#13100d] to-[#0e0c0a] text-[#f2ead8] shadow-2xl">
        {/* Broadsheet Front-Page Masthead */}
        <div className="border-b border-[#c8aa6e]/30 bg-black/30 px-6 pt-5 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#c8aa6e]">
            <span>Fuyuki Daily Press · Public Newspaper Stand</span>
            <div className="flex items-center gap-3 tabular-nums">
              <span>Vol. IV · Day {latestDay}</span>
              <span>{totalObituaries} Recorded Obituaries</span>
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-[#c8aa6e]/35 bg-black/40 px-2.5 py-1 text-[11px] font-bold tracking-normal text-[#e7dec8] transition hover:border-[#facc15] hover:bg-white/10"
              >
                Close [Esc]
              </button>
            </div>
          </div>

          <div className="mt-3 border-y-2 border-[#d6cbb2]/40 py-2.5 text-center">
            <h2 className="font-fate-serif text-2xl font-bold tracking-[0.08em] text-[#faf4e4] sm:text-3xl">
              FUYUKI MORNING CHRONICLE
            </h2>
            <p className="mt-1 text-[11px] text-[#bfb6a2]">
              Official Dawn Edition across all 8 Municipal Districts — all confirmed fatalities are
              reported identically as civilians without distinguishing Magi from citizens.
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {pendingObituariesCount > 0 ? (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-950/35 px-3.5 py-2 text-[11px] text-amber-200">
              <span>
                Typesetting queue: <strong className="tabular-nums">{pendingObituariesCount}</strong>{" "}
                unprinted fatality report(s) awaiting tomorrow&apos;s Dawn (06:00) press run.
              </span>
              <span className="rounded border border-amber-400/40 bg-black/35 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                In Press
              </span>
            </div>
          ) : null}

          {sortedEditions.length === 0 ? (
            <div className="rounded-xl border border-[#d6cbb2]/20 bg-black/35 p-6 text-center text-xs text-[#a8a08e]">
              No morning editions have been printed yet. New issues are delivered to all 8 Newspaper
              Stands at the start of every Day (06:00).
            </div>
          ) : (
            <div className="space-y-5">
              {sortedEditions.map((ed, editionIdx) => (
                <article
                  key={`day_${ed.editionDay}_${ed.publishedTurn}`}
                  className="rounded-xl border border-[#d6cbb2]/25 bg-[#100e0b]/90 p-4 shadow-inner"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                    <div className="flex items-center gap-2.5">
                      {editionIdx === 0 ? (
                        <span className="rounded border border-[#facc15]/50 bg-[#facc15]/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#facc15]">
                          Lead Edition
                        </span>
                      ) : null}
                      <h3 className="font-fate-serif text-lg font-bold tracking-wide text-[#f7eed7]">
                        Day <span className="tabular-nums">{ed.editionDay}</span> Morning Edition
                      </h3>
                    </div>
                    <span className="font-mono text-[10px] tabular-nums text-[#9f9683]">
                      Published Turn {ed.publishedTurn} · {ed.entries.length} Obituary Entry(s)
                    </span>
                  </div>
                  <div className="fate-gold-divider mb-3" />

                  {ed.entries.length === 0 ? (
                    <p className="py-2 text-center text-xs italic text-[#948b78]">
                      Quiet cycle — zero fatalities reported across Fuyuki City.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {ed.entries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-start justify-between gap-3 rounded-lg border border-[#d6cbb2]/15 bg-black/35 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-fate-serif text-sm font-bold text-[#faf3e0]">
                              {entry.victimName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#b4ab97]">
                              Found deceased in{" "}
                              <strong className="tabular-nums text-amber-300">
                                Sector 0{entry.sectorId} ({entry.sectorName})
                              </strong>
                            </div>
                          </div>
                          <div className="shrink-0 rounded border border-[#c8aa6e]/30 bg-black/50 px-2.5 py-1 font-mono text-[10px] tabular-nums text-[#d6cbb2]">
                            D{entry.day} · {entry.clockText}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {ed.activityHotspots && ed.activityHotspots.length > 0 ? (
                    <div className="mt-4 rounded-lg border border-indigo-400/30 bg-indigo-950/25 p-3.5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-200">
                          District Rumors &amp; Arcane Activity
                        </h4>
                        <span className="rounded border border-indigo-400/35 bg-black/35 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-indigo-300">
                          {ed.activityHotspots.length}{" "}
                          {ed.activityHotspots.length === 1 ? "District" : "Districts"}
                        </span>
                      </div>
                      <ul className="space-y-1.5 text-xs">
                        {ed.activityHotspots.map((hotspot, idx) => (
                          <li
                            key={`${ed.editionDay}_hotspot_${hotspot.sectorId}_${idx}`}
                            className="flex flex-wrap items-baseline gap-2 rounded border border-white/10 bg-black/30 px-3 py-2"
                          >
                            <span className="shrink-0 font-mono text-[10px] font-bold tabular-nums text-amber-300">
                              S0{hotspot.sectorId} · {hotspot.sectorName}
                            </span>
                            <span className="text-[11px] text-[#ddd5c2]">{hotspot.summary}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
