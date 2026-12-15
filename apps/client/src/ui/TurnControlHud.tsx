import { useEffect, useState } from "react";
import {
  MAX_SPRINT_STAMINA_COST,
  computeSprintStaminaCost,
  getAffordableSprintSteps,
  getMasterMoveBudget,
  getMinSprintStepCost,
  getMobilityGearMoveBonus,
  getMobilityGearSprintMultiplier,
  type RoomPlayerState,
  type RoomSnapshot,
} from "@hgw/shared";

interface TurnControlHudProps {
  snapshot: RoomSnapshot;
  me: RoomPlayerState;
  sprintEnabled: boolean;
  onToggleSprint: () => void;
  onToggleReady: () => void;
  onClearPlan: () => void;
}

/**
 * Bottom-Right WEGO Turn & Ready Check HUD (Subphase 1.3.2 + Proportional Sprint):
 * - Active Movement Mode badge (Exploration vs Combat)
 * - Sprint toggle [Shift] scaling Stamina cost by distance (up to 50 max)
 * - Smooth 30-second countdown bar + timer
 * - Large READY confirmation button + connected X/N Ready counter via matchRoster
 */
export function TurnControlHud({
  snapshot,
  me,
  sprintEnabled,
  onToggleSprint,
  onToggleReady,
  onClearPlan,
}: TurnControlHudProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = snapshot.timerPaused
    ? (snapshot.remainingMsWhenPaused ?? snapshot.turnDurationMs)
    : snapshot.turnEndsAt
      ? Math.max(0, snapshot.turnEndsAt - nowMs)
      : snapshot.turnDurationMs;

  const remainingSeconds = (remainingMs / 1000).toFixed(1);
  const progressPct = Math.max(
    0,
    Math.min(100, (remainingMs / snapshot.turnDurationMs) * 100),
  );

  const hasMasterStatus = (kind: string) =>
    me.masterStatuses.some((s) => s.kind === kind && s.turnsRemaining > 0);
  const freeBonusSteps =
    (hasMasterStatus("TIME_ALTER") ? 5 : 0) +
    (hasMasterStatus("ADRENALINE_RUSH") ||
    hasMasterStatus("SADISTIC_ADRENALINE") ||
    (me.masterId === "ryuunosuke" && me.pendingMasterAction?.slot === "SKILL_4") ||
    (me.pendingMasterAction?.slot === "USE_ITEM" &&
      me.pendingMasterAction.itemId === "ADRENALINE_SYRINGE")
      ? 3
      : 0) +
    (hasMasterStatus("CALCULATED_RETREAT") ? 2 : 0) +
    (hasMasterStatus("SPORTS_BOOST") ||
    (me.pendingMasterAction?.slot === "USE_ITEM" &&
      me.pendingMasterAction.itemId === "ENERGY_DRINK")
      ? 2
      : 0) +
    getMobilityGearMoveBonus(me.inventory?.equippedMobility, me.movementMode);
  const sprintMult = getMobilityGearSprintMultiplier(me.inventory?.equippedMobility);

  const isCombat = me.movementMode === "COMBAT";
  const normalBudget = getMasterMoveBudget(me.movementMode, false) + freeBonusSteps;
  const minSprintCost = getMinSprintStepCost(me.movementMode, sprintMult);
  const affordableSprintBudget =
    getAffordableSprintSteps(me.movementMode, me.stamina, sprintMult) + freeBonusSteps;
  const maxBudget = sprintEnabled ? affordableSprintBudget : normalBudget;
  const canAffordAnySprint = me.stamina >= minSprintCost;

  const connectedSlots = snapshot.matchRoster.filter((s) => s.connected);
  const readyCount = connectedSlots.filter((s) => s.ready).length;
  const plannedSteps = me.pendingMovePath.length;
  const plannedSprintCost = computeSprintStaminaCost(
    Math.max(0, plannedSteps - freeBonusSteps),
    me.movementMode,
    sprintMult,
  );
  const hasAnyPlan = plannedSteps > 0 || me.pendingStairTarget !== null || Boolean(me.pendingTransit);

  const timerBarColor = snapshot.timerPaused
    ? "bg-amber-400"
    : remainingMs <= 5_000
      ? "bg-red-500"
      : remainingMs <= 10_000
        ? "bg-amber-400"
        : "bg-emerald-500";

  const timerTextColor = snapshot.timerPaused
    ? "text-amber-300"
    : remainingMs <= 5_000
      ? "text-red-400"
      : remainingMs <= 10_000
        ? "text-amber-300"
        : "text-emerald-300";

  return (
    <div
      data-hud-zone="turn-control"
      className="fate-panel pointer-events-auto fixed right-3 bottom-3 z-30 flex w-[256px] flex-col gap-2 rounded-xl p-3 backdrop-blur-md"
    >
      {/* Turn & Movement Mode Row */}
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-mono font-bold tabular-nums text-[#f4ecd8]">
          T{snapshot.turnNumber} · {snapshot.dayPhase} {snapshot.clockText}
        </span>
        <span
          className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
            isCombat
              ? "border-red-400/50 bg-red-500/15 text-red-300"
              : "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
          }`}
        >
          {isCombat ? "COMBAT" : "EXPLORATION"}
        </span>
      </div>

      {/* Planned Move & Sprint Row */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px]">
        <div className="font-mono tabular-nums">
          {me.pendingTransit ? (
            <span className="font-bold text-indigo-300">{me.pendingTransit.mode} Queued</span>
          ) : me.pendingStairTarget ? (
            <span className="font-bold text-amber-300">Stairs Queued</span>
          ) : (
            <span className="text-[#c8d0de]">
              Move:{" "}
              <strong className={plannedSteps > normalBudget ? "text-amber-300" : "text-[#f4ecd8]"}>
                {plannedSteps}/{maxBudget}t
              </strong>
              {plannedSprintCost > 0 ? (
                <span className="ml-1 text-[10px] text-amber-300">(-{plannedSprintCost} Sta)</span>
              ) : null}
            </span>
          )}
          {hasAnyPlan ? (
            <button
              type="button"
              onClick={onClearPlan}
              className="ml-1.5 text-[10px] text-[#8f98a8] underline hover:text-white"
            >
              Clear
            </button>
          ) : null}
        </div>

        <button
          type="button"
          data-tutorial-target="sprint-btn"
          onClick={onToggleSprint}
          disabled={!canAffordAnySprint && !sprintEnabled}
          title={`Toggle Sprint [Shift]: up to ${affordableSprintBudget}t (${minSprintCost}–${MAX_SPRINT_STAMINA_COST} Stamina by distance)`}
          className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold tabular-nums transition ${
            sprintEnabled
              ? "border-amber-400 bg-amber-500/25 text-amber-200"
              : canAffordAnySprint
                ? "border-white/15 bg-black/35 text-[#9ba3b4] hover:border-amber-400/50 hover:text-amber-200"
                : "border-white/10 bg-black/20 text-[#596173] opacity-60"
          }`}
        >
          <span>{sprintEnabled ? `Sprint (${affordableSprintBudget}t)` : "Sprint"}</span>
          <kbd className="rounded border border-white/15 bg-black/45 px-1 font-mono text-[8px] text-[#cbd5e1]">
            Shift
          </kbd>
        </button>
      </div>

      {/* 30-Second Countdown Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold uppercase tracking-wider text-[#9ba3b4]">
            {snapshot.timerPaused ? "Clock Paused" : "Turn Clock"}
          </span>
          <span className={`font-mono text-sm font-bold tabular-nums ${timerTextColor}`}>
            {remainingSeconds}s
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full border border-white/10 bg-black/65">
          <div
            className={`h-full transition-all duration-100 ${timerBarColor}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Large READY Confirmation Button */}
      <button
        type="button"
        data-tutorial-target="ready-btn"
        onClick={onToggleReady}
        className={`flex w-full items-center justify-between rounded-lg border px-4 py-2 text-sm font-bold tracking-wide transition ${
          me.ready
            ? "border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-lg shadow-emerald-500/10 hover:bg-emerald-500/35"
            : "border-[#facc15]/80 bg-gradient-to-b from-[#d4af57] to-[#b48b32] text-[#0b0e14] shadow-lg shadow-[#c8aa6e]/20 hover:brightness-110"
        }`}
      >
        <span className="font-fate-serif">{me.ready ? "READY ✓" : "READY"}</span>
        <span
          className={`rounded px-2 py-0.5 font-mono text-[11px] tabular-nums ${
            me.ready ? "bg-emerald-950/60 text-emerald-300" : "bg-black/20 text-[#0b0e14]"
          }`}
        >
          {readyCount}/{connectedSlots.length} Ready
        </span>
      </button>
    </div>
  );
}
