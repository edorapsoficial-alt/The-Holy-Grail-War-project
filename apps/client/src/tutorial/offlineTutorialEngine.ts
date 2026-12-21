import { useCallback, useEffect, useRef, useState } from "react";
import {
  ALL_HANDCRAFTED_CITIZENS,
  ALL_SHOP_TYPES,
  BOUNDED_FIELD_AURA_RADIUS,
  BOUNDED_FIELD_LEVEL_CONFIG,
  CHURCH_BLESSING_TURNS,
  CHURCH_CONTRACT_REWARD_SEALS,
  CHURCH_CONTRACT_REWARD_YEN,
  CIVILIAN_APPEARANCES,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  INSPECT_BOUNDED_BASE_PTS,
  SHOP_DEFINITIONS,
  STAMINA_REGEN_PER_TURN,
  STANDARD_MANA_TRANSFER_MAX,
  STANDARD_MANA_TRANSFER_MIN,
  TURNS_PER_DAY,
  addConsumableToInventory,
  buildEndgameEscalationForViewer,
  clamp,
  computeMasterDerived,
  computeServantDerived,
  computeSprintStaminaCost,
  createEmptyInventory,
  findShopCounterInteractionTile,
  generatePlayerCoverProfile,
  getCatalogEntry,
  getFootprintTrailColor,
  getItemEffectivePrice,
  getNearbyStairDestination,
  getNearestWalkableTile,
  getPawnSellValue,
  getSectorAt,
  getServantVisualState,
  getShopkeeperCitizen,
  getTurnTimeInfo,
  isPosInsideBuildingInterior,
  isTileWalkable,
  parseChatInput,
  pickGrailSectorId,
  selectBlackMarketMatchStock,
  type BoundedFieldLevel,
  type BuildingDefinition,
  type CivilianProfile,
  type ClientCommandSealNotice,
  type ClientNotebookEntry,
  type ClientPersonalAlert,
  type ClientReactionNotice,
  type ClientTurnReplay,
  type CombatActorKind,
  type ConsumableItemId,
  type DayPhase,
  type GridCoord,
  type InspectedCitizenDossier,
  type MasterDefinition,
  type MobilityGearId,
  type PhaseLogEntry,
  type ProximityChatMessage,
  type PublicMatchSlot,
  type PublishedNewspaperEdition,
  type QueuedCombatAction,
  type RoomPlayerState,
  type RoomSnapshot,
  type SectorMapData,
  type ServantDefinition,
  type ShopCatalogItemId,
  type ShopType,
  type TurnResolutionLog,
  type TurnReplayActionCue,
  type TurnReplayMoveTrack,
  type VisibleBoundedField,
  type VisibleChurchContract,
  type VisibleCivilianEntity,
  type VisibleFootprintMark,
  type VisibleServantEntity,
  type WeaponItemId,
} from "@hgw/shared";
import {
  TUTORIAL_ACTS,
  TUTORIAL_STEPS,
  getTutorialActForStep,
  isLastStepOfAct,
  markTutorialStepCompleted,
} from "./tutorialSteps.js";
import type {
  TutorialActId,
  TutorialHudTargetId,
  TutorialMapHighlight,
  TutorialMapTargetKind,
} from "./tutorialTypes.js";

const PLAYER_ID = "tutorial-player";
const PLAYER_PUBLIC_ENTITY_ID = "civ-player-0";
const PLAYER_PUBLIC_SERVANT_ID = "srv-player-0";

interface TutorialBotTeam {
  slotIndex: number;
  playerId: string;
  publicEntityId: string;
  publicServantId: string;
  displayName: string;
  masterId: string;
  servantId: string;
  appearanceId: string;
  pos: GridCoord;
  lastMoveDistance: number;
  sprintedLastTurn: boolean;
  hp: number;
  hpMax: number;
  shield: number;
  servantMaterialized: boolean;
  servantPos: GridCoord;
  servantHp: number;
  servantHpMax: number;
  servantShield: number;
  eliminated: boolean;
  coverProfile: CivilianProfile;
}

interface TutorialNpcEntity {
  npcId: string;
  publicEntityId: string;
  appearanceId: string;
  pos: GridCoord;
  lastMoveDistance: number;
  sprintedLastTurn: boolean;
  shopkeeperOf?: ShopType;
  profile: CivilianProfile;
}

interface TutorialRivalBoundedField {
  publicFieldId: string;
  buildingId: string;
  sectorId: number;
  ownerSlotIndex: number;
  level: BoundedFieldLevel;
  hp: number;
  hpMax: number;
  breachedBySelf: boolean;
}

interface TutorialNotebookRecord {
  masterPts: number;
  servantPts: number;
  basePts: number;
  servantIdentified: boolean;
  identifyAttemptedThisTurn: boolean;
}

export interface OfflineTutorialState {
  snapshot: RoomSnapshot;
  stepIndex: number;
  stepCompleted: boolean;
  activeActId: TutorialActId;
  actCompleted: boolean;
  completedChecklistIds: string[];
  activeMapHighlight: TutorialMapHighlight | null;
  visitedShops: ShopType[];
  activeEndgamePreviewDay: 10 | 12 | 14 | null;
  chatMessages: ProximityChatMessage[];
  boutiqueFlashAt: number | null;
}

const WEAPON_IDS = new Set<string>([
  "TACTICAL_PISTOL",
  "SNIPER_RIFLE",
  "RUNIC_DAGGER",
  "SAWED_OFF_SHOTGUN",
  "SUPPRESSED_PISTOL",
  "ANTI_MATERIEL_RIFLE",
  "TRANQUILIZER_RIFLE",
  "SHOCK_BATON",
]);

const CONSUMABLE_IDS = new Set<string>([
  "TAKEOUT_SNACK",
  "ARCANE_MINE",
  "SMOKE_GRENADE",
  "ARCANE_ALARM",
  "MANA_JEWEL",
  "FRAG_GRENADE",
  "FLASHBANG_GRENADE",
  "EMP_JAMMER",
  "BREACHING_CHARGE",
  "ADRENALINE_SYRINGE",
  "COMBAT_MEDKIT",
  "KEVLAR_VEST",
  "MYSTIC_AEGIS_CHARM",
  "SERVANT_ETHER_VIAL",
  "OVERCLOCK_ELIXIR",
  "OPTICAL_CLOAK",
  "VENOM_CALTROPS",
  "THERMAL_GOGGLES",
  "DECOY_BEACON",
  "ENERGY_DRINK",
]);

const MOBILITY_IDS = new Set<string>(["SKATEBOARD", "INLINE_SKATES", "ROAD_BICYCLE"]);

function findMasterDef(id: string): MasterDefinition {
  return FATE_ZERO_MASTERS.find((m) => m.id === id) ?? FATE_ZERO_MASTERS[0]!;
}

function findServantDef(id: string): ServantDefinition {
  return FATE_ZERO_SERVANTS.find((s) => s.id === id) ?? FATE_ZERO_SERVANTS[0]!;
}

function findWalkableNear(
  map: SectorMapData,
  anchor: GridCoord,
  dx = 0,
  dy = 0,
): GridCoord {
  return getNearestWalkableTile(
    map,
    { x: anchor.x + dx, y: anchor.y + dy, z: anchor.z },
    12,
  );
}

function findWalkableInsideBuilding(
  map: SectorMapData,
  building: BuildingDefinition,
): GridCoord | null {
  for (let ty = building.y + 1; ty < building.y + building.height - 1; ty++) {
    for (let tx = building.x + 1; tx < building.x + building.width - 1; tx++) {
      const cand: GridCoord = { x: tx, y: ty, z: 0 };
      if (isPosInsideBuildingInterior(map, building, cand) && isTileWalkable(map, tx, ty, 0)) {
        return cand;
      }
    }
  }
  return null;
}

function findWalkableOutsideBuilding(
  map: SectorMapData,
  building: BuildingDefinition,
): GridCoord {
  const door = building.doors[0];
  if (door) {
    const candidates: GridCoord[] = [
      { x: door.x, y: door.y + 1, z: 0 },
      { x: door.x, y: door.y - 1, z: 0 },
      { x: door.x + 1, y: door.y, z: 0 },
      { x: door.x - 1, y: door.y, z: 0 },
    ];
    for (const c of candidates) {
      if (!isPosInsideBuildingInterior(map, building, c) && isTileWalkable(map, c.x, c.y, 0)) {
        return c;
      }
    }
  }
  return getNearestWalkableTile(
    map,
    { x: building.x - 1, y: building.y + Math.floor(building.height / 2), z: 0 },
    10,
  );
}

function pickSectorAnchor(map: SectorMapData, sectorId: number): GridCoord {
  const sector = map.sectors?.find((s) => s.id === sectorId);
  if (sector) {
    return getNearestWalkableTile(map, sector.centerPoint, 12);
  }
  return getNearestWalkableTile(map, map.spawnPoint, 12);
}

/**
 * Self-contained 100% offline scripted tutorial engine for the Fuyuki Field Manual.
 * Produces authentic `RoomSnapshot` objects and resolves WEGO turns locally without a server.
 */
export class OfflineTutorialEngine {
  private map: SectorMapData;
  private stepIndex = 0;
  private stepCompleted = false;
  private activeActId: TutorialActId = 1;
  private actCompleted = false;
  private completedChecklistIds: string[] = [];
  private visitedShops: ShopType[] = [];
  private activeEndgamePreviewDay: 10 | 12 | 14 | null = null;
  private boutiqueFlashAt: number | null = null;

  private turnNumber = 4;
  private day = 1;
  private turnInDay = 4;
  private grailSectorId: number;
  private blackMarketStock: ShopCatalogItemId[];
  private boutiqueDisguiseCount = 0;

  private player!: RoomPlayerState;
  private bots: TutorialBotTeam[] = [];
  private npcs: TutorialNpcEntity[] = [];
  private notebookBySlot = new Map<number, TutorialNotebookRecord>();
  private inspectedDossiers: InspectedCitizenDossier[] = [];
  private rivalBoundedField: TutorialRivalBoundedField | null = null;
  private ownBoundedField: TutorialRivalBoundedField | null = null;
  private churchContracts: VisibleChurchContract[] = [];
  private newspapers: PublishedNewspaperEdition[] = [];
  private visibleFootprints: VisibleFootprintMark[] = [];
  private footprintsVisionActive = false;
  private personalAlerts: ClientPersonalAlert[] = [];
  private reactionNotices: ClientReactionNotice[] = [];
  private commandSealNotices: ClientCommandSealNotice[] = [];
  private chatMessages: ProximityChatMessage[] = [];
  private lastTurnLog: TurnResolutionLog | null = null;
  private lastTurnReplay: ClientTurnReplay | null = null;

  private alertSeq = 1;
  private listeners = new Set<() => void>();

  constructor(map: SectorMapData) {
    this.map = map;
    this.grailSectorId = pickGrailSectorId(map.presetSeed ?? "TUTORIAL_SEED");
    this.blackMarketStock = selectBlackMarketMatchStock(() => 0.42);
    this.initializeWorld();
    this.setupStepScene(0);
  }

