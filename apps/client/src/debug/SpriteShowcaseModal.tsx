import { useEffect, useMemo, useRef, useState } from "react";
import {
  ALL_HANDCRAFTED_CITIZENS,
  CIVILIAN_APPEARANCES,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  type ServantVisualState,
} from "@hgw/shared";
import type {
  RenderServantStandeeOptions,
  ServantPose,
} from "../renderer/servantSprites.js";
import {
  CIVILIAN_CANVAS_HEIGHT,
  CIVILIAN_CANVAS_WIDTH,
  getCitizenVisualProfile,
  renderCivilianStandeeCanvas,
  type CivilianPose,
} from "../renderer/civilianSprites.js";

const SERVANT_CANVAS_WIDTH = 512;
const SERVANT_CANVAS_HEIGHT = 640;

type RenderServantStandeeFn = (
  canvasOrCtx: HTMLCanvasElement | CanvasRenderingContext2D,
  opts: RenderServantStandeeOptions,
) => void;

export type SpriteShowcaseTab = "SERVANTS" | "CITIZENS";

export interface SpriteShowcaseModalProps {
  isOpen: boolean;
  initialTab?: SpriteShowcaseTab;
  onClose: () => void;
}

interface CitizenOrMasterListItem {
  key: string;
  kind: "CITIZEN" | "MASTER_DISGUISE";
  displayName: string;
  subtitle: string;
  citizenId?: string;
  masterId?: string;
  appearanceId?: string;
  job?: string;
  isShopkeeper: boolean;
  shopkeeperOf?: (typeof ALL_HANDCRAFTED_CITIZENS)[number]["shopkeeperOf"];
}

