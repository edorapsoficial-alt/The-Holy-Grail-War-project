interface QuickDrawersHudProps {
  notebookOpen: boolean;
  mapOpen: boolean;
  inventoryOpen?: boolean;
  unlockedEntriesCount: number;
  consumableCount?: number;
  onToggleNotebook: () => void;
  onToggleMap: () => void;
  onToggleInventory?: () => void;
}

/**
 * Mid-Right Circular Drawer Buttons (Subphase 1.4.2 + 2.3.2):
 * Quick toggles for Notebook (N), City Map (M), and Inventory Bag (I).
 */
export function QuickDrawersHud({
  notebookOpen,
  mapOpen,
  inventoryOpen = false,
  unlockedEntriesCount,
  consumableCount = 0,
  onToggleNotebook,
  onToggleMap,
  onToggleInventory,
}: QuickDrawersHudProps) {
  return (
    <div className="pointer-events-auto fixed top-1/2 right-4 z-30 flex -translate-y-1/2 flex-col gap-3">
      <button
        type="button"
        onClick={onToggleNotebook}
        title="Investigation Notebook [N]"
        className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur transition hover:scale-105 ${
          notebookOpen
            ? "border-violet-400 bg-violet-950/90 text-violet-200"
            : "border-[#c8aa6e]/70 bg-[#0d1119]/90 text-[#f4ecd8] hover:border-[#facc15]"
        }`}
      >
        <span className="font-fate-serif text-sm font-bold leading-none">N</span>
        <span className="mt-0.5 text-[8px] font-bold uppercase tracking-wider text-[#b8b09c]">
          Book
        </span>
        {unlockedEntriesCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-violet-500 px-1 font-mono text-[9px] font-bold text-white shadow">
            {unlockedEntriesCount}
          </span>
        ) : null}
      </button>

      <button
        type="button"
        onClick={onToggleMap}
        title="Sector Map [M]"
        className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur transition hover:scale-105 ${
          mapOpen
            ? "border-sky-400 bg-sky-950/90 text-sky-200"
            : "border-[#c8aa6e]/70 bg-[#0d1119]/90 text-[#f4ecd8] hover:border-[#facc15]"
        }`}
      >
        <span className="font-fate-serif text-sm font-bold leading-none">M</span>
        <span className="mt-0.5 text-[8px] font-bold uppercase tracking-wider text-[#b8b09c]">
          Map
        </span>
      </button>

      {onToggleInventory ? (
        <button
          type="button"
          onClick={onToggleInventory}
          title="Master Inventory & Items [I]"
          className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 shadow-2xl backdrop-blur transition hover:scale-105 ${
            inventoryOpen
              ? "border-amber-400 bg-amber-950/90 text-amber-200"
              : "border-[#c8aa6e]/70 bg-[#0d1119]/90 text-[#f4ecd8] hover:border-[#facc15]"
          }`}
        >
          <span className="font-fate-serif text-sm font-bold leading-none">I</span>
          <span className="mt-0.5 text-[8px] font-bold uppercase tracking-wider text-[#b8b09c]">
            Bag
          </span>
          {consumableCount > 0 ? (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 font-mono text-[9px] font-bold text-[#0b0e14] shadow">
              {consumableCount}
            </span>
          ) : null}
        </button>
      ) : null}
    </div>
  );
}
