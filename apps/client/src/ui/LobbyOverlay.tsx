import { useEffect, useMemo, useState } from "react";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  type RoomSnapshot,
} from "@hgw/shared";
import {
  fetchRoomStatus,
  type ConnectOptions,
  type ConnectionStatus,
  type RecentRoomSession,
} from "../net/roomClient.js";

interface LobbyOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  status: ConnectionStatus;
  snapshot: RoomSnapshot | null;
  playerId: string | null;
  reconnectToken: string | null;
  lastError: string | null;
  recentSessions?: RecentRoomSession[];
  onRemoveRecentSession?: (roomCode: string, token: string) => void;
  onClearError?: () => void;
  initialMasterId: string;
  initialServantId: string;
  onConnect: (opts: ConnectOptions) => void;
  onDisconnect: () => void;
  onSelectLoadout: (masterId: string, servantId: string) => void;
  onStartMatch: () => void;
}

type LobbyTab = "join" | "reconnect";

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "HGW-";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/**
 * Online MVP Lobby modal (Subphase 1.3.1) with separated Join vs. Reconnect tabs,
 * live unique Master/Servant availability, and 1-click reconnect links/history.
 */
export function LobbyOverlay({
  isOpen,
  onClose,
  status,
  snapshot,
  playerId,
  reconnectToken,
  lastError,
  recentSessions = [],
  onRemoveRecentSession,
  onClearError,
  initialMasterId,
  initialServantId,
  onConnect,
  onDisconnect,
  onSelectLoadout,
  onStartMatch,
}: LobbyOverlayProps) {
  const urlRoom = new URLSearchParams(window.location.search).get("room") ?? "";

  const [activeTab, setActiveTab] = useState<LobbyTab>("join");
  const [roomCode, setRoomCode] = useState(
    () => (urlRoom ? urlRoom.toUpperCase() : generateRoomCode()),
  );
  const [displayName, setDisplayName] = useState("Master");
  const [masterId, setMasterId] = useState(initialMasterId);
  const [servantId, setServantId] = useState(initialServantId);
  const [manualToken, setManualToken] = useState("");
  const [roomPreview, setRoomPreview] = useState<RoomSnapshot | null>(null);
  const [copiedFeedback, setCopiedFeedback] = useState<"token" | "link" | null>(null);

  const isConnected = status === "CONNECTED" || status === "RECONNECTING";

  // Debounced live room availability lookup when creating/joining a room
  useEffect(() => {
    if (!isOpen || isConnected || activeTab !== "join") return;
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode) {
      setRoomPreview(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetchRoomStatus(cleanCode).then((res) => {
        if (!cancelled) {
          setRoomPreview(res);
        }
      });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, isConnected, activeTab, roomCode]);

  const previewTakenMasters = useMemo(
    () => new Set((roomPreview?.players ?? []).map((p) => p.masterId)),
    [roomPreview],
  );
  const previewTakenServants = useMemo(
    () => new Set((roomPreview?.players ?? []).map((p) => p.servantId)),
    [roomPreview],
  );

  // Auto-advance selection to first free Master/Servant when preview reports a conflict
  useEffect(() => {
    if (previewTakenMasters.has(masterId)) {
      const freeMaster = FATE_ZERO_MASTERS.find((m) => !previewTakenMasters.has(m.id));
      if (freeMaster) setMasterId(freeMaster.id);
    }
  }, [previewTakenMasters, masterId]);

  useEffect(() => {
    if (previewTakenServants.has(servantId)) {
      const freeServant = FATE_ZERO_SERVANTS.find((s) => !previewTakenServants.has(s.id));
      if (freeServant) setServantId(freeServant.id);
    }
  }, [previewTakenServants, servantId]);

  if (!isOpen) return null;

  const isHost = snapshot && playerId ? snapshot.hostPlayerId === playerId : false;

  const otherPlayers = (snapshot?.players ?? []).filter((p) => p.playerId !== playerId);
  const connectedTakenMasters = new Set(otherPlayers.map((p) => p.masterId));
  const connectedTakenServants = new Set(otherPlayers.map((p) => p.servantId));

  const switchTab = (tab: LobbyTab) => {
    setActiveTab(tab);
    onClearError?.();
  };

  const copyWithFeedback = (kind: "token" | "link", text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedFeedback(kind);
    window.setTimeout(() => {
      setCopiedFeedback((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    onConnect({
      roomCode: roomCode.trim().toUpperCase() || generateRoomCode(),
      displayName: displayName.trim() || "Master",
      masterId,
      servantId,
    });
  };

  const handleReconnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const token = manualToken.trim();
    if (!token) return;
    onConnect({
      roomCode: roomCode.trim().toUpperCase(),
      displayName: "Master",
      masterId,
      servantId,
      reconnectToken: token,
    });
  };

  const handleQuickReconnect = (session: RecentRoomSession) => {
    onConnect({
      roomCode: session.roomCode,
      displayName: session.displayName,
      masterId: session.masterId,
      servantId: session.servantId,
      reconnectToken: session.reconnectToken,
    });
  };

  const roomPreviewCount = roomPreview?.players.length ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#c8aa6e]/50 bg-[#0d1119] p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#c8aa6e]">
              Cloudflare Durable Objects · Subphase 1.3.1
            </span>
            <h2 className="font-fate-serif text-xl font-bold text-[#f6eedc]">
              Online Match Lobby (Up to 7 Masters)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/15 px-2.5 py-1 text-xs text-[#b8b09c] hover:bg-white/10"
          >
            Close
          </button>
        </div>

        {lastError ? (
          <div className="mt-3 flex items-center justify-between gap-2 rounded border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-200">
            <span>{lastError}</span>
            {onClearError ? (
              <button
                type="button"
                onClick={onClearError}
                className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-red-300 hover:bg-red-500/20"
              >
                Dismiss
              </button>
            ) : null}
          </div>
        ) : null}

        {!isConnected || !snapshot ? (
          <div className="mt-4 space-y-4 text-xs">
            {/* Mode Switch Tabs: New Slot vs Reclaim Existing Slot */}
            <div className="flex gap-1.5 rounded-lg border border-white/10 bg-black/35 p-1">
              <button
                type="button"
                onClick={() => switchTab("join")}
                className={`flex-1 rounded-md px-3 py-2 font-bold transition ${
                  activeTab === "join"
                    ? "bg-[#c8aa6e] text-[#0b0e14]"
                    : "text-[#9ba3b4] hover:text-white"
                }`}
              >
                Create / Join Room
              </button>
              <button
                type="button"
                onClick={() => switchTab("reconnect")}
                className={`flex-1 rounded-md px-3 py-2 font-bold transition ${
                  activeTab === "reconnect"
                    ? "bg-violet-500 text-white"
                    : "text-[#9ba3b4] hover:text-white"
                }`}
              >
                Reconnect to Slot
                {recentSessions.length > 0 ? ` (${recentSessions.length})` : ""}
              </button>
            </div>

            {activeTab === "join" ? (
              <form onSubmit={handleJoin} className="space-y-4">
                <div className="flex items-center justify-between rounded border border-white/10 bg-[#121722] px-3 py-2">
                  <span className="text-[#9ba3b4]">Room Availability</span>
                  {roomPreviewCount > 0 ? (
                    <span
                      className={`font-mono font-bold ${
                        roomPreviewCount >= 7 ? "text-red-300" : "text-emerald-300"
                      }`}
                    >
                      Existing Room · {roomPreviewCount}/7 Masters
                    </span>
                  ) : (
                    <span className="font-mono font-semibold text-sky-300">
                      New Room (will be created)
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-semibold text-[#c8aa6e]">Room Code</span>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={roomCode}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        placeholder="HGW-1234"
                        className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 font-mono font-bold uppercase text-[#f4ecd8]"
                      />
                      <button
                        type="button"
                        onClick={() => setRoomCode(generateRoomCode())}
                        className="shrink-0 rounded border border-[#c8aa6e]/40 bg-[#c8aa6e]/10 px-2.5 py-1.5 font-semibold text-[#c8aa6e] hover:bg-[#c8aa6e]/20"
                      >
                        New
                      </button>
                    </div>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-[#c8aa6e]">Chosen Master Name</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Enter your name..."
                      className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 text-[#f4ecd8]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-[#9ba3b4]">Master Archetype</span>
                    <select
                      value={masterId}
                      onChange={(e) => setMasterId(e.target.value)}
                      className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 text-[#e7dec8]"
                    >
                      {FATE_ZERO_MASTERS.map((m) => {
                        const taken = previewTakenMasters.has(m.id);
                        return (
                          <option key={m.id} value={m.id} disabled={taken}>
                            {m.title} ({m.canonName}){taken ? " — (Taken)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-[#9ba3b4]">Servant (MVP Pick)</span>
                    <select
                      value={servantId}
                      onChange={(e) => setServantId(e.target.value)}
                      className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 text-[#e7dec8]"
                    >
                      {FATE_ZERO_SERVANTS.map((s) => {
                        const taken = previewTakenServants.has(s.id);
                        return (
                          <option key={s.id} value={s.id} disabled={taken}>
                            {s.servantClass} — {s.trueName}
                            {taken ? " — (Taken)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={status === "CONNECTING" || roomPreviewCount >= 7}
                    className="rounded-lg bg-[#c8aa6e] px-5 py-2 font-bold text-[#0b0e14] transition hover:bg-[#dfc185] disabled:opacity-50"
                  >
                    {status === "CONNECTING" ? "Connecting..." : "Create / Join Room"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="rounded border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-[11px] text-violet-200">
                  Reclaim an existing Master slot using your Room Code and Reconnect Token. Restores
                  your exact Master, Servant, and map position — no character re-selection.
                </p>

                <form onSubmit={handleReconnectSubmit} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="font-semibold text-[#c8aa6e]">Room Code</span>
                      <input
                        type="text"
                        required
                        value={roomCode}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        placeholder="HGW-1234"
                        className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 font-mono font-bold uppercase text-[#f4ecd8]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="font-semibold text-violet-300">Reconnect Token</span>
                      <input
                        type="text"
                        required
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        placeholder="Paste token from your previous session..."
                        className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 font-mono text-[11px] text-[#e7dec8]"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="submit"
                      disabled={status === "CONNECTING" || !manualToken.trim() || !roomCode.trim()}
                      className="rounded-lg bg-violet-500 px-5 py-2 font-bold text-white transition hover:bg-violet-400 disabled:opacity-50"
                    >
                      {status === "CONNECTING" ? "Reconnecting..." : "Reconnect to Match"}
                    </button>
                  </div>
                </form>

                {recentSessions.length > 0 ? (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#9ba3b4]">
                      Recent Saved Sessions on This Browser
                    </div>
                    <div className="space-y-1.5">
                      {recentSessions.map((s) => {
                        const mDef = FATE_ZERO_MASTERS.find((m) => m.id === s.masterId);
                        const sDef = FATE_ZERO_SERVANTS.find((sv) => sv.id === s.servantId);
                        return (
                          <div
                            key={`${s.roomCode}-${s.reconnectToken}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-[#11151f] px-3 py-2"
                          >
                            <div>
                              <div className="font-mono font-bold text-[#f4ecd8]">
                                {s.roomCode} · {s.displayName}
                              </div>
                              <div className="text-[11px] text-[#8f98a8]">
                                {mDef?.title ?? s.masterId} / {sDef?.servantClass ?? s.servantId}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickReconnect(s)}
                                className="rounded border border-violet-400/50 bg-violet-500/20 px-2.5 py-1 font-semibold text-violet-200 hover:bg-violet-500/30"
                              >
                                Reconnect
                              </button>
                              {onRemoveRecentSession ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRemoveRecentSession(s.roomCode, s.reconnectToken)
                                  }
                                  title="Remove saved session"
                                  className="rounded border border-white/10 px-2 py-1 text-[#8f98a8] hover:bg-white/10 hover:text-white"
                                >
                                  ×
                                </button>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-4 text-xs">
            {/* Room Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="font-mono text-sm font-bold text-emerald-300">
                  Room: {snapshot.roomCode} · {snapshot.status}
                </div>
                <div className="truncate text-[11px] text-[#9ba3b4]">
                  Your ID: <code className="text-[#e7dec8]">{playerId}</code> · Reconnect Token:{" "}
                  <code className="text-amber-300">{reconnectToken}</code>
                </div>
                {reconnectToken ? (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => copyWithFeedback("token", reconnectToken)}
                      className="rounded border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20"
                    >
                      {copiedFeedback === "token" ? "Copied!" : "Copy Token"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyWithFeedback(
                          "link",
                          `${window.location.origin}/?room=${encodeURIComponent(snapshot.roomCode)}&token=${encodeURIComponent(reconnectToken)}`,
                        )
                      }
                      className="rounded border border-violet-400/40 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/20"
                    >
                      {copiedFeedback === "link" ? "Copied!" : "Copy Reconnect Link"}
                    </button>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onDisconnect}
                className="rounded border border-red-400/40 bg-red-500/15 px-3 py-1 font-semibold text-red-200 hover:bg-red-500/25"
              >
                Disconnect (Keep Slot)
              </button>
            </div>

            {/* Loadout Update (LOBBY only — locked once match starts) */}
            {snapshot.status === "LOBBY" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-[#9ba3b4]">Switch Archetype</span>
                  <select
                    value={
                      snapshot.players.find((p) => p.playerId === playerId)?.masterId ?? masterId
                    }
                    onChange={(e) => {
                      const nextMaster = e.target.value;
                      setMasterId(nextMaster);
                      onSelectLoadout(
                        nextMaster,
                        snapshot.players.find((p) => p.playerId === playerId)?.servantId ??
                          servantId,
                      );
                    }}
                    className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 text-[#e7dec8]"
                  >
                    {FATE_ZERO_MASTERS.map((m) => {
                      const taken = connectedTakenMasters.has(m.id);
                      return (
                        <option key={m.id} value={m.id} disabled={taken}>
                          {m.title} ({m.canonName}){taken ? " — (Taken)" : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[#9ba3b4]">Switch Servant</span>
                  <select
                    value={
                      snapshot.players.find((p) => p.playerId === playerId)?.servantId ?? servantId
                    }
                    onChange={(e) => {
                      const nextServant = e.target.value;
                      setServantId(nextServant);
                      onSelectLoadout(
                        snapshot.players.find((p) => p.playerId === playerId)?.masterId ??
                          masterId,
                        nextServant,
                      );
                    }}
                    className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-2 text-[#e7dec8]"
                  >
                    {FATE_ZERO_SERVANTS.map((s) => {
                      const taken = connectedTakenServants.has(s.id);
                      return (
                        <option key={s.id} value={s.id} disabled={taken}>
                          {s.servantClass} — {s.trueName}
                          {taken ? " — (Taken)" : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>
              </div>
            ) : null}

            {/* Live Player Roster (Anti-Cheat Redacted once ACTIVE) */}
            <div>
              <div className="mb-1.5 font-bold uppercase tracking-wider text-[#9ba3b4]">
                Masters in Room ({snapshot.matchRoster.length} / 7)
              </div>
              {snapshot.status === "ACTIVE" ? (
                <div className="space-y-1.5">
                  {snapshot.matchRoster.map((slot) => {
                    const me = slot.isSelf
                      ? snapshot.players.find((p) => p.playerId === playerId)
                      : null;
                    return (
                      <div
                        key={slot.slotIndex}
                        className={`flex items-center justify-between rounded border px-3 py-2 ${
                          slot.isSelf
                            ? "border-[#c8aa6e]/50 bg-[#171d2b]"
                            : "border-white/10 bg-[#11151f]"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              slot.connected ? "bg-emerald-400" : "bg-amber-400"
                            }`}
                          />
                          <span className="font-bold text-[#f4ecd8]">
                            {me ? `${me.displayName} (You)` : `Unknown Master #${slot.slotIndex}`}
                          </span>
                          {!slot.isSelf ? (
                            <span className="text-[#667085]">— Hidden by Fog of Knowledge</span>
                          ) : null}
                        </div>
                        <span className="font-mono text-[11px] text-[#9ba3b4]">
                          {slot.ready ? "READY · " : ""}
                          {slot.connected ? "Online" : "Offline"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {snapshot.players.map((p) => {
                    const isMe = p.playerId === playerId;
                    const masterDef = FATE_ZERO_MASTERS.find((m) => m.id === p.masterId);
                    const servantDef = FATE_ZERO_SERVANTS.find((s) => s.id === p.servantId);
                    return (
                      <div
                        key={p.playerId}
                        className={`flex items-center justify-between rounded border px-3 py-2 ${
                          isMe
                            ? "border-[#c8aa6e]/50 bg-[#171d2b]"
                            : "border-white/10 bg-[#11151f]"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              p.connected ? "bg-emerald-400" : "bg-amber-400"
                            }`}
                          />
                          <span className="font-bold text-[#f4ecd8]">
                            {p.displayName}
                            {isMe ? " (You)" : ""}
                            {snapshot.hostPlayerId === p.playerId ? " · Host" : ""}
                          </span>
                          <span className="text-[#8f98a8]">
                            — {masterDef?.title} / {servantDef?.servantClass}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-[#9ba3b4]">
                          ({p.pos.x}, {p.pos.y}, z={p.pos.z}) ·{" "}
                          {p.connected ? "Online" : "Offline"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-between border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  const joinUrl = `${window.location.origin}/?room=${encodeURIComponent(snapshot.roomCode)}`;
                  window.open(joinUrl, "_blank", "noopener");
                }}
                className="rounded border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                + Open New Tab to Join Room
              </button>

              <div className="flex gap-2">
                {isHost && snapshot.status === "LOBBY" ? (
                  <button
                    type="button"
                    onClick={() => {
                      onStartMatch();
                      onClose();
                    }}
                    className="rounded-lg bg-[#c8aa6e] px-4 py-1.5 font-bold text-[#0b0e14] hover:bg-[#dfc185]"
                  >
                    Start Match & Enter Map
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg bg-[#c8aa6e] px-4 py-1.5 font-bold text-[#0b0e14] hover:bg-[#dfc185]"
                  >
                    Enter 2.5D Map
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
