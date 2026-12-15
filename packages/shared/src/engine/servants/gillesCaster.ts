import { getSectorAt } from "../../data/maps/cityMap.js";
import { getBuildingAt, isTileWalkable } from "../../data/maps/mvpSector.js";
import type { GridCoord, HeightLayer, SectorMapData } from "../../types/map.js";
import { isPosInsideBuildingInterior } from "../boundedFields.js";
import type { CombatActorKind, DeterministicRngMode, SkillExecutionSpec } from "../effectRunner.js";
import {
  computeFinalDamage,
  computeHitChance,
  rollReactionAttributeCheck,
  type DeterministicReactionCheckMode,
  type ReactionAttributeCheckResult,
} from "../formulas.js";
import { hasLineOfSight, hasUnobstructedRay, tileKey } from "../visibility.js";
import {
  GIANT_HORROR_STATS,
  PRELATI_MANA_REGEN_PER_TURN,
  PROFANE_RITUAL_AIM_MULT,
  PROFANE_RITUAL_MOV_PENALTY,
  PROFANE_RITUAL_RADIUS,
  PROFANE_RITUAL_TURNS,
  SACRIFICE_SUMMONED_AOE_RADIUS,
  SACRIFICE_SUMMONED_HEAL_HP,
  SEA_HORROR_MAX_ACTIVE,
  SEA_HORROR_STATS,
  type ProfaneRitualZone,
  type SummonedUnitRecord,
} from "./types.js";

export const GILLES_STATUS_PROFANE_RITUAL = "PROFANE_RITUAL";
export const PRELATI_IMMUNE_CC_KINDS = [
  "LOVE_SPOT",
  "INTIMIDATED_HIT",
  "PROFANE_RITUAL",
] as const;

export const GILLES_SKILL_SPECS: Record<string, SkillExecutionSpec> = {
  "SERVANT:gilles:SKILL_1": {
    key: "SERVANT:gilles:SKILL_1",
    actor: "SERVANT",
    slot: "SKILL_1",
    name: "Summon Sea Horrors",
    phase: 2,
    targetType: "TILE_AREA",
    range: 3,
    aoeRadius: 0,
    lineWidth: 0,
    manaCost: 70,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
  },
  "SERVANT:gilles:SKILL_2": {
    key: "SERVANT:gilles:SKILL_2",
    actor: "SERVANT",
    slot: "SKILL_2",
    name: "Tentacle Spiral",
    phase: 4,
    targetType: "TILE_AREA",
    range: 5,
    aoeRadius: 1,
    lineWidth: 0,
    manaCost: 55,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 3,
    rooftopRangeBonus: true,
    damageType: "MAGICAL",
  },
  "SERVANT:gilles:SKILL_3": {
    key: "SERVANT:gilles:SKILL_3",
    actor: "SERVANT",
    slot: "SKILL_3",
    name: "Profane Ritual",
    phase: 2,
    targetType: "TILE_AREA",
    range: 4,
    aoeRadius: PROFANE_RITUAL_RADIUS,
    lineWidth: 0,
    manaCost: 60,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 5,
  },
  "SERVANT:gilles:SKILL_4": {
    key: "SERVANT:gilles:SKILL_4",
    actor: "SERVANT",
    slot: "SKILL_4",
    name: "Sacrifice the Summoned",
    phase: 4,
    targetType: "TILE_AREA",
    range: 99,
    aoeRadius: SACRIFICE_SUMMONED_AOE_RADIUS,
    lineWidth: 0,
    manaCost: 30,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 4,
    damageType: "MAGICAL",
  },
  "SERVANT:gilles:NP": {
    key: "SERVANT:gilles:NP",
    actor: "SERVANT",
    slot: "NP",
    name: "Giant Horror",
    phase: 2,
    targetType: "TILE_AREA",
    range: 4,
    aoeRadius: 1,
    lineWidth: 0,
    manaCost: 250,
    staminaCost: 0,
    hpCost: 0,
    cooldown: 12,
    damageType: "MAGICAL",
  },
};

/**
 * Gilles's Basic Attack (Range 4 AIM): Magical `25 + 12% MANA`.
 */
export function computeGillesBasicAttackRawDamage(effectiveMana: number): number {
  return Math.round(25 + effectiveMana * 0.12);
}

/**
 * Prelati's Spellbook Passive: +25 Servant Mana/turn regeneration (capped at `servantManaMax`).
 */
export function applyPrelatiManaRegen(player: {
  servantId: string;
  eliminated: boolean;
  servantMana: number;
  servantManaMax: number;
}): number {
  if (player.eliminated || player.servantId !== "gilles") return 0;
  const prev = player.servantMana;
  player.servantMana = Math.min(player.servantManaMax, prev + PRELATI_MANA_REGEN_PER_TURN);
  return Math.max(0, player.servantMana - prev);
}

