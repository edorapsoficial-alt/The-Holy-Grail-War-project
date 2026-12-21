import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ALL_SHOP_TYPES,
  BB_SKILL_SPECS,
  CHARIOT_FLIGHT_RANGE,
  CREST_WORMS_MANA_TRANSFER_HP_MULT,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  GILLES_SKILL_SPECS,
  HASSAN_SKILL_SPECS,
  ISKANDAR_SKILL_SPECS,
  LANCELOT_SKILL_SPECS,
  STANDARD_MANA_TRANSFER_MIN,
  areSectorsSameOrAdjacent,
  canMasterMountIskandar,
  canSpawnGiantHorrorAt,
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
  getIskandarMoveBudget,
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
  isIskandarMounted,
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
  validateChariotFlightTarget,
  type ActionSlot,
  type ActiveStatus,
  type CombatActorKind,
  type CombatSkillMode,
  type ConsumableItemId,
  type DayPhase,
  type GridCoord,
  type HeightLayer,
  type KnightOfOwnerMode,
  type MatchVictorySummary,
  type MovementMode,
  type PendingTransitIntent,
  type QueuedCombatAction,
  type RoomSnapshot,
  type ShopType,
  type SkillExecutionSpec,
  type StatusEffectKind,
  type SummonedUnitRecord,
  type TransitMode,
  type TurnResolutionLog,
} from "@hgw/shared";
import { BottomActionHud } from "./ui/BottomActionHud.js";
import { ChurchContractsModal } from "./ui/ChurchContractsModal.js";
import { CommandSealBanner } from "./ui/CommandSealBanner.js";
import { ContextualActionBar } from "./ui/ContextualActionBar.js";
import { InventoryDrawer } from "./ui/InventoryDrawer.js";
import { InvestigationActionsHud } from "./ui/InvestigationActionsHud.js";
import { LobbyOverlay } from "./ui/LobbyOverlay.js";
import {
  MainMenuOverlay,
  loadUserSettings,
  resetUserSettings,
  saveUserSettings,
  type MainMenuSection,
  type UserSettings,
} from "./ui/MainMenuOverlay.js";
import { WaitingRoomOverlay } from "./ui/WaitingRoomOverlay.js";
import {
  applyAudioSettings,
  playSfxCue,
  setAudioSleepMuted,
  startGameMusic,
  stopGameMusic,
  type MusicTrackMode,
} from "./audio/soundEngine.js";
import { NewspaperModal } from "./ui/NewspaperModal.js";
import { NotebookDrawer } from "./ui/NotebookDrawer.js";
import { ProximityChatHud } from "./ui/ProximityChatHud.js";
import { QuickDrawersHud } from "./ui/QuickDrawersHud.js";
import { SectorMapDrawer } from "./ui/SectorMapDrawer.js";
import { SectorPlaqueHud } from "./ui/SectorPlaqueHud.js";
import { ShopModal } from "./ui/ShopModal.js";
import { CitizenIdCardModal } from "./ui/CitizenIdCardModal.js";
import { SleepOverlay } from "./ui/SleepOverlay.js";
import { TopWarClockHud } from "./ui/TopWarClockHud.js";
import { TurnControlHud } from "./ui/TurnControlHud.js";
import { VictoryOverlay } from "./ui/VictoryOverlay.js";
import { ReactionResolutionBanner } from "./ui/ReactionResolutionBanner.js";
import { CityMap3DCanvas } from "./renderer/CityMap3DCanvas.js";
import type {
  IsoMapCanvasProps,
  MapUnitRenderInfo,
  QueuedCombatMarker,
  TargetingPreviewOverlay,
} from "./renderer/mapRendererTypes.js";
import { DevPanel } from "./debug/DevPanel.js";
import { SpriteShowcaseModal, type SpriteShowcaseTab } from "./debug/SpriteShowcaseModal.js";
import type { RendererPerfStats } from "./renderer/graphicsQuality.js";
import type {
  DebugMusicOverride,
  LightingPreviewMode,
  UiScreenPreviewTarget,
} from "./debug/VisualPolishDebugTab.js";
import { useRoomClient } from "./net/roomClient.js";
import { TutorialCoachOverlay } from "./tutorial/TutorialCoachOverlay.js";
import { TutorialSpotlightOverlay } from "./tutorial/TutorialSpotlightOverlay.js";
import { useOfflineTutorialSession } from "./tutorial/offlineTutorialEngine.js";
import {
  TUTORIAL_STEPS,
  hasCompletedTutorial,
  markTutorialCompleted,
  resetTutorialCompleted,
} from "./tutorial/tutorialSteps.js";
import { HudSafeAreaOverlay } from "./ui/HudSafeAreaOverlay.js";
import { TurnPhaseBanner, type TurnPhaseToast } from "./ui/TurnPhaseBanner.js";
import { SkillIconAtlasModal } from "./ui/icons/SkillIconAtlasModal.js";
import { PixiVfxOverlay } from "./vfx/PixiVfxOverlay.js";
import {
  VFX_PRESET_CATALOG,
  extractVfxFromResolutionEvents,
  formatPopupText,
} from "./vfx/vfxCatalog.js";
import type {
  FloatingPopupKind,
  FloatingPopupSpec,
  VfxEffectKind,
  VfxTriggerRequest,
} from "./vfx/vfxTypes.js";

const DEBUG_ENABLED = import.meta.env.VITE_ENABLE_DEBUG_TOOLS === "true";

// Module-scoped empty fallback arrays so CityMap3DCanvas React.memo & useEffect deps stay stable
const EMPTY_ARRAY: never[] = [];

function hasActiveStatus(
  statuses: ActiveStatus[] | undefined,
  kind: StatusEffectKind | string,
): boolean {
  return Boolean(statuses?.some((s) => (s.kind as string) === kind && s.turnsRemaining > 0));
}

function getClientSkillExecutionSpec(
  charId: string,
  actor: CombatActorKind,
  slot: ActionSlot,
  equippedWeapon?: Parameters<typeof getSkillExecutionSpec>[3],
  itemId?: ConsumableItemId,
  knightOfOwnerMode?: KnightOfOwnerMode | null,
): SkillExecutionSpec {
  if (actor === "SERVANT" && charId === "lancelot" && slot === "BASIC" && knightOfOwnerMode === "LAMPPOST") {
    const base = getSkillExecutionSpec(charId, actor, "BASIC", equippedWeapon, itemId);
    return {
      ...base,
      name: "Lamppost Strike",
      range: 5,
      isMeleeLockOn: false,
      rooftopRangeBonus: true,
      damageType: "PHYSICAL",
    };
  }
  const base = getSkillExecutionSpec(charId, actor, slot, equippedWeapon, itemId);
  if (actor !== "SERVANT" || slot === "BASIC" || base.slot !== "BASIC") {
    return base;
  }
  if (charId === "iskandar") {
    return ISKANDAR_SKILL_SPECS[`SERVANT:iskandar:${slot}`] ?? base;
  }
  if (charId === "gilles") {
    return GILLES_SKILL_SPECS[`SERVANT:gilles:${slot}`] ?? base;
  }
  if (charId === "hassan" && slot in HASSAN_SKILL_SPECS) {
    const hSpec = HASSAN_SKILL_SPECS[slot as keyof typeof HASSAN_SKILL_SPECS];
    return {
      key: `SERVANT:hassan:${slot}`,
      actor: "SERVANT",
      slot,
      name: hSpec.name,
      phase: hSpec.phase,
      targetType:
        slot === "SKILL_1" || slot === "SKILL_3"
          ? "TILE_AREA"
          : slot === "NP"
            ? "SELF"
            : "SINGLE_ENEMY",
      range: hSpec.range,
      aoeRadius: hSpec.aoeRadius,
      lineWidth: 0,
      manaCost: hSpec.manaCost,
      staminaCost: 0,
      hpCost: 0,
      cooldown: hSpec.cooldown,
      instantOnSelfClick: slot === "NP",
      rooftopRangeBonus: slot === "SKILL_2",
      isMeleeLockOn: slot === "SKILL_4",
      damageType: hSpec.damageType,
    };
  }
  if (charId === "lancelot" && slot in LANCELOT_SKILL_SPECS) {
    const lSpec = LANCELOT_SKILL_SPECS[slot as keyof typeof LANCELOT_SKILL_SPECS];
    return {
      key: `SERVANT:lancelot:${slot}`,
      actor: "SERVANT",
      slot,
      name: lSpec.name,
      phase: lSpec.phase,
      targetType: slot === "SKILL_4" ? "SINGLE_ENEMY" : "SELF",
      range: lSpec.range,
      aoeRadius: 0,
      lineWidth: 0,
      manaCost: lSpec.manaCost,
      staminaCost: 0,
      hpCost: 0,
      cooldown: lSpec.cooldown,
      instantOnSelfClick: slot === "SKILL_3" || slot === "NP",
      isMeleeLockOn: slot === "SKILL_4",
      damageType: lSpec.damageType,
    };
  }
  if (charId === "bb" && slot in BB_SKILL_SPECS) {
    const bSpec = BB_SKILL_SPECS[slot as keyof typeof BB_SKILL_SPECS];
    return {
      key: `SERVANT:bb:${slot}`,
      actor: "SERVANT",
      slot,
      name: bSpec.name,
      phase: bSpec.phase,
      targetType: slot === "SKILL_2" || slot === "SKILL_1" ? "SELF" : "TILE_AREA",
      range: bSpec.range,
      aoeRadius: bSpec.aoeRadius,
      lineWidth: 0,
      manaCost: bSpec.manaCost,
      staminaCost: 0,
      hpCost: 0,
      cooldown: bSpec.cooldown,
      rooftopRangeBonus: slot === "SKILL_3" || slot === "NP",
      damageType: bSpec.damageType,
    };
  }
  return base;
}

