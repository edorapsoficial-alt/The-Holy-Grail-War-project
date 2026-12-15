import { useMemo, useState } from "react";
import {
  SKILL_ICON_REGISTRY,
  SkillIconTile,
  type SkillIconCategory,
  type SkillIconRegistryEntry,
} from "./SkillIconSuite.js";

interface SkillIconAtlasModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES: ReadonlyArray<"All" | SkillIconCategory> = [
  "All",
  "Masters",
  "Servants",
  "Core & Investigation",
  "Items & Equipment",
];

/**
 * Interactive Atlas Modal (DevPanel 2.7.4) displaying all 140 custom Fate SVG icons
 * grouped by category, with live search and state preview controls.
 */
export function SkillIconAtlasModal({ isOpen, onClose }: SkillIconAtlasModalProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"All" | SkillIconCategory>("All");
  const [cooldownPct, setCooldownPct] = useState(0);
  const [previewLocked, setPreviewLocked] = useState(false);
  const [previewSilenced, setPreviewSilenced] = useState(false);
  const [previewSealed, setPreviewSealed] = useState(false);
  const [previewActive, setPreviewActive] = useState(false);
  const [tileSize, setTileSize] = useState<"sm" | "md" | "lg">("md");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SKILL_ICON_REGISTRY.filter((entry) => {
      if (category !== "All" && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.id.toLowerCase().includes(q) ||
        entry.label.toLowerCase().includes(q) ||
        entry.ownerOrGroup.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  const grouped = useMemo(() => {
    const map = new Map<SkillIconCategory, SkillIconRegistryEntry[]>();
    for (const item of filtered) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  if (!isOpen) return null;

  const maxCooldownTurns = 10;
  const cooldownTurns = Math.round((cooldownPct / 100) * maxCooldownTurns);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#c8aa6e]/55 bg-[#0d1119] text-[#f4ecd8] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c8aa6e]/30 bg-[#131824] px-5 py-3.5">
          <div>
            <h2 className="font-fate-serif text-lg font-bold text-[#facc15]">
              Skill &amp; Item SVG Icon Atlas (Subphase 2.7.4)
            </h2>
            <p className="text-[11px] text-[#9ba3b4]">
              Showing {filtered.length} of {SKILL_ICON_REGISTRY.length} custom-crafted Fate vector
              icons
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-3 py-1 text-xs font-bold text-[#c8c0ae] hover:bg-white/10"
          >
            Close [Esc]
          </button>
        </div>

        {/* Filter & Interactive Preview Bar */}
        <div className="space-y-3 border-b border-white/10 bg-[#10141e] px-5 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search icon ID, skill name, Master, Servant, or item..."
              className="min-w-[240px] flex-1 rounded-lg border border-white/15 bg-[#0b0e14] px-3 py-1.5 text-xs text-[#f4ecd8] placeholder-[#64748b] focus:border-[#c8aa6e] focus:outline-none"
            />
            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                    category === cat
                      ? "border-[#c8aa6e] bg-[#c8aa6e]/20 text-[#facc15]"
                      : "border-white/10 bg-[#0b0e14] text-[#9ba3b4] hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-white/10 bg-[#0b0e14] px-3 py-2">
            <label className="flex items-center gap-2 text-[11px] text-[#cbd5e1]">
              <span>Cooldown Sweep:</span>
              <input
                type="range"
                min={0}
                max={100}
                step={10}
                value={cooldownPct}
                onChange={(e) => setCooldownPct(Number(e.target.value))}
                className="w-24 accent-[#facc15]"
              />
              <span className="w-10 font-mono text-[#facc15]">{cooldownPct}%</span>
            </label>

            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-amber-200">
              <input
                type="checkbox"
                checked={previewLocked}
                onChange={(e) => setPreviewLocked(e.target.checked)}
                className="accent-amber-400"
              />
              Locked
            </label>

            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-violet-200">
              <input
                type="checkbox"
                checked={previewSilenced}
                onChange={(e) => setPreviewSilenced(e.target.checked)}
                className="accent-violet-400"
              />
              Silenced
            </label>

            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-rose-200">
              <input
                type="checkbox"
                checked={previewSealed}
                onChange={(e) => setPreviewSealed(e.target.checked)}
                className="accent-rose-400"
              />
              Sealed
            </label>

            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-emerald-200">
              <input
                type="checkbox"
                checked={previewActive}
                onChange={(e) => setPreviewActive(e.target.checked)}
                className="accent-emerald-400"
              />
              Active
            </label>

            <div className="ml-auto flex items-center gap-1">
              <span className="text-[10px] uppercase tracking-wider text-[#7e8799]">Size:</span>
              {(["sm", "md", "lg"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setTileSize(sz)}
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${
                    tileSize === sz
                      ? "border-[#c8aa6e] bg-[#c8aa6e]/20 text-[#facc15]"
                      : "border-white/10 text-[#8f98a8]"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Icon Grid */}
        <div className="space-y-5 overflow-y-auto p-5">
          {grouped.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-[#10141e] p-8 text-center text-xs text-[#8f98a8]">
              No icons match &quot;{search}&quot;.
            </div>
          ) : (
            grouped.map(([catName, entries]) => (
              <section key={catName} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-white/10 pb-1">
                  <h3 className="font-fate-serif text-sm font-bold text-[#c8aa6e]">
                    {catName}
                  </h3>
                  <span className="font-mono text-[10px] text-[#7e8799]">
                    {entries.length} icons
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#121722] p-2.5"
                    >
                      <SkillIconTile
                        iconId={entry.id}
                        label={entry.label}
                        size={tileSize}
                        cooldownTurns={cooldownTurns}
                        maxCooldownTurns={maxCooldownTurns}
                        disabled={previewLocked}
                        lockedReason={previewLocked ? "Preview Locked" : undefined}
                        silenced={previewSilenced}
                        sealed={previewSealed}
                        active={previewActive}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-bold text-[#f4ecd8]">
                          {entry.label}
                        </div>
                        <div className="truncate text-[10px] text-[#9ba3b4]">
                          {entry.ownerOrGroup}
                        </div>
                        <div className="truncate font-mono text-[9px] text-[#64748b]">
                          {entry.id}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
