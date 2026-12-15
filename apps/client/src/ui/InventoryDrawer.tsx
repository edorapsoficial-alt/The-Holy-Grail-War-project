import {
  BLACK_KEYS_MAX,
  C4_CHARGES_MAX,
  MAX_CONSUMABLE_SLOTS,
  MAX_CONSUMABLE_STACK,
  ORIGIN_BULLETS_MAX,
  PISTOL_MAX_AMMO,
  SNIPER_MAX_AMMO,
  getConsumableDefinition,
  getMobilityGearDefinition,
  getWeaponDefinition,
  type ActiveStatus,
  type BoundedFieldKits,
  type ConsumableItemId,
  type MasterInventory,
  type QueuedCombatAction,
} from "@hgw/shared";
import { SkillIcon, SkillIconTile } from "./icons/SkillIconSuite.js";

interface InventoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  yen: number;
  dailyStipend?: number;
  inventory: MasterInventory;
  ammo: {
    originBullets: number;
    c4Charges: number;
    blackKeys?: number;
    pistolAmmo?: number;
    sniperAmmo?: number;
  };
  boundedFieldKits: BoundedFieldKits;
  masterStatuses?: ActiveStatus[];
  pendingMasterAction: QueuedCombatAction | null;
  combatInteractable: boolean;
  onUseConsumable: (itemId: ConsumableItemId) => void;
}

/**
 * Interactive Bag / Inventory Drawer [I] showing Yen, Equipped Weapon,
 * 4-slot Consumables (max 3 stack), Special Munitions, and Base Materials Pouch.
 */
