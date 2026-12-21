import { getSectorAt } from "../data/maps/cityMap.js";
import { getTileAt, isTileWalkable } from "../data/maps/mvpSector.js";
import type { BuildingDefinition, GridCoord, SectorMapData } from "../types/map.js";
import type { NotebookProgressRecord } from "./fogOfKnowledge.js";
import {
  computeBoundedBreachTarget,
  rollReactionAttributeCheck,
  type DeterministicReactionCheckMode,
} from "./formulas.js";
import { canObserverSeeLayer, tileKey } from "./visibility.js";

export type BoundedFieldLevel = 1 | 2 | 3 | 4;
export type BoundedFieldStatus = "CONSTRUCTING" | "ACTIVE";

export interface BoundedFieldKits {
  lv2: number;
  lv3: number;
  lv4: number;
}

export interface AuthoritativeBoundedField {
  id: string;
  publicFieldId: string;
  ownerPlayerId: string;
  buildingId: string;
  sectorId: number;
  level: BoundedFieldLevel;
  hp: number;
  hpMax: number;
  status: BoundedFieldStatus;
  buildTurnsRemaining: number;
  upgradeTargetLevel: BoundedFieldLevel | null;
  upgradeTurnsRemaining: number;
  breachedByPlayerIds: string[];
  createdTurn: number;
}

/**
 * Redacted Bounded Field DTO sent to clients:
 * - Never includes `ownerPlayerId`.
 * - Rival fields are ONLY included once viewer has >= 70% (700/1000) Base Notebook analysis.
 */
export interface VisibleBoundedField {
  publicFieldId: string;
  buildingId: string;
  sectorId: number;
  isOwn: boolean;
  ownerSlotIndex?: number;
  level: BoundedFieldLevel;
  hp: number;
  hpMax: number;
  status: BoundedFieldStatus;
  buildTurnsRemaining: number;
  upgradeTargetLevel: BoundedFieldLevel | null;
  upgradeTurnsRemaining: number;
  auraRadius: number;
  breachedBySelf: boolean;
  canSilentBreach: boolean;
  breachTargetInt?: number;
}

export const BOUNDED_FIELD_AURA_RADIUS = 10;
export const BOUNDED_OWNER_SENSE_RADIUS: Record<BoundedFieldLevel, number> = {
  1: 7,
  2: 8,
  3: 10,
  4: 12,
};
export const BOUNDED_INTRUDER_WARN_RADIUS: Record<BoundedFieldLevel, number> = {
  1: 5,
  2: 6,
  3: 7,
  4: 8,
};

export function getBoundedOwnerSenseRadius(level: BoundedFieldLevel): number {
  return BOUNDED_OWNER_SENSE_RADIUS[level];
}

export function getBoundedIntruderWarnRadius(level: BoundedFieldLevel): number {
  return BOUNDED_INTRUDER_WARN_RADIUS[level];
}
export const INSPECT_BOUNDED_MIN_DIST = 2;
export const INSPECT_BOUNDED_SCAN_RADIUS = 3;
export const BOUNDED_FIELD_REVEAL_PTS = 700;
export const BOUNDED_FIELD_BREACH_PTS = 1000;
export const INSPECT_BOUNDED_BASE_PTS = 250;
export const BOUNDED_FIELD_OWNER_MANA_REGEN = 5;
export const BOUNDED_FIELD_BRUTE_FORCE_REBUILD_COOLDOWN = 3;

/**
 * Nightfall concealment 1d100 roll-under thresholds (`1d100 < target` to remain hidden).
 * Higher Bounded Field levels radiate denser Magecraft and are harder to conceal at Nightfall.
 */
export const BOUNDED_NIGHT_CONCEAL_TARGET: Record<BoundedFieldLevel, number> = {
  1: 80,
  2: 65,
  3: 50,
  4: 35,
};

/**
 * Returns true ONLY for public venues whose overhead name/landmark should remain visible
 * on the City Map and overhead HUD (Shops and Hotels). Non-public buildings (Base-eligible,
 * Locked, Residential, Office, Warehouse) stay unnamed to preserve Base concealment.
 */
export function isPublicNamedBuilding(b: BuildingDefinition): boolean {
  if (b.category !== undefined) {
    return b.category === "SHOP" || b.category === "HOTEL";
  }
  return !b.isEmptyForBase && !b.isLockedPreset;
}

export interface BoundedFieldLevelSpec {
  maxHp: number;
  upkeepManaPerDay: number;
  buildTurns: number;
  buildManaCost: number;
  kitPriceYen: number;
  breachPenalty: number;
}

