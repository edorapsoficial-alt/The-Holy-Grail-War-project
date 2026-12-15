import { useState } from "react";
import {
  BLACK_KEYS_MAX,
  BLACK_MARKET_AMMO_ITEMS,
  C4_CHARGES_MAX,
  MAX_CONSUMABLE_SLOTS,
  MOBILITY_GEAR_DURATION_TURNS,
  ORIGIN_BULLETS_MAX,
  PISTOL_MAX_AMMO,
  SHOP_DEFINITIONS,
  SNIPER_MAX_AMMO,
  getCatalogEntry,
  getItemEffectivePrice,
  getMobilityGearDefinition,
  getPawnSellValue,
  getWeaponDefinition,
  type BoundedFieldKits,
  type ClientNotebookEntry,
  type MasterInventory,
  type SectorMapData,
  type ShopCatalogEntry,
  type ShopCatalogItemId,
  type ShopType,
} from "@hgw/shared";
import { SkillIconTile } from "./icons/SkillIconSuite.js";

interface ShopModalProps {
  isOpen: boolean;
  shopType: ShopType | null;
  onClose: () => void;
  map: SectorMapData;
  masterId: string;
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
  boutiqueDisguiseUsed?: boolean;
  boutiqueDisguiseCount?: number;
  hasKireiChurchDiscount?: boolean;
  blackMarketStock?: ShopCatalogItemId[];
  notebookEntries: ClientNotebookEntry[];
  activeContractsCount: number;
  onPurchase: (opts: {
    shopType: ShopType;
    itemId: ShopCatalogItemId;
    targetSectorId?: number;
    targetSlotIndex?: number;
    dossierBar?: "MASTER" | "SERVANT";
  }) => void;
  onPawnItem: (kind: "WEAPON" | "CONSUMABLE" | "MOBILITY_GEAR", itemId: string) => void;
  onOpenContracts?: () => void;
}

/**
 * Interactive 8-Shop Modal for Fuyuki City venues:
 * Diner, Black Market, Shrine, Informant Bar, Boutique, Church, Florist, and Arcane Jeweler.
 */
