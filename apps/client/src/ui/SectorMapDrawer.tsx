import { useEffect, useMemo, useRef, useState } from "react";
import {
  canUsePublicTransit,
  getNearbyTransitStation,
  getSectorAt,
  getTransitStationById,
  isPublicNamedBuilding,
  type DayPhase,
  type DaytimeAlertMarker,
  type EndgameEscalationState,
  type GridCoord,
  type PendingTransitIntent,
  type SectorMapData,
  type VisibleCivilianEntity,
  type VisibleServantEntity,
} from "@hgw/shared";

interface SectorMapDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  map: SectorMapData;
  myPos: GridCoord;
  myServantPos: GridCoord | null;
  visibleCivilians: VisibleCivilianEntity[];
  visibleServants: VisibleServantEntity[];
  daytimeAlerts?: DaytimeAlertMarker[];
  dayPhase?: DayPhase;
  onBoardTransit?: (intent: PendingTransitIntent) => void;
  endgameEscalation?: EndgameEscalationState | null;
  debugEnabled?: boolean;
  onDebugTeleport?: (pos: GridCoord) => void;
  initialScope?: "SECTOR" | "WORLD";
}

const TILE_FILL: Record<string, string> = {
  WATER: "#133554",
  BRIDGE: "#475569",
  STREET: "#1e2532",
  SIDEWALK: "#2c3444",
  PARK: "#1f4732",
  FLOOR_INTERIOR: "#4a4035",
  WALL: "#5b6475",
  DOOR: "#c8aa6e",
  STAIRS_UP: "#f59e0b",
  STAIRS_DOWN: "#06b6d4",
  SUBWAY_PLATFORM: "#4338ca",
  RAIL_TRACK: "#6366f1",
};

/**
 * Interactive City Map Drawer (Hotkey [M], Subphases 2.1.1 & 2.1.2):
 * - Defaults to zoomed Current Sector view with toggle to clean World Map
 * - Surface (Layer 0) & Underground Subway (Layer -1) toggle
 * - Clean Shop POIs & clickable Subway, Bus Loop & Ferry stop pins (no transit route lines)
 * - District & Station Inspector with direct Daytime boarding when standing at a connected stop
 */