export const BOUNDED_FIELD_LEVEL_CONFIG: Record<BoundedFieldLevel, BoundedFieldLevelSpec> = {
  1: {
    maxHp: 200,
    upkeepManaPerDay: 25,
    buildTurns: 1,
    buildManaCost: 40,
    kitPriceYen: 0,
    breachPenalty: 20,
  },
  2: {
    maxHp: 400,
    upkeepManaPerDay: 50,
    buildTurns: 4,
    buildManaCost: 55,
    kitPriceYen: 140,
    breachPenalty: 35,
  },
  3: {
    maxHp: 800,
    upkeepManaPerDay: 85,
    buildTurns: 6,
    buildManaCost: 75,
    kitPriceYen: 240,
    breachPenalty: 50,
  },
  4: {
    maxHp: 1200,
    upkeepManaPerDay: 130,
    buildTurns: 8,
    buildManaCost: 100,
    kitPriceYen: 380,
    breachPenalty: 70,
  },
};

/**
 * Returns Bounded Field Max HP for the given level, applying Kayneth's Arcane Fortress (+50%).
 */
export function getBoundedFieldMaxHp(level: BoundedFieldLevel, masterId: string): number {
  const base = BOUNDED_FIELD_LEVEL_CONFIG[level].maxHp;
  return masterId === "kayneth" ? Math.round(base * 1.5) : base;
}

/**
 * Returns Mana build cost, kit price (Yen), and daily Mana upkeep for a Bounded Field level,
 * applying Kayneth's Arcane Fortress half-cost passive.
 */
export function getBoundedFieldBuildCost(
  level: BoundedFieldLevel,
  masterId: string,
): {
  buildManaCost: number;
  kitPriceYen: number;
  upkeepManaPerDay: number;
  buildTurns: number;
} {
  const cfg = BOUNDED_FIELD_LEVEL_CONFIG[level];
  const half = masterId === "kayneth";
  return {
    buildManaCost: half ? Math.ceil(cfg.buildManaCost / 2) : cfg.buildManaCost,
    kitPriceYen: half ? Math.ceil(cfg.kitPriceYen / 2) : cfg.kitPriceYen,
    upkeepManaPerDay: half ? Math.ceil(cfg.upkeepManaPerDay / 2) : cfg.upkeepManaPerDay,
    buildTurns: cfg.buildTurns,
  };
}

/**
 * Computes Bounded Field upgrade duration (turns). Holding a matching Florist Kit cuts upgrade
 * time in half (4->2t, 6->3t, 8->4t), while upgrading without a kit remains allowed via Mana.
 */
export function getBoundedFieldUpgradeTurns(
  level: BoundedFieldLevel,
  hasKit: boolean,
): number {
  const base = BOUNDED_FIELD_LEVEL_CONFIG[level].buildTurns;
  return hasKit ? Math.max(1, Math.ceil(base / 2)) : base;
}

/**
 * Anti-barrier damage multiplier against Bounded Field HP.
 */
export function getBoundedFieldDamageMultiplier(
  actor: "MASTER" | "SERVANT",
  characterId: string,
  slot: string,
): number {
  if (actor === "MASTER" && characterId === "kiritsugu" && slot === "SKILL_3") return 3.0;
  if (actor === "SERVANT" && characterId === "artoria" && slot === "NP") return 3.0;
  if (actor === "SERVANT" && characterId === "gilgamesh" && slot === "NP") return 4.0;
  if (actor === "SERVANT" && characterId === "diarmuid" && slot === "SKILL_2") return 4.0;
  if (actor === "SERVANT" && characterId === "lancelot" && slot === "SKILL_4") return 2.5;
  return 1.0;
}

/**
 * Euclidean distance from a 2D point to a building's bounding rectangle (0 if inside/on perimeter).
 */
export function distPointToBuilding(
  pos: { x: number; y: number },
  b: BuildingDefinition,
): number {
  const minX = b.x;
  const maxX = b.x + b.width - 1;
  const minY = b.y;
  const maxY = b.y + b.height - 1;
  const dx = pos.x < minX ? minX - pos.x : pos.x > maxX ? pos.x - maxX : 0;
  const dy = pos.y < minY ? minY - pos.y : pos.y > maxY ? pos.y - maxY : 0;
  return Math.hypot(dx, dy);
}

/**
 * Returns true iff `pos` lies on the building's 2D footprint (walls, doors, or interior).
 */
export function isPosOnBuildingFootprint(
  b: BuildingDefinition,
  pos: { x: number; y: number },
): boolean {
  return pos.x >= b.x && pos.x < b.x + b.width && pos.y >= b.y && pos.y < b.y + b.height;
}

