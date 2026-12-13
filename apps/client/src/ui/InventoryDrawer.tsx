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
            .filter(
              (s) =>
                s.turnsRemaining > 0 &&
                (s.kind === "ADRENALINE_RUSH" ||
                  s.kind === "SADISTIC_ADRENALINE" ||
                  s.kind === "SPORTS_BOOST" ||
                  s.kind === "AEGIS_WARD" ||
                  s.kind === "OPTICAL_CLOAK" ||
                  s.kind === "THERMAL_VISION" ||
                  s.kind === "BLEEDING" ||
                  s.kind === "CURSED_WOUND" ||
                  s.kind === "LOVE_SPOT" ||
                  s.kind === "TWIN_SPEAR_WOUND"),
            )
            .map((s) => (
              <div
                key={s.kind}
                className="rounded-lg border border-cyan-400/40 bg-cyan-950/40 px-3.5 py-1.5 text-[11px] font-semibold text-cyan-200"
              >
                {s.kind === "ADRENALINE_RUSH"
                  ? `Adrenaline Rush (+3 MOV · ${s.turnsRemaining}t)`
                  : s.kind === "SADISTIC_ADRENALINE"
                    ? `Sadistic Adrenaline (+3 MOV while target in LOS / 1t grace · ${s.turnsRemaining}t)`
                    : s.kind === "BLEEDING"
                      ? `Bleeding (-15 Physical HP/t · ${s.turnsRemaining}t)`
                      : s.kind === "CURSED_WOUND"
                        ? `Gáe Buidhe Cursed Wound (All HP healing blocked · ${s.turnsRemaining}t)`
                        : s.kind === "LOVE_SPOT"
                          ? `Love Spot (-15% AGI & AIM · ${s.turnsRemaining}t)`
                          : s.kind === "TWIN_SPEAR_WOUND"
                            ? `Twin Spear Wound (Max HP reduced by ${s.maxHpReduction ?? 0} until Dawn)`
                            : s.kind === "SPORTS_BOOST"
                              ? `Sports Energy Boost (+2 MOV · ${s.turnsRemaining}t)`
                              : s.kind === "AEGIS_WARD"
                                ? `Mystic Aegis Ward (+25% Damage Resist · ${s.turnsRemaining}t)`
                                : s.kind === "OPTICAL_CLOAK"
                                  ? `Optical Camouflage Cloak (+20% Dodge, No Footprints, Anti-Investigate · ${s.turnsRemaining}t)`
                                  : `Thermal Vision (Footprints Day/Night, Reveals Traps in LOS, +15% Hit · ${s.turnsRemaining}t)`}
              </div>
            ))}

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
              <div className="mt-1.5 text-sm font-bold text-white">{weapon.name}</div>
              <p className="mt-1 text-[11px] text-[#a7b0c2]">{weapon.description}</p>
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
              <div className="mt-1.5 text-sm font-bold text-white">{mobilityGear.name}</div>
              <p className="mt-1 text-[11px] text-[#a7b0c2]">{mobilityGear.description}</p>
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
                    <div>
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
              <div className="mt-2 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">Origin Bullets:</span>
                  <strong className="text-amber-300">
                    {ammo.originBullets} / {ORIGIN_BULLETS_MAX}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">C4 Demolition Charges:</span>
                  <strong className="text-amber-300">
                    {ammo.c4Charges} / {C4_CHARGES_MAX}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">Consecrated Black Keys:</span>
                  <strong className="text-sky-300">
                    {ammo.blackKeys ?? 0} / {BLACK_KEYS_MAX}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">Light Firearm Rounds:</span>
                  <strong className="text-emerald-300">
                    {ammo.pistolAmmo ?? 0} / {PISTOL_MAX_AMMO}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">Heavy Firearm Rounds:</span>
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
              <div className="mt-2 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">Lv.2 Upgrade Kits:</span>
                  <strong className="text-cyan-300">{boundedFieldKits.lv2}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">Lv.3 Upgrade Kits:</span>
                  <strong className="text-cyan-300">{boundedFieldKits.lv3}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9ba3b4]">Lv.4 Upgrade Kits:</span>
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