export function SpriteShowcaseModal({
  isOpen,
  initialTab = "SERVANTS",
  onClose,
}: SpriteShowcaseModalProps) {
  const [activeTab, setActiveTab] = useState<SpriteShowcaseTab>(initialTab);

  // Tab 1: Servants state
  const [selectedServantId, setSelectedServantId] = useState<string>("artoria");
  const [visualState, setVisualState] = useState<ServantVisualState>("REVEALED");
  const [servantPose, setServantPose] = useState<ServantPose>("idle");
  const [invisibleAir, setInvisibleAir] = useState(false);
  const [goldenArmor, setGoldenArmor] = useState(true);
  const [spiritForm, setSpiritForm] = useState(false);
  const [servantRenderer, setServantRenderer] = useState<RenderServantStandeeFn | null>(null);

  // Tab 2: Citizens & Master Disguises state
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "SHOPKEEPERS" | "MASTERS">("ALL");
  const [selectedEntityKey, setSelectedEntityKey] = useState<string>("citizen:s01_01");
  const [civilianPose, setCivilianPose] = useState<CivilianPose>("idle");
  const [masterAppearanceOffset, setMasterAppearanceOffset] = useState(0);

  const servantCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const civilianCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const flashStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || servantRenderer) return;
    let cancelled = false;
    void import("../renderer/servantSprites.js").then((mod) => {
      if (!cancelled) {
        setServantRenderer(() => mod.renderServantStandeeCanvas);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, servantRenderer]);

  const allEntities = useMemo<CitizenOrMasterListItem[]>(() => {
    const masters: CitizenOrMasterListItem[] = FATE_ZERO_MASTERS.map((m, idx) => ({
      key: `master:${m.id}`,
      kind: "MASTER_DISGUISE",
      displayName: m.canonName,
      subtitle: `Master Disguise (${m.title})`,
      masterId: m.id,
      appearanceId:
        CIVILIAN_APPEARANCES[(idx + masterAppearanceOffset) % CIVILIAN_APPEARANCES.length].id,
      job: m.role,
      isShopkeeper: false,
    }));

    const citizens: CitizenOrMasterListItem[] = ALL_HANDCRAFTED_CITIZENS.map((c) => ({
      key: `citizen:${c.id}`,
      kind: "CITIZEN",
      displayName: c.name,
      subtitle: c.shopkeeperOf
        ? `Shopkeeper (${c.shopkeeperOf}) • S${c.homeSectorId}`
        : `${c.job} • S${c.homeSectorId}`,
      citizenId: c.id,
      job: c.job,
      isShopkeeper: Boolean(c.shopkeeperOf),
      shopkeeperOf: c.shopkeeperOf,
    }));

    return [...masters, ...citizens];
  }, [masterAppearanceOffset]);

  const filteredEntities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntities.filter((item) => {
      if (categoryFilter === "SHOPKEEPERS" && !item.isShopkeeper) return false;
      if (categoryFilter === "MASTERS" && item.kind !== "MASTER_DISGUISE") return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.citizenId ?? "").toLowerCase().includes(q) ||
        (item.masterId ?? "").toLowerCase().includes(q)
      );
    });
  }, [allEntities, categoryFilter, searchQuery]);

  const selectedEntity = useMemo(
    () => allEntities.find((e) => e.key === selectedEntityKey) ?? allEntities[0],
    [allEntities, selectedEntityKey],
  );

  const selectedCitizenProfile = useMemo(() => {
    if (!selectedEntity) return getCitizenVisualProfile({});
    return getCitizenVisualProfile({
      citizenId: selectedEntity.citizenId,
      masterId: selectedEntity.masterId,
      appearanceId: selectedEntity.appearanceId,
      job: selectedEntity.job,
      isShopkeeper: selectedEntity.isShopkeeper,
      shopkeeperOf: selectedEntity.shopkeeperOf,
      isPlayerDisguise: selectedEntity.kind === "MASTER_DISGUISE",
    });
  }, [selectedEntity]);

  const selectedServantDef = useMemo(
    () => FATE_ZERO_SERVANTS.find((s) => s.id === selectedServantId) ?? FATE_ZERO_SERVANTS[0],
    [selectedServantId],
  );

  // Live 60 FPS Canvas animation loop
  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;

    const tick = (now: number) => {
      const animPhase = (now % 1600) / 1600;

      if (activeTab === "SERVANTS" && servantCanvasRef.current && servantRenderer && selectedServantDef) {
        servantRenderer(servantCanvasRef.current, {
          servantId: selectedServantDef.id,
          servantClass: selectedServantDef.servantClass,
          visualState,
          pose: servantPose,
          animPhase,
          toggles: {
            invisibleAir,
            goldenArmor,
            spiritForm,
          },
          topLabel:
            visualState === "HIDDEN"
              ? "Unknown Servant"
              : visualState === "CLASS"
                ? selectedServantDef.servantClass
                : selectedServantDef.trueName,
        });
      }

      if (activeTab === "CITIZENS" && civilianCanvasRef.current && selectedEntity) {
        let boutiqueSwapFlash = 0;
        if (flashStartRef.current !== null) {
          const elapsed = now - flashStartRef.current;
          if (elapsed < 850) {
            boutiqueSwapFlash = 1 - elapsed / 850;
          } else {
            flashStartRef.current = null;
          }
        }

        renderCivilianStandeeCanvas(civilianCanvasRef.current, {
          profile: selectedCitizenProfile,
          pose: civilianPose,
          animPhase,
          boutiqueSwapFlash,
          topLabel: selectedEntity.displayName,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isOpen,
    activeTab,
    selectedServantId,
    visualState,
    servantPose,
    invisibleAir,
    goldenArmor,
    spiritForm,
    selectedEntity,
    selectedCitizenProfile,
    civilianPose,
    servantRenderer,
    selectedServantDef,
  ]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-amber-500/40 bg-slate-950 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-5 py-3">
          <div>
            <h2 className="text-base font-bold tracking-wide text-amber-300">
              Bespoke 2D Standee Sprite Showcase
            </h2>
            <p className="text-xs text-slate-400">
              Live 60 FPS Canvas 2D standee previews for Set 01 Servants, 180 Citizens &amp; 7 Master Disguises
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800 bg-slate-900/50 px-5 py-2">
          <button
            type="button"
            onClick={() => setActiveTab("SERVANTS")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "SERVANTS"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Servants — 2.7.2
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("CITIZENS")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "CITIZENS"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Citizens &amp; Masters — 2.7.3
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === "SERVANTS" ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[280px_1fr]">
              {/* Canvas Preview */}
              <div className="flex flex-col items-center rounded-lg border border-slate-800 bg-slate-900/70 p-4">
                <div className="relative">
                  <canvas
                    ref={servantCanvasRef}
                    width={SERVANT_CANVAS_WIDTH}
                    height={SERVANT_CANVAS_HEIGHT}
                    className="h-[320px] w-[256px] rounded border border-slate-800 bg-slate-950"
                  />
                  {!servantRenderer && (
                    <div className="absolute inset-0 flex items-center justify-center rounded bg-slate-950/80 text-xs text-amber-300">
                      Loading Servant sprite chunk...
                    </div>
                  )}
                </div>
                <div className="mt-3 text-center">
                  <div className="text-sm font-bold text-amber-300">
                    {selectedServantDef?.trueName}
                  </div>
                  <div className="text-xs text-slate-400">
                    {selectedServantDef?.servantClass} •{" "}
                    {selectedServantDef?.noblePhantasm.name}
                  </div>
                  {selectedServantDef && (
                    <div className="mt-1 text-[11px] text-slate-500">
                      {selectedServantDef.style}
                    </div>
                  )}
                </div>
              </div>

              {/* Controls */}
              <div className="flex flex-col gap-4">
                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Set 01 Servants ({FATE_ZERO_SERVANTS.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {FATE_ZERO_SERVANTS.map((s) => {
                      const active = selectedServantId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedServantId(s.id)}
                          className={`rounded-md border px-2.5 py-2 text-left text-xs transition ${
                            active
                              ? "border-amber-400 bg-amber-500/20 text-amber-200"
                              : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <div className="font-bold">{s.servantClass}</div>
                          <div className="truncate text-[11px] text-slate-400">{s.trueName}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Fog of Knowledge State
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["HIDDEN", "CLASS", "REVEALED"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setVisualState(st)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                          visualState === st
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Animation Pose
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["idle", "move", "cast", "hit"] as const).map((pose) => (
                      <button
                        key={pose}
                        type="button"
                        onClick={() => setServantPose(pose)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-semibold uppercase ${
                          servantPose === pose
                            ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                            : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        {pose}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Visual Toggles
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={invisibleAir}
                        onChange={(e) => setInvisibleAir(e.target.checked)}
                      />
                      <span>Invisible Air</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={goldenArmor}
                        onChange={(e) => setGoldenArmor(e.target.checked)}
                      />
                      <span>Golden Armor</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={spiritForm}
                        onChange={(e) => setSpiritForm(e.target.checked)}
                      />
                      <span>Spirit Form</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-[280px_1fr]">
              {/* Canvas Preview */}
              <div className="flex flex-col items-center rounded-lg border border-slate-800 bg-slate-900/70 p-4">
                <canvas
                  ref={civilianCanvasRef}
                  width={CIVILIAN_CANVAS_WIDTH}
                  height={CIVILIAN_CANVAS_HEIGHT}
                  className="h-[320px] w-[256px] rounded border border-slate-800 bg-slate-950"
                />
                <div className="mt-3 w-full space-y-1 text-xs">
                  <div className="font-bold text-amber-300">
                    {selectedEntity?.displayName}
                  </div>
                  <div className="text-slate-400">{selectedEntity?.subtitle}</div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 pt-1 text-[11px] text-slate-400">
                    <span>Outfit: {selectedCitizenProfile.outfitStyle}</span>
                    <span>Hair: {selectedCitizenProfile.hairStyle}</span>
                    <span>Hat: {selectedCitizenProfile.hatStyle}</span>
                    <span>Accessory: {selectedCitizenProfile.accessory}</span>
                    <span>
                      Apron: {selectedCitizenProfile.hasApron ? "Shopkeeper" : "None"}
                    </span>
                    <span>Base: {selectedCitizenProfile.appearanceId}</span>
                  </div>
                </div>
              </div>

              {/* Controls & Search */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(["idle", "walk", "sprint", "sleep", "corpse"] as const).map((pose) => (
                    <button
                      key={pose}
                      type="button"
                      onClick={() => setCivilianPose(pose)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold uppercase ${
                        civilianPose === pose
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      {pose}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      flashStartRef.current = performance.now();
                      if (selectedEntity?.kind === "MASTER_DISGUISE") {
                        setMasterAppearanceOffset((prev) => prev + 1);
                      }
                    }}
                    className="ml-auto rounded-md border border-amber-400/60 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                  >
                    Trigger Boutique Disguise Swap Flash
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search 180 citizens or 7 Master disguises..."
                    className="min-w-[200px] flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  {(["ALL", "SHOPKEEPERS", "MASTERS"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-md border px-2.5 py-1.5 text-[11px] font-semibold ${
                        categoryFilter === cat
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                          : "border-slate-800 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="h-[250px] overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/60 p-2">
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {filteredEntities.map((item) => {
                      const active = selectedEntity?.key === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setSelectedEntityKey(item.key)}
                          className={`rounded border px-2.5 py-1.5 text-left text-xs transition ${
                            active
                              ? "border-amber-400 bg-amber-500/20 text-amber-100"
                              : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold">{item.displayName}</span>
                            {item.isShopkeeper && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                Apron
                              </span>
                            )}
                            {item.kind === "MASTER_DISGUISE" && (
                              <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-300">
                                Master
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {item.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