  private initializeWorld(): void {
    const kiritsugu = findMasterDef("kiritsugu");
    const artoria = findServantDef("artoria");
    const mDerived = computeMasterDerived(kiritsugu.stats);
    const sDerived = computeServantDerived(artoria.stats, {
      mov: artoria.mov,
      range: artoria.range,
      tetherRange: artoria.tetherRange,
    });
    const s1Anchor = pickSectorAnchor(this.map, 1);

    const coverProfile = generatePlayerCoverProfile({
      rng: () => 0.25,
    });
    coverProfile.appearanceId = CIVILIAN_APPEARANCES[0]!.id;

    const inventory = createEmptyInventory();
    addConsumableToInventory(inventory, "TAKEOUT_SNACK", 1);
    addConsumableToInventory(inventory, "SMOKE_GRENADE", 1);
    addConsumableToInventory(inventory, "MANA_JEWEL", 1);

    this.player = {
      playerId: PLAYER_ID,
      publicEntityId: PLAYER_PUBLIC_ENTITY_ID,
      publicServantId: PLAYER_PUBLIC_SERVANT_ID,
      appearanceId: CIVILIAN_APPEARANCES[0]!.id,
      displayName: "You (Kiritsugu)",
      masterId: kiritsugu.id,
      servantId: artoria.id,
      pos: s1Anchor,
      servantMaterialized: false,
      servantPos: findWalkableNear(this.map, s1Anchor, 1, 0),
      connected: true,
      stamina: mDerived.staminaMax,
      staminaMax: mDerived.staminaMax,
      hp: mDerived.hpMax,
      hpMax: mDerived.hpMax,
      mana: mDerived.manaMax,
      manaMax: mDerived.manaMax,
      shield: 0,
      servantHp: sDerived.hpMax,
      servantHpMax: sDerived.hpMax,
      servantMana: sDerived.manaMax,
      servantManaMax: sDerived.manaMax,
      servantShield: 0,
      invisibleAirActive: true,
      masterCooldowns: {},
      servantCooldowns: {},
      masterStatuses: [],
      servantStatuses: [],
      ammo: {
        originBullets: 4,
        c4Charges: 2,
        blackKeys: 0,
        pistolAmmo: 8,
        sniperAmmo: 3,
      },
      inventory,
      boutiqueDisguiseUsed: false,
      boundedFieldKits: { lv2: 1, lv3: 0, lv4: 0 },
      boundedRebuildCooldownTurns: 0,
      commandSeals: 3,
      deathstruckTokens: 3,
      deathstruckUsedDay: null,
      isSleeping: false,
      sleepHealServant: false,
      campingTurns: 0,
      wokenByAlarm: false,
      combatCooldownTurns: 0,
      eliminated: false,
      movementMode: "EXPLORATION",
      ready: false,
      hasPlannedMove: false,
      lastMoveDistance: 0,
      sprintedLastTurn: false,
      pendingMovePath: [],
      pendingSprint: false,
      pendingStairTarget: null,
      pendingTransit: null,
      pendingServantMovePath: [],
      pendingServantStairTarget: null,
      investigationStreak: 0,
      turnsSinceInvestigation: 0,
      investigateLifeFailedDayByEntity: {},
      masterZocAttempts: 0,
      servantZocAttempts: 0,
      yen: 2500,
      daytimeOffenses: 0,
      pendingMasterAction: null,
      pendingServantAction: null,
      civilianProfile: coverProfile,
    };

    const botConfigs: Array<{
      slotIndex: number;
      masterId: string;
      servantId: string;
      sectorId: number;
      appearanceIdx: number;
    }> = [
      { slotIndex: 1, masterId: "tokiomi", servantId: "gilgamesh", sectorId: 1, appearanceIdx: 1 },
      { slotIndex: 2, masterId: "kirei", servantId: "hassan", sectorId: 6, appearanceIdx: 3 },
      { slotIndex: 3, masterId: "waver", servantId: "iskandar", sectorId: 2, appearanceIdx: 5 },
    ];

    this.bots = botConfigs.map((cfg) => {
      const mDef = findMasterDef(cfg.masterId);
      const sDef = findServantDef(cfg.servantId);
      const md = computeMasterDerived(mDef.stats);
      const sd = computeServantDerived(sDef.stats, {
        mov: sDef.mov,
        range: sDef.range,
        tetherRange: sDef.tetherRange,
      });
      const anchor = pickSectorAnchor(this.map, cfg.sectorId);
      const appId = CIVILIAN_APPEARANCES[cfg.appearanceIdx]?.id ?? CIVILIAN_APPEARANCES[1]!.id;
      const profile = generatePlayerCoverProfile({ rng: () => 0.1 * cfg.slotIndex });
      profile.appearanceId = appId;
      return {
        slotIndex: cfg.slotIndex,
        playerId: `tutorial-bot-${cfg.slotIndex}`,
        publicEntityId: `civ-bot-${cfg.slotIndex}`,
        publicServantId: `srv-bot-${cfg.slotIndex}`,
        displayName: mDef.canonName,
        masterId: mDef.id,
        servantId: sDef.id,
        appearanceId: appId,
        pos: findWalkableNear(this.map, anchor, cfg.slotIndex, 1),
        lastMoveDistance: 1,
        sprintedLastTurn: false,
        hp: md.hpMax,
        hpMax: md.hpMax,
        shield: 0,
        servantMaterialized: false,
        servantPos: findWalkableNear(this.map, anchor, cfg.slotIndex + 1, 1),
        servantHp: sd.hpMax,
        servantHpMax: sd.hpMax,
        servantShield: 0,
        eliminated: false,
        coverProfile: profile,
      };
    });

    this.notebookBySlot.clear();
    for (const bot of this.bots) {
      this.notebookBySlot.set(bot.slotIndex, {
        masterPts: 0,
        servantPts: 0,
        basePts: 0,
        servantIdentified: false,
        identifyAttemptedThisTurn: false,
      });
    }

    // Build ~36 local civilian NPCs: 9 real Shopkeepers (one in every shop) + 27 district citizens
    const npcs: TutorialNpcEntity[] = [];
    ALL_SHOP_TYPES.forEach((shopType, idx) => {
      const keeper = getShopkeeperCitizen(shopType);
      const tile = findShopCounterInteractionTile(this.map, shopType) ?? pickSectorAnchor(this.map, idx + 1);
      const appId = CIVILIAN_APPEARANCES[(idx + 2) % CIVILIAN_APPEARANCES.length]!.id;
      const sectorName =
        this.map.sectors?.find((s) => s.id === (keeper?.homeSectorId ?? idx + 1))?.name ??
        `Sector ${idx + 1}`;
      npcs.push({
        npcId: keeper?.id ?? `keeper-${shopType.toLowerCase()}`,
        publicEntityId: `npc-keeper-${shopType.toLowerCase()}`,
        appearanceId: appId,
        pos: tile,
        lastMoveDistance: 0,
        sprintedLastTurn: false,
        shopkeeperOf: shopType,
        profile: {
          fullName: keeper?.name ?? `${SHOP_DEFINITIONS[shopType].name} Keeper`,
          age: keeper?.age ?? 34,
          birthplace: keeper?.birthplace ?? "Fuyuki City",
          job: keeper?.job ?? `${SHOP_DEFINITIONS[shopType].name} Shopkeeper`,
          hobby: keeper?.hobby ?? "Inventory bookkeeping",
          homeSectorId: keeper?.homeSectorId ?? idx + 1,
          homeSectorName: sectorName,
          isShopkeeper: true,
          shopkeeperOf: shopType,
          bio: keeper?.bio ?? `Longtime proprietor at ${SHOP_DEFINITIONS[shopType].name}.`,
          routineSummary: "Tends the shop counter during business hours.",
          appearanceId: appId,
        },
      });
    });

    const regularCitizens = ALL_HANDCRAFTED_CITIZENS.filter((c) => !c.shopkeeperOf).slice(0, 27);
    regularCitizens.forEach((cit, idx) => {
      const sectorAnchor = pickSectorAnchor(this.map, cit.homeSectorId);
      const offsetX = ((idx % 5) - 2) * 2;
      const offsetY = (Math.floor(idx / 5) - 2) * 2;
      const pos = findWalkableNear(this.map, sectorAnchor, offsetX, offsetY);
      const appId = CIVILIAN_APPEARANCES[idx % CIVILIAN_APPEARANCES.length]!.id;
      const sectorName =
        this.map.sectors?.find((s) => s.id === cit.homeSectorId)?.name ??
        `Sector ${cit.homeSectorId}`;
      npcs.push({
        npcId: cit.id,
        publicEntityId: `npc-cit-${idx + 1}`,
        appearanceId: appId,
        pos,
        lastMoveDistance: 1,
        sprintedLastTurn: false,
        profile: {
          fullName: cit.name,
          age: cit.age,
          birthplace: cit.birthplace,
          job: cit.job,
          hobby: cit.hobby,
          homeSectorId: cit.homeSectorId,
          homeSectorName: sectorName,
          isShopkeeper: false,
          bio: cit.bio,
          routineSummary: cit.routine[0]?.activity ?? "Strolling through the district.",
          appearanceId: appId,
        },
      });
    });
    this.npcs = npcs;

    this.churchContracts = [
      {
        id: "tutorial-contract-1",
        targetSlotIndex: 2,
        targetLabel: "Slot 2 (Suspected Executor)",
        reason: "CAMPING",
        detailsRevealed: true,
        sectorId: 6,
        sectorName: this.map.sectors?.find((s) => s.id === 6)?.name ?? "Church Hill",
        createdTurn: 3,
        rewardSeals: CHURCH_CONTRACT_REWARD_SEALS,
        rewardYen: CHURCH_CONTRACT_REWARD_YEN,
        isTargetSelf: false,
        acceptedBySelf: false,
        acceptedCount: 0,
        status: "ACTIVE",
      },
    ];

    this.newspapers = [
      {
        editionDay: 1,
        publishedTurn: 1,
        entries: [
          {
            id: "news-tut-1",
            victimName: "Unidentified Transient (Gas Leak Cover)",
            sectorId: 3,
            sectorName: this.map.sectors?.find((s) => s.id === 3)?.name ?? "Industrial District",
            day: 1,
            clockText: "06:00",
            turnNumber: 1,
          },
        ],
      },
    ];

    this.chatMessages = [
      {
        id: "chat-init-1",
        mode: "SPEECH",
        text: "Welcome to Fuyuki City. Stay alert—disguised Masters walk among ordinary citizens.",
        senderLabel: "Fuyuki Resident",
        isSelf: false,
        timestamp: Date.now(),
        clockText: "07:30",
        distanceTiles: 2,
      },
    ];
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private pushAlert(kind: ClientPersonalAlert["kind"], message: string): void {
    this.personalAlerts = [
      {
        id: `tut-alert-${this.alertSeq++}`,
        kind,
        message,
        turnNumber: this.turnNumber,
      },
      ...this.personalAlerts,
    ].slice(0, 10);
  }

  private markCurrentStepCompleted(): void {
    this.stepCompleted = true;
    const step = TUTORIAL_STEPS[this.stepIndex];
    if (step) {
      markTutorialStepCompleted(step.id);
    }
  }

  private completeStepIf(predicate: boolean): void {
    if (predicate) {
      this.markCurrentStepCompleted();
    }
  }

  private markChecklistByTarget(
    hudTarget?: TutorialHudTargetId,
    mapTargetKind?: TutorialMapTargetKind,
  ): void {
    const step = TUTORIAL_STEPS[this.stepIndex];
    if (!step) return;
    for (const item of step.clickChecklist) {
      if (
        (hudTarget && item.hudTarget === hudTarget) ||
        (mapTargetKind && item.mapTargetKind === mapTargetKind)
      ) {
        if (!this.completedChecklistIds.includes(item.id)) {
          this.completedChecklistIds = [...this.completedChecklistIds, item.id];
        }
      }
    }
  }

  public completeChecklistItem(itemId: string): void {
    if (!this.completedChecklistIds.includes(itemId)) {
      this.completedChecklistIds = [...this.completedChecklistIds, itemId];
      this.emit();
    }
  }

  private computeActiveMapHighlight(): TutorialMapHighlight | null {
    const step = TUTORIAL_STEPS[this.stepIndex];
    if (!step?.mapTargetKind) return null;

    switch (step.mapTargetKind) {
      case "MOVE_TILE": {
        const pos = findWalkableNear(this.map, this.player.pos, 2, 0);
        return { pos, label: "Move Here", color: "#38bdf8" };
      }
      case "STAIRS": {
        const nearby = getNearbyStairDestination(
          this.map,
          this.player.pos.x,
          this.player.pos.y,
          this.player.pos.z,
        );
        const stairPos =
          nearby?.from ??
          this.map.stairs.find((st) => st.from.z === this.player.pos.z)?.from ??
          this.map.stairs[0]?.from;
        if (!stairPos) return null;
        return { pos: { ...stairPos }, label: "Stairs [E]", color: "#fbbf24" };
      }
      case "NPC_SUSPECT": {
        const suspect = this.bots[0]?.pos ?? this.npcs[0]?.pos;
        if (!suspect) return null;
        return { pos: { ...suspect }, label: "Suspect", color: "#f59e0b" };
      }
      case "ENEMY_TARGET": {
        const bot = this.bots[1] ?? this.bots[0];
        if (!bot) return null;
        const pos = bot.servantMaterialized ? bot.servantPos : bot.pos;
        return { pos: { ...pos }, label: "Enemy Target", color: "#ef4444" };
      }
      case "BOUNDED_BUILDING": {
        if (this.rivalBoundedField) {
          const bld = this.map.buildings.find((b) => b.id === this.rivalBoundedField!.buildingId);
          if (bld) {
            const pos = findWalkableOutsideBuilding(this.map, bld);
            return { pos, label: "Bounded Field", color: "#a855f7" };
          }
        }
        return { pos: findWalkableNear(this.map, this.player.pos, 1, 0), label: "Bounded Field", color: "#a855f7" };
      }
      case "SHOP_COUNTER": {
        const shopType = step.requiredShops?.[0] ?? "DINER";
        const tile = findShopCounterInteractionTile(this.map, shopType);
        if (!tile) return null;
        return { pos: { ...tile }, label: "Shop Counter", color: "#10b981" };
      }
    }
  }

  public getState(): OfflineTutorialState {
    return {
      snapshot: this.getSnapshot(),
      stepIndex: this.stepIndex,
      stepCompleted: this.stepCompleted,
      activeActId: this.activeActId,
      actCompleted: this.actCompleted,
      completedChecklistIds: [...this.completedChecklistIds],
      activeMapHighlight: this.computeActiveMapHighlight(),
      visitedShops: [...this.visitedShops],
      activeEndgamePreviewDay: this.activeEndgamePreviewDay,
      chatMessages: [...this.chatMessages],
      boutiqueFlashAt: this.boutiqueFlashAt,
    };
  }

  public getSnapshot(): RoomSnapshot {
    const timeInfo = getTurnTimeInfo(this.turnInDay);
    const playerPos = this.player.pos;

    const visibleCivilians: VisibleCivilianEntity[] = [];
    for (const npc of this.npcs) {
      visibleCivilians.push({
        publicEntityId: npc.publicEntityId,
        appearanceId: npc.appearanceId,
        pos: npc.pos,
        lastMoveDistance: npc.lastMoveDistance,
        sprintedLastTurn: npc.sprintedLastTurn,
        dossierName: this.inspectedDossiers.some((d) => d.publicEntityId === npc.publicEntityId)
          ? npc.profile.fullName
          : undefined,
      });
    }

    for (const bot of this.bots) {
      if (bot.eliminated) continue;
      const nb = this.notebookBySlot.get(bot.slotIndex);
      const masterPts = nb?.masterPts ?? 0;
      visibleCivilians.push({
        publicEntityId: bot.publicEntityId,
        appearanceId: bot.appearanceId,
        pos: bot.pos,
        lastMoveDistance: bot.lastMoveDistance,
        sprintedLastTurn: bot.sprintedLastTurn,
        highlightedMasterName: masterPts >= 1000 ? bot.displayName : undefined,
        revealedBasicRange: masterPts >= 500 ? 1 : undefined,
        dossierName: this.inspectedDossiers.some((d) => d.publicEntityId === bot.publicEntityId)
          ? bot.coverProfile.fullName
          : undefined,
        hp: masterPts >= 500 ? bot.hp : undefined,
        hpMax: masterPts >= 500 ? bot.hpMax : undefined,
        shield: masterPts >= 500 ? bot.shield : undefined,
      });
    }

    const visibleServants: VisibleServantEntity[] = this.bots
      .filter((b) => !b.eliminated && b.servantMaterialized)
      .map((bot) => {
        const nb = this.notebookBySlot.get(bot.slotIndex);
        const servantPts = nb?.servantPts ?? 0;
        const visualState = getServantVisualState(servantPts, nb?.servantIdentified ?? false);
        const sDef = findServantDef(bot.servantId);
        return {
          publicServantId: bot.publicServantId,
          visualState,
          pos: bot.servantPos,
          servantClass: visualState !== "HIDDEN" ? sDef.servantClass : undefined,
          servantId: visualState === "REVEALED" ? sDef.id : undefined,
          trueName: visualState === "REVEALED" ? sDef.trueName : undefined,
          revealedBasicRange: servantPts >= 500 ? 1 : undefined,
          hp: servantPts >= 500 ? bot.servantHp : undefined,
          hpMax: servantPts >= 500 ? bot.servantHpMax : undefined,
          shield: servantPts >= 500 ? bot.servantShield : undefined,
        };
      });

    const notebookEntries: ClientNotebookEntry[] = this.bots.map((bot) => {
      const nb = this.notebookBySlot.get(bot.slotIndex) ?? {
        masterPts: 0,
        servantPts: 0,
        basePts: 0,
        servantIdentified: false,
        identifyAttemptedThisTurn: false,
      };
      const mDef = findMasterDef(bot.masterId);
      const sDef = findServantDef(bot.servantId);
      const visualState = getServantVisualState(nb.servantPts, nb.servantIdentified);
      const rbf =
        this.rivalBoundedField && this.rivalBoundedField.ownerSlotIndex === bot.slotIndex
          ? this.rivalBoundedField
          : null;
      return {
        slotIndex: bot.slotIndex,
        masterPts: nb.masterPts,
        servantPts: nb.servantPts,
        basePts: nb.basePts,
        servantVisualState: visualState,
        revealedMasterName: nb.masterPts >= 1000 ? mDef.canonName : undefined,
        revealedMasterArchetype: nb.masterPts >= 500 ? mDef.role : undefined,
        revealedMasterId: nb.masterPts >= 1000 ? mDef.id : undefined,
        masterHighlighted: nb.masterPts >= 1000,
        revealedServantClass: visualState !== "HIDDEN" ? sDef.servantClass : undefined,
        revealedServantId: visualState === "REVEALED" ? sDef.id : undefined,
        revealedServantName: visualState === "REVEALED" ? sDef.trueName : undefined,
        identifyAttemptedThisTurn: nb.identifyAttemptedThisTurn,
        baseRevealed: nb.basePts >= 700,
        baseBreachUnlocked: nb.basePts >= 1000,
        revealedBaseActive: nb.basePts >= 700 && Boolean(rbf),
        revealedBaseLevel: nb.basePts >= 700 && rbf ? rbf.level : undefined,
        revealedBaseHp: nb.basePts >= 700 && rbf ? rbf.hp : undefined,
        revealedBaseHpMax: nb.basePts >= 700 && rbf ? rbf.hpMax : undefined,
        revealedBaseSectorId: nb.basePts >= 700 && rbf ? rbf.sectorId : undefined,
      };
    });

    const visibleBoundedFields: VisibleBoundedField[] = [];
    if (this.ownBoundedField) {
      visibleBoundedFields.push({
        publicFieldId: this.ownBoundedField.publicFieldId,
        buildingId: this.ownBoundedField.buildingId,
        sectorId: this.ownBoundedField.sectorId,
        isOwn: true,
        ownerSlotIndex: 0,
        level: this.ownBoundedField.level,
        hp: this.ownBoundedField.hp,
        hpMax: this.ownBoundedField.hpMax,
        status: "ACTIVE",
        buildTurnsRemaining: 0,
        upgradeTargetLevel: null,
        upgradeTurnsRemaining: 0,
        auraRadius: BOUNDED_FIELD_AURA_RADIUS,
        breachedBySelf: false,
        canSilentBreach: false,
      });
    }
    if (this.rivalBoundedField) {
      const nb = this.notebookBySlot.get(this.rivalBoundedField.ownerSlotIndex);
      if ((nb?.basePts ?? 0) >= 700) {
        visibleBoundedFields.push({
          publicFieldId: this.rivalBoundedField.publicFieldId,
          buildingId: this.rivalBoundedField.buildingId,
          sectorId: this.rivalBoundedField.sectorId,
          isOwn: false,
          ownerSlotIndex: this.rivalBoundedField.ownerSlotIndex,
          level: this.rivalBoundedField.level,
          hp: this.rivalBoundedField.hp,
          hpMax: this.rivalBoundedField.hpMax,
          status: "ACTIVE",
          buildTurnsRemaining: 0,
          upgradeTargetLevel: null,
          upgradeTurnsRemaining: 0,
          auraRadius: BOUNDED_FIELD_AURA_RADIUS,
          breachedBySelf: this.rivalBoundedField.breachedBySelf,
          canSilentBreach: !this.rivalBoundedField.breachedBySelf && (nb?.basePts ?? 0) >= 1000,
          breachTargetInt: 65,
        });
      }
    }

    const matchRoster: PublicMatchSlot[] = [
      {
        slotIndex: 0,
        connected: true,
        ready: this.player.ready,
        isHost: true,
        isSelf: true,
        eliminated: this.player.eliminated,
      },
      ...this.bots.map((b) => ({
        slotIndex: b.slotIndex,
        connected: true,
        ready: true,
        isHost: false,
        isSelf: false,
        eliminated: b.eliminated,
        isDummy: true,
      })),
    ];

    const zocTiles: GridCoord[] = [];
    if (this.player.movementMode === "COMBAT") {
      for (const bot of this.bots) {
        if (bot.eliminated) continue;
        if (bot.pos.z === playerPos.z && Math.hypot(bot.pos.x - playerPos.x, bot.pos.y - playerPos.y) <= 4) {
          zocTiles.push(
            { x: bot.pos.x + 1, y: bot.pos.y, z: bot.pos.z },
            { x: bot.pos.x - 1, y: bot.pos.y, z: bot.pos.z },
            { x: bot.pos.x, y: bot.pos.y + 1, z: bot.pos.z },
            { x: bot.pos.x, y: bot.pos.y - 1, z: bot.pos.z },
          );
        }
      }
    }

    const escalationNotebook = new Map<string, { masterPts: number; servantPts: number; basePts: number; servantIdentified: boolean }>();
    for (const bot of this.bots) {
      const nb = this.notebookBySlot.get(bot.slotIndex);
      if (nb) {
        escalationNotebook.set(bot.playerId, {
          masterPts: nb.masterPts,
          servantPts: nb.servantPts,
          basePts: nb.basePts,
          servantIdentified: nb.servantIdentified,
        });
      }
    }

    const endgameEscalation = buildEndgameEscalationForViewer({
      map: this.map,
      day: this.day,
      dayPhase: timeInfo.phase,
      grailSectorId: this.grailSectorId,
      players: [
        {
          playerId: this.player.playerId,
          slotIndex: 0,
          displayName: this.player.displayName,
          masterTitle: "Kiritsugu Emiya",
          pos: this.player.pos,
          eliminated: this.player.eliminated,
        },
        ...this.bots.map((b) => ({
          playerId: b.playerId,
          slotIndex: b.slotIndex,
          displayName: b.displayName,
          masterTitle: findMasterDef(b.masterId).canonName,
          pos: b.pos,
          eliminated: b.eliminated,
        })),
      ],
      viewerPlayerId: this.player.playerId,
      notebookByTargetId: escalationNotebook,
    });

    return {
      roomCode: "TUTORIAL",
      status: "ACTIVE",
      hostPlayerId: PLAYER_ID,
      players: [
        {
          ...this.player,
          pendingMovePath: [...this.player.pendingMovePath],
          pendingServantMovePath: [...this.player.pendingServantMovePath],
          masterStatuses: [...this.player.masterStatuses],
          servantStatuses: [...this.player.servantStatuses],
          ammo: { ...this.player.ammo },
          boundedFieldKits: { ...this.player.boundedFieldKits },
        },
      ],
      matchRoster,
      visibleCivilians,
      visibleServants,
      notebookEntries,
      visibleTraps: [],
      visibleBoundedFields,
      sealedDoorTiles: [],
      zocTiles,
      sleeping: this.player.isSleeping,
      churchContracts: [...this.churchContracts],
      deterministicRng: "NORMAL",
      deterministicReactionCheck: "NORMAL",
      personalAlerts: [...this.personalAlerts],
      reactionNotices: [...this.reactionNotices],
      commandSealNotices: [...this.commandSealNotices],
      newspapers: [...this.newspapers],
      pendingObituariesCount: 0,
      smokeClouds: [],
      scorchedZones: [],
      ownMercurySensors: [],
      ownSpySwarm: null,
      insectPlagueZones: [],
      trailOfTerrorZones: [],
      visibleGroundDrops: [],
      visibleFootprints: [...this.visibleFootprints],
      footprintsVisionActive: this.footprintsVisionActive,
      boutiqueDisguiseCount: this.boutiqueDisguiseCount,
      blackMarketStock: [...this.blackMarketStock],
      totalNpcCount: this.npcs.length,
      gmHighlightEnabled: false,
      updatedAt: Date.now(),
      turnNumber: this.turnNumber,
      day: this.day,
      turnInDay: timeInfo.turnInDay,
      dayPhase: timeInfo.phase,
      clockText: timeInfo.clockText,
      turnDurationMs: 60000,
      turnEndsAt: null,
      timerPaused: true,
      remainingMsWhenPaused: 60000,
      lastTurnLog: this.lastTurnLog,
      turnReplay: this.lastTurnReplay,
      daytimeAlerts: [],
      victory: null,
      endgameEscalation,
      aliveCount: 1 + this.bots.filter((b) => !b.eliminated).length,
      totalTeams: 4,
      mapPresetSeed: this.map.presetSeed ?? "TUTORIAL_PRESET_A",
      openDoors: [],
      roomName: "Fuyuki Field Manual (Offline Tutorial)",
      isPublic: false,
      matchStarted: true,
      ownCivilianProfile: this.player.civilianProfile,
      inspectedDossiers: [...this.inspectedDossiers],
    };
  }

  // ===========================================================================
  // PLAYER ACTION SETTERS
  // ===========================================================================

  public setMovePath(path: GridCoord[]): void {
    this.player.pendingMovePath = path.map((p) => ({ ...p }));
    this.player.hasPlannedMove = path.length > 0;
    if (path.length > 0) {
      this.markChecklistByTarget(undefined, "MOVE_TILE");
    }
    this.emit();
  }

  public setSprint(enabled: boolean): void {
    this.player.pendingSprint = enabled;
    if (enabled) {
      this.markChecklistByTarget("sprint-btn");
      if (TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "STAIRS_OR_SPRINT") {
        this.markCurrentStepCompleted();
      }
    }
    this.emit();
  }

  public setStairTarget(coord: GridCoord | null): void {
    this.player.pendingStairTarget = coord ? { ...coord } : null;
    if (coord) {
      this.markChecklistByTarget(undefined, "STAIRS");
      if (TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "STAIRS_OR_SPRINT") {
        this.markCurrentStepCompleted();
      }
    }
    this.emit();
  }

  public setServantMovePath(path: GridCoord[]): void {
    this.player.pendingServantMovePath = path.map((p) => ({ ...p }));
    this.emit();
  }

  public setServantMaterialized(mat: boolean): void {
    this.player.servantMaterialized = mat;
    if (mat) {
      this.player.servantPos = findWalkableNear(this.map, this.player.pos, 1, 0);
      this.pushAlert("MANA_UPKEEP", "Artoria Pendragon materialized beside you.");
    } else {
      this.pushAlert("MANA_UPKEEP", "Artoria Pendragon returned to Spirit Form.");
    }
    this.markChecklistByTarget("materialize-btn");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "SERVANT_AND_MANA");
    this.emit();
  }

