import { useState } from "react";
import type { RoomSnapshot } from "@hgw/shared";

interface SleepSealsDebugTabProps {
  roomSnapshot: RoomSnapshot | null;
  roomPlayerId: string | null;
  onRefillSeals: (targetAll?: boolean) => void;
  onTriggerAntiCampingContract: (targetSlotIndex?: number) => void;
  onSimulateSleepAmbush: (targetSlotIndex?: number) => void;
  onTeleportChurch: () => void;
  onTeleportHotel: () => void;
  onToggleDayNight: () => void;
  onOpenContractsModal: () => void;
}

/**
 * DevPanel tab for Subphase 2.2.2 (Sleep System, Command Seals & Anti-Camping Contracts).
 * Gated behind VITE_ENABLE_DEBUG_TOOLS via DevPanel.
 */
export function SleepSealsDebugTab({
  roomSnapshot,
  roomPlayerId,
  onRefillSeals,
  onTriggerAntiCampingContract,
  onSimulateSleepAmbush,
  onTeleportChurch,
  onTeleportHotel,
  onToggleDayNight,
  onOpenContractsModal,
}: SleepSealsDebugTabProps) {
  const [selectedTargetSlot, setSelectedTargetSlot] = useState<number | "SELF">("SELF");

  if (!roomSnapshot) {
    return (
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3 text-xs">
        <div className="font-bold uppercase tracking-wider text-rose-300">
          Sleep &amp; Seals Debugger Offline
        </div>
        <p className="text-[#9ba3b4]">
          Connect to an online room and start an active match to test Nighttime Sleep (black
          screen), Command Seals, Sleep Ambush (2× damage), and Anti-Camping Contracts.
        </p>
      </div>
    );
  }

  const me = roomSnapshot.players.find((p) => p.playerId === roomPlayerId) ?? null;
  const overdriveTurns =
    me?.servantStatuses.find((s) => s.kind === "COMMAND_SEAL_OVERDRIVE")?.turnsRemaining ?? 0;
  const targetSlotArg = selectedTargetSlot === "SELF" ? undefined : selectedTargetSlot;
  const activeContracts = roomSnapshot.churchContracts.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-4 text-xs">
      {/* Live Status */}
      {me ? (
        <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#121722] p-3 font-mono text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-[#9ba3b4]">Command Seals:</span>
            <strong className="text-rose-300">{me.commandSeals} / 3+</strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9ba3b4]">Servant Overdrive:</span>
            <strong className={overdriveTurns > 0 ? "text-emerald-300" : "text-[#64748b]"}>
              {overdriveTurns > 0 ? `ACTIVE (+30% Stats · ${overdriveTurns}t)` : "OFF"}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9ba3b4]">Sleep State:</span>
            <strong className={me.isSleeping ? "text-indigo-300" : "text-[#94a3b8]"}>
              {me.isSleeping
                ? `ASLEEP (Heal Srv: ${me.sleepHealServant ? "ON" : "OFF"})`
                : "AWAKE"}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#9ba3b4]">No-PvP Combat Streak:</span>
            <strong className={me.campingTurns > 24 ? "text-rose-300" : "text-amber-300"}>
              {me.campingTurns} / 24 turns (&gt;24 triggers)
            </strong>
          </div>
        </div>
      ) : null}

      {/* Command Seals */}
      <div className="space-y-2 rounded-lg border border-rose-400/25 bg-[#1b1015] p-3">
        <div className="font-bold uppercase tracking-wider text-rose-300">
          Command Seals
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onRefillSeals(false)}
            className="rounded border border-rose-400/60 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-100 hover:bg-rose-500/35"
          >
            Refill 3 Seals (Self)
          </button>
          <button
            type="button"
            onClick={() => onRefillSeals(true)}
            className="rounded border border-rose-400/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25"
          >
            Refill 3 Seals (All)
          </button>
        </div>
        <div className="text-[10px] text-[#c7a9b3]">
          Use the crimson <strong>Seals</strong> button in the bottom HUD to cast Emergency
          Recharge (+50% Servant Mana), Tactical Teleport (10t), or Power Overdrive (+30% Stats
          3t).
        </div>
      </div>

      {/* Sleep & Ambush Simulation */}
      <div className="space-y-2 rounded-lg border border-indigo-400/30 bg-[#0e1222] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-indigo-300">
            Sleep &amp; Ambush Simulation
          </span>
          <span className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200">
            {roomSnapshot.dayPhase}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onTeleportHotel}
            className="rounded border border-indigo-400/50 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-bold text-indigo-100 hover:bg-indigo-500/30"
          >
            Jump to Nearest Hotel
          </button>
          <button
            type="button"
            onClick={onToggleDayNight}
            className="rounded border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-amber-500/30"
          >
            Toggle Day ↔ Night
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[10px] uppercase text-[#9ba3b4]">Target Slot:</span>
          <select
            value={selectedTargetSlot}
            onChange={(e) =>
              setSelectedTargetSlot(
                e.target.value === "SELF" ? "SELF" : Number(e.target.value),
              )
            }
            className="rounded border border-white/15 bg-black/50 px-2 py-0.5 text-[11px] text-[#f4ecd8]"
          >
            <option value="SELF">Self</option>
            {roomSnapshot.notebookEntries.map((entry) => (
              <option key={entry.slotIndex} value={entry.slotIndex}>
                Rival Slot #{entry.slotIndex}
                {entry.revealedMasterName ? ` (${entry.revealedMasterName})` : ""}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => onSimulateSleepAmbush(targetSlotArg)}
          className="w-full rounded border border-rose-400/60 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-100 hover:bg-rose-500/35"
        >
          Simulate Sleep Ambush (100% Hit · 2× Dmg + Wake)
        </button>
      </div>

      {/* Anti-Camping & Church Contracts */}
      <div className="space-y-2 rounded-lg border border-amber-400/30 bg-[#1a160e] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Church &amp; Anti-Camping Contracts
          </span>
          <span className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
            {activeContracts} Active
          </span>
        </div>
        <button
          type="button"
          onClick={() => onTriggerAntiCampingContract(targetSlotArg)}
          className="w-full rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-amber-500/35"
        >
          Trigger Anti-Camping Contract Now
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onTeleportChurch}
            className="rounded border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/30"
          >
            Jump to Church (S6)
          </button>
          <button
            type="button"
            onClick={onOpenContractsModal}
            className="rounded border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-[#f4ecd8] hover:bg-white/20"
          >
            Open Contracts Board
          </button>
        </div>
      </div>
    </div>
  );
}
