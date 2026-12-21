import {
  getBuildingAt,
  getNearestTransitStation,
  getNearestWalkableTile,
  getSectorAt,
  getTileAt,
  getVisionRadius,
  hasLineOfSight,
  type DayPhase,
  type GridCoord,
  type HeightLayer,
  type SectorMapData,
  type TransitMode,
} from "@hgw/shared";

interface MapDebugTabProps {
  map: SectorMapData;
  activeUnitKey: "A" | "B";
  onSwapPerspective: () => void;
  unitPos: GridCoord;
  otherUnitPos: GridCoord;
  onMoveUnit: (nextPos: GridCoord) => void;
  showGridCoords: boolean;
  onToggleGridCoords: (value: boolean) => void;
  xRayBuildings: boolean;
  onToggleXRayBuildings: (value: boolean) => void;
  dimOtherLayers: boolean;
  onToggleDimOtherLayers: (value: boolean) => void;
  fogEnabled: boolean;
  onToggleFog: (value: boolean) => void;
  showLosOverlay: boolean;
  onToggleLosOverlay: (value: boolean) => void;
  onCenterCamera: () => void;
  showDistrictOverlay: boolean;
  onToggleDistrictOverlay: (value: boolean) => void;
  showTransitRoutes: boolean;
  onToggleTransitRoutes: (value: boolean) => void;
  onJumpNearestStation: (mode?: TransitMode) => void;
  dayPhase: DayPhase;
  onToggleDayNight: () => void;
  onTeleportSector: (sectorId: number) => void;
  onForceMapPreset: (preset: "A" | "B" | "C" | "RANDOM") => void;
  activePresetSeed: string;
}

/**
 * DevPanel tab for Phase 1.2 allowing perspective swaps (Ground Unit A vs Rooftop Unit B),
 * hierarchical Fog of War toggles, LOS ray overlays, layer switching, and quick teleports.
 */
