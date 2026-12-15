import type { GridCoord, ShopType } from "@hgw/shared";

/**
 * The five narrative & instructional acts of the Fuyuki Field Manual tutorial.
 */
export type TutorialActId = 1 | 2 | 3 | 4 | 5;

/**
 * High-level metadata for one of the 5 playable tutorial Acts.
 */
export interface TutorialActDefinition {
  id: TutorialActId;
  shortTitle: string;
  subtitle: string;
  iconKind: "BASICS" | "INTEL" | "COMBAT" | "ECONOMY" | "BOUNDED";
  stepIndices: number[];
  rewardLabel: string;
}

/**
 * Target HUD element identifiers for click-by-click tutorial highlighting.
 */
export type TutorialHudTargetId =
  | "ready-btn"
  | "sprint-btn"
  | "top-clock"
  | "city-map-btn"
  | "id-card-btn"
  | "proximity-chat"
  | "inv-people-btn"
  | "inv-life-btn"
  | "inv-tracks-btn"
  | "inv-field-btn"
  | "notebook-btn"
  | "materialize-btn"
  | "mana-transfer-btn"
  | "skill-bar"
  | "deathstruck-badge"
  | "seals-btn"
  | "sleep-controls"
  | "contracts-btn"
  | "bag-btn";

/**
 * 3D map target kinds used to place live tutorial highlight beacons.
 */
export type TutorialMapTargetKind =
  | "MOVE_TILE"
  | "STAIRS"
  | "NPC_SUSPECT"
  | "ENEMY_TARGET"
  | "BOUNDED_BUILDING"
  | "SHOP_COUNTER";

/**
 * Single interactive item in a lesson's click-by-click checklist.
 */
export interface TutorialClickChecklistItem {
  id: string;
  label: string;
  actionHint: string;
  hudTarget?: TutorialHudTargetId;
  mapTargetKind?: TutorialMapTargetKind;
}

/**
 * Live 3D map highlight beacon computed for the active tutorial lesson.
 */
export interface TutorialMapHighlight {
  pos: GridCoord;
  label: string;
  color?: string;
}

/**
 * Ordered step identifiers across all 17 tutorial steps.
 */
export type TutorialStepId =
  | "welcome_move"
  | "sprint_layers_fov"
  | "day_night_transit"
  | "npcs_players_chat"
  | "investigate_civilians"
  | "notebook_fog_news"
  | "master_servant_basics"
  | "combat_zoc_checks"
  | "deathstruck_survival"
  | "seals_and_sleep"
  | "shops_services"
  | "shops_tactical"
  | "shops_disguise_mobility"
  | "church_and_contracts"
  | "bounded_fields"
  | "endgame_and_reconnect"
  | "graduation";

/**
 * Interactive completion triggers tracked by the Tutorial Manager.
 */
export type TutorialObjectiveKind =
  | "MOVE_AND_READY"
  | "STAIRS_OR_SPRINT"
  | "OPEN_MAP"
  | "OPEN_ID_OR_CHAT"
  | "INVESTIGATE"
  | "OPEN_NOTEBOOK"
  | "SERVANT_AND_MANA"
  | "COMBAT_STRIKE"
  | "DEATHSTRUCK_DEMO"
  | "SEAL_OR_SLEEP"
  | "BOUNDED_SCAN"
  | "VISIT_SHOPS"
  | "ENDGAME_PREVIEW"
  | "GRADUATION";

/**
 * Complete definition for a single step in the 17-step Fuyuki Field Manual.
 */
export interface TutorialStepDefinition {
  id: TutorialStepId;
  act: TutorialActId;
  actTitle: string;
  stepNumber: number;
  totalSteps: number;
  lessonInAct: number;
  totalLessonsInAct: number;
  title: string;
  subtitle: string;
  summary: string;
  bulletPoints: string[];
  clickChecklist: TutorialClickChecklistItem[];
  hudTargets: TutorialHudTargetId[];
  mapTargetKind?: TutorialMapTargetKind;
  objectiveLabel: string;
  objectiveKind: TutorialObjectiveKind;
  requiredShops?: ShopType[];
  tip?: string;
  focusHint?: string;
}

/**
 * Reference entry for one of Fuyuki City's 9 interactive shops & venues.
 */
export interface TutorialShopGuideEntry {
  shopType: ShopType;
  sectorId: number;
  name: string;
  district: string;
  purpose: string;
  keyItems: string[];
}
