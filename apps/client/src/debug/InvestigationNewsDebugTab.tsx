import type { DeterministicReactionCheckMode, RoomSnapshot } from "@hgw/shared";

interface InvestigationNewsDebugTabProps {
  roomSnapshot: RoomSnapshot | null;
  onSetReactionCheckMode: (mode: DeterministicReactionCheckMode) => void;
  onKillNearbyNpc: () => void;
  onPublishNewspaperNow: () => void;
  onTeleportNewspaperStand: () => void;
  onToggleDayNight: () => void;
  onAdvanceDay: () => void;
  onOpenNewspaper: () => void;
  onSpawnFootprintTrails: () => void;
}

/**
 * DevPanel tab for Subphase 2.3.1 (1d100 Investigation, Search Footprints,
 * Identify Servant, Night NPCs, Permanent NPC Deaths & Newspaper Stands).
 * Gated behind VITE_ENABLE_DEBUG_TOOLS via DevPanel.
 */
export function InvestigationNewsDebugTab({
  roomSnapshot,
  onSetReactionCheckMode,
  onKillNearbyNpc,
  onPublishNewspaperNow,
  onTeleportNewspaperStand,
  onToggleDayNight,
  onAdvanceDay,
  onOpenNewspaper,
  onSpawnFootprintTrails,
}: InvestigationNewsDebugTabProps) {
  if (!roomSnapshot) {
    return (
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3 text-xs">
        <div className="font-bold uppercase tracking-wider text-violet-300">
          Investigation &amp; Press Debugger Offline
        </div>
        <p className="text-[#9ba3b4]">
          Connect to an online room and start a match to test 1d100 Investigation, Search
          Footprints, Identify Servant, Night NPC density, Permanent NPC Deaths, and Daily
          Newspapers.
        </p>
      </div>
    );
  }

  const checkMode = roomSnapshot.deterministicReactionCheck;
  const editionsCount = roomSnapshot.newspapers?.length ?? 0;
  const pendingCount = roomSnapshot.pendingObituariesCount ?? 0;

  return (
    <div className="space-y-4 text-xs">
      {/* Live State Summary */}
      <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#121722] p-3 font-mono text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Current Phase:</span>
          <strong
            className={roomSnapshot.dayPhase === "NIGHT" ? "text-indigo-300" : "text-amber-300"}
          >
            {roomSnapshot.dayPhase} (Day {roomSnapshot.day} · {roomSnapshot.clockText})
          </strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Active Street NPCs:</span>
          <strong className="text-emerald-300">{roomSnapshot.totalNpcCount}</strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Pending Obituaries:</span>
          <strong className="text-amber-300">{pendingCount}</strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Published Editions:</span>
          <strong className="text-sky-300">{editionsCount}</strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Footprints Visible in LOS:</span>
          <strong className="text-indigo-300">
            {roomSnapshot.visibleFootprints?.length ?? 0} marks (
            {roomSnapshot.footprintsVisionActive ? "Revealed" : "Hidden"})
          </strong>
        </div>
      </div>

      {/* Force d100 Result */}
      <div className="space-y-2 rounded-lg border border-violet-400/25 bg-[#120e1e] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-violet-300">
            Force 1d100 Result (Investigation / Identify / Footprints)
          </span>
          <span className="font-mono text-[10px] text-violet-200">{checkMode}</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(["NORMAL", "FORCE_PASS", "FORCE_FAIL"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onSetReactionCheckMode(mode)}
              className={`rounded border px-2 py-1 text-[10px] font-bold transition ${
                checkMode === mode
                  ? "border-violet-400 bg-violet-500/25 text-violet-100"
                  : "border-white/15 bg-black/40 text-[#9ba3b4] hover:text-white"
              }`}
            >
              {mode === "NORMAL" ? "Normal RNG" : mode === "FORCE_PASS" ? "Force Pass" : "Force Fail"}
            </button>
          ))}
        </div>
      </div>

      {/* Permanent NPC Death & Newspaper Stands */}
      <div className="space-y-2 rounded-lg border border-amber-400/30 bg-[#1a150e] p-3">
        <div className="font-bold uppercase tracking-wider text-amber-300">
          Permanent NPC Deaths &amp; Newspaper Stands
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onKillNearbyNpc}
            className="rounded border border-rose-400/60 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-100 hover:bg-rose-500/35"
          >
            Kill Nearby NPC
          </button>
          <button
            type="button"
            onClick={onPublishNewspaperNow}
            className="rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-amber-500/35"
          >
            Publish Daily Newspaper Now
          </button>
          <button
            type="button"
            onClick={onTeleportNewspaperStand}
            className="rounded border border-sky-400/50 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-100 hover:bg-sky-500/30"
          >
            Jump to Nearest Stand
          </button>
          <button
            type="button"
            onClick={onOpenNewspaper}
            className="rounded border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-[#f4ecd8] hover:bg-white/20"
          >
            Open Newspaper Modal
          </button>
          <button
            type="button"
            onClick={onSpawnFootprintTrails}
            className="col-span-2 rounded border border-indigo-400/60 bg-indigo-500/20 px-2.5 py-1.5 text-[11px] font-bold text-indigo-100 hover:bg-indigo-500/35"
          >
            Spawn 3 Colored Footprint Trails Around Master &amp; Reveal
          </button>
        </div>
      </div>

      {/* Day / Night & Daily Cycle */}
      <div className="space-y-2 rounded-lg border border-indigo-400/30 bg-[#0e1222] p-3">
        <div className="font-bold uppercase tracking-wider text-indigo-300">
          Day/Night Cycle &amp; Global +5% Progress
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleDayNight}
            className="rounded border border-indigo-400/50 bg-indigo-500/20 px-2.5 py-1.5 text-[11px] font-bold text-indigo-100 hover:bg-indigo-500/35"
          >
            Toggle Day ↔ Night
          </button>
          <button
            type="button"
            onClick={onAdvanceDay}
            className="rounded border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/35"
          >
            Advance Day (+5% &amp; Press)
          </button>
        </div>
      </div>
    </div>
  );
}
