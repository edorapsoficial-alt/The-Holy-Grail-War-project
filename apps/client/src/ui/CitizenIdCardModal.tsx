import { useMemo, useState } from "react";
import {
  getCivilianAppearance,
  type CivilianProfile,
  type InspectedCitizenDossier,
} from "@hgw/shared";

interface CitizenIdCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  ownCivilianProfile?: CivilianProfile;
  ownAppearanceId?: string;
  inspectedDossiers: InspectedCitizenDossier[];
  markedDossierEntityIds?: string[];
  onToggleMarkDossier?: (publicEntityId: string, marked: boolean) => void;
}

type IdCardTab = "MY_ID" | "DOSSIERS";

/**
 * Fuyuki City Citizen Registry & Field Dossier Binder:
 * - Tab 1: Player's own cover Civilian ID Card (non-shopkeeper citizen identity).
 * - Tab 2: Collected Citizen Dossiers gathered via "Investigate Person".
 */
export function CitizenIdCardModal({
  isOpen,
  onClose,
  ownCivilianProfile,
  ownAppearanceId,
  inspectedDossiers,
  markedDossierEntityIds = [],
  onToggleMarkDossier,
}: CitizenIdCardModalProps) {
  const [activeTab, setActiveTab] = useState<IdCardTab>("MY_ID");
  const [searchQuery, setSearchQuery] = useState("");

  const ownAppearance = useMemo(() => {
    const id = ownCivilianProfile?.appearanceId ?? ownAppearanceId;
    return id ? getCivilianAppearance(id) : null;
  }, [ownCivilianProfile?.appearanceId, ownAppearanceId]);

  const filteredDossiers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = [...inspectedDossiers].reverse();
    if (!q) return list;
    return list.filter(
      (d) =>
        d.fullName.toLowerCase().includes(q) ||
        d.job.toLowerCase().includes(q) ||
        d.homeSectorName.toLowerCase().includes(q) ||
        d.birthplace.toLowerCase().includes(q) ||
        `s0${d.homeSectorId}`.includes(q),
    );
  }, [inspectedDossiers, searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="fate-panel fate-corner-ornament flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl text-[#f4ecd8] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-black/30 px-6 py-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#c8aa6e]">
              Fuyuki Municipal Administration
            </div>
            <h2 className="font-fate-serif text-xl font-bold text-[#facc15]">
              Citizen Registry &amp; Field Dossiers
            </h2>
            <p className="text-[11px] text-[#9ba3b4]">
              Cover civilian identity papers and field dossiers gathered via Investigate Person or
              Investigate Life.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#c8aa6e]/35 bg-black/35 px-3 py-1 text-xs font-bold text-[#e7dec8] transition hover:border-[#facc15] hover:bg-white/10"
          >
            Close [Esc]
          </button>
        </div>
        <div className="fate-gold-divider" />

        {/* Tabs */}
        <div className="flex border-b border-white/10 bg-[#10141e]/90 px-6 pt-2.5">
          <button
            type="button"
            onClick={() => setActiveTab("MY_ID")}
            className={`border-b-2 px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
              activeTab === "MY_ID"
                ? "border-[#facc15] text-[#facc15]"
                : "border-transparent text-[#8f98a8] hover:text-[#e7dec8]"
            }`}
          >
            My Citizen ID Card
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("DOSSIERS")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
              activeTab === "DOSSIERS"
                ? "border-sky-400 text-sky-300"
                : "border-transparent text-[#8f98a8] hover:text-[#e7dec8]"
            }`}
          >
            <span>
              Collected Dossiers (<span className="tabular-nums">{inspectedDossiers.length}</span>)
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 text-xs">
          {activeTab === "MY_ID" ? (
            ownCivilianProfile ? (
              <div className="fate-corner-ornament mx-auto max-w-2xl rounded-xl border border-[#c8aa6e]/55 bg-gradient-to-br from-[#161c29] via-[#111622] to-[#0b0f17] p-5 shadow-xl">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#c8aa6e]/20 pb-4">
                  <div className="flex items-center gap-4">
                    {/* Embossed Civilian Portrait Swatch */}
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-lg border-2 border-[#c8aa6e]/55 bg-[#0b0e14] shadow-inner">
                      <span
                        className="h-5 w-5 rounded-full border border-white/40"
                        style={{
                          backgroundColor: ownAppearance
                            ? `#${ownAppearance.hairColor.toString(16).padStart(6, "0")}`
                            : "#94a3b8",
                        }}
                      />
                      <span
                        className="mt-1 h-6 w-9 rounded-t-md border border-white/25"
                        style={{
                          backgroundColor: ownAppearance
                            ? `#${ownAppearance.coatColor.toString(16).padStart(6, "0")}`
                            : "#475569",
                        }}
                      />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#c8aa6e]">
                        Fuyuki Municipal Identification
                      </div>
                      <h3 className="mt-0.5 font-fate-serif text-xl font-bold text-white">
                        {ownCivilianProfile.fullName}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#a7b0c2]">
                        <span>
                          Disguise:{" "}
                          <strong className="text-amber-200">
                            {ownAppearance ? ownAppearance.label : "Standard Civilian"}
                          </strong>
                        </span>
                        {ownAppearance ? (
                          <span className="font-mono text-[10px] text-[#7f8899]">
                            ({ownAppearance.id})
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    Private Citizen (Non-Shopkeeper)
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-white/10 bg-black/35 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                      Age &amp; Birthplace
                    </div>
                    <div className="mt-1 font-semibold tabular-nums text-[#f4ecd8]">
                      {ownCivilianProfile.age} yrs · {ownCivilianProfile.birthplace}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/35 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                      Home Sector
                    </div>
                    <div className="mt-1 font-semibold tabular-nums text-sky-200">
                      S0{ownCivilianProfile.homeSectorId}: {ownCivilianProfile.homeSectorName}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/35 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                      Occupation
                    </div>
                    <div className="mt-1 font-semibold text-amber-200">
                      {ownCivilianProfile.job}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-black/35 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                      Hobby
                    </div>
                    <div className="mt-1 font-semibold text-[#f4ecd8]">
                      {ownCivilianProfile.hobby}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="rounded-lg border border-white/10 bg-black/35 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8f98a8]">
                      Brief Description
                    </div>
                    <p className="mt-1 leading-relaxed text-[#d7cfbc]">
                      {ownCivilianProfile.bio}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-white/10 bg-[#121722] p-6 text-center text-[#9ba3b4]">
                Start an online match to receive your assigned Fuyuki City cover Citizen ID Card.
              </div>
            )
          ) : (
            <div className="space-y-3">
              {/* Tracked Targets Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/25 bg-[#0e131e] px-3.5 py-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-amber-200">
                  Tracked Targets: {markedDossierEntityIds.length} / 2
                </span>
                <span className="text-[11px] text-[#9ba3b4]">
                  Use <strong className="text-[#f4ecd8]">Tracks [F]</strong> anytime to scan 15
                  tiles for footprints of marked targets.
                </span>
              </div>

              {inspectedDossiers.length > 0 ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter dossiers by name, job, birthplace, or sector..."
                    className="w-full rounded-lg border border-white/15 bg-[#090c12] px-3 py-1.5 text-xs text-[#f4ecd8] placeholder-[#64748b] focus:border-sky-400 focus:outline-none"
                  />
                </div>
              ) : null}

              {filteredDossiers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/15 bg-[#111622] p-6 text-center text-[#9ba3b4]">
                  {inspectedDossiers.length === 0
                    ? 'No citizen dossiers collected yet. Use Investigate Life [L] (or click any visible person) or purchase "Investigate Person" (¥110) at the Black Market or Informant Bar.'
                    : "No collected dossiers match your search filter."}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {filteredDossiers.map((dossier) => {
                    const app = dossier.appearanceId
                      ? getCivilianAppearance(dossier.appearanceId)
                      : null;
                    const markIndex = markedDossierEntityIds.indexOf(dossier.publicEntityId);
                    const isMarked = markIndex !== -1;
                    const isMaxReached = !isMarked && markedDossierEntityIds.length >= 2;
                    return (
                      <div
                        key={`${dossier.publicEntityId}-${dossier.inspectedAtTurn}`}
                        className={`rounded-xl border p-4 shadow ${
                          markIndex === 0
                            ? "border-amber-400/55 bg-[#151821]"
                            : markIndex === 1
                              ? "border-cyan-400/55 bg-[#101924]"
                              : "border-sky-400/30 bg-[#111723]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                          <div className="flex items-center gap-3">
                            {app ? (
                              <span
                                title={app.label}
                                className="inline-block h-7 w-7 shrink-0 rounded-full border border-white/35"
                                style={{
                                  backgroundColor: `#${app.coatColor.toString(16).padStart(6, "0")}`,
                                }}
                              />
                            ) : null}
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-fate-serif text-sm font-bold text-white">
                                  {dossier.fullName}
                                </span>
                                <span className="font-mono text-[10px] tabular-nums text-[#8f98a8]">
                                  Age {dossier.age} · {dossier.birthplace}
                                </span>
                              </div>
                              <div className="text-[11px] text-amber-200">{dossier.job}</div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {dossier.isShopkeeper ? (
                              <span className="rounded border border-amber-400/60 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                                Shopkeeper{dossier.shopkeeperOf ? `: ${dossier.shopkeeperOf}` : ""}
                              </span>
                            ) : (
                              <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[#cbd5e1]">
                                Citizen
                              </span>
                            )}
                            <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] tabular-nums text-sky-300">
                              T{dossier.inspectedAtTurn} · S0{dossier.sectorId}
                            </span>
                            {isMarked ? (
                              <button
                                type="button"
                                onClick={() => onToggleMarkDossier?.(dossier.publicEntityId, false)}
                                className={`rounded border px-2 py-0.5 text-[10px] font-bold transition ${
                                  markIndex === 0
                                    ? "border-amber-400/75 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35"
                                    : "border-cyan-400/75 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/35"
                                }`}
                              >
                                {markIndex === 0 ? "★ Tracked (#1)" : "★ Tracked (#2)"}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isMaxReached || !onToggleMarkDossier}
                                title={
                                  isMaxReached
                                    ? "Unmark a target first (max 2)"
                                    : "Mark target footprints for Tracks [F]"
                                }
                                onClick={() => onToggleMarkDossier?.(dossier.publicEntityId, true)}
                                className={`rounded border px-2 py-0.5 text-[10px] font-bold transition ${
                                  isMaxReached || !onToggleMarkDossier
                                    ? "cursor-not-allowed border-white/10 bg-white/5 text-[#64748b]"
                                    : "border-sky-400/45 bg-sky-500/15 text-sky-200 hover:border-sky-300 hover:bg-sky-500/30"
                                }`}
                              >
                                Track Footprints
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
                          <div>
                            <span className="text-[#8f98a8]">Home District:</span>{" "}
                            <strong className="tabular-nums text-[#f4ecd8]">
                              S0{dossier.homeSectorId}: {dossier.homeSectorName}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#8f98a8]">Hobby:</span>{" "}
                            <strong className="text-[#f4ecd8]">{dossier.hobby}</strong>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-[#8f98a8]">Description:</span>{" "}
                            <span className="text-[#d7cfbc]">{dossier.bio}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