export function SectorMapDrawer({
  isOpen,
  onClose,
  map,
  myPos,
  myServantPos,
  visibleCivilians,
  visibleServants,
  daytimeAlerts = [],
  dayPhase = "DAY",
  onBoardTransit,
  endgameEscalation = null,
  debugEnabled = false,
  onDebugTeleport,
  initialScope = "SECTOR",
}: SectorMapDrawerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mapScope, setMapScope] = useState<"SECTOR" | "WORLD">(initialScope);
  const [mapLayer, setMapLayer] = useState<0 | -1>(myPos.z === -1 ? -1 : 0);
  const [showSubway, setShowSubway] = useState(true);
  const [showBus, setShowBus] = useState(true);
  const [showFerry, setShowFerry] = useState(true);
  const [showLeylines, setShowLeylines] = useState(true);
  const [selectedSectorId, setSelectedSectorId] = useState<number | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMapScope(initialScope);
      setMapLayer(myPos.z === -1 ? -1 : 0);
    }
  }, [isOpen, myPos.z, initialScope]);

  const currentSector = useMemo(
    () => getSectorAt(map, myPos.x, myPos.y),
    [map, myPos.x, myPos.y],
  );

  const viewBounds = useMemo(() => {
    if (mapScope === "WORLD") {
      return { x: 0, y: 0, width: map.width, height: map.height };
    }

    const pad = 4;
    let minX: number;
    let minY: number;
    let maxX: number;
    let maxY: number;

    if (currentSector) {
      minX = currentSector.bounds.x;
      minY = currentSector.bounds.y;
      maxX = currentSector.bounds.x + currentSector.bounds.width;
      maxY = currentSector.bounds.y + currentSector.bounds.height;
      if (currentSector.hexVertices && currentSector.hexVertices.length > 0) {
        for (const v of currentSector.hexVertices) {
          minX = Math.min(minX, Math.floor(v.x));
          minY = Math.min(minY, Math.floor(v.y));
          maxX = Math.max(maxX, Math.ceil(v.x) + 1);
          maxY = Math.max(maxY, Math.ceil(v.y) + 1);
        }
      }
      minX = Math.max(0, minX - pad);
      minY = Math.max(0, minY - pad);
      maxX = Math.min(map.width, maxX + pad);
      maxY = Math.min(map.height, maxY + pad);
    } else {
      minX = Math.max(0, myPos.x - 16);
      minY = Math.max(0, myPos.y - 16);
      maxX = Math.min(map.width, minX + 32);
      maxY = Math.min(map.height, minY + 32);
      if (maxX - minX < 32) minX = Math.max(0, maxX - 32);
      if (maxY - minY < 32) minY = Math.max(0, maxY - 32);
    }

    return {
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  }, [mapScope, map.width, map.height, currentSector, myPos.x, myPos.y]);

  const cellSize = useMemo(() => {
    if (mapScope === "WORLD") {
      return map.width >= 100 ? 3.5 : map.width >= 64 ? 5 : 14;
    }
    const maxW = 560;
    const maxH = 520;
    return Math.max(3.5, Math.min(18, Math.min(maxW / viewBounds.width, maxH / viewBounds.height)));
  }, [mapScope, map.width, viewBounds.width, viewBounds.height]);

  const widthPx = Math.round(viewBounds.width * cellSize);
  const heightPx = Math.round(viewBounds.height * cellSize);

  const nearbyStation = useMemo(() => getNearbyTransitStation(map, myPos), [map, myPos]);
  const transitOpen = canUsePublicTransit(dayPhase);

  const selectedStation = useMemo(
    () => (selectedStationId ? getTransitStationById(map, selectedStationId) : undefined),
    [map, selectedStationId],
  );
  const selectedSector = useMemo(
    () => map.sectors?.find((s) => s.id === selectedSectorId),
    [map.sectors, selectedSectorId],
  );

  const shopBuildings = useMemo(
    () => map.buildings.filter((b) => b.category === "SHOP"),
    [map.buildings],
  );

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#090c12";
    ctx.fillRect(0, 0, widthPx, heightPx);

    const surfaceGrid = map.layers[0];
    const endY = Math.min(map.height, viewBounds.y + viewBounds.height);
    const endX = Math.min(map.width, viewBounds.x + viewBounds.width);

    if (mapLayer === -1) {
      // Dimmed city silhouette underneath + bright Layer -1 Subway chambers & tunnels
      for (let y = viewBounds.y; y < endY; y++) {
        const dy = (y - viewBounds.y) * cellSize;
        for (let x = viewBounds.x; x < endX; x++) {
          const dx = (x - viewBounds.x) * cellSize;
          const surf = surfaceGrid[y][x];
          ctx.fillStyle = surf === "WATER" ? "#091524" : "#121722";
          ctx.fillRect(dx, dy, cellSize, cellSize);

          const under = map.undergroundLayer?.[y]?.[x] ?? "EMPTY";
          if (under !== "EMPTY") {
            ctx.fillStyle = TILE_FILL[under] ?? "#4f46e5";
            ctx.fillRect(dx, dy, cellSize, cellSize);
          }
        }
      }
    } else {
      for (let y = viewBounds.y; y < endY; y++) {
        const dy = (y - viewBounds.y) * cellSize;
        for (let x = viewBounds.x; x < endX; x++) {
          const dx = (x - viewBounds.x) * cellSize;
          const tile = surfaceGrid[y][x];
          ctx.fillStyle = TILE_FILL[tile] ?? "#11151f";
          ctx.fillRect(dx, dy, cellSize, cellSize);
        }
      }
    }
  }, [isOpen, map, mapLayer, viewBounds, cellSize, widthPx, heightPx]);

  if (!isOpen) return null;

  const isSectorScope = mapScope === "SECTOR";
  const toPxX = (tileX: number) => (tileX - viewBounds.x) * cellSize;
  const toPxY = (tileY: number) => (tileY - viewBounds.y) * cellSize;
  const toPxCenterX = (tileX: number) => (tileX + 0.5 - viewBounds.x) * cellSize;
  const toPxCenterY = (tileY: number) => (tileY + 0.5 - viewBounds.y) * cellSize;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl rounded-xl border border-sky-400/50 bg-[#0d1119] p-5 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-sky-300">
              Interactive City & Transit Map · Hotkey [M]
              {map.presetSeed ? ` · Preset ${map.presetSeed}` : ""}
            </span>
            <h2 className="font-fate-serif text-xl font-bold text-[#f6eedc]">
              {isSectorScope && currentSector
                ? `S${currentSector.id} · ${currentSector.name}`
                : map.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Current Sector vs World Map Segmented Toggle */}
            <div className="flex rounded border border-amber-400/25 bg-[#090d14] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setMapScope("SECTOR")}
                className={`rounded px-2.5 py-1 font-semibold transition ${
                  mapScope === "SECTOR"
                    ? "bg-amber-400 text-[#090c12]"
                    : "text-[#9ba3b4] hover:text-white"
                }`}
              >
                Current Sector
              </button>
              <button
                type="button"
                onClick={() => setMapScope("WORLD")}
                className={`rounded px-2.5 py-1 font-semibold transition ${
                  mapScope === "WORLD"
                    ? "bg-amber-400 text-[#090c12]"
                    : "text-[#9ba3b4] hover:text-white"
                }`}
              >
                World Map
              </button>
            </div>

            {/* Layer 0 vs Layer -1 Switcher */}
            <div className="flex rounded border border-white/15 bg-[#090d14] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setMapLayer(0)}
                className={`rounded px-2.5 py-1 font-semibold ${
                  mapLayer === 0 ? "bg-sky-500 text-[#090c12]" : "text-[#9ba3b4] hover:text-white"
                }`}
              >
                Surface (L0)
              </button>
              <button
                type="button"
                onClick={() => setMapLayer(-1)}
                className={`rounded px-2.5 py-1 font-semibold ${
                  mapLayer === -1
                    ? "bg-indigo-500 text-white"
                    : "text-[#9ba3b4] hover:text-white"
                }`}
              >
                Subway (L-1)
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded border border-white/15 px-2.5 py-1 text-xs text-[#b8b09c] hover:bg-white/10"
            >
              Close [M]
            </button>
          </div>
        </div>

        {/* Route & Layer Filter Bar */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-1.5 text-indigo-300">
              <input type="checkbox" checked={showSubway} onChange={(e) => setShowSubway(e.target.checked)} />
              Subway (L-1)
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-amber-300">
              <input type="checkbox" checked={showBus} onChange={(e) => setShowBus(e.target.checked)} />
              Bus Loop
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-cyan-300">
              <input type="checkbox" checked={showFerry} onChange={(e) => setShowFerry(e.target.checked)} />
              Ferry
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-teal-300">
              <input type="checkbox" checked={showLeylines} onChange={(e) => setShowLeylines(e.target.checked)} />
              Leylines
            </label>
          </div>
          <span
            className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
              transitOpen
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                : "border-rose-400/50 bg-rose-500/15 text-rose-200"
            }`}
          >
            {transitOpen
              ? "Daytime Transit: OPEN (0 Mana · 1 Turn)"
              : "Nighttime: Transit LOCKED"}
          </span>
        </div>

        {/* Main Content: Map + Inspector Sidebar */}
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-[auto_250px]">
          <div className="flex justify-center">
            <div
              className="relative overflow-hidden rounded-lg border border-white/15 bg-[#090c12] shadow-inner"
              style={{ width: widthPx, height: heightPx, maxWidth: "100%" }}
            >
              <canvas ref={canvasRef} width={widthPx} height={heightPx} className="block h-full w-full" />
              <svg
                width={widthPx}
                height={heightPx}
                viewBox={`0 0 ${widthPx} ${heightPx}`}
                className="absolute inset-0 h-full w-full"
              >
                {/* Sector Boundaries & Clickable Labels */}
                {map.sectors?.map((s) => {
                  const isSel = selectedSectorId === s.id;
                  const districtInfo = endgameEscalation?.day10Active
                    ? endgameEscalation.districtCounts.find((d) => d.sectorId === s.id)
                    : undefined;
                  const isGrailSector = Boolean(
                    endgameEscalation?.day12Active && endgameEscalation.grailSectorId === s.id,
                  );
                  const labelX = toPxCenterX(s.centerPoint.x);
                  const labelY = toPxY(
                    s.centerPoint.y - (s.hexRadius ? s.hexRadius * 0.64 : 16),
                  );

                  return (
                    <g
                      key={s.id}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedSectorId(s.id);
                        setSelectedStationId(null);
                      }}
                    >
                      {s.hexVertices && s.hexVertices.length === 6 ? (
                        <>
                          {isGrailSector ? (
                            <polygon
                              points={s.hexVertices
                                .map((v) => `${toPxCenterX(v.x)},${toPxCenterY(v.y)}`)
                                .join(" ")}
                              fill="rgba(250, 204, 21, 0.14)"
                              stroke="#fde047"
                              strokeWidth={3.5}
                              className="animate-pulse pointer-events-none"
                              opacity={0.7}
                            />
                          ) : null}
                          <polygon
                            points={s.hexVertices
                              .map((v) => `${toPxCenterX(v.x)},${toPxCenterY(v.y)}`)
                              .join(" ")}
                            fill={
                              isGrailSector
                                ? "rgba(250, 204, 21, 0.16)"
                                : isSel
                                  ? "rgba(56, 189, 248, 0.1)"
                                  : "transparent"
                            }
                            stroke={
                              isGrailSector
                                ? "#facc15"
                                : isSel
                                  ? "#38bdf8"
                                  : "rgba(148, 163, 184, 0.45)"
                            }
                            strokeWidth={isGrailSector ? 2.2 : isSel ? 1.8 : 1.0}
                            strokeDasharray={isGrailSector ? undefined : "4 3"}
                          />
                        </>
                      ) : null}

                      {isGrailSector ? (
                        <g className="pointer-events-none">
                          <circle
                            cx={toPxCenterX(s.centerPoint.x)}
                            cy={toPxCenterY(s.centerPoint.y)}
                            r={16}
                            fill="rgba(250, 204, 21, 0.18)"
                            stroke="#fde047"
                            strokeWidth={1.4}
                            className="animate-pulse"
                          />
                          <rect
                            x={labelX - 34}
                            y={labelY - 21}
                            width={68}
                            height={11}
                            rx={3}
                            fill="rgba(120, 53, 15, 0.92)"
                            stroke="#facc15"
                            strokeWidth={0.9}
                          />
                          <text
                            x={labelX}
                            y={labelY - 13}
                            textAnchor="middle"
                            fontSize="7"
                            fontWeight="bold"
                            fill="#fef08a"
                          >
                            ♛ GRAIL SITE
                          </text>
                        </g>
                      ) : null}

                      <text
                        x={labelX}
                        y={labelY}
                        textAnchor="middle"
                        fontSize={isSectorScope ? "11" : "8"}
                        fontWeight="bold"
                        fill={isGrailSector ? "#fde047" : isSel ? "#38bdf8" : "#e2e8f0"}
                        style={{ textShadow: "0 1px 2px #000" }}
                      >
                        S{s.id} {s.name}
                      </text>

                      {/* Day 10+ Permanent aliveMasterCount Badge + knownMasters Roster */}
                      {districtInfo ? (
                        <g className="pointer-events-none">
                          <rect
                            x={labelX - 28}
                            y={labelY + 3}
                            width={56}
                            height={11}
                            rx={3}
                            fill={
                              districtInfo.aliveMasterCount > 0
                                ? "rgba(15, 23, 42, 0.9)"
                                : "rgba(15, 23, 42, 0.65)"
                            }
                            stroke={
                              districtInfo.aliveMasterCount > 0
                                ? "#f59e0b"
                                : "rgba(148, 163, 184, 0.4)"
                            }
                            strokeWidth={0.8}
                          />
                          <text
                            x={labelX}
                            y={labelY + 11}
                            textAnchor="middle"
                            fontSize="7"
                            fontWeight="bold"
                            fill={districtInfo.aliveMasterCount > 0 ? "#fcd34d" : "#94a3b8"}
                          >
                            {districtInfo.aliveMasterCount}{" "}
                            {districtInfo.aliveMasterCount === 1 ? "Master" : "Masters"}
                          </text>
                          {districtInfo.knownMasters.slice(0, 3).map((km, idx) => (
                            <text
                              key={km.slotIndex}
                              x={labelX}
                              y={labelY + 21 + idx * 8.5}
                              textAnchor="middle"
                              fontSize="6.5"
                              fontWeight="600"
                              fill="#fde68a"
                              style={{ textShadow: "0 1px 2px #000" }}
                            >
                              • {km.displayName}
                            </text>
                          ))}
                        </g>
                      ) : null}
                    </g>
                  );
                })}

                {/* 4 Fixed Leylines */}
                {showLeylines &&
                  map.leylines?.map((ley) => (
                    <g key={ley.id} className="pointer-events-none">
                      <circle
                        cx={toPxCenterX(ley.center.x)}
                        cy={toPxCenterY(ley.center.y)}
                        r={ley.radius * cellSize}
                        fill="rgba(6, 182, 212, 0.16)"
                        stroke="#22d3ee"
                        strokeWidth={1.3}
                      />
                      <circle
                        cx={toPxCenterX(ley.center.x)}
                        cy={toPxCenterY(ley.center.y)}
                        r={isSectorScope ? 3.5 : 2.5}
                        fill="#67e8f9"
                      />
                    </g>
                  ))}

                {/* Building Outlines (Surface view — public venues highlighted, private buildings uniform) */}
                {mapLayer === 0 &&
                  map.buildings.map((b) => {
                    const isPub = isPublicNamedBuilding(b);
                    return (
                      <rect
                        key={b.id}
                        x={toPxX(b.x)}
                        y={toPxY(b.y)}
                        width={b.width * cellSize}
                        height={b.height * cellSize}
                        fill={
                          b.category === "SHOP" && isSectorScope
                            ? "rgba(245, 158, 11, 0.14)"
                            : "none"
                        }
                        className="pointer-events-none"
                        stroke={
                          b.category === "HOTEL"
                            ? "#38bdf8"
                            : isPub
                              ? "#f59e0b"
                              : "#94a3b8"
                        }
                        strokeWidth={isPub ? (isSectorScope ? 1.5 : 1.0) : isSectorScope ? 1.0 : 0.7}
                      />
                    );
                  })}

                {/* Shop POIs (Badges in both modes; names in Current Sector mode) */}
                {mapLayer === 0 &&
                  shopBuildings.map((b) => {
                    const cx = toPxX(b.x + b.width / 2);
                    const cy = toPxY(b.y + b.height / 2);
                    return (
                      <g key={`shop_poi_${b.id}`} className="pointer-events-none">
                        <title>{b.name}</title>
                        <rect
                          x={cx - (isSectorScope ? 7 : 4)}
                          y={cy - (isSectorScope ? 7 : 4)}
                          width={isSectorScope ? 14 : 8}
                          height={isSectorScope ? 14 : 8}
                          rx={isSectorScope ? 3.5 : 2}
                          fill="#f59e0b"
                          stroke="#0b0e14"
                          strokeWidth={1.1}
                        />
                        <text
                          x={cx}
                          y={cy + (isSectorScope ? 3 : 2.3)}
                          textAnchor="middle"
                          fontSize={isSectorScope ? "8.5" : "5.5"}
                          fontWeight="bold"
                          fill="#090c12"
                        >
                          $
                        </text>
                        {isSectorScope ? (
                          <g>
                            <rect
                              x={cx - Math.min(72, Math.max(24, b.name.length * 2.9 + 6))}
                              y={cy + 9}
                              width={Math.min(144, Math.max(48, b.name.length * 5.8 + 12))}
                              height={13}
                              rx={3}
                              fill="rgba(11, 14, 20, 0.88)"
                              stroke="rgba(245, 158, 11, 0.65)"
                              strokeWidth={0.8}
                            />
                            <text
                              x={cx}
                              y={cy + 18.2}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="bold"
                              fill="#fde68a"
                            >
                              {b.name}
                            </text>
                          </g>
                        ) : null}
                      </g>
                    );
                  })}

                {/* Clickable Transit Station Pins (NO route polylines) */}
                {map.transitStations?.map((st) => {
                  if (st.mode === "SUBWAY" && !showSubway) return null;
                  if (st.mode === "BUS" && !showBus) return null;
                  if (st.mode === "FERRY" && !showFerry) return null;
                  const col =
                    st.mode === "SUBWAY" ? "#818cf8" : st.mode === "BUS" ? "#f59e0b" : "#22d3ee";
                  const isSel = selectedStationId === st.id;
                  const isHere = nearbyStation?.id === st.id;
                  const cx = toPxCenterX(st.pos.x);
                  const cy = toPxCenterY(st.pos.y);
                  const r = isSectorScope
                    ? isSel || isHere
                      ? 8.5
                      : 6.8
                    : isSel || isHere
                      ? 6.5
                      : 4.5;
                  return (
                    <g
                      key={st.id}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStationId(st.id);
                        setSelectedSectorId(st.sectorId);
                      }}
                    >
                      <title>{`${st.name} (${st.mode})`}</title>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={col}
                        stroke={isHere ? "#34d399" : isSel ? "#ffffff" : "#0b0e14"}
                        strokeWidth={isHere || isSel ? 2.2 : 1.1}
                      />
                      <text
                        x={cx}
                        y={cy + (isSectorScope ? 3 : 2.5)}
                        textAnchor="middle"
                        fontSize={isSectorScope ? "8" : "6.5"}
                        fontWeight="bold"
                        fill="#090c12"
                        className="pointer-events-none"
                      >
                        {st.mode === "SUBWAY" ? "M" : st.mode === "BUS" ? "B" : "F"}
                      </text>
                      {isSectorScope ? (
                        <text
                          x={cx}
                          y={cy - r - 3}
                          textAnchor="middle"
                          fontSize="8"
                          fontWeight="bold"
                          fill="#f8fafc"
                          className="pointer-events-none"
                          style={{ textShadow: "0 1px 3px #000" }}
                        >
                          {st.name}
                        </text>
                      ) : null}
                    </g>
                  );
                })}

                {/* Visible Civilians / Rivals in LOS */}
                {visibleCivilians.map((civ) => (
                  <circle
                    key={civ.publicEntityId}
                    cx={toPxCenterX(civ.pos.x)}
                    cy={toPxCenterY(civ.pos.y)}
                    r={civ.highlightedMasterName ? (isSectorScope ? 5.2 : 4) : isSectorScope ? 3.5 : 2.6}
                    fill={
                      civ.highlightedMasterName
                        ? "#f59e0b"
                        : civ.sprintedLastTurn
                          ? "#fbbf24"
                          : "#94a3b8"
                    }
                    stroke="#0b0e14"
                    strokeWidth={0.8}
                    className="pointer-events-none"
                  />
                ))}

                {/* Visible Enemy Servants in LOS */}
                {visibleServants.map((srv) => (
                  <rect
                    key={srv.publicServantId}
                    x={toPxX(srv.pos.x) - 1}
                    y={toPxY(srv.pos.y) - 1}
                    width={cellSize + 2}
                    height={cellSize + 2}
                    fill={
                      srv.visualState === "REVEALED"
                        ? "#facc15"
                        : srv.visualState === "CLASS"
                          ? "#38bdf8"
                          : "#64748b"
                    }
                    stroke="#ef4444"
                    strokeWidth={1.1}
                    className="pointer-events-none"
                  />
                ))}

                {/* Own Materialized Servant */}
                {myServantPos ? (
                  <rect
                    x={toPxX(myServantPos.x) - 1.5}
                    y={toPxY(myServantPos.y) - 1.5}
                    width={cellSize + 3}
                    height={cellSize + 3}
                    fill="#38bdf8"
                    stroke="#ffffff"
                    strokeWidth={1.4}
                    className="pointer-events-none"
                  />
                ) : null}

                {/* Global Daytime Combat Breach Pings */}
                {daytimeAlerts.map((alert) => (
                  <g key={alert.id} className="pointer-events-none">
                    <circle
                      cx={toPxCenterX(alert.pos.x)}
                      cy={toPxCenterY(alert.pos.y)}
                      r={7}
                      fill="rgba(244, 63, 94, 0.25)"
                      stroke="#f43f5e"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={toPxCenterX(alert.pos.x)}
                      cy={toPxCenterY(alert.pos.y)}
                      r={2.5}
                      fill="#fb7185"
                    />
                  </g>
                ))}

                {/* Own Master Marker */}
                <g className="pointer-events-none">
                  {isSectorScope ? (
                    <circle
                      cx={toPxCenterX(myPos.x)}
                      cy={toPxCenterY(myPos.y)}
                      r={10}
                      fill="rgba(250, 204, 21, 0.22)"
                      stroke="#facc15"
                      strokeWidth={1.2}
                    />
                  ) : null}
                  <circle
                    cx={toPxCenterX(myPos.x)}
                    cy={toPxCenterY(myPos.y)}
                    r={isSectorScope ? 5.5 : 4.2}
                    fill="#facc15"
                    stroke="#0b0e14"
                    strokeWidth={1.4}
                  />
                </g>
              </svg>
            </div>
          </div>

          {/* District & Station Inspector Sidebar */}
          <div className="flex flex-col gap-3 rounded-lg border border-white/10 bg-[#0a0e16] p-3 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                City Inspector
              </div>
              <p className="mt-0.5 text-[11px] text-[#8f98a8]">
                Click any sector or transit marker (M / B / F) to inspect routes and board.
              </p>
            </div>

            {selectedStation ? (
              <div className="space-y-2 rounded border border-white/10 bg-black/30 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#f6eedc]">{selectedStation.name}</span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                    {selectedStation.mode} · L{selectedStation.pos.z}
                  </span>
                </div>
                <div className="text-[11px] text-[#9ba3b4]">
                  Sector {selectedStation.sectorId} · ({selectedStation.pos.x}, {selectedStation.pos.y})
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase text-[#7e8799]">
                    Connected Stops:
                  </div>
                  {selectedStation.connectedStationIds.map((cid) => {
                    const dest = getTransitStationById(map, cid);
                    if (!dest) return null;
                    return (
                      <div key={cid} className="text-[11px] text-[#d7cfbc]">
                        • S{dest.sectorId} {dest.name}
                      </div>
                    );
                  })}
                </div>
                {nearbyStation &&
                nearbyStation.id !== selectedStation.id &&
                nearbyStation.connectedStationIds.includes(selectedStation.id) &&
                onBoardTransit ? (
                  <button
                    type="button"
                    disabled={!transitOpen}
                    onClick={() => {
                      onBoardTransit({
                        fromStationId: nearbyStation.id,
                        toStationId: selectedStation.id,
                        mode: nearbyStation.mode,
                      });
                      onClose();
                    }}
                    className={`w-full rounded border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      transitOpen
                        ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/35"
                        : "cursor-not-allowed border-rose-400/30 bg-rose-950/40 text-rose-300"
                    }`}
                  >
                    {transitOpen
                      ? `Board ${nearbyStation.mode} → ${selectedStation.name}`
                      : "Closed at Night"}
                  </button>
                ) : null}
                {debugEnabled && onDebugTeleport ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDebugTeleport(selectedStation.pos);
                      onClose();
                    }}
                    className="w-full rounded border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-400/25"
                  >
                    [Dev] Jump to Station
                  </button>
                ) : null}
              </div>
            ) : null}

            {selectedSector ? (
              <div className="space-y-1.5 rounded border border-white/10 bg-black/30 p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="font-bold text-amber-300">
                    S{selectedSector.id} · {selectedSector.name}
                  </div>
                  {endgameEscalation?.day12Active &&
                  endgameEscalation.grailSectorId === selectedSector.id ? (
                    <span className="rounded border border-amber-300/70 bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                      ♛ Grail Site
                    </span>
                  ) : null}
                </div>
                <div className="text-[11px] text-[#d7cfbc]">
                  Shop: <strong className="text-white">{selectedSector.shopName}</strong>
                </div>
                <div className="text-[11px] text-[#9ba3b4]">
                  NPC Traffic: <strong>{selectedSector.npcTraffic}</strong> · Preset{" "}
                  <strong>{selectedSector.presetCode}</strong>
                </div>
                {map.leylines?.find((l) => l.sectorId === selectedSector.id) ? (
                  <div className="text-[11px] text-cyan-300">
                    ✦ {map.leylines.find((l) => l.sectorId === selectedSector.id)!.name}
                  </div>
                ) : null}
                {endgameEscalation?.day10Active ? (
                  <div className="mt-1.5 space-y-1 border-t border-white/10 pt-1.5">
                    {(() => {
                      const dInfo = endgameEscalation.districtCounts.find(
                        (d) => d.sectorId === selectedSector.id,
                      );
                      if (!dInfo) return null;
                      return (
                        <>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#9ba3b4]">Alive Masters:</span>
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                              {dInfo.aliveMasterCount}
                            </span>
                          </div>
                          {dInfo.knownMasters.length > 0 ? (
                            <div className="space-y-0.5 text-[10px] text-[#fde68a]">
                              <div className="font-semibold uppercase tracking-wider text-[#8f98a8]">
                                Known Masters (100% Intel):
                              </div>
                              {dInfo.knownMasters.map((km) => (
                                <div key={km.slotIndex} className="truncate">
                                  • #{km.slotIndex} {km.displayName}
                                  {km.masterTitle ? ` (${km.masterTitle})` : ""}
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </>
                      );
                    })()}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="rounded border border-white/10 bg-black/20 p-2.5 text-[11px] text-[#8f98a8]">
                Current Position: <strong className="text-amber-300">({myPos.x}, {myPos.y}, L{myPos.z})</strong>
                {nearbyStation ? (
                  <div className="mt-1 text-emerald-300">
                    At {nearbyStation.name} ({nearbyStation.mode})
                  </div>
                ) : null}
              </div>
            )}
            {endgameEscalation?.day10Active ? (
              <div className="space-y-1.5 rounded border border-amber-400/35 bg-amber-950/20 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Day 10+ District Roster
                  </span>
                  {endgameEscalation.day12Active && endgameEscalation.grailSectorId ? (
                    <span className="rounded border border-amber-300/60 bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                      ♛ S{endgameEscalation.grailSectorId}
                    </span>
                  ) : null}
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1 text-[10px]">
                  {endgameEscalation.districtCounts.map((d) => {
                    const sec = map.sectors?.find((s) => s.id === d.sectorId);
                    const isGrail =
                      endgameEscalation.day12Active &&
                      endgameEscalation.grailSectorId === d.sectorId;
                    return (
                      <div
                        key={d.sectorId}
                        className={`rounded border px-2 py-1 ${
                          isGrail
                            ? "border-amber-300/60 bg-amber-500/15"
                            : "border-white/10 bg-black/30"
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span className={isGrail ? "text-amber-200" : "text-[#d7cfbc]"}>
                            {isGrail ? "♛ " : ""}S{d.sectorId} {sec?.name ?? ""}
                          </span>
                          <span className="font-mono text-amber-300">
                            {d.aliveMasterCount}
                          </span>
                        </div>
                        {d.knownMasters.length > 0 ? (
                          <div className="mt-0.5 text-[9.5px] text-amber-100/90">
                            {d.knownMasters
                              .map((km) => `${km.displayName}${km.masterTitle ? ` (${km.masterTitle})` : ""}`)
                              .join(", ")}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[10px] text-[#9ba3b4]">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#facc15]" /> You (L{myPos.z})
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-flex h-3 w-3 items-center justify-center rounded-sm bg-[#f59e0b] text-[8px] font-bold text-[#090c12]">
              $
            </span>{" "}
            Shop POI
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#818cf8]" /> Subway (L-1)
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#f59e0b]" /> Bus Stop
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#22d3ee]" /> Ferry Dock
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full border border-cyan-400 bg-cyan-500/30" />{" "}
            Leyline (4)
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 border border-amber-400" />{" "}
            Public Venue
          </span>
        </div>
      </div>
    </div>
  );
}
