import { getSectorAt } from "../data/maps/cityMap.js";
import type { GridCoord, SectorMapData } from "../types/map.js";
import type { DistrictRosterCount, EndgameEscalationState } from "../types/protocol.js";
import type { ActiveStatus, EliminationRecord, PersonalAlertRecord } from "./effectRunner.js";
import type { NotebookProgressRecord } from "./fogOfKnowledge.js";
import type { DayPhase } from "./formulas.js";
import { DEATHSTRUCK_DURATION_TURNS, STARTING_DEATHSTRUCK_TOKENS } from "./sleepAndSeals.js";

export interface EndgameEscalationPlayerSource {
  playerId: string;
  slotIndex: number;
  displayName: string;
  masterTitle?: string;
  pos: GridCoord;
  eliminated: boolean;
}

export interface BuildEndgameEscalationParams {
  map: SectorMapData;
  day: number;
  dayPhase: DayPhase;
  grailSectorId: number;
  players: ReadonlyArray<EndgameEscalationPlayerSource>;
  viewerPlayerId: string;
  notebookByTargetId?: ReadonlyMap<string, NotebookProgressRecord>;
}

export interface GrailStormDrainPlayer {
  playerId: string;
  displayName?: string;
  pos: GridCoord;
  hp: number;
  hpMax: number;
  mana: number;
  manaMax: number;
  eliminated: boolean;
  servantMaterialized: boolean;
  servantPos: GridCoord;
  servantHp: number;
  servantHpMax: number;
  servantMana: number;
  servantManaMax: number;
  masterStatuses?: ActiveStatus[];
  deathstruckTokens?: number;
  deathstruckUsedDay?: number | null;
}

export interface ApplyDay14GrailStormDrainParams {
  map: SectorMapData;
  day: number;
  dayPhase: DayPhase;
  grailSectorId: number;
  turnNumber: number;
  players: GrailStormDrainPlayer[];
}

export interface ApplyDay14GrailStormDrainResult {
  active: boolean;
  details: string[];
  alerts: PersonalAlertRecord[];
  eliminations: EliminationRecord[];
}

/**
 * Deterministically selects the Greater Grail district (Sector 1..9) from the room seed.
 */
export function pickGrailSectorId(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 9) + 1;
}

export function isDay14GrailStormActive(day: number, dayPhase: DayPhase): boolean {
  return (day === 14 && dayPhase === "NIGHT") || day > 14;
}

/**
 * Builds the per-viewer Endgame Escalation state:
 * - Day 10+: District alive Master counts (1..9) + Fog-redacted known Masters (100% Notebook only)
 * - Day 12+: Greater Grail District reveal
 * - Day 14 Night+: Grail Storm active flag
 */
export function buildEndgameEscalationForViewer({
  map,
  day,
  dayPhase,
  grailSectorId,
  players,
  viewerPlayerId,
  notebookByTargetId,
}: BuildEndgameEscalationParams): EndgameEscalationState {
  const day10Active = day >= 10;
  const day12Active = day >= 12;
  const day14NightActive = isDay14GrailStormActive(day, dayPhase);

  const resolvedGrailSectorId = day12Active ? grailSectorId : null;
  const resolvedGrailSectorName = day12Active
    ? (map.sectors?.find((s) => s.id === grailSectorId)?.name ?? `Sector ${grailSectorId}`)
    : null;

  const districtCounts: DistrictRosterCount[] = [];
  if (day10Active) {
    const aliveBySector = new Map<number, EndgameEscalationPlayerSource[]>();
    for (const p of players) {
      if (p.eliminated) continue;
      const sector = getSectorAt(map, p.pos.x, p.pos.y);
      if (!sector) continue;
      const list = aliveBySector.get(sector.id);
      if (list) {
        list.push(p);
      } else {
        aliveBySector.set(sector.id, [p]);
      }
    }

    for (let sectorId = 1; sectorId <= 9; sectorId++) {
      const inSector = aliveBySector.get(sectorId) ?? [];
      const knownMasters = inSector
        .filter((p) => {
          if (p.playerId === viewerPlayerId) return true;
          const nb = notebookByTargetId?.get(p.playerId);
          return (nb?.masterPts ?? 0) >= 1000;
        })
        .map((p) => ({
          slotIndex: p.slotIndex,
          displayName: p.displayName,
          ...(p.masterTitle ? { masterTitle: p.masterTitle } : {}),
        }));

      districtCounts.push({
        sectorId,
        aliveMasterCount: inSector.length,
        knownMasters,
      });
    }
  }

  return {
    day10Active,
    day12Active,
    day14NightActive,
    grailSectorId: resolvedGrailSectorId,
    grailSectorName: resolvedGrailSectorName,
    districtCounts,
  };
}

/**
 * Applies the Day 14 Night+ Greater Grail Storm drain (-15% Max HP & -15% Max Mana per turn)
 * to any alive Master and materialized Servant outside the Grail District.
 */
