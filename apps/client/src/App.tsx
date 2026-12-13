import { useEffect, useMemo, useState } from "react";
import {
  CREST_WORMS_MANA_TRANSFER_HP_MULT,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  STANDARD_MANA_TRANSFER_MIN,
  areSectorsSameOrAdjacent,
  computeCrestWormsManaPayment,
  computeMasterDerived,
  computeReachableTiles,
  computeSmokeBlockedTileKeys,
  createCityMap,
  createEmptyInventory,
  findShortestPath,
  generateRandomCityPresetSeed,
  getAffordableSprintSteps,
  getArtoriaLeapTargetLayer,
  getBuildingAt,
  getConsumableDefinition,
  getDailyStipendYen,
  getEffectiveSkillRange,
  getLeylineAt,
  getMasterMoveBudget,
  getMinSprintStepCost,
  getMobilityGearMoveBonus,
  getMobilityGearSprintMultiplier,
  getNearestTransitStation,
  getNearestWalkableTile,
  getSectorAt,
  getServantMoveBudget,
  getSkillExecutionSpec,
  getTransitStationById,
  getVisionRadius,
  hasLineOfSight,
  isMasterAdjacentForLeap,
  isPosInsideBuildingInterior,
  isPosOnBuildingFootprint,
  isPublicNamedBuilding,
  isTileWalkable,
  isValidArtoriaLeapTarget,
  isValidCommandSealTeleportTarget,
  isInsideChurchBuilding,
  normalizeCityPresetSeed,
  tileKey,
  type ActionSlot,
  type ActiveStatus,
  type CombatActorKind,
  type CombatSkillMode,
  type ConsumableItemId,
  type DayPhase,
  type GridCoord,
  type HeightLayer,
  type PendingTransitIntent,
  type QueuedCombatAction,
  type ShopType,
  type SkillExecutionSpec,
  type StatusEffectKind,
  type TransitMode,
} from "@hgw/shared";
import { CharacterSandbox, type SandboxTab } from "./ui/CharacterSandbox.js";
import { BottomActionHud } from "./ui/BottomActionHud.js";
import { ChurchContractsModal } from "./ui/ChurchContractsModal.js";
import { CommandSealBanner } from "./ui/CommandSealBanner.js";
import { ContextualActionBar } from "./ui/ContextualActionBar.js";
import { InventoryDrawer } from "./ui/InventoryDrawer.js";
import { InvestigationActionsHud } from "./ui/InvestigationActionsHud.js";
import { LobbyOverlay } from "./ui/LobbyOverlay.js";
import { NewspaperModal } from "./ui/NewspaperModal.js";
import { NotebookDrawer } from "./ui/NotebookDrawer.js";
import { ProximityChatHud } from "./ui/ProximityChatHud.js";
import { QuickDrawersHud } from "./ui/QuickDrawersHud.js";
import { SectorMapDrawer } from "./ui/SectorMapDrawer.js";
import { ShopModal } from "./ui/ShopModal.js";
import { SleepOverlay } from "./ui/SleepOverlay.js";
import { TopWarClockHud } from "./ui/TopWarClockHud.js";
import { TurnControlHud } from "./ui/TurnControlHud.js";
import { VictoryOverlay } from "./ui/VictoryOverlay.js";
import { ReactionResolutionBanner } from "./ui/ReactionResolutionBanner.js";
import { CityMap3DCanvas } from "./renderer/CityMap3DCanvas.js";
import {
  IsoMapCanvas,
  type IsoMapCanvasProps,
  type MapUnitRenderInfo,
  type QueuedCombatMarker,
  type TargetingPreviewOverlay,
} from "./renderer/IsoMapCanvas.js";
import { DevPanel } from "./debug/DevPanel.js";
import { useRoomClient } from "./net/roomClient.js";

const DEBUG_ENABLED = import.meta.env.VITE_ENABLE_DEBUG_TOOLS !== "false";

function hasActiveStatus(
  statuses: ActiveStatus[] | undefined,
  kind: StatusEffectKind,
): boolean {
  return Boolean(statuses?.some((s) => s.kind === kind && s.turnsRemaining > 0));
}

type AppScreen = "map" | "sandbox";