export function InventoryDrawer({
  isOpen,
  onClose,
  yen,
  dailyStipend,
  inventory,
  ammo,
  boundedFieldKits,
  masterStatuses = [],
  pendingMasterAction,
  combatInteractable,
  onUseConsumable,
}: InventoryDrawerProps) {
  if (!isOpen) return null;

  const weapon = getWeaponDefinition(inventory.equippedWeapon);
  const mobilityGear = getMobilityGearDefinition(inventory.equippedMobility);
  const blessing = masterStatuses.find(
    (s) => s.kind === "CHURCH_BLESSING" && s.turnsRemaining > 0,
  );
  const slots = Array.from({ length: MAX_CONSUMABLE_SLOTS }, (_, idx) => {
    return inventory.consumables[idx] ?? null;
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#c8aa6e]/50 bg-[#0d1119] text-[#f4ecd8] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#c8aa6e]/30 bg-[#131824] px-5 py-3.5">
          <div>
            <h2 className="font-fate-serif text-lg font-bold text-[#facc15]">
              Master Inventory &amp; Equipment Bag
            </h2>
            <p className="text-[11px] text-[#9ba3b4]">
              1 Weapon · {MAX_CONSUMABLE_SLOTS} Consumable Slots (stack up to {MAX_CONSUMABLE_STACK})
              · Special Munitions &amp; Base Materials Pouch
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              title={
                dailyStipend !== undefined
                  ? `Current Yen: ¥${yen} · Next Dawn stipend: +¥${dailyStipend}/day`
                  : undefined
              }
              className="rounded border border-amber-400/50 bg-amber-500/15 px-3 py-1 font-mono text-sm font-bold text-amber-300"
            >
              ¥{yen.toLocaleString()}
              {dailyStipend !== undefined ? (
                <span className="ml-1.5 text-[11px] font-semibold text-emerald-300">
                  (+¥{dailyStipend}/d)
                </span>
              ) : null}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-bold text-[#c8c0ae] hover:bg-white/10"
            >
              Close [Esc]
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5 text-xs">
          {blessing ? (
            <div className="rounded-lg border border-sky-400/50 bg-sky-950/50 px-3.5 py-2 text-[11px] font-semibold text-sky-200">
              ✝ Church Protective Blessing active: +10% Master Damage Resistance (
              {blessing.turnsRemaining} turn(s) remaining).
            </div>
          ) : null}
          {masterStatuses
            .filter((s) => {
              if (s.turnsRemaining <= 0) return false;
              const kind = s.kind as string;
              return (
                kind === "ADRENALINE_RUSH" ||
                kind === "SADISTIC_ADRENALINE" ||
                kind === "SPORTS_BOOST" ||
                kind === "AEGIS_WARD" ||
                kind === "OPTICAL_CLOAK" ||
                kind === "THERMAL_VISION" ||
                kind === "BLEEDING" ||
                kind === "CURSED_WOUND" ||
                kind === "LOVE_SPOT" ||
                kind === "TWIN_SPEAR_WOUND" ||
                kind === "CONQUERORS_CHARISMA" ||
                kind === "INTIMIDATED_HIT" ||
                kind === "PROFANE_RITUAL" ||
                kind === "STUNNED" ||
                kind === "SLOWED" ||
                kind === "GANDR_CURSE" ||
                kind === "SILENCED" ||
                kind === "ROOTED" ||
                kind === "BLINDED" ||
                kind === "POISONED" ||
                kind === "SILENT_PARASITE" ||
                kind === "REVEALED"
              );
            })
            .map((s) => {
              const kind = s.kind as string;
              const isDebuff =
                kind === "BLEEDING" ||
                kind === "CURSED_WOUND" ||
                kind === "LOVE_SPOT" ||
                kind === "TWIN_SPEAR_WOUND" ||
                kind === "INTIMIDATED_HIT" ||
                kind === "PROFANE_RITUAL" ||
                kind === "STUNNED" ||
                kind === "SLOWED" ||
                kind === "GANDR_CURSE" ||
                kind === "SILENCED" ||
                kind === "ROOTED" ||
                kind === "BLINDED" ||
                kind === "POISONED" ||
                kind === "SILENT_PARASITE" ||
                kind === "REVEALED";
              const label =
                kind === "ADRENALINE_RUSH"
                  ? `Adrenaline Rush (+3 MOV · ${s.turnsRemaining}t)`
                  : kind === "SADISTIC_ADRENALINE"
                    ? `Sadistic Adrenaline (+3 MOV while target in LOS / 1t grace · ${s.turnsRemaining}t)`
                    : kind === "BLEEDING"
                      ? `Bleeding (-15 Physical HP/t · ${s.turnsRemaining}t)`
                      : kind === "CURSED_WOUND"
                        ? `Gáe Buidhe Cursed Wound (All HP healing blocked · ${s.turnsRemaining}t)`
                        : kind === "LOVE_SPOT"
                          ? `Love Spot (-15% AGI & AIM · ${s.turnsRemaining}t)`
                          : kind === "TWIN_SPEAR_WOUND"
                            ? `Twin Spear Wound (Max HP reduced by ${s.maxHpReduction ?? 0} until Dawn)`
                            : kind === "CONQUERORS_CHARISMA"
                              ? `CONQUEROR +15% DR (${s.turnsRemaining}t)`
                              : kind === "INTIMIDATED_HIT"
                                ? `INTIMIDATED -10% HIT (${s.turnsRemaining}t)`
                                : kind === "PROFANE_RITUAL"
                                  ? `PROFANE RITUAL (-20% AIM / -1 MOV · ${s.turnsRemaining}t)`
                                  : kind === "STUNNED"
                                    ? `STUNNED (Cannot move or act · ${s.turnsRemaining}t)`
                                    : kind === "SLOWED"
                                      ? `SLOWED (-2 MOV · ${s.turnsRemaining}t)`
                                      : kind === "GANDR_CURSE"
                                        ? `Gandr Curse (-15% AGI / -10% AIM · ${s.turnsRemaining}t)`
                                        : kind === "SILENCED"
                                          ? `Silenced (Skills blocked · ${s.turnsRemaining}t)`
                                          : kind === "ROOTED"
                                            ? `Rooted (Movement blocked · ${s.turnsRemaining}t)`
                                            : kind === "BLINDED"
                                              ? `Blinded (-30% Hit · ${s.turnsRemaining}t)`
                                              : kind === "POISONED"
                                                ? `Poisoned (-20 HP/t · ${s.turnsRemaining}t)`
                                                : kind === "SILENT_PARASITE"
                                                  ? `Silent Parasite (-25 Mana/t & DoT · ${s.turnsRemaining}t)`
                                                  : kind === "REVEALED"
                                                    ? `Revealed (Exposed through Fog · ${s.turnsRemaining}t)`
                                                    : kind === "SPORTS_BOOST"
                                                      ? `Sports Energy Boost (+2 MOV · ${s.turnsRemaining}t)`
                                                      : kind === "AEGIS_WARD"
                                                        ? `Mystic Aegis Ward (+25% Damage Resist · ${s.turnsRemaining}t)`
                                                        : kind === "OPTICAL_CLOAK"
                                                          ? `Optical Camouflage Cloak (+20% Dodge, No Footprints, Anti-Investigate · ${s.turnsRemaining}t)`
                                                          : `Thermal Vision (Footprints Day/Night, Reveals Traps in LOS, +15% Hit · ${s.turnsRemaining}t)`;
              return (
                <div
                  key={`${s.kind}-${s.turnsRemaining}`}
                  className={`rounded-lg border px-3.5 py-1.5 text-[11px] font-semibold ${
                    isDebuff
                      ? "border-rose-400/50 bg-rose-950/40 text-rose-200"
                      : "border-cyan-400/40 bg-cyan-950/40 text-cyan-200"
                  }`}
                >
                  {label}
                </div>
              );
            })}

          {/* Equipped Weapon & Mobility Gear */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-[#c8aa6e]/35 bg-[#121722] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#c8aa6e]">
                  Equipped Weapon (Slot Q)
                </span>
                <span className="rounded border border-white/15 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                  {weapon.range}t · {weapon.scalingStat}
                </span>
              </div>
              <div className="mt-2 flex items-start gap-3">
                <SkillIconTile
                  iconId={weapon.id}
                  label={weapon.name}
                  hotkey="Q"
                  size="md"
                  active
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white">{weapon.name}</div>
                  <p className="mt-0.5 text-[11px] text-[#a7b0c2]">{weapon.description}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-sky-400/35 bg-[#121722] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  Equipped Mobility Gear
                </span>
                <span className="rounded border border-white/15 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-sky-200">
                  +{mobilityGear.explorationMoveBonus}t Exp · +{mobilityGear.combatMoveBonus}t Cbt
                  {(inventory.equippedMobility ?? "NONE") !== "NONE"
                    ? ` · ${inventory.equippedMobilityTurnsRemaining ?? 0}t`
                    : ""}
                </span>
              </div>
              <div className="mt-2 flex items-start gap-3">
                <SkillIconTile
                  iconId={mobilityGear.id}
                  label={mobilityGear.name}
                  size="md"
                  tone="azure"
                  active={(inventory.equippedMobility ?? "NONE") !== "NONE"}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white">{mobilityGear.name}</div>
                  <p className="mt-0.5 text-[11px] text-[#a7b0c2]">{mobilityGear.description}</p>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Consumable Slots */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#c8aa6e]">
                Consumable Slots ({inventory.consumables.length}/{MAX_CONSUMABLE_SLOTS})
              </span>
              <span className="text-[10px] text-[#8f98a8]">
                Using an item replaces your Master action for this WEGO turn.
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {slots.map((stack, idx) => {
                if (!stack) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="flex h-24 items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#10141e] text-[11px] text-[#5e6678]"
                    >
                      Empty Bag Slot #{idx + 1}
                    </div>
                  );
                }
                const def = getConsumableDefinition(stack.itemId);
                const isQueued =
                  pendingMasterAction?.slot === "USE_ITEM" &&
                  pendingMasterAction.itemId === stack.itemId;
                return (
                  <div
                    key={`${stack.itemId}-${idx}`}
                    className={`flex flex-col justify-between rounded-lg border p-3 ${
                      isQueued
                        ? "border-emerald-400 bg-emerald-950/40"
                        : "border-white/15 bg-[#131824]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <SkillIconTile
                        iconId={def.id}
                        label={def.name}
                        size="sm"
                        active={isQueued}
                        disabled={!combatInteractable}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#f4ecd8]">{def.name}</span>
                          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            ×{stack.quantity}/{MAX_CONSUMABLE_STACK}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] leading-snug text-[#9ba3b4]">
                          {def.description}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-mono text-[9px] text-[#7f8899]">
                        Phase {def.phase} ·{" "}
                        {def.targetType === "SELF" ? "Instant" : `Target ${def.range}t`}
                      </span>
                      <button
                        type="button"
                        disabled={!combatInteractable}
                        onClick={() => onUseConsumable(stack.itemId)}
                        className={`rounded border px-2.5 py-1 text-[10px] font-bold transition ${
                          !combatInteractable
                            ? "cursor-not-allowed border-white/10 text-[#64748b]"
                            : isQueued
                              ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                              : "border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30"
                        }`}
                      >
                        {isQueued
                          ? "Queued (Cancel)"
                          : def.targetType === "SELF"
                            ? "Use Now"
                            : def.targetType === "SINGLE_ENTITY"
                              ? "Select Person"
                              : "Select Tile"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ammo & Base Materials Pouch */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-white/15 bg-[#121722] p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                Special Munitions Pouch
              </div>
              <div className="mt-2 space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="AMMO_ORIGIN_BULLET" size={16} />
                    Origin Bullets:
                  </span>
                  <strong className="text-amber-300">
                    {ammo.originBullets} / {ORIGIN_BULLETS_MAX}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="AMMO_C4_CHARGE" size={16} />
                    C4 Demolition Charges:
                  </span>
                  <strong className="text-amber-300">
                    {ammo.c4Charges} / {C4_CHARGES_MAX}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="AMMO_BLACK_KEYS" size={16} />
                    Consecrated Black Keys:
                  </span>
                  <strong className="text-sky-300">
                    {ammo.blackKeys ?? 0} / {BLACK_KEYS_MAX}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="AMMO_PISTOL_ROUNDS" size={16} />
                    Light Firearm Rounds:
                  </span>
                  <strong className="text-emerald-300">
                    {ammo.pistolAmmo ?? 0} / {PISTOL_MAX_AMMO}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="AMMO_SNIPER_ROUNDS" size={16} />
                    Heavy Firearm Rounds:
                  </span>
                  <strong className="text-emerald-300">
                    {ammo.sniperAmmo ?? 0} / {SNIPER_MAX_AMMO}
                  </strong>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-white/15 bg-[#121722] p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Base Materials Pouch (Bounded Field Kits)
              </div>
              <div className="mt-2 space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="BOUNDED_KIT_LV2" size={16} />
                    Lv.2 Upgrade Kits:
                  </span>
                  <strong className="text-cyan-300">{boundedFieldKits.lv2}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="BOUNDED_KIT_LV3" size={16} />
                    Lv.3 Upgrade Kits:
                  </span>
                  <strong className="text-cyan-300">{boundedFieldKits.lv3}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[#9ba3b4]">
                    <SkillIcon iconId="BOUNDED_KIT_LV4" size={16} />
                    Lv.4 Upgrade Kits:
                  </span>
                  <strong className="text-cyan-300">{boundedFieldKits.lv4}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
