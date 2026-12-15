import { getBuildingAt, isTileWalkable } from "../data/maps/mvpSector.js";
import type { ServantStats } from "../types/characters.js";
import type { GridCoord, SectorMapData } from "../types/map.js";
import type { AuthoritativeBoundedField } from "./boundedFields.js";
import { isPosInsideBuildingInterior } from "./boundedFields.js";
import type { NotebookProgressRecord } from "./fogOfKnowledge.js";
import type { DayPhase } from "./formulas.js";
import { hasLineOfSight, tileKey } from "./visibility.js";

export const STARTING_COMMAND_SEALS = 3;
export const STARTING_DEATHSTRUCK_TOKENS = 3;
export const DEATHSTRUCK_DURATION_TURNS = 2;
export const COMMAND_SEAL_TELEPORT_RANGE = 10;
export const COMMAND_SEAL_OVERDRIVE_TURNS = 3;
export const COMMAND_SEAL_OVERDRIVE_MULTIPLIER = 1.3;

export const SLEEP_MASTER_HP_PCT = 0.15;
export const SLEEP_MASTER_HP_MIN = 20;
export const SLEEP_MASTER_MANA_PCT = 0.15;
export const SLEEP_MASTER_MANA_MIN = 20;
export const SLEEP_MASTER_STAMINA_FLAT = 35;
export const SLEEP_SERVANT_HEAL_PCT = 0.12;
export const SLEEP_SERVANT_HEAL_MANA_COST = 15;
export const SLEEP_AMBUSH_DAMAGE_MULTIPLIER = 2.0;

export const ANTI_CAMPING_START_DAY = 3;
export const ANTI_CAMPING_THRESHOLD_TURNS = 24;
export const CHURCH_CONTRACT_REWARD_SEALS = 1;
export const CHURCH_CONTRACT_REWARD_YEN = 200;

export type CommandSealKind = "RECHARGE" | "TELEPORT" | "OVERDRIVE";

export interface CommandSealActivationRecord {
  id: string;
  turnNumber: number;
  casterPlayerId: string;
  sealKind: CommandSealKind;
  effectTitle: string;
  effectSummary: string;
  recipientPlayerIds: string[];
}

export type ChurchContractReason = "CAMPING" | "DAYTIME_REPEAT_OFFENSE";
export type ChurchContractStatus = "ACTIVE" | "COMPLETED" | "EXPIRED";

export interface AuthoritativeChurchContract {
  id: string;
  targetPlayerId: string;
  targetSlotIndex: number;
  reason: ChurchContractReason;
  sectorId: number;
  sectorName: string;
  createdTurn: number;
  rewardSeals: number;
  rewardYen: number;
  acceptedByPlayerIds: string[];
  status: ChurchContractStatus;
  completedByPlayerId?: string;
}

/**
 * Client-redacted Church Seal Contract DTO:
 * - Never includes `targetPlayerId` or `completedByPlayerId`.
 * - Displays rival name only when viewer has >= 50% (500) Master Notebook analysis.
 */
export interface VisibleChurchContract {
  id: string;
  targetSlotIndex: number;
  targetLabel: string;
  reason: ChurchContractReason;
  detailsRevealed: boolean;
  sectorId?: number;
  sectorName?: string;
  createdTurn: number;
  rewardSeals: number;
  rewardYen: number;
  isTargetSelf: boolean;
  acceptedBySelf: boolean;
  acceptedCount: number;
  status: ChurchContractStatus;
}

export type SleepCheckResult =
  | {
      ok: true;
      locationKind: "HOTEL" | "OWN_BASE";
      locationLabel: string;
    }
  | {
      ok: false;
      reason: string;
    };

export interface EffectiveServantStatOptions {
  madEnhancementActive?: boolean;
  arondightActive?: boolean;
  profaneRitualActive?: boolean;
}

