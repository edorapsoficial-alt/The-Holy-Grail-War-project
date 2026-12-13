import { useState } from "react";
import type {
  DeterministicReactionCheckMode,
  RoomSnapshot,
} from "@hgw/shared";

interface BoundedFieldDebugTabProps {
  roomSnapshot: RoomSnapshot | null;
  roomPlayerId: string | null;
  showBoundedScanRadius: boolean;
  onToggleBoundedScanRadius: (value: boolean) => void;
  onSetBoundedLevel: (
    level: 0 | 1 | 2 | 3 | 4,
    targetSlotIndex?: number,
    bruteForce?: boolean,
  ) => void;
  onGrantBoundedKits: () => void;
  onTeleportBaseEligible: () => void;
  onTriggerNightBaseRoll: () => void;
  onSetReactionCheckMode: (mode: DeterministicReactionCheckMode) => void;
  onSetNotebookProgress: (
    targetSlotIndex: number,
    progress: { masterPts?: number; servantPts?: number; basePts?: number },
  ) => void;
}

const REACTION_MODES: ReadonlyArray<{
  mode: DeterministicReactionCheckMode;
  label: string;
  hint: string;
}> = [
  { mode: "NORMAL", label: "Normal 1d100", hint: "roll < INT - Penalty" },
  { mode: "FORCE_PASS", label: "Force Pass", hint: "roll = 1 (Silent Breach)" },
  { mode: "FORCE_FAIL", label: "Force Fail", hint: "roll = 100 (Held)" },
];

/**
 * DevPanel tab for Subphase 2.2.1 (4-Level Bounded Fields, Concealed Doors, Breach & Brute Force).
 * Gated behind VITE_ENABLE_DEBUG_TOOLS via DevPanel.
 */