/**
 * Prelati's Spellbook Passive: Gilles is immune to mental/fear CC statuses
 * (`LOVE_SPOT`, `INTIMIDATED_HIT`, `PROFANE_RITUAL`).
 */
export function isGillesImmuneToStatus(servantId: string, statusKind: string): boolean {
  if (servantId !== "gilles") return false;
  return (PRELATI_IMMUNE_CC_KINDS as ReadonlyArray<string>).includes(statusKind);
}

/**
 * Returns true iff the Servant is immune to Profane Ritual's terror field (Prelati's Spellbook).
 */
export function isUnitImmuneToProfaneRitual(servantId: string | undefined): boolean {
  return servantId === "gilles";
}

/**
 * Strips any mental/fear statuses from Gilles's status array.
 */
export function filterGillesImmuneStatuses<T extends { kind: string }>(
  servantId: string,
  statuses: ReadonlyArray<T>,
): T[] {
  if (servantId !== "gilles") return [...statuses];
  return statuses.filter((s) => !isGillesImmuneToStatus(servantId, s.kind));
}

/**
 * Returns active Sea Horrors owned by `ownerPlayerId`.
 */
export function getActiveSeaHorrorsForPlayer(
  summons: ReadonlyArray<SummonedUnitRecord>,
  ownerPlayerId: string,
): SummonedUnitRecord[] {
  return summons.filter(
    (s) =>
      s.ownerPlayerId === ownerPlayerId &&
      s.kind === "SEA_HORROR" &&
      s.hp > 0 &&
      s.turnsRemaining > 0,
  );
}

function isTileValidForSummon(
  map: SectorMapData,
  tile: GridCoord,
  takenKeys: ReadonlySet<string>,
  blockedDoors?: ReadonlySet<string>,
): boolean {
  if (!isTileWalkable(map, tile.x, tile.y, tile.z)) return false;
  if (takenKeys.has(tileKey(tile.x, tile.y, tile.z))) return false;
  if (blockedDoors && blockedDoors.size > 0 && tile.z < 2) {
    const b = getBuildingAt(map, tile.x, tile.y);
    if (b && isPosInsideBuildingInterior(map, b, tile)) {
      if (b.doors.some((d) => blockedDoors.has(tileKey(d.x, d.y, 0)))) {
        return false;
      }
    }
  }
  return true;
}

/**
 * SKILL_1 Summon Sea Horrors (Phase 2, Range 3, max 2 alive):
 * Spawns up to 2 Sea Horrors on free walkable tiles within Range 3 of Gilles.
 */
