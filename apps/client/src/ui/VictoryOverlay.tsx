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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#c8aa6e]/70 bg-[#0d111a] p-6 text-center shadow-2xl">
        <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#c8aa6e]">
          {isCollapse ? "Grail Ritual Collapsed" : "Holy Grail War Concluded"}
        </div>

        <h2 className="mt-2 font-fate-serif text-2xl font-bold text-[#facc15]">
          {isCollapse ? "No Victor — Day 14 Expired" : `${victory.winnerDisplayName} Claims the Grail`}
        </h2>

        {!isCollapse && victory.winnerSlotIndex ? (
          <div className="mt-4 space-y-1 rounded-xl border border-amber-400/30 bg-[#151b29] p-4 text-xs text-[#e5dcc5]">
            <div>
              Master:{" "}
              <strong className="text-amber-300">
                {victory.winnerDisplayName} ({victory.winnerMasterTitle})
              </strong>
            </div>
            <div>
              Servant: <strong className="text-sky-300">{victory.winnerServantName}</strong>
            </div>
            <div className="font-mono text-[10px] text-[#9ba3b4]">
              Slot #{victory.winnerSlotIndex} · Day {victory.day} · {victory.clockText} (Turn{" "}
              {victory.turnNumber})
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-[#b8b09c]">
            Resolved on Day {victory.day} · {victory.clockText} (Turn {victory.turnNumber}).
          </p>
        )}

        <div className="mt-5 flex justify-center">
          {isHost ? (
            <button
              type="button"
              onClick={onReturnToLobby}
              className="rounded-lg bg-[#c8aa6e] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#0b0e14] shadow-lg transition hover:bg-[#dec186]"
            >
              Return Room to Lobby
            </button>
          ) : (
            <div className="rounded-lg border border-white/15 bg-black/35 px-4 py-2 text-[11px] text-[#9ba3b4]">
              Waiting for the room host to return to Lobby...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
