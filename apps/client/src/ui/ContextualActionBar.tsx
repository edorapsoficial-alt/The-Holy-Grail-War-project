import { useEffect } from "react";
import {
  SHOP_DEFINITIONS,
  canUsePublicTransit,
  getBoundedFieldBuildCost,
  getBoundedFieldUpgradeTurns,
  getBuildingAt,
  getNearbyInteractiveShop,
  getNearbyStairDestination,
  getNearbyTransitStation,
  getReachableTransitDestinations,
  isPosInsideBuildingInterior,
  isValidHassanRooftopClimb,
  type ActionSlot,
  type BoundedFieldKits,
  type BoundedFieldLevel,
  type DayPhase,
  type GridCoord,
  type GroundLootDrop,
  type PendingTransitIntent,
  type QueuedCombatAction,
  type SectorMapData,
  type ShopType,
  type VisibleBoundedField,
} from "@hgw/shared";

interface ContextualActionBarProps {
  map: SectorMapData;
  activeUnitPos: GridCoord;
  plannedStairTarget?: GridCoord | null;
  onTriggerStair: (destination: GridCoord) => void;
  dayPhase?: DayPhase;
  plannedTransit?: PendingTransitIntent | null;
  onTriggerTransit?: (intent: PendingTransitIntent | null) => void;
  isServantControlled?: boolean;
  servantMaterialized?: boolean;
  visibleBoundedFields?: VisibleBoundedField[];
  masterId?: string;
  masterMana?: number;
  masterYen?: number;
  boundedFieldKits?: BoundedFieldKits;
  inCombat?: boolean;
  boundedRebuildCooldownTurns?: number;
  pendingMasterAction?: QueuedCombatAction | null;
  onQueueBoundedAction?: (slot: ActionSlot, targetEntityId?: string | null) => void;
  onEnterSleep?: (healServant: boolean) => void;
  sleepHealServant?: boolean;
  onToggleSleepHealServant?: (value: boolean) => void;
  activeContractsCount?: number;
  onOpenChurchContracts?: () => void;
  onOpenNewspaper?: () => void;
  newspaperCount?: number;
  onOpenShop?: (shopType: ShopType) => void;
  visibleGroundDrops?: GroundLootDrop[];
  onPickupGroundLoot?: (dropId: string) => void;
  canHassanRooftopClimb?: boolean;
  onInstantRooftopClimb?: (destination: GridCoord) => void;
  usedInstantStairThisTurn?: boolean;
  onInstantStairTransit?: (destination: GridCoord) => void;
}

function findNearestHassanRooftopClimbDest(
  map: SectorMapData,
  from: GridCoord,
): GridCoord | null {
  if (from.z !== 0 && from.z !== 1 && from.z !== 2) return null;
  const targetLayers: Array<0 | 1 | 2> = from.z === 2 ? [0, 1] : [2];
  let best: GridCoord | null = null;
  let bestDist = Infinity;
  for (const tz of targetLayers) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const cand: GridCoord = { x: from.x + dx, y: from.y + dy, z: tz };
        if (cand.x < 0 || cand.y < 0 || cand.x >= map.width || cand.y >= map.height) continue;
        if (!isValidHassanRooftopClimb(map, from, cand, 2.0)) continue;
        const d = Math.hypot(dx, dy) + (tz === 1 && from.z === 2 ? 0.01 : 0);
        if (d < bestDist) {
          bestDist = d;
          best = cand;
        }
      }
    }
  }
  return best;
}

/**
 * Dynamic contextual action strip rendered directly above BottomActionHud.
 * Appears whenever the active unit stands on/adjacent to a staircase, a Public Transit stop,
 * inside a base-eligible building, inside own Bounded Field, or adjacent to a 100%-analyzed enemy door.
 */