export function BoundedFieldDebugTab({
  roomSnapshot,
  roomPlayerId,
  showBoundedScanRadius,
  onToggleBoundedScanRadius,
  onSetBoundedLevel,
  onGrantBoundedKits,
  onTeleportBaseEligible,
  onTriggerNightBaseRoll,
  onSetReactionCheckMode,
  onSetNotebookProgress,
}: BoundedFieldDebugTabProps) {
  const [selectedTargetSlot, setSelectedTargetSlot] = useState<number | "SELF">("SELF");

  if (!roomSnapshot) {
    return (
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3 text-xs">
        <div className="font-bold uppercase tracking-wider text-cyan-300">
          Bounded Fields Debugger Offline
        </div>
        <p className="text-[#9ba3b4]">
          Connect to an online room and start an active match to test 4-level Bounded Fields,
          concealed doors, Inspect scanning, Brute Force, and Silent Breach.
        </p>
      </div>
    );
  }

  const me = roomSnapshot.players.find((p) => p.playerId === roomPlayerId) ?? null;
  const currentReactionMode: DeterministicReactionCheckMode =
    roomSnapshot.deterministicReactionCheck ?? "NORMAL";
  const targetSlotArg = selectedTargetSlot === "SELF" ? undefined : selectedTargetSlot;

  return (
    <div className="space-y-4 text-xs">
      {/* Navigation & Materials */}
      <div className="space-y-2 rounded-lg border border-cyan-400/25 bg-[#0f1722] p-3">
        <div className="font-bold uppercase tracking-wider text-cyan-300">
          Base Setup &amp; Kits
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onTeleportBaseEligible}
            className="rounded border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/25"
          >
            Teleport Inside Empty Building
          </button>
          <button
            type="button"
            onClick={onGrantBoundedKits}
            className="rounded border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/25"
          >
            Grant Lv2–4 Kits (+¥500)
          </button>
        </div>
        {me ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-black/40 px-2.5 py-1.5 font-mono text-[10px] text-[#cbd5e1]">
            <span>
              Kits: Lv2={me.boundedFieldKits.lv2} · Lv3={me.boundedFieldKits.lv3} · Lv4=
              {me.boundedFieldKits.lv4}
            </span>
            <span className="text-sky-300">Mode: {me.movementMode}</span>
            <span
              className={
                me.boundedRebuildCooldownTurns > 0 ? "text-rose-300 font-bold" : "text-[#94a3b8]"
              }
            >
              Rebuild CD: {me.boundedRebuildCooldownTurns}t
            </span>
            <span className="text-amber-300">¥{me.yen}</span>
          </div>
        ) : null}
        <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] text-cyan-200">
          <input
            type="checkbox"
            checked={showBoundedScanRadius}
            onChange={(e) => onToggleBoundedScanRadius(e.target.checked)}
          />
          Show 3t Inspect Scan Radius Around Master
        </label>
      </div>

      {/* Set Bounded Level (1-4) */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Set Bounded Level (1–4)
          </span>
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
        <div className="grid grid-cols-5 gap-1.5">
          {([1, 2, 3, 4] as const).map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => onSetBoundedLevel(lv, targetSlotArg)}
              className="rounded border border-cyan-400/40 bg-cyan-500/15 py-1.5 font-mono text-[11px] font-bold text-cyan-100 hover:bg-cyan-500/30"
            >
              Lv.{lv}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onSetBoundedLevel(0, targetSlotArg)}
            className="rounded border border-rose-400/40 bg-rose-500/15 py-1.5 font-mono text-[11px] font-bold text-rose-200 hover:bg-rose-500/30"
          >
            Clear
          </button>
        </div>
        <button
          type="button"
          onClick={() => onSetBoundedLevel(0, targetSlotArg, true)}
          className="w-full rounded border border-rose-400/50 bg-rose-950/50 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-900/60"
        >
          Brute Force Destroy (Sets 3t Rebuild Cooldown)
        </button>
        <div className="text-[10px] text-[#8f98a8]">
          HP Tiers: Lv1 200 · Lv2 400 · Lv3 800 · Lv4 1200 (+50% for Kayneth).
        </div>
      </div>

      {/* Nightfall Concealment Roll (1d100) */}
      <div className="space-y-2 rounded-lg border border-amber-400/30 bg-[#1a150e] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Nightfall Concealment Roll (1d100)
          </span>
          <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
            {currentReactionMode}
          </span>
        </div>
        <button
          type="button"
          onClick={onTriggerNightBaseRoll}
          className="w-full rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-amber-500/35"
        >
          Trigger Nightfall Base Roll (All Active Bases)
        </button>
        <div className="text-[10px] text-[#b8a98a]">
          1d100 &lt; Target to stay hidden: Lv1 &lt;80 · Lv2 &lt;65 · Lv3 &lt;50 · Lv4 &lt;35.
          Failed rolls alert players in that Sector (respects Force Pass / Force Fail below).
        </div>
      </div>

      {/* Force d100 Result (Pass/Fail) */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-violet-300">
            Force d100 Result (Breach &amp; Nightfall)
          </span>
          <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">
            {currentReactionMode}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {REACTION_MODES.map((entry) => {
            const active = currentReactionMode === entry.mode;
            return (
              <button
                key={entry.mode}
                type="button"
                onClick={() => onSetReactionCheckMode(entry.mode)}
                className={`rounded border px-2 py-1.5 text-left transition ${
                  active
                    ? "border-violet-400 bg-violet-500/20 text-violet-100"
                    : "border-white/10 bg-black/35 text-[#9ba3b4] hover:border-white/25 hover:text-white"
                }`}
              >
                <div className="text-[11px] font-bold">{entry.label}</div>
                <div className="text-[9px] opacity-80">{entry.hint}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Set Base Notebook % (0/70/100) */}
      <div className="space-y-2 rounded-lg border border-emerald-400/25 bg-[#101815] p-3">
        <div className="font-bold uppercase tracking-wider text-emerald-300">
          Set Base Notebook % (0 / 70 / 100)
        </div>
        {roomSnapshot.notebookEntries.length === 0 ? (
          <p className="text-[11px] text-[#8f98a8]">
            Join with a 2nd browser tab to control per-rival Base Notebook % (0% Concealed / 70%
            Reveal / 100% Silent Breach).
          </p>
        ) : (
          <div className="space-y-2.5">
            {roomSnapshot.notebookEntries.map((entry) => (
              <div
                key={entry.slotIndex}
                className="space-y-1.5 rounded border border-white/10 bg-black/35 p-2"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-bold text-[#f4ecd8]">
                    Rival Slot #{entry.slotIndex}
                    {entry.revealedMasterName ? ` (${entry.revealedMasterName})` : ""}
                  </span>
                  <span className="text-emerald-300">
                    {Math.round(entry.basePts / 10)}% ({entry.basePts}/1000)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={50}
                  value={entry.basePts}
                  onChange={(e) =>
                    onSetNotebookProgress(entry.slotIndex, {
                      basePts: Number(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-400"
                />
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  {[
                    { pts: 0, label: "0% Concealed" },
                    { pts: 700, label: "70% Reveal" },
                    { pts: 1000, label: "100% Breach" },
                  ].map((preset) => (
                    <button
                      key={preset.pts}
                      type="button"
                      onClick={() =>
                        onSetNotebookProgress(entry.slotIndex, { basePts: preset.pts })
                      }
                      className="rounded border border-emerald-400/35 bg-emerald-500/15 py-1 font-semibold text-emerald-100 hover:bg-emerald-500/30"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Visible Bounded Fields */}
      <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
          Visible Bounded Fields ({roomSnapshot.visibleBoundedFields.length}) · Sealed Doors (
          {roomSnapshot.sealedDoorTiles.length})
        </div>
        {roomSnapshot.visibleBoundedFields.length === 0 ? (
          <div className="text-[11px] text-[#8f98a8]">
            None revealed to your client yet (&lt;70% rival bases remain hidden).
          </div>
        ) : (
          <div className="space-y-1 font-mono text-[10px]">
            {roomSnapshot.visibleBoundedFields.map((bf) => (
              <div
                key={bf.publicFieldId}
                className="flex items-center justify-between rounded bg-black/40 px-2 py-1"
              >
                <span className={bf.isOwn ? "text-cyan-300" : "text-violet-300"}>
                  {bf.isOwn ? "OWN" : `RIVAL #${bf.ownerSlotIndex ?? "?"}`} · {bf.buildingId} · Lv.
                  {bf.level}
                </span>
                <span className="text-emerald-300">
                  {bf.hp}/{bf.hpMax} HP
                  {bf.breachedBySelf ? " [BREACHED]" : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
