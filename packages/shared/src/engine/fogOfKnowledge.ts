import type { ServantClass } from "../types/characters.js";
import type { GridCoord, SectorMapData } from "../types/map.js";
import { isImmuneToMagicSensors, type MercurySensorRecord, type SpySwarmRecord } from "./economyShops.js";
import type { DayPhase } from "./formulas.js";
import { isNpcActiveInPhase, type AuthoritativeNpcState } from "./npcSim.js";
import {
  evaluateHassanPresenceConcealmentVisibility,
  projectHassanCloneForViewer,
} from "./servants/hassanAssassin.js";
import type {
  IonioiArenaRecord,
  SummonedUnitRecord,
  VisibleSummonedUnit,
} from "./servants/types.js";
import { hasLineOfSight } from "./visibility.js";

export type ServantVisualState = "HIDDEN" | "CLASS" | "REVEALED";

export interface NotebookProgressRecord {
  masterPts: number;
  servantPts: number;
  basePts: number;
  servantIdentified: boolean;
}

/**
 * Redacted civilian/disguised entity representation sent to clients.
 * Contains ZERO playerId, displayName, masterId, or isNpc flags unless the viewer
 * has unlocked 100% (1000 pts) Master Highlight on that rival.
 */
export interface VisibleCivilianEntity {
  publicEntityId: string;
  appearanceId: string;
  pos: GridCoord;
  lastMoveDistance: number;
  sprintedLastTurn: boolean;
  /** Populated ONLY when viewer reached 100% (1000) Master discovery on this rival. */
  highlightedMasterName?: string;
  /** Collected via Investigate Person (NPC name or rival Player's false cover name; never triggers Master highlight or leaks NPC vs Player). */
  dossierName?: string;
  /** Populated ONLY when viewer reached >= 50% (500) Master discovery on this rival. */
  revealedBasicRange?: number;
  hp?: number;
  hpMax?: number;
  shield?: number;
  silenced?: boolean;
  rooted?: boolean;
  /** True when a deployed Mercury Sensor revealed this unit's Magic Circuit signature (breaks NPC disguise). */
  sensorDetected?: boolean;
  /** True when afflicted by Kariya's Insect Plague REVEALED debuff. */
  plagueRevealed?: boolean;
}

/**
 * Progressive 3-stage Servant view filtered strictly per client on the server:
 * - HIDDEN (0-199): shadow only (servantClass, servantId, trueName omitted)
 * - CLASS (200-999): class sprite only (servantId, trueName omitted)
 * - REVEALED (1000 or identified): full Servant identity & kit
 */
export interface VisibleServantEntity {
  publicServantId: string;
  visualState: ServantVisualState;
  pos: GridCoord;
  servantClass?: ServantClass;
  servantId?: string;
  trueName?: string;
  /** Populated ONLY when viewer reached >= 50% (500) Servant discovery on this rival. */
  revealedBasicRange?: number;
  hp?: number;
  hpMax?: number;
  shield?: number;
  invisibleAirActive?: boolean;
  rooted?: boolean;
  sensorDetected?: boolean;
  /** True when afflicted by Kariya's Insect Plague REVEALED debuff. */
  plagueRevealed?: boolean;
}

/**
 * Per-rival Notebook dossier entry built server-side with only unlocked fields.
 */
export interface ClientNotebookEntry {
  slotIndex: number;
  masterPts: number;
  servantPts: number;
  basePts: number;
  servantVisualState: ServantVisualState;
  revealedMasterName?: string;
  revealedMasterArchetype?: string;
  revealedMasterId?: string;
  masterHighlighted: boolean;
  revealedServantClass?: ServantClass;
  revealedServantId?: string;
  revealedServantName?: string;
  identifyAttemptedThisTurn?: boolean;
  identifyAttemptedToday?: boolean;
  baseRevealed?: boolean;
  baseBreachUnlocked?: boolean;
  /** Populated ONLY when basePts >= 700 (70% Base Notebook analysis). */
  revealedBaseActive?: boolean;
  revealedBaseLevel?: number;
  revealedBaseHp?: number;
  revealedBaseHpMax?: number;
  revealedBaseSectorId?: number;
}

