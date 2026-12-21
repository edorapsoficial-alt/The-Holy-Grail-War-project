import type {
  ActionSlot,
  BugInjectionTrap,
  DayPhase,
  DaytimeAlertMarker,
  DebugGmEntity,
  DebugNpcRouteOverlay,
  GridCoord,
  GroundLootDrop,
  HeightLayer,
  InsectPlagueZone,
  IonioiArenaRecord,
  MercurySensorRecord,
  OpenDoorState,
  ProfaneRitualZone,
  QueuedCombatAction,
  ScorchedGroundZone,
  SectorMapData,
  SenseMagicPulseRecord,
  ServantClass,
  ServantVisualState,
  ShopType,
  SkillExecutionSpec,
  SmokeCloudRecord,
  SpySwarmRecord,
  SummonedUnitRecord,
  VisibleBoundedField,
  VisibleCivilianEntity,
  VisibleFootprintMark,
  VisibleServantEntity,
  VisibleSummonedUnit,
} from "@hgw/shared";

export interface TargetingPreviewOverlay {
  actor: "MASTER" | "SERVANT" | "SUMMON";
  slot: ActionSlot;
  actorPos: GridCoord;
  range: number;
  aoeRadius: number;
  lineWidth: number;
  targetType: string;
  label: string;
  targetLayer?: HeightLayer;
  leapKind?: "ARTORIA" | "CHARIOT_FLIGHT";
  allowShopTarget?: boolean;
  isSelfClick?: boolean;
  isBodySwap?: boolean;
  isGiantHorrorSpawn?: boolean;
}

export interface QueuedCombatMarker {
  actorPos: GridCoord;
  range: number;
  spec: SkillExecutionSpec;
  action: QueuedCombatAction;
}

export interface MapUnitRenderInfo {
  pos: GridCoord;
  label: string;
  bodyColor: number;
  ringColor: number;
  appearanceId?: string;
  hideLabel?: boolean;
  sprintedLastTurn?: boolean;
  highlightedMasterName?: string;
  dossierName?: string;
  sensorDetected?: boolean;
  plagueRevealed?: boolean;
  hp?: number;
  hpMax?: number;
  shield?: number;
  isAsleep?: boolean;
  isEliminated?: boolean;
  isShopkeeper?: boolean;
  shopkeeperOf?: ShopType;
  job?: string;
  gmTag?: {
    kind: "PLAYER" | "NPC";
    text: string;
  };
}

export type LightingPreviewMode = "AUTO" | "DAY" | "SUNSET" | "NIGHT" | "INTERIORS";

export interface IsoMapCanvasProps {
  map: SectorMapData;
  activeUnit: MapUnitRenderInfo;
  otherUnits: MapUnitRenderInfo[];
  ownServant?: {
    pos: GridCoord;
    servantClass: ServantClass;
    trueName: string;
    servantId?: string;
    hp?: number;
    hpMax?: number;
    shield?: number;
    invisibleAir?: boolean;
    invisibleAirActive?: boolean;
    goldenArmor?: boolean;
    spiritForm?: boolean;
    fogState?: ServantVisualState;
  } | null;
  visibleCivilians?: VisibleCivilianEntity[];
  visibleServants?: VisibleServantEntity[];
  debugGmEntities?: DebugGmEntity[];
  onMoveActiveUnit: (nextPos: GridCoord) => void;
  showGridCoords: boolean;
  xRayBuildings: boolean;
  dimOtherLayers: boolean;
  fogEnabled: boolean;
  showLosOverlay: boolean;
  showChatRadii?: boolean;
  centerSignal: number;
  cameraPanSpeed?: number;
  edgePanning?: boolean;
  wegoActive?: boolean;
  reachableTiles?: Map<string, number>;
  normalMoveLimit?: number;
  plannedPath?: GridCoord[];
  servantPlannedPath?: GridCoord[];
  plannedStairTarget?: GridCoord | null;
  servantPlannedStairTarget?: GridCoord | null;
  onPlanTileClick?: (tile: GridCoord, hitEntityId?: string | null) => void;
  onStepKeyInWego?: (dx: number, dy: number) => void;
  activeControlActor?: "MASTER" | "SERVANT" | "SWARM" | "SUMMON";
  onSelectControlActor?: (actor: "MASTER" | "SERVANT" | "SWARM" | "SUMMON") => void;
  ownSummons?: SummonedUnitRecord[];
  visibleSummons?: VisibleSummonedUnit[];
  selectedSummonId?: string | null;
  onSelectSummon?: (summonId: string) => void;
  ionioiArenas?: IonioiArenaRecord[];
  profaneRitualZones?: ProfaneRitualZone[];
  ownBugTraps?: BugInjectionTrap[];
  targetingPreview?: TargetingPreviewOverlay | null;
  queuedMasterTarget?: QueuedCombatMarker | null;
  queuedServantTarget?: QueuedCombatMarker | null;
  zocTiles?: GridCoord[];
  visibleTraps?: Array<{ id: string; pos: GridCoord; isOwn: boolean }>;
  showTetherRadius?: boolean;
  tetherRange?: number;
  dayPhase?: DayPhase;
  daytimeAlerts?: DaytimeAlertMarker[];
  showDistrictOverlay?: boolean;
  showTransitRoutes?: boolean;
  openDoors?: OpenDoorState[];
  visibleBoundedFields?: VisibleBoundedField[];
  sealedDoorTiles?: GridCoord[];
  showBoundedScanRadius?: boolean;
  smokeClouds?: SmokeCloudRecord[];
  scorchedZones?: ScorchedGroundZone[];
  ownMercurySensors?: MercurySensorRecord[];
  ownSpySwarm?: SpySwarmRecord | null;
  insectPlagueZones?: InsectPlagueZone[];
  domainVisionOrigin?: GridCoord | null;
  extraVisionRadius?: number;
  visibleGroundDrops?: GroundLootDrop[];
  visibleFootprints?: VisibleFootprintMark[];
  senseMagicPulse?: SenseMagicPulseRecord | null;
  showShopTrafficOverlay?: boolean;
  showNpcRouteOverlay?: boolean;
  debugNpcRouteOverlay?: DebugNpcRouteOverlay | null;
  onCombatTargetClick?: (tile: GridCoord, hitEntityId?: string | null) => void;
  lightingPreviewMode?: LightingPreviewMode;
  onRegisterProjector?: (
    projector: ((pos: GridCoord) => { x: number; y: number } | null) | null,
  ) => void;
  boutiqueSwapTrigger?: number;
  onHoverInvalidReason?: (reason: string | null) => void;
  grailSectorId?: number | null;
}