export function summonSeaHorrors(
  map: SectorMapData,
  ownerPlayerId: string,
  casterPos: GridCoord,
  turnNumber: number,
  occupiedKeys: ReadonlySet<string>,
  existingSummons: ReadonlyArray<SummonedUnitRecord>,
  opts?: {
    targetTile?: GridCoord | null;
    blockedDoors?: ReadonlySet<string>;
    includeEndOfTurnBuffer?: boolean;
  },
): { ok: true; spawned: SummonedUnitRecord[] } | { ok: false; reason: string } {
  const activeExisting = getActiveSeaHorrorsForPlayer(existingSummons, ownerPlayerId);
  const remainingSlots = SEA_HORROR_MAX_ACTIVE - activeExisting.length;
  if (remainingSlots <= 0) {
    return { ok: false, reason: `Maximum ${SEA_HORROR_MAX_ACTIVE} Sea Horrors already active.` };
  }

  const taken = new Set<string>(occupiedKeys);
  for (const s of existingSummons) {
    if (s.hp > 0 && s.turnsRemaining > 0) {
      taken.add(tileKey(s.pos.x, s.pos.y, s.pos.z));
    }
  }

  const chosenTiles: GridCoord[] = [];
  const targetTile = opts?.targetTile;
  if (targetTile) {
    const dist = Math.hypot(targetTile.x - casterPos.x, targetTile.y - casterPos.y);
    if (
      targetTile.z === casterPos.z &&
      dist <= 3.5 &&
      isTileValidForSummon(map, targetTile, taken, opts?.blockedDoors)
    ) {
      chosenTiles.push({ ...targetTile });
      taken.add(tileKey(targetTile.x, targetTile.y, targetTile.z));
    }
  }

  if (chosenTiles.length < remainingSlots) {
    const anchor = chosenTiles[0] ?? casterPos;
    const candidates: Array<{ coord: GridCoord; anchorDist: number; casterDist: number }> = [];
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const casterDist = Math.hypot(dx, dy);
        if (casterDist > 3.5 || (dx === 0 && dy === 0)) continue;
        const cand: GridCoord = { x: casterPos.x + dx, y: casterPos.y + dy, z: casterPos.z };
        if (!isTileValidForSummon(map, cand, taken, opts?.blockedDoors)) continue;
        candidates.push({
          coord: cand,
          anchorDist: Math.hypot(cand.x - anchor.x, cand.y - anchor.y),
          casterDist,
        });
      }
    }
    candidates.sort((a, b) => {
      if (Math.abs(a.anchorDist - b.anchorDist) > 0.01) return a.anchorDist - b.anchorDist;
      if (Math.abs(a.casterDist - b.casterDist) > 0.01) return a.casterDist - b.casterDist;
      if (a.coord.y !== b.coord.y) return a.coord.y - b.coord.y;
      return a.coord.x - b.coord.x;
    });

    for (const c of candidates) {
      if (chosenTiles.length >= remainingSlots) break;
      chosenTiles.push(c.coord);
      taken.add(tileKey(c.coord.x, c.coord.y, c.coord.z));
    }
  }

  if (chosenTiles.length === 0) {
    return { ok: false, reason: "No free walkable tile within Range 3 to summon Sea Horrors." };
  }

  const turns = SEA_HORROR_STATS.turnsRemaining + (opts?.includeEndOfTurnBuffer ? 1 : 0);
  const existingCount = existingSummons.filter((s) => s.ownerPlayerId === ownerPlayerId).length;
  const spawned: SummonedUnitRecord[] = chosenTiles.map((pos, idx) => {
    const seq = existingCount + idx + 1;
    return {
      id: `sea_horror_${turnNumber}_${ownerPlayerId}_${seq}`,
      publicEntityId: `summon_sea_horror_${turnNumber}_${ownerPlayerId}_${seq}`,
      ownerPlayerId,
      kind: "SEA_HORROR",
      pos,
      hp: SEA_HORROR_STATS.hpMax,
      hpMax: SEA_HORROR_STATS.hpMax,
      dodgePct: SEA_HORROR_STATS.dodgePct,
      hitPct: SEA_HORROR_STATS.hitPct,
      damage: SEA_HORROR_STATS.damage,
      damageType: SEA_HORROR_STATS.damageType,
      range: SEA_HORROR_STATS.range,
      mov: SEA_HORROR_STATS.mov,
      aoeRadius: SEA_HORROR_STATS.aoeRadius,
      footprintRadius: SEA_HORROR_STATS.footprintRadius,
      turnsRemaining: turns,
      appliesZoc: SEA_HORROR_STATS.appliesZoc,
      canAttack: SEA_HORROR_STATS.canAttack,
      canInvestigate: SEA_HORROR_STATS.canInvestigate,
      immuneToTether: SEA_HORROR_STATS.immuneToTether,
      spoofOwnerHp: SEA_HORROR_STATS.spoofOwnerHp,
      pendingMovePath: [],
      pendingAction: null,
    };
  });

  return { ok: true, spawned };
}

/**
 * SKILL_2 Tentacle Spiral raw magical damage: `50 + 18% MANA`.
 */
export function computeTentacleSpiralRawDamage(effectiveMana: number): number {
  return Math.round(50 + effectiveMana * 0.18);
}

/**
 * Pulls a unit struck by Tentacle Spiral `steps` tiles (default 1) toward `centerPos`.
 * Unlike Master-targeted pulls, units on the 3x3 perimeter CAN be pulled directly onto
 * `centerPos` if `centerPos` is walkable and unoccupied.
 */
export function pullUnitTowardCenter(
  map: SectorMapData,
  unitPos: GridCoord,
  centerPos: GridCoord,
  isTileFree: (x: number, y: number, z: HeightLayer) => boolean,
  steps = 1,
): GridCoord {
  let pulledPos: GridCoord = { ...unitPos };
  if (steps <= 0 || unitPos.z !== centerPos.z) return pulledPos;

  for (let s = 0; s < steps; s++) {
    const dx = centerPos.x - pulledPos.x;
    const dy = centerPos.y - pulledPos.y;
    if (dx === 0 && dy === 0) break;

    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    const candidates: GridCoord[] = [
      { x: pulledPos.x + sx, y: pulledPos.y + sy, z: pulledPos.z },
    ];
    if (sx !== 0 && sy !== 0) {
      candidates.push({ x: pulledPos.x + sx, y: pulledPos.y, z: pulledPos.z });
      candidates.push({ x: pulledPos.x, y: pulledPos.y + sy, z: pulledPos.z });
    }

    const chosen = candidates.find(
      (c) => isTileWalkable(map, c.x, c.y, c.z) && isTileFree(c.x, c.y, c.z),
    );
    if (!chosen) break;
    pulledPos = chosen;
  }

  return pulledPos;
}

/**
 * Returns true iff `pos` lies inside the given active Profane Ritual zone.
 */
export function isInsideProfaneRitualZone(
  pos: GridCoord,
  zone: ProfaneRitualZone,
): boolean {
  if (zone.turnsRemaining <= 0) return false;
  if (pos.z !== zone.center.z) return false;
  return Math.hypot(pos.x - zone.center.x, pos.y - zone.center.y) <= zone.radius + 0.5;
}