/**
 * Returns true iff `pos` is safely inside the building's walkable interior (Layer 0 or 1,
 * strictly inside the outer walls and not standing in a doorway).
 */
export function isPosInsideBuildingInterior(
  map: SectorMapData,
  b: BuildingDefinition,
  pos: GridCoord,
): boolean {
  if (pos.z !== 0 && pos.z !== 1) return false;
  if (!isPosOnBuildingFootprint(b, pos)) return false;
  const tile = getTileAt(map, pos.x, pos.y, pos.z);
  return (
    tile === "FLOOR_INTERIOR" ||
    tile === "STAIRS_UP" ||
    tile === "STAIRS_DOWN" ||
    tile === "BALCONY"
  );
}

/**
 * Returns true iff `pos` falls within the walkable influence aura around `b` (defaults to `BOUNDED_FIELD_AURA_RADIUS`).
 */
export function isPosWithinBoundedAura(
  b: BuildingDefinition,
  pos: { x: number; y: number },
  radius: number = BOUNDED_FIELD_AURA_RADIUS,
): boolean {
  return distPointToBuilding(pos, b) <= radius + 0.001;
}

export type InspectBoundedRangeResult = "IN_RANGE" | "TOO_CLOSE" | "OUT_OF_RANGE";

/**
 * Evaluates whether a Master using the circular Inspect Bounded Field action can scan `b`:
 * - Must satisfy hierarchical layer visibility down to Layer 0
 * - Master's 3-tile scan radius must overlap the building's 10-tile Bounded Field aura
 *   (`dist <= 10 + 3 = 13`, including standing right outside the building/door)
 */
export function evaluateInspectBoundedRange(
  _map: SectorMapData,
  masterPos: GridCoord,
  b: BuildingDefinition,
): InspectBoundedRangeResult {
  if (!canObserverSeeLayer(masterPos.z, 0)) return "OUT_OF_RANGE";
  const dist = distPointToBuilding(masterPos, b);
  if (dist <= BOUNDED_FIELD_AURA_RADIUS + INSPECT_BOUNDED_SCAN_RADIUS + 0.001) {
    return "IN_RANGE";
  }
  return "OUT_OF_RANGE";
}

export function isPlayerAllowedThroughBoundedField(
  field: AuthoritativeBoundedField,
  playerId: string,
): boolean {
  return (
    field.status !== "ACTIVE" ||
    field.ownerPlayerId === playerId ||
    field.breachedByPlayerIds.includes(playerId)
  );
}

/**
 * Returns Layer-0 `"x,y,0"` door tile keys that block movement & interior LOS for `playerId`.
 */
export function getBlockedDoorKeysForPlayer(
  map: SectorMapData,
  boundedFields: AuthoritativeBoundedField[],
  playerId: string,
): Set<string> {
  const blocked = new Set<string>();
  for (const field of boundedFields) {
    if (isPlayerAllowedThroughBoundedField(field, playerId)) continue;
    const building = map.buildings.find((b) => b.id === field.buildingId);
    if (!building) continue;
    for (const door of building.doors) {
      blocked.add(tileKey(door.x, door.y, 0));
    }
  }
  return blocked;
}

/**
 * Returns all Layer-0 door tile keys belonging to any ACTIVE Bounded Field (for NPCs).
 */
export function getAllActiveBoundedDoorKeys(
  map: SectorMapData,
  boundedFields: AuthoritativeBoundedField[],
): Set<string> {
  const blocked = new Set<string>();
  for (const field of boundedFields) {
    if (field.status !== "ACTIVE") continue;
    const building = map.buildings.find((b) => b.id === field.buildingId);
    if (!building) continue;
    for (const door of building.doors) {
      blocked.add(tileKey(door.x, door.y, 0));
    }
  }
  return blocked;
}

/**
 * Finds an adjacent walkable interior tile inside `b` next to `door`, falling back to `door`.
 */
export function getInteriorStepTileForDoor(
  map: SectorMapData,
  b: BuildingDefinition,
  door: { x: number; y: number },
): GridCoord {
  const ortho: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dy] of ortho) {
    const nx = door.x + dx;
    const ny = door.y + dy;
    const coord: GridCoord = { x: nx, y: ny, z: 0 };
    if (isPosInsideBuildingInterior(map, b, coord) && isTileWalkable(map, nx, ny, 0)) {
      return coord;
    }
  }
  return { x: door.x, y: door.y, z: 0 };
}

/**
 * Finds the closest active enemy Bounded Field adjacent to `pos` (Manhattan <= 2 on Layer 0)
 * that `viewerPlayerId` has analyzed to 100% (1000 pts) and has not yet breached.
 */
