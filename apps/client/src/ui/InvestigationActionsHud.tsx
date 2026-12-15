import { useState } from "react";
import { createPortal } from "react-dom";
import {
  INSPECT_BOUNDED_BASE_PTS,
  computeInvestigatePeopleTarget,
  computeSearchFootprintsTarget,
  type DayPhase,
} from "@hgw/shared";
import { SkillIcon } from "./icons/SkillIconSuite.js";

interface InvestigationActionsHudProps {
  visible: boolean;
  isQueued: boolean;
  isInvestigateLifeQueued?: boolean;
  isInspectBoundedQueued?: boolean;
  isSearchFootprintsQueued?: boolean;
  dayPhase?: DayPhase;
  masterInt: number;
  notebookSpeed: number;
  investigationStreak: number;
  turnsSinceInvestigation: number;
  onToggleInvestigatePeople: () => void;
  onToggleInvestigateLife?: () => void;
  onToggleInspectBounded?: () => void;
  onToggleSearchFootprints?: () => void;
}

/**
 * Centered Investigation Action Row above BottomActionHud.
 * Renders circular action buttons matching the exact circular format of QuickDrawersHud (Map/Notebook).
 */
export function InvestigationActionsHud({
  visible,
  isQueued,
  isInvestigateLifeQueued = false,
  isInspectBoundedQueued = false,
  isSearchFootprintsQueued = false,
  dayPhase = "DAY",
  masterInt,
  notebookSpeed,
  investigationStreak,
  turnsSinceInvestigation,
  onToggleInvestigatePeople,
  onToggleInvestigateLife,
  onToggleInspectBounded,
  onToggleSearchFootprints,
}: InvestigationActionsHudProps) {
  const [hovered, setHovered] = useState<"PEOPLE" | "LIFE" | "BOUNDED" | "FOOTPRINTS" | null>(null);

  if (!visible) return null;

  const rollTarget = computeInvestigatePeopleTarget(masterInt, investigationStreak);
  const footprintsTarget = computeSearchFootprintsTarget(masterInt);
  const discoveryPts = Math.round(100 * notebookSpeed);
  const discoveryPct = Math.round(discoveryPts / 10);
  const turnsUntilReset = Math.max(1, 3 - turnsSinceInvestigation);

  const boundedPts = Math.round(INSPECT_BOUNDED_BASE_PTS * notebookSpeed);
  const boundedPct = Math.round(boundedPts / 10);

  return (
    <div className="pointer-events-auto flex items-center justify-center gap-3">
      {/* Investigate People [V] */}
      <div
        className="relative"
        onMouseEnter={() => setHovered("PEOPLE")}
        onMouseLeave={() => setHovered((prev) => (prev === "PEOPLE" ? null : prev))}
      >
        <button
          type="button"
          data-tutorial-target="inv-people-btn"
          onClick={onToggleInvestigatePeople}
          title="Investigate People [V]"
          className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur transition hover:scale-105 ${
            isQueued
              ? "border-emerald-400 bg-emerald-950/90 text-emerald-100 ring-2 ring-emerald-400/70"
              : "border-[#c8aa6e]/70 bg-[#0d1119]/90 text-[#f4ecd8] hover:border-[#facc15]"
          }`}
        >
          <SkillIcon iconId="inv_people" size={20} tone={isQueued ? "emerald" : "gold"} />
          <span className="mt-0.5 text-[7px] font-bold uppercase tracking-wider text-[#b8b09c]">
            People
          </span>
          <span className="absolute -bottom-1 -right-1 rounded border border-[#c8aa6e]/60 bg-[#0b0e14] px-1 font-mono text-[8px] font-bold text-[#f4ecd8]">
            V
          </span>
          {investigationStreak > 0 ? (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-bold text-white shadow">
              -{investigationStreak * 10}
            </span>
          ) : null}
        </button>

        {hovered === "PEOPLE" && typeof document !== "undefined"
          ? createPortal(
              <div className="pointer-events-none fixed bottom-44 left-1/2 z-[80] w-80 -translate-x-1/2 rounded-lg border border-[#c8aa6e]/55 bg-[#0e131d] p-3 text-left text-xs shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                  <span className="font-fate-serif text-sm font-bold text-[#f6eedc]">
                    Investigate People [V]
                  </span>
                  <span className="rounded border border-violet-400/40 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">
                    +{discoveryPts} pts ({discoveryPct}%)
                  </span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#ddd5c2]">
                  Evaluates all rival Masters in your current Line of Sight (base{" "}
                  <strong className="text-violet-300">100</strong> ×{" "}
                  <strong className="text-violet-300">{notebookSpeed}×</strong> Notebook Speed).
                </p>
                <div className="mt-2 space-y-1 rounded bg-black/40 px-2.5 py-1.5 font-mono text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-[#8f98a8]">Stealth Roll (1d100):</span>
                    <strong className={rollTarget > 0 ? "text-emerald-300" : "text-rose-400"}>
                      &lt; {rollTarget} (Streak -{investigationStreak * 10})
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8f98a8]">Streak Penalty Reset:</span>
                    <span className="text-amber-300">
                      {investigationStreak > 0
                        ? `${turnsUntilReset} idle turn(s)`
                        : "Ready (0 penalty)"}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-[10px] text-rose-300/90">
                  Failure sends &quot;You are being watched.&quot; and leaks +5% Master Intel to
                  rivals in LOS.
                </p>
              </div>,
              document.body,
            )
          : null}
      </div>

      {/* Investigate Life [L] */}
      {onToggleInvestigateLife ? (
        <div
          className="relative"
          onMouseEnter={() => setHovered("LIFE")}
          onMouseLeave={() => setHovered((prev) => (prev === "LIFE" ? null : prev))}
        >
          <button
            type="button"
            data-tutorial-target="inv-life-btn"
            onClick={onToggleInvestigateLife}
            title="Investigate Life [L]"
            className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur transition hover:scale-105 ${
              isInvestigateLifeQueued
                ? "border-amber-400 bg-amber-950/90 text-amber-100 ring-2 ring-amber-400/70"
                : "border-[#c8aa6e]/70 bg-[#0d1119]/90 text-[#f4ecd8] hover:border-amber-300"
            }`}
          >
            <SkillIcon
              iconId="inv_life"
              size={20}
              tone={isInvestigateLifeQueued ? "amber" : "gold"}
            />
            <span className="mt-0.5 text-[7px] font-bold uppercase tracking-wider text-[#b8b09c]">
              Life
            </span>
            <span className="absolute -bottom-1 -right-1 rounded border border-[#c8aa6e]/60 bg-[#0b0e14] px-1 font-mono text-[8px] font-bold text-[#f4ecd8]">
              L
            </span>
          </button>

          {hovered === "LIFE" && typeof document !== "undefined"
            ? createPortal(
                <div className="pointer-events-none fixed bottom-44 left-1/2 z-[80] w-80 -translate-x-1/2 rounded-lg border border-amber-400/55 bg-[#0e131d] p-3 text-left text-xs shadow-2xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="font-fate-serif text-sm font-bold text-[#f6eedc]">
                      Investigate Life [L]
                    </span>
                    <span className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                      Range 8 LOS
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#ddd5c2]">
                    Target any visible citizen (NPC or disguised rival) within Range 8 LOS to obtain
                    their full Civilian Dossier (same as the market item).
                  </p>
                  <div className="mt-2 space-y-1 rounded bg-black/40 px-2.5 py-1.5 font-mono text-[10px]">
                    <div className="flex justify-between">
                      <span className="text-[#8f98a8]">INT Check (1d100):</span>
                      <strong className={masterInt > 0 ? "text-emerald-300" : "text-rose-400"}>
                        &lt; {Math.round(masterInt)}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8f98a8]">On Failure:</span>
                      <span className="text-rose-300">Locked on target until next Day</span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] text-[#9ba3b4]">
                    You can also click any visible person directly on the map to attempt this.
                  </p>
                </div>,
                document.body,
              )
            : null}
        </div>
      ) : null}

      {/* Inspect Bounded Field [B] */}
      {onToggleInspectBounded ? (
        <div
          className="relative"
          onMouseEnter={() => setHovered("BOUNDED")}
          onMouseLeave={() => setHovered((prev) => (prev === "BOUNDED" ? null : prev))}
        >
          <button
            type="button"
            data-tutorial-target="inv-field-btn"
            onClick={onToggleInspectBounded}
            title="Inspect Bounded Field [B]"
            className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur transition hover:scale-105 ${
              isInspectBoundedQueued
                ? "border-cyan-400 bg-cyan-950/90 text-cyan-100 ring-2 ring-cyan-400/70"
                : "border-[#c8aa6e]/70 bg-[#0d1119]/90 text-[#f4ecd8] hover:border-cyan-300"
            }`}
          >
            <SkillIcon
              iconId="inv_field"
              size={20}
              tone={isInspectBoundedQueued ? "teal" : "gold"}
            />
            <span className="mt-0.5 text-[7px] font-bold uppercase tracking-wider text-[#b8b09c]">
              Field
            </span>
            <span className="absolute -bottom-1 -right-1 rounded border border-[#c8aa6e]/60 bg-[#0b0e14] px-1 font-mono text-[8px] font-bold text-[#f4ecd8]">
              B
            </span>
          </button>

          {hovered === "BOUNDED" && typeof document !== "undefined"
            ? createPortal(
                <div className="pointer-events-none fixed bottom-44 left-1/2 z-[80] w-80 -translate-x-1/2 rounded-lg border border-cyan-400/55 bg-[#0e131d] p-3 text-left text-xs shadow-2xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="font-fate-serif text-sm font-bold text-[#f6eedc]">
                      Inspect Bounded Field [B]
                    </span>
                    <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                      +{boundedPts} pts ({boundedPct}%)
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#ddd5c2]">
                    Master-only scan (Radius <strong className="text-cyan-300">3t</strong>) for
                    concealed Bounded Field auras (10-tile perimeter or closer around rival bases).
                  </p>
                  <div className="mt-2 space-y-1 rounded bg-black/40 px-2.5 py-1.5 font-mono text-[10px]">
                    <div className="flex justify-between">
                      <span className="text-[#8f98a8]">70% Milestone:</span>
                      <span className="text-emerald-300">Reveals Field + Brute Force</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8f98a8]">100% Milestone:</span>
                      <span className="text-amber-300">Unlocks Silent Breach (INT)</span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] text-[#9ba3b4]">
                    Scales with Notebook Speed ({notebookSpeed}×). No stealth penalty.
                  </p>
                </div>,
                document.body,
              )
            : null}
        </div>
      ) : null}

      {/* Search Footprints [F] (Nighttime Only) */}
      {onToggleSearchFootprints ? (
        <div
          className="relative"
          onMouseEnter={() => setHovered("FOOTPRINTS")}
          onMouseLeave={() => setHovered((prev) => (prev === "FOOTPRINTS" ? null : prev))}
        >
          <button
            type="button"
            data-tutorial-target="inv-tracks-btn"
            disabled={dayPhase !== "NIGHT"}
            onClick={onToggleSearchFootprints}
            title={
              dayPhase === "NIGHT"
                ? "Search Footprints [F]"
                : "Search Footprints [F] (Nighttime Only)"
            }
            className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur transition ${
              dayPhase !== "NIGHT"
                ? "cursor-not-allowed border-white/20 bg-[#0d1119]/75 text-[#64748b] opacity-65"
                : isSearchFootprintsQueued
                  ? "border-indigo-400 bg-indigo-950/90 text-indigo-100 ring-2 ring-indigo-400/70 hover:scale-105"
                  : "border-[#c8aa6e]/70 bg-[#0d1119]/90 text-[#f4ecd8] hover:scale-105 hover:border-indigo-300"
            }`}
          >
            <SkillIcon
              iconId="inv_tracks"
              size={20}
              tone={dayPhase !== "NIGHT" ? "slate" : isSearchFootprintsQueued ? "azure" : "gold"}
            />
            <span className="mt-0.5 text-[7px] font-bold uppercase tracking-wider text-[#b8b09c]">
              Tracks
            </span>
            <span className="absolute -bottom-1 -right-1 rounded border border-[#c8aa6e]/60 bg-[#0b0e14] px-1 font-mono text-[8px] font-bold text-[#f4ecd8]">
              F
            </span>
          </button>

          {hovered === "FOOTPRINTS" && typeof document !== "undefined"
            ? createPortal(
                <div className="pointer-events-none fixed bottom-44 left-1/2 z-[80] w-80 -translate-x-1/2 rounded-lg border border-indigo-400/55 bg-[#0e131d] p-3 text-left text-xs shadow-2xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="font-fate-serif text-sm font-bold text-[#f6eedc]">
                      Search Footprints [F]
                    </span>
                    <span className="rounded border border-indigo-400/40 bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200">
                      Nighttime Only
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#ddd5c2]">
                    Master-only tracking skill. On success, reveals color-coded directional
                    footprints left on tiles inside your LOS until next turn (cleared each Dawn).
                  </p>
                  <div className="mt-2 space-y-1 rounded bg-black/40 px-2.5 py-1.5 font-mono text-[10px]">
                    <div className="flex justify-between">
                      <span className="text-[#8f98a8]">Tracking Roll (1d100):</span>
                      <strong
                        className={footprintsTarget > 0 ? "text-emerald-300" : "text-rose-400"}
                      >
                        &lt; {footprintsTarget}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8f98a8]">Availability:</span>
                      <span className={dayPhase === "NIGHT" ? "text-emerald-300" : "text-rose-300"}>
                        {dayPhase === "NIGHT" ? "Available Now (Night)" : "Locked Until 18:00"}
                      </span>
                    </div>
                  </div>
                </div>,
                document.body,
              )
            : null}
        </div>
      ) : null}
    </div>
  );
}