/**
 * Returns true iff `pos` lies inside any active Profane Ritual zone.
 */
export function isInsideAnyProfaneRitualZone(
  pos: GridCoord,
  zones: ReadonlyArray<ProfaneRitualZone>,
): boolean {
  return zones.some((z) => isInsideProfaneRitualZone(pos, z));
}

/**
 * Evaluates Profane Ritual penalties (-20% AIM, -1 Mov) for a unit at `pos`.
 * Skips Gilles via Prelati's Spellbook immunity and skips the zone owner's own team.
 */
export function getProfaneRitualPenaltiesForUnit(
  servantId: string | undefined,
  unitOwnerPlayerId: string,
  pos: GridCoord,
  zones: ReadonlyArray<ProfaneRitualZone>,
): { affected: boolean; aimMultiplier: number; movPenalty: number } {
  if (isUnitImmuneToProfaneRitual(servantId)) {
    return { affected: false, aimMultiplier: 1, movPenalty: 0 };
  }
  const activeZone = zones.find(
    (z) => z.ownerPlayerId !== unitOwnerPlayerId && isInsideProfaneRitualZone(pos, z),
  );
  if (!activeZone) {
    return { affected: false, aimMultiplier: 1, movPenalty: 0 };
  }
  return {
    affected: true,
    aimMultiplier: PROFANE_RITUAL_AIM_MULT,
    movPenalty: PROFANE_RITUAL_MOV_PENALTY,
  };
}

/**
 * SKILL_3 Profane Ritual (Phase 2 Zone, Range 4, Radius 3, 4t):
 * Validates placement and constructs a `ProfaneRitualZone`.
 */
export function createProfaneRitualZone(
  map: SectorMapData,
  ownerPlayerId: string,
  casterPos: GridCoord,
  targetTile: GridCoord,
  turnNumber: number,
  opts?: {
    blockedDoors?: ReadonlySet<string>;
    smokeTiles?: ReadonlySet<string>;
    includeEndOfTurnBuffer?: boolean;
  },
): { ok: true; zone: ProfaneRitualZone } | { ok: false; reason: string } {
  if (targetTile.z !== casterPos.z) {
    return { ok: false, reason: "Profane Ritual must target the caster's current height layer." };
  }
  const dist = Math.hypot(targetTile.x - casterPos.x, targetTile.y - casterPos.y);
  if (dist > 4.5) {
    return { ok: false, reason: "Profane Ritual target exceeds Range 4." };
  }
  if (!isTileWalkable(map, targetTile.x, targetTile.y, targetTile.z)) {
    return { ok: false, reason: "Profane Ritual target tile is not walkable." };
  }
  if (
    !hasLineOfSight(
      map,
      casterPos,
      targetTile,
      opts?.blockedDoors,
      opts?.smokeTiles,
    ).visible
  ) {
    return { ok: false, reason: "Profane Ritual requires clear Line of Sight." };
  }

  return {
    ok: true,
    zone: {
      id: `profane_ritual_${turnNumber}_${ownerPlayerId}`,
      ownerPlayerId,
      center: { ...targetTile },
      radius: PROFANE_RITUAL_RADIUS,
      turnsRemaining: PROFANE_RITUAL_TURNS + (opts?.includeEndOfTurnBuffer ? 1 : 0),
    },
  };
}

/**
 * Decrements Profane Ritual zone durations at end of turn and removes expired zones.
 */
export function tickProfaneRitualZones(
  zones: ReadonlyArray<ProfaneRitualZone>,
): ProfaneRitualZone[] {
  return zones
    .map((z) => ({ ...z, turnsRemaining: z.turnsRemaining - 1 }))
    .filter((z) => z.turnsRemaining > 0);
}

/**
 * Returns true iff two coordinates belong to the same city sector (or when using a single-sector map).
 */
export function areCoordsInSameSector(
  map: SectorMapData,
  a: GridCoord,
  b: GridCoord,
): boolean {
  const secA = getSectorAt(map, a.x, a.y)?.id;
  const secB = getSectorAt(map, b.x, b.y)?.id;
  if (secA === undefined || secB === undefined) return true;
  return secA === secB;
}

/**
 * SKILL_4 Sacrifice the Summoned raw magical detonation damage: `65 + 15% MANA`.
 */
export function computeSacrificeDetonationRawDamage(effectiveMana: number): number {
  return Math.round(65 + effectiveMana * 0.15);
}

/**
 * Selects eligible Horrors in the same sector as Gilles for SKILL_4 Sacrifice the Summoned.
 * - Detonates all active Sea Horrors in the same sector by default.
 * - Detonates Giant Horror ONLY when explicitly targeted via `targetEntityId` or `targetTile`.
 */
