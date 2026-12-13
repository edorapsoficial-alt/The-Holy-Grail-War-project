import type { PublishedNewspaperEdition } from "@hgw/shared";

interface NewspaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  editions: PublishedNewspaperEdition[];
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-xl border-2 border-[#d6cbb2]/70 bg-[#171411] p-5 text-[#f2ead8] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#d6cbb2]/25 pb-3">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300">
              Fuyuki Daily Press · Public Newspaper Stand
            </span>
            <h2 className="font-fate-serif text-2xl font-bold tracking-wide text-[#faf4e4]">
              Fuyuki Morning Chronicle
            </h2>
            <p className="mt-0.5 text-[11px] text-[#bfb6a2]">
              Lists every confirmed fatality across all 8 districts at Dawn. All victims are
              reported identically as civilians without distinguishing Masters from citizens.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/20 px-2.5 py-1 text-xs font-bold text-[#d6cbb2] hover:bg-white/10"
          >
            Close [Esc]
          </button>
        </div>

        {pendingObituariesCount > 0 ? (
          <div className="mt-3 rounded border border-amber-400/35 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200">
            Printing queue: <strong>{pendingObituariesCount}</strong> unprinted fatality report(s)
            awaiting tomorrow&apos;s Dawn (06:00) edition.
          </div>
        ) : null}

        {sortedEditions.length === 0 ? (
          <div className="mt-4 rounded-lg border border-white/10 bg-black/30 p-4 text-xs text-[#a8a08e]">
            No morning editions have been printed yet. New issues are delivered to all 8 Newspaper
            Stands at the start of every Day (06:00).
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {sortedEditions.map((ed) => (
              <div
                key={`day_${ed.editionDay}_${ed.publishedTurn}`}
                className="rounded-lg border border-[#d6cbb2]/25 bg-[#100e0c]/90 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="font-fate-serif text-base font-bold text-[#f7eed7]">
                    Day {ed.editionDay} Morning Edition
                  </span>
                  <span className="font-mono text-[10px] text-[#9f9683]">
                    Published Turn {ed.publishedTurn} · {ed.entries.length} Obituary Entry(s)
                  </span>
                </div>

                {ed.entries.length === 0 ? (
                  <p className="mt-2.5 text-xs italic text-[#948b78]">
                    Quiet cycle — zero fatalities reported across Fuyuki City.
                  </p>
                ) : (
                  <div className="mt-2.5 divide-y divide-white/5">
                    {ed.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-[#faf3e0]">{entry.victimName}</div>
                          <div className="text-[11px] text-[#b4ab97]">
                            Found deceased in{" "}
                            <strong className="text-amber-300">
                              Sector 0{entry.sectorId} ({entry.sectorName})
                            </strong>
                          </div>
                        </div>
                        <div className="rounded border border-white/10 bg-black/45 px-2.5 py-1 font-mono text-[10px] text-[#d6cbb2]">
                          Day {entry.day} · {entry.clockText}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
