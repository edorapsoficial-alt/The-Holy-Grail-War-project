import { useEffect, useMemo, useRef, useState } from "react";
import {
  FATE_ZERO_MASTERS,
  MAX_TURN_DURATION_SEC,
  MIN_TURN_DURATION_SEC,
  TURN_DURATION_MS,
  TURN_DURATION_WARNING_SEC,
  computeMasterDerived,
  type LobbySlotSummary,
  type RoomSnapshot,
} from "@hgw/shared";
import { playSfxCue } from "../audio/soundEngine.js";
import {
  GrailCupIcon,
  IgwOrnateFrame,
  IgwTitleLogo,
  MainMenuBackdrop,
} from "./MainMenuBackdrop.js";
import { SemanticText } from "./SemanticText.js";
import { SkillIcon, getMasterSkillIconId } from "./icons/SkillIconSuite.js";

const DEBUG_TOOLS_ENABLED = import.meta.env.VITE_ENABLE_DEBUG_TOOLS === "true";
const MAX_ROOM_SLOTS = 7;

export interface WaitingRoomOverlayProps {
  isOpen?: boolean;
  onClose?: () => void;
  snapshot: RoomSnapshot;
  playerId: string;
  reconnectToken: string | null;
  lastError?: string | null;
  onClearError?: () => void;
  onDisconnect: () => void;
  onUpdateLobbyProfile?: (profile: {
    displayName?: string;
    masterId?: string;
    roomName?: string;
  }) => void;
  onSetLobbyReady?: (ready: boolean) => void;
  onSetRoomVisibility?: (isPublic: boolean, roomName?: string, turnDurationMs?: number) => void;
  onStartMatch: () => void;
  onCancelMatchCountdown?: () => void;
  onDebugFillLobbyBots?: (count?: number, clear?: boolean) => void;
}

function buildFallbackSlots(snapshot: RoomSnapshot, playerId: string): LobbySlotSummary[] {
  return snapshot.players.map((p, idx) => ({
    slotIndex: idx + 1,
    playerId: p.playerId,
    displayName: p.displayName,
    masterId: p.masterId,
    ready: Boolean(p.lobbyReady),
    isHost: p.playerId === snapshot.hostPlayerId,
    isSelf: p.playerId === playerId,
    connected: p.connected,
    isBot: Boolean(p.isBot),
  }));
}

function SlotWreathBadge({
  slotNumber,
  ready,
  isSelf,
  empty,
}: {
  slotNumber: number;
  ready?: boolean;
  isSelf?: boolean;
  empty?: boolean;
}) {
  const ringClass = empty
    ? "border-white/15 bg-black/40 text-[#6e778a]"
    : ready
      ? "border-emerald-400/75 bg-emerald-500/15 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.28)]"
      : isSelf
        ? "border-[#f6d77d]/80 bg-[#c8aa6e]/15 text-[#f6dfa4] shadow-[0_0_14px_rgba(246,215,125,0.25)]"
        : "border-[#d4af6a]/45 bg-[#0b0e1d]/85 text-[#d4af6a]";

  return (
    <div
      className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold ${ringClass}`}
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-1 h-11 w-11 ${
          empty ? "opacity-25" : ready ? "text-emerald-300/80" : "text-[#d4af6a]/75"
        }`}
      >
        <path
          d="M9 28C5.5 23.5 4.5 16.5 7.5 10.5M27 28C30.5 23.5 31.5 16.5 28.5 10.5"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="18" cy="4" r="1.4" fill="currentColor" opacity="0.8" />
      </svg>
      <span>{slotNumber}</span>
    </div>
  );
}

/**
 * 7-Slot Pre-Match Waiting Room Overlay (Subphase 2.4.12 + Main Menu Visual Overhaul).
 * Enforces random Servant summoning at match start and Ready-lock before Host can launch.
 */
