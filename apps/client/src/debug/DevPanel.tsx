import { useMemo, useState } from "react";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeBoundedBreachTarget,
  computeFinalDamage,
  computeHitChance,
  computeIdentifyServantTarget,
  computeMasterDerived,
  computeServantDerived,
  computeTetherUpkeepMultiplier,
  getMasterRank,
  getServantRank,
  validateMasterPool,
  type CombatActorKind,
  type DeterministicReactionCheckMode,
  type DeterministicRngMode,
  type DayPhase,
  type GridCoord,
  type MasterStats,
  type MovementMode,
  type QueuedCombatAction,
  type RoomSnapshot,
  type SectorMapData,
  type ServantStats,
  type ShopCatalogItemId,
  type ShopType,
  type TransitMode,
} from "@hgw/shared";
import type { ConnectionStatus, WsPacketMetrics } from "../net/roomClient.js";
import { CombatDebugTab } from "./CombatDebugTab.js";
import { MapDebugTab } from "./MapDebugTab.js";
import { NetworkDebugTab } from "./NetworkDebugTab.js";
import { TooltipTesterTab } from "./TooltipTesterTab.js";
import { TurnDebugTab } from "./TurnDebugTab.js";
import { FogNpcDebugTab } from "./FogNpcDebugTab.js";
import { BoundedFieldDebugTab } from "./BoundedFieldDebugTab.js";
import { InvestigationNewsDebugTab } from "./InvestigationNewsDebugTab.js";
import { SleepSealsDebugTab } from "./SleepSealsDebugTab.js";
import { EconomyShopsDebugTab } from "./EconomyShopsDebugTab.js";
import {
  VisualPolishDebugTab,
  type VisualPolishDebugTabProps,
} from "./VisualPolishDebugTab.js";