export function MapDebugTab({
  map,
  activeUnitKey,
  onSwapPerspective,
  unitPos,
  otherUnitPos,
  onMoveUnit,
  showGridCoords,
  onToggleGridCoords,
  xRayBuildings,
  onToggleXRayBuildings,
  dimOtherLayers,
  onToggleDimOtherLayers,
  fogEnabled,
  onToggleFog,
  showLosOverlay,
  onToggleLosOverlay,
  onCenterCamera,
  showDistrictOverlay,
  onToggleDistrictOverlay,
  showTransitRoutes,
  onToggleTransitRoutes,
  onJumpNearestStation,
  dayPhase,
  onToggleDayNight,
  onTeleportSector,
  onForceMapPreset,
  activePresetSeed,
}: MapDebugTabProps) {
  const currentTile = getTileAt(map, unitPos.x, unitPos.y, unitPos.z);
  const currentBuilding = getBuildingAt(map, unitPos.x, unitPos.y);
  const currentSector = getSectorAt(map, unitPos.x, unitPos.y);
  const losStatus = hasLineOfSight(map, unitPos, otherUnitPos);

  const dynamicTeleports: Array<{ label: string; pos: GridCoord }> = [
    { label: "City Spawn (S1)", pos: map.spawnPoint },
    ...(map.leylines?.map((ley) => ({
      label: `✦ ${ley.name}`,
      pos: getNearestWalkableTile(map, ley.center),
    })) ?? []),
  ];
  if (currentSector) {
    const sectorBuildings = map.buildings.filter((b) => b.sectorId === currentSector.id);
    const shop = sectorBuildings.find((b) => b.category === "SHOP");
    const hotel = sectorBuildings.find((b) => b.category === "HOTEL");
    const emptyBase = sectorBuildings.find((b) => b.isEmptyForBase);
    if (shop) {
      dynamicTeleports.push({
        label: `S${currentSector.id} Shop`,
        pos: getNearestWalkableTile(map, { x: shop.x + 2, y: shop.y + 3, z: 0 }),
      });
    }
    if (hotel) {
      dynamicTeleports.push({
        label: `S${currentSector.id} Hotel`,
        pos: getNearestWalkableTile(map, { x: hotel.x + 2, y: hotel.y + 3, z: 0 }),
      });
    }
    if (emptyBase) {
      dynamicTeleports.push({
        label: `S${currentSector.id} Empty Base`,
        pos: getNearestWalkableTile(map, { x: emptyBase.x + 2, y: emptyBase.y + 3, z: 0 }),
      });
    }
  }

  const switchLayer = (z: HeightLayer) => {
    if (z === -1 && getTileAt(map, unitPos.x, unitPos.y, -1) === "EMPTY") {
      const nearestSubway = getNearestTransitStation(map, unitPos, "SUBWAY");
      if (nearestSubway) {
        onMoveUnit(nearestSubway.pos);
        return;
      }
    }
    onMoveUnit({ x: unitPos.x, y: unitPos.y, z });
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Perspective & LOS Status */}
      <div className="space-y-2.5 rounded-lg border border-sky-400/30 bg-[#101826] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wider text-sky-300">
            Perspective & Hierarchical LOS
          </span>
          <button
            type="button"
            onClick={onSwapPerspective}
            className="rounded border border-sky-400/50 bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30"
          >
            Swap Unit A ↔ Unit B
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
          <div className="rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">Observer:</span>{" "}
            <strong className="text-amber-300">
              Unit {activeUnitKey} [L{unitPos.z}]
            </strong>
          </div>
          <div className="rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">Vision Radius:</span>{" "}
            <strong className="text-sky-300">{getVisionRadius(unitPos.z)} tiles</strong>
          </div>
          <div className="col-span-2 rounded bg-black/35 px-2 py-1.5">
            <span className="text-[#7e8799]">
              Target Unit {activeUnitKey === "A" ? "B" : "A"} ({otherUnitPos.x},{otherUnitPos.y},z=
              {otherUnitPos.z}):
            </span>{" "}
            <strong className={losStatus.visible ? "text-emerald-400" : "text-red-400"}>
              {losStatus.visible ? "VISIBLE" : `HIDDEN (${losStatus.reason})`}
            </strong>
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          <label className="flex items-center gap-2 text-[#d7cfbc]">
            <input
              type="checkbox"
              checked={fogEnabled}
              onChange={(e) => onToggleFog(e.target.checked)}
            />
            Enable Hierarchical Fog of War
          </label>
          <label className="flex items-center gap-2 text-[#d7cfbc]">
            <input
              type="checkbox"
              checked={showLosOverlay}
              onChange={(e) => onToggleLosOverlay(e.target.checked)}
            />
            Show LOS Rays & Visible Tiles Overlay
          </label>
        </div>
      </div>

      {/* Live Unit Telemetry */}
      <div className="rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[#d7cfbc]">
            Active Unit Telemetry
          </span>
          <button
            type="button"
            onClick={onCenterCamera}
            className="rounded border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/25"
          >
            Center Camera
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
          <div className="rounded bg-black/30 px-2 py-1.5">
            <span className="text-[#7e8799]">Coords:</span>{" "}
            <strong className="text-amber-300">
              ({unitPos.x}, {unitPos.y}, z={unitPos.z})
            </strong>
          </div>
          <div className="rounded bg-black/30 px-2 py-1.5">
            <span className="text-[#7e8799]">Tile:</span>{" "}
            <strong className="text-sky-300">{currentTile}</strong>
          </div>
          <div className="col-span-2 rounded bg-black/30 px-2 py-1.5">
            <span className="text-[#7e8799]">Building:</span>{" "}
            <strong className="text-emerald-300">
              {currentBuilding ? currentBuilding.name : "Outside (Street / Park)"}
            </strong>
          </div>
        </div>
      </div>

      {/* Height Layer Switcher */}
      <div className="rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="mb-2 font-bold uppercase tracking-wider text-[#d7cfbc]">
          Switch Height Layer (z = -1 / 0 / 1 / 2)
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { z: -1 as HeightLayer, label: "L-1 · Subway" },
              { z: 0 as HeightLayer, label: "L0 · Ground" },
              { z: 1 as HeightLayer, label: "L1 · 2nd Fl" },
              { z: 2 as HeightLayer, label: "L2 · Roof" },
            ] as const
          ).map((item) => (
            <button
              key={item.z}
              type="button"
              onClick={() => switchLayer(item.z)}
              className={`rounded border px-2 py-1.5 font-semibold transition ${
                unitPos.z === item.z
                  ? "border-amber-400 bg-amber-400 text-[#0b0e14]"
                  : "border-white/15 bg-black/30 text-[#c8d0de] hover:border-amber-400/50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Overlays */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
          Canvas Debug Overlays
        </div>
        <label className="flex items-center gap-2 text-[#d7cfbc]">
          <input
            type="checkbox"
            checked={showGridCoords}
            onChange={(e) => onToggleGridCoords(e.target.checked)}
          />
          Show Grid & Coordinates (x,y)
        </label>
        <label className="flex items-center gap-2 text-[#d7cfbc]">
          <input
            type="checkbox"
            checked={xRayBuildings}
            onChange={(e) => onToggleXRayBuildings(e.target.checked)}
          />
          Building X-Ray (Fade All Roofs)
        </label>
        <label className="flex items-center gap-2 text-[#d7cfbc]">
          <input
            type="checkbox"
            checked={dimOtherLayers}
            onChange={(e) => onToggleDimOtherLayers(e.target.checked)}
          />
          Dim Inactive Height Layers
        </label>
        <label className="flex items-center gap-2 text-cyan-300">
          <input
            type="checkbox"
            checked={showDistrictOverlay}
            onChange={(e) => onToggleDistrictOverlay(e.target.checked)}
          />
          District & Leyline Overlay (2.1.1)
        </label>
        <label className="flex items-center gap-2 text-indigo-300">
          <input
            type="checkbox"
            checked={showTransitRoutes}
            onChange={(e) => onToggleTransitRoutes(e.target.checked)}
          />
          Show Transit Routes (2.1.2)
        </label>
      </div>

      {/* Phase 2.1.2 — Daytime Public Transit */}
      <div className="space-y-2 rounded-lg border border-indigo-400/30 bg-[#101626] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-indigo-300">
            Public Transit (2.1.2)
          </span>
          <button
            type="button"
            onClick={onToggleDayNight}
            className="rounded border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-400/25"
          >
            Phase: {dayPhase} (Toggle)
          </button>
        </div>
        <button
          type="button"
          onClick={() => onJumpNearestStation()}
          className="w-full rounded border border-indigo-400/60 bg-indigo-500/20 px-2.5 py-1.5 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/35"
        >
          Jump to Nearest Station
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              const nearest = getNearestTransitStation(map, unitPos, "SUBWAY");
              if (nearest?.surfaceEntrancePos) {
                onMoveUnit(nearest.surfaceEntrancePos);
              }
            }}
            className="rounded border border-sky-400/45 bg-black/30 px-2 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/20"
          >
            Subway Entrance (L0)
          </button>
          <button
            type="button"
            onClick={() => onJumpNearestStation("SUBWAY")}
            className="rounded border border-indigo-400/40 bg-black/30 px-2 py-1 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-500/20"
          >
            Subway (L-1)
          </button>
          <button
            type="button"
            onClick={() => onJumpNearestStation("BUS")}
            className="rounded border border-amber-400/40 bg-black/30 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            Bus Stop
          </button>
          <button
            type="button"
            onClick={() => onJumpNearestStation("FERRY")}
            className="rounded border border-cyan-400/40 bg-black/30 px-2 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            Ferry Dock
          </button>
        </div>
      </div>

      {/* Phase 2.1.1 — 8 Sectors & 3-Preset Building Randomization */}
      <div className="space-y-2.5 rounded-lg border border-cyan-400/30 bg-[#101826] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-cyan-300">
            Teleport to Sector (1–8)
          </span>
          <span className="font-mono text-[10px] text-[#9ba3b4]">
            Seed: <strong className="text-amber-300">{activePresetSeed}</strong>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {map.sectors?.map((s) => {
            const hasLeyline = map.leylines?.some((l) => l.sectorId === s.id);
            const isHere = currentSector?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onTeleportSector(s.id)}
                className={`rounded border px-2 py-1.5 text-left text-[11px] transition ${
                  isHere
                    ? "border-cyan-400 bg-cyan-400/20 font-semibold text-cyan-200"
                    : "border-white/15 bg-black/30 text-[#d7cfbc] hover:border-cyan-400/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>
                    S{s.id} · {s.name}
                  </span>
                  {hasLeyline ? <span className="text-cyan-300">✦</span> : null}
                </div>
              </button>
            );
          })}
        </div>
        <div className="pt-1">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#9ba3b4]">
            Force Building Preset Seed (A / B / C)
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(["A", "B", "C", "RANDOM"] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onForceMapPreset(preset)}
                className="rounded border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/25"
              >
                {preset === "RANDOM" ? "Random" : `Preset ${preset}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Teleport Presets */}
      <div className="rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="mb-2 font-bold uppercase tracking-wider text-[#d7cfbc]">
          Leylines & Local Landmarks
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {dynamicTeleports.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onMoveUnit(preset.pos)}
              className="rounded border border-white/15 bg-black/30 px-2 py-1.5 text-left text-[11px] text-[#e7dec8] transition hover:border-amber-400/60 hover:bg-amber-400/10"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