export function App() {
  const [screen, setScreen] = useState<AppScreen>("map");
  const [rendererMode, setRendererMode] = useState<"3d" | "2d">("3d");
  const [sandboxTab, setSandboxTab] = useState<SandboxTab>("masters");
  const [selectedMasterId, setSelectedMasterId] = useState(FATE_ZERO_MASTERS[0].id);
  const [selectedServantId, setSelectedServantId] = useState(FATE_ZERO_SERVANTS[0].id);
  const [devOpen, setDevOpen] = useState(false);

  // Online Lobby & Durable Object WebSocket Client (Subphase 1.3.1)
  const room = useRoomClient();
  const [lobbyOpen, setLobbyOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.has("room") && !params.has("token");
  });

  // Offline 2-unit LOS sandbox state (used when not connected to an online room)
  const [offlinePresetSeed, setOfflinePresetSeed] = useState("AAAAAAAA");
  const activePresetSeed = room.snapshot?.mapPresetSeed ?? offlinePresetSeed;
  const sectorMap = useMemo(() => createCityMap(activePresetSeed), [activePresetSeed]);
  const [activeUnitKey, setActiveUnitKey] = useState<"A" | "B">("A");
  const [unitAPos, setUnitAPos] = useState<GridCoord>(sectorMap.spawnPoint);
  const [unitBPos, setUnitBPos] = useState<GridCoord>({
    x: sectorMap.spawnPoint.x + 4,
    y: sectorMap.spawnPoint.y,
    z: 0,
  });

  const [showGridCoords, setShowGridCoords] = useState(false);
  const [xRayBuildings, setXRayBuildings] = useState(false);
  const [dimOtherLayers, setDimOtherLayers] = useState(false);
  const [fogEnabled, setFogEnabled] = useState(true);
  const [showLosOverlay, setShowLosOverlay] = useState(false);
  const [showChatRadii, setShowChatRadii] = useState(false);
  const [showDistrictOverlay, setShowDistrictOverlay] = useState(false);
  const [showTransitRoutes, setShowTransitRoutes] = useState(false);
  const [offlineDayPhase, setOfflineDayPhase] = useState<DayPhase>("DAY");
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [mapDrawerOpen, setMapDrawerOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [activeShopType, setActiveShopType] = useState<ShopType | null>(null);
  const [contractsModalOpen, setContractsModalOpen] = useState(false);
  const [newspaperModalOpen, setNewspaperModalOpen] = useState(false);
  const [showShopTrafficOverlay, setShowShopTrafficOverlay] = useState(false);
  const [sleepHealPref, setSleepHealPref] = useState(false);
  const [centerSignal, setCenterSignal] = useState(0);
  const [sprintEnabled, setSprintEnabled] = useState(false);
  const [activeControlActor, setActiveControlActor] = useState<CombatActorKind | "SWARM">("MASTER");
  const [showTetherRadius, setShowTetherRadius] = useState(false);
  const [showBoundedScanRadius, setShowBoundedScanRadius] = useState(false);
  const [combatNotice, setCombatNotice] = useState<string | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [dismissedTurnLogTurn, setDismissedTurnLogTurn] = useState<number | null>(null);
  const [skillModePicker, setSkillModePicker] = useState<{
    actor: CombatActorKind;
    slot: ActionSlot;
    title: string;
    options: Array<{
      label: string;
      mode: CombatSkillMode;
      needsTile?: boolean;
      targetLayer?: HeightLayer;
      range?: number;
      disabled?: boolean;
    }>;
  } | null>(null);
  const [targetingSkill, setTargetingSkill] = useState<{
    actor: CombatActorKind;
    slot: ActionSlot;
    spec: SkillExecutionSpec;
    skillMode?: CombatSkillMode;
    targetLayer?: HeightLayer;
    isSelfClick?: boolean;
    rangeOverride?: number;
    itemId?: ConsumableItemId;
  } | null>(null);

  const isOnline =
    (room.status === "CONNECTED" || room.status === "RECONNECTING") &&
    room.snapshot !== null &&
    room.playerId !== null;

  const onlineMe = useMemo(() => {
    if (!isOnline || !room.snapshot || !room.playerId) return null;
    return room.snapshot.players.find((p) => p.playerId === room.playerId) ?? null;
  }, [isOnline, room.snapshot, room.playerId]);

  const ownSpySwarm = room.snapshot?.ownSpySwarm ?? null;

  const wegoActive = Boolean(
    isOnline && room.snapshot?.status === "ACTIVE" && onlineMe && !onlineMe.eliminated,
  );
  const showMatchHud = Boolean(
    isOnline &&
      room.snapshot &&
      (room.snapshot.status === "ACTIVE" || room.snapshot.status === "FINISHED") &&
      onlineMe,
  );

  // Reset sprint toggle, targeting & mode picker after each resolved turn
  useEffect(() => {
    setSprintEnabled(false);
    setTargetingSkill(null);
    setSkillModePicker(null);
    setCombatNotice(null);
  }, [room.snapshot?.turnNumber]);

  useEffect(() => {
    if (!onlineMe?.servantMaterialized) {
      setActiveControlActor((prev) => (prev === "SERVANT" ? "MASTER" : prev));
      setTargetingSkill((prev) => (prev?.actor === "SERVANT" ? null : prev));
    }
  }, [onlineMe?.servantMaterialized]);

  useEffect(() => {
    if (activeControlActor === "SWARM" && !ownSpySwarm) {
      setActiveControlActor("MASTER");
    }
  }, [activeControlActor, ownSpySwarm]);

  useEffect(() => {
    if (onlineMe) {
      const sprintMult = getMobilityGearSprintMultiplier(onlineMe.inventory?.equippedMobility);
      const minSprintCost = getMinSprintStepCost(onlineMe.movementMode, sprintMult);
      if (onlineMe.stamina < minSprintCost && sprintEnabled) {
        setSprintEnabled(false);
      }
    }
  }, [onlineMe, sprintEnabled]);

  const effectiveMasterId = onlineMe?.masterId ?? selectedMasterId;
  const effectiveServantId = onlineMe?.servantId ?? selectedServantId;

  const activeMaster =
    FATE_ZERO_MASTERS.find((m) => m.id === effectiveMasterId) ?? FATE_ZERO_MASTERS[0];
  const activeServantDef =
    FATE_ZERO_SERVANTS.find((s) => s.id === effectiveServantId) ?? FATE_ZERO_SERVANTS[0];

  const timeAlterBonus =
    onlineMe && hasActiveStatus(onlineMe.masterStatuses, "TIME_ALTER") ? 5 : 0;
  const adrenalineBonus =
    onlineMe &&
    (hasActiveStatus(onlineMe.masterStatuses, "ADRENALINE_RUSH") ||
      onlineMe.masterStatuses.some(
        (s) =>
          s.kind === "SADISTIC_ADRENALINE" &&
          s.turnsRemaining > 0 &&
          (s.outOfLosGraceTurns ?? 0) <= 1,
      ) ||
      (effectiveMasterId === "ryuunosuke" && onlineMe.pendingMasterAction?.slot === "SKILL_4") ||
      (onlineMe.pendingMasterAction?.slot === "USE_ITEM" &&
        onlineMe.pendingMasterAction.itemId === "ADRENALINE_SYRINGE"))
      ? 3
      : 0;
  const calculatedRetreatBonus =
    onlineMe && hasActiveStatus(onlineMe.masterStatuses, "CALCULATED_RETREAT") ? 2 : 0;
  const sportsBoostBonus =
    onlineMe &&
    (hasActiveStatus(onlineMe.masterStatuses, "SPORTS_BOOST") ||
      (onlineMe.pendingMasterAction?.slot === "USE_ITEM" &&
        onlineMe.pendingMasterAction.itemId === "ENERGY_DRINK"))
      ? 2
      : 0;
  const mobilityBonus = onlineMe
    ? getMobilityGearMoveBonus(onlineMe.inventory?.equippedMobility, onlineMe.movementMode)
    : 0;
  const mobilitySprintMult = onlineMe
    ? getMobilityGearSprintMultiplier(onlineMe.inventory?.equippedMobility)
    : 1;
  const activeMasterDerived = useMemo(
    () => computeMasterDerived(activeMaster.stats, activeMaster.passiveFlags),
    [activeMaster],
  );
  const servantTacticalPlanBonus =
    onlineMe &&
    (hasActiveStatus(onlineMe.servantStatuses, "TACTICAL_PLAN") ||
      (effectiveMasterId === "waver" && onlineMe.pendingMasterAction?.slot === "SKILL_3"))
      ? 2
      : 0;

  const normalMoveLimit = useMemo(() => {
    if (!onlineMe) return 10;
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      return ownSpySwarm.movBudget;
    }
    if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
      if (hasActiveStatus(onlineMe.servantStatuses, "ROOTED")) return 0;
      return (
        getServantMoveBudget(activeServantDef.mov, onlineMe.movementMode) +
        servantTacticalPlanBonus
      );
    }
    if (
      hasActiveStatus(onlineMe.masterStatuses, "ROOTED") &&
      !hasActiveStatus(onlineMe.masterStatuses, "SADISTIC_ROOT_IMMUNE") &&
      !(effectiveMasterId === "ryuunosuke" && onlineMe.pendingMasterAction?.slot === "SKILL_4")
    )
      return 0;
    return (
      getMasterMoveBudget(onlineMe.movementMode, false) +
      timeAlterBonus +
      adrenalineBonus +
      calculatedRetreatBonus +
      sportsBoostBonus +
      mobilityBonus
    );
  }, [
    onlineMe,
    activeControlActor,
    ownSpySwarm,
    activeServantDef.mov,
    servantTacticalPlanBonus,
    timeAlterBonus,
    adrenalineBonus,
    calculatedRetreatBonus,
    sportsBoostBonus,
    mobilityBonus,
  ]);

  const activeMoveBudget = useMemo(() => {
    if (!onlineMe) return 10;
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      return ownSpySwarm.movBudget;
    }
    if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
      if (hasActiveStatus(onlineMe.servantStatuses, "ROOTED")) return 0;
      return (
        getServantMoveBudget(activeServantDef.mov, onlineMe.movementMode) +
        servantTacticalPlanBonus
      );
    }
    if (
      hasActiveStatus(onlineMe.masterStatuses, "ROOTED") &&
      !hasActiveStatus(onlineMe.masterStatuses, "SADISTIC_ROOT_IMMUNE") &&
      !(effectiveMasterId === "ryuunosuke" && onlineMe.pendingMasterAction?.slot === "SKILL_4")
    )
      return 0;
    if (!sprintEnabled) {
      return (
        getMasterMoveBudget(onlineMe.movementMode, false) +
        timeAlterBonus +
        adrenalineBonus +
        calculatedRetreatBonus +
        sportsBoostBonus +
        mobilityBonus
      );
    }
    return (
      getAffordableSprintSteps(onlineMe.movementMode, onlineMe.stamina, mobilitySprintMult) +
      timeAlterBonus +
      adrenalineBonus +
      calculatedRetreatBonus +
      sportsBoostBonus +
      mobilityBonus
    );
  }, [
    onlineMe,
    sprintEnabled,
    activeControlActor,
    ownSpySwarm,
    activeServantDef.mov,
    servantTacticalPlanBonus,
    timeAlterBonus,
    adrenalineBonus,
    calculatedRetreatBonus,
    sportsBoostBonus,
    mobilityBonus,
    mobilitySprintMult,
  ]);

  const sealedDoorKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const d of room.snapshot?.sealedDoorTiles ?? []) {
      set.add(tileKey(d.x, d.y, d.z));
    }
    return set;
  }, [room.snapshot?.sealedDoorTiles]);

  const ownUpgradeBuilding = useMemo(() => {
    if (!onlineMe) return null;
    const ownField = (room.snapshot?.visibleBoundedFields ?? []).find((f) => f.isOwn);
    if (!ownField) return null;
    const isUpgrading =
      ownField.upgradeTargetLevel !== null ||
      onlineMe.pendingMasterAction?.slot === "UPGRADE_BOUNDED_FIELD";
    if (!isUpgrading) return null;
    return sectorMap.buildings.find((b) => b.id === ownField.buildingId) ?? null;
  }, [onlineMe, room.snapshot?.visibleBoundedFields, sectorMap]);

  const masterBlockedKeySet = useMemo(() => {
    if (!ownUpgradeBuilding) return sealedDoorKeySet;
    const set = new Set(sealedDoorKeySet);
    for (const d of ownUpgradeBuilding.doors) {
      set.add(tileKey(d.x, d.y, 0));
    }
    return set;
  }, [sealedDoorKeySet, ownUpgradeBuilding]);

  const reachableTiles = useMemo(() => {
    if (!wegoActive || !onlineMe) return undefined;
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      return computeReachableTiles(sectorMap, ownSpySwarm.pos, ownSpySwarm.movBudget);
    }
    const isSrv = activeControlActor === "SERVANT" && onlineMe.servantMaterialized;
    const origin = isSrv ? onlineMe.servantPos : onlineMe.pos;
    return computeReachableTiles(sectorMap, origin, activeMoveBudget, {
      blockedTiles: isSrv ? sealedDoorKeySet : masterBlockedKeySet,
    });
  }, [
    wegoActive,
    onlineMe,
    ownSpySwarm,
    sectorMap,
    activeMoveBudget,
    activeControlActor,
    sealedDoorKeySet,
    masterBlockedKeySet,
  ]);

  const ownMaterializedServant =
    wegoActive && onlineMe && onlineMe.servantMaterialized
      ? {
          pos: onlineMe.servantPos,
          servantClass: activeServantDef.servantClass,
          trueName: activeServantDef.trueName,
          hp: onlineMe.servantHp,
          hpMax: onlineMe.servantHpMax,
          shield: onlineMe.servantShield,
        }
      : null;

  const activePos = onlineMe
    ? onlineMe.pos
    : activeUnitKey === "A"
      ? unitAPos
      : unitBPos;

  const offlineOtherPos = activeUnitKey === "A" ? unitBPos : unitAPos;

  const handleMoveActiveUnit = (nextPos: GridCoord) => {
    if (isOnline && onlineMe) {
      room.sendMove(nextPos);
    } else if (activeUnitKey === "A") {
      setUnitAPos(nextPos);
    } else {
      setUnitBPos(nextPos);
    }
  };

  const activeDayPhase: DayPhase = room.snapshot?.dayPhase ?? offlineDayPhase;

  const handleTriggerTransit = (intent: PendingTransitIntent | null) => {
    if (wegoActive && onlineMe) {
      room.sendTurnIntent([], false, null, intent);
      return;
    }
    if (intent && activeDayPhase === "DAY") {
      const dest = getTransitStationById(sectorMap, intent.toStationId);
      if (dest) {
        handleMoveActiveUnit(getNearestWalkableTile(sectorMap, dest.pos));
        setCenterSignal((c) => c + 1);
      }
    }
  };

  const handleJumpNearestStation = (mode?: TransitMode) => {
    if (isOnline && onlineMe) {
      room.sendDebugJumpNearestStation(mode, true);
      setCenterSignal((c) => c + 1);
      return;
    }
    const nearest = getNearestTransitStation(sectorMap, activePos, mode);
    if (nearest) {
      handleMoveActiveUnit(getNearestWalkableTile(sectorMap, nearest.pos));
      setCenterSignal((c) => c + 1);
    }
  };

  const handleToggleDayNight = () => {
    if (isOnline) {
      room.sendDebugToggleDayNight();
    } else {
      setOfflineDayPhase((p) => (p === "DAY" ? "NIGHT" : "DAY"));
    }
  };

  const handlePlanTileClick = (tile: GridCoord, hitEntityId?: string | null) => {
    if (!wegoActive || !onlineMe) return;
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      const civAtTile =
        hitEntityId ??
        room.snapshot?.visibleCivilians.find(
          (c) => c.pos.x === tile.x && c.pos.y === tile.y && c.pos.z === tile.z,
        )?.publicEntityId ??
        null;
      if (civAtTile) {
        room.sendSpySwarmIntent([], civAtTile);
        setCombatNotice("Spy Swarm locked onto suspect for auto-tailing.");
        return;
      }
      if (
        tile.x === ownSpySwarm.pos.x &&
        tile.y === ownSpySwarm.pos.y &&
        tile.z === ownSpySwarm.pos.z
      ) {
        room.sendSpySwarmIntent([], null);
        return;
      }
      const ownerSec = getSectorAt(sectorMap, onlineMe.pos.x, onlineMe.pos.y)?.id;
      const dstSec = getSectorAt(sectorMap, tile.x, tile.y)?.id;
      if (ownerSec && dstSec && !areSectorsSameOrAdjacent(sectorMap, ownerSec, dstSec)) {
        setCombatNotice("Spy Swarm must remain within Current + Adjacent Sector.");
        return;
      }
      const path = findShortestPath(sectorMap, ownSpySwarm.pos, tile, ownSpySwarm.movBudget);
      if (!path) return;
      room.sendSpySwarmIntent(path, null);
      return;
    }
    if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
      if (
        tile.x === onlineMe.servantPos.x &&
        tile.y === onlineMe.servantPos.y &&
        tile.z === onlineMe.servantPos.z
      ) {
        room.sendServantMoveIntent([]);
        return;
      }
      const path = findShortestPath(sectorMap, onlineMe.servantPos, tile, activeMoveBudget, {
        blockedTiles: sealedDoorKeySet,
      });
      if (!path) return;
      room.sendServantMoveIntent(path);
      return;
    }

    if (
      tile.x === onlineMe.pos.x &&
      tile.y === onlineMe.pos.y &&
      tile.z === onlineMe.pos.z
    ) {
      room.sendTurnIntent([], false, null);
      return;
    }

    if (
      ownUpgradeBuilding &&
      !isPosInsideBuildingInterior(sectorMap, ownUpgradeBuilding, tile)
    ) {
      setCombatNotice("Cannot leave your base building while upgrading your Bounded Field.");
      return;
    }

    const path = findShortestPath(sectorMap, onlineMe.pos, tile, activeMoveBudget, {
      blockedTiles: masterBlockedKeySet,
    });
    if (!path) return;
    const needsSprint = path.length > normalMoveLimit;
    room.sendTurnIntent(path, needsSprint, null);
  };

  const handleStepKeyInWego = (dx: number, dy: number) => {
    if (!wegoActive || !onlineMe) return;
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      const curPath = ownSpySwarm.pendingPath;
      const tail = curPath.length > 0 ? curPath[curPath.length - 1] : ownSpySwarm.pos;
      const nextCoord: GridCoord = {
        x: tail.x + dx,
        y: tail.y + dy,
        z: ownSpySwarm.pos.z,
      };
      if (!isTileWalkable(sectorMap, nextCoord.x, nextCoord.y, nextCoord.z)) return;
      const ownerSec = getSectorAt(sectorMap, onlineMe.pos.x, onlineMe.pos.y)?.id;
      const dstSec = getSectorAt(sectorMap, nextCoord.x, nextCoord.y)?.id;
      if (ownerSec && dstSec && !areSectorsSameOrAdjacent(sectorMap, ownerSec, dstSec)) {
        setCombatNotice("Spy Swarm must remain within Current + Adjacent Sector.");
        return;
      }
      const nextPath = findShortestPath(
        sectorMap,
        ownSpySwarm.pos,
        nextCoord,
        ownSpySwarm.movBudget,
      );
      if (!nextPath) return;
      room.sendSpySwarmIntent(nextPath, null);
      return;
    }
    if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
      const curPath = onlineMe.pendingServantMovePath;
      const tail = curPath.length > 0 ? curPath[curPath.length - 1] : onlineMe.servantPos;
      const nextCoord: GridCoord = {
        x: tail.x + dx,
        y: tail.y + dy,
        z: onlineMe.servantPos.z,
      };
      if (
        !isTileWalkable(sectorMap, nextCoord.x, nextCoord.y, nextCoord.z) ||
        sealedDoorKeySet.has(tileKey(nextCoord.x, nextCoord.y, nextCoord.z))
      ) {
        return;
      }
      const nextPath = findShortestPath(
        sectorMap,
        onlineMe.servantPos,
        nextCoord,
        activeMoveBudget,
        { blockedTiles: sealedDoorKeySet },
      );
      if (!nextPath) return;
      room.sendServantMoveIntent(nextPath);
      return;
    }

    const curPath = onlineMe.pendingMovePath;
    const tail = curPath.length > 0 ? curPath[curPath.length - 1] : onlineMe.pos;
    const nextCoord: GridCoord = {
      x: tail.x + dx,
      y: tail.y + dy,
      z: onlineMe.pos.z,
    };
    if (
      !isTileWalkable(sectorMap, nextCoord.x, nextCoord.y, nextCoord.z) ||
      masterBlockedKeySet.has(tileKey(nextCoord.x, nextCoord.y, nextCoord.z))
    ) {
      if (
        ownUpgradeBuilding &&
        !isPosInsideBuildingInterior(sectorMap, ownUpgradeBuilding, nextCoord)
      ) {
        setCombatNotice("Cannot leave your base building while upgrading your Bounded Field.");
      }
      return;
    }

    const nextPath = findShortestPath(sectorMap, onlineMe.pos, nextCoord, activeMoveBudget, {
      blockedTiles: masterBlockedKeySet,
    });
    if (!nextPath) return;
    const needsSprint = nextPath.length > normalMoveLimit;
    room.sendTurnIntent(nextPath, needsSprint, null);
  };

  const projectedMasterPos = useMemo(() => {
    if (!onlineMe) return activeUnitKey === "A" ? unitAPos : unitBPos;
    return onlineMe.pendingMovePath.length > 0
      ? onlineMe.pendingMovePath[onlineMe.pendingMovePath.length - 1]
      : onlineMe.pos;
  }, [onlineMe, activeUnitKey, unitAPos, unitBPos]);

  const projectedServantPos = useMemo(() => {
    if (!onlineMe) return null;
    return onlineMe.pendingServantMovePath.length > 0
      ? onlineMe.pendingServantMovePath[onlineMe.pendingServantMovePath.length - 1]
      : onlineMe.servantPos;
  }, [onlineMe]);

  const handleSelectCombatSkill = (actor: CombatActorKind, slot: ActionSlot) => {
    if (!wegoActive || !onlineMe) return;
    setCombatNotice(null);
    const charId = actor === "MASTER" ? effectiveMasterId : effectiveServantId;
    const spec = getSkillExecutionSpec(
      charId,
      actor,
      slot,
      actor === "MASTER" ? onlineMe.inventory?.equippedWeapon : undefined,
    );
    const queuedAction =
      actor === "MASTER" ? onlineMe.pendingMasterAction : onlineMe.pendingServantAction;

    if (queuedAction?.slot === slot) {
      room.sendCombatAction(actor, null);
      setTargetingSkill(null);
      setSkillModePicker(null);
      return;
    }

    if (
      actor === "MASTER" &&
      spec.ammoType &&
      (onlineMe.ammo[spec.ammoType] ?? 0) <= 0
    ) {
      const ownC4 =
        spec.ammoType === "c4Charges" &&
        Boolean(room.snapshot?.visibleTraps.some((t) => t.isOwn));
      if (!ownC4) {
        const ammoLabel =
          spec.ammoType === "originBullets"
            ? "Origin Bullets"
            : spec.ammoType === "c4Charges"
              ? "C4 Charges"
              : spec.ammoType === "blackKeys"
                ? "Black Keys"
                : spec.ammoType === "pistolAmmo"
                  ? "Pistol Rounds"
                  : "Sniper Rounds";
        setCombatNotice(
          spec.ammoType === "blackKeys"
            ? "Out of Black Keys. Restock free at the Church or buy at the Black Market."
            : `Out of ${ammoLabel}. Buy refills at the Black Market.`,
        );
        return;
      }
    }

    if (
      actor === "MASTER" &&
      spec.consumableCost &&
      (onlineMe.inventory?.consumables.find((c) => c.itemId === spec.consumableCost)?.quantity ?? 0) <= 0
    ) {
      const cDef = getConsumableDefinition(spec.consumableCost);
      setCombatNotice(`${spec.name} requires 1 ${cDef.name}. Buy more at the Mage's Association.`);
      return;
    }

    // Artoria Mana Burst: prompt user to pick between Power Surge, Leap Solo, or Leap with Adjacent Master
    if (actor === "SERVANT" && effectiveServantId === "artoria" && slot === "SKILL_2") {
      setTargetingSkill(null);
      const leapTargetLayer = getArtoriaLeapTargetLayer(sectorMap, onlineMe.servantPos);
      const masterAdjacent = isMasterAdjacentForLeap(onlineMe.servantPos, onlineMe.pos);
      const options: Array<{
        label: string;
        mode: CombatSkillMode;
        needsTile?: boolean;
        targetLayer?: HeightLayer;
        range?: number;
        disabled?: boolean;
      }> = [
        {
          label: "Mode 1: Power Surge (+45% Next Melee)",
          mode: "DAMAGE_BOOST",
        },
      ];
      if (leapTargetLayer !== null) {
        const dirLabel =
          leapTargetLayer === 2 ? "Street → Rooftop (L2)" : "Rooftop → Street (L0)";
        options.push(
          {
            label: `Mode 2: Leap Solo (${dirLabel} · 3t)`,
            mode: "ROOFTOP_LEAP",
            needsTile: true,
            targetLayer: leapTargetLayer,
            range: 3,
          },
          {
            label: masterAdjacent
              ? `Mode 3: Leap with Master (${dirLabel} · 3t)`
              : `Mode 3: Leap with Master (Requires adjacent Master)`,
            mode: "ROOFTOP_LEAP_WITH_MASTER",
            needsTile: true,
            targetLayer: leapTargetLayer,
            range: 3,
            disabled: !masterAdjacent,
          },
        );
      } else {
        options.push({
          label: "Mode 2: Mana Burst Leap (Street ↔ Rooftop only — exit building)",
          mode: "ROOFTOP_LEAP",
          disabled: true,
        });
      }
      setSkillModePicker({
        actor,
        slot,
        title: "Mana Burst — Select Mode",
        options,
      });
      return;
    }

    // Kiritsugu C4: if an active trap exists, let player choose Detonate vs Plant New
    if (
      actor === "MASTER" &&
      effectiveMasterId === "kiritsugu" &&
      slot === "SKILL_3" &&
      room.snapshot?.visibleTraps.some((t) => t.isOwn)
    ) {
      setTargetingSkill(null);
      setSkillModePicker({
        actor,
        slot,
        title: "Explosive Trap (C4) — Select Mode",
        options: [
          {
            label: "Detonate Planted C4 (3×3 Reaction)",
            mode: "DETONATE_C4",
          },
          {
            label: "Plant New C4 (Range 1t)",
            mode: "PLANT_C4",
            needsTile: true,
          },
        ],
      });
      return;
    }

    // Tokiomi Elegant Barrier: let player pick Self or Own Servant within 4 tiles
    if (actor === "MASTER" && effectiveMasterId === "tokiomi" && slot === "SKILL_3") {
      if (!onlineMe.servantMaterialized) {
        setSkillModePicker(null);
        setTargetingSkill(null);
        room.sendCombatAction("MASTER", {
          actor: "MASTER",
          slot: "SKILL_3",
          skillMode: "TARGET_SELF",
        });
        return;
      }
      const srvDist = Math.hypot(
        onlineMe.servantPos.x - onlineMe.pos.x,
        onlineMe.servantPos.y - onlineMe.pos.y,
      );
      setTargetingSkill(null);
      setSkillModePicker({
        actor,
        slot,
        title: "Elegant Barrier — Select Shield Target",
        options: [
          {
            label: "Shield Self (45 + 70% MC = 112 Shield · 2t)",
            mode: "TARGET_SELF",
          },
          {
            label:
              srvDist <= spec.range + 0.5
                ? `Shield ${activeServantDef.trueName} (Range ${Math.round(srvDist)}/${spec.range}t · 112 Shield)`
                : `Shield ${activeServantDef.trueName} (Out of Range ${Math.round(srvDist)}/${spec.range}t)`,
            mode: "TARGET_OWN_SERVANT",
            disabled: srvDist > spec.range + 0.5,
          },
        ],
      });
      return;
    }

    if (actor === "MASTER" && effectiveMasterId === "tokiomi" && slot === "SKILL_4") {
      if (onlineMe.servantMaterialized) {
        const srvDist = Math.hypot(
          onlineMe.servantPos.x - onlineMe.pos.x,
          onlineMe.servantPos.y - onlineMe.pos.y,
        );
        if (srvDist > spec.range + 0.5) {
          setCombatNotice(
            `Aristocrat's Flow requires ${activeServantDef.trueName} within ${spec.range} tiles (currently ${Math.round(srvDist)}t).`,
          );
          return;
        }
      }
    }

    if (actor === "MASTER" && effectiveMasterId === "kayneth" && slot === "SKILL_3") {
      return;
    }

    if (actor === "MASTER" && effectiveMasterId === "kayneth" && slot === "SKILL_1") {
      setTargetingSkill(null);
      setSkillModePicker({
        actor,
        slot,
        title: "Mercury Whip — Pull or Push Target (1t)",
        options: [
          {
            label: "Pull 1 Tile (Yank toward Kayneth · Range 4)",
            mode: "PULL_1",
            needsTile: true,
          },
          {
            label: "Push 1 Tile (Shove away from Kayneth · Range 4)",
            mode: "PUSH_1",
            needsTile: true,
          },
        ],
      });
      return;
    }

    if (actor === "MASTER" && effectiveMasterId === "kayneth" && slot === "SKILL_4") {
      const ownActiveField = (room.snapshot?.visibleBoundedFields ?? []).find(
        (f) => f.isOwn && f.status === "ACTIVE",
      );
      const b = ownActiveField
        ? sectorMap.buildings.find((bld) => bld.id === ownActiveField.buildingId)
        : undefined;
      if (!ownActiveField || !b || !isPosOnBuildingFootprint(b, onlineMe.pos) || onlineMe.pos.z >= 2) {
        setCombatNotice("Master's Domain can only be cast while standing inside your active Bounded Field.");
        return;
      }
    }

    if (actor === "MASTER" && effectiveMasterId === "kariya" && slot === "SKILL_2") {
      if (onlineMe.hp <= 60) {
        setCombatNotice(
          `Blood Sacrifice requires 60 HP leaving >= 1 HP (currently ${onlineMe.hp} HP).`,
        );
        return;
      }
      if (onlineMe.servantMaterialized) {
        const srvDist = Math.hypot(
          onlineMe.servantPos.x - onlineMe.pos.x,
          onlineMe.servantPos.y - onlineMe.pos.y,
        );
        if (srvDist > spec.range + 0.5) {
          setCombatNotice(
            `Blood Sacrifice requires ${activeServantDef.trueName} within ${spec.range} tiles (currently ${Math.round(srvDist)}t).`,
          );
          return;
        }
      }
    }

    if (
      actor === "SERVANT" &&
      activeServantDef.id === "diarmuid" &&
      slot === "SKILL_3" &&
      hasActiveStatus(onlineMe.servantStatuses, "ROOTED")
    ) {
      setCombatNotice("Agile Charge cannot be used while Rooted!");
      return;
    }

    setSkillModePicker(null);

    if (spec.instantOnSelfClick) {
      setTargetingSkill({ actor, slot, spec, isSelfClick: true });
      return;
    }

    if (
      spec.targetType === "TOGGLE" ||
      spec.targetType === "SELF" ||
      spec.targetType === "OWN_SERVANT"
    ) {
      room.sendCombatAction(actor, { actor, slot });
      setTargetingSkill(null);
      return;
    }

    setTargetingSkill({ actor, slot, spec });
  };

  const handleSelectManaTransfer = (amount: number | null) => {
    if (!wegoActive || !onlineMe) return;
    setCombatNotice(null);
    if (amount === null) {
      room.sendCombatAction("MASTER", null);
      return;
    }
    if (onlineMe.masterStatuses.some((s) => s.kind === "SILENCED" && s.turnsRemaining > 0)) {
      setCombatNotice("Cannot perform Mana Transfer while Silenced.");
      return;
    }
    const xferPayment = computeCrestWormsManaPayment(
      effectiveMasterId,
      onlineMe.mana,
      onlineMe.hp,
      amount,
      0,
      CREST_WORMS_MANA_TRANSFER_HP_MULT,
    );
    if (!xferPayment.canAfford) {
      setCombatNotice(
        xferPayment.reason ??
          `Not enough Master Mana (${onlineMe.mana}/${STANDARD_MANA_TRANSFER_MIN} min).`,
      );
      return;
    }
    if (onlineMe.servantMana >= onlineMe.servantManaMax) {
      setCombatNotice(`${activeServantDef.trueName}'s Mana is already full.`);
      return;
    }
    if (onlineMe.servantMaterialized) {
      const tetherDist = Math.hypot(
        onlineMe.servantPos.x - onlineMe.pos.x,
        onlineMe.servantPos.y - onlineMe.pos.y,
      );
      if (tetherDist > activeServantDef.tetherRange + 0.5) {
        setCombatNotice(
          `Servant is outside Tether Range (${Math.round(tetherDist)}/${activeServantDef.tetherRange}t).`,
        );
        return;
      }
    }
    setSkillModePicker(null);
    setTargetingSkill(null);
    room.sendCombatAction("MASTER", {
      actor: "MASTER",
      slot: "MANA_TRANSFER",
      manaTransferAmount: amount,
    });
  };

  const handleUseConsumable = (itemId: ConsumableItemId) => {
    if (!wegoActive || !onlineMe) return;
    setCombatNotice(null);
    const queued = onlineMe.pendingMasterAction;
    if (queued?.slot === "USE_ITEM" && queued.itemId === itemId) {
      room.sendCombatAction("MASTER", null);
      setTargetingSkill(null);
      return;
    }
    const def = getConsumableDefinition(itemId);
    const spec = getSkillExecutionSpec(
      effectiveMasterId,
      "MASTER",
      "USE_ITEM",
      undefined,
      itemId,
    );
    if (def.targetType === "SELF") {
      room.sendCombatAction("MASTER", {
        actor: "MASTER",
        slot: "USE_ITEM",
        itemId,
      });
      setTargetingSkill(null);
      return;
    }
    setInventoryOpen(false);
    setTargetingSkill({
      actor: "MASTER",
      slot: "USE_ITEM",
      spec,
      itemId,
    });
  };

  const handleChooseSkillMode = (opt: {
    label: string;
    mode: CombatSkillMode;
    needsTile?: boolean;
    targetLayer?: HeightLayer;
    range?: number;
  }) => {
    if (!skillModePicker || !onlineMe) return;
    const charId =
      skillModePicker.actor === "MASTER" ? effectiveMasterId : effectiveServantId;
    const spec = getSkillExecutionSpec(charId, skillModePicker.actor, skillModePicker.slot);
    if (!opt.needsTile) {
      room.sendCombatAction(skillModePicker.actor, {
        actor: skillModePicker.actor,
        slot: skillModePicker.slot,
        skillMode: opt.mode,
      });
      setSkillModePicker(null);
      setTargetingSkill(null);
      return;
    }

    setTargetingSkill({
      actor: skillModePicker.actor,
      slot: skillModePicker.slot,
      spec,
      skillMode: opt.mode,
      targetLayer: opt.targetLayer,
      rangeOverride: opt.range,
    });
    setSkillModePicker(null);
  };

  const targetingPreview: TargetingPreviewOverlay | null = useMemo(() => {
    if (!targetingSkill || !onlineMe) return null;
    const actorPos =
      targetingSkill.spec.phase === 4
        ? targetingSkill.actor === "SERVANT"
          ? (projectedServantPos ?? onlineMe.servantPos)
          : projectedMasterPos
        : targetingSkill.actor === "SERVANT"
          ? onlineMe.servantPos
          : onlineMe.pos;
    const hasSniperPerch =
      targetingSkill.actor === "MASTER" &&
      hasActiveStatus(onlineMe.masterStatuses, "SNIPER_PERCH");
    const hasAristocratRange =
      targetingSkill.actor === "SERVANT" &&
      (hasActiveStatus(onlineMe.servantStatuses, "ARISTOCRAT_FLOW_RANGE") ||
        (effectiveMasterId === "tokiomi" && onlineMe.pendingMasterAction?.slot === "SKILL_4"));
    const range =
      targetingSkill.rangeOverride ??
      getEffectiveSkillRange(targetingSkill.spec, actorPos, hasSniperPerch, hasAristocratRange ? 1 : 0);
    return {
      actor: targetingSkill.actor,
      slot: targetingSkill.slot,
      actorPos,
      range,
      aoeRadius: targetingSkill.spec.aoeRadius,
      lineWidth: targetingSkill.spec.lineWidth,
      targetType: targetingSkill.spec.targetType,
      label: targetingSkill.spec.name,
      targetLayer: targetingSkill.targetLayer,
      isSelfClick: targetingSkill.isSelfClick,
    };
  }, [targetingSkill, onlineMe, effectiveMasterId, projectedMasterPos, projectedServantPos]);

  const queuedMasterMarker: QueuedCombatMarker | null = useMemo(() => {
    const act: QueuedCombatAction | null = onlineMe?.pendingMasterAction ?? null;
    if (!onlineMe || !act || !act.targetTile) return null;
    const spec = getSkillExecutionSpec(
      effectiveMasterId,
      "MASTER",
      act.slot,
      onlineMe.inventory?.equippedWeapon,
      act.itemId,
    );
    const actorPos = spec.phase === 4 ? projectedMasterPos : onlineMe.pos;
    const hasSniperPerch = hasActiveStatus(onlineMe.masterStatuses, "SNIPER_PERCH");
    return {
      actorPos,
      range: getEffectiveSkillRange(spec, actorPos, hasSniperPerch),
      spec,
      action: act,
    };
  }, [onlineMe, effectiveMasterId, projectedMasterPos]);

  const queuedServantMarker: QueuedCombatMarker | null = useMemo(() => {
    const act: QueuedCombatAction | null = onlineMe?.pendingServantAction ?? null;
    if (!onlineMe || !onlineMe.servantMaterialized || !act || !act.targetTile) return null;
    const spec = getSkillExecutionSpec(effectiveServantId, "SERVANT", act.slot);
    const actorPos =
      spec.phase === 4 ? (projectedServantPos ?? onlineMe.servantPos) : onlineMe.servantPos;
    const hasAristocratRange =
      hasActiveStatus(onlineMe.servantStatuses, "ARISTOCRAT_FLOW_RANGE") ||
      (effectiveMasterId === "tokiomi" && onlineMe.pendingMasterAction?.slot === "SKILL_4");
    return {
      actorPos,
      range: getEffectiveSkillRange(spec, actorPos, false, hasAristocratRange ? 1 : 0),
      spec,
      action: act,
    };
  }, [onlineMe, effectiveMasterId, effectiveServantId, projectedServantPos]);

  const handleCombatTargetClick = (tile: GridCoord, hitEntityId?: string | null) => {
    if (!targetingSkill || !targetingPreview || !wegoActive || !onlineMe) return;

    if (targetingSkill.isSelfClick) {
      const expectedOrigin =
        targetingSkill.actor === "SERVANT" ? onlineMe.servantPos : onlineMe.pos;
      const isSelfTile =
        tile.x === expectedOrigin.x &&
        tile.y === expectedOrigin.y &&
        tile.z === expectedOrigin.z;
      if (!isSelfTile) {
        const actorLabel = targetingSkill.actor === "SERVANT" ? "Servant" : "Master";
        setCombatNotice(
          `Click directly on your ${actorLabel} at (${expectedOrigin.x},${expectedOrigin.y}) to activate ${targetingSkill.spec.name}.`,
        );
        return;
      }
      room.sendCombatAction(targetingSkill.actor, {
        actor: targetingSkill.actor,
        slot: targetingSkill.slot,
      });
      setTargetingSkill(null);
      setCombatNotice(null);
      return;
    }

    const dist = Math.hypot(
      tile.x - targetingPreview.actorPos.x,
      tile.y - targetingPreview.actorPos.y,
    );
    if (dist > targetingPreview.range + 0.5) {
      setCombatNotice(
        `Out of range (${dist.toFixed(1)}t > ${targetingPreview.range}t). Pick a highlighted tile.`,
      );
      return;
    }

    const sealedDoorKeys = new Set(
      (room.snapshot?.sealedDoorTiles ?? []).map((t) => tileKey(t.x, t.y, t.z)),
    );
    const activeSmokeKeys = computeSmokeBlockedTileKeys(room.snapshot?.smokeClouds ?? []);

    if (targetingSkill.slot === "COMMAND_SEAL_TELEPORT") {
      if (
        !isValidCommandSealTeleportTarget(
          sectorMap,
          targetingPreview.actorPos,
          tile,
          sealedDoorKeys,
        )
      ) {
        setCombatNotice(
          "Invalid Tactical Teleport destination (must be walkable, in clear Master LOS within 10t, and outside sealed bases).",
        );
        return;
      }
    }

    if (targetingSkill.targetLayer !== undefined) {
      if (!isValidArtoriaLeapTarget(sectorMap, targetingPreview.actorPos, tile)) {
        setCombatNotice(
          targetingSkill.targetLayer === 2
            ? "Select a walkable Rooftop (Layer 2) tile within 3 tiles."
            : "Select an outdoor Street (Layer 0) tile within 3 tiles — cannot leap into buildings.",
        );
        return;
      }
    }

    const isOwnMaster =
      tile.x === onlineMe.pos.x && tile.y === onlineMe.pos.y && tile.z === onlineMe.pos.z;
    const isOwnServant = Boolean(
      onlineMe.servantMaterialized &&
        tile.x === onlineMe.servantPos.x &&
        tile.y === onlineMe.servantPos.y &&
        tile.z === onlineMe.servantPos.z,
    );

    const matchingServant = room.snapshot?.visibleServants.find(
      (s) => s.pos.x === tile.x && s.pos.y === tile.y && s.pos.z === tile.z,
    );
    const matchingCiv = room.snapshot?.visibleCivilians.find(
      (c) => c.pos.x === tile.x && c.pos.y === tile.y && c.pos.z === tile.z,
    );
    const matchingBoundedField = (room.snapshot?.visibleBoundedFields ?? []).find((bf) => {
      if (bf.isOwn || bf.status !== "ACTIVE") return false;
      const b = sectorMap.buildings.find((bld) => bld.id === bf.buildingId);
      return Boolean(b && isPosOnBuildingFootprint(b, tile));
    });

    const hasRevealedBoundedPerimeterLos = (() => {
      if (!matchingBoundedField) return false;
      const b = sectorMap.buildings.find((bld) => bld.id === matchingBoundedField.buildingId);
      if (!b) return false;
      for (let by = b.y; by < b.y + b.height; by++) {
        for (let bx = b.x; bx < b.x + b.width; bx++) {
          const isPerim =
            bx === b.x || bx === b.x + b.width - 1 || by === b.y || by === b.y + b.height - 1;
          if (!isPerim) continue;
          const pTile: GridCoord = { x: bx, y: by, z: 0 };
          if (
            Math.hypot(bx - targetingPreview.actorPos.x, by - targetingPreview.actorPos.y) <=
              targetingPreview.range + 0.5 &&
            hasLineOfSight(sectorMap, targetingPreview.actorPos, pTile, sealedDoorKeys).visible
          ) {
            return true;
          }
        }
      }
      return false;
    })();

    if (
      targetingSkill.targetLayer === undefined &&
      !hasLineOfSight(sectorMap, targetingPreview.actorPos, tile, sealedDoorKeys, activeSmokeKeys)
        .visible &&
      !hasRevealedBoundedPerimeterLos
    ) {
      setCombatNotice(
        "No clear Line of Sight to target tile (blocked by wall, roof, or sealed base).",
      );
      return;
    }
    const targetEntityId =
      hitEntityId ??
      matchingServant?.publicServantId ??
      matchingCiv?.publicEntityId ??
      matchingBoundedField?.publicFieldId ??
      null;

    if (targetingSkill.spec.targetType === "SINGLE_ENEMY") {
      if (
        targetingSkill.actor === "MASTER" &&
        effectiveMasterId === "ryuunosuke" &&
        targetingSkill.slot === "SKILL_4" &&
        isOwnMaster
      ) {
        room.sendCombatAction(targetingSkill.actor, {
          actor: targetingSkill.actor,
          slot: targetingSkill.slot,
          targetTile: tile,
        });
        setTargetingSkill(null);
        setCombatNotice(null);
        return;
      }
      if (!hitEntityId && (isOwnMaster || isOwnServant)) {
        setCombatNotice(
          "Cannot target your own unit — click an enemy or figure within range.",
        );
        return;
      }
      if (!targetEntityId) {
        setCombatNotice(
          `No visible target at (${tile.x},${tile.y}) — click directly on a figure, Servant, or revealed Bounded Field within range.`,
        );
        return;
      }
    }

    room.sendCombatAction(targetingSkill.actor, {
      actor: targetingSkill.actor,
      slot: targetingSkill.slot,
      targetTile: tile,
      targetEntityId,
      ...(targetingSkill.skillMode ? { skillMode: targetingSkill.skillMode } : {}),
      ...(targetingSkill.itemId ? { itemId: targetingSkill.itemId } : {}),
    });
    setTargetingSkill(null);
    setCombatNotice(null);
  };

  const handleTriggerStair = (destination: GridCoord) => {
    if (wegoActive && onlineMe) {
      if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
        const currentSrv = onlineMe.pendingServantStairTarget;
        const isSameSrv =
          currentSrv &&
          currentSrv.x === destination.x &&
          currentSrv.y === destination.y &&
          currentSrv.z === destination.z;
        room.sendServantMoveIntent([], isSameSrv ? null : destination);
        return;
      }
      const current = onlineMe.pendingStairTarget;
      const isSame =
        current &&
        current.x === destination.x &&
        current.y === destination.y &&
        current.z === destination.z;
      room.sendTurnIntent([], false, isSame ? null : destination);
      return;
    }
    handleMoveActiveUnit(destination);
  };

  const handleToggleInvestigatePeople = () => {
    if (!wegoActive || !onlineMe) return;
    handleSelectCombatSkill("MASTER", "INVESTIGATE_PEOPLE");
  };

  const handleToggleInspectBounded = () => {
    if (!wegoActive || !onlineMe) return;
    handleSelectCombatSkill("MASTER", "INSPECT_BOUNDED_FIELD");
  };

  const handleToggleSearchFootprints = () => {
    if (!wegoActive || !onlineMe) return;
    if (activeDayPhase !== "NIGHT") {
      setCombatNotice("Search Footprints is only available during Nighttime (18:00–06:00).");
      return;
    }
    handleSelectCombatSkill("MASTER", "SEARCH_FOOTPRINTS");
  };

  const handleTeleportNewspaperStand = () => {
    const stands = sectorMap.newspaperStands ?? [];
    if (stands.length === 0) return;
    const sorted = [...stands].sort(
      (a, b) =>
        Math.hypot(a.pos.x - activePos.x, a.pos.y - activePos.y) -
        Math.hypot(b.pos.x - activePos.x, b.pos.y - activePos.y),
    );
    const dest = getNearestWalkableTile(sectorMap, {
      x: sorted[0].pos.x,
      y: sorted[0].pos.y + 1,
      z: 0,
    });
    handleMoveActiveUnit(dest);
    setCenterSignal((c) => c + 1);
  };

  const handleQueueBoundedAction = (
    slot: ActionSlot,
    targetEntityId?: string | null,
  ) => {
    if (!wegoActive || !onlineMe) return;
    if (onlineMe.pendingMasterAction?.slot === slot) {
      room.sendCombatAction("MASTER", null);
      return;
    }
    room.sendCombatAction("MASTER", {
      actor: "MASTER",
      slot,
      ...(targetEntityId ? { targetEntityId } : {}),
    });
  };

  const handleSelectCommandSeal = (
    slot: "COMMAND_SEAL_RECHARGE" | "COMMAND_SEAL_TELEPORT" | "COMMAND_SEAL_OVERDRIVE",
  ) => {
    if (!wegoActive || !onlineMe) return;
    if (onlineMe.pendingMasterAction?.slot === slot) {
      room.sendCombatAction("MASTER", null);
      setTargetingSkill(null);
      return;
    }
    if (onlineMe.commandSeals <= 0) {
      setCombatNotice("No Command Seals remaining (earn more via Church Seal Contracts).");
      return;
    }
    if (slot === "COMMAND_SEAL_TELEPORT") {
      handleSelectCombatSkill("MASTER", slot);
      return;
    }
    room.sendCombatAction("MASTER", { actor: "MASTER", slot });
    setTargetingSkill(null);
    setCombatNotice(null);
  };

  const handleToggleSprint = () => {
    if (!onlineMe) return;
    const minSprintCost = getMinSprintStepCost(onlineMe.movementMode, mobilitySprintMult);
    if (!sprintEnabled && onlineMe.stamina < minSprintCost) return;
    const nextSprint = !sprintEnabled;
    setSprintEnabled(nextSprint);
    if (!nextSprint && onlineMe.pendingMovePath.length > normalMoveLimit) {
      room.sendTurnIntent(onlineMe.pendingMovePath.slice(0, normalMoveLimit), false, null);
    }
  };

  const activeUnitInfo: MapUnitRenderInfo = onlineMe
    ? {
        pos: onlineMe.pos,
        label: `${onlineMe.displayName} (You)`,
        bodyColor: 0xc8aa6e,
        ringColor: 0xfef08a,
        appearanceId: onlineMe.appearanceId,
        sprintedLastTurn: onlineMe.sprintedLastTurn,
        hp: onlineMe.hp,
        hpMax: onlineMe.hpMax,
        shield: onlineMe.shield,
      }
    : activeUnitKey === "A"
      ? {
          pos: unitAPos,
          label: `Unit A (${activeMaster.title})`,
          bodyColor: 0xc8aa6e,
          ringColor: 0xfef08a,
        }
      : {
          pos: unitBPos,
          label: "Unit B (Rival)",
          bodyColor: 0xdc2626,
          ringColor: 0xfca5a5,
        };

  const otherUnits: MapUnitRenderInfo[] = useMemo(() => {
    if (isOnline && room.snapshot && room.playerId) {
      return room.snapshot.players
        .filter((p) => p.playerId !== room.playerId)
        .map((p) => ({
          pos: p.pos,
          label: `${p.displayName}${p.connected ? "" : " [DC]"}`,
          bodyColor: p.connected ? 0xdc2626 : 0x6b7280,
          ringColor: p.connected ? 0xfca5a5 : 0x9ca3af,
        }));
    }

    return [
      activeUnitKey === "A"
        ? {
            pos: unitBPos,
            label: "Unit B (Rival)",
            bodyColor: 0xdc2626,
            ringColor: 0xfca5a5,
          }
        : {
            pos: unitAPos,
            label: `Unit A (${activeMaster.title})`,
            bodyColor: 0xc8aa6e,
            ringColor: 0xfef08a,
          },
    ];
  }, [isOnline, room.snapshot, room.playerId, activeUnitKey, unitAPos, unitBPos, activeMaster.title]);

  const activeBuilding = getBuildingAt(sectorMap, activePos.x, activePos.y);
  const activeSector = getSectorAt(sectorMap, activePos.x, activePos.y);
  const activeLeyline = getLeylineAt(sectorMap, activePos);
  const firstOtherPos = otherUnits[0]?.pos ?? offlineOtherPos;
  const losCheck = hasLineOfSight(sectorMap, activePos, firstOtherPos);

  const handleTeleportSector = (sectorId: number) => {
    const targetSector = sectorMap.sectors?.find((s) => s.id === sectorId);
    if (!targetSector) return;
    if (isOnline) {
      room.sendDebugTeleportSector(sectorId, true);
    } else {
      const dest = getNearestWalkableTile(sectorMap, targetSector.centerPoint);
      if (activeUnitKey === "A") setUnitAPos(dest);
      else setUnitBPos(dest);
    }
    setTimeout(() => setCenterSignal((c) => c + 1), 60);
  };

  const handleForceMapPreset = (preset: "A" | "B" | "C" | "RANDOM") => {
    if (isOnline) {
      room.sendDebugSetMapPreset(preset);
    } else {
      const nextSeed =
        preset === "RANDOM"
          ? generateRandomCityPresetSeed()
          : normalizeCityPresetSeed(preset);
      setOfflinePresetSeed(nextSeed);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (DEBUG_ENABLED && e.key === "F9") {
        e.preventDefault();
        setDevOpen((prev) => !prev);
        return;
      }

      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === "Shift" && !e.repeat && wegoActive && onlineMe && screen === "map") {
        const minSprintCost = getMinSprintStepCost(onlineMe.movementMode, mobilitySprintMult);
        if (!sprintEnabled && onlineMe.stamina < minSprintCost) return;
        const nextSprint = !sprintEnabled;
        setSprintEnabled(nextSprint);
        if (!nextSprint && onlineMe.pendingMovePath.length > normalMoveLimit) {
          room.sendTurnIntent(onlineMe.pendingMovePath.slice(0, normalMoveLimit), false, null);
        }
        return;
      }

      if ((e.key === "n" || e.key === "N") && screen === "map" && wegoActive) {
        e.preventDefault();
        setNotebookOpen((prev) => !prev);
        setMapDrawerOpen(false);
        setInventoryOpen(false);
        return;
      }

      if ((e.key === "m" || e.key === "M") && screen === "map") {
        e.preventDefault();
        setMapDrawerOpen((prev) => !prev);
        setNotebookOpen(false);
        setInventoryOpen(false);
        return;
      }

      if ((e.key === "i" || e.key === "I") && screen === "map" && wegoActive) {
        e.preventDefault();
        setInventoryOpen((prev) => !prev);
        setNotebookOpen(false);
        setMapDrawerOpen(false);
        return;
      }

      if (e.key === "Escape") {
        if (activeShopType) {
          e.preventDefault();
          setActiveShopType(null);
          return;
        }
        if (inventoryOpen) {
          e.preventDefault();
          setInventoryOpen(false);
          return;
        }
        if (newspaperModalOpen) {
          e.preventDefault();
          setNewspaperModalOpen(false);
          return;
        }
        if (targetingSkill) {
          e.preventDefault();
          setTargetingSkill(null);
          return;
        }
      }

      if (e.key === "Tab" && screen === "map" && wegoActive && (onlineMe?.servantMaterialized || ownSpySwarm)) {
        e.preventDefault();
        setActiveControlActor((prev) => {
          if (prev === "MASTER") return onlineMe?.servantMaterialized ? "SERVANT" : ownSpySwarm ? "SWARM" : "MASTER";
          if (prev === "SERVANT") return ownSpySwarm ? "SWARM" : "MASTER";
          return "MASTER";
        });
        return;
      }

      if (screen === "map" && wegoActive && onlineMe) {
        const actorForKey =
          activeControlActor === "SERVANT" && onlineMe.servantMaterialized
            ? "SERVANT"
            : "MASTER";
        if (e.key === "v" || e.key === "V") {
          e.preventDefault();
          handleSelectCombatSkill("MASTER", "INVESTIGATE_PEOPLE");
          return;
        }
        if (e.key === "b" || e.key === "B") {
          e.preventDefault();
          handleSelectCombatSkill("MASTER", "INSPECT_BOUNDED_FIELD");
          return;
        }
        if (e.key === "f" || e.key === "F") {
          e.preventDefault();
          handleToggleSearchFootprints();
          return;
        }
        if (e.key === "q" || e.key === "Q") {
          e.preventDefault();
          handleSelectCombatSkill(actorForKey, "BASIC");
        } else if (e.key === "1") {
          handleSelectCombatSkill(actorForKey, "SKILL_1");
        } else if (e.key === "2") {
          handleSelectCombatSkill(actorForKey, "SKILL_2");
        } else if (e.key === "3") {
          handleSelectCombatSkill(actorForKey, "SKILL_3");
        } else if (e.key === "4") {
          handleSelectCombatSkill(actorForKey, "SKILL_4");
        } else if ((e.key === "r" || e.key === "R") && actorForKey === "SERVANT") {
          e.preventDefault();
          handleSelectCombatSkill("SERVANT", "NP");
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    wegoActive,
    onlineMe,
    screen,
    sprintEnabled,
    normalMoveLimit,
    room,
    targetingSkill,
    newspaperModalOpen,
    activeDayPhase,
    activeControlActor,
    effectiveMasterId,
    effectiveServantId,
  ]);

  const swapPerspective = () => {
    if (isOnline) return;
    setActiveUnitKey((prev) => (prev === "A" ? "B" : "A"));
    setCenterSignal((c) => c + 1);
  };

  const layerLabel =
    activePos.z === 0
      ? "Layer 0 · Ground"
      : activePos.z === 1
        ? "Layer 1 · 2nd Floor"
        : "Layer 2 · Rooftop";

  const unlockedNotebookCount = useMemo(() => {
    if (!room.snapshot) return 0;
    return room.snapshot.notebookEntries.filter(
      (e) => e.masterPts >= 500 || e.servantPts >= 200 || e.basePts >= 700,
    ).length;
  }, [room.snapshot]);

  const onlineCount =
    room.snapshot?.matchRoster.filter((s) => s.connected).length ??
    room.snapshot?.players.filter((p) => p.connected).length ??
    0;
  const totalSlots =
    room.snapshot?.matchRoster.length ?? room.snapshot?.players.length ?? 0;

  return (
    <div className="min-h-screen bg-[#0b0e14] text-[#e7dec8]">
      {screen === "map" ? (
        <div className="relative h-screen w-screen overflow-hidden">
          {/* Top-Left Sector, Layer & Connection Telemetry Badge */}
          <div className="pointer-events-none fixed top-3 left-3 z-30 flex flex-col gap-2">
            <div className="pointer-events-auto rounded-lg border border-[#c8aa6e]/35 bg-[#0d1119]/90 px-3.5 py-2 shadow-xl backdrop-blur">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-fate-serif text-sm font-bold text-[#f4ecd8]">
                  {activeSector ? `Sector 0${activeSector.id} — ${activeSector.name}` : sectorMap.name}
                </span>
                <span className="rounded bg-amber-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                  {onlineMe ? onlineMe.displayName : `Unit ${activeUnitKey}`} · {layerLabel}
                </span>
                <span className="rounded bg-sky-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                  Vision {getVisionRadius(activePos.z)}t
                </span>
                {activeLeyline ? (
                  <span className="rounded border border-cyan-400/40 bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                    ✦ {activeLeyline.name} (+{activeLeyline.masterManaPerTurn}M / +
                    {activeLeyline.servantManaPerTurn}S Mana/t)
                  </span>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#9ba3b4]">
                <span>
                  Pos: ({activePos.x}, {activePos.y}, z={activePos.z})
                </span>
                <span>•</span>
                <span className="text-emerald-300">
                  {activeBuilding
                    ? isPublicNamedBuilding(activeBuilding)
                      ? activeBuilding.name
                      : (room.snapshot?.visibleBoundedFields ?? []).some(
                            (f) => f.isOwn && f.buildingId === activeBuilding.id,
                          )
                        ? "Own Bounded Field Interior"
                        : "Building Interior"
                    : "Outside (Street / Park)"}
                </span>
                {wegoActive && room.snapshot ? (
                  <>
                    <span>•</span>
                    <span className="text-sky-300">
                      Civilians in LOS: {room.snapshot.visibleCivilians.length} (of{" "}
                      {room.snapshot.totalNpcCount} NPCs)
                    </span>
                  </>
                ) : otherUnits.length > 0 ? (
                  <>
                    <span>•</span>
                    <span className={losCheck.visible ? "text-emerald-400" : "text-red-400"}>
                      {otherUnits[0].label}:{" "}
                      {losCheck.visible ? "VISIBLE" : `HIDDEN (${losCheck.reason})`}
                    </span>
                  </>
                ) : null}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {!isOnline ? (
                  <button
                    type="button"
                    onClick={swapPerspective}
                    className="rounded border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
                  >
                    Swap Perspective (Unit A ↔ Unit B)
                  </button>
                ) : null}
                <span className="text-[10px] text-[#7e8799]">
                  {wegoActive
                    ? `Click/WASD: Plan Move · [Shift]: Sprint · [E]: Stairs · Right-Drag: Pan${rendererMode === "3d" ? " · [ / ] or Shift+Right-Drag: Rotate" : ""}`
                    : `Left-Click / WASD: Move · [E]: Stairs · Right-Drag: Pan · Scroll: Zoom${rendererMode === "3d" ? " · [ / ] Rotate" : ""}`}
                </span>
              </div>
            </div>
          </div>

          {/* Top-Right Online Lobby, View Switcher & Debug Button */}
          <div className="fixed top-3 right-3 z-30 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setLobbyOpen(true)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold shadow-lg backdrop-blur transition ${
                isOnline
                  ? "border-emerald-400/55 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900/80"
                  : "border-[#c8aa6e]/50 bg-[#0d1119]/90 text-[#f4ecd8] hover:border-[#c8aa6e]"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  room.status === "CONNECTED"
                    ? "bg-emerald-400"
                    : room.status === "RECONNECTING"
                      ? "bg-amber-400"
                      : "bg-slate-400"
                }`}
              />
              {isOnline && room.snapshot
                ? `Room ${room.snapshot.roomCode} (${onlineCount}/${totalSlots})`
                : "Online Lobby"}
            </button>

            <button
              type="button"
              onClick={() => setRendererMode((m) => (m === "3d" ? "2d" : "3d"))}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold shadow-lg backdrop-blur transition ${
                rendererMode === "3d"
                  ? "border-cyan-400/60 bg-cyan-950/80 text-cyan-200 hover:bg-cyan-900/80"
                  : "border-amber-400/60 bg-amber-950/80 text-amber-200 hover:bg-amber-900/80"
              }`}
              title="Switch between Three.js 3D and PixiJS 2.5D"
            >
              {rendererMode === "3d" ? "3D: Three.js (Swap to Pixi)" : "2.5D: PixiJS (Swap to 3D)"}
            </button>

            <div className="flex rounded-lg border border-[#c8aa6e]/30 bg-[#0d1119]/90 p-0.5 backdrop-blur">
              <button
                type="button"
                onClick={() => setScreen("map")}
                className="rounded-md bg-[#c8aa6e] px-3 py-1.5 text-xs font-semibold text-[#0b0e14]"
              >
                {rendererMode === "3d" ? "3D Map (2.1.1)" : "2.5D Map (2.1.1)"}
              </button>
              <button
                type="button"
                onClick={() => setScreen("sandbox")}
                className="rounded-md px-3 py-1.5 text-xs font-semibold text-[#b6ad99] hover:text-white"
              >
                Character Sandbox
              </button>
            </div>

            {DEBUG_ENABLED ? (
              <button
                type="button"
                onClick={() => setDevOpen((prev) => !prev)}
                className="rounded-lg border border-amber-400/50 bg-[#0d1119]/90 px-3 py-1.5 text-xs font-bold text-amber-300 shadow-lg backdrop-blur hover:bg-amber-500/20"
              >
                [F9] DevPanel
              </button>
            ) : null}
          </div>

          {/* Top-Center War Clock, Day/Night Phase & Currency HUD (Subphase 1.5.2) */}
          {showMatchHud && room.snapshot && onlineMe ? (
            <>
              <TopWarClockHud
                day={room.snapshot.day}
                dayPhase={room.snapshot.dayPhase}
                clockText={room.snapshot.clockText}
                turnNumber={room.snapshot.turnNumber}
                yen={onlineMe.yen}
                dailyStipend={getDailyStipendYen(effectiveMasterId)}
                aliveCount={room.snapshot.aliveCount}
                totalTeams={room.snapshot.totalTeams}
                daytimeAlerts={room.snapshot.daytimeAlerts}
              />
              <ReactionResolutionBanner notices={room.snapshot.reactionNotices ?? []} />
              <CommandSealBanner
                notices={room.snapshot.commandSealNotices ?? []}
                topOffsetClass={
                  (room.snapshot.reactionNotices?.length ?? 0) > 0 ? "top-40" : "top-16"
                }
              />
            </>
          ) : null}

          {/* Last Turn Combat & Movement Resolution Feed */}
          {wegoActive &&
          room.snapshot?.lastTurnLog &&
          room.snapshot.lastTurnLog.phases.some((p) => p.details.length > 0) ? (
            dismissedTurnLogTurn === room.snapshot.lastTurnLog.turnNumber ? (
              <button
                type="button"
                onClick={() => setDismissedTurnLogTurn(null)}
                className="fixed right-3 top-14 z-20 rounded-md border border-[#c8aa6e]/40 bg-[#0d1119]/90 px-2.5 py-1 text-[10px] font-semibold text-[#c8aa6e] shadow-lg backdrop-blur hover:border-[#facc15] hover:text-[#facc15]"
              >
                Turn {room.snapshot.lastTurnLog.turnNumber} Log
              </button>
            ) : (
              <div className="fixed right-3 top-14 z-20 max-h-56 w-80 overflow-y-auto rounded-lg border border-[#c8aa6e]/40 bg-[#0b0e14]/92 p-2.5 text-[11px] text-[#d6cfbf] shadow-xl backdrop-blur">
                <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#c8aa6e]/20 pb-1">
                  <span className="font-bold uppercase tracking-wider text-[#facc15]">
                    Turn {room.snapshot.lastTurnLog.turnNumber} Resolution
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDismissedTurnLogTurn(room.snapshot?.lastTurnLog?.turnNumber ?? null)
                    }
                    className="rounded border border-white/15 px-1.5 py-0.5 text-[9px] text-[#9ba3b4] hover:bg-white/10"
                  >
                    Hide
                  </button>
                </div>
                <div className="space-y-1">
                  {room.snapshot.lastTurnLog.phases
                    .filter((p) => p.details.length > 0)
                    .map((p) => (
                      <div key={p.phase} className="space-y-0.5">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-[#c8aa6e]">
                          {p.phaseName}
                        </div>
                        {p.details.map((line, idx) => (
                          <div key={`${p.phase}-${idx}`} className="leading-snug text-[#f4ecd8]">
                            {line}
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              </div>
            )
          ) : null}

          {/* Side-by-side Three.js 3D / PixiJS 2.5D Canvas */}
          {(() => {
            const canvasProps: IsoMapCanvasProps = {
              map: sectorMap,
              activeUnit: activeUnitInfo,
              otherUnits,
              ownServant: ownMaterializedServant,
              visibleCivilians: room.snapshot?.visibleCivilians,
              visibleServants: room.snapshot?.visibleServants,
              debugGmEntities: room.snapshot?.debugGmEntities,
              onMoveActiveUnit: handleMoveActiveUnit,
              showGridCoords,
              xRayBuildings,
              dimOtherLayers,
              fogEnabled,
              showLosOverlay,
              showChatRadii,
              centerSignal,
              wegoActive,
              reachableTiles,
              normalMoveLimit,
              plannedPath: onlineMe?.pendingMovePath ?? [],
              servantPlannedPath: onlineMe?.pendingServantMovePath ?? [],
              plannedStairTarget: onlineMe?.pendingStairTarget ?? null,
              servantPlannedStairTarget: onlineMe?.pendingServantStairTarget ?? null,
              onPlanTileClick: handlePlanTileClick,
              onStepKeyInWego: handleStepKeyInWego,
              activeControlActor,
              onSelectControlActor: setActiveControlActor,
              targetingPreview,
              queuedMasterTarget: queuedMasterMarker,
              queuedServantTarget: queuedServantMarker,
              zocTiles: room.snapshot?.zocTiles ?? [],
              visibleTraps: room.snapshot?.visibleTraps ?? [],
              showTetherRadius:
                showTetherRadius ||
                (wegoActive && activeControlActor === "SERVANT" && Boolean(ownMaterializedServant)),
              tetherRange: activeServantDef.tetherRange,
              dayPhase: activeDayPhase,
              daytimeAlerts: room.snapshot?.daytimeAlerts ?? [],
              showDistrictOverlay,
              showTransitRoutes,
              openDoors: room.snapshot?.openDoors ?? [],
              visibleBoundedFields: room.snapshot?.visibleBoundedFields ?? [],
              sealedDoorTiles: room.snapshot?.sealedDoorTiles ?? [],
              showBoundedScanRadius:
                showBoundedScanRadius ||
                onlineMe?.pendingMasterAction?.slot === "INSPECT_BOUNDED_FIELD",
              smokeClouds: room.snapshot?.smokeClouds ?? [],
              scorchedZones: room.snapshot?.scorchedZones ?? [],
              ownMercurySensors: room.snapshot?.ownMercurySensors ?? [],
              ownSpySwarm,
              insectPlagueZones: room.snapshot?.insectPlagueZones ?? [],
              domainVisionOrigin: room.snapshot?.domainVisionOrigin ?? null,
              extraVisionRadius: room.snapshot?.extraVisionRadius ?? 0,
              visibleGroundDrops: room.snapshot?.visibleGroundDrops ?? [],
              visibleFootprints: room.snapshot?.visibleFootprints ?? [],
              showShopTrafficOverlay: DEBUG_ENABLED && showShopTrafficOverlay,
              onCombatTargetClick: handleCombatTargetClick,
            };
            return rendererMode === "3d" ? (
              <CityMap3DCanvas {...canvasProps} />
            ) : (
              <IsoMapCanvas {...canvasProps} />
            );
          })()}

          {/* Bottom-Left Proximity Chat HUD (Subphase 1.4.2) */}
          {wegoActive ? (
            <ProximityChatHud
              messages={room.chatMessages}
              onSendChat={room.sendChat}
            />
          ) : null}

          {/* Stacked Bottom-Center Personal Alerts + Banners + Circular Investigation Row + Split Master/Servant HUD */}
          <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-3">
            {room.snapshot?.status === "ACTIVE" && onlineMe?.eliminated ? (
              <div className="pointer-events-auto rounded-lg border border-rose-500/80 bg-[#2a0912]/95 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-rose-100 shadow-xl backdrop-blur">
                Eliminated — Spectating Remaining Masters
              </div>
            ) : null}
            {room.snapshot?.personalAlerts
              .filter((a) => !dismissedAlertIds.includes(a.id))
              .map((alert) => (
                <div
                  key={alert.id}
                  className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold shadow-xl backdrop-blur ${
                    alert.kind === "BEING_WATCHED" ||
                    alert.kind === "ZOC_LOCKED" ||
                    alert.kind === "BOUNDED_FIELD_ALARM" ||
                    alert.kind === "BOUNDED_BREACH_FAIL" ||
                    alert.kind === "ARCANE_ALARM_TRIGGERED" ||
                    alert.kind === "INSECT_PLAGUE_HIT"
                      ? "border-rose-400/80 bg-[#260b12]/95 text-rose-100"
                      : alert.kind === "INVESTIGATION_SUCCESS" ||
                          alert.kind === "ZOC_ESCAPED" ||
                          alert.kind === "BOUNDED_BREACH_SUCCESS" ||
                          alert.kind === "BOUNDED_FIELD_BUILT" ||
                          alert.kind === "SHOP_NOTICE" ||
                          alert.kind === "MERIT_BONUS" ||
                          alert.kind === "ITEM_USED" ||
                          alert.kind === "SPY_SWARM_UPDATE" ||
                          alert.kind === "NIGHT_HUNT_SUCCESS"
                        ? "border-emerald-400/80 bg-[#0b2017]/95 text-emerald-100"
                        : alert.kind === "BOUNDED_INSPECT_RESULT" ||
                            alert.kind === "SLEEP_WOKE_UP" ||
                            alert.kind === "FOOTPRINTS_RESULT" ||
                            alert.kind === "IDENTIFY_SERVANT_RESULT" ||
                            alert.kind === "MERCURY_SENSOR_ALERT" ||
                            alert.kind === "VOLUMEN_BLOCKED" ||
                            alert.kind === "CREST_WORMS_PAID" ||
                            alert.kind === "PARASITE_DRAIN" ||
                            alert.kind === "TRAIL_OF_TERROR" ||
                            alert.kind === "GAE_DEARG_DISPEL"
                          ? "border-cyan-400/80 bg-[#0b1b26]/95 text-cyan-100"
                          : alert.kind === "COMMAND_SEAL_USED" ||
                              alert.kind === "SLEEP_AMBUSH_WOKEN" ||
                              alert.kind === "CHURCH_CONTRACT_POSTED" ||
                              alert.kind === "BLEED_TICK" ||
                              alert.kind === "CURSED_WOUND_BLOCKED" ||
                              alert.kind === "LOVE_SPOT_DEBUFF" ||
                              alert.kind === "TWIN_SPEAR_WOUND"
                            ? "border-rose-400/80 bg-[#260b12]/95 text-rose-100"
                            : alert.kind === "CHURCH_CONTRACT_COMPLETED"
                              ? "border-emerald-400/80 bg-[#0b2017]/95 text-emerald-100"
                              : alert.kind === "BOUNDED_DISTRICT_RUMOR" ||
                                  alert.kind === "NEWSPAPER_PUBLISHED"
                                ? "border-amber-400/80 bg-[#23150b]/95 text-amber-100"
                                : "border-amber-400/80 bg-[#241909]/95 text-amber-100"
                  }`}
                >
                  <span>
                    <strong className="uppercase">
                      {alert.kind === "BEING_WATCHED"
                        ? "Counter-Intel Alert:"
                        : alert.kind === "INVESTIGATION_SUCCESS"
                          ? "Investigation Unnoticed:"
                          : alert.kind === "ZOC_LOCKED"
                            ? "ZoC Escape Failed:"
                            : alert.kind === "ZOC_ESCAPED"
                              ? "Escaped ZoC:"
                              : alert.kind === "BOUNDED_FIELD_ALARM"
                                ? "Wake Alarm:"
                                : alert.kind === "BOUNDED_BREACH_SUCCESS"
                                  ? "Silent Breach:"
                                  : alert.kind === "BOUNDED_BREACH_FAIL"
                                    ? "Breach Failed:"
                                    : alert.kind === "BOUNDED_INSPECT_RESULT"
                                      ? "Bounded Scan:"
                                      : alert.kind === "BOUNDED_FIELD_BUILT"
                                        ? "Bounded Field:"
                                        : alert.kind === "BOUNDED_DISTRICT_RUMOR"
                                          ? "Arcane Distortion:"
                                          : alert.kind === "SLEEP_WOKE_UP"
                                            ? "Awakened:"
                                            : alert.kind === "SLEEP_AMBUSH_WOKEN"
                                              ? "Sleep Ambush!"
                                              : alert.kind === "COMMAND_SEAL_USED"
                                                ? "Command Seal:"
                                                : alert.kind === "CHURCH_CONTRACT_POSTED"
                                                  ? "Church Contract:"
                                                  : alert.kind === "CHURCH_CONTRACT_COMPLETED"
                                                    ? "Contract Complete:"
                                                    : alert.kind === "FOOTPRINTS_RESULT"
                                                      ? "Search Footprints:"
                                                      : alert.kind === "IDENTIFY_SERVANT_RESULT"
                                                        ? "Identify Servant:"
                                                        : alert.kind === "NEWSPAPER_PUBLISHED"
                                                          ? "Daily Press:"
                                                          : alert.kind === "MERIT_BONUS"
                                                            ? "Merit Bonus:"
                                                            : alert.kind === "SHOP_NOTICE"
                                                              ? "Fuyuki Merchant:"
                                                              : alert.kind === "ARCANE_ALARM_TRIGGERED"
                                                                ? "Arcane Alarm!"
                                                                : alert.kind === "ITEM_USED"
                                                                  ? "Item Used:"
                                                                  : alert.kind === "MERCURY_SENSOR_ALERT"
                                                                    ? "Mercury Sensor:"
                                                                    : alert.kind === "VOLUMEN_BLOCKED"
                                                                      ? "Volumen Hydrargyrum:"
                                                                      : alert.kind === "CREST_WORMS_PAID"
                                                                        ? "Crest Worms:"
                                                                        : alert.kind === "SPY_SWARM_UPDATE"
                                                                          ? "Spy Swarm:"
                                                                          : alert.kind === "INSECT_PLAGUE_HIT"
                                                                            ? "Insect Plague:"
                                                                            : alert.kind === "PARASITE_DRAIN"
                                                                              ? "Silent Parasite:"
                                                                              : alert.kind === "NIGHT_HUNT_SUCCESS"
                                                                                ? "Night Hunt:"
                                                                                : alert.kind === "TRAIL_OF_TERROR"
                                                                                  ? "Trail of Terror:"
                                                                                  : alert.kind === "BLEED_TICK"
                                                                                    ? "Bleed:"
                                                                                    : alert.kind === "CURSED_WOUND_BLOCKED"
                                                                                      ? "Gáe Buidhe Curse:"
                                                                                      : alert.kind === "GAE_DEARG_DISPEL"
                                                                                        ? "Gáe Dearg Dispel:"
                                                                                        : alert.kind === "LOVE_SPOT_DEBUFF"
                                                                                          ? "Love Spot:"
                                                                                          : alert.kind === "TWIN_SPEAR_WOUND"
                                                                                            ? "Twin Spear Wound:"
                                                                                            : "Investigation Noticed:"}
                    </strong>{" "}
                    {alert.message}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDismissedAlertIds((prev) => [...prev, alert.id])}
                    className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] hover:bg-white/10"
                  >
                    Dismiss
                  </button>
                </div>
              ))}
            {combatNotice || room.lastError ? (
              <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-red-400/70 bg-[#220d11]/95 px-3 py-1 text-[11px] font-semibold text-red-100 shadow-lg backdrop-blur">
                <span>{combatNotice ?? room.lastError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setCombatNotice(null);
                    room.clearError();
                  }}
                  className="rounded border border-red-300/40 px-1.5 py-0.5 text-[10px] hover:bg-red-500/20"
                >
                  OK
                </button>
              </div>
            ) : null}
            {skillModePicker ? (
              <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-[#facc15]/70 bg-[#141722]/95 px-3.5 py-2 text-xs text-[#f4ecd8] shadow-xl backdrop-blur">
                <span className="font-bold text-[#facc15]">{skillModePicker.title}:</span>
                {skillModePicker.options.map((opt) => (
                  <button
                    key={opt.mode}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => handleChooseSkillMode(opt)}
                    className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                      opt.disabled
                        ? "cursor-not-allowed border-white/10 bg-[#141722] text-[#64748b] opacity-60"
                        : "border-[#c8aa6e]/60 bg-[#1e2436] text-[#f4ecd8] hover:border-[#facc15] hover:bg-[#2a324a]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSkillModePicker(null)}
                  className="rounded border border-white/15 px-2 py-1 text-[10px] text-[#9ba3b4] hover:bg-white/10"
                >
                  Cancel
                </button>
              </div>
            ) : null}
            {targetingPreview ? (
              <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-rose-400/70 bg-[#1c0f15]/95 px-3.5 py-1.5 text-xs font-semibold text-rose-100 shadow-lg backdrop-blur">
                <span>
                  {targetingPreview.isSelfClick ? (
                    <>
                      Activate <strong className="text-amber-300">{targetingPreview.label}</strong>{" "}
                      — Click your{" "}
                      {targetingPreview.actor === "SERVANT" ? "Servant" : "Master"} on the map
                      (Instant Activation)
                    </>
                  ) : (
                    <>
                      Targeting: <strong className="text-amber-300">{targetingPreview.label}</strong>{" "}
                      (Range {targetingPreview.range}t) — Click target or tile
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTargetingSkill(null);
                    setCombatNotice(null);
                  }}
                  className="rounded border border-rose-300/40 bg-black/40 px-2 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/20"
                >
                  Cancel [Esc]
                </button>
              </div>
            ) : onlineMe?.pendingMasterAction || onlineMe?.pendingServantAction ? (
              <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-emerald-400/50 bg-[#0d1c16]/90 px-3 py-1 text-[11px] text-emerald-100 shadow-lg backdrop-blur">
                {onlineMe.pendingMasterAction ? (
                  <span className="flex items-center gap-1.5">
                    <strong className="text-amber-300">
                      Master Queued:{" "}
                      {getSkillExecutionSpec(
                        effectiveMasterId,
                        "MASTER",
                        onlineMe.pendingMasterAction.slot,
                        onlineMe.inventory?.equippedWeapon,
                        onlineMe.pendingMasterAction.itemId,
                      ).name}
                    </strong>
                    {onlineMe.pendingMasterAction.targetTile ? (
                      <span className="font-mono text-[10px] text-emerald-200">
                        ({onlineMe.pendingMasterAction.targetTile.x},
                        {onlineMe.pendingMasterAction.targetTile.y})
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => room.sendCombatAction("MASTER", null)}
                      className="rounded border border-white/20 px-1 text-[9px] hover:bg-white/10"
                    >
                      Clear
                    </button>
                  </span>
                ) : null}
                {onlineMe.pendingServantAction ? (
                  <span className="flex items-center gap-1.5">
                    <strong className="text-cyan-300">
                      Servant Queued:{" "}
                      {getSkillExecutionSpec(
                        effectiveServantId,
                        "SERVANT",
                        onlineMe.pendingServantAction.slot,
                      ).name}
                      {onlineMe.pendingServantAction.skillMode === "DAMAGE_BOOST"
                        ? " [Surge]"
                        : onlineMe.pendingServantAction.skillMode === "ROOFTOP_LEAP"
                          ? onlineMe.pendingServantAction.targetTile?.z === 0
                            ? " [Leap ↓ Street]"
                            : " [Leap ↑ Rooftop]"
                          : onlineMe.pendingServantAction.skillMode === "ROOFTOP_LEAP_WITH_MASTER"
                            ? onlineMe.pendingServantAction.targetTile?.z === 0
                              ? " [Leap + Master ↓ Street]"
                              : " [Leap + Master ↑ Rooftop]"
                            : ""}
                    </strong>
                    {onlineMe.pendingServantAction.targetTile ? (
                      <span className="font-mono text-[10px] text-cyan-200">
                        ({onlineMe.pendingServantAction.targetTile.x},
                        {onlineMe.pendingServantAction.targetTile.y})
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => room.sendCombatAction("SERVANT", null)}
                      className="rounded border border-white/20 px-1 text-[9px] hover:bg-white/10"
                    >
                      Clear
                    </button>
                  </span>
                ) : null}
              </div>
            ) : null}
            <ContextualActionBar
              map={sectorMap}
              activeUnitPos={
                activeControlActor === "SERVANT" && ownMaterializedServant
                  ? ownMaterializedServant.pos
                  : activePos
              }
              plannedStairTarget={
                activeControlActor === "SERVANT"
                  ? (onlineMe?.pendingServantStairTarget ?? null)
                  : (onlineMe?.pendingStairTarget ?? null)
              }
              onTriggerStair={handleTriggerStair}
              dayPhase={activeDayPhase}
              plannedTransit={onlineMe?.pendingTransit ?? null}
              onTriggerTransit={handleTriggerTransit}
              isServantControlled={activeControlActor === "SERVANT" && Boolean(ownMaterializedServant)}
              servantMaterialized={Boolean(onlineMe?.servantMaterialized)}
              visibleBoundedFields={room.snapshot?.visibleBoundedFields ?? []}
              masterId={effectiveMasterId}
              masterMana={onlineMe?.mana ?? 0}
              masterYen={onlineMe?.yen ?? 0}
              boundedFieldKits={onlineMe?.boundedFieldKits ?? { lv2: 0, lv3: 0, lv4: 0 }}
              inCombat={onlineMe?.movementMode === "COMBAT" || (onlineMe?.combatCooldownTurns ?? 0) > 0}
              boundedRebuildCooldownTurns={onlineMe?.boundedRebuildCooldownTurns ?? 0}
              pendingMasterAction={onlineMe?.pendingMasterAction ?? null}
              onQueueBoundedAction={wegoActive ? handleQueueBoundedAction : undefined}
              onEnterSleep={
                wegoActive && onlineMe
                  ? (healSrv) => room.sendSleepState(true, healSrv)
                  : undefined
              }
              sleepHealServant={sleepHealPref}
              onToggleSleepHealServant={setSleepHealPref}
              activeContractsCount={
                (room.snapshot?.churchContracts ?? []).filter((c) => c.status === "ACTIVE").length
              }
              onOpenChurchContracts={() => setContractsModalOpen(true)}
              onOpenNewspaper={() => setNewspaperModalOpen(true)}
              newspaperCount={room.snapshot?.newspapers?.length ?? 0}
              onOpenShop={(shopType) => setActiveShopType(shopType)}
              visibleGroundDrops={room.snapshot?.visibleGroundDrops ?? []}
              onPickupGroundLoot={room.sendPickupGroundLoot}
            />
            <InvestigationActionsHud
              visible={Boolean(wegoActive && onlineMe)}
              isQueued={onlineMe?.pendingMasterAction?.slot === "INVESTIGATE_PEOPLE"}
              isInspectBoundedQueued={
                onlineMe?.pendingMasterAction?.slot === "INSPECT_BOUNDED_FIELD"
              }
              isSearchFootprintsQueued={
                onlineMe?.pendingMasterAction?.slot === "SEARCH_FOOTPRINTS"
              }
              dayPhase={activeDayPhase}
              masterInt={activeMaster.stats.int}
              notebookSpeed={activeMasterDerived.notebookSpeed}
              investigationStreak={onlineMe?.investigationStreak ?? 0}
              turnsSinceInvestigation={onlineMe?.turnsSinceInvestigation ?? 0}
              onToggleInvestigatePeople={handleToggleInvestigatePeople}
              onToggleInspectBounded={handleToggleInspectBounded}
              onToggleSearchFootprints={handleToggleSearchFootprints}
            />
            <BottomActionHud
              selectedMasterId={effectiveMasterId}
              selectedServantId={effectiveServantId}
              currentStamina={onlineMe?.stamina}
              maxStamina={onlineMe?.staminaMax}
              servantMaterialized={onlineMe?.servantMaterialized}
              canToggleServant={wegoActive}
              onToggleServantMaterialize={() => {
                if (onlineMe) {
                  room.sendToggleServantMaterialize(!onlineMe.servantMaterialized);
                }
              }}
              hp={onlineMe?.hp}
              hpMax={onlineMe?.hpMax}
              mana={onlineMe?.mana}
              manaMax={onlineMe?.manaMax}
              shield={onlineMe?.shield}
              volumenCooldownTurns={onlineMe?.volumenCooldownTurns ?? 0}
              servantHp={onlineMe?.servantHp}
              servantHpMax={onlineMe?.servantHpMax}
              servantMana={onlineMe?.servantMana}
              servantManaMax={onlineMe?.servantManaMax}
              servantShield={onlineMe?.servantShield}
              invisibleAirActive={onlineMe?.invisibleAirActive}
              masterCooldowns={onlineMe?.masterCooldowns}
              servantCooldowns={onlineMe?.servantCooldowns}
              masterStatuses={onlineMe?.masterStatuses}
              servantStatuses={onlineMe?.servantStatuses}
              ammo={onlineMe?.ammo}
              equippedWeapon={onlineMe?.inventory?.equippedWeapon}
              equippedMobility={onlineMe?.inventory?.equippedMobility}
              equippedMobilityTurnsRemaining={
                onlineMe?.inventory?.equippedMobilityTurnsRemaining
              }
              consumables={onlineMe?.inventory?.consumables}
              tetherDistance={
                onlineMe && onlineMe.servantMaterialized
                  ? Math.hypot(
                      onlineMe.servantPos.x - onlineMe.pos.x,
                      onlineMe.servantPos.y - onlineMe.pos.y,
                    )
                  : 0
              }
              queuedMasterSlot={onlineMe?.pendingMasterAction?.slot ?? null}
              queuedManaTransferAmount={onlineMe?.pendingMasterAction?.manaTransferAmount ?? null}
              queuedServantSlot={onlineMe?.pendingServantAction?.slot ?? null}
              targetingActor={targetingSkill?.actor ?? null}
              targetingSlot={targetingSkill?.slot ?? null}
              activeControlActor={activeControlActor}
              ownSpySwarm={ownSpySwarm}
              onSelectControlActor={setActiveControlActor}
              onSelectSkill={handleSelectCombatSkill}
              onSelectManaTransfer={handleSelectManaTransfer}
              combatInteractable={wegoActive}
              movementMode={onlineMe?.movementMode}
              commandSeals={onlineMe?.commandSeals ?? 3}
              onSelectCommandSeal={handleSelectCommandSeal}
            />
          </div>

          {/* Mid-Right Quick Drawers: Notebook (N) & Sector Map (M) (Subphase 1.4.2) */}
          <QuickDrawersHud
            notebookOpen={notebookOpen}
            mapOpen={mapDrawerOpen}
            inventoryOpen={inventoryOpen}
            unlockedEntriesCount={unlockedNotebookCount}
            consumableCount={(onlineMe?.inventory?.consumables ?? []).reduce(
              (acc, c) => acc + c.quantity,
              0,
            )}
            onToggleNotebook={() => {
              setNotebookOpen((prev) => !prev);
              setMapDrawerOpen(false);
              setInventoryOpen(false);
            }}
            onToggleMap={() => {
              setMapDrawerOpen((prev) => !prev);
              setNotebookOpen(false);
              setInventoryOpen(false);
            }}
            onToggleInventory={
              wegoActive
                ? () => {
                    setInventoryOpen((prev) => !prev);
                    setNotebookOpen(false);
                    setMapDrawerOpen(false);
                  }
                : undefined
            }
          />
          {showMatchHud &&
          (room.snapshot?.churchContracts ?? []).some((c) => c.status === "ACTIVE") ? (
            <button
              type="button"
              onClick={() => setContractsModalOpen(true)}
              className="fixed top-16 right-3 z-30 rounded-lg border border-amber-400/60 bg-[#1a1409]/90 px-3 py-1.5 text-[11px] font-bold text-amber-200 shadow-lg backdrop-blur hover:bg-amber-500/20"
            >
              ⚔ Seal Contracts (
              {(room.snapshot?.churchContracts ?? []).filter((c) => c.status === "ACTIVE").length})
            </button>
          ) : null}

          {/* Bottom-Right WEGO Turn Clock & Ready Check HUD (Subphase 1.3.2) */}
          {wegoActive && room.snapshot && onlineMe ? (
            <TurnControlHud
              snapshot={room.snapshot}
              me={onlineMe}
              sprintEnabled={sprintEnabled}
              onToggleSprint={handleToggleSprint}
              onToggleReady={() => room.sendReady(!onlineMe.ready)}
              onClearPlan={() => room.sendTurnIntent([], false, null)}
            />
          ) : null}

          <NotebookDrawer
            isOpen={notebookOpen}
            onClose={() => setNotebookOpen(false)}
            entries={room.snapshot?.notebookEntries ?? []}
            masterInt={activeMaster.stats.int}
            onIdentifyServant={wegoActive ? room.sendIdentifyServant : undefined}
          />

          <NewspaperModal
            isOpen={newspaperModalOpen}
            onClose={() => setNewspaperModalOpen(false)}
            editions={room.snapshot?.newspapers ?? []}
            pendingObituariesCount={room.snapshot?.pendingObituariesCount ?? 0}
          />

          <SectorMapDrawer
            isOpen={mapDrawerOpen}
            onClose={() => setMapDrawerOpen(false)}
            map={sectorMap}
            myPos={activePos}
            myServantPos={ownMaterializedServant?.pos ?? null}
            visibleCivilians={room.snapshot?.visibleCivilians ?? []}
            visibleServants={room.snapshot?.visibleServants ?? []}
            daytimeAlerts={room.snapshot?.daytimeAlerts ?? []}
            dayPhase={activeDayPhase}
            onBoardTransit={handleTriggerTransit}
            debugEnabled={DEBUG_ENABLED}
            onDebugTeleport={(pos) => {
              handleMoveActiveUnit(getNearestWalkableTile(sectorMap, pos));
              setCenterSignal((c) => c + 1);
            }}
          />

          <VictoryOverlay
            victory={room.snapshot?.victory ?? null}
            isHost={Boolean(room.snapshot && room.snapshot.hostPlayerId === room.playerId)}
            onReturnToLobby={room.sendReturnToLobby}
          />

          <ChurchContractsModal
            isOpen={contractsModalOpen}
            onClose={() => setContractsModalOpen(false)}
            contracts={room.snapshot?.churchContracts ?? []}
            insideChurch={Boolean(onlineMe && isInsideChurchBuilding(sectorMap, onlineMe.pos))}
            onAcceptContract={(contractId) => room.sendAcceptChurchContract(contractId)}
          />

          <InventoryDrawer
            isOpen={inventoryOpen}
            onClose={() => setInventoryOpen(false)}
            yen={onlineMe?.yen ?? 0}
            dailyStipend={getDailyStipendYen(effectiveMasterId)}
            inventory={onlineMe?.inventory ?? createEmptyInventory()}
            ammo={
              onlineMe?.ammo ?? {
                originBullets: 0,
                c4Charges: 0,
                blackKeys: 0,
                pistolAmmo: 0,
                sniperAmmo: 0,
              }
            }
            boundedFieldKits={onlineMe?.boundedFieldKits ?? { lv2: 0, lv3: 0, lv4: 0 }}
            masterStatuses={onlineMe?.masterStatuses ?? []}
            pendingMasterAction={onlineMe?.pendingMasterAction ?? null}
            combatInteractable={wegoActive}
            onUseConsumable={handleUseConsumable}
          />

          <ShopModal
            isOpen={Boolean(activeShopType)}
            shopType={activeShopType}
            onClose={() => setActiveShopType(null)}
            map={sectorMap}
            masterId={effectiveMasterId}
            yen={onlineMe?.yen ?? 0}
            dailyStipend={getDailyStipendYen(effectiveMasterId)}
            inventory={onlineMe?.inventory ?? createEmptyInventory()}
            ammo={
              onlineMe?.ammo ?? {
                originBullets: 0,
                c4Charges: 0,
                blackKeys: 0,
                pistolAmmo: 0,
                sniperAmmo: 0,
              }
            }
            boundedFieldKits={onlineMe?.boundedFieldKits ?? { lv2: 0, lv3: 0, lv4: 0 }}
            boutiqueDisguiseUsed={onlineMe?.boutiqueDisguiseUsed ?? false}
            boutiqueDisguiseCount={room.snapshot?.boutiqueDisguiseCount ?? 0}
            hasKireiChurchDiscount={Boolean(
              onlineMe?.masterStatuses.some(
                (s) => s.kind === "KIREI_CHURCH_DISCOUNT" && s.turnsRemaining > 0,
              ),
            )}
            blackMarketStock={room.snapshot?.blackMarketStock ?? []}
            notebookEntries={room.snapshot?.notebookEntries ?? []}
            activeContractsCount={
              (room.snapshot?.churchContracts ?? []).filter((c) => c.status === "ACTIVE").length
            }
            onPurchase={room.sendShopPurchase}
            onPawnItem={room.sendShopPawnItem}
            onOpenContracts={() => setContractsModalOpen(true)}
          />

          {isOnline && room.snapshot?.sleeping && onlineMe ? (
            <SleepOverlay
              snapshot={room.snapshot}
              me={onlineMe}
              onSetSleepState={room.sendSleepState}
              onToggleReady={() => room.sendReady(!onlineMe.ready)}
            />
          ) : null}
        </div>
      ) : (
        <div className="relative">
          <div className="fixed bottom-4 left-4 z-30">
            <button
              type="button"
              onClick={() => setScreen("map")}
              className="rounded-lg border border-[#c8aa6e]/60 bg-[#121722] px-3.5 py-2 text-xs font-bold text-[#f4ecd8] shadow-xl hover:bg-[#1a2233]"
            >
              ← Back to 2.5D Map (1.5.2)
            </button>
          </div>
          <CharacterSandbox
            tab={sandboxTab}
            onTabChange={setSandboxTab}
            selectedMasterId={selectedMasterId}
            onSelectMaster={setSelectedMasterId}
            selectedServantId={selectedServantId}
            onSelectServant={setSelectedServantId}
            onOpenDebug={() => setDevOpen((prev) => !prev)}
            debugEnabled={DEBUG_ENABLED}
          />
        </div>
      )}

      <LobbyOverlay
        isOpen={lobbyOpen}
        onClose={() => setLobbyOpen(false)}
        status={room.status}
        snapshot={room.snapshot}
        playerId={room.playerId}
        reconnectToken={room.reconnectToken}
        lastError={room.lastError}
        recentSessions={room.recentSessions}
        onRemoveRecentSession={room.removeRecentSession}
        onClearError={room.clearError}
        initialMasterId={selectedMasterId}
        initialServantId={selectedServantId}
        onConnect={room.connect}
        onDisconnect={() => room.disconnect(true)}
        onSelectLoadout={room.sendLoadout}
        onStartMatch={room.sendStartMatch}
      />

      {DEBUG_ENABLED ? (
        <DevPanel
          isOpen={devOpen}
          onClose={() => setDevOpen(false)}
          selectedMasterId={effectiveMasterId}
          selectedServantId={effectiveServantId}
          map={sectorMap}
          activeUnitKey={activeUnitKey}
          onSwapPerspective={swapPerspective}
          unitPos={activePos}
          otherUnitPos={firstOtherPos}
          onMoveUnit={handleMoveActiveUnit}
          showGridCoords={showGridCoords}
          onToggleGridCoords={setShowGridCoords}
          xRayBuildings={xRayBuildings}
          onToggleXRayBuildings={setXRayBuildings}
          dimOtherLayers={dimOtherLayers}
          onToggleDimOtherLayers={setDimOtherLayers}
          fogEnabled={fogEnabled}
          onToggleFog={setFogEnabled}
          showLosOverlay={showLosOverlay}
          onToggleLosOverlay={setShowLosOverlay}
          onCenterCamera={() => setCenterSignal((c) => c + 1)}
          netStatus={room.status}
          roomSnapshot={room.snapshot}
          roomPlayerId={room.playerId}
          reconnectToken={room.reconnectToken}
          pingMs={room.pingMs}
          netError={room.lastError}
          rawLastSnapshotJson={room.rawLastSnapshotJson}
          showChatRadii={showChatRadii}
          onToggleChatRadii={setShowChatRadii}
          onOpenLobby={() => setLobbyOpen(true)}
          onSimulateDrop={room.simulateDropAndReconnect}
          onDisconnectRoom={() => room.disconnect(true)}
          onEndMatch={room.sendDebugEndMatch}
          onStartMatch={room.sendStartMatch}
          onSetTimerPaused={room.sendDebugSetTimerPaused}
          onForceResolveTurn={room.sendDebugForceResolve}
          onSetMovementMode={room.sendDebugSetMovementMode}
          onSetGmHighlight={room.sendDebugSetGmHighlight}
          onSetNotebookProgress={room.sendDebugSetNotebookProgress}
          showTetherRadius={showTetherRadius}
          onToggleTetherRadius={setShowTetherRadius}
          onRefillResources={room.sendDebugRefillResources}
          onResetCooldowns={room.sendDebugResetCooldowns}
          onSetRngMode={room.sendDebugSetRngMode}
          onSetReactionCheckMode={room.sendDebugSetReactionCheckMode}
          onResetInvestigationStreak={room.sendDebugResetInvestigationStreak}
          onToggleDayNight={handleToggleDayNight}
          onAdvanceDay={room.sendDebugAdvanceDay}
          onSpawnDummy={room.sendDebugSpawnDummy}
          showDistrictOverlay={showDistrictOverlay}
          onToggleDistrictOverlay={setShowDistrictOverlay}
          showTransitRoutes={showTransitRoutes}
          onToggleTransitRoutes={setShowTransitRoutes}
          onJumpNearestStation={handleJumpNearestStation}
          dayPhase={activeDayPhase}
          onTeleportSector={handleTeleportSector}
          onForceMapPreset={handleForceMapPreset}
          activePresetSeed={activePresetSeed}
          showBoundedScanRadius={showBoundedScanRadius}
          onToggleBoundedScanRadius={setShowBoundedScanRadius}
          onSetBoundedLevel={room.sendDebugSetBoundedLevel}
          onGrantBoundedKits={room.sendDebugGrantBoundedKits}
          onTeleportBaseEligible={() => {
            room.sendDebugTeleportBaseEligible(true);
            setTimeout(() => setCenterSignal((c) => c + 1), 60);
          }}
          onTriggerNightBaseRoll={room.sendDebugTriggerNightBaseRoll}
          onRefillSeals={room.sendDebugRefillSeals}
          onTriggerAntiCampingContract={room.sendDebugTriggerAntiCampingContract}
          onSimulateSleepAmbush={room.sendDebugSimulateSleepAmbush}
          onTeleportChurch={() => {
            room.sendDebugTeleportChurch(true);
            setTimeout(() => setCenterSignal((c) => c + 1), 60);
          }}
          onTeleportHotel={() => {
            room.sendDebugTeleportHotel(true);
            setTimeout(() => setCenterSignal((c) => c + 1), 60);
          }}
          onOpenContractsModal={() => setContractsModalOpen(true)}
          onKillNearbyNpc={room.sendDebugKillNearbyNpc}
          onPublishNewspaperNow={room.sendDebugPublishNewspaperNow}
          onTeleportNewspaperStand={handleTeleportNewspaperStand}
          onOpenNewspaper={() => setNewspaperModalOpen(true)}
          showShopTrafficOverlay={showShopTrafficOverlay}
          onToggleShopTrafficOverlay={setShowShopTrafficOverlay}
          onAddYen={room.sendDebugAddYen}
          onGrantAllItems={room.sendDebugGrantAllItems}
          onTeleportShop={(shopType) => {
            room.sendDebugTeleportShop(shopType, true);
            setTimeout(() => setCenterSignal((c) => c + 1), 60);
          }}
          onRerollBlackMarket={room.sendDebugRerollBlackMarket}
          onGrantBlackMarketItem={room.sendDebugGrantBlackMarketItem}
          onSpawnFootprintTrails={() => room.sendDebugSpawnFootprintTrails(true)}
          onSwapMaster={room.sendDebugSwapMaster}
          onSwapServant={room.sendDebugSwapServant}
          onFillServantMana={room.sendDebugFillServantMana}
          onRefillBlackKeys={room.sendDebugRefillBlackKeys}
          onGrantManaJewels={room.sendDebugGrantManaJewels}
          onDrainServantMana={() => room.sendDebugDrainServantMana(200)}
          onDrainMasterMana={() => room.sendDebugDrainMasterMana()}
          onSpawnNearbyNpc={room.sendDebugSpawnNearbyNpc}
          onDamageDummy={room.sendDebugDamageDummy}
        />
      ) : null}
    </div>
  );
}
export default App;