export function WaitingRoomOverlay({
  isOpen = true,
  onClose,
  snapshot,
  playerId,
  reconnectToken,
  lastError,
  onClearError,
  onDisconnect,
  onUpdateLobbyProfile,
  onSetLobbyReady,
  onSetRoomVisibility,
  onStartMatch,
  onCancelMatchCountdown,
  onDebugFillLobbyBots,
}: WaitingRoomOverlayProps) {
  const slots = useMemo(() => {
    if (snapshot.lobbySlots && snapshot.lobbySlots.length > 0) {
      return snapshot.lobbySlots;
    }
    return buildFallbackSlots(snapshot, playerId);
  }, [snapshot, playerId]);

  const mySlot = slots.find((s) => s.isSelf || s.playerId === playerId) ?? null;
  const myPlayer = snapshot.players.find((p) => p.playerId === playerId) ?? null;
  const isHost = snapshot.hostPlayerId === playerId;
  const isReady = Boolean(mySlot?.ready ?? myPlayer?.lobbyReady);

  const [draftName, setDraftName] = useState(
    () => mySlot?.displayName ?? myPlayer?.displayName ?? "",
  );
  const [draftMasterId, setDraftMasterId] = useState(
    () => mySlot?.masterId ?? myPlayer?.masterId ?? FATE_ZERO_MASTERS[0].id,
  );
  const [draftRoomName, setDraftRoomName] = useState(
    () => snapshot.roomName ?? `Room ${snapshot.roomCode}`,
  );
  const [draftIsPublic, setDraftIsPublic] = useState(() => Boolean(snapshot.isPublic));
  const [draftTurnDurationSec, setDraftTurnDurationSec] = useState(() =>
    Math.round((snapshot.turnDurationMs || TURN_DURATION_MS) / 1000),
  );
  const [copiedFeedback, setCopiedFeedback] = useState<"code" | "link" | "token" | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevCountdownSecRef = useRef<number | null>(null);

  const isCountdown = snapshot.status === "COUNTDOWN";

  useEffect(() => {
    if (!isCountdown) {
      prevCountdownSecRef.current = null;
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(id);
  }, [isCountdown, snapshot.startPhaseEndsAt]);

  const countdownRemainingMs =
    isCountdown && snapshot.startPhaseEndsAt
      ? Math.max(0, snapshot.startPhaseEndsAt - nowMs)
      : isCountdown
        ? 5000
        : 0;
  const countdownSec = isCountdown
    ? countdownRemainingMs > 0
      ? Math.max(1, Math.min(5, Math.ceil(countdownRemainingMs / 1000)))
      : 0
    : null;

  useEffect(() => {
    if (countdownSec === null) return;
    if (prevCountdownSecRef.current !== countdownSec && countdownSec > 0) {
      playSfxCue("countdown");
    }
    prevCountdownSecRef.current = countdownSec;
  }, [countdownSec]);

  // Keep local draft synced when server state updates (unless user is actively editing name while unready)
  useEffect(() => {
    if (isReady) {
      if (mySlot?.displayName) setDraftName(mySlot.displayName);
      if (mySlot?.masterId) setDraftMasterId(mySlot.masterId);
    } else if (mySlot?.masterId) {
      setDraftMasterId(mySlot.masterId);
    }
  }, [isReady, mySlot?.displayName, mySlot?.masterId]);

  useEffect(() => {
    if (snapshot.roomName !== undefined) {
      setDraftRoomName(snapshot.roomName);
    }
    if (snapshot.isPublic !== undefined) {
      setDraftIsPublic(snapshot.isPublic);
    }
    if (snapshot.turnDurationMs) {
      setDraftTurnDurationSec(Math.round(snapshot.turnDurationMs / 1000));
    }
  }, [snapshot.roomName, snapshot.isPublic, snapshot.turnDurationMs]);

  const selectedMasterDef =
    FATE_ZERO_MASTERS.find((m) => m.id === draftMasterId) ?? FATE_ZERO_MASTERS[0];
  const selectedMasterDerived = useMemo(
    () => computeMasterDerived(selectedMasterDef.stats),
    [selectedMasterDef],
  );

  if (!isOpen) return null;

  const takenMastersByOthers = new Set(
    slots
      .filter((s) => !s.isSelf && s.playerId !== playerId)
      .map((s) => s.masterId),
  );

  const connectedSlots = slots.filter((s) => s.connected || s.isBot);
  const readyCount = connectedSlots.filter((s) => s.ready).length;
  const totalConnected = connectedSlots.length;
  const allPlayersReady = totalConnected > 0 && readyCount === totalConnected;
  const hasBots = slots.some((s) => s.isBot);

  const copyWithFeedback = (kind: "code" | "link" | "token", text: string) => {
    playSfxCue("ui_click");
    void navigator.clipboard?.writeText(text);
    setCopiedFeedback(kind);
    window.setTimeout(() => {
      setCopiedFeedback((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  const trimmedDraftName = draftName.trim().slice(0, 24);
  const normalizedDraftName = trimmedDraftName.toLowerCase();
  const isNameEmpty = normalizedDraftName.length === 0;
  const isNameDuplicate =
    !isNameEmpty &&
    slots.some(
      (s) =>
        s.playerId !== playerId &&
        s.displayName.trim().toLowerCase() === normalizedDraftName,
    );
  const canLockReady = !isNameEmpty && !isNameDuplicate;

  const commitNameIfChanged = () => {
    const clean = draftName.trim().slice(0, 24);
    setDraftName(clean);
    if (
      clean.length > 0 &&
      slots.some(
        (s) =>
          s.playerId !== playerId &&
          s.displayName.trim().toLowerCase() === clean.toLowerCase(),
      )
    ) {
      return clean;
    }
    if (clean !== (mySlot?.displayName ?? myPlayer?.displayName ?? "")) {
      onUpdateLobbyProfile?.({ displayName: clean });
    }
    return clean;
  };

  const handleToggleReady = () => {
    playSfxCue("ui_click");
    if (!isReady) {
      if (!canLockReady) return;
      const cleanName = commitNameIfChanged();
      onUpdateLobbyProfile?.({
        displayName: cleanName,
        masterId: draftMasterId,
      });
      onSetLobbyReady?.(true);
    } else {
      onSetLobbyReady?.(false);
    }
  };

  const handleMasterChange = (nextMasterId: string) => {
    if (isReady) return;
    playSfxCue("ui_click");
    setDraftMasterId(nextMasterId);
    onUpdateLobbyProfile?.({ masterId: nextMasterId });
  };

  const handleToggleVisibility = (nextPublic: boolean) => {
    playSfxCue("ui_click");
    setDraftIsPublic(nextPublic);
    onSetRoomVisibility?.(
      nextPublic,
      draftRoomName.trim() || snapshot.roomCode,
      draftTurnDurationSec * 1000,
    );
  };

  const handleSaveRoomName = (e: React.FormEvent) => {
    e.preventDefault();
    playSfxCue("ui_click");
    const cleanRoomName = draftRoomName.trim().slice(0, 40) || snapshot.roomCode;
    setDraftRoomName(cleanRoomName);
    onSetRoomVisibility?.(draftIsPublic, cleanRoomName, draftTurnDurationSec * 1000);
  };

  const handleChangeTurnDurationSec = (nextSec: number) => {
    const clampedSec = Math.max(
      MIN_TURN_DURATION_SEC,
      Math.min(MAX_TURN_DURATION_SEC, Math.round(nextSec)),
    );
    setDraftTurnDurationSec(clampedSec);
    onSetRoomVisibility?.(
      draftIsPublic,
      draftRoomName.trim() || snapshot.roomCode,
      clampedSec * 1000,
    );
  };

  return (
    <MainMenuBackdrop showSideBanners dimStrength="medium">
      <div className="igw-view-enter flex h-full w-full flex-col overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4">
          {/* Top Brand Header + Sleek Horizontal Utility Bar */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <IgwTitleLogo compact />
              <div className="text-right">
                <div className="text-[10px] font-bold tracking-[0.22em] text-[#d4af6a]/85 uppercase">
                  Summoning Chamber
                </div>
                <h2 className="font-fate-serif text-lg font-bold tracking-wide text-[#f8f0dc] sm:text-xl">
                  {snapshot.roomName || `Waiting Room · ${snapshot.roomCode}`}
                </h2>
              </div>
            </div>

            <IgwOrnateFrame className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <SkillIcon iconId="core:command_seal" size={18} tone="gold" />
                  <span className="rounded border border-[#d4af6a]/55 bg-[#d4af6a]/15 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-[#f6d77d]">
                    {snapshot.roomCode}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                      snapshot.isPublic
                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                        : "border-[#d4af6a]/35 bg-[#0f1324]/85 text-[#d7cfbc]"
                    }`}
                  >
                    {snapshot.isPublic ? "PUBLIC ROOM" : "PRIVATE ROOM"}
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#cbbf9f]">
                    {slots.length} / {MAX_ROOM_SLOTS} Masters
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => copyWithFeedback("code", snapshot.roomCode)}
                    className="cursor-pointer rounded-lg border border-[#d4af6a]/45 bg-[#d4af6a]/10 px-3 py-1.5 font-semibold text-[#f5dfa3] transition hover:border-[#f6d77d]/80 hover:bg-[#d4af6a]/20"
                  >
                    {copiedFeedback === "code" ? "Copied Code!" : "Copy Code"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyWithFeedback(
                        "link",
                        `${window.location.origin}/?room=${encodeURIComponent(snapshot.roomCode)}`,
                      )
                    }
                    className="cursor-pointer rounded-lg border border-sky-400/40 bg-sky-500/10 px-3 py-1.5 font-semibold text-sky-200 transition hover:bg-sky-500/20"
                  >
                    {copiedFeedback === "link" ? "Copied Invite!" : "Copy Invite Link"}
                  </button>
                  {reconnectToken ? (
                    <button
                      type="button"
                      onClick={() => copyWithFeedback("token", reconnectToken)}
                      className="cursor-pointer rounded-lg border border-violet-400/40 bg-violet-500/10 px-3 py-1.5 font-semibold text-violet-200 transition hover:bg-violet-500/20"
                    >
                      {copiedFeedback === "token" ? "Copied Token!" : "Copy Token"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      playSfxCue("ui_click");
                      onDisconnect();
                    }}
                    className="cursor-pointer rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-1.5 font-semibold text-rose-200 transition hover:bg-rose-900/70"
                  >
                    Leave Room
                  </button>
                </div>
              </div>
            </IgwOrnateFrame>
          </div>

          {/* Error Banner */}
          {lastError ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/50 bg-red-950/70 px-4 py-2.5 text-xs text-red-200 shadow-lg">
              <span>{lastError}</span>
              {onClearError ? (
                <button
                  type="button"
                  onClick={onClearError}
                  className="cursor-pointer rounded border border-red-400/35 px-2.5 py-0.5 text-[10px] font-semibold hover:bg-red-500/20"
                >
                  Dismiss
                </button>
              ) : null}
            </div>
          ) : null}

          {/* 5-Second Synchronized Match Start Countdown Banner */}
          {isCountdown ? (
            <IgwOrnateFrame className="border-[#f6d77d]/70 px-5 py-4 shadow-[0_0_40px_rgba(212,175,106,0.28)]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#f6d77d] bg-black/65 font-fate-serif text-3xl font-black text-[#fff3cc] shadow-[0_0_24px_rgba(246,215,125,0.4)]">
                    {countdownSec && countdownSec > 0 ? countdownSec : "0"}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#f6d77d]">
                      Synchronized Summoning Ritual
                    </div>
                    <div className="font-fate-serif text-base font-bold text-[#f8f0dc] sm:text-lg">
                      {countdownSec && countdownSec > 0
                        ? `Holy Grail War begins in ${countdownSec}…`
                        : "Initiating Servant Summoning…"}
                    </div>
                    <div className="mt-1.5 h-1.5 w-48 max-w-full overflow-hidden rounded-full bg-black/60 sm:w-72">
                      <div
                        className="h-full bg-gradient-to-r from-[#d4af6a] via-[#f6d77d] to-amber-300 transition-[width] duration-100"
                        style={{
                          width: `${Math.max(0, Math.min(100, (countdownRemainingMs / 5000) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {isHost && onCancelMatchCountdown ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSfxCue("ui_click");
                      onCancelMatchCountdown();
                    }}
                    className="cursor-pointer shrink-0 rounded-lg border border-rose-400/65 bg-rose-950/75 px-4 py-2 text-xs font-bold uppercase tracking-wider text-rose-100 transition hover:bg-rose-900/80"
                  >
                    Cancel Countdown
                  </button>
                ) : (
                  <span className="shrink-0 rounded-full border border-[#d4af6a]/45 bg-black/45 px-3.5 py-1.5 text-[11px] font-semibold text-[#f5dfa3]">
                    Prepare for Summoning
                  </span>
                )}
              </div>
            </IgwOrnateFrame>
          ) : null}

          {/* Main 2-Column Ornate Layout */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* LEFT: Seven Masters Roster */}
            <IgwOrnateFrame className="flex flex-col justify-between p-5 lg:col-span-7">
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d4af6a]/20 pb-3">
                  <h3 className="font-fate-serif text-sm font-bold uppercase tracking-[0.14em] text-[#f5dfa3]">
                    SEVEN MASTERS ROSTER ({slots.length} / {MAX_ROOM_SLOTS})
                  </h3>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-[11px] font-bold ${
                      allPlayersReady
                        ? "border-emerald-400/55 bg-emerald-500/15 text-emerald-300"
                        : "border-amber-400/45 bg-amber-500/10 text-amber-200"
                    }`}
                  >
                    Ready: {readyCount}/{totalConnected}
                    {allPlayersReady ? " — All Masters Ready" : " — Waiting"}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {Array.from({ length: MAX_ROOM_SLOTS }, (_, index) => {
                    const slot = slots[index] ?? null;
                    if (!slot) {
                      return (
                        <div
                          key={`empty-${index + 1}`}
                          className="flex items-center justify-between rounded-xl border border-dashed border-[#d4af6a]/20 bg-[#070a15]/60 px-4 py-3 text-xs text-[#6c7589]"
                        >
                          <div className="flex items-center gap-3.5">
                            <SlotWreathBadge slotNumber={index + 1} empty />
                            <span className="italic">Empty Slot — Waiting for Master...</span>
                          </div>
                          <span className="rounded-full border border-white/10 bg-black/35 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#7f889c]">
                            + OPEN SLOT
                          </span>
                        </div>
                      );
                    }

                    const masterDef = FATE_ZERO_MASTERS.find((m) => m.id === slot.masterId);
                    const isSelf = slot.isSelf || slot.playerId === playerId;
                    return (
                      <div
                        key={slot.playerId}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs transition ${
                          isSelf
                            ? "border-[#f6d77d]/65 bg-gradient-to-r from-[#1e1a2d]/90 via-[#13182b]/90 to-[#161828]/90 shadow-[inset_0_0_24px_rgba(212,175,106,0.12)]"
                            : "border-[#d4af6a]/22 bg-[#0b1020]/85"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <SlotWreathBadge
                            slotNumber={slot.slotIndex || index + 1}
                            ready={slot.ready}
                            isSelf={isSelf}
                          />

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {slot.displayName.trim() ? (
                                <span className="truncate font-bold text-[#f8f0dc]">
                                  {slot.displayName}
                                </span>
                              ) : (
                                <span className="truncate italic text-[#8a94a6]">
                                  Unnamed Master…
                                </span>
                              )}
                              {isSelf ? (
                                <span className="rounded border border-[#f6d77d]/45 bg-[#d4af6a]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#f6d77d]">
                                  YOU
                                </span>
                              ) : null}
                              {slot.isHost ? (
                                <span
                                  title="Room Host"
                                  className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300"
                                >
                                  <svg viewBox="0 0 16 16" className="h-3 w-3 fill-current">
                                    <path d="M2 12.5h12v1.5H2v-1.5zm0-7L5.5 8.5 8 3.5l2.5 5L14 5.5l-1 6H3l-1-6z" />
                                  </svg>
                                  HOST
                                </span>
                              ) : null}
                              {slot.isBot ? (
                                <span className="rounded border border-sky-400/45 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                                  Bot
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#9ba3b4]">
                              <span className="rounded border border-[#d4af6a]/25 bg-black/40 px-1.5 py-0.5 font-semibold text-[#e5dcc5]">
                                {masterDef?.title ?? slot.masterId}
                              </span>
                              <span className="text-[#8a94a6]">
                                {masterDef?.canonName ?? ""}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {!slot.connected && !slot.isBot ? (
                            <span className="rounded border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                              Reconnecting...
                            </span>
                          ) : null}
                          {slot.ready ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/55 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                              Ready ✓
                            </span>
                          ) : (
                            <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] font-semibold text-[#949db0]">
                              Preparing
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Debug-Only Bot Fill Controls */}
              {DEBUG_TOOLS_ENABLED && onDebugFillLobbyBots ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs">
                  <span className="font-semibold text-amber-200">
                    Debug Lobby Controls (VITE_ENABLE_DEBUG_TOOLS=true)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={slots.length >= MAX_ROOM_SLOTS}
                      onClick={() => onDebugFillLobbyBots(MAX_ROOM_SLOTS)}
                      className="cursor-pointer rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-1 font-bold text-amber-100 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Fill Empty Slots with Bots (7/7)
                    </button>
                    {hasBots ? (
                      <button
                        type="button"
                        onClick={() => onDebugFillLobbyBots(0, true)}
                        className="cursor-pointer rounded-lg border border-red-400/45 bg-red-500/15 px-3 py-1 font-semibold text-red-200 transition hover:bg-red-500/25"
                      >
                        Clear Bots
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </IgwOrnateFrame>

            {/* RIGHT: Master Identity, Preview, Ready Lock, Random Servant & Host Controls */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              <IgwOrnateFrame className="space-y-3.5 p-5 text-xs">
                <div className="flex items-center justify-between border-b border-[#d4af6a]/20 pb-2.5">
                  <h3 className="font-fate-serif text-sm font-bold uppercase tracking-[0.12em] text-[#f5dfa3]">
                    YOUR MASTER IDENTITY
                  </h3>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      isReady
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                        : "border-[#d4af6a]/45 bg-[#d4af6a]/15 text-[#f6d77d]"
                    }`}
                  >
                    {isReady ? "LOCKED" : "EDITABLE"}
                  </span>
                </div>

                <label className="block space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#d4af6a]">Master True Name</span>
                    <span className="text-[10px] text-[#8f98a8]">
                      Unique magus identity
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      disabled={isReady}
                      placeholder="Enter your Master's True Name..."
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={() => {
                        if (!isReady) commitNameIfChanged();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !isReady) {
                          e.preventDefault();
                          commitNameIfChanged();
                        }
                      }}
                      className={`w-full rounded-lg border bg-black/50 px-3 py-2 text-[#f4ecd8] placeholder:text-[#6f788a] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
                        !isReady && isNameDuplicate
                          ? "border-rose-400/75 focus:border-rose-400"
                          : "border-[#d4af6a]/30 focus:border-[#f6d77d]/70"
                      }`}
                    />
                    {!isReady ? (
                      <button
                        type="button"
                        disabled={isNameEmpty || isNameDuplicate}
                        onClick={() => {
                          playSfxCue("ui_click");
                          commitNameIfChanged();
                        }}
                        className="cursor-pointer shrink-0 rounded-lg border border-[#d4af6a]/40 bg-[#d4af6a]/15 px-3 py-2 font-semibold text-[#f5dfa3] transition hover:bg-[#d4af6a]/25 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Apply
                      </button>
                    ) : null}
                  </div>
                  {!isReady && isNameEmpty ? (
                    <div className="text-[10px] text-amber-300/90">
                      Required: Enter your Master&apos;s True Name before marking Ready.
                    </div>
                  ) : !isReady && isNameDuplicate ? (
                    <div className="text-[10px] text-rose-300">
                      This True Name is already taken by another Master in this room.
                    </div>
                  ) : null}
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[#d4af6a]">Master Archetype</span>
                  <select
                    disabled={isReady}
                    value={draftMasterId}
                    onChange={(e) => handleMasterChange(e.target.value)}
                    className="w-full rounded-lg border border-[#d4af6a]/30 bg-black/55 px-3 py-2 text-[#e7dec8] focus:border-[#f6d77d]/70 focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {FATE_ZERO_MASTERS.map((m) => {
                      const taken = takenMastersByOthers.has(m.id);
                      return (
                        <option key={m.id} value={m.id} disabled={taken}>
                          {m.title} ({m.canonName}){taken ? " — Taken" : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>

                {/* Rich Master Preview Card */}
                <div className="space-y-2.5 rounded-xl border border-[#d4af6a]/25 bg-[#070a15]/80 p-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-fate-serif text-sm font-bold text-[#f8f0dc]">
                      {selectedMasterDef.title} · {selectedMasterDef.canonName}
                    </div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#d4af6a]/85">
                      {selectedMasterDef.role}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                    <div className="rounded border border-white/10 bg-black/40 px-2 py-1">
                      <span className="text-[#8f98a8]">HP </span>
                      <strong className="font-mono text-emerald-300">
                        {selectedMasterDerived.hpMax}
                      </strong>
                    </div>
                    <div className="rounded border-white/10 border bg-black/40 px-2 py-1">
                      <span className="text-[#8f98a8]">MP </span>
                      <strong className="font-mono text-sky-300">
                        {selectedMasterDerived.manaMax}
                      </strong>
                    </div>
                    <div className="rounded border border-white/10 bg-black/40 px-2 py-1">
                      <span className="text-[#8f98a8]">STA </span>
                      <strong className="font-mono text-amber-300">
                        {selectedMasterDerived.staminaMax}
                      </strong>
                    </div>
                    <div className="rounded border border-white/10 bg-black/40 px-2 py-1">
                      <span className="text-[#8f98a8]">MOV </span>
                      <strong className="font-mono text-[#f4ecd8]">
                        {selectedMasterDerived.mov}/{selectedMasterDerived.explorationMov}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between gap-1 rounded border border-white/10 bg-black/30 px-2.5 py-1.5 font-mono text-[10px] text-[#cbbf9f]">
                    <span>STR {selectedMasterDef.stats.str}</span>
                    <span>AGI {selectedMasterDef.stats.agi}</span>
                    <span>MC {selectedMasterDef.stats.mc}</span>
                    <span>END {selectedMasterDef.stats.end}</span>
                    <span>INT {selectedMasterDef.stats.int}</span>
                    <span>AIM {selectedMasterDef.stats.aim}</span>
                  </div>

                  <div className="space-y-2 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-[#cfc7b4]">
                    <div className="flex items-start gap-2.5">
                      <SkillIcon
                        iconId={getMasterSkillIconId(selectedMasterDef.id, "PASSIVE")}
                        size={22}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <strong className="text-[#2dd4bf]">{selectedMasterDef.passive.name}: </strong>
                        <SemanticText text={selectedMasterDef.passive.description} />
                      </div>
                    </div>
                    {selectedMasterDef.skills.map((sk) => (
                      <div key={sk.slot} className="flex items-start gap-2.5 text-[10px] text-[#b8b09c]">
                        <SkillIcon
                          iconId={getMasterSkillIconId(selectedMasterDef.id, sk.slot)}
                          size={20}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <strong className="text-[#f5dfa3]">{sk.name}</strong>
                          {sk.cost ? ` (${sk.cost})` : ""}
                          {sk.cooldown && sk.cooldown !== "None" ? ` · ${sk.cooldown}` : ""}:{" "}
                          <SemanticText text={sk.description} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Ready / Unready Button */}
                <button
                  type="button"
                  disabled={isCountdown || (!isReady && !canLockReady)}
                  onClick={handleToggleReady}
                  className={
                    isReady
                      ? "w-full cursor-pointer rounded-xl border border-[#d4af6a]/65 bg-[#24161d]/90 px-4 py-3 font-fate-serif text-xs font-bold uppercase tracking-[0.12em] text-[#f6dfa4] transition hover:border-[#f6d77d] hover:bg-[#331b26] disabled:cursor-not-allowed disabled:opacity-50"
                      : "igw-btn-gold w-full cursor-pointer rounded-xl px-4 py-3 text-xs uppercase tracking-[0.12em] disabled:cursor-not-allowed disabled:opacity-50"
                  }
                >
                  {isReady ? "UNREADY TO EDIT" : "LOCK IN & MARK READY"}
                </button>
              </IgwOrnateFrame>

              {/* Random Servant Standard Game Rule Card */}
              <IgwOrnateFrame className="p-4 text-xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#d4af6a]/55 bg-[#d4af6a]/10 text-[#f6d77d]">
                    <GrailCupIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-fate-serif text-sm font-bold text-[#f8f0dc]">
                      Random Servant · Summoned at Match Start
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#b8b09c]">
                      Servants are never manually picked in standard rooms. When the Host starts the war, each Master summons a unique random Heroic Spirit simultaneously.
                    </p>
                  </div>
                </div>
              </IgwOrnateFrame>

              {/* Host Room Settings & Start Match */}
              {isHost ? (
                <IgwOrnateFrame className="space-y-3 p-5 text-xs">
                  <div className="font-fate-serif text-[11px] font-bold uppercase tracking-[0.18em] text-[#f6d77d]">
                    HOST CONTROLS
                  </div>

                  <form onSubmit={handleSaveRoomName} className="space-y-1.5">
                    <span className="font-semibold text-[#d4af6a]">Room Name</span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={draftRoomName}
                        onChange={(e) => setDraftRoomName(e.target.value)}
                        className="w-full rounded-lg border border-[#d4af6a]/30 bg-black/50 px-3 py-1.5 text-[#f4ecd8] focus:border-[#f6d77d]/70 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="cursor-pointer shrink-0 rounded-lg border border-[#d4af6a]/40 bg-[#d4af6a]/15 px-3 py-1.5 font-semibold text-[#f5dfa3] transition hover:bg-[#d4af6a]/25"
                      >
                        Save
                      </button>
                    </div>
                  </form>

                  <div className="space-y-1.5">
                    <span className="font-semibold text-[#d4af6a]">Room Visibility</span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(true)}
                        className={`cursor-pointer rounded-lg border px-3 py-2 font-bold transition ${
                          draftIsPublic
                            ? "border-emerald-400/65 bg-emerald-500/20 text-emerald-200"
                            : "border-white/10 bg-black/40 text-[#8f98a8] hover:text-white"
                        }`}
                      >
                        Public
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(false)}
                        className={`cursor-pointer rounded-lg border px-3 py-2 font-bold transition ${
                          !draftIsPublic
                            ? "border-[#f6d77d]/65 bg-[#d4af6a]/20 text-[#f8f0dc]"
                            : "border-white/10 bg-black/40 text-[#8f98a8] hover:text-white"
                        }`}
                      >
                        Private
                      </button>
                    </div>
                  </div>

                  {/* Turn Duration (30s-60s, Host-only before match start) */}
                  <div className="space-y-2 rounded-xl border border-[#d4af6a]/25 bg-black/35 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#d4af6a]">Turn Duration</span>
                      <span className="font-mono text-xs font-bold text-[#f8f0dc]">
                        {draftTurnDurationSec}s{" "}
                        <span className="text-[10px] font-normal text-[#9ba3b4]">
                          (Default 35s)
                        </span>
                      </span>
                    </div>

                    <input
                      type="range"
                      min={MIN_TURN_DURATION_SEC}
                      max={MAX_TURN_DURATION_SEC}
                      step={1}
                      disabled={isCountdown}
                      value={draftTurnDurationSec}
                      onChange={(e) => handleChangeTurnDurationSec(Number(e.target.value))}
                      className="w-full cursor-pointer accent-[#d4af6a] disabled:cursor-not-allowed disabled:opacity-45"
                    />

                    <div className="grid grid-cols-4 gap-1.5">
                      {[30, 35, 45, 60].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          disabled={isCountdown}
                          onClick={() => {
                            playSfxCue("ui_click");
                            handleChangeTurnDurationSec(sec);
                          }}
                          className={`cursor-pointer rounded-md border py-1 font-mono text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                            draftTurnDurationSec === sec
                              ? "border-[#f6d77d]/70 bg-[#d4af6a]/25 text-[#fff3cc]"
                              : "border-white/10 bg-black/45 text-[#9ba3b4] hover:border-[#d4af6a]/40 hover:text-white"
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>

                    <div
                      className={`rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${
                        draftTurnDurationSec > TURN_DURATION_WARNING_SEC
                          ? "border-rose-400/60 bg-rose-950/60 text-rose-200"
                          : "border-amber-400/35 bg-amber-950/35 text-amber-200/90"
                      }`}
                    >
                      Warning: Turn durations longer than {TURN_DURATION_WARNING_SEC}s may cause the server to freeze.
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!allPlayersReady || isCountdown}
                    onClick={() => {
                      playSfxCue("ui_click");
                      onStartMatch();
                    }}
                    className="igw-btn-gold w-full cursor-pointer rounded-xl px-4 py-3 text-xs uppercase tracking-[0.12em] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isCountdown
                      ? `Starting in ${countdownSec ?? 5}s…`
                      : allPlayersReady
                        ? `START MATCH (${readyCount}/${totalConnected} Ready)`
                        : `Ready: ${readyCount}/${totalConnected} — Waiting for all players`}
                  </button>
                </IgwOrnateFrame>
              ) : (
                <IgwOrnateFrame className="space-y-1.5 p-4 text-center text-xs text-[#9ba3b4]">
                  <div>
                    Waiting for the Host to launch the Holy Grail War (
                    <span className="font-mono font-bold text-[#f4ecd8]">
                      Ready: {readyCount}/{totalConnected}
                    </span>
                    ).
                  </div>
                  <div className="text-[11px] text-[#cbbd9f]">
                    Turn Duration:{" "}
                    <span className="font-mono font-bold text-[#f8f0dc]">
                      {draftTurnDurationSec}s
                    </span>
                    {draftTurnDurationSec > TURN_DURATION_WARNING_SEC ? (
                      <span className="ml-1.5 text-rose-300">
                        (&gt;35s: may cause server freeze)
                      </span>
                    ) : null}
                  </div>
                </IgwOrnateFrame>
              )}
            </div>
          </div>
        </div>
      </div>
    </MainMenuBackdrop>
  );
}