  public queueManaTransfer(amount: number): void {
    const clamped = clamp(Math.round(amount), STANDARD_MANA_TRANSFER_MIN, STANDARD_MANA_TRANSFER_MAX);
    this.player.pendingMasterAction = {
      actor: "MASTER",
      slot: "MANA_TRANSFER",
      manaTransferAmount: clamped,
    };
    this.pushAlert("MANA_UPKEEP", `Queued Mana Transfer (+${clamped} Mana to Servant).`);
    this.markChecklistByTarget("mana-transfer-btn");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "SERVANT_AND_MANA");
    this.emit();
  }

  public setCombatAction(action: QueuedCombatAction | null, actor?: CombatActorKind): void {
    if (!action) {
      if (!actor || actor === "MASTER") this.player.pendingMasterAction = null;
      if (!actor || actor === "SERVANT") this.player.pendingServantAction = null;
      this.emit();
      return;
    }
    if (action.actor === "SERVANT") {
      this.player.pendingServantAction = { ...action };
    } else {
      this.player.pendingMasterAction = { ...action };
    }
    if (action.targetEntityId) {
      this.markChecklistByTarget(undefined, "ENEMY_TARGET");
    }
    this.markChecklistByTarget("skill-bar");
    this.emit();
  }

  public setInvestigationAction(action: QueuedCombatAction | null): void {
    this.player.pendingMasterAction = action ? { ...action } : null;
    if (action) {
      if (action.slot === "INVESTIGATE_PEOPLE") {
        this.markChecklistByTarget("inv-people-btn", "NPC_SUSPECT");
      } else if (action.slot === "INVESTIGATE_LIFE" || action.slot === "SENSE_MAGIC") {
        this.markChecklistByTarget("inv-life-btn", "NPC_SUSPECT");
        this.markChecklistByTarget("inv-people-btn");
      } else if (action.slot === "SEARCH_FOOTPRINTS") {
        this.markChecklistByTarget("inv-tracks-btn");
      } else if (action.slot === "INSPECT_BOUNDED_FIELD") {
        this.markChecklistByTarget("inv-field-btn", "BOUNDED_BUILDING");
      }
    }
    this.emit();
  }

  public setSleepState(sleeping: boolean, healServant = false): void {
    this.player.isSleeping = sleeping;
    this.player.sleepHealServant = healServant;
    this.pushAlert(
      "SLEEP_WOKE_UP",
      sleeping
        ? "Entered safe Sleep stance. HP & Stamina will recover next turn."
        : "Woke up from Sleep.",
    );
    this.markChecklistByTarget("sleep-controls");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "SEAL_OR_SLEEP");
    this.emit();
  }

  public identifyServant(targetSlotIndex: number): void {
    const nb = this.notebookBySlot.get(targetSlotIndex);
    if (!nb) return;
    nb.servantIdentified = true;
    nb.servantPts = 1000;
    const bot = this.bots.find((b) => b.slotIndex === targetSlotIndex);
    const sDef = bot ? findServantDef(bot.servantId) : null;
    this.pushAlert(
      "IDENTIFY_SERVANT_RESULT",
      `Servant True Name Identified: ${sDef?.trueName ?? "Heroic Spirit"} (${sDef?.servantClass ?? "Unknown"}).`,
    );
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "OPEN_NOTEBOOK");
    this.emit();
  }

  // ===========================================================================
  // TURN RESOLUTION (WEGO 4-PHASE OFFLINE SIMULATOR)
  // ===========================================================================

  public setReady(ready: boolean): void {
    this.player.ready = ready;
    if (ready) {
      this.markChecklistByTarget("ready-btn");
      this.resolveTurnOffline();
    } else {
      this.emit();
    }
  }

  private resolveTurnOffline(): void {
    const prevTurn = this.turnNumber;
    this.turnNumber += 1;
    this.turnInDay += 1;
    if (this.turnInDay > TURNS_PER_DAY) {
      this.turnInDay = 1;
      this.day += 1;
    }
    const timeInfo = getTurnTimeInfo(this.turnInDay);

    const p1Details: string[] = [];
    const p2Details: string[] = [];
    const p3Details: string[] = [];
    const p4Details: string[] = [];

    const mAction = this.player.pendingMasterAction;
    const sAction = this.player.pendingServantAction;

    // Snapshot pre-turn positions for 30-60 FPS End-Turn LOS Animated Replay
    const prevMasterPos: GridCoord = { ...this.player.pos };
    const prevServantPos: GridCoord = { ...this.player.servantPos };
    const prevMasterPath: GridCoord[] = this.player.pendingMovePath.map((c) => ({ ...c }));
    const prevServantPath: GridCoord[] = this.player.pendingServantMovePath.map((c) => ({ ...c }));
    const prevMasterSprint = Boolean(this.player.pendingSprint);
    const prevBotPosById = new Map<string, GridCoord>(
      this.bots.map((b) => [b.publicEntityId, { ...b.pos }]),
    );
    const prevNpcPosById = new Map<string, GridCoord>(
      this.npcs.map((n) => [n.publicEntityId, { ...n.pos }]),
    );
    const replayMoveTracks: TurnReplayMoveTrack[] = [];
    const replayActionCues: TurnReplayActionCue[] = [];

    // --- PHASE 1: Prep, Mana Transfer, Command Seals, Items ---
    if (mAction?.slot === "MANA_TRANSFER") {
      const amt = clamp(
        mAction.manaTransferAmount ?? STANDARD_MANA_TRANSFER_MIN,
        STANDARD_MANA_TRANSFER_MIN,
        STANDARD_MANA_TRANSFER_MAX,
      );
      const paid = Math.min(this.player.mana, amt);
      this.player.mana = Math.max(0, this.player.mana - paid);
      this.player.servantMana = Math.min(this.player.servantManaMax, this.player.servantMana + paid);
      p1Details.push(`Transferred ${paid} Mana from Kiritsugu to Artoria.`);
      this.pushAlert("MANA_UPKEEP", `Mana Transfer complete: +${paid} Servant Mana.`);
      this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "SERVANT_AND_MANA");
    } else if (mAction?.slot === "COMMAND_SEAL_RECHARGE" && this.player.commandSeals > 0) {
      this.player.commandSeals -= 1;
      this.player.servantMana = this.player.servantManaMax;
      this.player.servantHp = this.player.servantHpMax;
      p1Details.push("Spent 1 Command Seal for Emergency Recharge.");
      this.commandSealNotices = [
        {
          id: `seal-${this.turnNumber}`,
          turnNumber: this.turnNumber,
          sealKind: "RECHARGE",
          isSelf: true,
          casterLabel: this.player.displayName,
          effectTitle: "Command Seal: Full Restoration",
          effectSummary: "Artoria's HP & Mana restored to maximum.",
          durationMs: 3500,
        },
      ];
      this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "SEAL_OR_SLEEP");
    } else if (mAction?.slot === "USE_ITEM" && mAction.itemId) {
      p1Details.push(`Used consumable ${mAction.itemId}.`);
      if (mAction.itemId === "MANA_JEWEL") {
        this.player.mana = Math.min(this.player.manaMax, this.player.mana + 120);
      } else if (mAction.itemId === "TAKEOUT_SNACK") {
        this.player.hp = Math.min(this.player.hpMax, this.player.hp + 50);
        this.player.stamina = Math.min(this.player.staminaMax, this.player.stamina + 35);
      }
    }

    if (p1Details.length === 0) {
      p1Details.push("No Phase 1 prep items or seals activated.");
    }

    // --- PHASE 2: Simultaneous Movement ---
    let movedDistance = 0;
    if (this.player.pendingMovePath.length > 0) {
      const dest = this.player.pendingMovePath[this.player.pendingMovePath.length - 1]!;
      if (isTileWalkable(this.map, dest.x, dest.y, dest.z)) {
        movedDistance = this.player.pendingMovePath.length;
        this.player.pos = { ...dest };
        this.player.lastMoveDistance = movedDistance;
        this.player.sprintedLastTurn = this.player.pendingSprint;
        if (this.player.pendingSprint) {
          const sprintCost = computeSprintStaminaCost(movedDistance, this.player.movementMode);
          this.player.stamina = Math.max(0, this.player.stamina - sprintCost);
          this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "STAIRS_OR_SPRINT");
        }
        p2Details.push(
          `Kiritsugu moved ${movedDistance} tile(s) to (${dest.x}, ${dest.y}, L${dest.z}).`,
        );
      }
    }

    if (this.player.pendingStairTarget) {
      const stairLink = getNearbyStairDestination(
        this.map,
        this.player.pos.x,
        this.player.pos.y,
        this.player.pos.z,
      );
      const stairDest = stairLink?.to ?? this.player.pendingStairTarget;
      if (isTileWalkable(this.map, stairDest.x, stairDest.y, stairDest.z)) {
        this.player.pos = { ...stairDest };
        p2Details.push(`Changed height layer via stairs to L${stairDest.z}.`);
        this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "STAIRS_OR_SPRINT");
      }
    }

    if (this.player.servantMaterialized && this.player.pendingServantMovePath.length > 0) {
      const sDest =
        this.player.pendingServantMovePath[this.player.pendingServantMovePath.length - 1]!;
      if (isTileWalkable(this.map, sDest.x, sDest.y, sDest.z)) {
        this.player.servantPos = { ...sDest };
        p2Details.push(`Artoria moved to (${sDest.x}, ${sDest.y}, L${sDest.z}).`);
      }
    }

    // Deterministic bot & NPC ambient stepping
    for (const bot of this.bots) {
      if (bot.eliminated) continue;
      const stepDelta = (this.turnNumber + bot.slotIndex) % 2 === 0 ? 1 : -1;
      const cand: GridCoord = { x: bot.pos.x + stepDelta, y: bot.pos.y, z: bot.pos.z };
      if (isTileWalkable(this.map, cand.x, cand.y, cand.z)) {
        bot.pos = cand;
        bot.lastMoveDistance = 1;
      }
    }
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i]!;
      if (npc.shopkeeperOf) continue; // Shopkeepers stay behind their counter!
      const dx = (this.turnNumber + i) % 2 === 0 ? 1 : -1;
      const cand: GridCoord = { x: npc.pos.x + dx, y: npc.pos.y, z: npc.pos.z };
      if (isTileWalkable(this.map, cand.x, cand.y, cand.z)) {
        npc.pos = cand;
        npc.lastMoveDistance = 1;
      }
    }

    if (p2Details.length === 0) {
      p2Details.push("Master held position; nearby Fuyuki residents continued their routines.");
    }

    // --- PHASE 3: Investigation, Bounded Field Scans & Reactive Checks ---
    if (mAction?.slot === "INVESTIGATE_PEOPLE" || mAction?.slot === "INVESTIGATE_LIFE") {
      const targetBot =
        this.bots.find((b) => b.publicEntityId === mAction.targetEntityId) ?? this.bots[0]!;
      const targetNpc = this.npcs.find((n) => n.publicEntityId === mAction.targetEntityId);
      if (targetNpc) {
        this.recordDossier(targetNpc.publicEntityId, targetNpc.profile, targetNpc.pos);
        p3Details.push(`Investigated ${targetNpc.profile.fullName} (${targetNpc.profile.job}).`);
        this.pushAlert("INVESTIGATION_SUCCESS", `Collected Citizen Dossier: ${targetNpc.profile.fullName}.`);
      } else {
        const nb = this.notebookBySlot.get(targetBot.slotIndex)!;
        const ptsGain = mAction.slot === "INVESTIGATE_LIFE" ? 350 : 250;
        nb.masterPts = Math.min(1000, nb.masterPts + ptsGain);
        nb.servantPts = Math.min(1000, nb.servantPts + 200);
        this.recordDossier(targetBot.publicEntityId, targetBot.coverProfile, targetBot.pos);
        p3Details.push(
          `Investigation on Slot ${targetBot.slotIndex} succeeded (+${ptsGain} Master Intel → ${Math.round(nb.masterPts / 10)}%).`,
        );
        this.pushAlert(
          "INVESTIGATION_SUCCESS",
          `Investigation succeeded! Master Intel now at ${Math.round(nb.masterPts / 10)}%.`,
        );
      }
      this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "INVESTIGATE");
    } else if (mAction?.slot === "SENSE_MAGIC") {
      this.player.mana = Math.max(0, this.player.mana - 10);
      this.player.senseMagicCooldownTurns = 3;
      p3Details.push("Sense Magic pulse emitted (10t radius, 10 Mana, 3t cooldown).");
      this.pushAlert(
        "SENSE_MAGIC_RESULT",
        "Sense Magic detected a magical signature within 10t (2t zone in LOS / 4t out of LOS).",
      );
      this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "INVESTIGATE");
    } else if (mAction?.slot === "SEARCH_FOOTPRINTS") {
      this.footprintsVisionActive = true;
      this.visibleFootprints = this.bots.map((b, idx) => ({
        trailIndex: idx,
        colorHex: getFootprintTrailColor(idx),
        pos: { ...b.pos },
        dirX: 1,
        dirY: 0,
      }));
      p3Details.push("Footprint trails revealed within a 15t radius (available Day & Night).");
      this.pushAlert("FOOTPRINTS_RESULT", "Tracks [F] revealed recent rival trails within 15t.");
      this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "INVESTIGATE");
    } else if (mAction?.slot === "INSPECT_BOUNDED_FIELD") {
      if (this.rivalBoundedField) {
        const nb = this.notebookBySlot.get(this.rivalBoundedField.ownerSlotIndex)!;
        nb.basePts = Math.min(1000, Math.max(nb.basePts + INSPECT_BOUNDED_BASE_PTS, 750));
        p3Details.push(
          `Bounded Field Scan detected a Lv.${this.rivalBoundedField.level} barrier in Sector ${this.rivalBoundedField.sectorId}.`,
        );
        this.pushAlert(
          "BOUNDED_INSPECT_RESULT",
          `Bounded Field detected (Lv.${this.rivalBoundedField.level})! Base Intel unlocked.`,
        );
      } else {
        p3Details.push("Scanned perimeter for Bounded Field wards.");
      }
      this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "BOUNDED_SCAN");
    }

    if (p3Details.length === 0) {
      p3Details.push("No investigation probes or reactive evades triggered.");
    }

    // --- PHASE 4: Combat Resolution & End-of-Turn Ticks ---
    const combatAction = sAction ?? mAction;
    if (
      combatAction &&
      (combatAction.slot === "BASIC" ||
        combatAction.slot === "SKILL_1" ||
        combatAction.slot === "SKILL_2" ||
        combatAction.slot === "SKILL_3" ||
        combatAction.slot === "SKILL_4" ||
        combatAction.slot === "NP")
    ) {
      const targetBot =
        this.bots.find(
          (b) =>
            b.publicEntityId === combatAction.targetEntityId ||
            b.publicServantId === combatAction.targetEntityId,
        ) ?? this.bots[1] ?? this.bots[0]!;

      const isServantStrike = combatAction.actor === "SERVANT";
      const rawDamage =
        combatAction.slot === "NP" ? 180 : isServantStrike ? 85 : 42;
      if (targetBot.servantMaterialized) {
        targetBot.servantHp = Math.max(10, targetBot.servantHp - rawDamage);
      } else {
        targetBot.hp = Math.max(10, targetBot.hp - rawDamage);
      }

      const roll = 34;
      const threshold = 60;
      this.reactionNotices = [
        {
          id: `react-${this.turnNumber}`,
          turnNumber: this.turnNumber,
          kind: "RANGED_EVADE_FAIL",
          role: "ATTACKER",
          title: "1d100 < AGI Reactive Check",
          message: `Target rolled ${roll} vs ${threshold} — Strike connected for ${rawDamage} DMG!`,
          roll,
          threshold,
          passed: false,
          durationMs: 3500,
        },
      ];

      p4Details.push(
        `${isServantStrike ? "Artoria" : "Kiritsugu"} executed ${combatAction.slot} on ${targetBot.displayName} for ${rawDamage} DMG.`,
      );
      this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "COMBAT_STRIKE");
    } else {
      p4Details.push("No combat clashes this turn.");
    }

    // End-of-turn stamina regen & clear pending queues
    this.player.stamina = Math.min(
      this.player.staminaMax,
      this.player.stamina + STAMINA_REGEN_PER_TURN,
    );
    this.player.ready = false;
    this.player.hasPlannedMove = false;
    this.player.pendingMovePath = [];
    this.player.pendingServantMovePath = [];
    this.player.pendingSprint = false;
    this.player.pendingStairTarget = null;
    this.player.pendingMasterAction = null;
    this.player.pendingServantAction = null;

    const phases: [PhaseLogEntry, PhaseLogEntry, PhaseLogEntry, PhaseLogEntry] = [
      { phase: 1, phaseName: "Phase 1 · Prep & Items", summary: p1Details[0]!, details: p1Details },
      { phase: 2, phaseName: "Phase 2 · Movement", summary: p2Details[0]!, details: p2Details },
      { phase: 3, phaseName: "Phase 3 · Intel & Reactions", summary: p3Details[0]!, details: p3Details },
      { phase: 4, phaseName: "Phase 4 · Combat & Ticks", summary: p4Details[0]!, details: p4Details },
    ];

    this.lastTurnLog = {
      turnNumber: prevTurn,
      day: this.day,
      turnInDay: timeInfo.turnInDay,
      dayPhase: timeInfo.phase,
      clockText: timeInfo.clockText,
      trigger: "ALL_READY",
      resolvedAt: Date.now(),
      phases,
    };

    // Build compact offline replay tracks & action cues
    if (
      this.player.pos.z === prevMasterPos.z &&
      (this.player.pos.x !== prevMasterPos.x || this.player.pos.y !== prevMasterPos.y)
    ) {
      const mPath =
        prevMasterPath.length > 0
          ? [prevMasterPos, ...prevMasterPath.filter((c) => c.z === prevMasterPos.z)]
          : [prevMasterPos, { ...this.player.pos }];
      if (mPath.length >= 2) {
        replayMoveTracks.push({
          rigKey: "self_master",
          path: mPath,
          ...(prevMasterSprint ? { sprint: true } : {}),
        });
      }
    }
    if (
      this.player.servantMaterialized &&
      this.player.servantPos.z === prevServantPos.z &&
      (this.player.servantPos.x !== prevServantPos.x ||
        this.player.servantPos.y !== prevServantPos.y)
    ) {
      const sPath =
        prevServantPath.length > 0
          ? [prevServantPos, ...prevServantPath.filter((c) => c.z === prevServantPos.z)]
          : [prevServantPos, { ...this.player.servantPos }];
      if (sPath.length >= 2) {
        replayMoveTracks.push({ rigKey: "self_servant", path: sPath });
      }
    }
    for (const bot of this.bots) {
      if (bot.eliminated) continue;
      const before = prevBotPosById.get(bot.publicEntityId);
      if (
        before &&
        before.z === bot.pos.z &&
        (before.x !== bot.pos.x || before.y !== bot.pos.y)
      ) {
        replayMoveTracks.push({
          rigKey: `civ:${bot.publicEntityId}`,
          path: [before, { ...bot.pos }],
        });
      }
    }
    for (const npc of this.npcs) {
      const before = prevNpcPosById.get(npc.publicEntityId);
      if (
        before &&
        before.z === npc.pos.z &&
        (before.x !== npc.pos.x || before.y !== npc.pos.y)
      ) {
        replayMoveTracks.push({
          rigKey: `civ:${npc.publicEntityId}`,
          path: [before, { ...npc.pos }],
        });
      }
    }
    if (mAction) {
      const isInvestigate =
        mAction.slot === "INVESTIGATE_PEOPLE" ||
        mAction.slot === "INVESTIGATE_LIFE" ||
        mAction.slot === "SENSE_MAGIC" ||
        mAction.slot === "INSPECT_BOUNDED_FIELD" ||
        mAction.slot === "SEARCH_FOOTPRINTS";
      replayActionCues.push({
        rigKey: "self_master",
        phase: isInvestigate
          ? 2
          : mAction.slot === "MANA_TRANSFER" ||
              mAction.slot === "USE_ITEM" ||
              mAction.slot === "COMMAND_SEAL_RECHARGE"
            ? 1
            : 4,
        clip: isInvestigate ? "INVESTIGATE" : "CAST_SKILL",
        ...(mAction.targetTile ? { facePos: { ...mAction.targetTile } } : {}),
      });
    }
    if (this.player.servantMaterialized && sAction) {
      replayActionCues.push({
        rigKey: "self_servant",
        phase: 4,
        clip: "CAST_SKILL",
        ...(sAction.targetTile ? { facePos: { ...sAction.targetTile } } : {}),
      });
    }
    this.lastTurnReplay =
      replayMoveTracks.length > 0 || replayActionCues.length > 0
        ? {
            turnNumber: prevTurn,
            durationSec: 1.35,
            moveTracks: replayMoveTracks,
            actionCues: replayActionCues,
          }
        : null;

    if (TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "MOVE_AND_READY" && movedDistance > 0) {
      this.markCurrentStepCompleted();
    } else if (TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "MOVE_AND_READY") {
      // Allow completing Step 1 even if user locked in a turn right away
      this.markCurrentStepCompleted();
    }

    this.emit();
  }

  private recordDossier(publicEntityId: string, profile: CivilianProfile, pos: GridCoord): void {
    const sector = getSectorAt(this.map, pos.x, pos.y);
    const existingIdx = this.inspectedDossiers.findIndex((d) => d.publicEntityId === publicEntityId);
    const entry: InspectedCitizenDossier = {
      ...profile,
      inspectedAtTurn: this.turnNumber,
      publicEntityId,
      sectorId: sector?.id ?? profile.homeSectorId,
      currentActivity: profile.routineSummary,
    };
    if (existingIdx >= 0) {
      this.inspectedDossiers[existingIdx] = entry;
    } else {
      this.inspectedDossiers.push(entry);
    }
  }

  // ===========================================================================
  // SHOPS, BOUTIQUE DISGUISE, CONTRACTS & TELEPORT
  // ===========================================================================

  private markShopVisited(shopType: ShopType): void {
    if (!this.visitedShops.includes(shopType)) {
      this.visitedShops.push(shopType);
    }
    const step = TUTORIAL_STEPS[this.stepIndex];
    if (step?.objectiveKind === "VISIT_SHOPS" && step.requiredShops) {
      const allVisited = step.requiredShops.every((s) => this.visitedShops.includes(s));
      if (allVisited) {
        this.markCurrentStepCompleted();
      }
    }
  }

  public teleportToShop(shopType: ShopType): void {
    const tile = findShopCounterInteractionTile(this.map, shopType);
    if (tile) {
      this.player.pos = { ...tile };
      if (this.player.servantMaterialized) {
        this.player.servantPos = findWalkableNear(this.map, tile, 1, 0);
      }
    }
    this.markShopVisited(shopType);
    this.markChecklistByTarget(undefined, "SHOP_COUNTER");
    this.pushAlert(
      "SHOP_NOTICE",
      `Arrived at ${SHOP_DEFINITIONS[shopType].name} (Sector ${SHOP_DEFINITIONS[shopType].sectorId}).`,
    );
    this.emit();
  }

  public buyShopItem(
    shopType: ShopType,
    itemId: ShopCatalogItemId,
    opts?: { targetSectorId?: number; targetSlotIndex?: number; dossierBar?: "MASTER" | "SERVANT" },
  ): void {
    const entry = getCatalogEntry(itemId);
    if (!entry) return;

    const price = getItemEffectivePrice(
      itemId,
      this.player.masterId,
      this.boutiqueDisguiseCount,
      false,
    );

    if (this.player.yen < price) {
      this.pushAlert("SHOP_NOTICE", `Insufficient Yen for ${entry.name} (need ¥${price}).`);
      this.emit();
      return;
    }

    this.player.yen -= price;
    this.markShopVisited(shopType);
    this.markChecklistByTarget("bag-btn", "SHOP_COUNTER");

    if (itemId === "DISGUISE_SWAP") {
      this.swapBoutiqueDisguise();
      return;
    }

    if (itemId === "QUICK_MEAL") {
      this.player.hp = Math.min(this.player.hpMax, this.player.hp + 60);
      this.player.stamina = Math.min(this.player.staminaMax, this.player.stamina + 40);
    } else if (itemId === "SPIRITUAL_PURIFICATION") {
      this.player.servantHp = Math.min(this.player.servantHpMax, this.player.servantHp + 180);
    } else if (itemId === "ETHER_INFUSION") {
      this.player.servantMana = Math.min(this.player.servantManaMax, this.player.servantMana + 120);
    } else if (itemId === "FULL_RESTORATION") {
      this.player.servantHp = this.player.servantHpMax;
      this.player.servantMana = this.player.servantManaMax;
    } else if (itemId === "CHURCH_BLESSING") {
      this.player.masterStatuses.push({
        kind: "CHURCH_BLESSING",
        turnsRemaining: CHURCH_BLESSING_TURNS,
      });
    } else if (itemId === "FREE_BLACK_KEYS") {
      this.player.ammo.blackKeys = Math.min(9, (this.player.ammo.blackKeys ?? 0) + 3);
    } else if (itemId === "AMMO_PISTOL_ROUNDS") {
      this.player.ammo.pistolAmmo = Math.min(12, (this.player.ammo.pistolAmmo ?? 0) + 4);
    } else if (itemId === "AMMO_SNIPER_ROUNDS") {
      this.player.ammo.sniperAmmo = Math.min(5, (this.player.ammo.sniperAmmo ?? 0) + 2);
    } else if (itemId === "AMMO_ORIGIN_BULLET") {
      this.player.ammo.originBullets = Math.min(6, this.player.ammo.originBullets + 1);
    } else if (itemId === "AMMO_C4_CHARGE") {
      this.player.ammo.c4Charges = Math.min(4, this.player.ammo.c4Charges + 1);
    } else if (itemId === "AMMO_BLACK_KEYS") {
      this.player.ammo.blackKeys = Math.min(9, (this.player.ammo.blackKeys ?? 0) + 3);
    } else if (itemId === "BOUNDED_KIT_LV2") {
      this.player.boundedFieldKits.lv2 += 1;
    } else if (itemId === "BOUNDED_KIT_LV3") {
      this.player.boundedFieldKits.lv3 += 1;
    } else if (itemId === "BOUNDED_KIT_LV4") {
      this.player.boundedFieldKits.lv4 += 1;
    } else if (itemId === "TARGET_DOSSIER") {
      const slot = opts?.targetSlotIndex ?? 1;
      const nb = this.notebookBySlot.get(slot);
      if (nb) {
        if (opts?.dossierBar === "SERVANT") {
          nb.servantPts = Math.min(1000, nb.servantPts + 150);
        } else {
          nb.masterPts = Math.min(1000, nb.masterPts + 150);
        }
      }
    } else if (itemId === "SECTOR_RUMOR") {
      const sec = opts?.targetSectorId ?? 1;
      this.pushAlert("BOUNDED_DISTRICT_RUMOR", `Informant Rumor (Sector ${sec}): 1 rival visit & ward activity logged.`);
    } else if (itemId === "INVESTIGATE_PERSON") {
      const keeper = this.npcs.find((n) => n.shopkeeperOf === shopType);
      if (keeper) {
        this.recordDossier(keeper.publicEntityId, keeper.profile, keeper.pos);
      }
    } else if (WEAPON_IDS.has(itemId) && this.player.inventory) {
      this.player.inventory.equippedWeapon = itemId as WeaponItemId;
    } else if (MOBILITY_IDS.has(itemId) && this.player.inventory) {
      this.player.inventory.equippedMobility = itemId as MobilityGearId;
      this.player.inventory.equippedMobilityTurnsRemaining = 10;
    } else if (CONSUMABLE_IDS.has(itemId) && this.player.inventory) {
      addConsumableToInventory(this.player.inventory, itemId as ConsumableItemId, 1);
    }

    this.pushAlert("SHOP_NOTICE", `Purchased ${entry.name} for ¥${price}.`);
    this.emit();
  }

  public pawnItem(kind: "WEAPON" | "CONSUMABLE" | "MOBILITY_GEAR", itemId: string): void {
    if (!this.player.inventory) return;
    const value = getPawnSellValue(kind, itemId);
    if (value <= 0) return;

    if (kind === "WEAPON" && this.player.inventory.equippedWeapon === itemId) {
      this.player.inventory.equippedWeapon = "STARTER_WEAPON";
    } else if (kind === "MOBILITY_GEAR" && this.player.inventory.equippedMobility === itemId) {
      this.player.inventory.equippedMobility = "NONE";
      this.player.inventory.equippedMobilityTurnsRemaining = 0;
    } else if (kind === "CONSUMABLE") {
      const slot = this.player.inventory.consumables.find((c) => c.itemId === itemId);
      if (!slot || slot.quantity <= 0) return;
      slot.quantity -= 1;
      if (slot.quantity <= 0) {
        this.player.inventory.consumables = this.player.inventory.consumables.filter(
          (c) => c.itemId !== itemId,
        );
      }
    }
    this.player.yen += value;
    this.pushAlert("SHOP_NOTICE", `Pawned ${itemId} for +¥${value}.`);
    this.emit();
  }

  public swapBoutiqueDisguise(): void {
    const currentIdx = CIVILIAN_APPEARANCES.findIndex((a) => a.id === this.player.appearanceId);
    const nextApp = CIVILIAN_APPEARANCES[(currentIdx + 1) % CIVILIAN_APPEARANCES.length]!;
    this.player.appearanceId = nextApp.id;
    if (this.player.civilianProfile) {
      this.player.civilianProfile = {
        ...this.player.civilianProfile,
        appearanceId: nextApp.id,
      };
    }
    this.player.boutiqueDisguiseUsed = true;
    this.boutiqueDisguiseCount += 1;
    this.boutiqueFlashAt = Date.now();
    this.markShopVisited("BOUTIQUE");
    this.pushAlert(
      "SHOP_NOTICE",
      `Boutique Disguise Swap complete (${nextApp.label}). Rival maxed Master intel reset to 65%!`,
    );
    this.emit();
  }

  public claimTutorialContract(contractId?: string): void {
    const target =
      (contractId
        ? this.churchContracts.find((c) => c.id === contractId)
        : this.churchContracts.find((c) => c.status === "ACTIVE")) ?? this.churchContracts[0];
    if (!target || target.status === "COMPLETED") return;

    target.acceptedBySelf = true;
    target.acceptedCount += 1;
    target.status = "COMPLETED";
    this.player.commandSeals += target.rewardSeals;
    this.player.yen += target.rewardYen;
    this.markShopVisited("CHURCH");
    this.pushAlert(
      "CHURCH_CONTRACT_COMPLETED",
      `Church Contract completed! Earned +${target.rewardSeals} Command Seal & +¥${target.rewardYen}.`,
    );
    this.emit();
  }

  // ===========================================================================
  // STEP SCENE SETUP, UI MILESTONES, ENDGAME PREVIEW & CHAT
  // ===========================================================================

  public setupStepScene(stepIndex: number): void {
    const clamped = clamp(stepIndex, 0, TUTORIAL_STEPS.length - 1);
    const step = TUTORIAL_STEPS[clamped]!;
    this.stepIndex = clamped;
    this.stepCompleted = false;
    this.activeActId = getTutorialActForStep(clamped).id;
    this.actCompleted = false;
    this.completedChecklistIds = [];
    this.activeEndgamePreviewDay = null;
    this.player.yen = Math.max(this.player.yen, 2500);
    this.player.hp = this.player.hpMax;
    this.player.deathstruckTokens = 3;
    this.player.deathstruckUsedDay = null;
    this.player.masterStatuses = [];
    this.player.ready = false;
    this.player.isSleeping = false;
    this.player.pendingMovePath = [];
    this.player.pendingServantMovePath = [];
    this.player.pendingMasterAction = null;
    this.player.pendingServantAction = null;
    this.player.movementMode = "EXPLORATION";
    this.day = 1;

    const s1Anchor = pickSectorAnchor(this.map, 1);

    switch (step.id) {
      case "welcome_move": {
        this.turnInDay = 4; // DAY
        this.player.pos = s1Anchor;
        this.player.servantMaterialized = false;
        this.bots[0]!.pos = findWalkableNear(this.map, s1Anchor, 2, 1);
        break;
      }
      case "sprint_layers_fov": {
        this.turnInDay = 5; // DAY
        const stair =
          this.map.stairs.find((st) => st.from.z === 0 && isTileWalkable(this.map, st.from.x, st.from.y, 0)) ??
          this.map.stairs[0];
        if (stair) {
          this.player.pos = findWalkableNear(this.map, stair.from, 1, 0);
        } else {
          this.player.pos = s1Anchor;
        }
        break;
      }
      case "day_night_transit": {
        this.turnInDay = 6; // DAY
        const station = this.map.transitStations?.find((st) => st.pos.z === 0);
        this.player.pos = station
          ? getNearestWalkableTile(this.map, station.pos, 8)
          : s1Anchor;
        break;
      }
      case "npcs_players_chat": {
        this.turnInDay = 7; // DAY
        this.player.pos = s1Anchor;
        this.bots[0]!.pos = findWalkableNear(this.map, s1Anchor, 2, 0);
        break;
      }
      case "investigate_civilians": {
        this.turnInDay = 8; // DAY
        this.player.pos = s1Anchor;
        this.bots[0]!.pos = findWalkableNear(this.map, s1Anchor, 2, 0);
        this.bots[1]!.pos = findWalkableNear(this.map, s1Anchor, 0, 2);
        this.visibleFootprints = [
          {
            trailIndex: 0,
            colorHex: getFootprintTrailColor(0),
            pos: findWalkableNear(this.map, s1Anchor, 1, 1),
            dirX: 1,
            dirY: 0,
          },
        ];
        break;
      }
      case "notebook_fog_news": {
        this.turnInDay = 9; // DAY
        this.player.pos = s1Anchor;
        const nb1 = this.notebookBySlot.get(1)!;
        nb1.masterPts = Math.max(nb1.masterPts, 500);
        nb1.servantPts = Math.max(nb1.servantPts, 400);
        break;
      }
      case "master_servant_basics": {
        this.turnInDay = 15; // NIGHT
        const leyline = this.map.leylines?.[0];
        this.player.pos = leyline
          ? getNearestWalkableTile(this.map, leyline.center, 8)
          : s1Anchor;
        this.player.servantMaterialized = false;
        this.player.servantPos = findWalkableNear(this.map, this.player.pos, 1, 0);
        break;
      }
      case "combat_zoc_checks": {
        this.turnInDay = 16; // NIGHT
        this.player.pos = s1Anchor;
        this.player.movementMode = "COMBAT";
        this.player.servantMaterialized = true;
        this.player.servantPos = findWalkableNear(this.map, s1Anchor, 1, 0);
        this.bots[1]!.pos = findWalkableNear(this.map, s1Anchor, 2, 0);
        this.bots[1]!.servantMaterialized = true;
        this.bots[1]!.servantPos = findWalkableNear(this.map, s1Anchor, 2, 1);
        break;
      }
      case "deathstruck_survival": {
        this.turnInDay = 17; // NIGHT
        this.player.pos = s1Anchor;
        this.player.hp = 35;
        this.player.deathstruckTokens = 3;
        this.player.deathstruckUsedDay = null;
        this.player.masterStatuses = [];
        this.bots[1]!.pos = findWalkableNear(this.map, s1Anchor, 2, 0);
        this.bots[1]!.servantMaterialized = true;
        this.bots[1]!.servantPos = findWalkableNear(this.map, s1Anchor, 1, 0);
        break;
      }
      case "seals_and_sleep": {
        this.turnInDay = 18; // NIGHT
        const hotel = this.map.buildings.find((b) => b.category === "HOTEL");
        const insideHotel = hotel ? findWalkableInsideBuilding(this.map, hotel) : null;
        this.player.pos = insideHotel ?? s1Anchor;
        this.player.commandSeals = Math.max(this.player.commandSeals, 3);
        break;
      }
      case "bounded_fields": {
        this.turnInDay = 19; // NIGHT
        const baseBld =
          this.map.buildings.find((b) => b.category === "BASE_EMPTY") ??
          this.map.buildings.find((b) => b.category !== "SHOP" && b.category !== "HOTEL")!;
        const lv2Cfg = BOUNDED_FIELD_LEVEL_CONFIG[2];
        this.rivalBoundedField = {
          publicFieldId: "tutorial-bf-rival-1",
          buildingId: baseBld.id,
          sectorId: baseBld.sectorId ?? 1,
          ownerSlotIndex: 1,
          level: 2,
          hp: lv2Cfg.maxHp,
          hpMax: lv2Cfg.maxHp,
          breachedBySelf: false,
        };
        this.player.pos = findWalkableOutsideBuilding(this.map, baseBld);
        break;
      }
      case "shops_services":
      case "shops_tactical":
      case "shops_disguise_mobility": {
        this.turnInDay = 6; // DAY
        this.player.pos = s1Anchor;
        break;
      }
      case "church_and_contracts": {
        this.turnInDay = 7; // DAY
        const churchTile = findShopCounterInteractionTile(this.map, "CHURCH");
        this.player.pos = churchTile ?? pickSectorAnchor(this.map, 6);
        break;
      }
      case "endgame_and_reconnect": {
        this.day = 10;
        this.turnInDay = 6; // DAY
        this.activeEndgamePreviewDay = 10;
        this.player.pos = s1Anchor;
        break;
      }
      case "graduation": {
        this.turnInDay = 6;
        this.player.pos = s1Anchor;
        this.markCurrentStepCompleted();
        break;
      }
    }

    this.emit();
  }

  public recordUiMilestone(milestone: string): void {
    const obj = TUTORIAL_STEPS[this.stepIndex]?.objectiveKind;
    if (
      (milestone === "OPEN_MAP" && obj === "OPEN_MAP") ||
      ((milestone === "OPEN_ID_CARD" || milestone === "SEND_CHAT") && obj === "OPEN_ID_OR_CHAT") ||
      (milestone === "INVESTIGATE" && obj === "INVESTIGATE") ||
      (milestone === "OPEN_NOTEBOOK" && obj === "OPEN_NOTEBOOK") ||
      (milestone === "SERVANT_AND_MANA" && obj === "SERVANT_AND_MANA") ||
      (milestone === "COMBAT_STRIKE" && obj === "COMBAT_STRIKE") ||
      ((milestone === "INSPECT_SEALS" || milestone === "TOGGLE_SLEEP") && obj === "SEAL_OR_SLEEP") ||
      (milestone === "BOUNDED_SCAN" && obj === "BOUNDED_SCAN") ||
      (milestone === "STAIRS_OR_SPRINT" && obj === "STAIRS_OR_SPRINT") ||
      (milestone === "ENDGAME_PREVIEW" && obj === "ENDGAME_PREVIEW") ||
      (milestone === "GRADUATION" && obj === "GRADUATION")
    ) {
      this.markCurrentStepCompleted();
      this.emit();
    }
  }

  public previewEndgameDay(targetDay: 10 | 12 | 14): void {
    this.day = targetDay;
    this.turnInDay = targetDay === 14 ? 16 : 6;
    this.activeEndgamePreviewDay = targetDay;
    const label =
      targetDay === 10
        ? "Day 10 District Census active: Alive Master counts per sector revealed."
        : targetDay === 12
          ? `Day 12 Greater Grail Manifestation: Sector ${this.grailSectorId} revealed!`
          : "Day 14 Night Grail Storm active: Masters outside the Grail Sector take storm drain!";
    this.pushAlert("ENDGAME_ESCALATION", label);
    this.markChecklistByTarget("top-clock");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "ENDGAME_PREVIEW");
    this.emit();
  }

  public notifyMapOpened(): void {
    this.markChecklistByTarget("city-map-btn");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "OPEN_MAP");
    this.emit();
  }

  public notifyNotebookOpened(): void {
    this.markChecklistByTarget("notebook-btn");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "OPEN_NOTEBOOK");
    this.emit();
  }

  public notifyIdCardOpened(): void {
    this.markChecklistByTarget("id-card-btn");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "OPEN_ID_OR_CHAT");
    this.emit();
  }

  public sendProximityChat(text: string, channel?: "SPEECH" | "WHISPER"): void {
    this.sendChat(text, channel);
  }

  public notifySealsInspected(): void {
    this.markChecklistByTarget("seals-btn");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "SEAL_OR_SLEEP");
    this.emit();
  }

  public notifyContractsOpened(): void {
    this.markChecklistByTarget("contracts-btn");
    this.emit();
  }

  public notifySkillAltInspected(): void {
    this.markChecklistByTarget("skill-bar");
    this.emit();
  }

  public notifyDeathstruckInspected(): void {
    this.markChecklistByTarget("deathstruck-badge");
    this.emit();
  }

  public simulateDeathstruckHit(): void {
    this.player.hp = 1;
    this.player.deathstruckTokens = 2;
    this.player.deathstruckUsedDay = this.day;
    this.player.masterStatuses = [{ kind: "DEATHSTRUCK", turnsRemaining: 2 }];
    this.pushAlert(
      "DEATHSTRUCK_TRIGGERED",
      "Deathstruck triggered! Survived lethal blow at 1 HP with 2-turn immunity & pacification. Remaining Deathstruck tokens: 2.",
    );
    this.markChecklistByTarget("deathstruck-badge");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "DEATHSTRUCK_DEMO");
    this.emit();
  }

  public sendChat(text: string, channel?: "SPEECH" | "WHISPER"): void {
    const raw = channel === "WHISPER" && !text.startsWith("(") ? `(${text})` : text;
    const parsed = parseChatInput(raw);
    if (!parsed) return;

    const timeInfo = getTurnTimeInfo(this.turnInDay);
    this.chatMessages.push({
      id: `tut-chat-${Date.now()}-${this.chatMessages.length}`,
      mode: parsed.mode,
      text: parsed.cleanText,
      senderLabel: "You (Disguised)",
      isSelf: true,
      timestamp: Date.now(),
      clockText: timeInfo.clockText,
      distanceTiles: 0,
    });

    const isWhisper = parsed.mode === "WHISPER";
    this.chatMessages.push({
      id: `tut-chat-reply-${Date.now()}-${this.chatMessages.length}`,
      mode: parsed.mode,
      text: isWhisper
        ? "(Keep your voice down—only allies within 2 tiles can hear whispers.)"
        : "I hear you loud and clear! Stay safe out there in Fuyuki.",
      senderLabel: isWhisper ? "Church Overseer" : "Nearby Citizen",
      isSelf: false,
      timestamp: Date.now() + 1,
      clockText: timeInfo.clockText,
      distanceTiles: isWhisper ? 1 : 2,
    });

    this.markChecklistByTarget("proximity-chat");
    this.completeStepIf(TUTORIAL_STEPS[this.stepIndex]?.objectiveKind === "OPEN_ID_OR_CHAT");
    this.emit();
  }

  public goToStep(idx: number): void {
    this.setupStepScene(idx);
  }

  public nextStep(): void {
    if (isLastStepOfAct(this.stepIndex)) {
      this.markCurrentStepCompleted();
      this.actCompleted = true;
      this.emit();
      return;
    }
    const act = getTutorialActForStep(this.stepIndex);
    const maxActStep = act.stepIndices[act.stepIndices.length - 1]!;
    if (this.stepIndex < maxActStep) {
      this.setupStepScene(this.stepIndex + 1);
    }
  }

  public prevStep(): void {
    const act = getTutorialActForStep(this.stepIndex);
    const minActStep = act.stepIndices[0]!;
    if (this.stepIndex > minActStep) {
      this.setupStepScene(this.stepIndex - 1);
    }
  }

  public startNextAct(): void {
    const nextActId = Math.min(5, this.activeActId + 1) as TutorialActId;
    if (nextActId === this.activeActId) return;
    const nextAct = TUTORIAL_ACTS.find((a) => a.id === nextActId);
    if (nextAct && nextAct.stepIndices.length > 0) {
      this.actCompleted = false;
      this.setupStepScene(nextAct.stepIndices[0]!);
    }
  }

  public replayCurrentAct(): void {
    const act = getTutorialActForStep(this.stepIndex);
    this.actCompleted = false;
    this.setupStepScene(act.stepIndices[0]!);
  }
}

