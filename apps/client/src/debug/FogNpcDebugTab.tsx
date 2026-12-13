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
}: FogNpcDebugTabProps) {
  const [copied, setCopied] = useState(false);

  const me = useMemo(() => {
    if (!snapshot || !playerId) return null;
    return snapshot.players.find((p) => p.playerId === playerId) ?? null;
  }, [snapshot, playerId]);

  const myAppearance = useMemo(
    () => (me ? getCivilianAppearance(me.appearanceId) : null),
    [me],
  );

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
        </div>
      </div>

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