export function selectSacrificeableHorrors(
  map: SectorMapData,
  ownerPlayerId: string,
  casterPos: GridCoord,
  summons: ReadonlyArray<SummonedUnitRecord>,
  opts?: { targetEntityId?: string | null; targetTile?: GridCoord | null },
): { ok: true; sacrificed: SummonedUnitRecord[] } | { ok: false; reason: string } {
  const ownHorrors = summons.filter(
    (s) =>
      s.ownerPlayerId === ownerPlayerId &&
      (s.kind === "SEA_HORROR" || s.kind === "GIANT_HORROR") &&
      s.hp > 0 &&
      s.turnsRemaining > 0 &&
      areCoordsInSameSector(map, casterPos, s.pos),
  );

  if (ownHorrors.length === 0) {
    return { ok: false, reason: "No active Horrors in the same sector to sacrifice." };
  }

  if (opts?.targetEntityId) {
    const targeted = ownHorrors.find(
      (s) => s.publicEntityId === opts.targetEntityId || s.id === opts.targetEntityId,
    );
    if (targeted) {
      return { ok: true, sacrificed: [targeted] };
    }
  }

  if (opts?.targetTile) {
    const tileTarget = opts.targetTile;
    const giantAtTile = ownHorrors.find(
      (s) => s.kind === "GIANT_HORROR" && isPosOnGiantHorrorFootprint(tileTarget, s),
    );
    if (giantAtTile) {
      return { ok: true, sacrificed: [giantAtTile] };
    }
  }

  const seaHorrors = ownHorrors.filter((s) => s.kind === "SEA_HORROR");
  if (seaHorrors.length > 0) {
    return { ok: true, sacrificed: seaHorrors };
  }

  return {
    ok: false,
    reason: "No Sea Horrors active in this sector (target Giant Horror explicitly to sacrifice it).",
  };
}

export interface SacrificeTargetUnitInput {
  playerId: string;
  kind: CombatActorKind;
  pos: GridCoord;
  startPos: GridCoord | null;
  normalizedAgi: number;
  isSleeping: boolean;
  dodge: number;
  endDamageReduction: number;
  otherDamageReduction: number;
}

export interface SacrificeDetonationHitResult {
  horrorId: string;
  horrorCenter: GridCoord;
  targetPlayerId: string;
  targetKind: CombatActorKind;
  evaded: boolean;
  evasionCheck?: ReactionAttributeCheckResult;
  hit: boolean;
  crit: boolean;
  damage: number;
}

export interface SacrificeResolutionResult {
  ok: true;
  sacrificedHorrors: SummonedUnitRecord[];
  rawDamage: number;
  healRequested: number;
  healApplied: number;
  hits: SacrificeDetonationHitResult[];
}

/**
 * Resolves SKILL_4 Sacrifice the Summoned across either Phase 2 (instant) or Phase 4
 * (honoring `1d100 < Target AGI` Ranged Evasion if a target started inside Radius 2 of a
 * sacrificed Horror and moved out during Phase 3).
 */