export function getNearbyBreachableBoundedField(
  map: SectorMapData,
  pos: GridCoord,
  fields: AuthoritativeBoundedField[],
  viewerPlayerId: string,
  notebookByTargetId: Map<string, NotebookProgressRecord>,
): {
  field: AuthoritativeBoundedField;
  building: BuildingDefinition;
  door: { x: number; y: number };
} | null {
  if (pos.z !== 0) return null;

  let best: {
    field: AuthoritativeBoundedField;
    building: BuildingDefinition;
    door: { x: number; y: number };
    dist: number;
  } | null = null;

  for (const field of fields) {
    if (field.status !== "ACTIVE") continue;
    if (isPlayerAllowedThroughBoundedField(field, viewerPlayerId)) continue;
    const nb = notebookByTargetId.get(field.ownerPlayerId);
    if ((nb?.basePts ?? 0) < BOUNDED_FIELD_BREACH_PTS) continue;

    const building = map.buildings.find((b) => b.id === field.buildingId);
    if (!building) continue;

    for (const door of building.doors) {
      const dist = Math.abs(pos.x - door.x) + Math.abs(pos.y - door.y);
      if (dist <= 2 && (!best || dist < best.dist)) {
        best = { field, building, door, dist };
      }
    }
  }

  return best ? { field: best.field, building: best.building, door: best.door } : null;
}

export function doesSquareOverlapBuilding(
  b: BuildingDefinition,
  center: { x: number; y: number },
  radius: number,
): boolean {
  const minX = center.x - radius;
  const maxX = center.x + radius;
  const minY = center.y - radius;
  const maxY = center.y + radius;
  return (
    maxX >= b.x &&
    minX < b.x + b.width &&
    maxY >= b.y &&
    minY < b.y + b.height
  );
}

export function doesTileListOverlapBuilding(
  b: BuildingDefinition,
  tiles: ReadonlyArray<{ x: number; y: number }>,
): boolean {
  return tiles.some((t) => isPosOnBuildingFootprint(b, t));
}

export interface BuildVisibleBoundedFieldsParams {
  map: SectorMapData;
  boundedFields: AuthoritativeBoundedField[];
  viewerPlayerId: string;
  viewerMasterId: string;
  viewerMasterInt: number;
  notebookByTargetId: Map<string, NotebookProgressRecord>;
  slotByPlayerId: Map<string, number>;
}

/**
 * Filters authoritative Bounded Fields strictly per client:
 * - Own fields are always visible.
 * - Rival fields remain completely omitted until viewer reaches >= 70% (700) Base Notebook analysis.
 * - `sealedDoorTiles` lists every active enemy door blocking `viewerPlayerId` regardless of %,
 *   keeping concealed (< 70%) doors indistinguishable from standard locked buildings.
 */
export function buildVisibleBoundedFieldsForViewer({
  map,
  boundedFields,
  viewerPlayerId,
  viewerMasterId,
  viewerMasterInt,
  notebookByTargetId,
  slotByPlayerId,
}: BuildVisibleBoundedFieldsParams): {
  visibleBoundedFields: VisibleBoundedField[];
  sealedDoorTiles: GridCoord[];
} {
  const visibleBoundedFields: VisibleBoundedField[] = [];
  const sealedDoorTiles: GridCoord[] = [];
  const sealedSeen = new Set<string>();
  const waverBonus = viewerMasterId === "waver" ? 20 : 0;

  for (const field of boundedFields) {
    const isOwn = field.ownerPlayerId === viewerPlayerId;
    const building = map.buildings.find((b) => b.id === field.buildingId);
    if (!building) continue;

    if (!isPlayerAllowedThroughBoundedField(field, viewerPlayerId)) {
      for (const door of building.doors) {
        const key = `${door.x},${door.y}`;
        if (!sealedSeen.has(key)) {
          sealedSeen.add(key);
          sealedDoorTiles.push({ x: door.x, y: door.y, z: 0 });
        }
      }
    }

    const basePts = notebookByTargetId.get(field.ownerPlayerId)?.basePts ?? 0;
    const revealed = isOwn || (field.status === "ACTIVE" && basePts >= BOUNDED_FIELD_REVEAL_PTS);
    if (!revealed) continue;

    const breachedBySelf = !isOwn && field.breachedByPlayerIds.includes(viewerPlayerId);
    const canSilentBreach =
      !isOwn &&
      field.status === "ACTIVE" &&
      !breachedBySelf &&
      basePts >= BOUNDED_FIELD_BREACH_PTS;

    visibleBoundedFields.push({
      publicFieldId: field.publicFieldId,
      buildingId: field.buildingId,
      sectorId: field.sectorId,
      isOwn,
      ...(isOwn ? {} : { ownerSlotIndex: slotByPlayerId.get(field.ownerPlayerId) }),
      level: field.level,
      hp: field.hp,
      hpMax: field.hpMax,
      status: field.status,
      buildTurnsRemaining: field.buildTurnsRemaining,
      upgradeTargetLevel: field.upgradeTargetLevel,
      upgradeTurnsRemaining: field.upgradeTurnsRemaining,
      auraRadius: BOUNDED_OWNER_SENSE_RADIUS[field.level],
      breachedBySelf,
      canSilentBreach,
      ...(canSilentBreach
        ? {
            breachTargetInt: computeBoundedBreachTarget(
              viewerMasterInt,
              field.level,
              waverBonus,
            ),
          }
        : {}),
    });
  }

  return { visibleBoundedFields, sealedDoorTiles };
}