/**
 * Returns Servant stats scaled by `+30%` when Command Seal Power Overdrive is active,
 * `-15% AGI / -10% AIM` when afflicted by Tokiomi's Gandr curse,
 * `+15% STR / +15% AGI` when buffed by Kariya's Blood Sacrifice,
 * `-15% AGI / -15% AIM` when afflicted by Diarmuid's Love Spot,
 * `+120 STR / +100 AGI` when Lancelot's Mad Enhancement (C) is active,
 * `STR/END/AGI = 960 (S+)` when Lancelot's Arondight is active,
 * and `-20% AIM` when inside Gilles's Profane Ritual.
 */
export function getEffectiveServantStats(
  baseStats: ServantStats,
  overdriveActive: boolean,
  gandrCursed = false,
  bloodSacrificeActive = false,
  loveSpotActive = false,
  opts?: EffectiveServantStatOptions,
): ServantStats {
  const madEnhancementActive = Boolean(opts?.madEnhancementActive);
  const arondightActive = Boolean(opts?.arondightActive);
  const profaneRitualActive = Boolean(opts?.profaneRitualActive);

  if (
    !overdriveActive &&
    !gandrCursed &&
    !bloodSacrificeActive &&
    !loveSpotActive &&
    !madEnhancementActive &&
    !arondightActive &&
    !profaneRitualActive
  ) {
    return baseStats;
  }

  const m = overdriveActive ? COMMAND_SEAL_OVERDRIVE_MULTIPLIER : 1;
  const strFactor = bloodSacrificeActive ? 1.15 : 1;
  const agiDebuffFactor = (gandrCursed ? 0.85 : 1) * (loveSpotActive ? 0.85 : 1);
  const aimFactor =
    (gandrCursed ? 0.9 : 1) *
    (loveSpotActive ? 0.85 : 1) *
    (profaneRitualActive ? 0.8 : 1);

  let str = Math.round(baseStats.str * m * strFactor) + (madEnhancementActive ? 120 : 0);
  let end = Math.round(baseStats.end * m);
  let agi: number;
  if (arondightActive) {
    str = 960;
    end = 960;
    agi = Math.round(960 * agiDebuffFactor);
  } else {
    const agiFactor =
      (gandrCursed ? 0.85 : 1) *
      (bloodSacrificeActive ? 1.15 : 1) *
      (loveSpotActive ? 0.85 : 1);
    const madAgiBonus = madEnhancementActive ? Math.round(100 * agiDebuffFactor) : 0;
    agi = Math.round(baseStats.agi * m * agiFactor) + madAgiBonus;
  }

  return {
    str,
    end,
    agi,
    mana: Math.round(baseStats.mana * m),
    lck: Math.round(baseStats.lck * m),
    aim: Math.round(baseStats.aim * m * aimFactor),
  };
}

/**
 * B.B.'s Self-Modification (EX) passive reduces incoming debuff/CC durations by 1 turn (minimum 1 turn).
 */
export function applySelfModificationDuration(servantId: string, turns: number): number {
  if (servantId === "bb") {
    return Math.max(1, turns - 1);
  }
  return turns;
}

/**
 * Returns true iff `pos` is inside the Church (Neutral Zone) building interior.
 */
export function isInsideChurchBuilding(map: SectorMapData, pos: GridCoord): boolean {
  const b = getBuildingAt(map, pos.x, pos.y);
  if (!b || b.shopType !== "CHURCH") return false;
  return isPosInsideBuildingInterior(map, b, pos);
}

/**
 * Checks whether a Master is eligible to initiate or sustain Sleep:
 * - Night phase only (`dayPhase === "NIGHT"`)
 * - Out of Combat (`!inCombat`)
 * - Standing inside a Public Hotel OR own ACTIVE Bounded Field interior
 */
