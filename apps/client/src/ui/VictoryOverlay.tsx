import type { MatchVictorySummary } from "@hgw/shared";

interface VictoryOverlayProps {
  victory: MatchVictorySummary | null;
  isHost: boolean;
  onReturnToLobby: () => void;
}

/**
 * Full-screen State 1 Victory / War Concluded Modal Overlay (Subphase 1.5.2).
 */
export function VictoryOverlay({
  victory,
  isHost,
  onReturnToLobby,
}: VictoryOverlayProps) {
  if (!victory) return null;

  const isCollapse = victory.reason === "DAY_14_COLLAPSE";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="fate-panel fate-corner-ornament w-full max-w-lg rounded-2xl p-6 text-center shadow-2xl">
        {/* Grail Crest */}
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#facc15]/55 bg-gradient-to-b from-[#facc15]/20 to-black/60 shadow-lg shadow-[#facc15]/10">
          <svg
            viewBox="0 0 24 24"
            className={`h-7 w-7 ${isCollapse ? "text-rose-300" : "text-[#facc15]"}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M6 4h12v3a6 6 0 0 1-12 0V4Z" />
            <path d="M6 6H4a2 2 0 0 0 0 4h2.5" />
            <path d="M18 6h2a2 2 0 0 1 0 4h-2.5" />
            <path d="M12 13v5" />
            <path d="M8 20h8" />
          </svg>
        </div>

        <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#c8aa6e]">
          {isCollapse ? "Grail Ritual Collapsed" : "Holy Grail War Concluded"}
        </div>

        <h2 className="mt-2 font-fate-serif text-2xl font-bold tracking-wide text-[#facc15] sm:text-3xl">
          {isCollapse ? "No Victor — Day 14 Expired" : `${victory.winnerDisplayName} Claims the Grail`}
        </h2>

        <div className="fate-gold-divider my-4" />

        {!isCollapse && victory.winnerSlotIndex ? (
          <div className="space-y-3 rounded-xl border border-[#c8aa6e]/35 bg-black/40 p-4 text-left text-xs text-[#e5dcc5]">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-white/10 bg-[#121722]/80 px-3 py-2">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#9ba3b4]">
                  Victorious Master
                </div>
                <div className="mt-0.5 font-fate-serif text-sm font-bold text-amber-300">
                  {victory.winnerDisplayName}
                </div>
                <div className="text-[10px] text-[#cbbd9f]">{victory.winnerMasterTitle}</div>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#121722]/80 px-3 py-2">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#9ba3b4]">
                  Contracted Servant
                </div>
                <div className="mt-0.5 font-fate-serif text-sm font-bold text-sky-300">
                  {victory.winnerServantName}
                </div>
                <div className="font-mono text-[10px] tabular-nums text-[#9ba3b4]">
                  Master Slot #{victory.winnerSlotIndex}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-center font-mono text-[10px] tabular-nums">
              <div className="rounded bg-black/35 py-1.5">
                <div className="text-[9px] uppercase text-[#7e8799]">Day</div>
                <div className="font-bold text-[#f4ecd8]">Day {victory.day}</div>
              </div>
              <div className="rounded bg-black/35 py-1.5">
                <div className="text-[9px] uppercase text-[#7e8799]">Clock</div>
                <div className="font-bold text-[#f4ecd8]">{victory.clockText}</div>
              </div>
              <div className="rounded bg-black/35 py-1.5">
                <div className="text-[9px] uppercase text-[#7e8799]">Turn</div>
                <div className="font-bold text-[#f4ecd8]">T{victory.turnNumber}</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-rose-400/25 bg-black/40 p-4 text-xs text-[#cbbec4]">
            <p>The Greater Grail destabilized at the end of the 14-day cycle.</p>
            <div className="mt-2 font-mono text-[11px] tabular-nums text-rose-200">
              Resolved on Day {victory.day} · {victory.clockText} · Turn {victory.turnNumber}
            </div>
          </div>
        )}

        <div className="mt-5 flex justify-center">
          {isHost ? (
            <button
              type="button"
              onClick={onReturnToLobby}
              className="rounded-lg border border-[#facc15]/70 bg-gradient-to-b from-[#d4af57] to-[#b48b32] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#0b0e14] shadow-lg shadow-[#c8aa6e]/20 transition hover:brightness-110"
            >
              Return Room to Lobby
            </button>
          ) : (
            <div className="rounded-lg border border-white/15 bg-black/40 px-4 py-2 text-[11px] text-[#9ba3b4]">
              Waiting for the room host to return to Lobby...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