export function resolveSacrificeTheSummoned(params: {
  map: SectorMapData;
  ownerPlayerId: string;
  casterPos: GridCoord;
  effectiveMana: number;
  phase: 2 | 4;
  summons: ReadonlyArray<SummonedUnitRecord>;
  targetUnits: ReadonlyArray<SacrificeTargetUnitInput>;
  casterHitRanged: number;
  casterCritPct: number;
  targetEntityId?: string | null;
  targetTile?: GridCoord | null;
  rngMode?: DeterministicRngMode;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
  applyHeal: (amount: number) => number;
  isProtectedAt?: (center: GridCoord, targetPos: GridCoord) => boolean;
  blockedDoors?: ReadonlySet<string>;
}): SacrificeResolutionResult | { ok: false; reason: string } {
  const selection = selectSacrificeableHorrors(
    params.map,
    params.ownerPlayerId,
    params.casterPos,
    params.summons,
    { targetEntityId: params.targetEntityId, targetTile: params.targetTile },
  );
  if (!selection.ok) return selection;

  const rawDamage = computeSacrificeDetonationRawDamage(params.effectiveMana);
  const rng = params.rng ?? Math.random;
  const rngMode = params.rngMode ?? "NORMAL";
  const reactionMode = params.reactionCheckMode ?? "NORMAL";
  const hits: SacrificeDetonationHitResult[] = [];

  for (const horror of selection.sacrificed) {
    const radius = SACRIFICE_SUMMONED_AOE_RADIUS;
    for (const unit of params.targetUnits) {
      if (unit.playerId === params.ownerPlayerId) continue;
      if (params.isProtectedAt?.(horror.pos, unit.pos)) continue;

      const inAreaNow =
        unit.pos.z === horror.pos.z &&
        Math.abs(unit.pos.x - horror.pos.x) <= radius &&
        Math.abs(unit.pos.y - horror.pos.y) <= radius &&
        hasUnobstructedRay(params.map, horror.pos, unit.pos, params.blockedDoors);

      const wasInAreaBefore = Boolean(
        unit.startPos &&
          unit.startPos.z === horror.pos.z &&
          Math.abs(unit.startPos.x - horror.pos.x) <= radius &&
          Math.abs(unit.startPos.y - horror.pos.y) <= radius,
      );
      const didMove = Boolean(
        unit.startPos &&
          (unit.startPos.x !== unit.pos.x ||
            unit.startPos.y !== unit.pos.y ||
            unit.startPos.z !== unit.pos.z),
      );

      let evasionCheck: ReactionAttributeCheckResult | undefined;
      let forceHitFromFail = false;

      if (!inAreaNow) {
        if (params.phase === 4 && wasInAreaBefore && didMove && !unit.isSleeping) {
          evasionCheck = rollReactionAttributeCheck(unit.normalizedAgi, reactionMode, rng);
          if (evasionCheck.passed) {
            hits.push({
              horrorId: horror.id,
              horrorCenter: { ...horror.pos },
              targetPlayerId: unit.playerId,
              targetKind: unit.kind,
              evaded: true,
              evasionCheck,
              hit: false,
              crit: false,
              damage: 0,
            });
            continue;
          }
          forceHitFromFail = true;
        } else {
          continue;
        }
      }

      const hitChance = unit.isSleeping
        ? 100
        : computeHitChance(params.casterHitRanged, unit.dodge, 0);
      const rolledHit =
        unit.isSleeping || forceHitFromFail
          ? true
          : rngMode === "FORCE_MISS"
            ? false
            : rngMode === "FORCE_HIT" || rngMode === "FORCE_CRIT"
              ? true
              : rng() * 100 <= hitChance;

      if (!rolledHit) {
        hits.push({
          horrorId: horror.id,
          horrorCenter: { ...horror.pos },
          targetPlayerId: unit.playerId,
          targetKind: unit.kind,
          evaded: false,
          evasionCheck,
          hit: false,
          crit: false,
          damage: 0,
        });
        continue;
      }

      const crit =
        !unit.isSleeping &&
        (rngMode === "FORCE_CRIT" ||
          (rngMode === "NORMAL" && rng() * 100 <= params.casterCritPct));

      const damage = computeFinalDamage({
        rawDamage,
        critMult: unit.isSleeping ? 2 : crit ? 1.5 : 1,
        entityMult: 1,
        targetEndReductionPct: unit.endDamageReduction,
        otherReductionsPct: unit.otherDamageReduction,
      });

      hits.push({
        horrorId: horror.id,
        horrorCenter: { ...horror.pos },
        targetPlayerId: unit.playerId,
        targetKind: unit.kind,
        evaded: false,
        evasionCheck,
        hit: true,
        crit,
        damage,
      });
    }
  }

  const healRequested = SACRIFICE_SUMMONED_HEAL_HP * selection.sacrificed.length;
  const healApplied = params.applyHeal(healRequested);

  return {
    ok: true,
    sacrificedHorrors: selection.sacrificed,
    rawDamage,
    healRequested,
    healApplied,
    hits,
  };
}

/**
 * Returns all 9 GridCoords forming a Giant Horror's 3x3 footprint centered at `center`.
 */
export function getGiantHorrorFootprintTiles(center: GridCoord): GridCoord[] {
  const tiles: GridCoord[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      tiles.push({ x: center.x + dx, y: center.y + dy, z: center.z });
    }
  }
  return tiles;
}

/**
 * Returns true iff `pos` overlaps the summon's tile or 3x3 footprint.
 */
export function isPosOnGiantHorrorFootprint(
  pos: GridCoord,
  horror: Pick<SummonedUnitRecord, "pos" | "footprintRadius">,
): boolean {
  if (pos.z !== horror.pos.z) return false;
  return (
    Math.abs(pos.x - horror.pos.x) <= horror.footprintRadius &&
    Math.abs(pos.y - horror.pos.y) <= horror.footprintRadius
  );
}

/**
 * Validates spawning the 3x3 Giant Horror centered at `targetCenter` within Range 4 of Gilles.
 */
export function canSpawnGiantHorrorAt(
  map: SectorMapData,
  casterPos: GridCoord,
  targetCenter: GridCoord,
  occupiedKeys: ReadonlySet<string>,
  opts?: { blockedDoors?: ReadonlySet<string> },
): { valid: true } | { valid: false; reason: string } {
  if (targetCenter.z !== casterPos.z) {
    return { valid: false, reason: "Giant Horror must be summoned on Gilles's current layer." };
  }
  const dist = Math.hypot(targetCenter.x - casterPos.x, targetCenter.y - casterPos.y);
  if (dist > 4.5) {
    return { valid: false, reason: "Giant Horror target exceeds Range 4." };
  }
  const footprint = getGiantHorrorFootprintTiles(targetCenter);
  for (const tile of footprint) {
    if (!isTileValidForSummon(map, tile, occupiedKeys, opts?.blockedDoors)) {
      return {
        valid: false,
        reason: `Giant Horror 3x3 footprint requires all 9 tiles to be walkable and unoccupied (blocked at ${tile.x},${tile.y}).`,
      };
    }
  }
  return { valid: true };
}