export function canMasterSleepAt(
  map: SectorMapData,
  pos: GridCoord,
  dayPhase: DayPhase,
  inCombat: boolean,
  ownField: Pick<AuthoritativeBoundedField, "buildingId" | "status" | "sectorId"> | null | undefined,
): SleepCheckResult {
  if (dayPhase !== "NIGHT") {
    return {
      ok: false,
      reason: "Rest is only permitted during the Night phase (18:00–06:00).",
    };
  }
  if (inCombat) {
    return {
      ok: false,
      reason: "Cannot go to sleep while in Combat.",
    };
  }
  const b = getBuildingAt(map, pos.x, pos.y);
  if (!b || !isPosInsideBuildingInterior(map, b, pos)) {
    return {
      ok: false,
      reason: "Enter a Public Hotel or your own Bounded Field interior to sleep.",
    };
  }
  if (b.category === "HOTEL") {
    return {
      ok: true,
      locationKind: "HOTEL",
      locationLabel: b.name,
    };
  }
  if (ownField && ownField.status === "ACTIVE" && ownField.buildingId === b.id) {
    return {
      ok: true,
      locationKind: "OWN_BASE",
      locationLabel: `Bounded Field (Sector 0${ownField.sectorId})`,
    };
  }
  return {
    ok: false,
    reason: "Only Public Hotels or your own active Bounded Field support Sleep.",
  };
}

/**
 * Validates Tactical Teleport (`<= 10` tiles from Master's current position):
 * - Target tile must be walkable, within 10 tiles Euclidean, and strictly inside Master LOS
 *   (blocks teleporting through walls, roofs, closed interiors, or sealed Bounded Fields)
 * - Optional `occupiedKeys` avoids landing directly onto another unit
 */
export function isValidCommandSealTeleportTarget(
  map: SectorMapData,
  masterPos: GridCoord,
  targetTile: GridCoord,
  blockedDoors?: ReadonlySet<string>,
  occupiedKeys?: ReadonlySet<string>,
): boolean {
  const dist = Math.hypot(targetTile.x - masterPos.x, targetTile.y - masterPos.y);
  if (dist > COMMAND_SEAL_TELEPORT_RANGE + 0.5) return false;
  if (!isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z)) return false;
  if (!hasLineOfSight(map, masterPos, targetTile, blockedDoors).visible) {
    return false;
  }

  if (occupiedKeys?.has(tileKey(targetTile.x, targetTile.y, targetTile.z))) {
    return false;
  }

  if (blockedDoors && blockedDoors.size > 0) {
    const b = getBuildingAt(map, targetTile.x, targetTile.y);
    if (b && isPosInsideBuildingInterior(map, b, targetTile)) {
      const sealed = b.doors.some((d) => blockedDoors.has(tileKey(d.x, d.y, 0)));
      if (sealed) return false;
    }
  }

  return true;
}

const SEAL_ADJ_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * Picks a nearby walkable landing tile on `masterDest.z` for a materialized Servant
 * during Command Seal Tactical Teleport, falling back to `masterDest` if surrounded.
 */
export function findCommandSealServantTile(
  map: SectorMapData,
  masterDest: GridCoord,
  occupiedKeys: ReadonlySet<string>,
  blockedDoors?: ReadonlySet<string>,
): GridCoord {
  const destB = getBuildingAt(map, masterDest.x, masterDest.y);
  for (const [dx, dy] of SEAL_ADJ_OFFSETS) {
    const nx = masterDest.x + dx;
    const ny = masterDest.y + dy;
    const candidate: GridCoord = { x: nx, y: ny, z: masterDest.z };
    if (!isTileWalkable(map, nx, ny, masterDest.z)) continue;
    if (occupiedKeys.has(tileKey(nx, ny, masterDest.z))) continue;
    if (blockedDoors && blockedDoors.size > 0) {
      const b = getBuildingAt(map, nx, ny);
      if (b && isPosInsideBuildingInterior(map, b, candidate)) {
        if (b.doors.some((d) => blockedDoors.has(tileKey(d.x, d.y, 0)))) continue;
      }
    }
    // Prefer keeping Servant on same interior/outdoor space if Master landed inside
    if (destB && isPosInsideBuildingInterior(map, destB, masterDest)) {
      if (!isPosInsideBuildingInterior(map, destB, candidate)) continue;
    }
    return candidate;
  }
  return { ...masterDest };
}

