import type { RoomSnapshot } from "@hgw/shared";
import type { ConnectionStatus } from "../net/roomClient.js";

interface NetworkDebugTabProps {
  status: ConnectionStatus;
  snapshot: RoomSnapshot | null;
  playerId: string | null;
  reconnectToken: string | null;
  pingMs: number | null;
  lastError: string | null;
  onOpenLobby: () => void;
  onSimulateDrop: () => void;
  onDisconnect: () => void;
  onEndMatch: () => void;
}

/**
 * DevPanel tab for Subphase 1.3.1 displaying live Cloudflare Durable Object
 * WebSocket metrics, reconnectToken recovery tools, and multi-tab spawners.
 */
export function NetworkDebugTab({
  status,
  snapshot,
  playerId,
  reconnectToken,
  pingMs,
  lastError,
  onOpenLobby,
  onSimulateDrop,
  onDisconnect,
  onEndMatch,
}: NetworkDebugTabProps) {
  const statusColor =
    status === "CONNECTED"
      ? "text-emerald-400"
      : status === "RECONNECTING" || status === "CONNECTING"
        ? "text-amber-300"
        : "text-red-400";

  const copyText = (text: string) => {
    void navigator.clipboard?.writeText(text);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Live WebSocket Metrics */}
      <div className="space-y-2.5 rounded-lg border border-emerald-400/25 bg-[#101822] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-emerald-300">
            WebSocket & Durable Object Status
          </span>
          <span className={`font-mono font-bold ${statusColor}`}>{status}</span>
        </div>

        {lastError ? (
          <div className="rounded border border-red-500/40 bg-red-500/15 px-2.5 py-1.5 text-[11px] text-red-200">
            {lastError}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
          <div className="rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">Latency:</span>{" "}
            <strong className="text-sky-300">{pingMs !== null ? `${pingMs} ms` : "—"}</strong>
          </div>
          <div className="rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">Room:</span>{" "}
            <strong className="text-amber-300">{snapshot?.roomCode ?? "Offline"}</strong>
          </div>
          <div className="col-span-2 rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">Player ID:</span>{" "}
            <strong className="text-[#e7dec8]">{playerId ?? "—"}</strong>
          </div>
        </div>

        {reconnectToken ? (
          <div className="space-y-1 rounded border border-white/10 bg-black/35 p-2 font-mono text-[10px]">
            <div className="flex items-center justify-between">
              <span className="text-[#8f98a8]">SQLite Reconnect Token:</span>
              <button
                type="button"
                onClick={() => copyText(reconnectToken)}
                className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-amber-300 hover:bg-white/10"
              >
                Copy Token
              </button>
            </div>
            <div className="truncate text-amber-200">{reconnectToken}</div>
          </div>
        ) : null}
      </div>

      {/* Multi-Tab & Reconnection Actions */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
          Multi-Client & Reconnect Tools
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={onOpenLobby}
            className="rounded border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 px-3 py-1.5 font-semibold text-[#f4ecd8] hover:bg-[#c8aa6e]/25"
          >
            Open Online Lobby
          </button>

          {snapshot ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const joinUrl = `${window.location.origin}/?room=${encodeURIComponent(snapshot.roomCode)}`;
                  window.open(joinUrl, "_blank", "noopener");
                }}
                className="rounded border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                Open Extra Client Tab (New Master in {snapshot.roomCode})
              </button>

              {reconnectToken ? (
                <button
                  type="button"
                  onClick={() => {
                    const reclaimUrl = `${window.location.origin}/?room=${encodeURIComponent(snapshot.roomCode)}&token=${encodeURIComponent(reconnectToken)}`;
                    window.open(reclaimUrl, "_blank", "noopener");
                  }}
                  className="rounded border border-violet-400/50 bg-violet-500/15 px-3 py-1.5 font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  Open Reconnect Tab (Same Identity Token)
                </button>
              ) : null}

              <button
                type="button"
                onClick={onSimulateDrop}
                disabled={status !== "CONNECTED"}
                className="rounded border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
              >
                Simulate Disconnect / Auto-Reconnect
              </button>

              <button
                type="button"
                onClick={onDisconnect}
                className="rounded border border-red-400/40 bg-red-500/15 px-3 py-1.5 font-semibold text-red-200 hover:bg-red-500/25"
              >
                Disconnect & Clear Session
              </button>

              <button
                type="button"
                onClick={onEndMatch}
                title="Deletes DO alarm, wipes SQLite room state, disconnects all tabs, and clears recent session history"
                className="rounded border border-rose-500/70 bg-rose-600/25 px-3 py-1.5 font-bold text-rose-100 hover:bg-rose-600/40"
              >
                End Match & Close Room ({snapshot.roomCode})
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Live Room Roster */}
      {snapshot ? (
        <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
          <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
            SQLite Room Roster ({snapshot.matchRoster.length} / 7)
          </div>
          <div className="space-y-1 font-mono text-[11px]">
            {snapshot.status === "ACTIVE"
              ? snapshot.matchRoster.map((slot) => {
                  const me = slot.isSelf
                    ? snapshot.players.find((p) => p.playerId === playerId)
                    : null;
                  return (
                    <div
                      key={slot.slotIndex}
                      className="flex items-center justify-between rounded bg-black/30 px-2 py-1"
                    >
                      <span className={slot.connected ? "text-emerald-300" : "text-amber-300"}>
                        {slot.connected ? "●" : "○"}{" "}
                        {me ? `${me.displayName} (You)` : `Unknown Master #${slot.slotIndex}`}
                      </span>
                      <span className="text-[#9ba3b4]">
                        {me ? `(${me.pos.x},${me.pos.y},z=${me.pos.z})` : "Redacted (LOS)"}
                      </span>
                    </div>
                  );
                })
              : snapshot.players.map((p) => (
                  <div
                    key={p.playerId}
                    className="flex items-center justify-between rounded bg-black/30 px-2 py-1"
                  >
                    <span className={p.connected ? "text-emerald-300" : "text-amber-300"}>
                      {p.connected ? "●" : "○"} {p.displayName}
                      {p.playerId === playerId ? " (You)" : ""}
                    </span>
                    <span className="text-[#9ba3b4]">
                      ({p.pos.x},{p.pos.y},z={p.pos.z})
                    </span>
                  </div>
                ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