/**
 * NP Giant Horror (Phase 2, Range 4, 3x3 footprint, 5t):
 * Spawns the colossal 750 HP Giant Horror summon.
 */
export function spawnGiantHorror(
  map: SectorMapData,
  ownerPlayerId: string,
  casterPos: GridCoord,
  targetCenter: GridCoord,
  turnNumber: number,
  occupiedKeys: ReadonlySet<string>,
  opts?: { blockedDoors?: ReadonlySet<string>; includeEndOfTurnBuffer?: boolean },
): { ok: true; summon: SummonedUnitRecord } | { ok: false; reason: string } {
  const check = canSpawnGiantHorrorAt(map, casterPos, targetCenter, occupiedKeys, {
    blockedDoors: opts?.blockedDoors,
  });
  if (!check.valid) {
    return { ok: false, reason: check.reason };
  }

  return {
    ok: true,
    summon: {
      id: `giant_horror_${turnNumber}_${ownerPlayerId}`,
      publicEntityId: `summon_giant_horror_${turnNumber}_${ownerPlayerId}`,
      ownerPlayerId,
      kind: "GIANT_HORROR",
      pos: { ...targetCenter },
      hp: GIANT_HORROR_STATS.hpMax,
      hpMax: GIANT_HORROR_STATS.hpMax,
      dodgePct: GIANT_HORROR_STATS.dodgePct,
      hitPct: GIANT_HORROR_STATS.hitPct,
      damage: GIANT_HORROR_STATS.damage,
      damageType: GIANT_HORROR_STATS.damageType,
      range: GIANT_HORROR_STATS.range,
      mov: GIANT_HORROR_STATS.mov,
      aoeRadius: GIANT_HORROR_STATS.aoeRadius,
      footprintRadius: GIANT_HORROR_STATS.footprintRadius,
      turnsRemaining:
        GIANT_HORROR_STATS.turnsRemaining + (opts?.includeEndOfTurnBuffer ? 1 : 0),
      appliesZoc: GIANT_HORROR_STATS.appliesZoc,
      canAttack: GIANT_HORROR_STATS.canAttack,
      canInvestigate: GIANT_HORROR_STATS.canInvestigate,
      immuneToTether: GIANT_HORROR_STATS.immuneToTether,
      spoofOwnerHp: GIANT_HORROR_STATS.spoofOwnerHp,
      pendingMovePath: [],
      pendingAction: null,
    },
  };
}

/**
 * Computes all orthogonal Zone of Control tile keys projected by an active summon
 * (handles both 1x1 summons and Giant Horror's 3x3 footprint).
 */
export function getSummonZocTileKeys(
  map: SectorMapData,
  summon: SummonedUnitRecord,
): string[] {
  if (!summon.appliesZoc || summon.hp <= 0 || summon.turnsRemaining <= 0) return [];
  const footprintSet = new Set<string>();
  const r = summon.footprintRadius;
  const footprintTiles: GridCoord[] = [];
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const pt: GridCoord = { x: summon.pos.x + dx, y: summon.pos.y + dy, z: summon.pos.z };
      footprintTiles.push(pt);
      footprintSet.add(tileKey(pt.x, pt.y, pt.z));
    }
  }

  const zocKeys = new Set<string>();
  const dirs: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const tile of footprintTiles) {
    for (const [dx, dy] of dirs) {
      const nx = tile.x + dx;
      const ny = tile.y + dy;
      const key = tileKey(nx, ny, tile.z);
      if (footprintSet.has(key)) continue;
      if (isTileWalkable(map, nx, ny, tile.z)) {
        zocKeys.add(key);
      }
    }
  }
  return Array.from(zocKeys);
}

export interface GiantHorrorAttackTargetInput {
  playerId: string;
  kind: CombatActorKind;
  pos: GridCoord;
  startPos: GridCoord | null;
  normalizedAgi: number;
  isSleeping: boolean;
  dodge: number;
  endDamageReduction: number;
  otherDamageReduction: number;
}

export interface GiantHorrorAttackHitResult {
  targetPlayerId: string;
  targetKind: CombatActorKind;
  evaded: boolean;
  evasionCheck?: ReactionAttributeCheckResult;
  hit: boolean;
  damage: number;
}

/**
 * Resolves Giant Horror's Range-3 AoE Radius-2 Magical 110 attack in Phase 4,
 * honoring Ranged Evasion (`1d100 < Target AGI`) if a target started inside the AoE
 * and moved out during Phase 3.
 */