/**
 * Privileged GM diagnostic payload attached ONLY when ENABLE_DEBUG_TOOLS=true
 * and the client explicitly toggles GM Highlight ON in DevPanel (F9).
 */
export interface DebugGmEntity {
  publicEntityId: string;
  entityKind: "PLAYER" | "NPC";
  pos: GridCoord;
  appearanceId: string;
  displayName?: string;
  masterId?: string;
  playerId?: string;
  lastMoveDistance: number;
  sprintedLastTurn: boolean;
}

export interface PlayerViewPlayerSource {
  slotIndex: number;
  playerId: string;
  publicEntityId: string;
  publicServantId: string;
  appearanceId: string;
  displayName: string;
  masterId: string;
  masterTitle: string;
  servantId: string;
  servantClass: ServantClass;
  servantTrueName: string;
  pos: GridCoord;
  lastMoveDistance: number;
  sprintedLastTurn: boolean;
  servantMaterialized: boolean;
  servantPos: GridCoord;
  hp?: number;
  hpMax?: number;
  shield?: number;
  silenced?: boolean;
  rooted?: boolean;
  servantHp?: number;
  servantHpMax?: number;
  servantShield?: number;
  invisibleAirActive?: boolean;
  servantRooted?: boolean;
  basicAttackRange?: number;
  servantBasicAttackRange?: number;
  presenceConcealed?: boolean;
  servantRevealed?: boolean;
  arondightActive?: boolean;
}

export interface BuildPlayerViewParams {
  map: SectorMapData;
  viewer: {
    playerId: string;
    pos: GridCoord;
    servantPos?: GridCoord | null;
  };
  allPlayers: PlayerViewPlayerSource[];
  npcs: AuthoritativeNpcState[];
  summons?: ReadonlyArray<SummonedUnitRecord>;
  ionioiArenas?: ReadonlyArray<IonioiArenaRecord>;
  notebookByTargetId?: Map<string, NotebookProgressRecord>;
  boundedFields?: ReadonlyArray<{
    ownerPlayerId: string;
    level: number;
    hp: number;
    hpMax: number;
    sectorId: number;
    status: string;
  }>;
  blockedDoors?: ReadonlySet<string>;
  openDoors?: ReadonlySet<string>;
  smokeTiles?: ReadonlySet<string>;
  extraVisionRadius?: number;
  domainVisionOrigin?: GridCoord | null;
  ownMercurySensors?: ReadonlyArray<MercurySensorRecord>;
  sensorDetectedTargetKeys?: ReadonlySet<string>;
  ownSpySwarm?: SpySwarmRecord | null;
  plagueRevealedTargetKeys?: ReadonlySet<string>;
  dayPhase?: DayPhase;
  day12UniversalHighlight?: boolean;
  inspectedDossierNamesByEntityId?: ReadonlyMap<string, string>;
  includeDebugGm: boolean;
}

/** Maps a Servant Notebook score (0..1000) to HIDDEN / CLASS / REVEALED. */
export function getServantVisualState(
  servantPts: number,
  identified = false,
): ServantVisualState {
  if (identified || servantPts >= 1000) return "REVEALED";
  if (servantPts >= 200) return "CLASS";
  return "HIDDEN";
}

/**
 * Server-side Fog of Knowledge & Interest Management filter:
 * - Evaluates strict 3-layer hierarchical LOS (Layer 0 -> 0, 1 -> 1/0, 2 -> 2/1/0 + interiors)
 * - Merges visible rival Masters (< 100% Notebook) and alive NPCs identically
 * - Emits materialized rival Servants strictly at their unlocked visual stage (HIDDEN / CLASS / REVEALED)
 * - Builds redacted per-rival Notebook entries sorted by slotIndex
 */
