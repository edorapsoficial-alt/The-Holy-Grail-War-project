import { useState } from "react";
import type { RoomSnapshot } from "@hgw/shared";
import type {
  ConnectOptions,
  ConnectionStatus,
  RecentRoomSession,
} from "../net/roomClient.js";
import { MainMenuOverlay, type MainMenuSection, type UserSettings } from "./MainMenuOverlay.js";
import { MatchIntroSequence, type MatchIntroPhase } from "./MatchIntroSequence.js";
import { WaitingRoomOverlay } from "./WaitingRoomOverlay.js";

export interface LobbyOverlayProps {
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
  initialSection?: MainMenuSection;
  sectionRequestNonce?: number;
  onConnect: (opts: ConnectOptions) => void;
  onDisconnect: () => void;
  onSelectLoadout: (masterId: string, servantId: string) => void;
  onStartMatch: () => void;
  onCancelMatchCountdown?: () => void;
  onUpdateLobbyProfile?: (profile: {
    displayName?: string;
    masterId?: string;
    roomName?: string;
  }) => void;
  onSetLobbyReady?: (ready: boolean) => void;
  onSetRoomVisibility?: (isPublic: boolean, roomName?: string) => void;
  onClientIntroReady?: (phase: MatchIntroPhase) => void;
  onDebugFillLobbyBots?: (count?: number, clear?: boolean) => void;
  onSettingsChange?: (settings: UserSettings) => void;
}

/**
 * Unified Online Lobby Orchestrator (Subphase 2.4.12):
 * Routes between MainMenuOverlay (disconnected), WaitingRoomOverlay (LOBBY),
 * MatchIntroSequence (LOADING / APPEARANCE_REVEAL / SUMMONING), and the
 * active-match room info modal (ACTIVE / FINISHED).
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
  initialSection,
  sectionRequestNonce,
  onConnect,
  onDisconnect,
  onSelectLoadout,
  onStartMatch,
  onCancelMatchCountdown,
  onUpdateLobbyProfile,
  onSetLobbyReady,
  onSetRoomVisibility,
  onClientIntroReady,
  onDebugFillLobbyBots,
  onSettingsChange,
}: LobbyOverlayProps) {
  const [copiedFeedback, setCopiedFeedback] = useState<"token" | "link" | null>(null);

  const isConnected = status === "CONNECTED" || status === "RECONNECTING";

  // Intro sequence always displays when connected in an intro state even if lobby modal was closed
  if (
    isConnected &&
    snapshot &&
    playerId &&
    (snapshot.status === "LOADING" ||
      snapshot.status === "APPEARANCE_REVEAL" ||
      snapshot.status === "SUMMONING")
  ) {
    return (
      <MatchIntroSequence
        snapshot={snapshot}
        playerId={playerId}
        onClientIntroReady={onClientIntroReady}
      />
    );
  }

  const isCountdown = Boolean(
    isConnected && snapshot && playerId && snapshot.status === "COUNTDOWN",
  );

  if (!isOpen && !isCountdown) return null;

  if (!isConnected || !snapshot || !playerId) {
    return (
      <MainMenuOverlay
        isOpen={isOpen}
        onClose={onClose}
        status={status}
        lastError={lastError}
        onClearError={onClearError}
        recentSessions={recentSessions}
        onRemoveRecentSession={onRemoveRecentSession}
        initialMasterId={initialMasterId}
        initialServantId={initialServantId}
        initialSection={initialSection}
        sectionRequestNonce={sectionRequestNonce}
        onConnect={onConnect}
        onSettingsChange={onSettingsChange}
      />
    );
  }

  if (snapshot.status === "LOBBY" || snapshot.status === "COUNTDOWN") {
    const myPlayer = snapshot.players.find((p) => p.playerId === playerId);
    const handleProfileFallback = (profile: {
      displayName?: string;
      masterId?: string;
      roomName?: string;
    }) => {
      if (onUpdateLobbyProfile) {
        onUpdateLobbyProfile(profile);
      } else if (profile.masterId) {
        onSelectLoadout(profile.masterId, myPlayer?.servantId ?? initialServantId);
      }
    };

    return (
      <WaitingRoomOverlay
        isOpen={isOpen || isCountdown}
        onClose={isCountdown ? undefined : onClose}
        snapshot={snapshot}
        playerId={playerId}
        reconnectToken={reconnectToken}
        lastError={lastError}
        onClearError={onClearError}
        onDisconnect={onDisconnect}
        onUpdateLobbyProfile={handleProfileFallback}
        onSetLobbyReady={onSetLobbyReady}
        onSetRoomVisibility={onSetRoomVisibility}
        onStartMatch={onStartMatch}
        onCancelMatchCountdown={onCancelMatchCountdown}
        onDebugFillLobbyBots={onDebugFillLobbyBots}
      />
    );
  }

  const copyWithFeedback = (kind: "token" | "link", text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedFeedback(kind);
    window.setTimeout(() => {
      setCopiedFeedback((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  // Active / Finished Match Session Info Modal (Fog-of-Knowledge safe)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#c8aa6e]/50 bg-[#0d1119] p-5 text-xs shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#c8aa6e]">
              Active Holy Grail War Session
            </span>
            <h2 className="font-fate-serif text-xl font-bold text-[#f6eedc]">
              {snapshot.roomName || `Room ${snapshot.roomCode}`}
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

        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-mono text-sm font-bold text-emerald-300">
                Room: {snapshot.roomCode} · {snapshot.status}
              </div>
              <div className="truncate text-[11px] text-[#9ba3b4]">
                Your ID: <code className="text-[#e7dec8]">{playerId}</code>
                {reconnectToken ? (
                  <>
                    {" "}
                    · Reconnect Token:{" "}
                    <code className="text-amber-300">{reconnectToken}</code>
                  </>
                ) : null}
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

          <div>
            <div className="mb-1.5 font-bold uppercase tracking-wider text-[#9ba3b4]">
              Masters in War ({snapshot.matchRoster.length} / 7)
            </div>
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
                      {slot.eliminated ? "ELIMINATED · " : slot.ready ? "READY · " : ""}
                      {slot.connected ? "Online" : "Offline"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#c8aa6e] px-4 py-1.5 font-bold text-[#0b0e14] hover:bg-[#dfc185]"
            >
              Return to Fuyuki Map
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