interface DevPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMasterId: string;
  selectedServantId: string;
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
  netStatus: ConnectionStatus;
  roomSnapshot: RoomSnapshot | null;
  roomPlayerId: string | null;
  reconnectToken: string | null;
  pingMs: number | null;
  netError: string | null;
  rawLastSnapshotJson: string | null;
  showChatRadii: boolean;
  onToggleChatRadii: (enabled: boolean) => void;
  onOpenLobby: () => void;
  onSimulateDrop: () => void;
  onDisconnectRoom: () => void;
  onEndMatch: () => void;
  onStartMatch: () => void;
  onSetTimerPaused: (paused: boolean) => void;
  onForceResolveTurn: () => void;
  onSetMovementMode: (mode: MovementMode, targetPlayerId?: string) => void;
  onSetGmHighlight: (enabled: boolean) => void;
  onSetNotebookProgress: (
    targetSlotIndex: number,
    progress: { masterPts?: number; servantPts?: number; basePts?: number },
  ) => void;
  showTetherRadius: boolean;
  onToggleTetherRadius: (value: boolean) => void;
  onRefillResources: (targetAll?: boolean) => void;
  onResetCooldowns: (targetAll?: boolean) => void;
  onSetRngMode: (mode: DeterministicRngMode) => void;
  onSetReactionCheckMode: (mode: DeterministicReactionCheckMode) => void;
  onResetInvestigationStreak: (targetAll?: boolean) => void;
  onToggleDayNight: () => void;
  onAdvanceDay: () => void;
  onSpawnDummy: (remove?: boolean, masterId?: string, servantMaterialized?: boolean) => void;
  showDistrictOverlay: boolean;
  onToggleDistrictOverlay: (value: boolean) => void;
  showTransitRoutes: boolean;
  onToggleTransitRoutes: (value: boolean) => void;
  onJumpNearestStation: (mode?: TransitMode) => void;
  dayPhase: DayPhase;
  onTeleportSector: (sectorId: number) => void;
  onForceMapPreset: (preset: "A" | "B" | "C" | "RANDOM") => void;
  activePresetSeed: string;
  showBoundedScanRadius: boolean;
  onToggleBoundedScanRadius: (value: boolean) => void;
  onSetBoundedLevel: (
    level: 0 | 1 | 2 | 3 | 4,
    targetSlotIndex?: number,
    bruteForce?: boolean,
  ) => void;
  onGrantBoundedKits: () => void;
  onTeleportBaseEligible: () => void;
  onTriggerNightBaseRoll: () => void;
  onRefillSeals: (targetAll?: boolean) => void;
  onTriggerAntiCampingContract: (targetSlotIndex?: number) => void;
  onSimulateSleepAmbush: (targetSlotIndex?: number) => void;
  onTeleportChurch: () => void;
  onTeleportHotel: () => void;
  onOpenContractsModal: () => void;
  onKillNearbyNpc: () => void;
  onPublishNewspaperNow: () => void;
  onTeleportNewspaperStand: () => void;
  onOpenNewspaper: () => void;
  showShopTrafficOverlay: boolean;
  onToggleShopTrafficOverlay: (value: boolean) => void;
  onAddYen: (amount?: number) => void;
  onGrantAllItems: () => void;
  onTeleportShop: (shopType: ShopType) => void;
  onRerollBlackMarket: () => void;
  onGrantBlackMarketItem: (itemId: ShopCatalogItemId) => void;
  onSpawnFootprintTrails: () => void;
  onSwapMaster: (masterId: string) => void;
  onSwapServant: (servantId: string) => void;
  onFillServantMana: () => void;
  onRefillBlackKeys: () => void;
  onGrantManaJewels: () => void;
  onDrainServantMana: () => void;
  onDrainMasterMana: () => void;
  onSpawnNearbyNpc: () => void;
  onDamageDummy: () => void;
  onDebugConfigureDummy?: (opts: {
    masterId?: string;
    servantId?: string;
    servantMaterialized?: boolean;
    hpPct?: number;
    servantHpPct?: number;
    distanceTiles?: number;
  }) => void;
  onDebugSetDummyAction?: (
    action: QueuedCombatAction | null,
    actor?: CombatActorKind,
    movePath?: GridCoord[],
  ) => void;
  onDebugSpawnEnemyBounded?: (opts?: {
    level?: 1 | 2 | 3 | 4;
    targetSlotIndex?: number;
    buildingId?: string;
  }) => void;
  onDebugInspectEnemyView?: (enabled?: boolean, targetSlotIndex?: number) => void;
  onDebugForceDawn?: () => void;
  onDebugAddEnemyNotebook?: (opts: {
    targetSlotIndex?: number;
    masterPts?: number;
    servantPts?: number;
    basePts?: number;
  }) => void;
  onDebugSimulateTetherOut?: (distanceTiles?: number, consecutiveTurnsOut?: number) => void;
  onDebugTestDeathstruck?: (lethalDamage?: number) => void;
  onDebugResetDeathstruck?: (tokens?: number) => void;
  showNpcRouteOverlay: boolean;
  onToggleNpcRouteOverlay: (enabled: boolean) => void;
  onInspectNpcRoute: (npcId: string | null) => void;
  onFastForwardNpcs: (turns?: number) => void;
  onSpawnNpcCluster?: (count?: number) => void;
  onReturnToMainMenu?: () => void;
  onResetSavedSettings?: () => void;
  onPreviewLobbyState?: (mode: "host" | "guest" | "full7") => void;
  onForceAllReady?: () => void;
  onSkipOrReplayIntro?: (mode: "SKIP" | "REPLAY") => void;
  wsMetrics?: WsPacketMetrics;
  debugMultiTabBypass?: boolean;
  onDebugSetMultiTabBypass?: (enabled: boolean) => void;
  onDebugJumpDay?: (targetDay: 10 | 12 | 14, targetPhase?: "DAY" | "NIGHT") => void;
  visualsUx: VisualPolishDebugTabProps;
}

type SimMode = "master" | "servant";
type DockSide = "right" | "left" | "bottom";
export type DevTabId =
  | "map"
  | "network"
  | "turn"
  | "fog"
  | "combat"
  | "bounded"
  | "sleep_seals"
  | "investigate_news"
  | "economy_shops"
  | "visuals_ux"
  | "scaling"
  | "tooltips";

const DEV_TABS: ReadonlyArray<{ id: DevTabId; label: string }> = [
  { id: "map", label: "Map & Layers" },
  { id: "network", label: "Network & Room" },
  { id: "turn", label: "Turn / WEGO" },
  { id: "fog", label: "NPCs & Fog" },
  { id: "combat", label: "Combat (1.5.1)" },
  { id: "bounded", label: "Bounded (2.2.1)" },
  { id: "sleep_seals", label: "Sleep & Seals (2.2.2)" },
  { id: "investigate_news", label: "Investigate (2.3.1)" },
  { id: "economy_shops", label: "Economy (2.3.2)" },
  { id: "visuals_ux", label: "Visuals & UX (2.7)" },
  { id: "scaling", label: "Scaling Calc" },
  { id: "tooltips", label: "Tooltip Tester" },
];