export function ShopModal({
  isOpen,
  shopType,
  onClose,
  map,
  masterId,
  yen,
  dailyStipend,
  inventory,
  ammo,
  boundedFieldKits,
  boutiqueDisguiseUsed = false,
  boutiqueDisguiseCount = 0,
  hasKireiChurchDiscount = false,
  blackMarketStock = [],
  notebookEntries,
  activeContractsCount,
  onPurchase,
  onPawnItem,
  onOpenContracts,
}: ShopModalProps) {
  const [rumorSectorId, setRumorSectorId] = useState<number>(1);
  const spottedRivals = notebookEntries.filter((e) => e.masterPts > 0 || e.servantPts > 0);
  const [dossierSlot, setDossierSlot] = useState<number>(
    spottedRivals[0]?.slotIndex ?? 1,
  );
  const [dossierBar, setDossierBar] = useState<"MASTER" | "SERVANT">("MASTER");

  if (!isOpen || !shopType) return null;
  const shop = SHOP_DEFINITIONS[shopType];
  if (!shop) return null;

  const trafficBadge =
    shop.npcTraffic === "HIGH"
      ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
      : shop.npcTraffic === "LOW"
        ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
        : "border-rose-400/60 bg-rose-500/15 text-rose-200";

  const selectedDossierValid = spottedRivals.some((r) => r.slotIndex === dossierSlot)
    ? dossierSlot
    : (spottedRivals[0]?.slotIndex ?? 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#c8aa6e]/55 bg-[#0d1119] text-[#f4ecd8] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c8aa6e]/30 bg-[#131824] px-5 py-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-fate-serif text-lg font-bold text-[#facc15]">{shop.name}</h2>
              <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${trafficBadge}`}>
                NPC Traffic: {shop.riskLabel}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#9ba3b4]">{shop.description}</p>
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

        {/* Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#10141e] px-5 py-2 font-mono text-[11px] text-[#a7b0c2]">
          <span>
            Weapon:{" "}
            <strong className="text-amber-200">
              {getWeaponDefinition(inventory.equippedWeapon).name}
            </strong>
          </span>
          <span>
            Mobility:{" "}
            <strong className="text-sky-300">
              {getMobilityGearDefinition(inventory.equippedMobility).name}
              {(inventory.equippedMobility ?? "NONE") !== "NONE"
                ? ` (${inventory.equippedMobilityTurnsRemaining ?? 0}t)`
                : ""}
            </strong>
          </span>
          <span>
            Bag: <strong>{inventory.consumables.length}/{MAX_CONSUMABLE_SLOTS}</strong> slots
          </span>
          <span>
            Ammo: Origin {ammo.originBullets}/{ORIGIN_BULLETS_MAX} · C4 {ammo.c4Charges}/
            {C4_CHARGES_MAX} · Keys {ammo.blackKeys ?? 0}/{BLACK_KEYS_MAX} · Light{" "}
            {ammo.pistolAmmo ?? 0}/{PISTOL_MAX_AMMO} · Heavy {ammo.sniperAmmo ?? 0}/
            {SNIPER_MAX_AMMO}
          </span>
          <span>
            Kits: Lv2({boundedFieldKits.lv2}) Lv3({boundedFieldKits.lv3}) Lv4(
            {boundedFieldKits.lv4})
          </span>
        </div>

        {/* Catalog */}
        <div className="space-y-3 overflow-y-auto p-5 text-xs">
          {shopType === "CHURCH" && onOpenContracts ? (
            <div className="flex items-center justify-between rounded-lg border border-amber-400/45 bg-[#1b150b] px-4 py-2.5">
              <div>
                <div className="font-bold text-amber-200">
                  Holy Church Overseer — Seal Contract Board
                </div>
                <div className="text-[11px] text-[#bfb6a2]">
                  Review active targets, revealed locations, and accept bounty contracts (+1 Seal,
                  +¥100).
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenContracts();
                }}
                className="rounded border border-amber-400/70 bg-amber-500/20 px-3 py-1.5 font-bold text-amber-100 hover:bg-amber-500/35"
              >
                Open Contracts ({activeContractsCount})
              </button>
            </div>
          ) : null}

          {(() => {
            const renderItemCard = (item: ShopCatalogEntry) => {
              const effPrice = getItemEffectivePrice(
                item.id,
                masterId,
                boutiqueDisguiseCount,
                hasKireiChurchDiscount,
              );
              const discounted = effPrice < item.basePriceYen;
              const isEquipped =
                (item.category === "WEAPON" && inventory.equippedWeapon === item.id) ||
                (item.category === "MOBILITY_GEAR" &&
                  (inventory.equippedMobility ?? "NONE") === item.id &&
                  (inventory.equippedMobilityTurnsRemaining ?? 0) >=
                    MOBILITY_GEAR_DURATION_TURNS);
              const blockedKireiOnly =
                item.id === "FREE_BLACK_KEYS" && masterId !== "kirei";
              const blockedDossier =
                item.id === "TARGET_DOSSIER" && spottedRivals.length === 0;
              const blockedDisguiseUsed =
                item.id === "DISGUISE_SWAP" && boutiqueDisguiseUsed;
              const blockedMaxAmmo =
                (item.id === "AMMO_PISTOL_ROUNDS" && (ammo.pistolAmmo ?? 0) >= PISTOL_MAX_AMMO) ||
                (item.id === "AMMO_SNIPER_ROUNDS" && (ammo.sniperAmmo ?? 0) >= SNIPER_MAX_AMMO) ||
                (item.id === "AMMO_ORIGIN_BULLET" && ammo.originBullets >= ORIGIN_BULLETS_MAX) ||
                (item.id === "AMMO_C4_CHARGE" && ammo.c4Charges >= C4_CHARGES_MAX) ||
                (item.id === "AMMO_BLACK_KEYS" && (ammo.blackKeys ?? 0) >= BLACK_KEYS_MAX);
              const canAfford = yen >= effPrice;
              const disabled =
                !canAfford ||
                isEquipped ||
                blockedKireiOnly ||
                blockedDossier ||
                blockedDisguiseUsed ||
                blockedMaxAmmo;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-lg border border-white/15 bg-[#121722] p-3.5"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <SkillIconTile
                        iconId={item.id}
                        label={item.name}
                        size="md"
                        active={isEquipped}
                        disabled={disabled && !isEquipped}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-[#f4ecd8]">{item.name}</span>
                          <div className="text-right font-mono">
                        {discounted && hasKireiChurchDiscount && shopType === "CHURCH" ? (
                          <span className="mr-1.5 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-200">
                            -30% Blessing
                          </span>
                        ) : null}
                        {discounted ? (
                          <span className="mr-1.5 text-[10px] text-[#7f8899] line-through">
                            ¥{item.basePriceYen}
                          </span>
                        ) : null}
                        <span
                          className={`font-bold ${
                            effPrice === 0
                              ? "text-emerald-300"
                              : canAfford
                                ? "text-amber-300"
                                : "text-rose-400"
                          }`}
                        >
                          {effPrice === 0 ? "FREE" : `¥${effPrice}`}
                        </span>
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-[#9ba3b4]">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {item.id === "SECTOR_RUMOR" ? (
                      <div className="mt-2.5 flex items-center gap-2">
                        <label className="text-[10px] font-semibold text-[#c8aa6e]">
                          Target Sector:
                        </label>
                        <select
                          value={rumorSectorId}
                          onChange={(e) => setRumorSectorId(Number(e.target.value))}
                          className="flex-1 rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[11px] text-[#f4ecd8]"
                        >
                          {(map.sectors ?? []).map((sec) => (
                            <option key={sec.id} value={sec.id}>
                              S0{sec.id}: {sec.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}

                    {item.id === "TARGET_DOSSIER" ? (
                      <div className="mt-2.5 space-y-1.5">
                        {spottedRivals.length === 0 ? (
                          <div className="text-[10px] font-semibold text-rose-300">
                            Requires at least 1% Notebook intel on a rival first.
                          </div>
                        ) : (
                          <>
                            <select
                              value={selectedDossierValid}
                              onChange={(e) => setDossierSlot(Number(e.target.value))}
                              className="w-full rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[11px] text-[#f4ecd8]"
                            >
                              {spottedRivals.map((r) => (
                                <option key={r.slotIndex} value={r.slotIndex}>
                                  Slot #{r.slotIndex}:{" "}
                                  {r.revealedMasterName ??
                                    r.revealedServantName ??
                                    (r.revealedServantClass
                                      ? `Enemy ${r.revealedServantClass}`
                                      : "Unknown Rival")}{" "}
                                  (M {Math.floor(r.masterPts / 10)}% · S{" "}
                                  {Math.floor(r.servantPts / 10)}%)
                                </option>
                              ))}
                            </select>
                            <div className="flex gap-1.5">
                              {(["MASTER", "SERVANT"] as const).map((track) => (
                                <button
                                  key={track}
                                  type="button"
                                  onClick={() => setDossierBar(track)}
                                  className={`flex-1 rounded border px-2 py-0.5 text-[10px] font-bold ${
                                    dossierBar === track
                                      ? "border-amber-400 bg-amber-500/20 text-amber-200"
                                      : "border-white/15 text-[#9ba3b4]"
                                  }`}
                                >
                                  +15% {track === "MASTER" ? "Master" : "Servant"}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#8f98a8]">
                      {item.category.replace("_", " ")}
                    </span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onPurchase({
                          shopType,
                          itemId: item.id,
                          ...(item.id === "SECTOR_RUMOR" ? { targetSectorId: rumorSectorId } : {}),
                          ...(item.id === "TARGET_DOSSIER" && selectedDossierValid > 0
                            ? { targetSlotIndex: selectedDossierValid, dossierBar }
                            : {}),
                        })
                      }
                      className={`rounded border px-3 py-1 font-bold transition ${
                        isEquipped
                          ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                          : disabled
                            ? "cursor-not-allowed border-white/10 bg-white/5 text-[#64748b]"
                            : "border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/35"
                      }`}
                    >
                      {isEquipped
                        ? "Equipped"
                        : blockedDisguiseUsed
                          ? "Used (1/Match)"
                          : blockedMaxAmmo
                            ? "Max Ammo"
                            : blockedKireiOnly
                              ? "Kirei Only"
                              : !canAfford
                                ? "Insufficient ¥"
                                : "Purchase"}
                    </button>
                  </div>
                </div>
              );
            };

            if (shopType === "BLACK_MARKET") {
              const contrabandItems =
                blackMarketStock.length > 0
                  ? shop.items.filter(
                      (i) =>
                        i.category !== "AMMO" &&
                        i.id !== "INVESTIGATE_PERSON" &&
                        blackMarketStock.includes(i.id),
                    )
                  : shop.items
                      .filter((i) => i.category !== "AMMO" && i.id !== "INVESTIGATE_PERSON")
                      .slice(0, 6);
              const alwaysAvailableRecon = shop.items.filter(
                (i) => i.id === "INVESTIGATE_PERSON",
              );
              return (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded border border-rose-400/35 bg-rose-950/35 px-3 py-1.5 text-[11px]">
                      <span className="font-bold text-rose-200">
                        Match Contraband Stock (6 of 24 · Min. 2 Weapons)
                      </span>
                      <span className="font-mono text-[10px] text-[#bfb6a2]">
                        Rerolls every new match
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {contrabandItems.map(renderItemCard)}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded border border-amber-400/35 bg-amber-950/25 px-3 py-1.5 text-[11px]">
                      <span className="font-bold text-amber-200">
                        Ammunition, Munitions &amp; Field Recon (Always Available · Excluded from 6-Item Limit)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {alwaysAvailableRecon.map(renderItemCard)}
                      {BLACK_MARKET_AMMO_ITEMS.map(renderItemCard)}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {shop.items.map(renderItemCard)}
              </div>
            );
          })()}

          {/* Jeweler 50% Pawn Counter */}
          {shopType === "JEWELER" ? (
            <div className="mt-3 rounded-lg border border-amber-400/35 bg-[#16130d] p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Arcane Jeweler — Pawn Counter (50% Refund)
              </div>
              <p className="mt-0.5 text-[10px] text-[#a7b0c2]">
                Sell unneeded Black Market weapons, mobility gear, or consumables for instant Yen.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {inventory.equippedWeapon !== "STARTER_WEAPON" ? (
                  <button
                    type="button"
                    onClick={() => onPawnItem("WEAPON", inventory.equippedWeapon)}
                    className="rounded border border-amber-400/55 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    Pawn {getWeaponDefinition(inventory.equippedWeapon).name} (+¥
                    {getPawnSellValue("WEAPON", inventory.equippedWeapon)})
                  </button>
                ) : null}
                {(inventory.equippedMobility ?? "NONE") !== "NONE" ? (
                  <button
                    type="button"
                    onClick={() =>
                      onPawnItem("MOBILITY_GEAR", inventory.equippedMobility ?? "NONE")
                    }
                    className="rounded border border-amber-400/55 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    Pawn {getMobilityGearDefinition(inventory.equippedMobility).name} (+¥
                    {getPawnSellValue("MOBILITY_GEAR", inventory.equippedMobility ?? "NONE")})
                  </button>
                ) : null}
                {inventory.consumables.map((stack, idx) => (
                  <button
                    key={`${stack.itemId}-${idx}`}
                    type="button"
                    onClick={() => onPawnItem("CONSUMABLE", stack.itemId)}
                    className="rounded border border-amber-400/55 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    Pawn 1× {getCatalogEntry(stack.itemId)?.name ?? stack.itemId} (+¥
                    {getPawnSellValue("CONSUMABLE", stack.itemId)})
                  </button>
                ))}
                {inventory.equippedWeapon === "STARTER_WEAPON" &&
                (inventory.equippedMobility ?? "NONE") === "NONE" &&
                inventory.consumables.length === 0 ? (
                  <span className="text-[11px] text-[#7f8899]">
                    No non-starter weapon, mobility gear, or consumable items in your bag to pawn.
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
