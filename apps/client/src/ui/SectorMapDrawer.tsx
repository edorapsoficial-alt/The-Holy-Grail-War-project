import { useEffect, useMemo, useRef, useState } from "react";
import {
  canUsePublicTransit,
  getNearbyTransitStation,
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
 * - Surface (Layer 0) & Underground Subway (Layer -1) toggle
 * - Interactive Subway, Bus Loop & Ferry routes + clickable stations & sectors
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
}: SectorMapDrawerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mapLayer, setMapLayer] = useState<0 | -1>(myPos.z === -1 ? -1 : 0);
  const [showSubway, setShowSubway] = useState(true);
  const [showBus, setShowBus] = useState(true);
  const [showFerry, setShowFerry] = useState(true);
  const [showLeylines, setShowLeylines] = useState(true);
  const [selectedSectorId, setSelectedSectorId] = useState<number | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMapLayer(myPos.z === -1 ? -1 : 0);
    }
  }, [isOpen, myPos.z]);

  const cellSize = map.width >= 100 ? 3.5 : map.width >= 64 ? 5 : 14;
  const widthPx = map.width * cellSize;
  const heightPx = map.height * cellSize;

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

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#090c12";
    ctx.fillRect(0, 0, widthPx, heightPx);

    const surfaceGrid = map.layers[0];
    if (mapLayer === -1) {
      // Dimmed city silhouette underneath + bright Layer -1 Subway chambers & tunnels
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const surf = surfaceGrid[y][x];
          ctx.fillStyle = surf === "WATER" ? "#091524" : "#121722";
          ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);

          const under = map.undergroundLayer?.[y]?.[x] ?? "EMPTY";
          if (under !== "EMPTY") {
            ctx.fillStyle = TILE_FILL[under] ?? "#4f46e5";
            ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
          }
        }
      }
    } else {
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const tile = surfaceGrid[y][x];
          ctx.fillStyle = TILE_FILL[tile] ?? "#11151f";
          ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        }
      }
    }
  }, [isOpen, map, mapLayer, cellSize, widthPx, heightPx]);

  if (!isOpen) return null;

  const stationById = new Map((map.transitStations ?? []).map((s) => [s.id, s]));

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
            <h2 className="font-fate-serif text-xl font-bold text-[#f6eedc]">{map.name}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                {/* 8 Sector Boundaries & Clickable Labels */}
                {map.sectors?.map((s) => {
                  const isSel = selectedSectorId === s.id;
                  const districtInfo = endgameEscalation?.day10Active
                    ? endgameEscalation.districtCounts.find((d) => d.sectorId === s.id)
                    : undefined;
                  const isGrailSector = Boolean(
                    endgameEscalation?.day12Active && endgameEscalation.grailSectorId === s.id,
                  );
                  const labelX = (s.centerPoint.x + 0.5) * cellSize;
                  const labelY =
                    (s.centerPoint.y - (s.hexRadius ? s.hexRadius * 0.64 : 16)) * cellSize;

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
                                .map((v) => `${(v.x + 0.5) * cellSize},${(v.y + 0.5) * cellSize}`)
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
                              .map((v) => `${(v.x + 0.5) * cellSize},${(v.y + 0.5) * cellSize}`)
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
                            cx={(s.centerPoint.x + 0.5) * cellSize}
                            cy={(s.centerPoint.y + 0.5) * cellSize}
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
                        fontSize="8"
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
                        cx={(ley.center.x + 0.5) * cellSize}
                        cy={(ley.center.y + 0.5) * cellSize}
                        r={ley.radius * cellSize}
                        fill="rgba(6, 182, 212, 0.16)"
                        stroke="#22d3ee"
                        strokeWidth={1.3}
                      />
                      <circle
                        cx={(ley.center.x + 0.5) * cellSize}
                        cy={(ley.center.y + 0.5) * cellSize}
                        r={2.5}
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
                        x={b.x * cellSize}
                        y={b.y * cellSize}
                        width={b.width * cellSize}
                        height={b.height * cellSize}
                        fill="none"
                        className="pointer-events-none"
                        stroke={
                          b.category === "HOTEL"
                            ? "#38bdf8"
                            : isPub
                              ? "#f59e0b"
                              : "#94a3b8"
                        }
                        strokeWidth={isPub ? 1.0 : 0.7}
                      />
                    );
                  })}

                {/* Public Transit Route Lines */}
                {map.transitRoutes?.map((route) => {
                  if (route.mode === "SUBWAY" && !showSubway) return null;
                  if (route.mode === "BUS" && !showBus) return null;
                  if (route.mode === "FERRY" && !showFerry) return null;
                  const pts = route.stationIds
                    .map((id) => stationById.get(id))
                    .filter((s): s is NonNullable<typeof s> => Boolean(s));
                  if (pts.length < 2) return null;
                  const d =
                    pts
                      .map(
                        (st, idx) =>
                          `${idx === 0 ? "M" : "L"} ${(st.pos.x + 0.5) * cellSize} ${(st.pos.y + 0.5) * cellSize}`,
                      )
                      .join(" ") + (route.isLoop ? " Z" : "");
                  return (
                    <path
                      key={route.id}
                      d={d}
                      fill="none"
                      stroke={route.colorHex}
                      strokeWidth={route.mode === "SUBWAY" ? 2.2 : 1.7}
                      strokeDasharray={
                        route.mode === "SUBWAY" ? "5 3" : route.mode === "FERRY" ? "3 3" : undefined
                      }
                      opacity={0.85}
                      className="pointer-events-none"
                    />
                  );
                })}

                {/* Clickable Transit Stations */}
                {map.transitStations?.map((st) => {
                  if (st.mode === "SUBWAY" && !showSubway) return null;
                  if (st.mode === "BUS" && !showBus) return null;
                  if (st.mode === "FERRY" && !showFerry) return null;
                  const col =
                    st.mode === "SUBWAY" ? "#818cf8" : st.mode === "BUS" ? "#f59e0b" : "#22d3ee";
                  const isSel = selectedStationId === st.id;
                  const isHere = nearbyStation?.id === st.id;
                  const cx = (st.pos.x + 0.5) * cellSize;
                  const cy = (st.pos.y + 0.5) * cellSize;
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
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSel || isHere ? 6.5 : 4.5}
                        fill={col}
                        stroke={isHere ? "#34d399" : isSel ? "#ffffff" : "#0b0e14"}
                        strokeWidth={isHere || isSel ? 2 : 1.1}
                      />
                      <text
                        x={cx}
                        y={cy + 2.5}
                        textAnchor="middle"
                        fontSize="6.5"
                        fontWeight="bold"
                        fill="#090c12"
                        className="pointer-events-none"
                      >
                        {st.mode === "SUBWAY" ? "M" : st.mode === "BUS" ? "B" : "F"}
                      </text>
                    </g>
                  );
                })}

                {/* Visible Civilians / Rivals in LOS */}
                {visibleCivilians.map((civ) => (
                  <circle
                    key={civ.publicEntityId}
                    cx={(civ.pos.x + 0.5) * cellSize}
                    cy={(civ.pos.y + 0.5) * cellSize}
                    r={civ.highlightedMasterName ? 4 : 2.6}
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
                    x={srv.pos.x * cellSize - 1}
                    y={srv.pos.y * cellSize - 1}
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
                    x={myServantPos.x * cellSize - 1}
                    y={myServantPos.y * cellSize - 1}
                    width={cellSize + 2}
                    height={cellSize + 2}
                    fill="#38bdf8"
                    stroke="#ffffff"
                    strokeWidth={1.2}
                    className="pointer-events-none"
                  />
                ) : null}

                {/* Global Daytime Combat Breach Pings */}
                {daytimeAlerts.map((alert) => (
                  <g key={alert.id} className="pointer-events-none">
                    <circle
                      cx={(alert.pos.x + 0.5) * cellSize}
                      cy={(alert.pos.y + 0.5) * cellSize}
                      r={7}
                      fill="rgba(244, 63, 94, 0.25)"
                      stroke="#f43f5e"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={(alert.pos.x + 0.5) * cellSize}
                      cy={(alert.pos.y + 0.5) * cellSize}
                      r={2.5}
                      fill="#fb7185"
                    />
                  </g>
                ))}

                {/* Own Master Marker */}
                <circle
                  cx={(myPos.x + 0.5) * cellSize}
                  cy={(myPos.y + 0.5) * cellSize}
                  r={4.2}
                  fill="#facc15"
                  stroke="#0b0e14"
                  strokeWidth={1.2}
                  className="pointer-events-none"
                />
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
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#818cf8]" /> Subway (L-1)
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#f59e0b]" /> Bus Loop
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