export interface OfflineTutorialSession extends OfflineTutorialState {
  setMovePath: (path: GridCoord[]) => void;
  setSprint: (enabled: boolean) => void;
  setStairTarget: (coord: GridCoord | null) => void;
  setServantMovePath: (path: GridCoord[]) => void;
  setServantMaterialized: (mat: boolean) => void;
  queueManaTransfer: (amount: number) => void;
  setCombatAction: (action: QueuedCombatAction | null, actor?: CombatActorKind) => void;
  setInvestigationAction: (action: QueuedCombatAction | null) => void;
  setReady: (ready: boolean) => void;
  buyShopItem: (
    shopType: ShopType,
    itemId: ShopCatalogItemId,
    opts?: { targetSectorId?: number; targetSlotIndex?: number; dossierBar?: "MASTER" | "SERVANT" },
  ) => void;
  pawnItem: (kind: "WEAPON" | "CONSUMABLE" | "MOBILITY_GEAR", itemId: string) => void;
  swapBoutiqueDisguise: () => void;
  claimTutorialContract: (contractId?: string) => void;
  teleportToShop: (shopType: ShopType) => void;
  setupStepScene: (stepIndex: number) => void;
  recordUiMilestone: (milestone: string) => void;
  previewEndgameDay: (targetDay: 10 | 12 | 14) => void;
  sendChat: (text: string, channel?: "SPEECH" | "WHISPER") => void;
  setSleepState: (sleeping: boolean, healServant?: boolean) => void;
  identifyServant: (targetSlotIndex: number) => void;
  goToStep: (idx: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  startNextAct: () => void;
  replayCurrentAct: () => void;
  completeChecklistItem: (itemId: string) => void;
  notifyMapOpened: () => void;
  notifyNotebookOpened: () => void;
  notifyIdCardOpened: () => void;
  sendProximityChat: (text: string, channel?: "SPEECH" | "WHISPER") => void;
  notifySealsInspected: () => void;
  notifyContractsOpened: () => void;
  notifySkillAltInspected: () => void;
  notifyDeathstruckInspected: () => void;
  simulateDeathstruckHit: () => void;
}

/**
 * React hook driving a 100% offline scripted tutorial session on top of `SectorMapData`.
 */
export function useOfflineTutorialSession(map: SectorMapData): OfflineTutorialSession {
  const engineRef = useRef<OfflineTutorialEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new OfflineTutorialEngine(map);
  }

