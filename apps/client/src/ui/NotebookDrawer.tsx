import { useState } from "react";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeIdentifyServantTarget,
  computeMasterDerived,
  getMasterRank,
  getServantRank,
  type ClientNotebookEntry,
} from "@hgw/shared";
import { SemanticTagBadge, SemanticText } from "./SemanticText.js";

interface NotebookDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  entries: ClientNotebookEntry[];
  masterInt?: number;
  onIdentifyServant?: (slotIndex: number) => void;
}

function ProgressRow({
  label,
  points,
  barColor,
  milestones,
  ticks = [],
}: {
  label: string;
  points: number;
  barColor: string;
  milestones: string;
  ticks?: number[];
}) {
  const pct = Math.round((Math.max(0, Math.min(1000, points)) / 1000) * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px]">
        <span className="font-bold uppercase tracking-wider text-[#cbd5e1]">{label}</span>
        <span className="font-mono tabular-nums text-[#9ba3b4]">
          <strong className="text-[#f4ecd8]">{pct}%</strong> ({points}/1000) · {milestones}
        </span>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-black/65">
        <div
          className={`h-full transition-all duration-200 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
        {ticks.map((tick) => (
          <span
            key={tick}
            title={`${tick}% milestone`}
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#f4ecd8]/30"
            style={{ left: `${tick}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Investigation Notebook MVP (Subphase 1.4.2):
 * Displays each rival team's 0-1000 Master, Servant (Hidden/Class/Revealed), and Base bars,
 * plus the full Servant kit once unlocked at 100%.
 */
export function NotebookDrawer({
  isOpen,
  onClose,
  entries,
  masterInt = 50,
  onIdentifyServant,
}: NotebookDrawerProps) {
  const [expandedInspect, setExpandedInspect] = useState<{
    slotIndex: number;
    kind: "servant" | "master";
  } | null>(null);
  const [dossierTab, setDossierTab] = useState<"ALL" | "REVEALED" | "UNIDENTIFIED">("ALL");

  if (!isOpen) return null;

  const revealedCount = entries.filter(
    (e) => e.servantVisualState === "REVEALED" || Boolean(e.revealedMasterId),
  ).length;
  const unidentifiedCount = entries.length - revealedCount;
  const visibleEntries = entries.filter((e) => {
    if (dossierTab === "REVEALED") {
      return e.servantVisualState === "REVEALED" || Boolean(e.revealedMasterId);
    }
    if (dossierTab === "UNIDENTIFIED") {
      return e.servantVisualState !== "REVEALED" && !e.revealedMasterId;
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-sm">
      <div className="fate-panel fate-corner-ornament flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl shadow-2xl">
        {/* Grimoire Header */}
        <div className="bg-black/30 px-6 pt-5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-300">
                Illuminated Field Grimoire · Hotkey [N]
              </span>
              <h2 className="mt-0.5 font-fate-serif text-2xl font-bold tracking-wide text-[#faf2e4]">
                Investigation Notebook <span className="tabular-nums text-base text-[#c8aa6e]">(0 – 1000 pts)</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#c8aa6e]/35 bg-black/40 px-3 py-1 text-xs font-bold text-[#e7dec8] transition hover:border-[#facc15] hover:bg-white/10"
            >
              Close [N]
            </button>
          </div>
          <div className="fate-gold-divider mt-3" />

          {/* Grimoire Dossier Filter Tabs */}
          {entries.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              {(
                [
                  { id: "ALL", label: "All Rivals", count: entries.length },
                  { id: "REVEALED", label: "Identified", count: revealedCount },
                  { id: "UNIDENTIFIED", label: "Shadow / Partial", count: unidentifiedCount },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDossierTab(tab.id)}
                  className={`rounded-lg border px-3 py-1 font-bold uppercase tracking-wider transition ${
                    dossierTab === tab.id
                      ? "border-[#c8aa6e]/80 bg-[#c8aa6e]/20 text-[#facc15]"
                      : "border-white/10 bg-black/30 text-[#9ba3b4] hover:border-white/25 hover:text-[#e7dec8]"
                  }`}
                >
                  {tab.label}{" "}
                  <span className="ml-1 font-mono tabular-nums text-[10px] opacity-85">
                    ({tab.count})
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-black/35 p-5 text-xs text-[#9ba3b4]">
              No rival Masters connected in this match yet. Join with a 2nd browser tab to track
              rivals and progressive Servant reveals.
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-black/30 p-5 text-center text-xs text-[#9ba3b4]">
              No rival dossiers in this grimoire tab yet.
            </div>
          ) : (
            <div className="space-y-3.5">
              {visibleEntries.map((entry) => {
              const revealedServant = entry.revealedServantId
                ? FATE_ZERO_SERVANTS.find((s) => s.id === entry.revealedServantId)
                : null;
              const revealedMaster = entry.revealedMasterId
                ? FATE_ZERO_MASTERS.find((m) => m.id === entry.revealedMasterId)
                : null;
              const isServantExpanded =
                expandedInspect?.slotIndex === entry.slotIndex &&
                expandedInspect.kind === "servant";
              const isMasterExpanded =
                expandedInspect?.slotIndex === entry.slotIndex &&
                expandedInspect.kind === "master";

              const stageBadgeClass =
                entry.servantVisualState === "REVEALED"
                  ? "border-[#facc15]/60 bg-[#facc15]/15 text-[#facc15]"
                  : entry.servantVisualState === "CLASS"
                    ? "border-sky-400/50 bg-sky-500/15 text-sky-300"
                    : "border-white/15 bg-white/5 text-[#94a3b8]";

              return (
                <div
                  key={entry.slotIndex}
                  className="space-y-3 rounded-lg border border-white/10 bg-[#11151f] p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-fate-serif text-base font-bold text-[#f4ecd8]">
                          {entry.revealedMasterName
                            ? entry.revealedMasterName
                            : `Unidentified Master #${entry.slotIndex}`}
                        </span>
                        {entry.revealedMasterArchetype ? (
                          <span className="rounded border border-[#c8aa6e]/40 bg-[#c8aa6e]/10 px-2 py-0.5 text-[10px] font-semibold text-[#c8aa6e]">
                            {entry.revealedMasterArchetype}
                          </span>
                        ) : null}
                        {entry.masterHighlighted ? (
                          <span className="rounded border border-amber-400/60 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            LOS Highlighted
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#9ba3b4]">
                        Servant:{" "}
                        {entry.servantVisualState === "REVEALED" ? (
                          <strong className="text-[#facc15]">
                            {entry.revealedServantName} ({entry.revealedServantClass})
                          </strong>
                        ) : entry.servantVisualState === "CLASS" ? (
                          <strong className="text-sky-300">
                            {entry.revealedServantClass} Class (True Name Unknown)
                          </strong>
                        ) : (
                          <span className="text-[#64748b]">Hidden Shadow Silhouette</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${stageBadgeClass}`}
                      >
                        {entry.servantVisualState}
                      </span>
                      {revealedMaster ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedInspect(
                              isMasterExpanded
                                ? null
                                : { slotIndex: entry.slotIndex, kind: "master" },
                            )
                          }
                          className="rounded border border-[#c8aa6e]/50 bg-[#c8aa6e]/15 px-2.5 py-1 text-[11px] font-bold text-[#c8aa6e] hover:bg-[#c8aa6e]/25"
                        >
                          {isMasterExpanded ? "Hide Master Kit" : "Inspect Master Kit"}
                        </button>
                      ) : null}
                      {revealedServant ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedInspect(
                              isServantExpanded
                                ? null
                                : { slotIndex: entry.slotIndex, kind: "servant" },
                            )
                          }
                          className="rounded border border-[#facc15]/50 bg-[#facc15]/15 px-2.5 py-1 text-[11px] font-bold text-[#facc15] hover:bg-[#facc15]/25"
                        >
                          {isServantExpanded ? "Hide Servant Kit" : "Inspect Servant Kit"}
                        </button>
                      ) : entry.servantPts >= 500 && onIdentifyServant ? (
                        (() => {
                          const identTarget = computeIdentifyServantTarget(
                            masterInt,
                            Math.floor(entry.servantPts / 10),
                          );
                          const disabled =
                            Boolean(entry.identifyAttemptedToday) || identTarget <= 0;
                          return (
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => onIdentifyServant(entry.slotIndex)}
                              title="Allowed once per Servant per Day (resets at Dawn)"
                              className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                                disabled
                                  ? "cursor-not-allowed border-white/15 bg-black/40 text-[#64748b]"
                                  : "border-sky-400/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/35"
                              }`}
                            >
                              {entry.identifyAttemptedToday
                                ? "Identify Used Today (Next Dawn)"
                                : `Identify Servant (1/day · < ${identTarget})`}
                            </button>
                          );
                        })()
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-white/10 pt-2.5">
                    <ProgressRow
                      label="Master"
                      points={entry.masterPts}
                      barColor="bg-violet-500"
                      milestones="50% Range · 75% Archetype · 100% True Name & Highlight"
                      ticks={[50, 75]}
                    />
                    <ProgressRow
                      label="Servant"
                      points={entry.servantPts}
                      barColor="bg-sky-500"
                      milestones="20% Class · 50% Identify · 100% Full Reveal"
                      ticks={[20, 50]}
                    />
                    <ProgressRow
                      label="Base"
                      points={entry.basePts}
                      barColor="bg-emerald-500"
                      ticks={[70]}
                      milestones={
                        entry.basePts >= 1000
                          ? "100% — Silent Breach Ready"
                          : entry.basePts >= 700
                            ? "70% Revealed — Brute Force"
                            : "Concealed (<70%)"
                      }
                    />
                    {entry.basePts >= 700 ? (
                      entry.revealedBaseActive &&
                      entry.revealedBaseHp !== undefined &&
                      entry.revealedBaseHpMax !== undefined ? (
                        (() => {
                          const hpPct = Math.max(
                            0,
                            Math.min(
                              100,
                              Math.round(
                                (entry.revealedBaseHp / Math.max(1, entry.revealedBaseHpMax)) * 100,
                              ),
                            ),
                          );
                          const hpBarClass =
                            hpPct > 50
                              ? "bg-emerald-400"
                              : hpPct > 25
                                ? "bg-amber-400"
                                : "bg-rose-500";
                          return (
                            <div className="mt-1 space-y-1 rounded border border-emerald-400/35 bg-emerald-950/25 px-2.5 py-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                                <span className="font-bold uppercase tracking-wider text-emerald-300">
                                  Barrier Integrity · Lv.{entry.revealedBaseLevel ?? "?"} (Sector 0
                                  {entry.revealedBaseSectorId ?? "?"})
                                </span>
                                <span className="font-mono font-bold text-[#f4ecd8]">
                                  {entry.revealedBaseHp} / {entry.revealedBaseHpMax} HP ({hpPct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                                <div
                                  className={`h-full transition-all duration-200 ${hpBarClass}`}
                                  style={{ width: `${hpPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()
                      ) : entry.revealedBaseActive === false ? (
                        <div className="mt-1 rounded border border-white/10 bg-black/30 px-2.5 py-1 text-[10px] text-[#94a3b8]">
                          Barrier Status: Destroyed or No Active Bounded Field
                        </div>
                      ) : null
                    ) : null}
                  </div>

                  {isMasterExpanded && revealedMaster ? (
                    <div className="space-y-3 rounded-lg border border-[#c8aa6e]/40 bg-[#0b0e14] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#c8aa6e]">
                          {revealedMaster.title} · {revealedMaster.role}
                        </span>
                        {(() => {
                          const derived = computeMasterDerived(
                            revealedMaster.stats,
                            revealedMaster.passiveFlags,
                          );
                          return (
                            <span className="font-mono text-[10px] text-[#9ba3b4]">
                              HP {derived.hpMax} · Mana {derived.manaMax} · Stamina{" "}
                              {derived.staminaMax} · Notebook {derived.notebookSpeed}x
                            </span>
                          );
                        })()}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px] sm:grid-cols-6">
                        {(["str", "agi", "mc", "end", "int", "aim"] as const).map((k) => (
                          <div key={k} className="rounded border border-white/10 bg-[#121722] py-1">
                            <div className="uppercase text-[#7e8799]">{k}</div>
                            <div className="font-bold text-[#c8aa6e]">
                              {getMasterRank(revealedMaster.stats[k])} (
                              {revealedMaster.stats[k]})
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2">
                        {[revealedMaster.passive, ...revealedMaster.skills].map((skill) => (
                          <div
                            key={skill.slot}
                            className="rounded border border-white/10 bg-[#11151f] p-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-bold text-[#f4ecd8]">
                                {skill.slot === "PASSIVE" ? "Passive: " : `[${skill.slot}] `}
                                {skill.name}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {skill.tags.map((t, idx) => (
                                  <SemanticTagBadge key={`${t}-${idx}`} tag={t} />
                                ))}
                              </div>
                            </div>
                            <div className="mt-1 text-[10px] text-[#8f98a8]">
                              Range: {skill.range} · Cost: {skill.cost} · CD: {skill.cooldown}
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#d7cfbc]">
                              <SemanticText text={skill.description} />
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {isServantExpanded && revealedServant ? (
                    <div className="space-y-3 rounded-lg border border-[#facc15]/30 bg-[#0b0e14] p-3">
                      <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px] sm:grid-cols-6">
                        {(["str", "end", "agi", "mana", "lck", "aim"] as const).map((k) => (
                          <div key={k} className="rounded border border-white/10 bg-[#121722] py-1">
                            <div className="uppercase text-[#7e8799]">{k}</div>
                            <div className="font-bold text-[#facc15]">
                              {getServantRank(revealedServant.stats[k])} (
                              {revealedServant.stats[k]})
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2">
                        {[
                          revealedServant.passive,
                          ...revealedServant.skills,
                          revealedServant.noblePhantasm,
                        ].map((skill) => (
                          <div
                            key={skill.slot}
                            className="rounded border border-white/10 bg-[#11151f] p-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-bold text-[#f4ecd8]">
                                {skill.slot === "NP" ? "NP: " : ""}
                                {skill.name}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {skill.tags.map((t, idx) => (
                                  <SemanticTagBadge key={`${t}-${idx}`} tag={t} />
                                ))}
                              </div>
                            </div>
                            <div className="mt-1 text-[10px] text-[#8f98a8]">
                              Range: {skill.range} · Cost: {skill.cost} · CD: {skill.cooldown}
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#d7cfbc]">
                              <SemanticText text={skill.description} />
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
