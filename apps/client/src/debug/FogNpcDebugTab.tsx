import { useMemo, useState } from "react";
import { getCivilianAppearance, type RoomSnapshot } from "@hgw/shared";

interface FogNpcDebugTabProps {
  snapshot: RoomSnapshot | null;
  playerId: string | null;
  rawLastSnapshotJson: string | null;
  showChatRadii: boolean;
  onToggleChatRadii: (enabled: boolean) => void;
  onOpenLobby: () => void;
  onSetGmHighlight: (enabled: boolean) => void;
  onSetNotebookProgress: (
    targetSlotIndex: number,
    progress: { masterPts?: number; servantPts?: number; basePts?: number },
  ) => void;
  showNpcRouteOverlay: boolean;
  onToggleNpcRouteOverlay: (enabled: boolean) => void;
  onInspectNpcRoute: (npcId: string | null) => void;
  onFastForwardNpcs: (turns?: number) => void;
  onSpawnNpcCluster?: (count?: number) => void;
}

/**
 * DevPanel tab for Subphases 1.4.1 & 1.4.2 providing:
 * - GM Highlight toggle (exposes Players vs NPCs on canvas when authorized)
 * - Draw Chat Radii (3t Speech / 2t Whisper) overlay toggle
 * - Notebook % Sliders per Rival (0% Hidden / 25% Class / 100% Servant + Master presets)
 * - Raw Client JSON Packet Inspector verifying zero early leakage
 */