  const [state, setState] = useState<OfflineTutorialState>(() => engineRef.current!.getState());

  useEffect(() => {
    const engine = new OfflineTutorialEngine(map);
    engineRef.current = engine;
    setState(engine.getState());
    return engine.subscribe(() => {
      setState(engine.getState());
    });
  }, [map]);

  const setMovePath = useCallback((path: GridCoord[]) => engineRef.current?.setMovePath(path), []);
  const setSprint = useCallback((enabled: boolean) => engineRef.current?.setSprint(enabled), []);
  const setStairTarget = useCallback((coord: GridCoord | null) => engineRef.current?.setStairTarget(coord), []);
  const setServantMovePath = useCallback((path: GridCoord[]) => engineRef.current?.setServantMovePath(path), []);
  const setServantMaterialized = useCallback((mat: boolean) => engineRef.current?.setServantMaterialized(mat), []);
  const queueManaTransfer = useCallback((amount: number) => engineRef.current?.queueManaTransfer(amount), []);
  const setCombatAction = useCallback(
    (action: QueuedCombatAction | null, actor?: CombatActorKind) =>
      engineRef.current?.setCombatAction(action, actor),
    [],
  );
  const setInvestigationAction = useCallback(
    (action: QueuedCombatAction | null) => engineRef.current?.setInvestigationAction(action),
    [],
  );
  const setReady = useCallback((ready: boolean) => engineRef.current?.setReady(ready), []);
  const buyShopItem = useCallback(
    (
      shopType: ShopType,
      itemId: ShopCatalogItemId,
      opts?: { targetSectorId?: number; targetSlotIndex?: number; dossierBar?: "MASTER" | "SERVANT" },
    ) => engineRef.current?.buyShopItem(shopType, itemId, opts),
    [],
  );
  const pawnItem = useCallback(
    (kind: "WEAPON" | "CONSUMABLE" | "MOBILITY_GEAR", itemId: string) =>
      engineRef.current?.pawnItem(kind, itemId),
    [],
  );
  const swapBoutiqueDisguise = useCallback(() => engineRef.current?.swapBoutiqueDisguise(), []);
  const claimTutorialContract = useCallback(
    (contractId?: string) => engineRef.current?.claimTutorialContract(contractId),
    [],
  );
  const teleportToShop = useCallback((shopType: ShopType) => engineRef.current?.teleportToShop(shopType), []);
  const setupStepScene = useCallback((idx: number) => engineRef.current?.setupStepScene(idx), []);
  const recordUiMilestone = useCallback((m: string) => engineRef.current?.recordUiMilestone(m), []);
  const previewEndgameDay = useCallback(
    (day: 10 | 12 | 14) => engineRef.current?.previewEndgameDay(day),
    [],
  );
  const sendChat = useCallback(
    (text: string, channel?: "SPEECH" | "WHISPER") => engineRef.current?.sendChat(text, channel),
    [],
  );
  const setSleepState = useCallback(
    (sleeping: boolean, healServant?: boolean) => engineRef.current?.setSleepState(sleeping, healServant),
    [],
  );
  const identifyServant = useCallback(
    (slot: number) => engineRef.current?.identifyServant(slot),
    [],
  );
  const goToStep = useCallback((idx: number) => engineRef.current?.goToStep(idx), []);
  const nextStep = useCallback(() => engineRef.current?.nextStep(), []);
  const prevStep = useCallback(() => engineRef.current?.prevStep(), []);
  const startNextAct = useCallback(() => engineRef.current?.startNextAct(), []);
  const replayCurrentAct = useCallback(() => engineRef.current?.replayCurrentAct(), []);
  const completeChecklistItem = useCallback(
    (itemId: string) => engineRef.current?.completeChecklistItem(itemId),
    [],
  );
  const notifyMapOpened = useCallback(() => engineRef.current?.notifyMapOpened(), []);
  const notifyNotebookOpened = useCallback(() => engineRef.current?.notifyNotebookOpened(), []);
  const notifyIdCardOpened = useCallback(() => engineRef.current?.notifyIdCardOpened(), []);
  const sendProximityChat = useCallback(
    (text: string, channel?: "SPEECH" | "WHISPER") => engineRef.current?.sendProximityChat(text, channel),
    [],
  );
  const notifySealsInspected = useCallback(() => engineRef.current?.notifySealsInspected(), []);
  const notifyContractsOpened = useCallback(() => engineRef.current?.notifyContractsOpened(), []);
  const notifySkillAltInspected = useCallback(() => engineRef.current?.notifySkillAltInspected(), []);
  const notifyDeathstruckInspected = useCallback(() => engineRef.current?.notifyDeathstruckInspected(), []);
  const simulateDeathstruckHit = useCallback(() => engineRef.current?.simulateDeathstruckHit(), []);

  return {
    ...state,
    setMovePath,
    setSprint,
    setStairTarget,
    setServantMovePath,
    setServantMaterialized,
    queueManaTransfer,
    setCombatAction,
    setInvestigationAction,
    setReady,
    buyShopItem,
    pawnItem,
    swapBoutiqueDisguise,
    claimTutorialContract,
    teleportToShop,
    setupStepScene,
    recordUiMilestone,
    previewEndgameDay,
    sendChat,
    setSleepState,
    identifyServant,
    goToStep,
    nextStep,
    prevStep,
    startNextAct,
    replayCurrentAct,
    completeChecklistItem,
    notifyMapOpened,
    notifyNotebookOpened,
    notifyIdCardOpened,
    sendProximityChat,
    notifySealsInspected,
    notifyContractsOpened,
    notifySkillAltInspected,
    notifyDeathstruckInspected,
    simulateDeathstruckHit,
  };
}