/**
 * Filters authoritative Church Seal Contracts per client against Fog of Knowledge & Church presence.
 * Sector & target dossier details are ONLY revealed when standing inside Sector 06 Church
 * (or after accepting the contract / if you are the bounty target).
 */
export function buildVisibleChurchContractsForViewer(params: {
  contracts: ReadonlyArray<AuthoritativeChurchContract>;
  viewerPlayerId: string;
  viewerInsideChurch?: boolean;
  playersMeta: ReadonlyArray<{ playerId: string; displayName: string }>;
  notebookByTargetId: ReadonlyMap<string, NotebookProgressRecord>;
}): VisibleChurchContract[] {
  const nameById = new Map(params.playersMeta.map((p) => [p.playerId, p.displayName]));
  const inChurch = Boolean(params.viewerInsideChurch);

  return params.contracts.map((c) => {
    const isTargetSelf = c.targetPlayerId === params.viewerPlayerId;
    const acceptedBySelf = c.acceptedByPlayerIds.includes(params.viewerPlayerId);
    const detailsRevealed = inChurch || acceptedBySelf || isTargetSelf;
    const nbPts = params.notebookByTargetId.get(c.targetPlayerId)?.masterPts ?? 0;
    const knownName = nbPts >= 1000 ? nameById.get(c.targetPlayerId) : undefined;
    const targetLabel = !detailsRevealed
      ? "Classified Bounty (Visit Church)"
      : isTargetSelf
        ? "You (Bounty Target)"
        : knownName
          ? knownName
          : `Unidentified Master #${c.targetSlotIndex}`;

    return {
      id: c.id,
      targetSlotIndex: c.targetSlotIndex,
      targetLabel,
      reason: c.reason,
      detailsRevealed,
      ...(detailsRevealed ? { sectorId: c.sectorId, sectorName: c.sectorName } : {}),
      createdTurn: c.createdTurn,
      rewardSeals: c.rewardSeals,
      rewardYen: c.rewardYen,
      isTargetSelf,
      acceptedBySelf,
      acceptedCount: c.acceptedByPlayerIds.length,
      status: c.status,
    };
  });
}

export interface ClientCommandSealNoticeResult {
  id: string;
  turnNumber: number;
  sealKind: CommandSealKind;
  isSelf: boolean;
  casterLabel: string;
  effectTitle: string;
  effectSummary: string;
  durationMs: number;
}

/**
 * Formats combat LOS Command Seal activations per viewer respecting Fog of Knowledge.
 */
export function buildCommandSealNoticesForViewer(params: {
  records: ReadonlyArray<CommandSealActivationRecord>;
  viewerPlayerId: string;
  playersMeta: ReadonlyArray<{ playerId: string; displayName: string }>;
  notebookByTargetId: ReadonlyMap<string, NotebookProgressRecord>;
}): ClientCommandSealNoticeResult[] {
  const nameById = new Map(params.playersMeta.map((p) => [p.playerId, p.displayName]));
  const notices: ClientCommandSealNoticeResult[] = [];

  for (const rec of params.records) {
    if (!rec.recipientPlayerIds.includes(params.viewerPlayerId)) continue;
    const isSelf = rec.casterPlayerId === params.viewerPlayerId;
    const nbPts = params.notebookByTargetId.get(rec.casterPlayerId)?.masterPts ?? 0;
    const casterLabel = isSelf
      ? "Your Command Seal"
      : nbPts >= 1000
        ? (nameById.get(rec.casterPlayerId) ?? "Enemy Master")
        : "Enemy Master";

    notices.push({
      id: rec.id,
      turnNumber: rec.turnNumber,
      sealKind: rec.sealKind,
      isSelf,
      casterLabel,
      effectTitle: rec.effectTitle,
      effectSummary: rec.effectSummary,
      durationMs: 6000,
    });
  }

  return notices;
}