/**
 * Floating & dockable developer panel (toggled via F9) gated behind VITE_ENABLE_DEBUG_TOOLS.
 * Designed as an extensible tabbed shell so each phase/subphase adds its own debug tools.
 */
export function DevPanel({
  isOpen,
  onClose,
  selectedMasterId,
  selectedServantId,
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
  netStatus,
  roomSnapshot,
  roomPlayerId,
  reconnectToken,
  pingMs,
  netError,
  rawLastSnapshotJson,
  showChatRadii,
  onToggleChatRadii,
  onOpenLobby,
  onSimulateDrop,
  onDisconnectRoom,
  onEndMatch,
  onStartMatch,
  onSetTimerPaused,
  onForceResolveTurn,
  onSetMovementMode,
  onSetGmHighlight,
  onSetNotebookProgress,
  showTetherRadius,
  onToggleTetherRadius,
  onRefillResources,
  onResetCooldowns,
  onSetRngMode,
  onSetReactionCheckMode,
  onResetInvestigationStreak,
  onToggleDayNight,
  onAdvanceDay,
  onSpawnDummy,
  showDistrictOverlay,
  onToggleDistrictOverlay,
  showTransitRoutes,
  onToggleTransitRoutes,
  onJumpNearestStation,
  dayPhase,
  onTeleportSector,
  onForceMapPreset,
  activePresetSeed,
  showBoundedScanRadius,
  onToggleBoundedScanRadius,
  onSetBoundedLevel,
  onGrantBoundedKits,
  onTeleportBaseEligible,
  onTriggerNightBaseRoll,
  onRefillSeals,
  onTriggerAntiCampingContract,
  onSimulateSleepAmbush,
  onTeleportChurch,
  onTeleportHotel,
  onOpenContractsModal,
  onKillNearbyNpc,
  onPublishNewspaperNow,
  onTeleportNewspaperStand,
  onOpenNewspaper,
  showShopTrafficOverlay,
  onToggleShopTrafficOverlay,
  onAddYen,
  onGrantAllItems,
  onTeleportShop,
  onRerollBlackMarket,
  onGrantBlackMarketItem,
  onSpawnFootprintTrails,
  onSwapMaster,
  onSwapServant,
  onFillServantMana,
  onRefillBlackKeys,
  onGrantManaJewels,
  onDrainServantMana,
  onDrainMasterMana,
  onSpawnNearbyNpc,
  onDamageDummy,
  onDebugConfigureDummy,
  onDebugSetDummyAction,
  onDebugSpawnEnemyBounded,
  onDebugInspectEnemyView,
  onDebugForceDawn,
  onDebugAddEnemyNotebook,
  onDebugSimulateTetherOut,
  onDebugTestDeathstruck,
  onDebugResetDeathstruck,
  showNpcRouteOverlay,
  onToggleNpcRouteOverlay,
  onInspectNpcRoute,
  onFastForwardNpcs,
  onSpawnNpcCluster,
  onReturnToMainMenu,
  onResetSavedSettings,
  onPreviewLobbyState,
  onForceAllReady,
  onSkipOrReplayIntro,
  wsMetrics,
  debugMultiTabBypass,
  onDebugSetMultiTabBypass,
  onDebugJumpDay,
  visualsUx,
}: DevPanelProps) {
  const [activeTab, setActiveTab] = useState<DevTabId>("map");
  const [dockSide, setDockSide] = useState<DockSide>("right");
  const [simMode, setSimMode] = useState<SimMode>("master");

  // Master simulator state
  const [masterStats, setMasterStats] = useState<MasterStats>({
    str: 35,
    agi: 75,
    mc: 20,
    end: 40,
    int: 35,
    aim: 95,
  });
  const [kireiScaling, setKireiScaling] = useState(false);
  const [waverBonus, setWaverBonus] = useState(false);

  // Servant simulator state
  const [servantStats, setServantStats] = useState<ServantStats>({
    str: 600,
    end: 600,
    agi: 620,
    mana: 800,
    lck: 840,
    aim: 580,
  });
  const [servantMov, setServantMov] = useState(6);
  const [tetherLimit, setTetherLimit] = useState(15);
  const [tetherDist, setTetherDist] = useState(15);

  // Quick combat calculator state
  const [rawDamage, setRawDamage] = useState(100);
  const [entityMult, setEntityMult] = useState<number>(1);
  const [isCrit, setIsCrit] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);
  const [isRooftop, setIsRooftop] = useState(false);
  const [targetEndPct, setTargetEndPct] = useState(15);
  const [targetDodgePct, setTargetDodgePct] = useState(20);
  const [attackerHitPct, setAttackerHitPct] = useState(85);

  const masterPool = useMemo(() => validateMasterPool(masterStats), [masterStats]);
  const masterDerived = useMemo(
    () =>
      computeMasterDerived(masterStats, {
        kireiScaling,
        waverNotebookBonus: waverBonus ? 0.25 : 0,
        waverBreachBonus: waverBonus ? 20 : 0,
      }),
    [masterStats, kireiScaling, waverBonus],
  );

  const servantDerived = useMemo(
    () =>
      computeServantDerived(servantStats, {
        mov: servantMov,
        range: 1,
        tetherRange: tetherLimit,
      }),
    [servantStats, servantMov, tetherLimit],
  );

  const finalHit = useMemo(() => {
    if (isSleeping) return 100;
    return computeHitChance(attackerHitPct, targetDodgePct, isRooftop ? 10 : 0);
  }, [attackerHitPct, targetDodgePct, isRooftop, isSleeping]);

  const finalDmg = useMemo(() => {
    const critMult = isSleeping ? 2 : isCrit ? 1.5 : 1;
    return computeFinalDamage({
      rawDamage,
      critMult,
      entityMult,
      targetEndReductionPct: targetEndPct,
    });
  }, [rawDamage, isCrit, isSleeping, entityMult, targetEndPct]);

  if (!isOpen || import.meta.env.VITE_ENABLE_DEBUG_TOOLS !== "true") return null;

  const loadSelectedMaster = () => {
    const m = FATE_ZERO_MASTERS.find((x) => x.id === selectedMasterId);
    if (!m) return;
    setSimMode("master");
    setMasterStats({ ...m.stats });
    setKireiScaling(Boolean(m.passiveFlags?.kireiScaling));
    setWaverBonus(Boolean(m.passiveFlags?.waverNotebookBonus));
  };

  const loadSelectedServant = () => {
    const s = FATE_ZERO_SERVANTS.find((x) => x.id === selectedServantId);
    if (!s) return;
    setSimMode("servant");
    setServantStats({ ...s.stats });
    setServantMov(s.mov);
    setTetherLimit(s.tetherRange);
    setTetherDist(s.tetherRange);
  };

  const dockContainerClass =
    dockSide === "bottom"
      ? "fixed inset-x-4 bottom-4 z-50 flex h-[46vh] flex-col rounded-xl border border-amber-400/50 bg-[#0d111a]/95 shadow-2xl backdrop-blur"
      : dockSide === "left"
        ? "fixed inset-y-4 left-4 z-50 flex w-[450px] max-w-[94vw] flex-col rounded-xl border border-amber-400/50 bg-[#0d111a]/95 shadow-2xl backdrop-blur"
        : "fixed inset-y-4 right-4 z-50 flex w-[450px] max-w-[94vw] flex-col rounded-xl border border-amber-400/50 bg-[#0d111a]/95 shadow-2xl backdrop-blur";

  return (
    <div className={dockContainerClass}>
      {/* Header & Dock Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 px-4 py-2.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="text-xs font-bold uppercase tracking-widest text-amber-300">
              DevPanel (F9)
            </span>
          </div>
          <p className="text-[11px] text-[#8f98a8]">
            Debug Shell — State 1 · Subphase 1.3.1
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Dock selector */}
          <div className="flex rounded border border-white/15 bg-[#131824] p-0.5 text-[10px]">
            {(["left", "bottom", "right"] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => setDockSide(side)}
                className={`rounded px-2 py-0.5 font-semibold capitalize ${
                  dockSide === side
                    ? "bg-amber-400/25 text-amber-200"
                    : "text-[#8f98a8] hover:text-white"
                }`}
              >
                {side}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded border border-white/15 px-2 py-1 text-xs text-[#b8b09c] hover:bg-white/10"
          >
            Close
          </button>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1 border-b border-white/10 bg-[#0a0d14] px-4 py-1.5">
        {DEV_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
              activeTab === t.id
                ? "bg-amber-400 text-[#0b0e14]"
                : "text-[#9ba3b4] hover:bg-white/5 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 text-xs">
        {activeTab === "map" ? (
          <MapDebugTab
            map={map}
            activeUnitKey={activeUnitKey}
            onSwapPerspective={onSwapPerspective}
            unitPos={unitPos}
            otherUnitPos={otherUnitPos}
            onMoveUnit={onMoveUnit}
            showGridCoords={showGridCoords}
            onToggleGridCoords={onToggleGridCoords}
            xRayBuildings={xRayBuildings}
            onToggleXRayBuildings={onToggleXRayBuildings}
            dimOtherLayers={dimOtherLayers}
            onToggleDimOtherLayers={onToggleDimOtherLayers}
            fogEnabled={fogEnabled}
            onToggleFog={onToggleFog}
            showLosOverlay={showLosOverlay}
            onToggleLosOverlay={onToggleLosOverlay}
            onCenterCamera={onCenterCamera}
            showDistrictOverlay={showDistrictOverlay}
            onToggleDistrictOverlay={onToggleDistrictOverlay}
            showTransitRoutes={showTransitRoutes}
            onToggleTransitRoutes={onToggleTransitRoutes}
            onJumpNearestStation={onJumpNearestStation}
            dayPhase={dayPhase}
            onToggleDayNight={onToggleDayNight}
            onTeleportSector={onTeleportSector}
            onForceMapPreset={onForceMapPreset}
            activePresetSeed={activePresetSeed}
          />
        ) : activeTab === "network" ? (
          <NetworkDebugTab
            status={netStatus}
            snapshot={roomSnapshot}
            playerId={roomPlayerId}
            reconnectToken={reconnectToken}
            pingMs={pingMs}
            lastError={netError}
            wsMetrics={wsMetrics}
            debugMultiTabBypass={debugMultiTabBypass}
            onDebugSetMultiTabBypass={onDebugSetMultiTabBypass}
            onOpenLobby={onOpenLobby}
            onSimulateDrop={onSimulateDrop}
            onDisconnect={onDisconnectRoom}
            onEndMatch={onEndMatch}
            onReturnToMainMenu={onReturnToMainMenu}
            onResetSavedSettings={onResetSavedSettings}
            onPreviewLobbyState={onPreviewLobbyState}
            onForceAllReady={onForceAllReady}
            onSkipOrReplayIntro={onSkipOrReplayIntro}
          />
        ) : activeTab === "turn" ? (
          <TurnDebugTab
            snapshot={roomSnapshot}
            playerId={roomPlayerId}
            onOpenLobby={onOpenLobby}
            onStartMatch={onStartMatch}
            onSetTimerPaused={onSetTimerPaused}
            onForceResolveTurn={onForceResolveTurn}
            onSetMovementMode={onSetMovementMode}
            onEndMatch={onEndMatch}
            onDebugJumpDay={onDebugJumpDay}
          />
        ) : activeTab === "fog" ? (
          <FogNpcDebugTab
            snapshot={roomSnapshot}
            playerId={roomPlayerId}
            rawLastSnapshotJson={rawLastSnapshotJson}
            showChatRadii={showChatRadii}
            onToggleChatRadii={onToggleChatRadii}
            onOpenLobby={onOpenLobby}
            onSetGmHighlight={onSetGmHighlight}
            onSetNotebookProgress={onSetNotebookProgress}
            showNpcRouteOverlay={showNpcRouteOverlay}
            onToggleNpcRouteOverlay={onToggleNpcRouteOverlay}
            onInspectNpcRoute={onInspectNpcRoute}
            onFastForwardNpcs={onFastForwardNpcs}
            onSpawnNpcCluster={onSpawnNpcCluster}
          />
        ) : activeTab === "combat" ? (
          <CombatDebugTab
            roomSnapshot={roomSnapshot}
            roomPlayerId={roomPlayerId}
            showTetherRadius={showTetherRadius}
            onToggleTetherRadius={onToggleTetherRadius}
            onRefillResources={onRefillResources}
            onResetCooldowns={onResetCooldowns}
            onSetRngMode={onSetRngMode}
            onSetReactionCheckMode={onSetReactionCheckMode}
            onResetInvestigationStreak={onResetInvestigationStreak}
            onToggleDayNight={onToggleDayNight}
            onAdvanceDay={onAdvanceDay}
            onSpawnDummy={onSpawnDummy}
            onSwapMaster={onSwapMaster}
            onSwapServant={onSwapServant}
            onFillServantMana={onFillServantMana}
            onRefillBlackKeys={onRefillBlackKeys}
            onGrantManaJewels={onGrantManaJewels}
            onDrainServantMana={onDrainServantMana}
            onDrainMasterMana={onDrainMasterMana}
            onSpawnNearbyNpc={onSpawnNearbyNpc}
            onDamageDummy={onDamageDummy}
            onDebugConfigureDummy={onDebugConfigureDummy}
            onDebugSetDummyAction={onDebugSetDummyAction}
            onDebugSpawnEnemyBounded={onDebugSpawnEnemyBounded}
            onDebugInspectEnemyView={onDebugInspectEnemyView}
            onDebugForceDawn={onDebugForceDawn}
            onDebugAddEnemyNotebook={onDebugAddEnemyNotebook}
            onDebugSimulateTetherOut={onDebugSimulateTetherOut}
            onDebugTestDeathstruck={onDebugTestDeathstruck}
            onDebugResetDeathstruck={onDebugResetDeathstruck}
          />
        ) : activeTab === "bounded" ? (
          <BoundedFieldDebugTab
            roomSnapshot={roomSnapshot}
            roomPlayerId={roomPlayerId}
            showBoundedScanRadius={showBoundedScanRadius}
            onToggleBoundedScanRadius={onToggleBoundedScanRadius}
            onSetBoundedLevel={onSetBoundedLevel}
            onGrantBoundedKits={onGrantBoundedKits}
            onTeleportBaseEligible={onTeleportBaseEligible}
            onTriggerNightBaseRoll={onTriggerNightBaseRoll}
            onSetReactionCheckMode={onSetReactionCheckMode}
            onSetNotebookProgress={onSetNotebookProgress}
          />
        ) : activeTab === "sleep_seals" ? (
          <SleepSealsDebugTab
            roomSnapshot={roomSnapshot}
            roomPlayerId={roomPlayerId}
            onRefillSeals={onRefillSeals}
            onTriggerAntiCampingContract={onTriggerAntiCampingContract}
            onSimulateSleepAmbush={onSimulateSleepAmbush}
            onTeleportChurch={onTeleportChurch}
            onTeleportHotel={onTeleportHotel}
            onToggleDayNight={onToggleDayNight}
            onOpenContractsModal={onOpenContractsModal}
          />
        ) : activeTab === "investigate_news" ? (
          <InvestigationNewsDebugTab
            roomSnapshot={roomSnapshot}
            onSetReactionCheckMode={onSetReactionCheckMode}
            onKillNearbyNpc={onKillNearbyNpc}
            onPublishNewspaperNow={onPublishNewspaperNow}
            onTeleportNewspaperStand={onTeleportNewspaperStand}
            onToggleDayNight={onToggleDayNight}
            onAdvanceDay={onAdvanceDay}
            onOpenNewspaper={onOpenNewspaper}
            onSpawnFootprintTrails={onSpawnFootprintTrails}
          />
        ) : activeTab === "economy_shops" ? (
          <EconomyShopsDebugTab
            roomSnapshot={roomSnapshot}
            roomPlayerId={roomPlayerId}
            showShopTrafficOverlay={showShopTrafficOverlay}
            onToggleShopTrafficOverlay={onToggleShopTrafficOverlay}
            onAddYen={onAddYen}
            onGrantAllItems={onGrantAllItems}
            onTeleportShop={onTeleportShop}
            onRerollBlackMarket={onRerollBlackMarket}
            onGrantBlackMarketItem={onGrantBlackMarketItem}
          />
        ) : activeTab === "visuals_ux" ? (
          <VisualPolishDebugTab {...visualsUx} />
        ) : activeTab === "tooltips" ? (
          <TooltipTesterTab
            selectedMasterId={selectedMasterId}
            selectedServantId={selectedServantId}
          />
        ) : (
          <div className="space-y-4">
            {/* Mode Switch */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex rounded border border-white/15 bg-[#131824] p-0.5">
                <button
                  type="button"
                  onClick={() => setSimMode("master")}
                  className={`rounded px-2.5 py-1 font-semibold ${
                    simMode === "master" ? "bg-amber-400 text-[#0b0e14]" : "text-[#a69e8c]"
                  }`}
                >
                  Master (0–100)
                </button>
                <button
                  type="button"
                  onClick={() => setSimMode("servant")}
                  className={`rounded px-2.5 py-1 font-semibold ${
                    simMode === "servant" ? "bg-amber-400 text-[#0b0e14]" : "text-[#a69e8c]"
                  }`}
                >
                  Servant (0–1000)
                </button>
              </div>
              <button
                type="button"
                onClick={simMode === "master" ? loadSelectedMaster : loadSelectedServant}
                className="rounded border border-[#c8aa6e]/40 bg-[#c8aa6e]/10 px-2.5 py-1 font-semibold text-[#c8aa6e] hover:bg-[#c8aa6e]/20"
              >
                Load Active Sheet
              </button>
            </div>

            {simMode === "master" ? (
              <div className="space-y-3 rounded-lg border border-white/10 bg-[#121722] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-[#d7cfbc]">
                    Master Attributes
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono font-bold ${
                      masterPool.valid
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    Pool: {masterPool.total} / 300
                  </span>
                </div>

                {(["str", "agi", "mc", "end", "int", "aim"] as const).map((key) => (
                  <label key={key} className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="uppercase text-[#9ba3b4]">{key}</span>
                      <span className="font-mono font-bold text-[#f4ecd8]">
                        {masterStats[key]} ({getMasterRank(masterStats[key])})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={masterStats[key]}
                      onChange={(e) =>
                        setMasterStats((prev) => ({
                          ...prev,
                          [key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>
                ))}

                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="flex items-center gap-1.5 text-[#c8d0de]">
                    <input
                      type="checkbox"
                      checked={kireiScaling}
                      onChange={(e) => setKireiScaling(e.target.checked)}
                    />
                    Kirei Scaling (HP 4.5× / Sta 3.0×)
                  </label>
                  <label className="flex items-center gap-1.5 text-[#c8d0de]">
                    <input
                      type="checkbox"
                      checked={waverBonus}
                      onChange={(e) => setWaverBonus(e.target.checked)}
                    />
                    Waver (+0.25x / +20 Breach)
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 font-mono">
                  <div>
                    <div className="text-[#7e8799]">HP / Mana / Sta</div>
                    <div className="font-bold text-emerald-400">
                      {masterDerived.hpMax} / {masterDerived.manaMax} / {masterDerived.staminaMax}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7e8799]">Hit M / R</div>
                    <div className="font-bold text-amber-300">
                      {masterDerived.hitMelee}% / {masterDerived.hitRanged}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7e8799]">Notebook</div>
                    <div className="font-bold text-violet-300">{masterDerived.notebookSpeed}x</div>
                  </div>
                </div>
                <div className="rounded bg-black/25 px-2 py-1 font-mono text-[11px] text-[#9ba3b4]">
                  Move: <span className="font-bold text-sky-300">Combat {masterDerived.mov}t (Sprint {masterDerived.combatSprintMov}t)</span>{" "}
                  · <span className="font-bold text-emerald-300">Expl {masterDerived.explorationMov}t (Sprint {masterDerived.explorationSprintMov}t)</span>
                </div>

                {/* 1d100 Investigation & Breach Roll Tables */}
                <div className="space-y-1 border-t border-white/10 pt-2 text-[11px]">
                  <div className="font-semibold text-[#c8aa6e]">
                    100% Bounded Breach (1d100 &lt; Target):
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center font-mono">
                    {([1, 2, 3, 4] as const).map((lvl) => (
                      <div key={lvl} className="rounded bg-black/30 py-1">
                        Lv{lvl}:{" "}
                        <span className="font-bold text-sky-300">
                          {computeBoundedBreachTarget(masterStats.int, lvl, waverBonus ? 20 : 0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-1 font-semibold text-[#c8aa6e]">
                    Identify Servant (1d100 &lt; Target):
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center font-mono">
                    {[20, 40, 60, 80].map((pct) => (
                      <div key={pct} className="rounded bg-black/30 py-1">
                        {pct}%:{" "}
                        <span className="font-bold text-violet-300">
                          {computeIdentifyServantTarget(masterStats.int, pct)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-white/10 bg-[#121722] p-3">
                <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
                  Servant Attributes (0–1000)
                </div>

                {(["str", "end", "agi", "mana", "lck", "aim"] as const).map((key) => (
                  <label key={key} className="block space-y-1">
                    <div className="flex justify-between">
                      <span className="uppercase text-[#9ba3b4]">{key}</span>
                      <span className="font-mono font-bold text-[#f4ecd8]">
                        {servantStats[key]} ({getServantRank(servantStats[key])})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={1000}
                      step={10}
                      value={servantStats[key]}
                      onChange={(e) =>
                        setServantStats((prev) => ({
                          ...prev,
                          [key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>
                ))}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="block">
                    <span className="text-[#9ba3b4]">Tether Limit: {tetherLimit}t</span>
                    <input
                      type="range"
                      min={15}
                      max={35}
                      step={5}
                      value={tetherLimit}
                      onChange={(e) => setTetherLimit(Number(e.target.value))}
                      className="w-full accent-teal-400"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[#9ba3b4]">Current Distance: {tetherDist}t</span>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      value={tetherDist}
                      onChange={(e) => setTetherDist(Number(e.target.value))}
                      className="w-full accent-teal-400"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 font-mono">
                  <div>
                    <div className="text-[#7e8799]">HP / Mana</div>
                    <div className="font-bold text-emerald-400">
                      {servantDerived.hpMax} / {servantDerived.manaMax}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7e8799]">Hit M / R</div>
                    <div className="font-bold text-amber-300">
                      {servantDerived.hitMelee}% / {servantDerived.hitRanged}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7e8799]">Tether Upkeep</div>
                    <div className="font-bold text-teal-300">
                      {computeTetherUpkeepMultiplier(tetherDist, tetherLimit)}x
                    </div>
                  </div>
                </div>
                <div className="rounded bg-black/25 px-2 py-1 font-mono text-[11px] text-[#9ba3b4]">
                  Move: <span className="font-bold text-sky-300">Combat {servantDerived.mov}t</span>{" "}
                  · <span className="font-bold text-emerald-300">Expl {servantDerived.explorationMov}t (2×)</span>
                </div>
              </div>
            )}

            {/* Quick Combat Calculator */}
            <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#121722] p-3">
              <div className="font-bold uppercase tracking-wider text-[#d7cfbc]">
                Quick Combat Calculator
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="text-[#8f98a8]">Raw Damage</span>
                  <input
                    type="number"
                    value={rawDamage}
                    onChange={(e) => setRawDamage(Number(e.target.value))}
                    className="mt-0.5 w-full rounded border border-white/15 bg-black/40 px-2 py-1 font-mono"
                  />
                </label>
                <label>
                  <span className="text-[#8f98a8]">Entity Scaling</span>
                  <select
                    value={entityMult}
                    onChange={(e) => setEntityMult(Number(e.target.value))}
                    className="mt-0.5 w-full rounded border border-white/15 bg-black/40 px-2 py-1"
                  >
                    <option value={1}>100% (Standard / Servant→Master)</option>
                    <option value={0.5}>50% (Master→Servant basic)</option>
                    <option value={0.75}>75% (Master→Servant magic)</option>
                  </select>
                </label>
                <label>
                  <span className="text-[#8f98a8]">Attacker Hit (%)</span>
                  <input
                    type="number"
                    value={attackerHitPct}
                    onChange={(e) => setAttackerHitPct(Number(e.target.value))}
                    className="mt-0.5 w-full rounded border border-white/15 bg-black/40 px-2 py-1 font-mono"
                  />
                </label>
                <label>
                  <span className="text-[#8f98a8]">Target Dodge (%)</span>
                  <input
                    type="number"
                    value={targetDodgePct}
                    onChange={(e) => setTargetDodgePct(Number(e.target.value))}
                    className="mt-0.5 w-full rounded border border-white/15 bg-black/40 px-2 py-1 font-mono"
                  />
                </label>
                <label>
                  <span className="text-[#8f98a8]">Target END Mitigation (%)</span>
                  <input
                    type="number"
                    value={targetEndPct}
                    onChange={(e) => setTargetEndPct(Number(e.target.value))}
                    className="mt-0.5 w-full rounded border border-white/15 bg-black/40 px-2 py-1 font-mono"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={isCrit}
                    onChange={(e) => setIsCrit(e.target.checked)}
                  />
                  Crit (1.5×)
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={isSleeping}
                    onChange={(e) => setIsSleeping(e.target.checked)}
                  />
                  Sleeping (100% / 2×)
                </label>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={isRooftop}
                    onChange={(e) => setIsRooftop(e.target.checked)}
                  />
                  Rooftop (+10% Hit)
                </label>
              </div>

              <div className="flex items-center justify-between rounded bg-black/40 px-3 py-2 font-mono">
                <span>
                  Final Hit: <strong className="text-amber-300">{finalHit}%</strong>
                </span>
                <span>
                  Final Damage: <strong className="text-orange-400">{finalDmg} HP</strong>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
