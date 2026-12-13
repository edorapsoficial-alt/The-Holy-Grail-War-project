import { useState } from "react";
import {
  ALL_SHOP_TYPES,
  BLACK_MARKET_CATALOG,
  SHOP_DEFINITIONS,
  getCatalogEntry,
  getWeaponDefinition,
  type RoomSnapshot,
  type ShopCatalogItemId,
  type ShopType,
} from "@hgw/shared";

interface EconomyShopsDebugTabProps {
  roomSnapshot: RoomSnapshot | null;
  roomPlayerId: string | null;
  showShopTrafficOverlay: boolean;
  onToggleShopTrafficOverlay: (value: boolean) => void;
  onAddYen: (amount?: number) => void;
  onGrantAllItems: () => void;
  onTeleportShop: (shopType: ShopType) => void;
  onRerollBlackMarket: () => void;
  onGrantBlackMarketItem: (itemId: ShopCatalogItemId) => void;
}

/**
 * DevPanel tab for Subphase 2.3.2 (Economy ¥, 4-Slot Bag, 8 Interactive Shops,
 * Smoke Clouds, Ground Loot Drops & Shop NPC Traffic Tiers).
 * Gated behind VITE_ENABLE_DEBUG_TOOLS via DevPanel.
 */
export function EconomyShopsDebugTab({
  roomSnapshot,
  roomPlayerId,
  showShopTrafficOverlay,
  onToggleShopTrafficOverlay,
  onAddYen,
  onGrantAllItems,
  onTeleportShop,
  onRerollBlackMarket,
  onGrantBlackMarketItem,
}: EconomyShopsDebugTabProps) {
  const [selectedBmItem, setSelectedBmItem] = useState<ShopCatalogItemId>(
    BLACK_MARKET_CATALOG[0].id,
  );
  const me = roomSnapshot?.players.find((p) => p.playerId === roomPlayerId) ?? null;

  if (!roomSnapshot || !me) {
    return (
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3 text-xs">
        <div className="font-bold uppercase tracking-wider text-amber-300">
          Economy &amp; Shops Debugger Offline
        </div>
        <p className="text-[#9ba3b4]">
          Connect to an online match to add ¥ Yen, grant items/kits, view NPC traffic tiers, and
          teleport directly to any of the {ALL_SHOP_TYPES.length} shop counters.
        </p>
      </div>
    );
  }

  const weaponName = getWeaponDefinition(
    me.inventory?.equippedWeapon ?? "STARTER_WEAPON",
  ).name;
  const consumablesCount = me.inventory?.consumables?.length ?? 0;
  const smokeCount = roomSnapshot.smokeClouds?.length ?? 0;
  const dropCount = roomSnapshot.visibleGroundDrops?.length ?? 0;
  const bmStock = roomSnapshot.blackMarketStock ?? [];
  const bmWeaponCount = bmStock.filter(
    (id) => getCatalogEntry(id)?.category === "WEAPON",
  ).length;

  return (
    <div className="space-y-4 text-xs">
      {/* Live Economy Telemetry */}
      <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#121722] p-3 font-mono text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Master Yen:</span>
          <strong className="text-amber-300">¥{me.yen.toLocaleString()}</strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Equipped Weapon:</span>
          <strong className="text-emerald-300">{weaponName}</strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Consumables Bag:</span>
          <strong className="text-sky-300">{consumablesCount} / 4 slots</strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Ammo (Orig / C4 / Keys / Pst / Snp):</span>
          <strong className="text-rose-300">
            {me.ammo.originBullets} / {me.ammo.c4Charges} / {me.ammo.blackKeys ?? 0} /{" "}
            {me.ammo.pistolAmmo ?? 0} / {me.ammo.sniperAmmo ?? 0}
          </strong>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#9ba3b4]">Active Smoke / Ground Drops:</span>
          <strong className="text-cyan-300">
            {smokeCount} / {dropCount}
          </strong>
        </div>
      </div>

      {/* Economy & Grant Actions */}
      <div className="space-y-2 rounded-lg border border-amber-400/25 bg-[#1a150b] p-3">
        <div className="font-bold uppercase tracking-wider text-amber-300">
          Currency &amp; Supply Grants
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onAddYen(1000)}
            className="rounded border border-amber-400/60 bg-amber-500/20 px-2.5 py-1.5 font-bold text-amber-100 hover:bg-amber-500/35"
          >
            +¥1,000
          </button>
          <button
            type="button"
            onClick={onGrantAllItems}
            className="rounded border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1.5 font-bold text-emerald-100 hover:bg-emerald-500/35"
          >
            Grant All Items &amp; Kits
          </button>
        </div>
      </div>

      {/* Black Market 6/24 Match Rotation & 24-Item Tester */}
      <div className="space-y-2 rounded-lg border border-rose-400/30 bg-[#1a0f14] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="font-bold uppercase tracking-wider text-rose-300">
            Black Market Rotation ({bmStock.length}/6 · {bmWeaponCount}W)
          </div>
          <button
            type="button"
            onClick={onRerollBlackMarket}
            className="rounded border border-rose-400/60 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-100 hover:bg-rose-500/35"
          >
            Reroll 6-Item Stock
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {bmStock.map((id) => {
            const entry = getCatalogEntry(id);
            const isWeapon = entry?.category === "WEAPON";
            return (
              <span
                key={id}
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                  isWeapon
                    ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                    : "border-white/15 bg-black/30 text-[#d6dde8]"
                }`}
              >
                {entry?.name ?? id}
              </span>
            );
          })}
        </div>
        <div className="space-y-1.5 border-t border-white/10 pt-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#c8aa6e]">
            24-Item Contraband Tester
          </div>
          <div className="flex gap-1.5">
            <select
              value={selectedBmItem}
              onChange={(e) => setSelectedBmItem(e.target.value as ShopCatalogItemId)}
              className="min-w-0 flex-1 rounded border border-white/15 bg-[#0b0e14] px-2 py-1 text-[11px] text-[#f4ecd8]"
            >
              {BLACK_MARKET_CATALOG.map((entry, idx) => (
                <option key={entry.id} value={entry.id}>
                  #{idx + 1} [{entry.category === "WEAPON" ? "WPN" : "ITEM"}] {entry.name} (¥
                  {entry.basePriceYen})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onGrantBlackMarketItem(selectedBmItem)}
              className="rounded border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-100 hover:bg-emerald-500/35"
            >
              Grant
            </button>
          </div>
        </div>
      </div>

      {/* Map Overlay */}
      <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#121722] px-3 py-2.5">
        <span className="font-semibold text-[#f4ecd8]">Show Shop NPC Traffic Tier Overlay</span>
        <input
          type="checkbox"
          checked={showShopTrafficOverlay}
          onChange={(e) => onToggleShopTrafficOverlay(e.target.checked)}
          className="h-4 w-4 accent-amber-400"
        />
      </label>

      {/* Shop Counter Teleporters */}
      <div className="space-y-2 rounded-lg border border-sky-400/25 bg-[#0d1522] p-3">
        <div className="font-bold uppercase tracking-wider text-sky-300">
          Teleport to Shop Counters (All {ALL_SHOP_TYPES.length} Venues)
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {ALL_SHOP_TYPES.map((st) => {
            const def = SHOP_DEFINITIONS[st];
            const tierTone =
              def.npcTraffic === "HIGH"
                ? "text-emerald-300"
                : def.npcTraffic === "LOW"
                  ? "text-amber-300"
                  : "text-rose-300";
            return (
              <button
                key={st}
                type="button"
                onClick={() => onTeleportShop(st)}
                className="flex items-center justify-between rounded border border-white/15 bg-[#121826] px-2.5 py-1.5 text-left hover:border-amber-400/60 hover:bg-[#192133]"
              >
                <span className="font-semibold text-[#f4ecd8]">{def.name}</span>
                <span className={`font-mono text-[10px] font-bold ${tierTone}`}>
                  [{def.npcTraffic}]
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