export function ContextualActionBar({
  map,
  activeUnitPos,
  plannedStairTarget,
  onTriggerStair,
  dayPhase = "DAY",
  plannedTransit = null,
  onTriggerTransit,
  isServantControlled = false,
  servantMaterialized = false,
  visibleBoundedFields = [],
  masterId = "kiritsugu",
  masterMana = 0,
  masterYen = 0,
  boundedFieldKits = { lv2: 0, lv3: 0, lv4: 0 },
  inCombat = false,
  boundedRebuildCooldownTurns = 0,
  pendingMasterAction = null,
  onQueueBoundedAction,
  onEnterSleep,
  sleepHealServant = false,
  onToggleSleepHealServant,
  activeContractsCount = 0,
  onOpenChurchContracts,
  onOpenNewspaper,
  newspaperCount = 0,
  onOpenShop,
  visibleGroundDrops = [],
  onPickupGroundLoot,
  canHassanRooftopClimb = false,
  onInstantRooftopClimb,
  usedInstantStairThisTurn = false,
  onInstantStairTransit,
}: ContextualActionBarProps) {
  const stairLink = getNearbyStairDestination(
    map,
    activeUnitPos.x,
    activeUnitPos.y,
    activeUnitPos.z,
  );
  const rooftopClimbDest =
    canHassanRooftopClimb && onInstantRooftopClimb
      ? findNearestHassanRooftopClimbDest(map, activeUnitPos)
      : null;
  const nearbyStation = !isServantControlled
    ? getNearbyTransitStation(map, activeUnitPos)
    : undefined;
  const transitDestinations = nearbyStation
    ? getReachableTransitDestinations(map, nearbyStation)
    : [];
  const transitOpen = canUsePublicTransit(dayPhase);

  const currentBuilding = !isServantControlled
    ? getBuildingAt(map, activeUnitPos.x, activeUnitPos.y)
    : undefined;
  const insideCurrentBuilding = Boolean(
    currentBuilding && isPosInsideBuildingInterior(map, currentBuilding, activeUnitPos),
  );
  const ownField = visibleBoundedFields.find((f) => f.isOwn) ?? null;
  const inOwnFieldBuilding = Boolean(
    ownField && currentBuilding && ownField.buildingId === currentBuilding.id && insideCurrentBuilding,
  );
  const canOfferBuild = Boolean(
    onQueueBoundedAction &&
      !isServantControlled &&
      currentBuilding &&
      currentBuilding.isEmptyForBase &&
      !currentBuilding.isLockedPreset &&
      insideCurrentBuilding &&
      !ownField &&
      !visibleBoundedFields.some((f) => f.buildingId === currentBuilding.id),
  );
  const lv1Cost = getBoundedFieldBuildCost(1, masterId);

  const nextLevel = ownField && ownField.level < 4 ? ((ownField.level + 1) as BoundedFieldLevel) : null;
  const nextUpgradeCost = nextLevel ? getBoundedFieldBuildCost(nextLevel, masterId) : null;
  const nextKitCount =
    nextLevel === 2
      ? boundedFieldKits.lv2
      : nextLevel === 3
        ? boundedFieldKits.lv3
        : nextLevel === 4
          ? boundedFieldKits.lv4
          : 0;

  const breachTarget =
    !isServantControlled && activeUnitPos.z === 0 && onQueueBoundedAction
      ? visibleBoundedFields.find((bf) => {
          if (bf.isOwn || !bf.canSilentBreach) return false;
          const b = map.buildings.find((bld) => bld.id === bf.buildingId);
          if (!b) return false;
          return b.doors.some(
            (d) => Math.abs(activeUnitPos.x - d.x) + Math.abs(activeUnitPos.y - d.y) <= 2,
          );
        }) ?? null
      : null;

  const nearbyNewspaperStand =
    !isServantControlled && activeUnitPos.z === 0
      ? (map.newspaperStands ?? []).find(
          (st) =>
            Math.hypot(st.pos.x - activeUnitPos.x, st.pos.y - activeUnitPos.y) <= 2.2,
        ) ?? null
      : null;

  const nearbyShop =
    !isServantControlled && onOpenShop ? getNearbyInteractiveShop(map, activeUnitPos) : null;
  const nearbyGroundDrop =
    !isServantControlled && onPickupGroundLoot
      ? visibleGroundDrops.find(
          (d) =>
            d.pos.z === activeUnitPos.z &&
            Math.hypot(d.pos.x - activeUnitPos.x, d.pos.y - activeUnitPos.y) <= 1.5,
        ) ?? null
      : null;

  useEffect(() => {
    if (
      !stairLink &&
      !(nearbyNewspaperStand && onOpenNewspaper) &&
      !(nearbyShop && onOpenShop) &&
      !(nearbyGroundDrop && onPickupGroundLoot)
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "e" || e.key === "E") {
        e.preventDefault();
        if (stairLink) {
          if (onInstantStairTransit) {
            if (!usedInstantStairThisTurn) {
              onInstantStairTransit(stairLink.to);
            }
          } else {
            onTriggerStair(stairLink.to);
          }
        } else if (nearbyGroundDrop && onPickupGroundLoot) {
          onPickupGroundLoot(nearbyGroundDrop.id);
        } else if (nearbyShop && onOpenShop) {
          onOpenShop(nearbyShop.shopType);
        } else if (nearbyNewspaperStand && onOpenNewspaper) {
          onOpenNewspaper();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    stairLink,
    nearbyGroundDrop,
    nearbyShop,
    nearbyNewspaperStand,
    onTriggerStair,
    onInstantStairTransit,
    usedInstantStairThisTurn,
    onPickupGroundLoot,
    onOpenShop,
    onOpenNewspaper,
  ]);

  const isHotelBuilding = Boolean(
    currentBuilding && insideCurrentBuilding && currentBuilding.category === "HOTEL",
  );
  const isRestLocation = Boolean(isHotelBuilding || (inOwnFieldBuilding && ownField?.status === "ACTIVE"));
  const isInChurch = Boolean(
    currentBuilding && insideCurrentBuilding && currentBuilding.shopType === "CHURCH",
  );

  if (
    !stairLink &&
    !rooftopClimbDest &&
    !nearbyStation &&
    !nearbyNewspaperStand &&
    !nearbyShop &&
    !nearbyGroundDrop &&
    !canOfferBuild &&
    !inOwnFieldBuilding &&
    !breachTarget &&
    !isRestLocation &&
    !isInChurch
  ) {
    return null;
  }

  const isClimbingUp = stairLink ? stairLink.to.z > stairLink.from.z : false;
  const isStairQueued = Boolean(
    stairLink &&
      plannedStairTarget &&
      plannedStairTarget.x === stairLink.to.x &&
      plannedStairTarget.y === stairLink.to.y &&
      plannedStairTarget.z === stairLink.to.z,
  );

  const modeBadgeClass =
    nearbyStation?.mode === "SUBWAY"
      ? "border-indigo-400/70 bg-indigo-950/90 text-indigo-200"
      : nearbyStation?.mode === "BUS"
        ? "border-amber-400/70 bg-amber-950/90 text-amber-200"
        : "border-cyan-400/70 bg-cyan-950/90 text-cyan-200";

  const isBuildQueued = pendingMasterAction?.slot === "BUILD_BOUNDED_FIELD";
  const isUpgradeQueued = pendingMasterAction?.slot === "UPGRADE_BOUNDED_FIELD";
  const isBreachQueued = pendingMasterAction?.slot === "SILENT_BREACH";

  const isBuildBlockedByCombatOrCooldown =
    !isBuildQueued && (inCombat || boundedRebuildCooldownTurns > 0);

  return (
    <div
      data-hud-zone="contextual-bar"
      className="pointer-events-none flex flex-col items-center gap-1.5"
    >
      {canOfferBuild && onQueueBoundedAction ? (
        <button
          type="button"
          disabled={isBuildBlockedByCombatOrCooldown}
          onClick={() => onQueueBoundedAction("BUILD_BOUNDED_FIELD")}
          className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-4 py-1.5 text-xs font-bold shadow-2xl backdrop-blur transition ${
            isBuildQueued
              ? "border-emerald-400 bg-emerald-950/95 text-emerald-100 hover:-translate-y-0.5"
              : isBuildBlockedByCombatOrCooldown
                ? "cursor-not-allowed border-rose-400/40 bg-[#1f0d12]/90 text-rose-200"
                : masterMana >= lv1Cost.buildManaCost
                  ? "border-cyan-400/80 bg-[#0b1b26]/95 text-cyan-100 hover:-translate-y-0.5 hover:bg-[#10293a]"
                  : "border-white/15 bg-[#121722]/90 text-[#8f98a8] hover:-translate-y-0.5"
          }`}
        >
          <span>
            {isBuildQueued
              ? "Queued: Build Bounded Field Lv.1 (Cancel)"
              : inCombat
                ? "Cannot Build Bounded Field (In Combat)"
                : boundedRebuildCooldownTurns > 0
                  ? `Bounded Field Rebuild Cooldown (${boundedRebuildCooldownTurns}t left)`
                  : `Build Bounded Field (Lv.1 · ${lv1Cost.buildManaCost} Mana · 1t)`}
          </span>
        </button>
      ) : null}

      {inOwnFieldBuilding && ownField && onQueueBoundedAction ? (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-cyan-400/50 bg-[#0b1822]/95 px-3.5 py-1.5 text-xs shadow-2xl backdrop-blur">
          <span className="font-bold text-cyan-200">
            Own Bounded Field Lv.{ownField.level} ({ownField.hp}/{ownField.hpMax} HP)
          </span>
          {ownField.upgradeTargetLevel !== null ? (
            <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
              Upgrading → Lv.{ownField.upgradeTargetLevel} ({ownField.upgradeTurnsRemaining}t left ·
              Stay inside base)
            </span>
          ) : nextLevel && nextUpgradeCost ? (
            <button
              type="button"
              onClick={() => onQueueBoundedAction("UPGRADE_BOUNDED_FIELD")}
              className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                isUpgradeQueued
                  ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                  : masterMana >= nextUpgradeCost.buildManaCost
                    ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/35"
                    : "border-white/15 bg-black/40 text-[#8f98a8]"
              }`}
            >
              {isUpgradeQueued
                ? `Queued: Upgrade → Lv.${nextLevel} (Cancel)`
                : `Upgrade → Lv.${nextLevel} (${nextUpgradeCost.buildManaCost} Mana · ${getBoundedFieldUpgradeTurns(
                    nextLevel,
                    nextKitCount > 0,
                  )}t${nextKitCount > 0 ? " · -50% Kit" : ""})`}
            </button>
          ) : (
            <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
              Max Level 4
            </span>
          )}
        </div>
      ) : null}

      {breachTarget && onQueueBoundedAction ? (
        <button
          type="button"
          onClick={() => onQueueBoundedAction("SILENT_BREACH", breachTarget.publicFieldId)}
          className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-4 py-1.5 text-xs font-bold shadow-2xl backdrop-blur transition hover:-translate-y-0.5 ${
            isBreachQueued
              ? "border-emerald-400 bg-emerald-950/95 text-emerald-100"
              : "border-violet-400/80 bg-[#1a1026]/95 text-violet-100 hover:bg-[#28183a]"
          }`}
        >
          <span>
            {isBreachQueued
              ? `Queued: Silent Breach Lv.${breachTarget.level} (Cancel)`
              : `Silent Breach Lv.${breachTarget.level} Barrier (1d100 < ${
                  breachTarget.breachTargetInt ?? 0
                } INT)`}
          </span>
        </button>
      ) : null}

      {isRestLocation && onEnterSleep ? (
        <div
          data-tutorial-target="sleep-controls"
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-indigo-400/50 bg-[#0c1020]/95 px-3 py-1.5 text-xs shadow-2xl backdrop-blur"
        >
          {dayPhase === "NIGHT" ? (
            <>
              <button
                type="button"
                disabled={inCombat}
                onClick={() => onEnterSleep(sleepHealServant)}
                className={`rounded border px-3 py-1 text-[11px] font-bold transition ${
                  inCombat
                    ? "cursor-not-allowed border-rose-400/40 bg-rose-950/50 text-rose-200"
                    : "border-indigo-400/75 bg-indigo-500/25 text-indigo-100 hover:bg-indigo-500/40"
                }`}
              >
                {inCombat ? "Cannot Sleep (In Combat)" : "🌙 Sleep / Rest (Night)"}
              </button>
              {!inCombat && onToggleSleepHealServant ? (
                <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-indigo-200">
                  <input
                    type="checkbox"
                    checked={sleepHealServant}
                    onChange={(e) => onToggleSleepHealServant(e.target.checked)}
                    className="accent-indigo-400"
                  />
                  Heal Servant (-15M/t)
                </label>
              ) : null}
            </>
          ) : (
            <span className="text-[11px] font-semibold text-[#8f98a8]">
              Rest Spot ({isHotelBuilding ? currentBuilding?.name : "Own Base"}) · Sleep unlocks at
              Night (18:00)
            </span>
          )}
        </div>
      ) : null}

      {isInChurch && onOpenChurchContracts ? (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-[#c8aa6e]/60 bg-[#17120a]/95 px-3.5 py-1.5 text-xs shadow-2xl backdrop-blur">
          <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
            Neutral Zone (Combat Disabled)
          </span>
          <button
            type="button"
            onClick={onOpenChurchContracts}
            className="rounded border border-amber-400/70 bg-amber-500/20 px-3 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-500/35"
          >
            Church Mediator · Seal Contracts ({activeContractsCount} Active)
          </button>
        </div>
      ) : null}

      {rooftopClimbDest && onInstantRooftopClimb ? (
        <button
          type="button"
          onClick={() => onInstantRooftopClimb(rooftopClimbDest)}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-teal-400/80 bg-[#0b1f20]/95 px-4 py-2 text-xs font-bold text-teal-200 shadow-2xl backdrop-blur transition hover:-translate-y-0.5 hover:bg-[#112f30]"
        >
          <span>
            {rooftopClimbDest.z === 2
              ? "▲ Climb Rooftop (Instant)"
              : "▼ Drop from Rooftop (Instant)"}
          </span>
          <span className="font-normal text-[#9dd5cf]">
            — L{activeUnitPos.z} → L{rooftopClimbDest.z} ({rooftopClimbDest.x},{rooftopClimbDest.y})
          </span>
        </button>
      ) : null}

      {stairLink ? (
        <button
          type="button"
          disabled={Boolean(onInstantStairTransit && usedInstantStairThisTurn)}
          onClick={() => {
            if (onInstantStairTransit) {
              if (!usedInstantStairThisTurn) {
                onInstantStairTransit(stairLink.to);
              }
            } else {
              onTriggerStair(stairLink.to);
            }
          }}
          className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold shadow-2xl backdrop-blur transition ${
            onInstantStairTransit && usedInstantStairThisTurn
              ? "cursor-not-allowed border-white/20 bg-[#11151d]/85 text-[#64748b] opacity-75"
              : isStairQueued && !onInstantStairTransit
                ? "border-emerald-400 bg-emerald-950/90 text-emerald-200 hover:-translate-y-0.5 hover:bg-emerald-900"
                : isClimbingUp
                  ? "border-amber-400/80 bg-[#1f190b]/95 text-amber-200 hover:-translate-y-0.5 hover:bg-[#2d2410]"
                  : "border-cyan-400/80 bg-[#0b1b24]/95 text-cyan-200 hover:-translate-y-0.5 hover:bg-[#102938]"
          }`}
        >
          <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">E</span>
          <span>
            {onInstantStairTransit
              ? usedInstantStairThisTurn
                ? `${isClimbingUp ? "▲ Climb Up" : "▼ Go Down"} [E] (Used this turn)`
                : isClimbingUp
                  ? "▲ Climb Up [E] (Instant)"
                  : "▼ Go Down [E] (Instant)"
              : isStairQueued
                ? isClimbingUp
                  ? "Queued: ▲ Climb Up (Cancel)"
                  : "Queued: ▼ Go Down (Cancel)"
                : isClimbingUp
                  ? "▲ Climb Up"
                  : "▼ Go Down"}
          </span>
          <span className="font-normal text-[#c8c0ac]">— {stairLink.label}</span>
        </button>
      ) : null}

      {nearbyGroundDrop && onPickupGroundLoot ? (
        <button
          type="button"
          onClick={() => onPickupGroundLoot(nearbyGroundDrop.id)}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/80 bg-[#1c1609]/95 px-4 py-2 text-xs font-bold text-amber-100 shadow-2xl backdrop-blur transition hover:-translate-y-0.5 hover:bg-[#2a210d]"
        >
          <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">E</span>
          <span>Pick Up Dropped Gear / Items</span>
        </button>
      ) : null}

      {nearbyShop && onOpenShop ? (
        <button
          type="button"
          onClick={() => onOpenShop(nearbyShop.shopType)}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#c8aa6e]/80 bg-[#141722]/95 px-4 py-2 text-xs font-bold text-[#facc15] shadow-2xl backdrop-blur transition hover:-translate-y-0.5 hover:bg-[#1e2436]"
        >
          <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">E</span>
          <span>Open {SHOP_DEFINITIONS[nearbyShop.shopType]?.name ?? nearbyShop.building.name}</span>
        </button>
      ) : null}

      {nearbyNewspaperStand && onOpenNewspaper ? (
        <button
          type="button"
          onClick={onOpenNewspaper}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#d6cbb2]/70 bg-[#171411]/95 px-4 py-2 text-xs font-bold text-[#faf4e4] shadow-2xl backdrop-blur transition hover:-translate-y-0.5 hover:bg-[#241f1a]"
        >
          <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">E</span>
          <span>Read Newspaper Stand (Sector 0{nearbyNewspaperStand.sectorId})</span>
          <span className="font-normal text-[#bfb6a2]">· {newspaperCount} Edition(s)</span>
        </button>
      ) : null}

      {nearbyStation && onTriggerTransit ? (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0d1119]/95 px-3.5 py-2 text-xs shadow-2xl backdrop-blur">
          <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${modeBadgeClass}`}>
            {nearbyStation.mode} · L{nearbyStation.pos.z}
          </span>
          <span className="font-semibold text-[#f6eedc]">{nearbyStation.name}</span>
          <span className="text-[10px] text-[#9ba3b4]">0 Mana · 1 Turn</span>

          {transitOpen ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {transitDestinations.map((dest) => {
                const isQueued =
                  plannedTransit?.fromStationId === nearbyStation.id &&
                  plannedTransit?.toStationId === dest.id;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() =>
                      onTriggerTransit(
                        isQueued
                          ? null
                          : {
                              fromStationId: nearbyStation.id,
                              toStationId: dest.id,
                              mode: nearbyStation.mode,
                            },
                      )
                    }
                    className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                      isQueued
                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                        : "border-sky-400/45 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30"
                    }`}
                  >
                    {isQueued ? `Queued → ${dest.name} (Cancel)` : `Board → S${dest.sectorId} ${dest.name}`}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="rounded border border-rose-400/40 bg-rose-950/60 px-2 py-0.5 text-[11px] font-semibold text-rose-200">
              Closed at Night (Daytime 06:00–18:00 Only)
            </span>
          )}

          {servantMaterialized ? (
            <span className="text-[10px] text-amber-300/90">
              (Materialized Servant stays behind)
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
