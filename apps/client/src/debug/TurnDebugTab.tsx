import { useState } from "react";
import type { MovementMode, RoomSnapshot } from "@hgw/shared";

interface TurnDebugTabProps {
  snapshot: RoomSnapshot | null;
  playerId: string | null;
  onOpenLobby: () => void;
  onStartMatch: () => void;
  onSetTimerPaused: (paused: boolean) => void;
  onForceResolveTurn: () => void;
  onSetMovementMode: (mode: MovementMode, targetPlayerId?: string) => void;
  onEndMatch: () => void;
  onDebugJumpDay?: (targetDay: 10 | 12 | 14, targetPhase?: "DAY" | "NIGHT") => void;
}

/**
 * DevPanel tab for Subphase 1.3.2 providing:
 * - Pause/Resume 30s DO Alarm
 * - Force Resolve Turn Now
 * - Exploration (10/18) vs Combat (5/10) mode toggle (Self or All Players)
 * - 4-Phase Resolution Log inspector (Reactions -> Buffs/Stamina -> Movement/AGI -> Attacks)
 */
export function TurnDebugTab({
  snapshot,
  playerId,
  onOpenLobby,
  onStartMatch,
  onSetTimerPaused,
  onForceResolveTurn,
  onSetMovementMode,
  onEndMatch,
  onDebugJumpDay,
}: TurnDebugTabProps) {
  const [applyToAll, setApplyToAll] = useState(true);

  if (!snapshot) {
    return (
      <div className="space-y-3 rounded-lg border border-white/10 bg-[#121722] p-3 text-xs">
        <div className="font-bold uppercase tracking-wider text-amber-300">
          WEGO Turn Pipeline Offline
        </div>
        <p className="text-[#9ba3b4]">
          Join or create an online Durable Object room to test the 30s alarm, Ready Check,
          Exploration/Combat speeds, and 4-phase resolution.
        </p>
        <button
          type="button"
          onClick={onOpenLobby}
          className="rounded border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 px-3 py-1.5 font-semibold text-[#f4ecd8] hover:bg-[#c8aa6e]/25"
        >
          Open Online Lobby
        </button>
      </div>
    );
  }

  const isActive = snapshot.status === "ACTIVE";
  const me = snapshot.players.find((p) => p.playerId === playerId) ?? null;
  const connectedCount = snapshot.matchRoster.filter((s) => s.connected).length;
  const readyCount = snapshot.matchRoster.filter((s) => s.connected && s.ready).length;
  const lastLog = snapshot.lastTurnLog;

  return (
    <div className="space-y-4 text-xs">
      {/* Live Match & Clock Telemetry */}
      <div className="space-y-2 rounded-lg border border-sky-400/25 bg-[#101822] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-sky-300">
            WEGO Turn & Clock State
          </span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
              isActive ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
            }`}
          >
            {snapshot.status}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
          <div className="rounded bg-black/35 px-2 py-1">
            <span className="text-[#7e8799]">Turn:</span>{" "}
            <strong className="text-[#f4ecd8]">#{snapshot.turnNumber}</strong>
          </div>
          <div className="rounded bg-black/35 px-2 py-1">
            <span className="text-[#7e8799]">Clock:</span>{" "}
            <strong className="text-amber-300">
              D{snapshot.day} · {snapshot.turnInDay}/24 ({snapshot.clockText})
            </strong>
          </div>
          <div className="rounded bg-black/35 px-2 py-1">
            <span className="text-[#7e8799]">Ready:</span>{" "}
            <strong className="text-emerald-300">
              {readyCount} / {connectedCount}
            </strong>
          </div>
          <div className="rounded bg-black/35 px-2 py-1">
            <span className="text-[#7e8799]">My Mode:</span>{" "}
            <strong className={me?.movementMode === "COMBAT" ? "text-red-300" : "text-emerald-300"}>
              {me?.movementMode ?? "—"}
            </strong>
          </div>
        </div>

        {!isActive ? (
          <button
            type="button"
            onClick={onStartMatch}
            className="w-full rounded bg-[#c8aa6e] px-3 py-1.5 font-bold text-[#0b0e14] hover:bg-[#dfc185]"
          >
            Start Match Now (Activate 30s Clock)
          </button>
        ) : null}

        <button
          type="button"
          onClick={onEndMatch}
          title="Deletes DO alarm, wipes SQLite room state, disconnects all tabs, and clears recent session history"
          className="w-full rounded border border-rose-500/70 bg-rose-600/25 px-3 py-1.5 font-bold text-rose-100 hover:bg-rose-600/40"
        >
          End Match & Close Room ({snapshot.roomCode})
        </button>
      </div>

      {/* Timer & Movement Controls */}
      <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
          Clock & Movement Debug Controls
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!isActive}
            onClick={() => onSetTimerPaused(!snapshot.timerPaused)}
            className={`rounded border px-2.5 py-1.5 font-semibold transition disabled:opacity-40 ${
              snapshot.timerPaused
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : "border-amber-400/50 bg-amber-500/15 text-amber-200"
            }`}
          >
            {snapshot.timerPaused
              ? `Resume ${Math.round(snapshot.turnDurationMs / 1000)}s Timer`
              : `Pause ${Math.round(snapshot.turnDurationMs / 1000)}s Timer`}
          </button>

          <button
            type="button"
            disabled={!isActive}
            onClick={onForceResolveTurn}
            className="rounded border border-sky-400/50 bg-sky-500/15 px-2.5 py-1.5 font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
          >
            Force Resolve Turn Now
          </button>
        </div>

        <div className="space-y-1.5 border-t border-white/10 pt-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#9ba3b4]">Force Movement Mode</span>
            <label className="flex items-center gap-1.5 text-[11px] text-[#c8d0de]">
              <input
                type="checkbox"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
              />
              Apply to All Players
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onSetMovementMode("EXPLORATION", applyToAll ? undefined : (playerId ?? undefined))
              }
              className="rounded border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              Exploration (10t / 18t)
            </button>
            <button
              type="button"
              onClick={() =>
                onSetMovementMode("COMBAT", applyToAll ? undefined : (playerId ?? undefined))
              }
              className="rounded border border-red-400/50 bg-red-500/15 px-2.5 py-1.5 font-semibold text-red-200 hover:bg-red-500/25"
            >
              Combat (5t / 10t)
            </button>
          </div>
        </div>

        {onDebugJumpDay ? (
          <div className="space-y-1.5 border-t border-white/10 pt-2">
            <div className="font-semibold text-[#9ba3b4]">
              Endgame Escalation Jump (2.8)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={!isActive}
                onClick={() => onDebugJumpDay(10)}
                className="rounded border border-amber-400/50 bg-amber-500/15 px-2 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
              >
                Jump to Day 10
              </button>
              <button
                type="button"
                disabled={!isActive}
                onClick={() => onDebugJumpDay(12)}
                className="rounded border border-yellow-400/60 bg-yellow-500/20 px-2 py-1.5 text-[11px] font-semibold text-yellow-200 hover:bg-yellow-500/30 disabled:opacity-40"
              >
                Jump to Day 12
              </button>
              <button
                type="button"
                disabled={!isActive}
                onClick={() => onDebugJumpDay(14, "NIGHT")}
                className="rounded border border-rose-400/60 bg-rose-500/20 px-2 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-40"
              >
                Jump to Day 14 Night
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* 4-Phase Resolution Log */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[#d7cfbc]">
            4-Phase Resolution Log
          </span>
          {lastLog ? (
            <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-[#c8aa6e]">
              T{lastLog.turnNumber} · {lastLog.trigger}
            </span>
          ) : null}
        </div>

        {!lastLog ? (
          <div className="rounded bg-black/30 px-2.5 py-2 text-[11px] text-[#7e8799]">
            No turn resolved yet. Click READY on all connected tabs or click Force Resolve Turn Now.
          </div>
        ) : (
          <div className="space-y-2">
            {lastLog.phases.map((phase) => (
              <div
                key={phase.phase}
                className="rounded border border-white/10 bg-black/35 p-2 text-[11px]"
              >
                <div className="flex items-center justify-between font-bold text-[#f4ecd8]">
                  <span>
                    Phase {phase.phase} — {phase.phaseName}
                  </span>
                </div>
                <div className="mt-0.5 text-[#9ba3b4]">{phase.summary}</div>
                {phase.details.length > 0 ? (
                  <ul className="mt-1.5 space-y-0.5 border-t border-white/10 pt-1 font-mono text-[10px] text-[#cbd5e1]">
                    {phase.details.map((line, i) => (
                      <li
                        key={i}
                        className={line.startsWith("Collision") ? "text-amber-300" : undefined}
                      >
                        • {line}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