export interface NightfallBoundedAlertOutput {
  id: string;
  recipientPlayerId: string;
  kind: "BOUNDED_DISTRICT_RUMOR";
  message: string;
  turnNumber: number;
}

export interface NightfallBoundedRollOutcome {
  fieldId: string;
  ownerPlayerId: string;
  sectorId: number;
  level: BoundedFieldLevel;
  roll: number;
  threshold: number;
  passed: boolean;
}

/**
 * Evaluates the start-of-night `1d100 < target` concealment check for every ACTIVE Bounded Field.
 * Higher levels have lower thresholds (harder to conceal). On failure, every alive player
 * currently in that district receives an alert warning that a Bounded Field may be present
 * without leaking the exact building or owner.
 */
export function evaluateNightfallBoundedRolls(params: {
  map: SectorMapData;
  boundedFields: AuthoritativeBoundedField[];
  players: Array<{
    playerId: string;
    pos: GridCoord;
    eliminated?: boolean;
    isDummy?: boolean;
  }>;
  turnNumber: number;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
}): {
  alerts: NightfallBoundedAlertOutput[];
  outcomes: NightfallBoundedRollOutcome[];
} {
  const {
    map,
    boundedFields,
    players,
    turnNumber,
    reactionCheckMode = "NORMAL",
    rng = Math.random,
  } = params;
  const alerts: NightfallBoundedAlertOutput[] = [];
  const outcomes: NightfallBoundedRollOutcome[] = [];
  const playerById = new Map(players.map((p) => [p.playerId, p]));

  for (const field of boundedFields) {
    if (field.status !== "ACTIVE") continue;
    const owner = playerById.get(field.ownerPlayerId);
    if (!owner || owner.eliminated) continue;

    const threshold = BOUNDED_NIGHT_CONCEAL_TARGET[field.level];
    const check = rollReactionAttributeCheck(threshold, reactionCheckMode, rng);
    const sectorDef = map.sectors?.find((s) => s.id === field.sectorId);
    const sectorLabel = sectorDef
      ? `Sector 0${sectorDef.id} (${sectorDef.name})`
      : `Sector 0${field.sectorId}`;

    outcomes.push({
      fieldId: field.id,
      ownerPlayerId: field.ownerPlayerId,
      sectorId: field.sectorId,
      level: field.level,
      roll: check.roll,
      threshold: check.threshold,
      passed: check.passed,
    });

    if (check.passed) continue;

    alerts.push({
      id: `alert_${turnNumber}_${field.ownerPlayerId}_night_leak_${field.id}`,
      recipientPlayerId: field.ownerPlayerId,
      kind: "BOUNDED_DISTRICT_RUMOR",
      message: `Nightfall Surge: Your Lv.${field.level} Bounded Field failed concealment (1d100: ${check.roll} >= ${check.threshold}) — Masters in ${sectorLabel} sensed arcane distortion in this area!`,
      turnNumber,
    });

    for (const other of players) {
      if (other.playerId === field.ownerPlayerId || other.eliminated || other.isDummy) {
        continue;
      }
      const otherSectorId = getSectorAt(map, other.pos.x, other.pos.y)?.id;
      if (otherSectorId !== field.sectorId) continue;

      alerts.push({
        id: `alert_${turnNumber}_${other.playerId}_night_rumor_${field.id}`,
        recipientPlayerId: other.playerId,
        kind: "BOUNDED_DISTRICT_RUMOR",
        message: `Arcane Distortion: Magical interference detected in ${sectorLabel} — a Bounded Field may be hidden in this district.`,
        turnNumber,
      });
    }
  }

  return { alerts, outcomes };
}