export function FogNpcDebugTab({
  snapshot,
  playerId,
  rawLastSnapshotJson,
  showChatRadii,
  onToggleChatRadii,
  onOpenLobby,
  onSetGmHighlight,
  onSetNotebookProgress,
  showNpcRouteOverlay,
  onToggleNpcRouteOverlay,
  onInspectNpcRoute,
  onFastForwardNpcs,
  onSpawnNpcCluster,
}: FogNpcDebugTabProps) {
  const [copied, setCopied] = useState(false);
  const [npcSearch, setNpcSearch] = useState("");

  const me = useMemo(() => {
    if (!snapshot || !playerId) return null;
    return snapshot.players.find((p) => p.playerId === playerId) ?? null;
  }, [snapshot, playerId]);

  const myAppearance = useMemo(
    () => (me ? getCivilianAppearance(me.appearanceId) : null),
    [me],
  );
  const debugToolsEnabled = import.meta.env.VITE_ENABLE_DEBUG_TOOLS === "true";
  const [localSensePreviewActive, setLocalSensePreviewActive] = useState(false);

  const filteredNpcs = useMemo(() => {
    const catalog = snapshot?.debugNpcCatalog ?? [];
    const q = npcSearch.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (npc) =>
        npc.fullName.toLowerCase().includes(q) ||
        npc.job.toLowerCase().includes(q) ||
        npc.npcId.toLowerCase().includes(q) ||
        npc.citizenId.toLowerCase().includes(q) ||
        `s0${npc.homeSectorId}`.includes(q) ||
        (npc.shopkeeperOf?.toLowerCase().includes(q) ?? false),
    );
  }, [snapshot?.debugNpcCatalog, npcSearch]);

  const auditResult = useMemo(() => {
    if (!snapshot) return null;
    const leakedRivalInPlayers = snapshot.players.some((p) => p.playerId !== playerId);
    const leakedInCivilians = snapshot.visibleCivilians.some((civ) => {
      const keys = Object.keys(civ);
      return (
        keys.includes("playerId") ||
        keys.includes("displayName") ||
        keys.includes("masterId") ||
        keys.includes("servantId") ||
        keys.includes("isNpc")
      );
    });
    const leakedInServants = snapshot.visibleServants.some((srv) => {
      if (srv.visualState === "HIDDEN") {
        return Boolean(srv.servantClass || srv.servantId || srv.trueName);
      }
      if (srv.visualState === "CLASS") {
        return Boolean(srv.servantId || srv.trueName);
      }
      return false;
    });
    const leakedInBounded = (snapshot.visibleBoundedFields ?? []).some((bf) => {
      const keys = Object.keys(bf);
      if (keys.includes("ownerPlayerId")) return true;
      if (!bf.isOwn && bf.ownerSlotIndex !== undefined) {
        const entry = snapshot.notebookEntries.find((e) => e.slotIndex === bf.ownerSlotIndex);
        if (!entry || entry.basePts < 700) return true;
      }
      return false;
    });
    return {
      clean:
        !leakedRivalInPlayers &&
        !leakedInCivilians &&
        !leakedInServants &&
        !leakedInBounded,
      leakedRivalInPlayers,
      leakedInCivilians,
      leakedInServants,
      leakedInBounded,
    };
  }, [snapshot, playerId]);

  if (!snapshot) {
    return (
      <div className="space-y-3 rounded-lg border border-white/10 bg-[#121722] p-3 text-xs">
        <div className="font-bold uppercase tracking-wider text-amber-300">
          NPCs & Fog Inspector Offline
        </div>
        <p className="text-[#9ba3b4]">
          Connect to an online room and start a match to inspect the 20 sector NPCs, progressive
          Servant states (Hidden/Class/Servant), Notebook sliders, and Chat radii.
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

  const copyJson = () => {
    if (!rawLastSnapshotJson) return;
    void navigator.clipboard?.writeText(rawLastSnapshotJson);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Population & Disguise Summary */}
      <div className="space-y-2 rounded-lg border border-teal-400/25 bg-[#0f1a1d] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-teal-300">
            Population, Servants & Disguise
          </span>
          <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-[#e7dec8]">
            {snapshot.status}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
          <div className="rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">Sector NPCs:</span>{" "}
            <strong className="text-emerald-300">{snapshot.totalNpcCount}</strong>
          </div>
          <div className="rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">Civs / Srv LOS:</span>{" "}
            <strong className="text-sky-300">
              {snapshot.visibleCivilians.length} / {snapshot.visibleServants.length}
            </strong>
          </div>
          <div className="col-span-2 flex items-center justify-between rounded bg-black/35 px-2 py-1.5">
            <div>
              <span className="text-[#7e8799]">Your Disguise:</span>{" "}
              <strong className="text-amber-300">
                {myAppearance ? `${myAppearance.label} (${myAppearance.id})` : "—"}
              </strong>
            </div>
            {myAppearance ? (
              <span
                className="inline-block h-3.5 w-3.5 rounded-full border border-white/40"
                style={{
                  backgroundColor: `#${myAppearance.coatColor.toString(16).padStart(6, "0")}`,
                }}
              />
            ) : null}
          </div>
          {debugToolsEnabled ? (
            <>
              <div className="rounded bg-black/35 px-2 py-1.5">
                <span className="text-[#7e8799]">Marked Dossiers:</span>{" "}
                <strong className="text-amber-300">
                  {me?.markedDossierEntityIds?.length ?? 0}/2
                </strong>
              </div>
              <div className="rounded bg-black/35 px-2 py-1.5">
                <span className="text-[#7e8799]">Sense Magic CD:</span>{" "}
                <strong
                  className={
                    (me?.senseMagicCooldownTurns ?? 0) > 0 ? "text-rose-300" : "text-emerald-300"
                  }
                >
                  {(me?.senseMagicCooldownTurns ?? 0) > 0
                    ? `${me?.senseMagicCooldownTurns}t`
                    : "Ready"}
                </strong>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Sense Magic & Dossier Tracking Status (Debug-Gated) */}
      {debugToolsEnabled ? (
        <div className="space-y-2 rounded-lg border border-amber-400/25 bg-[#1b160d] p-3">
          <div className="flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-amber-300">
              Sense Magic &amp; Tracking Preview
            </span>
            <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
              {snapshot.senseMagicPulse ? "Pulse Active" : "Idle"}
            </span>
          </div>
          <div className="rounded bg-black/35 px-2.5 py-1.5 font-mono text-[10px] text-[#d7cfbc]">
            {snapshot.senseMagicPulse ? (
              <div className="space-y-0.5">
                <div>
                  Last Pulse: <strong className="text-cyan-300">T{snapshot.senseMagicPulse.turnNumber}</strong> · Range{" "}
                  <strong>{snapshot.senseMagicPulse.range}t</strong> · Origin (
                  {snapshot.senseMagicPulse.origin.x},{snapshot.senseMagicPulse.origin.y},L
                  {snapshot.senseMagicPulse.origin.z})
                </div>
                <div>
                  Detected: <strong className="text-amber-300">{snapshot.senseMagicPulse.detectedCount}</strong> · Faint:{" "}
                  <strong className="text-violet-300">{snapshot.senseMagicPulse.weakSignatureCount}</strong> · Pings:{" "}
                  <strong>{snapshot.senseMagicPulse.pings.length}</strong>
                </div>
              </div>
            ) : (
              <div>No server Sense Magic pulse recorded yet. Cast Sense Magic [L] (10 Mana, 10t, 3t CD) or inspect status below.</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLocalSensePreviewActive((prev) => !prev)}
            className={`w-full rounded-lg border px-3 py-1.5 font-semibold transition ${
              localSensePreviewActive
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                : "border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
          >
            {localSensePreviewActive
              ? "Hide Tech-Vision Sense Magic Spec Preview"
              : "Preview Sense Magic Wave Rules (Local)"}
          </button>
          {localSensePreviewActive ? (
            <div className="relative overflow-hidden rounded border border-cyan-400/40 bg-[#07111a] p-2.5 text-[10px] text-cyan-100">
              <div className="flex items-center justify-between font-mono">
                <span>Origin Pulse: 10t Radius · 10 Mana · 3t CD</span>
                <span className="text-emerald-300">1d100 &lt; MC</span>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 font-mono text-[9px]">
                <div className="rounded bg-cyan-500/15 px-2 py-1 text-center text-cyan-200">
                  LOS Hit: 2t Zone
                </div>
                <div className="rounded bg-violet-500/15 px-2 py-1 text-center text-violet-200">
                  No-LOS Hit: 4t Zone
                </div>
                <div className="rounded bg-amber-500/15 px-2 py-1 text-center text-amber-200">
                  Ryuunosuke: No Ping
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Overlays: GM Highlight & Chat Radii (3t / 2t) */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
          Canvas Debug Overlays
        </div>

        <button
          type="button"
          onClick={() => onToggleChatRadii(!showChatRadii)}
          className={`w-full rounded-lg border px-3 py-1.5 font-semibold transition ${
            showChatRadii
              ? "border-purple-400 bg-purple-500/20 text-purple-200 hover:bg-purple-500/30"
              : "border-white/15 bg-black/30 text-[#cbd5e1] hover:border-purple-400/50"
          }`}
        >
          {showChatRadii
            ? "Draw Chat Radii (3t / 2t): ON"
            : "Draw Chat Radii (3t / 2t): OFF"}
        </button>

        <button
          type="button"
          onClick={() => onSetGmHighlight(!snapshot.gmHighlightEnabled)}
          className={`w-full rounded-lg border px-3 py-1.5 font-bold transition ${
            snapshot.gmHighlightEnabled
              ? "border-red-400 bg-red-500/20 text-red-200 hover:bg-red-500/30"
              : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
          }`}
        >
          {snapshot.gmHighlightEnabled
            ? "GM Highlight (Players vs NPCs): ON"
            : "GM Highlight (Players vs NPCs): OFF"}
        </button>
      </div>

      {/* Phase 2.5: Inspect NPC Profile & Daily Route (180 Citizens) */}
      <div className="space-y-2.5 rounded-lg border border-cyan-400/30 bg-[#0d1720] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wider text-cyan-300">
            Inspect NPC Profile &amp; Daily Route
          </span>
          <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
            {(snapshot.debugNpcCatalog ?? []).length} Citizens
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onFastForwardNpcs(24)}
            className="flex-1 rounded-lg border border-amber-400/55 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 transition hover:bg-amber-500/25"
          >
            Fast-Forward 24h Routine
          </button>
          {onSpawnNpcCluster ? (
            <button
              type="button"
              onClick={() => onSpawnNpcCluster(5)}
              className="flex-1 rounded-lg border border-emerald-400/55 bg-emerald-500/15 px-3 py-1.5 font-bold text-emerald-200 transition hover:bg-emerald-500/25"
            >
              Spawn Target Civilian NPC Cluster
            </button>
          ) : null}
          {snapshot.debugNpcRouteOverlay ? (
            <button
              type="button"
              onClick={() => onInspectNpcRoute(null)}
              className="rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 font-semibold text-[#cbd5e1] hover:bg-white/10"
            >
              Clear
            </button>
          ) : null}
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-[#e7dec8]">
          <input
            type="checkbox"
            checked={showNpcRouteOverlay}
            onChange={(e) => onToggleNpcRouteOverlay(e.target.checked)}
            className="accent-cyan-400"
          />
          <span>Draw NPC Multi-District Path (3-4 Sectors)</span>
        </label>

        <input
          type="text"
          value={npcSearch}
          onChange={(e) => setNpcSearch(e.target.value)}
          placeholder="Search 180 citizens by name, job, S01..S09, or shop..."
          className="w-full rounded border border-white/15 bg-black/40 px-2.5 py-1.5 text-[11px] text-[#f4ecd8] placeholder-[#64748b] focus:border-cyan-400 focus:outline-none"
        />

        <div className="max-h-40 space-y-1 overflow-y-auto rounded border border-white/10 bg-black/35 p-1.5">
          {filteredNpcs.length === 0 ? (
            <div className="px-2 py-2 text-center text-[11px] text-[#7e8799]">
              {(snapshot.debugNpcCatalog ?? []).length === 0
                ? "NPC catalog loads once the match is active."
                : "No citizens match your search."}
            </div>
          ) : (
            filteredNpcs.map((npc) => {
              const isSelected = snapshot.debugNpcRouteOverlay?.npcId === npc.npcId;
              return (
                <button
                  key={npc.npcId}
                  type="button"
                  onClick={() => onInspectNpcRoute(isSelected ? null : npc.npcId)}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[11px] transition ${
                    isSelected
                      ? "border border-cyan-400/60 bg-cyan-500/20 text-cyan-100"
                      : "hover:bg-white/5 text-[#d7cfbc]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate font-semibold">
                      <span className="truncate">{npc.fullName}</span>
                      <span className="rounded bg-white/10 px-1 font-mono text-[9px] text-sky-300">
                        S0{npc.homeSectorId}
                      </span>
                      {npc.shopkeeperOf ? (
                        <span className="rounded bg-amber-500/20 px-1 text-[9px] font-bold text-amber-200">
                          {npc.shopkeeperOf}
                        </span>
                      ) : null}
                    </div>
                    <div className="truncate text-[10px] text-[#8f98a8]">{npc.job}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                      npc.alive
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {npc.alive ? "Alive" : "Dead"}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {snapshot.debugNpcRouteOverlay ? (
          <div className="space-y-2 rounded border border-cyan-400/35 bg-black/45 p-2.5 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-1 border-b border-white/10 pb-1.5">
              <div>
                <div className="font-bold text-cyan-200">
                  {snapshot.debugNpcRouteOverlay.fullName}{" "}
                  <span className="font-mono text-[10px] text-[#8f98a8]">
                    ({snapshot.debugNpcRouteOverlay.citizenId})
                  </span>
                </div>
                <div className="text-[10px] text-[#a7b0c2]">
                  {snapshot.debugNpcRouteOverlay.profile.job} · Age{" "}
                  {snapshot.debugNpcRouteOverlay.profile.age} ·{" "}
                  {snapshot.debugNpcRouteOverlay.profile.birthplace}
                </div>
              </div>
              {snapshot.debugNpcRouteOverlay.shopkeeperOf ? (
                <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                  Shopkeeper: {snapshot.debugNpcRouteOverlay.shopkeeperOf}
                </span>
              ) : null}
            </div>

            <div className="text-[10px] text-[#cbd5e1]">
              <span className="text-[#8f98a8]">Sectors Visited:</span>{" "}
              <strong className="font-mono text-sky-300">
                {snapshot.debugNpcRouteOverlay.sectorsVisited.map((s) => `S0${s}`).join(" → ")}
              </strong>
            </div>

            <div className="max-h-40 space-y-1 overflow-y-auto pr-1 font-mono text-[10px]">
              {snapshot.debugNpcRouteOverlay.waypoints.map((wp, idx) => (
                <div
                  key={`${wp.turn}-${wp.sectorId}-${idx}`}
                  className="flex items-start justify-between gap-2 rounded bg-white/5 px-2 py-1"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-cyan-300">#{idx + 1}</span>{" "}
                    <span className="text-amber-300">T{wp.turn}</span>{" "}
                    <span className="text-sky-200">
                      S0{wp.sectorId} ({wp.pos.x},{wp.pos.y})
                    </span>
                    <div className="font-sans text-[10px] text-[#d7cfbc]">{wp.activity}</div>
                  </div>
                  {wp.usesTransit ? (
                    <span className="shrink-0 rounded bg-indigo-500/25 px-1 py-0.5 text-[9px] font-bold text-indigo-200">
                      Transit
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Notebook % Sliders per Rival Player */}
      <div className="space-y-2.5 rounded-lg border border-violet-400/30 bg-[#121322] p-3">
        <div className="font-bold uppercase tracking-wider text-violet-300">
          Notebook % Sliders per Rival
        </div>

        {snapshot.notebookEntries.length === 0 ? (
          <div className="rounded bg-black/30 px-2.5 py-2 text-[11px] text-[#7e8799]">
            Start an online match with 2+ tabs to test per-client Hidden / Class / Servant sliders.
          </div>
        ) : (
          snapshot.notebookEntries.map((entry) => (
            <div
              key={entry.slotIndex}
              className="space-y-2 rounded border border-white/10 bg-black/30 p-2.5"
            >
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="font-bold text-[#f4ecd8]">
                  Rival Slot #{entry.slotIndex}
                  {entry.revealedMasterName ? ` (${entry.revealedMasterName})` : ""}
                </span>
                <span className="text-sky-300">{entry.servantVisualState}</span>
              </div>

              {/* Servant 0-1000 Slider */}
              <label className="block space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#9ba3b4]">Servant Bar (Hidden → Class → Servant)</span>
                  <span className="font-mono font-bold text-sky-300">
                    {Math.round(entry.servantPts / 10)}% ({entry.servantPts})
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={50}
                  value={entry.servantPts}
                  onChange={(e) =>
                    onSetNotebookProgress(entry.slotIndex, {
                      servantPts: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-400"
                />
                <div className="grid grid-cols-3 gap-1 pt-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => onSetNotebookProgress(entry.slotIndex, { servantPts: 0 })}
                    className="rounded border border-white/15 bg-black/40 py-0.5 text-[#cbd5e1] hover:bg-white/10"
                  >
                    0% Hidden
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetNotebookProgress(entry.slotIndex, { servantPts: 250 })}
                    className="rounded border border-sky-400/40 bg-sky-500/15 py-0.5 text-sky-200 hover:bg-sky-500/25"
                  >
                    25% Class
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetNotebookProgress(entry.slotIndex, { servantPts: 1000 })}
                    className="rounded border border-[#facc15]/50 bg-[#facc15]/15 py-0.5 text-[#facc15] hover:bg-[#facc15]/25"
                  >
                    100% Servant
                  </button>
                </div>
              </label>

              {/* Master 0-1000 Slider */}
              <label className="block space-y-1 border-t border-white/10 pt-2">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#9ba3b4]">Master Bar (Name / Arch / Highlight)</span>
                  <span className="font-mono font-bold text-violet-300">
                    {Math.round(entry.masterPts / 10)}% ({entry.masterPts})
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={50}
                  value={entry.masterPts}
                  onChange={(e) =>
                    onSetNotebookProgress(entry.slotIndex, {
                      masterPts: Number(e.target.value),
                    })
                  }
                  className="w-full accent-violet-400"
                />
                <div className="grid grid-cols-4 gap-1 pt-0.5 text-[10px]">
                  {[0, 500, 750, 1000].map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      onClick={() =>
                        onSetNotebookProgress(entry.slotIndex, { masterPts: pts })
                      }
                      className="rounded border border-violet-400/30 bg-violet-500/10 py-0.5 text-violet-200 hover:bg-violet-500/25"
                    >
                      {pts / 10}%
                    </button>
                  ))}
                </div>
              </label>

              {/* Base 0-1000 Slider */}
              <label className="block space-y-1 border-t border-white/10 pt-2">
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#9ba3b4]">Base Bar (Concealed → 70% Reveal → 100% Breach)</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {Math.round(entry.basePts / 10)}% ({entry.basePts})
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
                <div className="grid grid-cols-3 gap-1 pt-0.5 text-[10px]">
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
                      className="rounded border border-emerald-400/30 bg-emerald-500/10 py-0.5 text-emerald-200 hover:bg-emerald-500/25"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </label>
            </div>
          ))
        )}
      </div>

      {/* Inspect Raw Client JSON Packet */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[#d7cfbc]">
            Inspect Raw Client JSON Packet
          </span>
          <button
            type="button"
            onClick={copyJson}
            disabled={!rawLastSnapshotJson}
            className="rounded border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-white/10 disabled:opacity-40"
          >
            {copied ? "Copied!" : "Copy JSON"}
          </button>
        </div>

        {auditResult ? (
          <div
            className={`rounded border px-2.5 py-1.5 text-[11px] ${
              snapshot.gmHighlightEnabled
                ? "border-amber-400/40 bg-amber-500/10 text-amber-200"
                : auditResult.clean
                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                  : "border-red-400/40 bg-red-500/10 text-red-200"
            }`}
          >
            {snapshot.gmHighlightEnabled
              ? "GM Highlight is ON: `debugGmEntities` is attached for debugging. Toggle GM Highlight OFF to audit strict Fog of Knowledge packets."
              : auditResult.clean
                ? "Anti-Cheat Verified: 0 leaked rival `playerId`, `masterId`, or premature `servantId`/`servantClass` fields."
                : "Leak detected in client snapshot!"}
          </div>
        ) : null}

        <pre className="max-h-56 overflow-auto rounded border border-white/10 bg-black/50 p-2 font-mono text-[10px] leading-relaxed text-[#cbd5e1]">
          {rawLastSnapshotJson ?? "Waiting for ROOM_SNAPSHOT packet..."}
        </pre>
      </div>
    </div>
  );
}