export function buildPlayerView({
  map,
  viewer,
  allPlayers,
  npcs,
  summons = [],
  ionioiArenas,
  notebookByTargetId = new Map(),
  boundedFields,
  blockedDoors,
  openDoors,
  smokeTiles,
  extraVisionRadius = 0,
  domainVisionOrigin = null,
  ownMercurySensors = [],
  sensorDetectedTargetKeys,
  ownSpySwarm = null,
  plagueRevealedTargetKeys,
  dayPhase = "DAY",
  day12UniversalHighlight = false,
  inspectedDossierNamesByEntityId,
  includeDebugGm,
}: BuildPlayerViewParams): {
  visibleCivilians: VisibleCivilianEntity[];
  visibleServants: VisibleServantEntity[];
  visibleSummons: VisibleSummonedUnit[];
  notebookEntries: ClientNotebookEntry[];
  debugGmEntities?: DebugGmEntity[];
} {
  const visibleCivilians: VisibleCivilianEntity[] = [];
  const visibleServants: VisibleServantEntity[] = [];
  const visibleSummons: VisibleSummonedUnit[] = [];
  const notebookEntries: ClientNotebookEntry[] = [];

  const ownActiveHassanClones = summons.filter(
    (s) =>
      s.ownerPlayerId === viewer.playerId &&
      s.hp > 0 &&
      s.turnsRemaining > 0 &&
      (s.kind === "HASSAN_RECON_CLONE" || s.kind === "HASSAN_ZABANIYA_CLONE"),
  );

  const viewerHasLos = (targetPos: GridCoord): boolean =>
    hasLineOfSight(
      map,
      viewer.pos,
      targetPos,
      blockedDoors,
      smokeTiles,
      extraVisionRadius,
      ionioiArenas,
      openDoors,
    ).visible ||
    Boolean(
      viewer.servantPos &&
        hasLineOfSight(
          map,
          viewer.servantPos,
          targetPos,
          blockedDoors,
          smokeTiles,
          extraVisionRadius,
          ionioiArenas,
          openDoors,
        ).visible,
    ) ||
    ownActiveHassanClones.some(
      (clone) =>
        hasLineOfSight(
          map,
          clone.pos,
          targetPos,
          blockedDoors,
          smokeTiles,
          extraVisionRadius,
          ionioiArenas,
          openDoors,
        ).visible,
    ) ||
    Boolean(
      domainVisionOrigin &&
        hasLineOfSight(
          map,
          domainVisionOrigin,
          targetPos,
          blockedDoors,
          smokeTiles,
          Math.max(3, extraVisionRadius),
          ionioiArenas,
          openDoors,
        ).visible,
    ) ||
    Boolean(
      ownSpySwarm &&
        ownSpySwarm.turnsRemaining > 0 &&
        ownSpySwarm.pos.z === targetPos.z &&
        Math.hypot(targetPos.x - ownSpySwarm.pos.x, targetPos.y - ownSpySwarm.pos.y) <=
          ownSpySwarm.visionRadius + 0.25 &&
        hasLineOfSight(
          map,
          ownSpySwarm.pos,
          targetPos,
          blockedDoors,
          smokeTiles,
          0,
          ionioiArenas,
          openDoors,
        ).visible,
    );

  const viewerPositions: GridCoord[] = [viewer.pos];
  if (viewer.servantPos) viewerPositions.push(viewer.servantPos);

  const isDetectedByOwnSensor = (targetPos: GridCoord, targetMasterId: string): boolean => {
    if (isImmuneToMagicSensors(targetMasterId)) return false;
    return ownMercurySensors.some(
      (s) =>
        s.pos.z === targetPos.z &&
        Math.hypot(targetPos.x - s.pos.x, targetPos.y - s.pos.y) <= s.radius + 0.5,
    );
  };

  for (const player of allPlayers) {
    if (player.playerId === viewer.playerId) continue;

    const record = notebookByTargetId.get(player.playerId) ?? {
      masterPts: 0,
      servantPts: 0,
      basePts: 0,
      servantIdentified: false,
    };
    const visualState = getServantVisualState(record.servantPts, record.servantIdentified);
    const masterHighlighted = record.masterPts >= 1000;
    const baseRevealed = record.basePts >= 700;
    const rivalActiveField =
      baseRevealed && boundedFields
        ? boundedFields.find(
            (f) => f.ownerPlayerId === player.playerId && f.status === "ACTIVE",
          )
        : undefined;

    // Notebook entry with strictly unlocked fields only
    const entry: ClientNotebookEntry = {
      slotIndex: player.slotIndex,
      masterPts: record.masterPts,
      servantPts: record.servantPts,
      basePts: record.basePts,
      servantVisualState: visualState,
      masterHighlighted,
      baseRevealed,
      baseBreachUnlocked: record.basePts >= 1000,
      ...(baseRevealed && boundedFields
        ? rivalActiveField
          ? {
              revealedBaseActive: true,
              revealedBaseLevel: rivalActiveField.level,
              revealedBaseHp: rivalActiveField.hp,
              revealedBaseHpMax: rivalActiveField.hpMax,
              revealedBaseSectorId: rivalActiveField.sectorId,
            }
          : { revealedBaseActive: false }
        : {}),
      ...(masterHighlighted ? { revealedMasterName: player.displayName } : {}),
      ...(record.masterPts >= 750
        ? {
            revealedMasterArchetype: player.masterTitle,
            revealedMasterId: player.masterId,
          }
        : {}),
      ...(visualState !== "HIDDEN" ? { revealedServantClass: player.servantClass } : {}),
      ...(visualState === "REVEALED"
        ? {
            revealedServantId: player.servantId,
            revealedServantName: player.servantTrueName,
          }
        : {}),
    };
    notebookEntries.push(entry);

    // Master LOS, Mercury Sensor, or Insect Plague REVEALED check (Ryuunosuke is immune to sensors, not Plague Reveal)
    const masterSensorDetected =
      !isImmuneToMagicSensors(player.masterId) &&
      (isDetectedByOwnSensor(player.pos, player.masterId) ||
        Boolean(sensorDetectedTargetKeys?.has(`MASTER:${player.playerId}`)));
    const masterPlagueRevealed = Boolean(
      plagueRevealedTargetKeys?.has(`MASTER:${player.playerId}`),
    );

    if (viewerHasLos(player.pos) || masterSensorDetected || masterPlagueRevealed) {
      const dossierName = inspectedDossierNamesByEntityId?.get(player.publicEntityId);
      visibleCivilians.push({
        publicEntityId: player.publicEntityId,
        appearanceId: player.appearanceId,
        pos: { ...player.pos },
        lastMoveDistance: player.lastMoveDistance,
        sprintedLastTurn: player.sprintedLastTurn,
        ...(masterHighlighted
          ? { highlightedMasterName: player.displayName }
          : day12UniversalHighlight
            ? { highlightedMasterName: `Rival Master #${player.slotIndex}` }
            : {}),
        ...(dossierName ? { dossierName } : {}),
        ...(record.masterPts >= 500 && player.basicAttackRange !== undefined
          ? { revealedBasicRange: player.basicAttackRange }
          : {}),
        ...(masterHighlighted && player.hp !== undefined
          ? { hp: player.hp, hpMax: player.hpMax }
          : {}),
        ...(player.shield ? { shield: player.shield } : {}),
        ...(player.silenced ? { silenced: true } : {}),
        ...(player.rooted ? { rooted: true } : {}),
        ...(masterSensorDetected ? { sensorDetected: true } : {}),
        ...(masterPlagueRevealed ? { plagueRevealed: true } : {}),
      });
    }

    // Materialized Servant LOS, Mercury Sensor, or Insect Plague REVEALED check
    const servantSensorDetected =
      player.servantMaterialized &&
      (ownMercurySensors.some(
        (s) =>
          s.pos.z === player.servantPos.z &&
          Math.hypot(player.servantPos.x - s.pos.x, player.servantPos.y - s.pos.y) <=
            s.radius + 0.5,
      ) ||
        Boolean(sensorDetectedTargetKeys?.has(`SERVANT:${player.playerId}`)));
    const servantPlagueRevealed =
      player.servantMaterialized &&
      Boolean(
        player.servantRevealed ||
          plagueRevealedTargetKeys?.has(`SERVANT:${player.playerId}`),
      );
    const hasLosToServant = player.servantMaterialized && viewerHasLos(player.servantPos);
    const servantVisible =
      player.servantMaterialized &&
      (player.servantId === "hassan"
        ? evaluateHassanPresenceConcealmentVisibility({
            hassanPos: player.servantPos,
            presenceConcealed: player.presenceConcealed ?? true,
            viewerPositions,
            viewerHasLos: hasLosToServant,
            detectedBySensor: servantSensorDetected,
            revealedByStatus: servantPlagueRevealed,
          }).visible
        : hasLosToServant || servantSensorDetected || servantPlagueRevealed);

    if (servantVisible) {
      const effectiveVisualState: ServantVisualState = player.arondightActive
        ? "REVEALED"
        : visualState;
      const visibleServant: VisibleServantEntity = {
        publicServantId: player.publicServantId,
        visualState: effectiveVisualState,
        pos: { ...player.servantPos },
        ...(record.servantPts >= 500 && player.servantBasicAttackRange !== undefined
          ? { revealedBasicRange: player.servantBasicAttackRange }
          : {}),
        ...(record.servantPts >= 750 && player.servantHp !== undefined
          ? { hp: player.servantHp, hpMax: player.servantHpMax }
          : {}),
        ...(player.servantShield ? { shield: player.servantShield } : {}),
        ...(player.invisibleAirActive ? { invisibleAirActive: true } : {}),
        ...(player.servantRooted ? { rooted: true } : {}),
        ...(servantSensorDetected ? { sensorDetected: true } : {}),
        ...(servantPlagueRevealed ? { plagueRevealed: true } : {}),
      };
      if (effectiveVisualState === "CLASS" || effectiveVisualState === "REVEALED") {
        visibleServant.servantClass = player.servantClass;
      }
      if (effectiveVisualState === "REVEALED") {
        visibleServant.servantId = player.servantId;
        visibleServant.trueName = player.servantTrueName;
      }
      visibleServants.push(visibleServant);
    }
  }

  for (const npc of npcs) {
    if (!isNpcActiveInPhase(npc, dayPhase)) continue;
    if (!viewerHasLos(npc.pos)) continue;

    const dossierName = inspectedDossierNamesByEntityId?.get(npc.publicEntityId);
    visibleCivilians.push({
      publicEntityId: npc.publicEntityId,
      appearanceId: npc.appearanceId,
      pos: { ...npc.pos },
      lastMoveDistance: npc.lastMoveDistance,
      sprintedLastTurn: false,
      ...(dossierName ? { dossierName } : {}),
    });
  }

  for (const summon of summons) {
    if (summon.hp <= 0 || summon.turnsRemaining <= 0) continue;
    const isOwn = summon.ownerPlayerId === viewer.playerId;
    const owner = allPlayers.find((p) => p.playerId === summon.ownerPlayerId);

    if (!isOwn) {
      let hasLos = false;
      if (summon.footprintRadius > 0) {
        for (let dy = -summon.footprintRadius; dy <= summon.footprintRadius && !hasLos; dy++) {
          for (let dx = -summon.footprintRadius; dx <= summon.footprintRadius && !hasLos; dx++) {
            if (
              viewerHasLos({
                x: summon.pos.x + dx,
                y: summon.pos.y + dy,
                z: summon.pos.z,
              })
            ) {
              hasLos = true;
            }
          }
        }
      } else {
        hasLos = viewerHasLos(summon.pos);
      }

      const summonSensorDetected =
        ownMercurySensors.some(
          (s) =>
            s.pos.z === summon.pos.z &&
            Math.hypot(summon.pos.x - s.pos.x, summon.pos.y - s.pos.y) <= s.radius + 0.5,
        ) || Boolean(sensorDetectedTargetKeys?.has(`SUMMON:${summon.id}`));
      const summonPlagueRevealed = Boolean(
        plagueRevealedTargetKeys?.has(`SUMMON:${summon.id}`),
      );
      if (!hasLos && !summonSensorDetected && !summonPlagueRevealed) {
        continue;
      }
    }

    if (summon.spoofOwnerHp) {
      const ownerRecord = owner
        ? (notebookByTargetId.get(owner.playerId) ?? {
            masterPts: 0,
            servantPts: 0,
            basePts: 0,
            servantIdentified: false,
          })
        : undefined;
      const ownerVisualState: ServantVisualState | undefined = owner
        ? owner.arondightActive
          ? "REVEALED"
          : getServantVisualState(
              ownerRecord?.servantPts ?? 0,
              ownerRecord?.servantIdentified ?? false,
            )
        : undefined;
      visibleSummons.push(
        projectHassanCloneForViewer(
          summon,
          owner?.servantHp ?? summon.hp,
          owner?.servantHpMax ?? summon.hpMax,
          isOwn,
          isOwn ? owner?.slotIndex : undefined,
          !isOwn && owner && ownerVisualState && ownerRecord
            ? {
                visualState: ownerVisualState,
                servantClass: owner.servantClass,
                trueName: owner.servantTrueName,
                showHp: ownerRecord.servantPts >= 750 && owner.servantHp !== undefined,
              }
            : undefined,
        ),
      );
    } else {
      visibleSummons.push({
        publicEntityId: summon.publicEntityId,
        isOwn,
        ...(isOwn && owner ? { ownerSlotIndex: owner.slotIndex } : {}),
        kind: summon.kind,
        pos: { ...summon.pos },
        hp: summon.hp,
        hpMax: summon.hpMax,
        canAttack: summon.canAttack,
        canInvestigate: summon.canInvestigate,
        footprintRadius: summon.footprintRadius,
        turnsRemaining: summon.turnsRemaining,
      });
    }
  }

  visibleCivilians.sort((a, b) => a.publicEntityId.localeCompare(b.publicEntityId));
  visibleServants.sort((a, b) => a.publicServantId.localeCompare(b.publicServantId));
  visibleSummons.sort((a, b) => a.publicEntityId.localeCompare(b.publicEntityId));
  notebookEntries.sort((a, b) => a.slotIndex - b.slotIndex);

  if (!includeDebugGm) {
    return { visibleCivilians, visibleServants, visibleSummons, notebookEntries };
  }

  const debugGmEntities: DebugGmEntity[] = [];
  for (const player of allPlayers) {
    if (player.playerId === viewer.playerId) continue;
    debugGmEntities.push({
      publicEntityId: player.publicEntityId,
      entityKind: "PLAYER",
      pos: { ...player.pos },
      appearanceId: player.appearanceId,
      displayName: player.displayName,
      masterId: player.masterId,
      playerId: player.playerId,
      lastMoveDistance: player.lastMoveDistance,
      sprintedLastTurn: player.sprintedLastTurn,
    });
  }
  for (const npc of npcs) {
    if (!isNpcActiveInPhase(npc, dayPhase)) continue;
    debugGmEntities.push({
      publicEntityId: npc.publicEntityId,
      entityKind: "NPC",
      pos: { ...npc.pos },
      appearanceId: npc.appearanceId,
      lastMoveDistance: npc.lastMoveDistance,
      sprintedLastTurn: false,
    });
  }

  return { visibleCivilians, visibleServants, visibleSummons, notebookEntries, debugGmEntities };
}