export function applyDay14GrailStormDrain({
  map,
  day,
  dayPhase,
  grailSectorId,
  turnNumber,
  players,
}: ApplyDay14GrailStormDrainParams): ApplyDay14GrailStormDrainResult {
  if (!isDay14GrailStormActive(day, dayPhase)) {
    return { active: false, details: [], alerts: [], eliminations: [] };
  }

  const details: string[] = [];
  const alerts: PersonalAlertRecord[] = [];
  const eliminations: EliminationRecord[] = [];

  for (const p of players) {
    if (p.eliminated) continue;

    const masterSectorId = getSectorAt(map, p.pos.x, p.pos.y)?.id ?? null;
    const servantSectorId = p.servantMaterialized
      ? (getSectorAt(map, p.servantPos.x, p.servantPos.y)?.id ?? null)
      : null;

    const masterOutside = masterSectorId !== grailSectorId;
    const servantOutside = p.servantMaterialized && servantSectorId !== grailSectorId;

    if (!masterOutside && !servantOutside) continue;

    const drainedParts: string[] = [];

    if (masterOutside) {
      const masterIsDeathstruck = (p.masterStatuses ?? []).some(
        (s) => s.kind === "DEATHSTRUCK" && s.turnsRemaining > 0,
      );
      if (masterIsDeathstruck) {
        drainedParts.push("Master Deathstruck-immune (0 dmg)");
      } else {
        const hpDrain = Math.max(1, Math.round(p.hpMax * 0.15));
        const manaDrain = Math.max(1, Math.round(p.manaMax * 0.15));
        p.hp = Math.max(0, p.hp - hpDrain);
        p.mana = Math.max(0, p.mana - manaDrain);
        drainedParts.push(`Master -${hpDrain} HP / -${manaDrain} Mana`);

        if (p.hp <= 0) {
          const remainingTokens = p.deathstruckTokens ?? STARTING_DEATHSTRUCK_TOKENS;
          if (remainingTokens > 0 && p.deathstruckUsedDay !== day) {
            p.deathstruckTokens = remainingTokens - 1;
            p.deathstruckUsedDay = day;
            p.hp = 1;
            if (!p.masterStatuses) p.masterStatuses = [];
            const existingDs = p.masterStatuses.find((s) => s.kind === "DEATHSTRUCK");
            if (existingDs) {
              existingDs.turnsRemaining = Math.max(existingDs.turnsRemaining, DEATHSTRUCK_DURATION_TURNS);
            } else {
              p.masterStatuses.push({ kind: "DEATHSTRUCK", turnsRemaining: DEATHSTRUCK_DURATION_TURNS });
            }
            drainedParts.push(`DEATHSTRUCK triggered (1 HP, ${p.deathstruckTokens} token(s) left)`);
            details.push(
              `A Master outside the Grail District survived lethal Grail Storm damage via Deathstruck!`,
            );
            alerts.push({
              id: `alert_${turnNumber}_${p.playerId}_deathstruck_storm`,
              recipientPlayerId: p.playerId,
              kind: "DEATHSTRUCK_TRIGGERED",
              message: `DEATHSTRUCK! You survived lethal Grail Storm damage with 1 HP and are immune to damage (unable to deal damage) for ${DEATHSTRUCK_DURATION_TURNS} turns. Remaining Deathstruck tokens: ${p.deathstruckTokens}.`,
              turnNumber,
            });
          } else {
            p.eliminated = true;
            p.servantMaterialized = false;
            eliminations.push({
              victimPlayerId: p.playerId,
              killerPlayerId: null,
              lootYen: 0,
            });
            details.push("A Master outside the Grail District succumbed to the Day 14 Grail Storm!");
          }
        }
      }
    }

    if (servantOutside && !p.eliminated) {
      const srvHpDrain = Math.max(1, Math.round(p.servantHpMax * 0.15));
      const srvManaDrain = Math.max(1, Math.round(p.servantManaMax * 0.15));
      p.servantHp = Math.max(0, p.servantHp - srvHpDrain);
      p.servantMana = Math.max(0, p.servantMana - srvManaDrain);
      drainedParts.push(`Servant -${srvHpDrain} HP / -${srvManaDrain} Mana`);

      if (p.servantHp <= 0 || p.servantMana <= 0) {
        p.servantMaterialized = false;
        p.servantPos = { ...p.pos };
        drainedParts.push("Servant collapsed to Spirit Form");
      }
    }

    alerts.push({
      id: `alert_${turnNumber}_${p.playerId}_grail_storm`,
      recipientPlayerId: p.playerId,
      kind: "GRAIL_STORM_DRAIN",
      message: `Grail Storm (outside Sector ${grailSectorId}): ${drainedParts.join("; ")}.`,
      turnNumber,
    });
    details.push(`Grail Storm drained ${p.displayName ?? p.playerId} (${drainedParts.join("; ")}).`);
  }

  return {
    active: true,
    details,
    alerts,
    eliminations,
  };
}