export function App() {
  const initialSettings = useMemo(() => loadUserSettings(), []);
  const [userSettings, setUserSettings] = useState<UserSettings>(initialSettings);
  const selectedMasterId = FATE_ZERO_MASTERS[0].id;
  const selectedServantId = FATE_ZERO_SERVANTS[0].id;
  const [devOpen, setDevOpen] = useState(false);
  const [forceMainMenuOpen, setForceMainMenuOpen] = useState(false);
  const [debugLobbyPreviewMode, setDebugLobbyPreviewMode] = useState<
    "host" | "guest" | "full7" | null
  >(null);

  // Online Lobby & Durable Object WebSocket Client (Subphase 1.3.1)
  const room = useRoomClient(DEBUG_ENABLED && devOpen);
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialCompletedFlag, setTutorialCompletedFlag] = useState(() =>
    hasCompletedTutorial(),
  );
  const [mainMenuInitialSection, setMainMenuInitialSection] = useState<MainMenuSection>("home");
  const [mainMenuSectionNonce, setMainMenuSectionNonce] = useState(0);
  const [lobbyOpen, setLobbyOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return !(params.has("room") && params.has("token"));
  });

  // Offline 2-unit LOS sandbox state (used when not connected to an online room)
  const [offlinePresetSeed, setOfflinePresetSeed] = useState("AAAAAAAA");
  const activePresetSeed = tutorialActive
    ? offlinePresetSeed
    : (room.snapshot?.mapPresetSeed ?? offlinePresetSeed);
  const sectorMap = useMemo(() => createCityMap(activePresetSeed), [activePresetSeed]);
  const tutorial = useOfflineTutorialSession(sectorMap);
  const activeSnapshot = tutorialActive ? tutorial.snapshot : room.snapshot;
  const activePlayerId = tutorialActive
    ? (tutorial.snapshot.players[0]?.playerId ?? "tutorial-player")
    : room.playerId;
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
  const [idCardOpen, setIdCardOpen] = useState(false);
  const [showNpcRouteOverlay, setShowNpcRouteOverlay] = useState(false);
  const [showShopTrafficOverlay, setShowShopTrafficOverlay] = useState(false);
  const [sleepHealPref, setSleepHealPref] = useState(false);
  const [centerSignal, setCenterSignal] = useState(0);
  const [sprintEnabled, setSprintEnabled] = useState(false);
  const [activeControlActor, setActiveControlActor] = useState<CombatActorKind | "SWARM" | "SUMMON">("MASTER");
  const [selectedSummonId, setSelectedSummonId] = useState<string | null>(null);
  const [summonTargetingId, setSummonTargetingId] = useState<string | null>(null);
  const [showTetherRadius, setShowTetherRadius] = useState(false);
  const [showBoundedScanRadius, setShowBoundedScanRadius] = useState(false);
  const [lightingPreviewMode, setLightingPreviewMode] = useState<LightingPreviewMode>("AUTO");
  const [debugRigPoseOverride, setDebugRigPoseOverride] = useState<"AUTO" | "IDLE" | "WALK" | "SPRINT" | "INVESTIGATE" | "CAST_SKILL" | "HIT_REACT" | "SLEEP" | "DEATHSTRUCK" | "CORPSE">("AUTO");
  const [debugReplaySignal, setDebugReplaySignal] = useState(0);
  const [debugReplaySpeedMult, setDebugReplaySpeedMult] = useState<number>(1);
  const [perfStats, setPerfStats] = useState<RendererPerfStats | null>(null);
  const handleRegisterProjector = useCallback(
    (projector: ((pos: GridCoord) => { x: number; y: number } | null) | null) => {
      setWorldToScreenProjector(() => projector);
    },
    [],
  );
  const [debugMusicOverride, setDebugMusicOverride] = useState<DebugMusicOverride>("AUTO");
  const [worldToScreenProjector, setWorldToScreenProjector] = useState<
    ((pos: GridCoord) => { x: number; y: number } | null) | null
  >(null);
  const [boutiqueSwapTrigger, setBoutiqueSwapTrigger] = useState(0);
  const [hoverInvalidReason, setHoverInvalidReason] = useState<string | null>(null);
  const [activeVfxEffects, setActiveVfxEffects] = useState<VfxTriggerRequest[]>([]);
  const [activeVfxPopups, setActiveVfxPopups] = useState<FloatingPopupSpec[]>([]);
  const [uxToasts, setUxToasts] = useState<TurnPhaseToast[]>([]);
  const [debugSimulatedTurnLog, setDebugSimulatedTurnLog] = useState<TurnResolutionLog | null>(null);
  const [debugVictoryPreview, setDebugVictoryPreview] = useState<MatchVictorySummary | null>(null);
  const [showHudSafeArea, setShowHudSafeArea] = useState(false);
  const [skillIconAtlasOpen, setSkillIconAtlasOpen] = useState(false);
  const [spriteShowcaseState, setSpriteShowcaseState] = useState<{
    open: boolean;
    tab: SpriteShowcaseTab;
  }>({ open: false, tab: "SERVANTS" });
  const lastProcessedTurnRef = useRef<number | null>(null);
  const lastSeenAlertIdsRef = useRef<Set<string>>(new Set());
  const lastActiveLayerRef = useRef<number | null>(null);
  const lastBoutiqueCountRef = useRef<number>(0);
  const lastAppearanceIdRef = useRef<string | undefined>(undefined);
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
      leapKind?: "ARTORIA" | "CHARIOT_FLIGHT";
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
    leapKind?: "ARTORIA" | "CHARIOT_FLIGHT";
    allowShopTarget?: boolean;
    isBodySwap?: boolean;
    isSelfClick?: boolean;
    rangeOverride?: number;
    itemId?: ConsumableItemId;
  } | null>(null);
  const [selectedCivilianId, setSelectedCivilianId] = useState<string | null>(null);

  const isOnline =
    tutorialActive ||
    ((room.status === "CONNECTED" || room.status === "RECONNECTING") &&
      room.snapshot !== null &&
      room.playerId !== null);

  const onlineMe = useMemo(() => {
    if (!isOnline || !activeSnapshot || !activePlayerId) return null;
    return activeSnapshot.players.find((p) => p.playerId === activePlayerId) ?? null;
  }, [isOnline, activeSnapshot, activePlayerId]);

  const ownSpySwarm = activeSnapshot?.ownSpySwarm ?? null;
  const ownActiveSummons = useMemo<SummonedUnitRecord[]>(
    () => (activeSnapshot?.ownSummons ?? []).filter((s) => s.hp > 0 && s.turnsRemaining > 0),
    [activeSnapshot?.ownSummons],
  );
  const activeSelectedSummon = useMemo(
    () => ownActiveSummons.find((s) => s.id === selectedSummonId) ?? ownActiveSummons[0] ?? null,
    [ownActiveSummons, selectedSummonId],
  );

  // Sync lobby overlay open/closed state with room lifecycle (skip while offline tutorial is active)
  useEffect(() => {
    if (tutorialActive || !isOnline || !room.snapshot) return;
    if (room.snapshot.status === "LOBBY") {
      setLobbyOpen(true);
    } else if (room.snapshot.status === "ACTIVE") {
      setLobbyOpen(false);
    }
  }, [tutorialActive, isOnline, room.snapshot?.status]);

  const wegoActive = Boolean(
    isOnline && activeSnapshot?.status === "ACTIVE" && onlineMe && !onlineMe.eliminated,
  );
  const showMatchHud = Boolean(
    isOnline &&
      activeSnapshot &&
      (activeSnapshot.status === "ACTIVE" || activeSnapshot.status === "FINISHED") &&
      onlineMe,
  );
  const canViewGameWorld = Boolean(
    tutorialActive ||
      (isOnline &&
        room.snapshot &&
        (room.snapshot.status === "ACTIVE" || room.snapshot.status === "FINISHED")),
  );

  const handleStartInteractiveTutorial = (startStepIndex = 0) => {
    if (room.status === "CONNECTED" || room.status === "RECONNECTING") {
      room.disconnect(true);
    }
    tutorial.setupStepScene(startStepIndex);
    setMainMenuInitialSection("home");
    setTutorialActive(true);
    setForceMainMenuOpen(false);
    setLobbyOpen(false);
    setNotebookOpen(false);
    setMapDrawerOpen(false);
    setInventoryOpen(false);
    setActiveShopType(null);
    setContractsModalOpen(false);
    setIdCardOpen(false);
    setCenterSignal((c) => c + 1);
  };

  const handleExitTutorial = () => {
    setTutorialActive(false);
    setActiveShopType(null);
    setContractsModalOpen(false);
    setNotebookOpen(false);
    setMapDrawerOpen(false);
    setInventoryOpen(false);
    setIdCardOpen(false);
    setForceMainMenuOpen(true);
    setLobbyOpen(true);
  };

  const handleCompleteTutorial = () => {
    markTutorialCompleted();
    setTutorialCompletedFlag(true);
    handleExitTutorial();
  };

  const handleReturnToTutorialMenu = () => {
    setTutorialActive(false);
    setActiveShopType(null);
    setContractsModalOpen(false);
    setNotebookOpen(false);
    setMapDrawerOpen(false);
    setInventoryOpen(false);
    setIdCardOpen(false);
    setMainMenuInitialSection("tutorial");
    setMainMenuSectionNonce((n) => n + 1);
    setLobbyOpen(true);
  };

  const dispatchTurnIntent = (
    path: GridCoord[],
    sprint: boolean,
    stairTarget: GridCoord | null,
    transitIntent?: PendingTransitIntent | null,
  ) => {
    if (tutorialActive) {
      tutorial.setMovePath(path);
      tutorial.setSprint(sprint);
      tutorial.setStairTarget(stairTarget);
      return;
    }
    room.sendTurnIntent(path, sprint, stairTarget, transitIntent);
  };

  const dispatchServantMoveIntent = (
    path: GridCoord[],
    stairTarget: GridCoord | null,
    ridingSprint = false,
  ) => {
    if (tutorialActive) {
      tutorial.setServantMovePath(path);
      return;
    }
    room.sendServantMoveIntent(path, stairTarget, ridingSprint);
  };

  const dispatchCombatAction = (actor: CombatActorKind, action: QueuedCombatAction | null) => {
    if (tutorialActive) {
      if (action?.slot === "MANA_TRANSFER") {
        tutorial.queueManaTransfer(action.manaTransferAmount ?? STANDARD_MANA_TRANSFER_MIN);
      } else if (
        action?.slot === "INVESTIGATE_PEOPLE" ||
        action?.slot === "INVESTIGATE_LIFE" ||
        action?.slot === "SENSE_MAGIC" ||
        action?.slot === "INSPECT_BOUNDED_FIELD" ||
        action?.slot === "SEARCH_FOOTPRINTS"
      ) {
        tutorial.setInvestigationAction(action);
      } else {
        tutorial.setCombatAction(action, actor);
      }
      return;
    }
    room.sendCombatAction(actor, action);
  };

  const dispatchToggleServantMaterialize = (materialized: boolean) => {
    if (tutorialActive) {
      tutorial.setServantMaterialized(materialized);
      return;
    }
    room.sendToggleServantMaterialize(materialized);
  };

  const dispatchReady = (ready: boolean) => {
    if (tutorialActive) {
      tutorial.setReady(ready);
      return;
    }
    room.sendReady(ready);
  };

  const dispatchShopPurchase: typeof room.sendShopPurchase = (opts) => {
    if (tutorialActive) {
      if (opts.shopType === "BOUTIQUE" && opts.itemId === "DISGUISE_SWAP") {
        tutorial.swapBoutiqueDisguise();
      } else {
        tutorial.buyShopItem(opts.shopType, opts.itemId, {
          targetSectorId: opts.targetSectorId,
          targetSlotIndex: opts.targetSlotIndex,
          dossierBar: opts.dossierBar,
        });
      }
      return true;
    }
    return room.sendShopPurchase(opts);
  };

  const dispatchShopPawnItem: typeof room.sendShopPawnItem = (kind, itemId) => {
    if (tutorialActive) {
      tutorial.pawnItem(kind, itemId);
      return true;
    }
    return room.sendShopPawnItem(kind, itemId);
  };

  const dispatchAcceptChurchContract = (contractId: string) => {
    if (tutorialActive) {
      tutorial.claimTutorialContract(contractId);
      return;
    }
    room.sendAcceptChurchContract(contractId);
  };

  const dispatchSleepState = (sleeping: boolean, healServant = false) => {
    if (tutorialActive) {
      tutorial.setSleepState(sleeping, healServant);
      return;
    }
    room.sendSleepState(sleeping, healServant);
  };

  const dispatchIdentifyServant = (targetSlotIndex: number) => {
    if (tutorialActive) {
      tutorial.identifyServant(targetSlotIndex);
      return;
    }
    room.sendIdentifyServant(targetSlotIndex);
  };

  const dispatchChat = (text: string) => {
    if (tutorialActive) {
      tutorial.sendProximityChat(text);
      return;
    }
    room.sendChat(text);
  };

  const startTutorialHandlerRef = useRef(handleStartInteractiveTutorial);
  startTutorialHandlerRef.current = handleStartInteractiveTutorial;
  useEffect(() => {
    const onStartTutorialEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ stepIndex?: number }>).detail;
      startTutorialHandlerRef.current(detail?.stepIndex ?? 0);
    };
    window.addEventListener("hgw:start-interactive-tutorial", onStartTutorialEvent);
    return () => window.removeEventListener("hgw:start-interactive-tutorial", onStartTutorialEvent);
  }, []);

  const prevTutorialStepCompletedRef = useRef(false);
  useEffect(() => {
    if (tutorialActive && tutorial.stepCompleted && !prevTutorialStepCompletedRef.current) {
      playSfxCue("heal_buff");
    }
    prevTutorialStepCompletedRef.current = tutorialActive ? tutorial.stepCompleted : false;
  }, [tutorialActive, tutorial.stepCompleted]);

  useEffect(() => {
    if (!tutorialActive) return;
    if (mapDrawerOpen) {
      tutorial.recordUiMilestone("OPEN_MAP");
      tutorial.notifyMapOpened();
    }
  }, [tutorialActive, mapDrawerOpen, tutorial]);

  useEffect(() => {
    if (!tutorialActive) return;
    if (idCardOpen) {
      tutorial.recordUiMilestone("OPEN_ID_CARD");
      tutorial.notifyIdCardOpened();
    }
  }, [tutorialActive, idCardOpen, tutorial]);

  useEffect(() => {
    if (!tutorialActive) return;
    if (notebookOpen) {
      tutorial.recordUiMilestone("OPEN_NOTEBOOK");
      tutorial.notifyNotebookOpened();
    }
  }, [tutorialActive, notebookOpen, tutorial]);

  useEffect(() => {
    if (!tutorialActive) return;
    if (inventoryOpen) tutorial.recordUiMilestone("OPEN_INVENTORY");
  }, [tutorialActive, inventoryOpen, tutorial]);

  useEffect(() => {
    if (!tutorialActive) return;
    if (contractsModalOpen) {
      tutorial.recordUiMilestone("INSPECT_SEALS");
      tutorial.notifyContractsOpened();
    }
  }, [tutorialActive, contractsModalOpen, tutorial]);

  useEffect(() => {
    if (!tutorialActive) return;
    const step = TUTORIAL_STEPS[tutorial.stepIndex];
    if (step?.id !== "combat_zoc_checks") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Alt") {
        tutorial.notifySkillAltInspected();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [tutorialActive, tutorial.stepIndex, tutorial]);

  useEffect(() => {
    if (!tutorialActive || !activeShopType) return;
    tutorial.recordUiMilestone(`SHOP:${activeShopType}`);
  }, [tutorialActive, activeShopType, tutorial]);

  // Reset sprint toggle, targeting & mode picker after each resolved turn
  useEffect(() => {
    setSprintEnabled(false);
    setTargetingSkill(null);
    setSummonTargetingId(null);
    setSkillModePicker(null);
    setCombatNotice(null);
    setSelectedCivilianId(null);
  }, [activeSnapshot?.turnNumber]);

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
    if (ownActiveSummons.length === 0) {
      if (activeControlActor === "SUMMON") setActiveControlActor("MASTER");
      if (selectedSummonId !== null) setSelectedSummonId(null);
      if (summonTargetingId !== null) setSummonTargetingId(null);
      return;
    }
    if (!selectedSummonId || !ownActiveSummons.some((s) => s.id === selectedSummonId)) {
      setSelectedSummonId(ownActiveSummons[0].id);
    }
    if (summonTargetingId && !ownActiveSummons.some((s) => s.id === summonTargetingId)) {
      setSummonTargetingId(null);
    }
  }, [ownActiveSummons, activeControlActor, selectedSummonId, summonTargetingId]);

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

  const iskandarMounted = useMemo(() => {
    if (!onlineMe || effectiveServantId !== "iskandar") return true;
    return isIskandarMounted(sectorMap, onlineMe.servantPos);
  }, [onlineMe, effectiveServantId, sectorMap]);

  const iskandarCanMount = useMemo(() => {
    if (!onlineMe || effectiveServantId !== "iskandar" || !onlineMe.servantMaterialized) return false;
    return canMasterMountIskandar(onlineMe.pos, onlineMe.servantPos);
  }, [onlineMe, effectiveServantId]);

  const normalMoveLimit = useMemo(() => {
    if (!onlineMe) return 10;
    if (activeControlActor === "SUMMON" && activeSelectedSummon) {
      return activeSelectedSummon.mov;
    }
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      return ownSpySwarm.movBudget;
    }
    if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
      const stunned = hasActiveStatus(onlineMe.servantStatuses, "STUNNED");
      const relentless = hasActiveStatus(onlineMe.servantStatuses, "RELENTLESS_FURY");
      if (stunned || (hasActiveStatus(onlineMe.servantStatuses, "ROOTED") && !relentless)) return 0;
      const baseMov =
        effectiveServantId === "iskandar"
          ? getIskandarMoveBudget(sectorMap, onlineMe.servantPos, onlineMe.movementMode, {
              tacticalPlanActive: servantTacticalPlanBonus > 0,
            })
          : getServantMoveBudget(activeServantDef.mov, onlineMe.movementMode) +
            servantTacticalPlanBonus;
      const profanePen =
        effectiveServantId !== "gilles" && hasActiveStatus(onlineMe.servantStatuses, "PROFANE_RITUAL")
          ? 1
          : 0;
      const slowPen =
        !relentless && hasActiveStatus(onlineMe.servantStatuses, "SLOWED") ? 2 : 0;
      return Math.max(0, baseMov - profanePen - slowPen);
    }
    if (
      hasActiveStatus(onlineMe.masterStatuses, "STUNNED") ||
      (hasActiveStatus(onlineMe.masterStatuses, "ROOTED") &&
        !hasActiveStatus(onlineMe.masterStatuses, "SADISTIC_ROOT_IMMUNE") &&
        !(effectiveMasterId === "ryuunosuke" && onlineMe.pendingMasterAction?.slot === "SKILL_4"))
    )
      return 0;
    const mProfanePen = hasActiveStatus(onlineMe.masterStatuses, "PROFANE_RITUAL") ? 1 : 0;
    const mSlowPen = hasActiveStatus(onlineMe.masterStatuses, "SLOWED") ? 2 : 0;
    return Math.max(
      0,
      getMasterMoveBudget(onlineMe.movementMode, false) +
        timeAlterBonus +
        adrenalineBonus +
        calculatedRetreatBonus +
        sportsBoostBonus +
        mobilityBonus -
        mProfanePen -
        mSlowPen,
    );
  }, [
    onlineMe,
    activeControlActor,
    activeSelectedSummon,
    ownSpySwarm,
    effectiveServantId,
    effectiveMasterId,
    sectorMap,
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
    if (activeControlActor === "SUMMON" && activeSelectedSummon) {
      return activeSelectedSummon.mov;
    }
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      return ownSpySwarm.movBudget;
    }
    if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
      if (effectiveServantId === "iskandar" && onlineMe.ridingCarryActive && sprintEnabled) {
        const stunned = hasActiveStatus(onlineMe.servantStatuses, "STUNNED");
        const relentless = hasActiveStatus(onlineMe.servantStatuses, "RELENTLESS_FURY");
        if (stunned || (hasActiveStatus(onlineMe.servantStatuses, "ROOTED") && !relentless)) {
          return 0;
        }
        const sprintMov = getIskandarMoveBudget(
          sectorMap,
          onlineMe.servantPos,
          onlineMe.movementMode,
          {
            tacticalPlanActive: servantTacticalPlanBonus > 0,
            sprint: true,
          },
        );
        const profanePen = hasActiveStatus(onlineMe.servantStatuses, "PROFANE_RITUAL") ? 1 : 0;
        const slowPen = !relentless && hasActiveStatus(onlineMe.servantStatuses, "SLOWED") ? 2 : 0;
        return Math.max(0, sprintMov - profanePen - slowPen);
      }
      return normalMoveLimit;
    }
    if (
      hasActiveStatus(onlineMe.masterStatuses, "STUNNED") ||
      (hasActiveStatus(onlineMe.masterStatuses, "ROOTED") &&
        !hasActiveStatus(onlineMe.masterStatuses, "SADISTIC_ROOT_IMMUNE") &&
        !(effectiveMasterId === "ryuunosuke" && onlineMe.pendingMasterAction?.slot === "SKILL_4"))
    )
      return 0;
    if (!sprintEnabled) {
      return normalMoveLimit;
    }
    const mProfanePen = hasActiveStatus(onlineMe.masterStatuses, "PROFANE_RITUAL") ? 1 : 0;
    const mSlowPen = hasActiveStatus(onlineMe.masterStatuses, "SLOWED") ? 2 : 0;
    return Math.max(
      0,
      getAffordableSprintSteps(onlineMe.movementMode, onlineMe.stamina, mobilitySprintMult) +
        timeAlterBonus +
        adrenalineBonus +
        calculatedRetreatBonus +
        sportsBoostBonus +
        mobilityBonus -
        mProfanePen -
        mSlowPen,
    );
  }, [
    onlineMe,
    sprintEnabled,
    activeControlActor,
    activeSelectedSummon,
    ownSpySwarm,
    normalMoveLimit,
    effectiveMasterId,
    effectiveServantId,
    sectorMap,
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
    for (const d of activeSnapshot?.sealedDoorTiles ?? []) {
      set.add(tileKey(d.x, d.y, d.z));
    }
    return set;
  }, [activeSnapshot?.sealedDoorTiles]);

  const ownUpgradeBuilding = useMemo(() => {
    if (!onlineMe) return null;
    const ownField = (activeSnapshot?.visibleBoundedFields ?? []).find((f) => f.isOwn);
    if (!ownField) return null;
    const isUpgrading =
      ownField.upgradeTargetLevel !== null ||
      onlineMe.pendingMasterAction?.slot === "UPGRADE_BOUNDED_FIELD";
    if (!isUpgrading) return null;
    return sectorMap.buildings.find((b) => b.id === ownField.buildingId) ?? null;
  }, [onlineMe, activeSnapshot?.visibleBoundedFields, sectorMap]);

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
    if (activeControlActor === "SUMMON" && activeSelectedSummon) {
      return computeReachableTiles(sectorMap, activeSelectedSummon.pos, activeSelectedSummon.mov, {
        blockedTiles: sealedDoorKeySet,
      });
    }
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
    activeSelectedSummon,
    ownSpySwarm,
    sectorMap,
    activeMoveBudget,
    activeControlActor,
    sealedDoorKeySet,
    masterBlockedKeySet,
  ]);

  const ownMaterializedServant = useMemo(
    () =>
      wegoActive && onlineMe && onlineMe.servantMaterialized
        ? {
            pos: onlineMe.servantPos,
            servantId: onlineMe.servantId,
            servantClass: activeServantDef.servantClass,
            trueName: activeServantDef.trueName,
            hp: onlineMe.servantHp,
            hpMax: onlineMe.servantHpMax,
            shield: onlineMe.servantShield,
            invisibleAirActive: onlineMe.invisibleAirActive,
          }
        : null,
    [
      wegoActive,
      onlineMe?.servantMaterialized,
      onlineMe?.servantPos.x,
      onlineMe?.servantPos.y,
      onlineMe?.servantPos.z,
      onlineMe?.servantId,
      onlineMe?.servantHp,
      onlineMe?.servantHpMax,
      onlineMe?.servantShield,
      onlineMe?.invisibleAirActive,
      activeServantDef.servantClass,
      activeServantDef.trueName,
    ],
  );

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

  const activeDayPhase: DayPhase = activeSnapshot?.dayPhase ?? offlineDayPhase;

  const handleTriggerTransit = (intent: PendingTransitIntent | null) => {
    if (wegoActive && onlineMe) {
      dispatchTurnIntent([], false, null, intent);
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
    if (activeControlActor === "SUMMON" && activeSelectedSummon) {
      if (
        tile.x === activeSelectedSummon.pos.x &&
        tile.y === activeSelectedSummon.pos.y &&
        tile.z === activeSelectedSummon.pos.z
      ) {
        room.sendSummonIntent(activeSelectedSummon.id, [], activeSelectedSummon.pendingAction ?? null);
        return;
      }
      const path = findShortestPath(
        sectorMap,
        activeSelectedSummon.pos,
        tile,
        activeSelectedSummon.mov,
        { blockedTiles: sealedDoorKeySet },
      );
      if (!path) return;
      room.sendSummonIntent(activeSelectedSummon.id, path, activeSelectedSummon.pendingAction ?? null);
      return;
    }
    if (activeControlActor === "SWARM" && ownSpySwarm) {
      const civAtTile =
        hitEntityId ??
        activeSnapshot?.visibleCivilians.find(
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
      const isIskandarRidingSprint =
        effectiveServantId === "iskandar" && Boolean(onlineMe.ridingCarryActive) && sprintEnabled;
      if (
        tile.x === onlineMe.servantPos.x &&
        tile.y === onlineMe.servantPos.y &&
        tile.z === onlineMe.servantPos.z
      ) {
        dispatchServantMoveIntent([], null, isIskandarRidingSprint);
        return;
      }
      const path = findShortestPath(sectorMap, onlineMe.servantPos, tile, activeMoveBudget, {
        blockedTiles: sealedDoorKeySet,
      });
      if (!path) return;
      dispatchServantMoveIntent(path, null, isIskandarRidingSprint);
      return;
    }

    if (
      activeControlActor === "MASTER" &&
      !(
        tile.x === onlineMe.pos.x &&
        tile.y === onlineMe.pos.y &&
        tile.z === onlineMe.pos.z
      )
    ) {
      const clickedCiv =
        (hitEntityId
          ? activeSnapshot?.visibleCivilians.find((c) => c.publicEntityId === hitEntityId)
          : undefined) ??
        activeSnapshot?.visibleCivilians.find(
          (c) => c.pos.x === tile.x && c.pos.y === tile.y && c.pos.z === tile.z,
        );
      if (clickedCiv) {
        setSelectedCivilianId(clickedCiv.publicEntityId);
        return;
      }
    }
    setSelectedCivilianId(null);

    if (
      tile.x === onlineMe.pos.x &&
      tile.y === onlineMe.pos.y &&
      tile.z === onlineMe.pos.z
    ) {
      dispatchTurnIntent([], false, null);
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
    dispatchTurnIntent(path, needsSprint, null);
  };

  const handleStepKeyInWego = (dx: number, dy: number) => {
    if (!wegoActive || !onlineMe) return;
    if (activeControlActor === "SUMMON" && activeSelectedSummon) {
      const curPath = activeSelectedSummon.pendingMovePath ?? [];
      const tail = curPath.length > 0 ? curPath[curPath.length - 1] : activeSelectedSummon.pos;
      const nextCoord: GridCoord = {
        x: tail.x + dx,
        y: tail.y + dy,
        z: activeSelectedSummon.pos.z,
      };
      if (
        !isTileWalkable(sectorMap, nextCoord.x, nextCoord.y, nextCoord.z) ||
        sealedDoorKeySet.has(tileKey(nextCoord.x, nextCoord.y, nextCoord.z))
      ) {
        return;
      }
      const nextPath = findShortestPath(
        sectorMap,
        activeSelectedSummon.pos,
        nextCoord,
        activeSelectedSummon.mov,
        { blockedTiles: sealedDoorKeySet },
      );
      if (!nextPath) return;
      room.sendSummonIntent(
        activeSelectedSummon.id,
        nextPath,
        activeSelectedSummon.pendingAction ?? null,
      );
      return;
    }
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
      const isIskandarRidingSprint =
        effectiveServantId === "iskandar" && Boolean(onlineMe.ridingCarryActive) && sprintEnabled;
      dispatchServantMoveIntent(nextPath, null, isIskandarRidingSprint);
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
    dispatchTurnIntent(nextPath, needsSprint, null);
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
    setSummonTargetingId(null);
    const charId = actor === "MASTER" ? effectiveMasterId : effectiveServantId;
    const spec = getClientSkillExecutionSpec(
      charId,
      actor,
      slot,
      actor === "MASTER" ? onlineMe.inventory?.equippedWeapon : undefined,
      undefined,
      onlineMe.knightOfOwnerMode,
    );
    const queuedAction =
      actor === "MASTER" ? onlineMe.pendingMasterAction : onlineMe.pendingServantAction;

    if (queuedAction?.slot === slot) {
      dispatchCombatAction(actor, null);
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
        Boolean(activeSnapshot?.visibleTraps.some((t) => t.isOwn));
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
          label: "Mode 1: Power Surge (Instant · +45% Next Melee)",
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
      activeSnapshot?.visibleTraps.some((t) => t.isOwn)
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
        dispatchCombatAction("MASTER", {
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
      const ownActiveField = (activeSnapshot?.visibleBoundedFields ?? []).find(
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

    // Iskandar SKILL_3 Chariot Flight: choose destination layer (L0 Street/River, L1 2F, L2 Rooftop)
    if (actor === "SERVANT" && effectiveServantId === "iskandar" && slot === "SKILL_3") {
      if (
        hasActiveStatus(onlineMe.servantStatuses, "ROOTED") ||
        hasActiveStatus(onlineMe.servantStatuses, "STUNNED")
      ) {
        setCombatNotice("Chariot Flight is blocked while Rooted or Stunned.");
        return;
      }
      setTargetingSkill(null);
      setSkillModePicker({
        actor,
        slot,
        title: "Chariot Flight (Range 6) — Select Landing Layer",
        options: [
          {
            label: "Land on Ground (L0 · Cross River/Walls)",
            mode: "ROOFTOP_LEAP",
            needsTile: true,
            targetLayer: 0,
            leapKind: "CHARIOT_FLIGHT",
            range: CHARIOT_FLIGHT_RANGE,
          },
          {
            label: "Land on 2nd Floor / Skywalk (L1)",
            mode: "ROOFTOP_LEAP",
            needsTile: true,
            targetLayer: 1,
            leapKind: "CHARIOT_FLIGHT",
            range: CHARIOT_FLIGHT_RANGE,
          },
          {
            label: "Land on Rooftop (L2)",
            mode: "ROOFTOP_LEAP",
            needsTile: true,
            targetLayer: 2,
            leapKind: "CHARIOT_FLIGHT",
            range: CHARIOT_FLIGHT_RANGE,
          },
        ],
      });
      return;
    }

    // Lancelot SKILL_1 Knight of Owner: 3-mode improvised Noble Phantasm picker
    if (actor === "SERVANT" && effectiveServantId === "lancelot" && slot === "SKILL_1") {
      setTargetingSkill(null);
      setSkillModePicker({
        actor,
        slot,
        title: "Knight of Owner — Choose Weapon Mode (5t)",
        options: [
          {
            label: "Pillar (+25% Melee / 1t Push)",
            mode: "PILLAR" as CombatSkillMode,
          },
          {
            label: "Lamppost (Unlocks Range 5 AIM)",
            mode: "LAMPPOST" as CombatSkillMode,
          },
          {
            label: "Car (+180 Shield / -15% DR)",
            mode: "CAR" as CombatSkillMode,
          },
        ],
      });
      return;
    }

    // Hassan SKILL_3 Body Swap: pick active clone in same sector
    if (actor === "SERVANT" && effectiveServantId === "hassan" && slot === "SKILL_3") {
      const hassanSector = getSectorAt(sectorMap, onlineMe.servantPos.x, onlineMe.servantPos.y)?.id;
      const sectorClones = ownActiveSummons.filter(
        (s) =>
          (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE") &&
          getSectorAt(sectorMap, s.pos.x, s.pos.y)?.id === hassanSector,
      );
      if (sectorClones.length === 0) {
        setCombatNotice("No active Hassan clone in the same sector for Body Swap.");
        return;
      }
      setSkillModePicker(null);
      setTargetingSkill({
        actor,
        slot,
        spec: { ...spec, range: 99 },
        isBodySwap: true,
        rangeOverride: 99,
      });
      return;
    }

    // B.B. SKILL_4 Bug Injection: allow targeting walkable tile OR shop tile within Range 5
    if (actor === "SERVANT" && effectiveServantId === "bb" && slot === "SKILL_4") {
      setSkillModePicker(null);
      setTargetingSkill({
        actor,
        slot,
        spec,
        allowShopTarget: true,
      });
      return;
    }

    // B.B. SKILL_2 Ten Crowns: instant zero-turn self-cast (requires 85 Servant Mana, CD 0, Materialized)
    if (actor === "SERVANT" && effectiveServantId === "bb" && slot === "SKILL_2") {
      if (!onlineMe.servantMaterialized) {
        setCombatNotice("B.B. must be materialized to activate Ten Crowns.");
        return;
      }
      if (
        hasActiveStatus(onlineMe.servantStatuses, "STUNNED") ||
        hasActiveStatus(onlineMe.servantStatuses, "SILENCED")
      ) {
        setCombatNotice("Cannot activate Ten Crowns while Stunned or Silenced.");
        return;
      }
      const cd = onlineMe.servantCooldowns?.SKILL_2 ?? 0;
      if (cd > 0) {
        setCombatNotice(`Ten Crowns is on cooldown (${cd}t remaining).`);
        return;
      }
      if (onlineMe.servantMana < 85) {
        setCombatNotice("Ten Crowns requires 85 Servant Mana.");
        return;
      }
      setSkillModePicker(null);
      setTargetingSkill(null);
      room.sendInstantServantSkill("SKILL_2");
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
      dispatchCombatAction(actor, { actor, slot });
      setTargetingSkill(null);
      return;
    }

    setTargetingSkill({ actor, slot, spec });
  };

  const handleSelectManaTransfer = (amount: number | null) => {
    if (!wegoActive || !onlineMe) return;
    setCombatNotice(null);
    if (amount === null) {
      dispatchCombatAction("MASTER", null);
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
    dispatchCombatAction("MASTER", {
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
      dispatchCombatAction("MASTER", null);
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
      dispatchCombatAction("MASTER", {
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
    leapKind?: "ARTORIA" | "CHARIOT_FLIGHT";
    range?: number;
  }) => {
    if (!skillModePicker || !onlineMe) return;
    const charId =
      skillModePicker.actor === "MASTER" ? effectiveMasterId : effectiveServantId;
    const spec = getClientSkillExecutionSpec(
      charId,
      skillModePicker.actor,
      skillModePicker.slot,
      undefined,
      undefined,
      onlineMe.knightOfOwnerMode,
    );
    if (!opt.needsTile) {
      if (
        !tutorialActive &&
        skillModePicker.actor === "SERVANT" &&
        effectiveServantId === "artoria" &&
        skillModePicker.slot === "SKILL_2" &&
        opt.mode === "DAMAGE_BOOST"
      ) {
        room.sendInstantServantSkill("SKILL_2");
        setSkillModePicker(null);
        setTargetingSkill(null);
        return;
      }
      dispatchCombatAction(skillModePicker.actor, {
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
      leapKind: opt.leapKind,
      rangeOverride: opt.range,
    });
    setSkillModePicker(null);
  };

  const handleSummonInvestigate = (summonId: string) => {
    if (!wegoActive || !onlineMe) return;
    const sm = ownActiveSummons.find((s) => s.id === summonId);
    if (!sm || !sm.canInvestigate) return;
    setCombatNotice(null);
    setTargetingSkill(null);
    setSummonTargetingId(null);
    const isAlreadyInvestigating = sm.pendingAction?.type === "INVESTIGATE";
    room.sendSummonIntent(
      sm.id,
      sm.pendingMovePath ?? [],
      isAlreadyInvestigating ? null : { type: "INVESTIGATE" },
    );
  };

  const handleStartSummonAttack = (summonId: string) => {
    if (!wegoActive || !onlineMe) return;
    const sm = ownActiveSummons.find((s) => s.id === summonId);
    if (!sm || !sm.canAttack) return;
    setCombatNotice(null);
    setTargetingSkill(null);
    setSkillModePicker(null);
    if (summonTargetingId === summonId) {
      setSummonTargetingId(null);
      return;
    }
    setActiveControlActor("SUMMON");
    setSelectedSummonId(sm.id);
    setSummonTargetingId(sm.id);
  };

  const targetingPreview: TargetingPreviewOverlay | null = useMemo(() => {
    if (summonTargetingId && onlineMe) {
      const sm = ownActiveSummons.find((s) => s.id === summonTargetingId);
      if (sm) {
        const projectedPos =
          sm.pendingMovePath && sm.pendingMovePath.length > 0
            ? sm.pendingMovePath[sm.pendingMovePath.length - 1]
            : sm.pos;
        return {
          actor: "SUMMON",
          slot: "BASIC",
          actorPos: projectedPos,
          range: sm.range,
          aoeRadius: sm.aoeRadius,
          lineWidth: 0,
          targetType: sm.aoeRadius > 0 ? "TILE_AREA" : "SINGLE_ENEMY",
          label: `${sm.kind.replace(/_/g, " ")} Attack`,
        };
      }
    }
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
      leapKind: targetingSkill.leapKind,
      allowShopTarget: targetingSkill.allowShopTarget,
      isBodySwap: targetingSkill.isBodySwap,
      isSelfClick: targetingSkill.isSelfClick,
      isGiantHorrorSpawn: Boolean(
        targetingSkill.actor === "SERVANT" &&
          effectiveServantId === "gilles" &&
          targetingSkill.slot === "NP",
      ),
    };
  }, [
    summonTargetingId,
    ownActiveSummons,
    targetingSkill,
    onlineMe,
    effectiveMasterId,
    effectiveServantId,
    projectedMasterPos,
    projectedServantPos,
  ]);

  const queuedMasterMarker: QueuedCombatMarker | null = useMemo(() => {
    const act: QueuedCombatAction | null = onlineMe?.pendingMasterAction ?? null;
    if (!onlineMe || !act || !act.targetTile) return null;
    const spec = getClientSkillExecutionSpec(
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
    const spec = getClientSkillExecutionSpec(
      effectiveServantId,
      "SERVANT",
      act.slot,
      undefined,
      undefined,
      onlineMe.knightOfOwnerMode,
    );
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
    if (!targetingPreview || !wegoActive || !onlineMe) return;

    // Summon attack targeting
    if (summonTargetingId) {
      const sm = ownActiveSummons.find((s) => s.id === summonTargetingId);
      if (!sm) {
        setSummonTargetingId(null);
        return;
      }
      const dist = Math.hypot(
        tile.x - targetingPreview.actorPos.x,
        tile.y - targetingPreview.actorPos.y,
      );
      if (dist > targetingPreview.range + 0.5) {
        setCombatNotice(
          `Out of summon range (${dist.toFixed(1)}t > ${targetingPreview.range}t).`,
        );
        return;
      }
      const sealedDoorKeys = new Set(
        (activeSnapshot?.sealedDoorTiles ?? []).map((t) => tileKey(t.x, t.y, t.z)),
      );
      const activeSmokeKeys = computeSmokeBlockedTileKeys(activeSnapshot?.smokeClouds ?? []);
      if (
        !hasLineOfSight(
          sectorMap,
          targetingPreview.actorPos,
          tile,
          sealedDoorKeys,
          activeSmokeKeys,
          0,
          activeSnapshot?.ionioiArenas,
        ).visible
      ) {
        setCombatNotice("No clear Line of Sight from summon to target.");
        return;
      }
      const matchingServant = activeSnapshot?.visibleServants.find(
        (s) => s.pos.x === tile.x && s.pos.y === tile.y && s.pos.z === tile.z,
      );
      const matchingCiv = activeSnapshot?.visibleCivilians.find(
        (c) => c.pos.x === tile.x && c.pos.y === tile.y && c.pos.z === tile.z,
      );
      const matchingSummon = (activeSnapshot?.visibleSummons ?? []).find(
        (vs) =>
          !vs.isOwn &&
          vs.pos.z === tile.z &&
          Math.abs(tile.x - vs.pos.x) <= vs.footprintRadius &&
          Math.abs(tile.y - vs.pos.y) <= vs.footprintRadius,
      );
      const targetEntityId =
        hitEntityId ??
        matchingServant?.publicServantId ??
        matchingSummon?.publicEntityId ??
        matchingCiv?.publicEntityId ??
        null;
      if (sm.aoeRadius <= 0 && !targetEntityId) {
        setCombatNotice("Select a visible enemy unit or summon within range.");
        return;
      }
      room.sendSummonIntent(sm.id, sm.pendingMovePath ?? [], {
        type: "ATTACK",
        targetTile: tile,
        targetEntityId,
      });
      setSummonTargetingId(null);
      setCombatNotice(null);
      return;
    }

    if (!targetingSkill) return;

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
      dispatchCombatAction(targetingSkill.actor, {
        actor: targetingSkill.actor,
        slot: targetingSkill.slot,
      });
      setTargetingSkill(null);
      setCombatNotice(null);
      return;
    }

    if (targetingSkill.isBodySwap) {
      const hassanSector = getSectorAt(sectorMap, onlineMe.servantPos.x, onlineMe.servantPos.y)?.id;
      const matchingClone =
        ownActiveSummons.find(
          (s) =>
            (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE") &&
            ((hitEntityId && (s.publicEntityId === hitEntityId || s.id === hitEntityId)) ||
              (s.pos.x === tile.x && s.pos.y === tile.y && s.pos.z === tile.z)),
        ) ??
        ownActiveSummons.find(
          (s) =>
            (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE") &&
            getSectorAt(sectorMap, s.pos.x, s.pos.y)?.id === hassanSector &&
            s.pos.x === tile.x &&
            s.pos.y === tile.y,
        );
      if (!matchingClone) {
        setCombatNotice("Click one of your active clones in the same sector for Body Swap.");
        return;
      }
      if (getSectorAt(sectorMap, matchingClone.pos.x, matchingClone.pos.y)?.id !== hassanSector) {
        setCombatNotice("Body Swap requires the target clone to be in the same sector.");
        return;
      }
      dispatchCombatAction("SERVANT", {
        actor: "SERVANT",
        slot: "SKILL_3",
        targetEntityId: matchingClone.publicEntityId,
        targetTile: matchingClone.pos,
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
      (activeSnapshot?.sealedDoorTiles ?? []).map((t) => tileKey(t.x, t.y, t.z)),
    );
    const activeSmokeKeys = computeSmokeBlockedTileKeys(activeSnapshot?.smokeClouds ?? []);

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
      if (targetingSkill.leapKind === "CHARIOT_FLIGHT") {
        const cfCheck = validateChariotFlightTarget(
          sectorMap,
          targetingPreview.actorPos,
          tile,
          onlineMe.servantStatuses,
        );
        if (!cfCheck.valid) {
          setCombatNotice(cfCheck.reason);
          return;
        }
      } else if (!isValidArtoriaLeapTarget(sectorMap, targetingPreview.actorPos, tile)) {
        setCombatNotice(
          targetingSkill.targetLayer === 2
            ? "Select a walkable Rooftop (Layer 2) tile within 3 tiles."
            : "Select an outdoor Street (Layer 0) tile within 3 tiles — cannot leap into buildings.",
        );
        return;
      }
    }

    if (
      targetingSkill.actor === "SERVANT" &&
      effectiveServantId === "gilles" &&
      targetingSkill.slot === "NP"
    ) {
      const occupiedKeys = new Set<string>();
      occupiedKeys.add(tileKey(onlineMe.pos.x, onlineMe.pos.y, onlineMe.pos.z));
      if (onlineMe.servantMaterialized) {
        occupiedKeys.add(
          tileKey(onlineMe.servantPos.x, onlineMe.servantPos.y, onlineMe.servantPos.z),
        );
      }
      for (const srv of activeSnapshot?.visibleServants ?? []) {
        occupiedKeys.add(tileKey(srv.pos.x, srv.pos.y, srv.pos.z));
      }
      for (const civ of activeSnapshot?.visibleCivilians ?? []) {
        occupiedKeys.add(tileKey(civ.pos.x, civ.pos.y, civ.pos.z));
      }
      for (const vs of activeSnapshot?.visibleSummons ?? []) {
        for (let oy = -vs.footprintRadius; oy <= vs.footprintRadius; oy++) {
          for (let ox = -vs.footprintRadius; ox <= vs.footprintRadius; ox++) {
            occupiedKeys.add(tileKey(vs.pos.x + ox, vs.pos.y + oy, vs.pos.z));
          }
        }
      }
      const spawnCheck = canSpawnGiantHorrorAt(
        sectorMap,
        targetingPreview.actorPos,
        tile,
        occupiedKeys,
        { blockedDoors: sealedDoorKeys },
      );
      if (!spawnCheck.valid) {
        setCombatNotice(spawnCheck.reason);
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

    const matchingServant = activeSnapshot?.visibleServants.find(
      (s) => s.pos.x === tile.x && s.pos.y === tile.y && s.pos.z === tile.z,
    );
    const matchingCiv = activeSnapshot?.visibleCivilians.find(
      (c) => c.pos.x === tile.x && c.pos.y === tile.y && c.pos.z === tile.z,
    );
    const matchingSummon = (activeSnapshot?.visibleSummons ?? []).find(
      (vs) =>
        !vs.isOwn &&
        vs.pos.z === tile.z &&
        Math.abs(tile.x - vs.pos.x) <= vs.footprintRadius &&
        Math.abs(tile.y - vs.pos.y) <= vs.footprintRadius,
    );
    const matchingBoundedField = (activeSnapshot?.visibleBoundedFields ?? []).find((bf) => {
      if (bf.isOwn || bf.status !== "ACTIVE") return false;
      const b = sectorMap.buildings.find((bld) => bld.id === bf.buildingId);
      return Boolean(b && isPosOnBuildingFootprint(b, tile));
    });
    const isShopTile = Boolean(
      targetingSkill.allowShopTarget && getBuildingAt(sectorMap, tile.x, tile.y)?.shopType,
    );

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
            hasLineOfSight(
              sectorMap,
              targetingPreview.actorPos,
              pTile,
              sealedDoorKeys,
              activeSmokeKeys,
              0,
              activeSnapshot?.ionioiArenas,
            ).visible
          ) {
            return true;
          }
        }
      }
      return false;
    })();

    if (
      targetingSkill.targetLayer === undefined &&
      !isShopTile &&
      !hasLineOfSight(
        sectorMap,
        targetingPreview.actorPos,
        tile,
        sealedDoorKeys,
        activeSmokeKeys,
        0,
        activeSnapshot?.ionioiArenas,
      ).visible &&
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
      matchingSummon?.publicEntityId ??
      matchingCiv?.publicEntityId ??
      matchingBoundedField?.publicFieldId ??
      null;

    if (targetingSkill.spec.targetType === "SINGLE_ENTITY") {
      const civTarget =
        (hitEntityId
          ? activeSnapshot?.visibleCivilians.find((c) => c.publicEntityId === hitEntityId)
          : undefined) ?? matchingCiv;
      if (!civTarget) {
        setCombatNotice(
          `No visible civilian at (${tile.x},${tile.y}) — click any visible civilian figure within Range ${targetingPreview.range}.`,
        );
        return;
      }
      if (targetingSkill.slot === "INVESTIGATE_LIFE") {
        const curDay = Math.max(1, activeSnapshot?.day ?? 1);
        const alreadyHasDossier = (activeSnapshot?.inspectedDossiers ?? []).some(
          (d) => d.publicEntityId === civTarget.publicEntityId,
        );
        if (alreadyHasDossier) {
          setCombatNotice("You already hold a dossier for this citizen.");
          return;
        }
        const failedDay =
          onlineMe.investigateLifeFailedDayByEntity?.[civTarget.publicEntityId] ?? 0;
        if (failedDay >= curDay) {
          setCombatNotice(
            `Investigate Life is locked on this person until Day ${curDay + 1}.`,
          );
          return;
        }
      }
      dispatchCombatAction(targetingSkill.actor, {
        actor: targetingSkill.actor,
        slot: targetingSkill.slot,
        targetTile: civTarget.pos,
        targetEntityId: civTarget.publicEntityId,
        ...(targetingSkill.itemId ? { itemId: targetingSkill.itemId } : {}),
      });
      setTargetingSkill(null);
      setCombatNotice(null);
      return;
    }

    if (targetingSkill.spec.targetType === "SINGLE_ENEMY") {
      if (
        targetingSkill.actor === "MASTER" &&
        effectiveMasterId === "ryuunosuke" &&
        targetingSkill.slot === "SKILL_4" &&
        isOwnMaster
      ) {
        dispatchCombatAction(targetingSkill.actor, {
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

    dispatchCombatAction(targetingSkill.actor, {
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
      if (activeControlActor === "SUMMON" && activeSelectedSummon) {
        const currentSm = activeSelectedSummon.pendingStairTarget;
        const isSameSm =
          currentSm &&
          currentSm.x === destination.x &&
          currentSm.y === destination.y &&
          currentSm.z === destination.z;
        room.sendSummonIntent(
          activeSelectedSummon.id,
          [],
          activeSelectedSummon.pendingAction ?? null,
          isSameSm ? null : destination,
        );
        return;
      }
      if (activeControlActor === "SERVANT" && onlineMe.servantMaterialized) {
        const currentSrv = onlineMe.pendingServantStairTarget;
        const isSameSrv =
          currentSrv &&
          currentSrv.x === destination.x &&
          currentSrv.y === destination.y &&
          currentSrv.z === destination.z;
        dispatchServantMoveIntent([], isSameSrv ? null : destination);
        return;
      }
      const current = onlineMe.pendingStairTarget;
      const isSame =
        current &&
        current.x === destination.x &&
        current.y === destination.y &&
        current.z === destination.z;
      dispatchTurnIntent([], false, isSame ? null : destination);
      return;
    }
    handleMoveActiveUnit(destination);
  };

  const handleInstantRooftopClimb = (destination: GridCoord) => {
    if (!wegoActive || !onlineMe) return;
    if (
      activeControlActor === "SUMMON" &&
      activeSelectedSummon &&
      (activeSelectedSummon.kind === "HASSAN_RECON_CLONE" ||
        activeSelectedSummon.kind === "HASSAN_ZABANIYA_CLONE")
    ) {
      room.sendInstantRooftopClimb(destination, activeSelectedSummon.id);
      return;
    }
    if (
      activeControlActor === "SERVANT" &&
      effectiveServantId === "hassan" &&
      onlineMe.servantMaterialized
    ) {
      room.sendInstantRooftopClimb(destination);
    }
  };

  const handleInstantStairTransit = (destination: GridCoord) => {
    if (!wegoActive || !onlineMe || tutorialActive) {
      handleTriggerStair(destination);
      return;
    }
    if (onlineMe.usedInstantStairThisTurn) {
      setCombatNotice("Instant stair transition already used this turn (1/turn).");
      return;
    }
    room.sendInstantStairTransit(destination);
    setCenterSignal((c) => c + 1);
  };

  const handleToggleInvestigatePeople = () => {
    if (!wegoActive || !onlineMe) return;
    handleSelectCombatSkill("MASTER", "INVESTIGATE_PEOPLE");
  };

  const handleToggleInvestigateLife = () => {
    if (!wegoActive || !onlineMe) return;
    setSelectedCivilianId(null);
    handleSelectCombatSkill("MASTER", "INVESTIGATE_LIFE");
  };

  const handleToggleSenseMagic = () => {
    if (!wegoActive || !onlineMe) return;
    if ((onlineMe.senseMagicCooldownTurns ?? 0) > 0) {
      setCombatNotice(
        `Sense Magic is on cooldown (${onlineMe.senseMagicCooldownTurns} turn(s) remaining).`,
      );
      return;
    }
    handleSelectCombatSkill("MASTER", "SENSE_MAGIC");
  };

  const handleToggleInspectBounded = () => {
    if (!wegoActive || !onlineMe) return;
    handleSelectCombatSkill("MASTER", "INSPECT_BOUNDED_FIELD");
  };

  const handleToggleSearchFootprints = () => {
    if (!wegoActive || !onlineMe) return;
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
      dispatchCombatAction("MASTER", null);
      return;
    }
    dispatchCombatAction("MASTER", {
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
      dispatchCombatAction("MASTER", null);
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
    dispatchCombatAction("MASTER", { actor: "MASTER", slot });
    setTargetingSkill(null);
    setCombatNotice(null);
  };

  const handleToggleSprint = () => {
    if (!onlineMe) return;
    const minSprintCost = getMinSprintStepCost(onlineMe.movementMode, mobilitySprintMult);
    if (!sprintEnabled && onlineMe.stamina < minSprintCost) return;
    const nextSprint = !sprintEnabled;
    setSprintEnabled(nextSprint);
    if (tutorialActive) {
      tutorial.setSprint(nextSprint);
    }
    if (
      activeControlActor === "SERVANT" &&
      effectiveServantId === "iskandar" &&
      onlineMe.ridingCarryActive
    ) {
      if (!nextSprint && onlineMe.pendingServantMovePath.length > normalMoveLimit) {
        dispatchServantMoveIntent(
          onlineMe.pendingServantMovePath.slice(0, normalMoveLimit),
          onlineMe.pendingServantStairTarget ?? null,
          false,
        );
      } else if (
        onlineMe.pendingServantMovePath.length > 0 ||
        onlineMe.pendingServantStairTarget
      ) {
        dispatchServantMoveIntent(
          onlineMe.pendingServantMovePath,
          onlineMe.pendingServantStairTarget ?? null,
          nextSprint,
        );
      }
      return;
    }
    if (!nextSprint && onlineMe.pendingMovePath.length > normalMoveLimit) {
      dispatchTurnIntent(onlineMe.pendingMovePath.slice(0, normalMoveLimit), false, null);
    }
  };

  const diarmuidEyeOfTheMindActive = useMemo(() => {
    if (!onlineMe || effectiveServantId !== "diarmuid" || !onlineMe.servantMaterialized) {
      return false;
    }
    const inCombat =
      onlineMe.movementMode === "COMBAT" || (onlineMe.combatCooldownTurns ?? 0) > 0;
    if (!inCombat) return false;
    const srvPos = onlineMe.servantPos;
    let nearbyEnemies = 0;
    for (const s of activeSnapshot?.visibleServants ?? []) {
      if (Math.hypot(s.pos.x - srvPos.x, s.pos.y - srvPos.y) <= 3.5) {
        nearbyEnemies++;
      }
    }
    for (const c of activeSnapshot?.visibleCivilians ?? []) {
      const isKnownMaster = Boolean(
        c.highlightedMasterName ||
          c.revealedBasicRange !== undefined ||
          c.sensorDetected ||
          c.plagueRevealed,
      );
      if (isKnownMaster && Math.hypot(c.pos.x - srvPos.x, c.pos.y - srvPos.y) <= 3.5) {
        nearbyEnemies++;
      }
    }
    for (const vs of activeSnapshot?.visibleSummons ?? []) {
      if (
        !vs.isOwn &&
        (vs.hp === undefined || vs.hp > 0) &&
        vs.kind !== "HASSAN_RECON_CLONE" &&
        Math.hypot(vs.pos.x - srvPos.x, vs.pos.y - srvPos.y) <= 3.5
      ) {
        nearbyEnemies++;
      }
    }
    return nearbyEnemies === 1;
  }, [onlineMe, effectiveServantId, activeSnapshot]);

  const activeUnitInfo: MapUnitRenderInfo = useMemo(
    () =>
      onlineMe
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
            },
    [
      onlineMe?.pos.x,
      onlineMe?.pos.y,
      onlineMe?.pos.z,
      onlineMe?.displayName,
      onlineMe?.appearanceId,
      onlineMe?.sprintedLastTurn,
      onlineMe?.hp,
      onlineMe?.hpMax,
      onlineMe?.shield,
      activeUnitKey,
      unitAPos,
      unitBPos,
      activeMaster.title,
    ],
  );

  const otherUnits: MapUnitRenderInfo[] = useMemo(() => {
    if (isOnline && activeSnapshot && activePlayerId) {
      return activeSnapshot.players
        .filter((p) => p.playerId !== activePlayerId)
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
  }, [isOnline, activeSnapshot, activePlayerId, activeUnitKey, unitAPos, unitBPos, activeMaster.title]);

  const activeBuilding = getBuildingAt(sectorMap, activePos.x, activePos.y);
  const activeSector = getSectorAt(sectorMap, activePos.x, activePos.y);
  const endgame = activeSnapshot?.endgameEscalation ?? null;
  const activeSealContractsCount = showMatchHud
    ? (activeSnapshot?.churchContracts ?? []).filter((c) => c.status === "ACTIVE").length
    : 0;
  const activeLeyline = getLeylineAt(sectorMap, activePos);
  const firstOtherPos = otherUnits[0]?.pos ?? offlineOtherPos;
  const losCheck = hasLineOfSight(
    sectorMap,
    activePos,
    firstOtherPos,
    undefined,
    undefined,
    0,
    activeSnapshot?.ionioiArenas,
  );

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

  // Phase 2.7.5 + 2.7.7: Trigger PixiJS VFX, popups, and SFX when a new TurnResolutionLog arrives
  useEffect(() => {
    const log = activeSnapshot?.lastTurnLog;
    if (!log) return;
    if (lastProcessedTurnRef.current === log.turnNumber) return;
    lastProcessedTurnRef.current = log.turnNumber;

    const bundle = extractVfxFromResolutionEvents(log.phases, activePos, firstOtherPos);
    if (bundle.effects.length > 0) {
      setActiveVfxEffects((prev) => [...prev.slice(-24), ...bundle.effects]);
    }
    if (bundle.popups.length > 0) {
      setActiveVfxPopups((prev) => [...prev.slice(-24), ...bundle.popups]);
    }
    playSfxCue("phase_banner");
    if (bundle.sfxCues.length > 0) {
      playSfxCue(bundle.sfxCues[0]);
    }
  }, [activeSnapshot?.lastTurnLog?.turnNumber, activeSnapshot?.lastTurnLog?.resolvedAt, activePos, firstOtherPos]);

  // Auto-center camera when player layer changes (e.g., Instant Stairs [E] or Rooftop Climb)
  useEffect(() => {
    const currentLayer = onlineMe?.pos.z ?? null;
    if (currentLayer === null) {
      lastActiveLayerRef.current = null;
      return;
    }
    if (lastActiveLayerRef.current !== null && lastActiveLayerRef.current !== currentLayer) {
      setCenterSignal((c) => c + 1);
    }
    lastActiveLayerRef.current = currentLayer;
  }, [onlineMe?.pos.z]);

  // Phase 2.7.7: Play alert_watched SFX when a new BEING_WATCHED personal alert arrives
  useEffect(() => {
    const alerts = activeSnapshot?.personalAlerts ?? [];
    for (const alert of alerts) {
      if (lastSeenAlertIdsRef.current.has(alert.id)) continue;
      lastSeenAlertIdsRef.current.add(alert.id);
      if (alert.kind === "BEING_WATCHED") {
        playSfxCue("alert_watched");
      }
    }
  }, [activeSnapshot?.personalAlerts]);

  // Phase 2.7.3 + 2.7.5: Trigger Boutique disguise swap flash + VFX + SFX
  useEffect(() => {
    const count = activeSnapshot?.boutiqueDisguiseCount ?? 0;
    const appearanceId = onlineMe?.appearanceId;
    const countIncreased = count > lastBoutiqueCountRef.current;
    const appearanceChanged =
      lastAppearanceIdRef.current !== undefined &&
      appearanceId !== undefined &&
      appearanceId !== lastAppearanceIdRef.current;

    lastBoutiqueCountRef.current = count;
    lastAppearanceIdRef.current = appearanceId;

    if (countIncreased || appearanceChanged) {
      setBoutiqueSwapTrigger((n) => n + 1);
      playSfxCue("disguise_swap");
      setActiveVfxEffects((prev) => [
        ...prev.slice(-24),
        {
          id: `boutique-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: "disguise_swap",
          origin: activePos,
          label: "DISGUISE",
          createdAt: Date.now(),
        },
      ]);
    }
  }, [activeSnapshot?.boutiqueDisguiseCount, onlineMe?.appearanceId, activePos]);

  const handleJumpLandmark = (
    landmark: "SHRINE_TORII" | "HARBOR_CRANES" | "DOWNTOWN_NEON" | "CHURCH_HILL",
  ) => {
    const sectors = sectorMap.sectors ?? [];
    const match =
      landmark === "SHRINE_TORII"
        ? sectors.find((s) => /shrine|temple|ryuudou/i.test(s.name)) ?? sectors[0]
        : landmark === "HARBOR_CRANES"
          ? sectors.find((s) => /harbor|dock|port/i.test(s.name)) ?? sectors[7] ?? sectors[0]
          : landmark === "DOWNTOWN_NEON"
            ? sectors.find((s) => /commercial|downtown|shopping/i.test(s.name)) ?? sectors[1] ?? sectors[0]
            : sectors.find((s) => /church/i.test(s.name)) ?? sectors[4] ?? sectors[0];
    if (match) {
      handleTeleportSector(match.id);
    }
  };

  const handleTriggerDebugVfx = (kind: VfxEffectKind) => {
    const preset = VFX_PRESET_CATALOG[kind];
    const req: VfxTriggerRequest = {
      id: `dbg-vfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      origin: activePos,
      target: preset.requiresTarget ? firstOtherPos : undefined,
      label: preset.displayName.toUpperCase(),
      createdAt: Date.now(),
    };
    setActiveVfxEffects((prev) => [...prev.slice(-24), req]);
    playSfxCue(preset.sfxCue);
  };

  const handleTriggerDebugPopup = (kind: FloatingPopupKind) => {
    const sampleVal =
      kind === "damage"
        ? 145
        : kind === "crit"
          ? 320
          : kind === "shield"
            ? 120
            : kind === "heal"
              ? 85
              : "STUNNED";
    const spec: FloatingPopupSpec = {
      id: `dbg-pop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pos: activePos,
      text: formatPopupText(kind, sampleVal),
      kind,
      createdAt: Date.now(),
    };
    setActiveVfxPopups((prev) => [...prev.slice(-24), spec]);
  };

  const handleOpenUiScreen = (screen: UiScreenPreviewTarget) => {
    switch (screen) {
      case "MAIN_MENU":
        setForceMainMenuOpen(true);
        break;
      case "WAITING_ROOM":
        setDebugLobbyPreviewMode("full7");
        break;
      case "NOTEBOOK":
        setNotebookOpen(true);
        break;
      case "ID_CARD":
        setIdCardOpen(true);
        break;
      case "NEWSPAPER":
        setNewspaperModalOpen(true);
        break;
      case "CHURCH_CONTRACTS":
        setContractsModalOpen(true);
        break;
      case "SHOP":
        setActiveShopType(ALL_SHOP_TYPES[0]);
        break;
      case "VICTORY":
        setDebugVictoryPreview({
          reason: "LAST_SURVIVOR",
          winnerPlayerId: room.playerId ?? "preview-winner",
          winnerSlotIndex: 1,
          winnerDisplayName: onlineMe?.displayName ?? "Kiritsugu Emiya",
          winnerMasterTitle: activeMaster.title,
          winnerServantName: activeServantDef.trueName,
          day: activeSnapshot?.day ?? 7,
          turnNumber: activeSnapshot?.turnNumber ?? 24,
          clockText: activeSnapshot?.clockText ?? "Day 7 · 22:00",
        });
        break;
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

      if (e.key === "Shift" && !e.repeat && wegoActive && onlineMe) {
        const minSprintCost = getMinSprintStepCost(onlineMe.movementMode, mobilitySprintMult);
        if (!sprintEnabled && onlineMe.stamina < minSprintCost) return;
        const nextSprint = !sprintEnabled;
        setSprintEnabled(nextSprint);
        if (!nextSprint && onlineMe.pendingMovePath.length > normalMoveLimit) {
          dispatchTurnIntent(onlineMe.pendingMovePath.slice(0, normalMoveLimit), false, null);
        }
        return;
      }

      if ((e.key === "n" || e.key === "N") && wegoActive) {
        e.preventDefault();
        setNotebookOpen((prev) => !prev);
        setMapDrawerOpen(false);
        setInventoryOpen(false);
        return;
      }

      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setMapDrawerOpen((prev) => !prev);
        setNotebookOpen(false);
        setInventoryOpen(false);
        return;
      }

      if ((e.key === "i" || e.key === "I") && wegoActive) {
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
        if (idCardOpen) {
          e.preventDefault();
          setIdCardOpen(false);
          return;
        }
        if (newspaperModalOpen) {
          e.preventDefault();
          setNewspaperModalOpen(false);
          return;
        }
        if (targetingSkill || summonTargetingId) {
          e.preventDefault();
          setTargetingSkill(null);
          setSummonTargetingId(null);
          return;
        }
      }

      if (
        e.key === "Tab" &&
        wegoActive &&
        (onlineMe?.servantMaterialized || ownSpySwarm || ownActiveSummons.length > 0)
      ) {
        e.preventDefault();
        setActiveControlActor((prev) => {
          if (prev === "MASTER") {
            if (onlineMe?.servantMaterialized) return "SERVANT";
            if (ownSpySwarm) return "SWARM";
            if (ownActiveSummons.length > 0) return "SUMMON";
            return "MASTER";
          }
          if (prev === "SERVANT") {
            if (ownSpySwarm) return "SWARM";
            if (ownActiveSummons.length > 0) return "SUMMON";
            return "MASTER";
          }
          if (prev === "SWARM") {
            if (ownActiveSummons.length > 0) return "SUMMON";
            return "MASTER";
          }
          return "MASTER";
        });
        return;
      }

      if (wegoActive && onlineMe) {
        const actorForKey =
          activeControlActor === "SERVANT" && onlineMe.servantMaterialized
            ? "SERVANT"
            : "MASTER";
        if (e.key === "v" || e.key === "V") {
          e.preventDefault();
          handleSelectCombatSkill("MASTER", "INVESTIGATE_PEOPLE");
          return;
        }
        if (e.key === "l" || e.key === "L") {
          e.preventDefault();
          handleToggleSenseMagic();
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
    if (!activeSnapshot) return 0;
    return activeSnapshot.notebookEntries.filter(
      (e) => e.masterPts >= 500 || e.servantPts >= 200 || e.basePts >= 700,
    ).length;
  }, [activeSnapshot]);

  const onlineCount =
    activeSnapshot?.matchRoster.filter((s) => s.connected).length ??
    activeSnapshot?.players.filter((p) => p.connected).length ??
    0;
  const totalSlots =
    activeSnapshot?.matchRoster.length ?? activeSnapshot?.players.length ?? 0;

  useEffect(() => {
    applyAudioSettings(userSettings);
  }, [userSettings]);

  const prevActiveDayPhaseRef = useRef<DayPhase | null>(null);
  useEffect(() => {
    if (activeSnapshot?.status !== "ACTIVE") {
      prevActiveDayPhaseRef.current = null;
      return;
    }
    const currentPhase = activeSnapshot.dayPhase;
    if (
      prevActiveDayPhaseRef.current !== null &&
      prevActiveDayPhaseRef.current !== currentPhase
    ) {
      playSfxCue(currentPhase === "DAY" ? "transition_day" : "transition_night");
    }
    prevActiveDayPhaseRef.current = currentPhase;
  }, [activeSnapshot?.status, activeSnapshot?.dayPhase]);

  useEffect(() => {
    if (DEBUG_ENABLED && debugMusicOverride !== "AUTO") {
      if (debugMusicOverride === "STOP") {
        stopGameMusic();
      } else {
        startGameMusic(debugMusicOverride);
      }
      return;
    }
    const targetTrack: MusicTrackMode =
      activeSnapshot?.status === "ACTIVE"
        ? activeSnapshot.dayPhase === "DAY"
          ? "DAY"
          : "NIGHT"
        : "NIGHT";
    startGameMusic(targetTrack);
  }, [debugMusicOverride, activeSnapshot?.status, activeSnapshot?.dayPhase]);

  const prevTurnRef = useRef<number | null>(null);
  useEffect(() => {
    const turn = activeSnapshot?.turnNumber ?? null;
    if (turn === null) {
      prevTurnRef.current = null;
      return;
    }
    if (prevTurnRef.current !== null && turn !== prevTurnRef.current) {
      playSfxCue("turn_start");
      if (userSettings.autoCenterOnTurn) {
        setCenterSignal((c) => c + 1);
      }
    }
    prevTurnRef.current = turn;
  }, [activeSnapshot?.turnNumber, userSettings.autoCenterOnTurn]);

  useEffect(() => {
    setAudioSleepMuted(Boolean(onlineMe?.isSleeping));
  }, [onlineMe?.isSleeping]);

  const prevStatusRef = useRef<string | null>(null);
  useEffect(() => {
    const status = activeSnapshot?.status ?? null;
    if (status === "ACTIVE" && prevStatusRef.current !== "ACTIVE") {
      setCenterSignal((c) => c + 1);
    }
    prevStatusRef.current = status;
  }, [activeSnapshot?.status]);

  useEffect(() => {
    if (tutorialActive) {
      setCenterSignal((c) => c + 1);
    }
  }, [tutorialActive, tutorial.stepIndex]);

  return (
    <div
      className="min-h-screen bg-[#0b0e14] text-[#e7dec8]"
      data-animation-quality={userSettings.animationQuality}
    >
      <div className="relative h-screen w-screen overflow-hidden">
          {/* Minimal Animated Top-Left Sector Plaque */}
          <SectorPlaqueHud
            sectorId={activeSector?.id ?? null}
            sectorName={activeSector?.name ?? sectorMap.name}
            isGrailDistrict={Boolean(
              endgame?.day12Active && activeSector && endgame.grailSectorId === activeSector.id,
            )}
            day14StormOutside={Boolean(
              endgame?.day14NightActive &&
                endgame.grailSectorId &&
                activeSector?.id !== endgame.grailSectorId,
            )}
          />

          {/* Top-Right Online Lobby & Debug Button */}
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
              {isOnline && activeSnapshot
                ? `Room ${activeSnapshot.roomCode} (${onlineCount}/${totalSlots})`
                : "Online Lobby"}
            </button>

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
          {showMatchHud && activeSnapshot && onlineMe ? (
            <>
              <TopWarClockHud
                day={activeSnapshot.day}
                dayPhase={activeSnapshot.dayPhase}
                clockText={activeSnapshot.clockText}
                turnNumber={activeSnapshot.turnNumber}
                yen={onlineMe.yen}
                dailyStipend={getDailyStipendYen(effectiveMasterId)}
                aliveCount={activeSnapshot.aliveCount}
                totalTeams={activeSnapshot.totalTeams}
                daytimeAlerts={activeSnapshot.daytimeAlerts}
                endgameEscalation={endgame}
                inGrailDistrict={Boolean(
                  endgame?.day12Active &&
                    activeSector &&
                    endgame.grailSectorId === activeSector.id,
                )}
                onInspectClock={
                  tutorialActive ? () => tutorial.completeChecklistItem("check_clock") : undefined
                }
              />
              <ReactionResolutionBanner notices={activeSnapshot.reactionNotices ?? []} />
              <CommandSealBanner
                notices={activeSnapshot.commandSealNotices ?? []}
                topOffsetClass={
                  (activeSnapshot.reactionNotices?.length ?? 0) > 0 ? "top-40" : "top-16"
                }
              />
            </>
          ) : null}

          {/* Phase 2.7.7 Turn Phase Resolution Banner, Collapsible Combat Log & Counter-Intel Toast Stack */}
          <TurnPhaseBanner
            lastTurnLog={
              DEBUG_ENABLED && debugSimulatedTurnLog
                ? debugSimulatedTurnLog
                : (activeSnapshot?.lastTurnLog ?? null)
            }
            alerts={(activeSnapshot?.personalAlerts ?? []).filter(
              (a) => !dismissedAlertIds.includes(a.id),
            )}
            toasts={uxToasts}
            onDismissToast={(id) => {
              setUxToasts((prev) => prev.filter((t) => t.id !== id));
              setDismissedAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
            }}
            sealContractsCount={activeSealContractsCount}
            onOpenSealContracts={() => setContractsModalOpen(true)}
          />

          {/* Three.js 3D Tactical Grid Canvas + Layered PixiJS v8 VFX Overlay */}
          <div className="relative h-full w-full bg-[#070a12]">
            {canViewGameWorld ? (
              <>
                {(() => {
              const canvasProps: IsoMapCanvasProps = {
                map: sectorMap,
                activeUnit: activeUnitInfo,
                otherUnits,
                ownServant: ownMaterializedServant,
                visibleCivilians: activeSnapshot?.visibleCivilians,
                visibleServants: activeSnapshot?.visibleServants,
                debugGmEntities: activeSnapshot?.debugGmEntities,
                onMoveActiveUnit: handleMoveActiveUnit,
                showGridCoords,
                xRayBuildings,
                dimOtherLayers,
                fogEnabled,
                showLosOverlay,
                showChatRadii,
                centerSignal,
                cameraPanSpeed: userSettings.cameraPanSpeed,
                edgePanning: userSettings.edgePanning,
                wegoActive,
                reachableTiles,
                normalMoveLimit,
                plannedPath: onlineMe?.pendingMovePath ?? EMPTY_ARRAY,
                servantPlannedPath: onlineMe?.pendingServantMovePath ?? EMPTY_ARRAY,
                plannedStairTarget: onlineMe?.pendingStairTarget ?? null,
                servantPlannedStairTarget: onlineMe?.pendingServantStairTarget ?? null,
                onPlanTileClick: handlePlanTileClick,
                onStepKeyInWego: handleStepKeyInWego,
                activeControlActor,
                onSelectControlActor: setActiveControlActor,
                ownSummons: ownActiveSummons,
                visibleSummons: activeSnapshot?.visibleSummons ?? EMPTY_ARRAY,
                selectedSummonId,
                onSelectSummon: setSelectedSummonId,
                ionioiArenas: activeSnapshot?.ionioiArenas ?? EMPTY_ARRAY,
                profaneRitualZones: activeSnapshot?.profaneRitualZones ?? EMPTY_ARRAY,
                ownBugTraps: activeSnapshot?.ownBugTraps ?? EMPTY_ARRAY,
                targetingPreview,
                queuedMasterTarget: queuedMasterMarker,
                queuedServantTarget: queuedServantMarker,
                zocTiles: activeSnapshot?.zocTiles ?? EMPTY_ARRAY,
                visibleTraps: activeSnapshot?.visibleTraps ?? EMPTY_ARRAY,
                showTetherRadius:
                  showTetherRadius ||
                  (wegoActive && activeControlActor === "SERVANT" && Boolean(ownMaterializedServant)),
                tetherRange: activeServantDef.tetherRange,
                dayPhase: activeDayPhase,
                daytimeAlerts: activeSnapshot?.daytimeAlerts ?? EMPTY_ARRAY,
                showDistrictOverlay,
                showTransitRoutes,
                openDoors: activeSnapshot?.openDoors ?? EMPTY_ARRAY,
                visibleBoundedFields: activeSnapshot?.visibleBoundedFields ?? EMPTY_ARRAY,
                sealedDoorTiles: activeSnapshot?.sealedDoorTiles ?? EMPTY_ARRAY,
                showBoundedScanRadius:
                  showBoundedScanRadius ||
                  onlineMe?.pendingMasterAction?.slot === "INSPECT_BOUNDED_FIELD",
                smokeClouds: activeSnapshot?.smokeClouds ?? EMPTY_ARRAY,
                scorchedZones: activeSnapshot?.scorchedZones ?? EMPTY_ARRAY,
                ownMercurySensors: activeSnapshot?.ownMercurySensors ?? EMPTY_ARRAY,
                ownSpySwarm,
                insectPlagueZones: activeSnapshot?.insectPlagueZones ?? EMPTY_ARRAY,
                domainVisionOrigin: activeSnapshot?.domainVisionOrigin ?? null,
                extraVisionRadius: activeSnapshot?.extraVisionRadius ?? 0,
                visibleGroundDrops: activeSnapshot?.visibleGroundDrops ?? EMPTY_ARRAY,
                visibleFootprints: activeSnapshot?.visibleFootprints ?? EMPTY_ARRAY,
                senseMagicPulse: activeSnapshot?.senseMagicPulse ?? null,
                showShopTrafficOverlay: DEBUG_ENABLED && showShopTrafficOverlay,
                showNpcRouteOverlay: DEBUG_ENABLED && showNpcRouteOverlay,
                debugNpcRouteOverlay: DEBUG_ENABLED
                  ? (activeSnapshot?.debugNpcRouteOverlay ?? null)
                  : null,
                onCombatTargetClick: handleCombatTargetClick,
                lightingPreviewMode: DEBUG_ENABLED ? lightingPreviewMode : "AUTO",
                onRegisterProjector: handleRegisterProjector,
                boutiqueSwapTrigger,
                onHoverInvalidReason: setHoverInvalidReason,
                grailSectorId: endgame?.day12Active ? endgame.grailSectorId : null,
              };
              return (
                <CityMap3DCanvas
                  {...canvasProps}
                  debugRigPoseOverride={DEBUG_ENABLED ? debugRigPoseOverride : "AUTO"}
                  turnReplay={activeSnapshot?.turnReplay ?? null}
                  debugReplaySignal={DEBUG_ENABLED ? debugReplaySignal : 0}
                  debugReplaySpeedMult={DEBUG_ENABLED ? debugReplaySpeedMult : 1}
                  graphicsQuality={userSettings.graphicsQuality}
                  onReportPerfStats={DEBUG_ENABLED && devOpen ? setPerfStats : undefined}
                  tutorialMapHighlight={
                    tutorialActive && !tutorial.actCompleted ? tutorial.activeMapHighlight : null
                  }
                />
              );
            })()}
            <PixiVfxOverlay
              projectWorldToScreen={worldToScreenProjector}
              activeEffects={activeVfxEffects}
              activePopups={activeVfxPopups}
              onEffectComplete={(id) =>
                setActiveVfxEffects((prev) => prev.filter((e) => e.id !== id))
              }
              onPopupComplete={(id) =>
                setActiveVfxPopups((prev) => prev.filter((p) => p.id !== id))
              }
            />
              </>
            ) : null}
          </div>

          {/* Crisp Center-Screen Invalid-Target Tooltip */}
          {hoverInvalidReason ? (
            <div className="pointer-events-none fixed top-[42%] left-1/2 z-45 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-amber-400/80 bg-[#211409]/95 px-4 py-1.5 font-fate-serif text-xs font-bold tracking-wide text-amber-100 shadow-2xl backdrop-blur-md">
              {hoverInvalidReason}
            </div>
          ) : null}

          {/* Bottom-Left Proximity Chat HUD (Subphase 1.4.2) */}
          {wegoActive ? (
            <ProximityChatHud
              messages={tutorialActive ? tutorial.chatMessages : room.chatMessages}
              onSendChat={dispatchChat}
            />
          ) : null}

          {/* Stacked Bottom-Center Personal Alerts + Banners + Circular Investigation Row + Split Master/Servant HUD */}
          <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-3">
            {activeSnapshot?.status === "ACTIVE" && onlineMe?.eliminated ? (
              <div className="pointer-events-auto rounded-lg border border-rose-500/80 bg-[#2a0912]/95 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-rose-100 shadow-xl backdrop-blur">
                Eliminated — Spectating Remaining Masters
              </div>
            ) : null}
            {activeSnapshot?.personalAlerts
              .filter((a) => a.kind !== "BEING_WATCHED" && !dismissedAlertIds.includes(a.id))
              .map((alert) => (
                <div
                  key={alert.id}
                  className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold shadow-xl backdrop-blur ${
                    alert.kind === "BEING_WATCHED" ||
                    alert.kind === "ZOC_LOCKED" ||
                    alert.kind === "BOUNDED_FIELD_ALARM" ||
                    alert.kind === "BOUNDED_BREACH_FAIL" ||
                    alert.kind === "ARCANE_ALARM_TRIGGERED" ||
                    alert.kind === "INSECT_PLAGUE_HIT" ||
                    alert.kind === "BUG_INJECTION_TRIGGERED" ||
                    alert.kind === "PROFANE_RITUAL" ||
                    alert.kind === "CCC_SHUFFLE" ||
                    alert.kind === "MAD_ENHANCEMENT" ||
                    alert.kind === "CRUSHING_STUN" ||
                    alert.kind === "AUREA_POCULUM" ||
                    alert.kind === "DEATHSTRUCK_BLOCKED" ||
                    alert.kind === "BOUNDED_TERRITORY_WARNING"
                      ? "border-rose-400/80 bg-[#260b12]/95 text-rose-100"
                      : alert.kind === "INVESTIGATION_SUCCESS" ||
                          alert.kind === "ZOC_ESCAPED" ||
                          alert.kind === "BOUNDED_BREACH_SUCCESS" ||
                          alert.kind === "BOUNDED_FIELD_BUILT" ||
                          alert.kind === "SHOP_NOTICE" ||
                          alert.kind === "MERIT_BONUS" ||
                          alert.kind === "ITEM_USED" ||
                          alert.kind === "SPY_SWARM_UPDATE" ||
                          alert.kind === "NIGHT_HUNT_SUCCESS" ||
                          alert.kind === "TEN_CROWNS" ||
                          alert.kind === "CONQUERORS_CHARISMA" ||
                          alert.kind === "RIDING_CARRY"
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
                            alert.kind === "GAE_DEARG_DISPEL" ||
                            alert.kind === "SUMMON_UPDATE" ||
                            alert.kind === "BODY_SWAP" ||
                            alert.kind === "PERSON_DOSSIER_RESULT" ||
                            alert.kind === "SENSE_MAGIC_RESULT" ||
                            alert.kind === "BOUNDED_SENSE_MAGUS"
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
                                  alert.kind === "NEWSPAPER_PUBLISHED" ||
                                  alert.kind === "IONIOI_ARENA" ||
                                  alert.kind === "DOMINA_CORONAM" ||
                                  alert.kind === "DEATHSTRUCK_TRIGGERED"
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
                                                        : alert.kind === "PERSON_DOSSIER_RESULT"
                                                          ? "Citizen Dossier:"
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
                                                                                            : alert.kind === "IONIOI_ARENA"
                                                                                              ? "Ionioi Hetairoi:"
                                                                                              : alert.kind === "SUMMON_UPDATE"
                                                                                                ? "Summon:"
                                                                                                : alert.kind === "PROFANE_RITUAL"
                                                                                                  ? "Profane Ritual:"
                                                                                                  : alert.kind === "BUG_INJECTION_TRIGGERED"
                                                                                                    ? "Bug Injection:"
                                                                                                    : alert.kind === "DOMINA_CORONAM"
                                                                                                      ? "Domina Coronam:"
                                                                                                      : alert.kind === "CCC_SHUFFLE"
                                                                                                        ? "C.C.C. Shuffle:"
                                                                                                        : alert.kind === "MAD_ENHANCEMENT"
                                                                                                          ? "Mad Enhancement:"
                                                                                                          : alert.kind === "CRUSHING_STUN"
                                                                                                            ? "Crushing Blow:"
                                                                                                            : alert.kind === "BODY_SWAP"
                                                                                                              ? "Body Swap:"
                                                                                                              : alert.kind === "RIDING_CARRY"
                                                                                                                ? "Riding Carry:"
                                                                                                                : alert.kind === "CONQUERORS_CHARISMA"
                                                                                                                  ? "Conqueror's Charisma:"
                                                                                                                  : alert.kind === "TEN_CROWNS"
                                                                                                                    ? "Ten Crowns:"
                                                                                                                    : alert.kind === "AUREA_POCULUM"
                                                                                                                      ? "Aurea Poculum:"
                                                                                                                      : alert.kind === "DEATHSTRUCK_TRIGGERED"
                                                                                                                        ? "Deathstruck:"
                                                                                                                        : alert.kind === "DEATHSTRUCK_BLOCKED"
                                                                                                                          ? "Deathstruck Blocked:"
                                                                                                                          : alert.kind === "SENSE_MAGIC_RESULT"
                                                                                                                            ? "Sense Magic:"
                                                                                                                            : alert.kind === "BOUNDED_SENSE_MAGUS"
                                                                                                                              ? "Bounded Field Sense:"
                                                                                                                              : alert.kind === "BOUNDED_TERRITORY_WARNING"
                                                                                                                                ? "Territory Warning:"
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
                {skillModePicker.options.map((opt, idx) => (
                  <button
                    key={`${opt.mode}-${opt.targetLayer ?? idx}`}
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
              <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-lg border border-rose-400/70 bg-[#1c0f15]/95 px-3.5 py-1.5 text-xs font-semibold text-rose-100 shadow-lg backdrop-blur">
                <span>
                  {targetingPreview.isSelfClick ? (
                    <>
                      Activate <strong className="text-amber-300">{targetingPreview.label}</strong>{" "}
                      — Click your{" "}
                      {targetingPreview.actor === "SERVANT" ? "Servant" : "Master"} on the map
                      (Instant Activation)
                    </>
                  ) : targetingPreview.isBodySwap ? (
                    <>
                      Body Swap: Click an active clone on the map or pick below
                    </>
                  ) : (
                    <>
                      Targeting: <strong className="text-amber-300">{targetingPreview.label}</strong>{" "}
                      (Range {targetingPreview.range}t) — Click target or tile
                    </>
                  )}
                </span>
                {targetingPreview.isBodySwap && onlineMe ? (
                  <div className="flex flex-wrap gap-1.5">
                    {ownActiveSummons
                      .filter(
                        (s) =>
                          (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE") &&
                          getSectorAt(sectorMap, s.pos.x, s.pos.y)?.id ===
                            getSectorAt(sectorMap, onlineMe.servantPos.x, onlineMe.servantPos.y)?.id,
                      )
                      .map((clone, idx) => (
                        <button
                          key={clone.id}
                          type="button"
                          onClick={() => {
                            dispatchCombatAction("SERVANT", {
                              actor: "SERVANT",
                              slot: "SKILL_3",
                              targetEntityId: clone.publicEntityId,
                              targetTile: clone.pos,
                            });
                            setTargetingSkill(null);
                            setCombatNotice(null);
                          }}
                          className="rounded border border-cyan-400/60 bg-cyan-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-100 hover:bg-cyan-500/35"
                        >
                          {clone.kind === "HASSAN_RECON_CLONE" ? "Recon" : `Clone #${idx + 1}`} (
                          {clone.pos.x},{clone.pos.y})
                        </button>
                      ))}
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setTargetingSkill(null);
                    setSummonTargetingId(null);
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
                      {getClientSkillExecutionSpec(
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
                      onClick={() => dispatchCombatAction("MASTER", null)}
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
                      {getClientSkillExecutionSpec(
                        effectiveServantId,
                        "SERVANT",
                        onlineMe.pendingServantAction.slot,
                        undefined,
                        undefined,
                        onlineMe.knightOfOwnerMode,
                      ).name}
                      {onlineMe.pendingServantAction.skillMode === "DAMAGE_BOOST"
                        ? " [Surge]"
                        : onlineMe.pendingServantAction.skillMode === "ROOFTOP_LEAP"
                          ? onlineMe.pendingServantAction.targetTile?.z === 0
                            ? " [Leap ↓ Street]"
                            : onlineMe.pendingServantAction.targetTile?.z === 1
                              ? " [Leap 2F]"
                              : " [Leap ↑ Rooftop]"
                          : onlineMe.pendingServantAction.skillMode === "ROOFTOP_LEAP_WITH_MASTER"
                            ? onlineMe.pendingServantAction.targetTile?.z === 0
                              ? " [Leap + Master ↓ Street]"
                              : " [Leap + Master ↑ Rooftop]"
                            : (onlineMe.pendingServantAction.skillMode as string | undefined)
                              ? ` [${onlineMe.pendingServantAction.skillMode}]`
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
                      onClick={() => dispatchCombatAction("SERVANT", null)}
                      className="rounded border border-white/20 px-1 text-[9px] hover:bg-white/10"
                    >
                      Clear
                    </button>
                  </span>
                ) : null}
              </div>
            ) : null}
            {(() => {
              const selectedCiv =
                wegoActive &&
                onlineMe &&
                activeControlActor === "MASTER" &&
                selectedCivilianId &&
                !targetingSkill
                  ? activeSnapshot?.visibleCivilians.find(
                      (c) => c.publicEntityId === selectedCivilianId,
                    ) ?? null
                  : null;
              if (!selectedCiv || !onlineMe) return null;
              const curDay = Math.max(1, activeSnapshot?.day ?? 1);
              const dist = Math.hypot(
                selectedCiv.pos.x - onlineMe.pos.x,
                selectedCiv.pos.y - onlineMe.pos.y,
              );
              const inRangeLos =
                selectedCiv.pos.z === onlineMe.pos.z &&
                dist <= 8.5 &&
                hasLineOfSight(
                  sectorMap,
                  onlineMe.pos,
                  selectedCiv.pos,
                  sealedDoorKeySet,
                  computeSmokeBlockedTileKeys(activeSnapshot?.smokeClouds ?? []),
                  0,
                  activeSnapshot?.ionioiArenas,
                ).visible;
              const alreadyHasDossier = (activeSnapshot?.inspectedDossiers ?? []).some(
                (d) => d.publicEntityId === selectedCiv.publicEntityId,
              );
              const failedDay =
                onlineMe.investigateLifeFailedDayByEntity?.[selectedCiv.publicEntityId] ?? 0;
              const lockedToday = failedDay >= curDay;
              const isQueuedOnThis =
                onlineMe.pendingMasterAction?.slot === "INVESTIGATE_LIFE" &&
                onlineMe.pendingMasterAction?.targetEntityId === selectedCiv.publicEntityId;
              const civLabel =
                selectedCiv.highlightedMasterName ?? selectedCiv.dossierName ?? "Civilian";
              const disabledReason = alreadyHasDossier
                ? "Dossier Collected"
                : lockedToday
                  ? `Locked until Day ${curDay + 1}`
                  : !inRangeLos
                    ? `Needs Range 8 LOS (${dist.toFixed(1)}t)`
                    : null;
              return (
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-amber-400/55 bg-[#0e131d]/95 px-3 py-1.5 text-xs shadow-2xl backdrop-blur">
                  <span className="font-semibold text-[#f4ecd8]">
                    {civLabel}
                    <span className="ml-1.5 font-mono text-[10px] text-[#94a3b8]">
                      ({Math.round(dist)}t)
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={!isQueuedOnThis && Boolean(disabledReason)}
                    onClick={() => {
                      if (isQueuedOnThis) {
                        dispatchCombatAction("MASTER", null);
                      } else {
                        dispatchCombatAction("MASTER", {
                          actor: "MASTER",
                          slot: "INVESTIGATE_LIFE",
                          targetTile: selectedCiv.pos,
                          targetEntityId: selectedCiv.publicEntityId,
                        });
                      }
                      setSelectedCivilianId(null);
                    }}
                    className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                      isQueuedOnThis
                        ? "border-rose-400/70 bg-rose-900/60 text-rose-100 hover:bg-rose-800/70"
                        : disabledReason
                          ? "cursor-not-allowed border-white/15 bg-white/5 text-[#64748b]"
                          : "border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35"
                    }`}
                  >
                    {isQueuedOnThis
                      ? "Cancel Investigate Life"
                      : disabledReason ?? `Investigate Life (INT < ${Math.round(activeMaster.stats.int)})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const path = findShortestPath(
                        sectorMap,
                        onlineMe.pos,
                        selectedCiv.pos,
                        activeMoveBudget,
                        { blockedTiles: masterBlockedKeySet },
                      );
                      if (path) {
                        dispatchTurnIntent(path, path.length > normalMoveLimit, null);
                      }
                      setSelectedCivilianId(null);
                    }}
                    className="rounded border border-white/20 bg-white/10 px-2 py-1 text-[11px] text-[#e2e8f0] hover:bg-white/20"
                  >
                    Move to Tile
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCivilianId(null)}
                    aria-label="Close civilian bar"
                    className="rounded px-1.5 py-0.5 text-xs text-[#94a3b8] hover:bg-white/10 hover:text-white"
                  >
                    ×
                  </button>
                </div>
              );
            })()}
            <ContextualActionBar
              map={sectorMap}
              activeUnitPos={
                activeControlActor === "SUMMON" && activeSelectedSummon
                  ? activeSelectedSummon.pos
                  : activeControlActor === "SERVANT" && ownMaterializedServant
                    ? ownMaterializedServant.pos
                    : activePos
              }
              plannedStairTarget={
                activeControlActor === "SUMMON" && activeSelectedSummon
                  ? (activeSelectedSummon.pendingStairTarget ?? null)
                  : activeControlActor === "SERVANT"
                    ? (onlineMe?.pendingServantStairTarget ?? null)
                    : (onlineMe?.pendingStairTarget ?? null)
              }
              onTriggerStair={handleTriggerStair}
              usedInstantStairThisTurn={Boolean(onlineMe?.usedInstantStairThisTurn)}
              onInstantStairTransit={
                wegoActive &&
                !tutorialActive &&
                onlineMe &&
                activeControlActor === "MASTER"
                  ? handleInstantStairTransit
                  : undefined
              }
              dayPhase={activeDayPhase}
              plannedTransit={onlineMe?.pendingTransit ?? null}
              onTriggerTransit={handleTriggerTransit}
              isServantControlled={
                (activeControlActor === "SERVANT" && Boolean(ownMaterializedServant)) ||
                (activeControlActor === "SUMMON" && Boolean(activeSelectedSummon))
              }
              servantMaterialized={Boolean(onlineMe?.servantMaterialized)}
              canHassanRooftopClimb={Boolean(
                wegoActive &&
                  onlineMe &&
                  ((activeControlActor === "SERVANT" &&
                    effectiveServantId === "hassan" &&
                    onlineMe.servantMaterialized) ||
                    (activeControlActor === "SUMMON" &&
                      activeSelectedSummon &&
                      (activeSelectedSummon.kind === "HASSAN_RECON_CLONE" ||
                        activeSelectedSummon.kind === "HASSAN_ZABANIYA_CLONE"))),
              )}
              onInstantRooftopClimb={handleInstantRooftopClimb}
              visibleBoundedFields={activeSnapshot?.visibleBoundedFields ?? []}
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
                  ? (healSrv) => dispatchSleepState(true, healSrv)
                  : undefined
              }
              sleepHealServant={sleepHealPref}
              onToggleSleepHealServant={setSleepHealPref}
              activeContractsCount={
                (activeSnapshot?.churchContracts ?? []).filter((c) => c.status === "ACTIVE").length
              }
              onOpenChurchContracts={() => setContractsModalOpen(true)}
              onOpenNewspaper={() => setNewspaperModalOpen(true)}
              newspaperCount={activeSnapshot?.newspapers?.length ?? 0}
              onOpenShop={(shopType) => setActiveShopType(shopType)}
              visibleGroundDrops={activeSnapshot?.visibleGroundDrops ?? []}
              onPickupGroundLoot={room.sendPickupGroundLoot}
            />
            <InvestigationActionsHud
              visible={Boolean(wegoActive && onlineMe)}
              isQueued={onlineMe?.pendingMasterAction?.slot === "INVESTIGATE_PEOPLE"}
              isInvestigateLifeQueued={onlineMe?.pendingMasterAction?.slot === "INVESTIGATE_LIFE"}
              isSenseMagicQueued={onlineMe?.pendingMasterAction?.slot === "SENSE_MAGIC"}
              senseMagicCooldownTurns={onlineMe?.senseMagicCooldownTurns ?? 0}
              masterMc={activeMaster.stats.mc}
              isInspectBoundedQueued={
                onlineMe?.pendingMasterAction?.slot === "INSPECT_BOUNDED_FIELD"
              }
              isSearchFootprintsQueued={
                onlineMe?.pendingMasterAction?.slot === "SEARCH_FOOTPRINTS"
              }
              markedDossiersCount={onlineMe?.markedDossierEntityIds?.length ?? 0}
              dayPhase={activeDayPhase}
              masterInt={activeMaster.stats.int}
              notebookSpeed={activeMasterDerived.notebookSpeed}
              investigationStreak={onlineMe?.investigationStreak ?? 0}
              turnsSinceInvestigation={onlineMe?.turnsSinceInvestigation ?? 0}
              onToggleInvestigatePeople={handleToggleInvestigatePeople}
              onToggleInvestigateLife={handleToggleInvestigateLife}
              onToggleSenseMagic={handleToggleSenseMagic}
              onToggleInspectBounded={handleToggleInspectBounded}
              onToggleSearchFootprints={handleToggleSearchFootprints}
            />
            <BottomActionHud
              selectedMasterId={effectiveMasterId}
              selectedServantId={effectiveServantId}
              currentStamina={onlineMe?.stamina}
              maxStamina={onlineMe?.staminaMax}
              servantMaterialized={onlineMe?.servantMaterialized}
              tetherResummonCooldownTurns={onlineMe?.tetherResummonCooldownTurns ?? 0}
              spiritFormCooldownTurns={onlineMe?.spiritFormCooldownTurns ?? 0}
              canToggleServant={wegoActive}
              onToggleServantMaterialize={() => {
                if (onlineMe) {
                  dispatchToggleServantMaterialize(!onlineMe.servantMaterialized);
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
              tetherOutTurns={onlineMe?.tetherOutTurns ?? 0}
              queuedMasterSlot={onlineMe?.pendingMasterAction?.slot ?? null}
              queuedManaTransferAmount={onlineMe?.pendingMasterAction?.manaTransferAmount ?? null}
              queuedServantSlot={onlineMe?.pendingServantAction?.slot ?? null}
              targetingActor={targetingSkill?.actor ?? null}
              targetingSlot={targetingSkill?.slot ?? null}
              activeControlActor={activeControlActor}
              ownSpySwarm={ownSpySwarm}
              ownSummons={ownActiveSummons}
              selectedSummonId={selectedSummonId}
              summonTargetingId={summonTargetingId}
              onSelectControlActor={setActiveControlActor}
              onSelectSummon={setSelectedSummonId}
              onSummonInvestigate={handleSummonInvestigate}
              onStartSummonAttack={handleStartSummonAttack}
              onDismissSummon={(summonId) => room.sendDismissSummon(summonId)}
              eyeOfTheMindActive={diarmuidEyeOfTheMindActive}
              iskandarMounted={iskandarMounted}
              iskandarCanMount={iskandarCanMount}
              ridingCarryActive={Boolean(onlineMe?.ridingCarryActive)}
              onToggleRidingCarry={() => {
                if (onlineMe) {
                  const nextActive = !onlineMe.ridingCarryActive;
                  room.sendToggleRidingCarry(nextActive);
                  if (nextActive) {
                    setActiveControlActor("SERVANT");
                  }
                }
              }}
              knightOfOwnerMode={onlineMe?.knightOfOwnerMode ?? null}
              knightOfOwnerTurns={onlineMe?.knightOfOwnerTurns ?? 0}
              presenceConcealed={Boolean(onlineMe?.presenceConcealed)}
              onSelectSkill={handleSelectCombatSkill}
              onSelectManaTransfer={handleSelectManaTransfer}
              combatInteractable={wegoActive}
              movementMode={onlineMe?.movementMode}
              commandSeals={onlineMe?.commandSeals ?? 3}
              onSelectCommandSeal={handleSelectCommandSeal}
              onOpenIdCard={showMatchHud ? () => setIdCardOpen(true) : undefined}
              inspectedDossiersCount={activeSnapshot?.inspectedDossiers?.length ?? 0}
              deathstruckTokens={onlineMe?.deathstruckTokens}
              deathstruckUsedDay={onlineMe?.deathstruckUsedDay}
              currentDay={activeSnapshot?.day}
              onInspectDeathstruck={
                tutorialActive ? tutorial.notifyDeathstruckInspected : undefined
              }
              onInspectSeals={tutorialActive ? tutorial.notifySealsInspected : undefined}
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

          {/* Bottom-Right WEGO Turn Clock & Ready Check HUD (Subphase 1.3.2) */}
          {wegoActive && activeSnapshot && onlineMe ? (
            <TurnControlHud
              snapshot={activeSnapshot}
              me={onlineMe}
              sprintEnabled={sprintEnabled}
              onToggleSprint={handleToggleSprint}
              onToggleReady={() => dispatchReady(!onlineMe.ready)}
              onClearPlan={() => dispatchTurnIntent([], false, null)}
            />
          ) : null}

          <NotebookDrawer
            isOpen={notebookOpen}
            onClose={() => setNotebookOpen(false)}
            entries={activeSnapshot?.notebookEntries ?? []}
            masterInt={activeMaster.stats.int}
            onIdentifyServant={wegoActive ? dispatchIdentifyServant : undefined}
          />

          <NewspaperModal
            isOpen={newspaperModalOpen}
            onClose={() => setNewspaperModalOpen(false)}
            editions={activeSnapshot?.newspapers ?? []}
            pendingObituariesCount={activeSnapshot?.pendingObituariesCount ?? 0}
          />

          <SectorMapDrawer
            isOpen={mapDrawerOpen}
            onClose={() => setMapDrawerOpen(false)}
            map={sectorMap}
            myPos={activePos}
            myServantPos={ownMaterializedServant?.pos ?? null}
            visibleCivilians={activeSnapshot?.visibleCivilians ?? []}
            visibleServants={activeSnapshot?.visibleServants ?? []}
            daytimeAlerts={activeSnapshot?.daytimeAlerts ?? []}
            dayPhase={activeDayPhase}
            endgameEscalation={endgame}
            onBoardTransit={handleTriggerTransit}
            debugEnabled={DEBUG_ENABLED}
            onDebugTeleport={(pos) => {
              handleMoveActiveUnit(getNearestWalkableTile(sectorMap, pos));
              setCenterSignal((c) => c + 1);
            }}
          />

          <VictoryOverlay
            victory={activeSnapshot?.victory ?? (DEBUG_ENABLED ? debugVictoryPreview : null)}
            isHost={Boolean(activeSnapshot && activeSnapshot.hostPlayerId === activePlayerId)}
            onReturnToLobby={() => {
              if (debugVictoryPreview) {
                setDebugVictoryPreview(null);
                return;
              }
              if (tutorialActive) {
                handleExitTutorial();
                setMainMenuInitialSection("home");
                setMainMenuSectionNonce((n) => n + 1);
                setLobbyOpen(true);
                return;
              }
              room.disconnect(true);
              setMainMenuInitialSection("home");
              setMainMenuSectionNonce((n) => n + 1);
              setLobbyOpen(true);
            }}
          />

          <ChurchContractsModal
            isOpen={contractsModalOpen}
            onClose={() => setContractsModalOpen(false)}
            contracts={activeSnapshot?.churchContracts ?? []}
            insideChurch={Boolean(onlineMe && isInsideChurchBuilding(sectorMap, onlineMe.pos))}
            onAcceptContract={(contractId) => dispatchAcceptChurchContract(contractId)}
          />

          <CitizenIdCardModal
            isOpen={idCardOpen}
            onClose={() => setIdCardOpen(false)}
            ownCivilianProfile={activeSnapshot?.ownCivilianProfile}
            ownAppearanceId={onlineMe?.appearanceId}
            inspectedDossiers={activeSnapshot?.inspectedDossiers ?? []}
            markedDossierEntityIds={onlineMe?.markedDossierEntityIds ?? []}
            onToggleMarkDossier={(publicEntityId, marked) => {
              if (!tutorialActive) {
                room.sendToggleMarkDossier(publicEntityId, marked);
              }
            }}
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
            boutiqueDisguiseCount={activeSnapshot?.boutiqueDisguiseCount ?? 0}
            hasKireiChurchDiscount={Boolean(
              onlineMe?.masterStatuses.some(
                (s) => s.kind === "KIREI_CHURCH_DISCOUNT" && s.turnsRemaining > 0,
              ),
            )}
            blackMarketStock={activeSnapshot?.blackMarketStock ?? []}
            notebookEntries={activeSnapshot?.notebookEntries ?? []}
            activeContractsCount={
              (activeSnapshot?.churchContracts ?? []).filter((c) => c.status === "ACTIVE").length
            }
            onPurchase={dispatchShopPurchase}
            onPawnItem={dispatchShopPawnItem}
            onOpenContracts={() => setContractsModalOpen(true)}
          />

          {isOnline && activeSnapshot?.sleeping && onlineMe ? (
            <SleepOverlay
              snapshot={activeSnapshot}
              me={onlineMe}
              onSetSleepState={dispatchSleepState}
              onToggleReady={() => dispatchReady(!onlineMe.ready)}
            />
          ) : null}

          {tutorialActive ? (
            <TutorialCoachOverlay
              stepIndex={tutorial.stepIndex}
              stepCompleted={tutorial.stepCompleted}
              actCompleted={tutorial.actCompleted}
              completedChecklistIds={tutorial.completedChecklistIds}
              visitedShops={tutorial.visitedShops}
              activeEndgamePreviewDay={tutorial.activeEndgamePreviewDay}
              onSelectStep={(idx) => {
                tutorial.goToStep(idx);
                setCenterSignal((c) => c + 1);
              }}
              onPrevStep={() => {
                tutorial.prevStep();
                setCenterSignal((c) => c + 1);
              }}
              onNextStep={() => {
                tutorial.nextStep();
                setCenterSignal((c) => c + 1);
              }}
              onStartNextAct={() => {
                tutorial.startNextAct();
                setCenterSignal((c) => c + 1);
              }}
              onReplayCurrentAct={() => {
                tutorial.replayCurrentAct();
                setCenterSignal((c) => c + 1);
              }}
              onReturnToTutorialMenu={handleReturnToTutorialMenu}
              onSimulateDeathstruck={tutorial.simulateDeathstruckHit}
              onTeleportAndOpenShop={(shopType) => {
                tutorial.teleportToShop(shopType);
                setActiveShopType(shopType);
                setCenterSignal((c) => c + 1);
              }}
              onOpenContracts={() => {
                tutorial.teleportToShop("CHURCH");
                setContractsModalOpen(true);
                setCenterSignal((c) => c + 1);
              }}
              onPreviewEndgame={(day) => {
                tutorial.previewEndgameDay(day);
                setCenterSignal((c) => c + 1);
              }}
              onCompleteTutorial={handleCompleteTutorial}
              onExitTutorial={handleExitTutorial}
            />
          ) : null}

          {(() => {
            const currentTutorialStep = TUTORIAL_STEPS[tutorial.stepIndex];
            const nextChecklistItem =
              currentTutorialStep?.clickChecklist.find(
                (item) => !tutorial.completedChecklistIds.includes(item.id),
              ) ?? null;
            const activeHudTarget =
              tutorialActive && !tutorial.actCompleted
                ? (nextChecklistItem?.hudTarget ?? currentTutorialStep?.hudTargets[0] ?? null)
                : null;
            const activeHudLabel =
              nextChecklistItem?.actionHint ?? currentTutorialStep?.focusHint;
            return (
              <TutorialSpotlightOverlay
                active={tutorialActive && !tutorial.actCompleted}
                targetId={activeHudTarget}
                label={activeHudLabel}
                secondaryTargetIds={currentTutorialStep?.hudTargets}
              />
            );
          })()}
      </div>

      <LobbyOverlay
        isOpen={!tutorialActive && (lobbyOpen || !canViewGameWorld)}
        onClose={() => {
          if (canViewGameWorld) setLobbyOpen(false);
        }}
        initialSection={mainMenuInitialSection}
        sectionRequestNonce={mainMenuSectionNonce}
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
        onDisconnect={() => {
          room.disconnect(true);
          setLobbyOpen(true);
        }}
        onSelectLoadout={room.sendLoadout}
        onStartMatch={room.sendStartMatch}
        onCancelMatchCountdown={room.sendCancelMatchCountdown}
        onUpdateLobbyProfile={room.sendUpdateLobbyProfile}
        onSetLobbyReady={room.sendSetLobbyReady}
        onSetRoomVisibility={room.sendSetRoomVisibility}
        onClientIntroReady={room.sendClientIntroReady}
        onDebugFillLobbyBots={DEBUG_ENABLED ? room.sendDebugFillLobbyBots : undefined}
        onSettingsChange={(nextSettings: UserSettings) => {
          setUserSettings(nextSettings);
        }}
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
          roomSnapshot={activeSnapshot}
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
          onDebugConfigureDummy={room.sendDebugConfigureDummy}
          onDebugSetDummyAction={room.sendDebugSetDummyAction}
          onDebugSpawnEnemyBounded={room.sendDebugSpawnEnemyBounded}
          onDebugInspectEnemyView={room.sendDebugInspectEnemyView}
          onDebugForceDawn={room.sendDebugForceDawn}
          onDebugAddEnemyNotebook={room.sendDebugAddEnemyNotebook}
          onDebugSimulateTetherOut={room.sendDebugSimulateTetherOut}
          onDebugTestDeathstruck={room.sendDebugTestDeathstruck}
          onDebugResetDeathstruck={room.sendDebugResetDeathstruck}
          showNpcRouteOverlay={showNpcRouteOverlay}
          onToggleNpcRouteOverlay={setShowNpcRouteOverlay}
          onInspectNpcRoute={room.sendDebugInspectNpcRoute}
          onFastForwardNpcs={room.sendDebugFastForwardNpcs}
          onSpawnNpcCluster={(count) => room.sendDebugSpawnNpcCluster(count ?? 5)}
          onReturnToMainMenu={() => setForceMainMenuOpen(true)}
          onResetSavedSettings={() => {
            const defaults = resetUserSettings();
            setUserSettings(defaults);
          }}
          onPreviewLobbyState={(mode) => setDebugLobbyPreviewMode(mode)}
          onForceAllReady={room.sendDebugForceAllReady}
          onSkipOrReplayIntro={room.sendDebugSkipOrReplayIntro}
          wsMetrics={room.wsMetrics}
          debugMultiTabBypass={activeSnapshot?.debugMultiTabBypass}
          onDebugSetMultiTabBypass={room.debugSetMultiTabBypass}
          onDebugJumpDay={room.debugJumpDay}
          visualsUx={{
            lightingPreviewMode,
            onChangeLightingPreviewMode: setLightingPreviewMode,
            debugRigPoseOverride,
            onChangeDebugRigPoseOverride: setDebugRigPoseOverride,
            graphicsQuality: userSettings.graphicsQuality,
            onChangeGraphicsQuality: (q) => {
              const next = { ...userSettings, graphicsQuality: q };
              setUserSettings(next);
              saveUserSettings(next);
            },
            perfStats,
            turnReplaySummary: activeSnapshot?.turnReplay
              ? {
                  turnNumber: activeSnapshot.turnReplay.turnNumber,
                  moveCount: activeSnapshot.turnReplay.moveTracks.length,
                  cueCount: activeSnapshot.turnReplay.actionCues.length,
                }
              : null,
            debugReplaySpeedMult,
            onChangeDebugReplaySpeedMult: setDebugReplaySpeedMult,
            onReplayLastTurn: () => setDebugReplaySignal((n) => n + 1),
            onJumpLandmark: handleJumpLandmark,
            onOpenSpriteShowcase: (tab) => setSpriteShowcaseState({ open: true, tab }),
            onTriggerBoutiqueSwap: () => {
              setBoutiqueSwapTrigger((n) => n + 1);
              handleTriggerDebugVfx("disguise_swap");
            },
            onOpenSkillIconAtlas: () => setSkillIconAtlasOpen(true),
            onTriggerVfx: handleTriggerDebugVfx,
            onTriggerPopup: handleTriggerDebugPopup,
            onOpenUiScreen: handleOpenUiScreen,
            onSimulatePhaseBanner: () => {
              playSfxCue("phase_banner");
              setDebugSimulatedTurnLog({
                turnNumber: (activeSnapshot?.turnNumber ?? 1) + 1,
                day: activeSnapshot?.day ?? 1,
                turnInDay: activeSnapshot?.turnInDay ?? 1,
                dayPhase: activeDayPhase,
                clockText: activeSnapshot?.clockText ?? "Day 1 · 12:00",
                trigger: "DEBUG_FORCE",
                resolvedAt: Date.now(),
                phases: [
                  {
                    phase: 1,
                    phaseName: "Phase 1: Reactions & Command Seals",
                    summary: "Tactical Teleport resolved",
                    details: ["Command Seal: Tactical Teleport resolved."],
                  },
                  {
                    phase: 2,
                    phaseName: "Phase 2: Buffs, Utility & Stamina",
                    summary: "Mana Transfer completed",
                    details: ["Mana Transfer (+30 Mana) completed."],
                  },
                  {
                    phase: 3,
                    phaseName: "Phase 3: Simultaneous Movement",
                    summary: "Saber advanced 4 tiles",
                    details: ["Saber advanced 4 tiles toward Sector 1."],
                  },
                  {
                    phase: 4,
                    phaseName: "Phase 4: Combat & Noble Phantasms",
                    summary: "Excalibur dealt 240 damage",
                    details: ["Excalibur dealt 240 damage!"],
                  },
                ],
              });
            },
            onSimulateWatchedAlert: () => {
              playSfxCue("alert_watched");
              setUxToasts((prev) => [
                ...prev.slice(-4),
                {
                  id: `dbg-watched-${Date.now()}`,
                  title: "Counter-Intel",
                  message: "You are being watched.",
                  variant: "COUNTER_INTEL",
                },
              ]);
            },
            onSimulateInvalidTarget: () => {
              playSfxCue("invalid_target");
              setUxToasts((prev) => [
                ...prev.slice(-4),
                {
                  id: `dbg-invalid-${Date.now()}`,
                  title: "Invalid Target",
                  message: "Target is out of range or blocked by Line of Sight.",
                  variant: "INVALID_TARGET",
                },
              ]);
            },
            onTestSfxChime: () => {
              playSfxCue("spell_cast");
            },
            showHudSafeArea,
            onToggleHudSafeArea: setShowHudSafeArea,
            onLaunchInteractiveTutorial: () => {
              setDevOpen(false);
              handleStartInteractiveTutorial(0);
            },
            onResetTutorialFlag: () => {
              resetTutorialCompleted();
              setTutorialCompletedFlag(false);
            },
            debugMusicOverride,
            onChangeDebugMusicOverride: setDebugMusicOverride,
          }}
        />
      ) : null}

      {DEBUG_ENABLED ? (
        <>
          <HudSafeAreaOverlay
            enabled={showHudSafeArea}
            onClose={() => setShowHudSafeArea(false)}
          />
          <SkillIconAtlasModal
            isOpen={skillIconAtlasOpen}
            onClose={() => setSkillIconAtlasOpen(false)}
          />
          <SpriteShowcaseModal
            isOpen={spriteShowcaseState.open}
            initialTab={spriteShowcaseState.tab}
            onClose={() => setSpriteShowcaseState((s) => ({ ...s, open: false }))}
          />
        </>
      ) : null}

      {DEBUG_ENABLED && forceMainMenuOpen ? (
        <MainMenuOverlay
          isOpen={true}
          onClose={() => setForceMainMenuOpen(false)}
          status={room.status}
          lastError={room.lastError}
          onClearError={room.clearError}
          recentSessions={room.recentSessions}
          onRemoveRecentSession={room.removeRecentSession}
          initialMasterId={selectedMasterId}
          initialServantId={selectedServantId}
          initialSection={mainMenuInitialSection}
          sectionRequestNonce={mainMenuSectionNonce}
          onConnect={(opts) => {
            setForceMainMenuOpen(false);
            room.connect(opts);
          }}
          onSettingsChange={(nextSettings: UserSettings) => {
            setUserSettings(nextSettings);
          }}
          onStartInteractiveTutorial={handleStartInteractiveTutorial}
          tutorialCompleted={tutorialCompletedFlag}
        />
      ) : null}

      {DEBUG_ENABLED && debugLobbyPreviewMode ? (
        (() => {
          const allMasters = FATE_ZERO_MASTERS;
          const slotCount = debugLobbyPreviewMode === "full7" ? 7 : 3;
          const selfIndex = debugLobbyPreviewMode === "guest" ? 1 : 0;
          const hostId = "preview-p1";
          const selfId = `preview-p${selfIndex + 1}`;
          const previewSlots = Array.from({ length: slotCount }, (_, idx) => {
            const m = allMasters[idx % allMasters.length];
            const isHostSlot = idx === 0;
            const isSelfSlot = idx === selfIndex;
            const isBotSlot = debugLobbyPreviewMode === "full7" && idx >= 2;
            return {
              slotIndex: idx + 1,
              playerId: `preview-p${idx + 1}`,
              displayName: isHostSlot
                ? "Kiritsugu (Host)"
                : isSelfSlot
                  ? "Waver (Guest)"
                  : isBotSlot
                    ? `Bot Master ${idx + 1}`
                    : `Master ${idx + 1}`,
              masterId: m.id,
              ready: debugLobbyPreviewMode === "full7" ? true : idx === 0,
              isHost: isHostSlot,
              isSelf: isSelfSlot,
              connected: true,
              isBot: isBotSlot,
            };
          });
          const previewSnapshot = {
            roomCode: "PRVW",
            roomName: `Preview · ${debugLobbyPreviewMode.toUpperCase()}`,
            isPublic: true,
            status: "LOBBY",
            hostPlayerId: hostId,
            players: previewSlots.map((s) => ({
              playerId: s.playerId,
              displayName: s.displayName,
              masterId: s.masterId,
              servantId: FATE_ZERO_SERVANTS[0].id,
              lobbyReady: s.ready,
              connected: s.connected,
              isBot: s.isBot,
            })),
            lobbySlots: previewSlots,
          } as unknown as RoomSnapshot;
          return (
            <div className="fixed inset-0 z-[70]">
              <div className="fixed top-2 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-3 rounded-full border border-amber-400/60 bg-[#121622]/95 px-4 py-1.5 text-xs shadow-2xl">
                <span className="font-bold uppercase tracking-wider text-amber-300">
                  Debug Lobby Preview: {debugLobbyPreviewMode}
                </span>
                <button
                  type="button"
                  onClick={() => setDebugLobbyPreviewMode(null)}
                  className="rounded-full border border-red-400/50 bg-red-500/20 px-2.5 py-0.5 font-bold text-red-200 hover:bg-red-500/35"
                >
                  Close Preview
                </button>
              </div>
              <WaitingRoomOverlay
                isOpen={true}
                onClose={() => setDebugLobbyPreviewMode(null)}
                snapshot={previewSnapshot}
                playerId={selfId}
                reconnectToken="debug-preview-token"
                onDisconnect={() => setDebugLobbyPreviewMode(null)}
                onStartMatch={() => {}}
              />
            </div>
          );
        })()
      ) : null}
    </div>
  );
}
export default App;
