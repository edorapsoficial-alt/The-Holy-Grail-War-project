export interface SectorPlaqueHudProps {
  sectorId: number | null;
  sectorName: string;
  isGrailDistrict?: boolean;
  day14StormOutside?: boolean;
}

/**
 * Minimal animated Fate-styled top-left sector plaque.
 * Displays only the sector number, sector name, and optional Day 12+ Grail / Day 14 Storm badges.
 */
export function SectorPlaqueHud({
  sectorId,
  sectorName,
  isGrailDistrict = false,
  day14StormOutside = false,
}: SectorPlaqueHudProps) {
  const sectorLabel =
    sectorId !== null ? `SECTOR ${String(sectorId).padStart(2, "0")}` : "SECTOR --";
  const displayName = sectorName.trim() || "Uncharted District";

  return (
    <div
      data-hud-zone="sector-plaque"
      className="pointer-events-none fixed top-3 left-3 z-30"
    >
      <div
        key={sectorId ?? 0}
        className="fate-panel fate-sector-enter relative overflow-hidden rounded-lg px-3.5 py-2 backdrop-blur-md"
      >
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#c8aa6e] tabular-nums">
            {sectorLabel}
          </span>

          {isGrailDistrict ? (
            <span className="rounded border border-amber-300/60 bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200 shadow-[0_0_10px_rgba(250,204,21,0.28)]">
              ★ GRAIL
            </span>
          ) : null}

          {day14StormOutside ? (
            <span className="animate-pulse rounded border border-rose-400/70 bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-200 shadow-[0_0_10px_rgba(244,63,94,0.35)]">
              STORM -15%
            </span>
          ) : null}
        </div>

        <div className="mt-0.5 font-fate-serif text-sm font-bold tracking-wide text-[#f4ecd8]">
          {displayName}
        </div>
      </div>
    </div>
  );
}