export function resolveGiantHorrorAttack(params: {
  map: SectorMapData;
  horror: SummonedUnitRecord;
  targetCenter: GridCoord;
  targetUnits: ReadonlyArray<GiantHorrorAttackTargetInput>;
  rngMode?: DeterministicRngMode;
  reactionCheckMode?: DeterministicReactionCheckMode;
  rng?: () => number;
  isProtectedAt?: (origin: GridCoord, targetPos: GridCoord) => boolean;
  blockedDoors?: ReadonlySet<string>;
}): { ok: true; hits: GiantHorrorAttackHitResult[] } | { ok: false; reason: string } {
  const { map, horror, targetCenter } = params;
  if (horror.hp <= 0 || horror.turnsRemaining <= 0) {
    return { ok: false, reason: "Giant Horror is no longer active." };
  }
  if (targetCenter.z !== horror.pos.z) {
    return { ok: false, reason: "Giant Horror target must be on the same height layer." };
  }
  const dist = Math.hypot(targetCenter.x - horror.pos.x, targetCenter.y - horror.pos.y);
  if (dist > horror.range + 0.5) {
    return { ok: false, reason: `Giant Horror attack target exceeds Range ${horror.range}.` };
  }

  const rng = params.rng ?? Math.random;
  const rngMode = params.rngMode ?? "NORMAL";
  const reactionMode = params.reactionCheckMode ?? "NORMAL";
  const aoeRadius = horror.aoeRadius;
  const hits: GiantHorrorAttackHitResult[] = [];

  for (const unit of params.targetUnits) {
    if (unit.playerId === horror.ownerPlayerId) continue;
    if (params.isProtectedAt?.(horror.pos, unit.pos)) continue;

    const inAreaNow =
      unit.pos.z === targetCenter.z &&
      Math.abs(unit.pos.x - targetCenter.x) <= aoeRadius &&
      Math.abs(unit.pos.y - targetCenter.y) <= aoeRadius &&
      hasUnobstructedRay(map, horror.pos, unit.pos, params.blockedDoors);

    const wasInAreaBefore = Boolean(
      unit.startPos &&
        unit.startPos.z === targetCenter.z &&
        Math.abs(unit.startPos.x - targetCenter.x) <= aoeRadius &&
        Math.abs(unit.startPos.y - targetCenter.y) <= aoeRadius,
    );
    const didMove = Boolean(
      unit.startPos &&
        (unit.startPos.x !== unit.pos.x ||
          unit.startPos.y !== unit.pos.y ||
          unit.startPos.z !== unit.pos.z),
    );

    let evasionCheck: ReactionAttributeCheckResult | undefined;
    let forceHitFromFail = false;

    if (!inAreaNow) {
      if (horror.range > 2 && wasInAreaBefore && didMove && !unit.isSleeping) {
        evasionCheck = rollReactionAttributeCheck(unit.normalizedAgi, reactionMode, rng);
        if (evasionCheck.passed) {
          hits.push({
            targetPlayerId: unit.playerId,
            targetKind: unit.kind,
            evaded: true,
            evasionCheck,
            hit: false,
            damage: 0,
          });
          continue;
        }
        forceHitFromFail = true;
      } else {
        continue;
      }
    }

    const hitChance = unit.isSleeping ? 100 : computeHitChance(horror.hitPct, unit.dodge, 0);
    const rolledHit =
      unit.isSleeping || forceHitFromFail
        ? true
        : rngMode === "FORCE_MISS"
          ? false
          : rngMode === "FORCE_HIT" || rngMode === "FORCE_CRIT"
            ? true
            : rng() * 100 <= hitChance;

    if (!rolledHit) {
      hits.push({
        targetPlayerId: unit.playerId,
        targetKind: unit.kind,
        evaded: false,
        evasionCheck,
        hit: false,
        damage: 0,
      });
      continue;
    }

    const damage = computeFinalDamage({
      rawDamage: horror.damage,
      critMult: unit.isSleeping ? 2 : 1,
      entityMult: 1,
      targetEndReductionPct: unit.endDamageReduction,
      otherReductionsPct: unit.otherDamageReduction,
    });

    hits.push({
      targetPlayerId: unit.playerId,
      targetKind: unit.kind,
      evaded: false,
      evasionCheck,
      hit: true,
      damage,
    });
  }

  return { ok: true, hits };
}

/**
 * Decrements active summon durations at end of turn and removes dead/expired summons.
 */
export function tickSummonedUnits(
  summons: ReadonlyArray<SummonedUnitRecord>,
): SummonedUnitRecord[] {
  return summons
    .map((s) => ({ ...s, turnsRemaining: s.turnsRemaining - 1 }))
    .filter((s) => s.hp > 0 && s.turnsRemaining > 0);
}
