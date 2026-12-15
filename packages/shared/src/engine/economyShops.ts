import { getBuildingAt, isTileWalkable } from "../data/maps/mvpSector.js";
import type { BuildingDefinition, GridCoord, SectorMapData } from "../types/map.js";
import { isPosInsideBuildingInterior } from "./boundedFields.js";

export const MAX_CONSUMABLE_SLOTS = 4;
export const MAX_CONSUMABLE_STACK = 3;
export const BLACK_MARKET_STOCK_SIZE = 6;
export const BLACK_MARKET_MIN_WEAPONS = 2;
export const MERIT_BONUS_YEN = 100;
export const BOUTIQUE_DISGUISE_DROP_PTS = 650;
export const BOUTIQUE_DISGUISE_BASE_PRICE = 140;
export const BOUTIQUE_DISGUISE_ESCALATION_STEP = 60;
export const CHURCH_BLESSING_TURNS = 4;
export const SMOKE_GRENADE_TURNS = 2;
export const INFORMANT_RUMOR_WINDOW_TURNS = 6;

export const PISTOL_INITIAL_AMMO = 8;
export const PISTOL_MAX_AMMO = 12;
export const PISTOL_REFILL_PACK = 4;
export const SNIPER_INITIAL_AMMO = 3;
export const SNIPER_MAX_AMMO = 5;
export const SNIPER_REFILL_PACK = 2;
export const ORIGIN_BULLETS_MAX = 6;
export const C4_CHARGES_MAX = 4;
export const BLACK_KEYS_MAX = 9;

export type ShopType =
  | "DINER"
  | "BLACK_MARKET"
  | "SHRINE"
  | "INFORMANT_BAR"
  | "BOUTIQUE"
  | "CHURCH"
  | "FLORIST"
  | "JEWELER"
  | "BIKE_SHOP";

export type MobilityGearId = "NONE" | "SKATEBOARD" | "INLINE_SKATES" | "ROAD_BICYCLE";

export interface MobilityGearDefinition {
  id: MobilityGearId;
  name: string;
  explorationMoveBonus: number;
  combatMoveBonus: number;
  sprintStaminaMult: number;
  basePriceYen: number;
  description: string;
}

export const MOBILITY_GEAR_DURATION_TURNS = 10;

export const MOBILITY_GEAR_DEFINITIONS: Record<MobilityGearId, MobilityGearDefinition> = {
  NONE: {
    id: "NONE",
    name: "On Foot",
    explorationMoveBonus: 0,
    combatMoveBonus: 0,
    sprintStaminaMult: 1,
    basePriceYen: 0,
    description: "Standard Master foot movement.",
  },
  SKATEBOARD: {
    id: "SKATEBOARD",
    name: "Street Skateboard",
    explorationMoveBonus: 2,
    combatMoveBonus: 1,
    sprintStaminaMult: 1,
    basePriceYen: 260,
    description:
      "Nimble deck granting +2 Exploration MOV and +1 Combat MOV to your Master (lasts 10 turns).",
  },
  INLINE_SKATES: {
    id: "INLINE_SKATES",
    name: "Pro Inline Skates",
    explorationMoveBonus: 2,
    combatMoveBonus: 2,
    sprintStaminaMult: 0.65,
    basePriceYen: 380,
    description:
      "High-grip skates granting +2 Exploration MOV, +2 Combat MOV, and -35% Sprint Stamina cost (lasts 10 turns).",
  },
  ROAD_BICYCLE: {
    id: "ROAD_BICYCLE",
    name: "Carbon Road Bicycle",
    explorationMoveBonus: 4,
    combatMoveBonus: 1,
    sprintStaminaMult: 0.5,
    basePriceYen: 520,
    description:
      "Lightweight commuter frame granting +4 Exploration MOV, +1 Combat MOV, and -50% Sprint Stamina cost (lasts 10 turns).",
  },
};

export type NpcTrafficTier = "HIGH" | "LOW" | "ZERO";

export type WeaponItemId =
  | "STARTER_WEAPON"
  | "TACTICAL_PISTOL"
  | "SNIPER_RIFLE"
  | "RUNIC_DAGGER"
  | "SAWED_OFF_SHOTGUN"
  | "SUPPRESSED_PISTOL"
  | "ANTI_MATERIEL_RIFLE"
  | "TRANQUILIZER_RIFLE"
  | "SHOCK_BATON";

export type ConsumableItemId =
  | "TAKEOUT_SNACK"
  | "ARCANE_MINE"
  | "SMOKE_GRENADE"
  | "ARCANE_ALARM"
  | "MANA_JEWEL"
  | "FRAG_GRENADE"
  | "FLASHBANG_GRENADE"
  | "EMP_JAMMER"
  | "BREACHING_CHARGE"
  | "ADRENALINE_SYRINGE"
  | "COMBAT_MEDKIT"
  | "KEVLAR_VEST"
  | "MYSTIC_AEGIS_CHARM"
  | "SERVANT_ETHER_VIAL"
  | "OVERCLOCK_ELIXIR"
  | "OPTICAL_CLOAK"
  | "VENOM_CALTROPS"
  | "THERMAL_GOGGLES"
  | "DECOY_BEACON"
  | "ENERGY_DRINK"
  | "INVESTIGATE_PERSON";

export interface InventoryStack {
  itemId: ConsumableItemId;
  quantity: number;
}

export interface MasterInventory {
  equippedWeapon: WeaponItemId;
  equippedMobility?: MobilityGearId;
  equippedMobilityTurnsRemaining?: number;
  consumables: InventoryStack[];
}

export interface GroundLootDrop {
  id: string;
  pos: GridCoord;
  weapon?: WeaponItemId;
  weaponAmmo?: number;
  consumables: InventoryStack[];
  createdTurn: number;
}

export interface SmokeCloudRecord {
  id: string;
  ownerPlayerId: string;
  center: GridCoord;
  radius: number;
  turnsRemaining: number;
}

export interface ScorchedGroundZone {
  id: string;
  ownerPlayerId: string;
  center: GridCoord;
  radius: number;
  turnsRemaining: number;
  burnDamage: number;
}

export interface WeaponDefinition {
  id: WeaponItemId;
  name: string;
  range: number;
  damage: number;
  damageType?: "PHYSICAL" | "MAGICAL";
  scalingStat: "STR" | "AIM" | "STR+PHYS";
  strScale?: number;
  entityMultVsServant: number;
  rooftopRangeBonus?: boolean;
  rooftopHitBonus?: number;
  hitBonus?: number;
  knockbackTiles?: number;
  silentFire?: boolean;
  noDayPenalty?: boolean;
  ignoresMagicShield?: boolean;
  boundedFieldMult?: number;
  onHitMasterRootTurns?: number;
  onHitMasterSilenceTurns?: number;
  onHitAnySilenceTurns?: number;
  onHitManaDrain?: number;
  initialAmmo?: number;
  maxAmmo?: number;
  ammoKey?: "pistolAmmo" | "sniperAmmo";
  basePriceYen: number;
  description: string;
}

export interface ConsumableDefinition {
  id: ConsumableItemId;
  name: string;
  basePriceYen: number;
  phase: 1 | 2;
  targetType: "SELF" | "TILE_AREA" | "SINGLE_ENTITY";
  range: number;
  aoeRadius: number;
  blocksInChurch?: boolean;
  description: string;
}

export type ShopCatalogItemId =
  | "QUICK_MEAL"
  | "TAKEOUT_SNACK"
  | "TACTICAL_PISTOL"
  | "SNIPER_RIFLE"
  | "RUNIC_DAGGER"
  | "SAWED_OFF_SHOTGUN"
  | "SUPPRESSED_PISTOL"
  | "ANTI_MATERIEL_RIFLE"
  | "TRANQUILIZER_RIFLE"
  | "SHOCK_BATON"
  | "ARCANE_MINE"
  | "SMOKE_GRENADE"
  | "FRAG_GRENADE"
  | "FLASHBANG_GRENADE"
  | "EMP_JAMMER"
  | "BREACHING_CHARGE"
  | "ADRENALINE_SYRINGE"
  | "COMBAT_MEDKIT"
  | "KEVLAR_VEST"
  | "MYSTIC_AEGIS_CHARM"
  | "SERVANT_ETHER_VIAL"
  | "OVERCLOCK_ELIXIR"
  | "OPTICAL_CLOAK"
  | "VENOM_CALTROPS"
  | "THERMAL_GOGGLES"
  | "DECOY_BEACON"
  | "AMMO_ORIGIN_BULLET"
  | "AMMO_C4_CHARGE"
  | "AMMO_BLACK_KEYS"
  | "AMMO_PISTOL_ROUNDS"
  | "AMMO_SNIPER_ROUNDS"
  | "SPIRITUAL_PURIFICATION"
  | "ETHER_INFUSION"
  | "FULL_RESTORATION"
  | "SECTOR_RUMOR"
  | "TARGET_DOSSIER"
  | "DISGUISE_SWAP"
  | "CHURCH_BLESSING"
  | "FREE_BLACK_KEYS"
  | "BOUNDED_KIT_LV2"
  | "BOUNDED_KIT_LV3"
  | "BOUNDED_KIT_LV4"
  | "ARCANE_ALARM"
  | "MANA_JEWEL"
  | "SKATEBOARD"
  | "INLINE_SKATES"
  | "ROAD_BICYCLE"
  | "ENERGY_DRINK"
  | "INVESTIGATE_PERSON";

export interface ShopCatalogEntry {
  id: ShopCatalogItemId;
  name: string;
  basePriceYen: number;
  category: "SERVICE" | "WEAPON" | "MOBILITY_GEAR" | "CONSUMABLE" | "AMMO" | "BOUNDED_KIT";
  description: string;
}

export interface ShopDefinition {
  shopType: ShopType;
  name: string;
  sectorId: number;
  sectorName: string;
  npcTraffic: NpcTrafficTier;
  riskLabel: string;
  description: string;
  items: ReadonlyArray<ShopCatalogEntry>;
}

export const WEAPON_DEFINITIONS: Record<WeaponItemId, WeaponDefinition> = {
  STARTER_WEAPON: {
    id: "STARTER_WEAPON",
    name: "Archetype Standard Armament",
    range: 1,
    damage: 0, // Falls back to computeMasterDerived.basicAttackDamage
    scalingStat: "STR",
    entityMultVsServant: 0.5,
    basePriceYen: 0,
    description: "Master's default melee strike scaled by STR (50% vs Servants).",
  },
  TACTICAL_PISTOL: {
    id: "TACTICAL_PISTOL",
    name: "Tactical Pistol",
    range: 5,
    damage: 40,
    scalingStat: "AIM",
    entityMultVsServant: 0.5,
    initialAmmo: PISTOL_INITIAL_AMMO,
    maxAmmo: PISTOL_MAX_AMMO,
    ammoKey: "pistolAmmo",
    basePriceYen: 180,
    description:
      "Range 5 firearm, 40 Damage (AIM Hit; comes with 8/12 rounds; subject to Ranged Evasion).",
  },
  SNIPER_RIFLE: {
    id: "SNIPER_RIFLE",
    name: "Sniper Rifle",
    range: 8,
    damage: 60,
    scalingStat: "AIM",
    entityMultVsServant: 0.5,
    rooftopRangeBonus: true,
    rooftopHitBonus: 10,
    initialAmmo: SNIPER_INITIAL_AMMO,
    maxAmmo: SNIPER_MAX_AMMO,
    ammoKey: "sniperAmmo",
    basePriceYen: 300,
    description:
      "Range 8 long rifle, 60 Damage (AIM +10% Rooftop Hit; scarce 3/5 rounds; Ranged Evasion).",
  },
  RUNIC_DAGGER: {
    id: "RUNIC_DAGGER",
    name: "Anti-Servant Runic Dagger",
    range: 1,
    damage: 35,
    damageType: "MAGICAL",
    scalingStat: "STR+PHYS",
    strScale: 0.4,
    entityMultVsServant: 1.0,
    basePriceYen: 260,
    description: "Range 1 enchanted blade: 35 + 40% STR magical damage dealing 100% vs Servants.",
  },
  SAWED_OFF_SHOTGUN: {
    id: "SAWED_OFF_SHOTGUN",
    name: "Sawed-Off Shotgun",
    range: 2,
    damage: 62,
    damageType: "PHYSICAL",
    scalingStat: "AIM",
    entityMultVsServant: 0.5,
    hitBonus: 10,
    knockbackTiles: 1,
    initialAmmo: 6,
    maxAmmo: PISTOL_MAX_AMMO,
    ammoKey: "pistolAmmo",
    basePriceYen: 220,
    description:
      "Range 2 scattergun: 62 Damage (+10% Hit, pushes target 1t incl. rooftop fall; 6/12 Light rounds).",
  },
  SUPPRESSED_PISTOL: {
    id: "SUPPRESSED_PISTOL",
    name: "Suppressed Pistol",
    range: 4,
    damage: 34,
    damageType: "PHYSICAL",
    scalingStat: "AIM",
    entityMultVsServant: 0.5,
    hitBonus: 12,
    silentFire: true,
    noDayPenalty: true,
    initialAmmo: 8,
    maxAmmo: PISTOL_MAX_AMMO,
    ammoKey: "pistolAmmo",
    basePriceYen: 240,
    description:
      "Range 4 silenced pistol: 34 Damage (+12% Hit; no +30% witness intel leak & never triggers Church Daytime Penalty; 8/12 Light rounds).",
  },
  ANTI_MATERIEL_RIFLE: {
    id: "ANTI_MATERIEL_RIFLE",
    name: "Anti-Materiel Rifle",
    range: 7,
    damage: 75,
    damageType: "PHYSICAL",
    scalingStat: "AIM",
    entityMultVsServant: 0.75,
    rooftopRangeBonus: true,
    ignoresMagicShield: true,
    boundedFieldMult: 2.5,
    initialAmmo: 2,
    maxAmmo: SNIPER_MAX_AMMO,
    ammoKey: "sniperAmmo",
    basePriceYen: 360,
    description:
      "Range 7 cannon (+2t Rooftop): 75 Damage (75% vs Servants, bypasses Magic Shield, 2.5x vs Barriers; 2/5 Heavy rounds).",
  },
  TRANQUILIZER_RIFLE: {
    id: "TRANQUILIZER_RIFLE",
    name: "Tranquilizer Rifle",
    range: 6,
    damage: 20,
    damageType: "PHYSICAL",
    scalingStat: "AIM",
    entityMultVsServant: 0.25,
    hitBonus: 10,
    onHitMasterRootTurns: 2,
    onHitMasterSilenceTurns: 2,
    initialAmmo: 3,
    maxAmmo: SNIPER_MAX_AMMO,
    ammoKey: "sniperAmmo",
    basePriceYen: 230,
    description:
      "Range 6 dart rifle: 20 Damage (+10% Hit; inflicts Rooted 2t + Silenced 2t on hit Masters; 3/5 Heavy rounds).",
  },
  SHOCK_BATON: {
    id: "SHOCK_BATON",
    name: "Stun Shock Baton",
    range: 1,
    damage: 28,
    damageType: "MAGICAL",
    scalingStat: "STR+PHYS",
    strScale: 0.3,
    entityMultVsServant: 0.5,
    onHitAnySilenceTurns: 2,
    onHitManaDrain: 45,
    basePriceYen: 210,
    description:
      "Range 1 arc baton: 28 + 30% STR shock damage; inflicts Silenced 2t and drains 45 Mana on hit (no ammo).",
  },
};

export const CONSUMABLE_DEFINITIONS: Record<ConsumableItemId, ConsumableDefinition> = {
  TAKEOUT_SNACK: {
    id: "TAKEOUT_SNACK",
    name: "Takeout Snack",
    basePriceYen: 80,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Portable ration: restores +50 HP and +35 Stamina in Phase 2.",
  },
  ARCANE_MINE: {
    id: "ARCANE_MINE",
    name: "Arcane Mine",
    basePriceYen: 120,
    phase: 2,
    targetType: "TILE_AREA",
    range: 1,
    aoeRadius: 0,
    blocksInChurch: true,
    description: "Plant on a walkable tile (Range 1): detonates in Phase 3 for 65 Magic Dmg + Root 2t.",
  },
  SMOKE_GRENADE: {
    id: "SMOKE_GRENADE",
    name: "Smoke Grenade",
    basePriceYen: 90,
    phase: 1,
    targetType: "TILE_AREA",
    range: 5,
    aoeRadius: 1,
    blocksInChurch: true,
    description: "Throw in Phase 1 (Range 5): deploys a 3x3 smoke screen blocking LOS for 2 turns.",
  },
  ARCANE_ALARM: {
    id: "ARCANE_ALARM",
    name: "Portable Arcane Alarm",
    basePriceYen: 100,
    phase: 2,
    targetType: "TILE_AREA",
    range: 1,
    aoeRadius: 0,
    blocksInChurch: true,
    description: "Place a silent trip-sensor on a door/corridor (alerts you when triggered).",
  },
  MANA_JEWEL: {
    id: "MANA_JEWEL",
    name: "Mana Jewel",
    basePriceYen: 120,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Stored crystal containing +120 portable Master Mana (Phase 2).",
  },
  FRAG_GRENADE: {
    id: "FRAG_GRENADE",
    name: "Fragmentation Grenade",
    basePriceYen: 130,
    phase: 2,
    targetType: "TILE_AREA",
    range: 5,
    aoeRadius: 1,
    blocksInChurch: true,
    description: "Throw in Phase 2 (Range 5): deals 55 Physical AoE dmg in 3x3 (1.5x vs revealed Barriers).",
  },
  FLASHBANG_GRENADE: {
    id: "FLASHBANG_GRENADE",
    name: "Flashbang Grenade",
    basePriceYen: 110,
    phase: 1,
    targetType: "TILE_AREA",
    range: 5,
    aoeRadius: 1,
    blocksInChurch: true,
    description: "Throw in Phase 1 (Range 5): inflicts Blinded (-30% Hit for 2t) on enemies in 3x3 LOS.",
  },
  EMP_JAMMER: {
    id: "EMP_JAMMER",
    name: "Arcane EMP Jammer",
    basePriceYen: 150,
    phase: 1,
    targetType: "TILE_AREA",
    range: 4,
    aoeRadius: 1,
    blocksInChurch: true,
    description: "Detonate in Phase 1 (Range 4): inflicts Silenced 2t, drains 60 Mana, and destroys enemy traps in 3x3.",
  },
  BREACHING_CHARGE: {
    id: "BREACHING_CHARGE",
    name: "Thermite Breaching Charge",
    basePriceYen: 180,
    phase: 2,
    targetType: "TILE_AREA",
    range: 1,
    aoeRadius: 1,
    blocksInChurch: true,
    description: "Set at Range 1 (Phase 2): deals 240 dmg to overlapping revealed Bounded Field, or 70 Physical AoE dmg in 3x3.",
  },
  ADRENALINE_SYRINGE: {
    id: "ADRENALINE_SYRINGE",
    name: "Adrenaline Syringe",
    basePriceYen: 100,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self: restores +60 Stamina and grants +3 free Master MOV for 2 turns.",
  },
  COMBAT_MEDKIT: {
    id: "COMBAT_MEDKIT",
    name: "Combat Trauma Medkit",
    basePriceYen: 130,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self: restores +110 Master HP and cleanses Rooted, Silenced, Blinded, and Poisoned.",
  },
  KEVLAR_VEST: {
    id: "KEVLAR_VEST",
    name: "Reinforced Kevlar Vest",
    basePriceYen: 120,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self: equips tactical armor granting +80 Master Shield.",
  },
  MYSTIC_AEGIS_CHARM: {
    id: "MYSTIC_AEGIS_CHARM",
    name: "Mystic Aegis Charm",
    basePriceYen: 150,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self: grants +25% Master Damage Resistance (Aegis Ward) for 3 turns.",
  },
  SERVANT_ETHER_VIAL: {
    id: "SERVANT_ETHER_VIAL",
    name: "Servant Ether Vial",
    basePriceYen: 140,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self: channels +180 Servant HP and +180 Servant Mana immediately.",
  },
  OVERCLOCK_ELIXIR: {
    id: "OVERCLOCK_ELIXIR",
    name: "Overclock Circuit Elixir",
    basePriceYen: 150,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self: reduces all Master & Servant cooldowns by 2t and +75 Master Mana (-20 HP recoil, min 1 HP).",
  },
  OPTICAL_CLOAK: {
    id: "OPTICAL_CLOAK",
    name: "Optical Camouflage Cloak",
    basePriceYen: 160,
    phase: 1,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 1 Self (2t): suppresses Master footprints, grants +20% Master Dodge, and blocks Investigate People Master intel.",
  },
  VENOM_CALTROPS: {
    id: "VENOM_CALTROPS",
    name: "Venom Caltrops",
    basePriceYen: 110,
    phase: 2,
    targetType: "TILE_AREA",
    range: 1,
    aoeRadius: 0,
    blocksInChurch: true,
    description: "Hidden trap (Range 1): triggers within 1t in Phase 3 for 30 Physical Dmg + Rooted 2t + Poisoned 3t (20 dmg/t).",
  },
  THERMAL_GOGGLES: {
    id: "THERMAL_GOGGLES",
    name: "Thermal Recon Goggles",
    basePriceYen: 130,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self (3t): reveals enemy footprints Day/Night & hidden traps in LOS, and grants +15% Master Hit.",
  },
  DECOY_BEACON: {
    id: "DECOY_BEACON",
    name: "Holographic Decoy Beacon",
    basePriceYen: 120,
    phase: 2,
    targetType: "TILE_AREA",
    range: 5,
    aoeRadius: 0,
    description: "Deploy at Range 5 (Phase 2): grants +50 Master Shield, wipes your footprints, and drops rivals' Master intel by -10%.",
  },
  ENERGY_DRINK: {
    id: "ENERGY_DRINK",
    name: "Sports Energy Drink",
    basePriceYen: 65,
    phase: 2,
    targetType: "SELF",
    range: 0,
    aoeRadius: 0,
    description: "Phase 2 Self: restores +45 Stamina immediately and grants +2t Master Movement for 2 turns.",
  },
  INVESTIGATE_PERSON: {
    id: "INVESTIGATE_PERSON",
    name: "Investigate Person",
    basePriceYen: 110,
    phase: 2,
    targetType: "SINGLE_ENTITY",
    range: 8,
    aoeRadius: 0,
    description:
      "Target any visible citizen (NPC or disguised rival) within Range 8 LOS to inspect their Civilian Dossier (Name, Age, Birthplace, Job, Hobby & Description).",
  },
};

export const BLACK_MARKET_CATALOG: ReadonlyArray<ShopCatalogEntry> = [
  // 8 Contraband Weapons (min. 2 randomly guaranteed in every match)
  {
    id: "TACTICAL_PISTOL",
    name: WEAPON_DEFINITIONS.TACTICAL_PISTOL.name,
    basePriceYen: WEAPON_DEFINITIONS.TACTICAL_PISTOL.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.TACTICAL_PISTOL.description,
  },
  {
    id: "SNIPER_RIFLE",
    name: WEAPON_DEFINITIONS.SNIPER_RIFLE.name,
    basePriceYen: WEAPON_DEFINITIONS.SNIPER_RIFLE.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.SNIPER_RIFLE.description,
  },
  {
    id: "RUNIC_DAGGER",
    name: WEAPON_DEFINITIONS.RUNIC_DAGGER.name,
    basePriceYen: WEAPON_DEFINITIONS.RUNIC_DAGGER.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.RUNIC_DAGGER.description,
  },
  {
    id: "SAWED_OFF_SHOTGUN",
    name: WEAPON_DEFINITIONS.SAWED_OFF_SHOTGUN.name,
    basePriceYen: WEAPON_DEFINITIONS.SAWED_OFF_SHOTGUN.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.SAWED_OFF_SHOTGUN.description,
  },
  {
    id: "SUPPRESSED_PISTOL",
    name: WEAPON_DEFINITIONS.SUPPRESSED_PISTOL.name,
    basePriceYen: WEAPON_DEFINITIONS.SUPPRESSED_PISTOL.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.SUPPRESSED_PISTOL.description,
  },
  {
    id: "ANTI_MATERIEL_RIFLE",
    name: WEAPON_DEFINITIONS.ANTI_MATERIEL_RIFLE.name,
    basePriceYen: WEAPON_DEFINITIONS.ANTI_MATERIEL_RIFLE.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.ANTI_MATERIEL_RIFLE.description,
  },
  {
    id: "TRANQUILIZER_RIFLE",
    name: WEAPON_DEFINITIONS.TRANQUILIZER_RIFLE.name,
    basePriceYen: WEAPON_DEFINITIONS.TRANQUILIZER_RIFLE.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.TRANQUILIZER_RIFLE.description,
  },
  {
    id: "SHOCK_BATON",
    name: WEAPON_DEFINITIONS.SHOCK_BATON.name,
    basePriceYen: WEAPON_DEFINITIONS.SHOCK_BATON.basePriceYen,
    category: "WEAPON",
    description: WEAPON_DEFINITIONS.SHOCK_BATON.description,
  },
  // 16 Contraband Consumables & Gadgets
  {
    id: "ARCANE_MINE",
    name: CONSUMABLE_DEFINITIONS.ARCANE_MINE.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.ARCANE_MINE.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.ARCANE_MINE.description,
  },
  {
    id: "SMOKE_GRENADE",
    name: CONSUMABLE_DEFINITIONS.SMOKE_GRENADE.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.SMOKE_GRENADE.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.SMOKE_GRENADE.description,
  },
  {
    id: "FRAG_GRENADE",
    name: CONSUMABLE_DEFINITIONS.FRAG_GRENADE.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.FRAG_GRENADE.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.FRAG_GRENADE.description,
  },
  {
    id: "FLASHBANG_GRENADE",
    name: CONSUMABLE_DEFINITIONS.FLASHBANG_GRENADE.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.FLASHBANG_GRENADE.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.FLASHBANG_GRENADE.description,
  },
  {
    id: "EMP_JAMMER",
    name: CONSUMABLE_DEFINITIONS.EMP_JAMMER.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.EMP_JAMMER.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.EMP_JAMMER.description,
  },
  {
    id: "BREACHING_CHARGE",
    name: CONSUMABLE_DEFINITIONS.BREACHING_CHARGE.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.BREACHING_CHARGE.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.BREACHING_CHARGE.description,
  },
  {
    id: "ADRENALINE_SYRINGE",
    name: CONSUMABLE_DEFINITIONS.ADRENALINE_SYRINGE.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.ADRENALINE_SYRINGE.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.ADRENALINE_SYRINGE.description,
  },
  {
    id: "COMBAT_MEDKIT",
    name: CONSUMABLE_DEFINITIONS.COMBAT_MEDKIT.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.COMBAT_MEDKIT.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.COMBAT_MEDKIT.description,
  },
  {
    id: "KEVLAR_VEST",
    name: CONSUMABLE_DEFINITIONS.KEVLAR_VEST.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.KEVLAR_VEST.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.KEVLAR_VEST.description,
  },
  {
    id: "MYSTIC_AEGIS_CHARM",
    name: CONSUMABLE_DEFINITIONS.MYSTIC_AEGIS_CHARM.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.MYSTIC_AEGIS_CHARM.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.MYSTIC_AEGIS_CHARM.description,
  },
  {
    id: "SERVANT_ETHER_VIAL",
    name: CONSUMABLE_DEFINITIONS.SERVANT_ETHER_VIAL.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.SERVANT_ETHER_VIAL.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.SERVANT_ETHER_VIAL.description,
  },
  {
    id: "OVERCLOCK_ELIXIR",
    name: CONSUMABLE_DEFINITIONS.OVERCLOCK_ELIXIR.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.OVERCLOCK_ELIXIR.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.OVERCLOCK_ELIXIR.description,
  },
  {
    id: "OPTICAL_CLOAK",
    name: CONSUMABLE_DEFINITIONS.OPTICAL_CLOAK.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.OPTICAL_CLOAK.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.OPTICAL_CLOAK.description,
  },
  {
    id: "VENOM_CALTROPS",
    name: CONSUMABLE_DEFINITIONS.VENOM_CALTROPS.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.VENOM_CALTROPS.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.VENOM_CALTROPS.description,
  },
  {
    id: "THERMAL_GOGGLES",
    name: CONSUMABLE_DEFINITIONS.THERMAL_GOGGLES.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.THERMAL_GOGGLES.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.THERMAL_GOGGLES.description,
  },
  {
    id: "DECOY_BEACON",
    name: CONSUMABLE_DEFINITIONS.DECOY_BEACON.name,
    basePriceYen: CONSUMABLE_DEFINITIONS.DECOY_BEACON.basePriceYen,
    category: "CONSUMABLE",
    description: CONSUMABLE_DEFINITIONS.DECOY_BEACON.description,
  },
];

export const BLACK_MARKET_AMMO_ITEMS: ReadonlyArray<ShopCatalogEntry> = [
  {
    id: "AMMO_PISTOL_ROUNDS",
    name: "+4 Light Firearm Rounds",
    basePriceYen: 60,
    category: "AMMO",
    description: "Replenishes +4 Light rounds for Pistols or Shotgun (max 12).",
  },
  {
    id: "AMMO_SNIPER_ROUNDS",
    name: "+2 Heavy Firearm Rounds",
    basePriceYen: 90,
    category: "AMMO",
    description: "Replenishes +2 Heavy rounds for Sniper, Anti-Materiel, or Tranquilizer (max 5).",
  },
  {
    id: "AMMO_ORIGIN_BULLET",
    name: "+1 Origin Bullet",
    basePriceYen: 150,
    category: "AMMO",
    description: "Replenishes +1 Origin Bullet for Magus Killer (max 6).",
  },
  {
    id: "AMMO_C4_CHARGE",
    name: "+1 C4 Charge",
    basePriceYen: 110,
    category: "AMMO",
    description: "Replenishes +1 Remote C4 Demolition Charge (max 4).",
  },
  {
    id: "AMMO_BLACK_KEYS",
    name: "+3 Black Keys",
    basePriceYen: 80,
    category: "AMMO",
    description: "Adds +3 consecrated Black Keys to ammo pouch (max 9).",
  },
];

/**
 * Randomly selects 6 distinct contraband items from the 24-item Black Market catalog
 * for a match, guaranteeing at least 2 Weapons. Ammo packs are excluded from this pool.
 */
export function selectBlackMarketMatchStock(rng: () => number = Math.random): ShopCatalogItemId[] {
  const weapons = BLACK_MARKET_CATALOG.filter((e) => e.category === "WEAPON").map((e) => e.id);
  const pool = BLACK_MARKET_CATALOG.map((e) => e.id);
  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const chosenWeapons = shuffle(weapons).slice(0, BLACK_MARKET_MIN_WEAPONS);
  const chosenSet = new Set<ShopCatalogItemId>(chosenWeapons);
  const remainingPool = shuffle(pool.filter((id) => !chosenSet.has(id)));
  const selected = [...chosenWeapons, ...remainingPool.slice(0, BLACK_MARKET_STOCK_SIZE - chosenWeapons.length)];
  const catOrder = new Map(BLACK_MARKET_CATALOG.map((e, idx) => [e.id, idx]));
  return selected.sort((a, b) => (catOrder.get(a) ?? 999) - (catOrder.get(b) ?? 999));
}

export function isBlackMarketItemAvailable(
  itemId: ShopCatalogItemId,
  matchStock: ReadonlyArray<ShopCatalogItemId>,
): boolean {
  if (itemId === "INVESTIGATE_PERSON") return true;
  if (BLACK_MARKET_AMMO_ITEMS.some((a) => a.id === itemId)) return true;
  return matchStock.includes(itemId);
}

export const SHOP_DEFINITIONS: Record<ShopType, ShopDefinition> = {
  DINER: {
    shopType: "DINER",
    name: "Commercial Center — Diner / Café",
    sectorId: 1,
    sectorName: "Commercial Center",
    npcTraffic: "HIGH",
    riskLabel: "High NPC Traffic (Safe Cover)",
    description: "Warm meals for quick field recovery and portable snacks.",
    items: [
      {
        id: "QUICK_MEAL",
        name: "Quick Meal",
        basePriceYen: 60,
        category: "SERVICE",
        description: "Instant recovery: +60 HP and +40 Stamina for your Master.",
      },
      {
        id: "TAKEOUT_SNACK",
        name: "Takeout Snack",
        basePriceYen: 80,
        category: "CONSUMABLE",
        description: "Consumable item: +50 HP and +35 Stamina on use.",
      },
    ],
  },
  BLACK_MARKET: {
    shopType: "BLACK_MARKET",
    name: "Industrial District — Black Market",
    sectorId: 3,
    sectorName: "Industrial District",
    npcTraffic: "ZERO",
    riskLabel: "Zero NPCs (High Risk)",
    description:
      "6 random illicit contraband goods per match (min. 2 weapons) from a 24-item vault, plus unlimited ammunition refills.",
    items: [
      ...BLACK_MARKET_CATALOG,
      ...BLACK_MARKET_AMMO_ITEMS,
      {
        id: "INVESTIGATE_PERSON",
        name: CONSUMABLE_DEFINITIONS.INVESTIGATE_PERSON.name,
        basePriceYen: CONSUMABLE_DEFINITIONS.INVESTIGATE_PERSON.basePriceYen,
        category: "CONSUMABLE",
        description: CONSUMABLE_DEFINITIONS.INVESTIGATE_PERSON.description,
      },
    ],
  },
  SHRINE: {
    shopType: "SHRINE",
    name: "Park & Temple — Shrine / Spiritual Clinic",
    sectorId: 7,
    sectorName: "Park & Temple",
    npcTraffic: "ZERO",
    riskLabel: "Zero NPCs (High Risk)",
    description: "Sacred leyline clinic specializing in Servant healing and spiritual cleanse.",
    items: [
      {
        id: "SPIRITUAL_PURIFICATION",
        name: "Spiritual Purification",
        basePriceYen: 120,
        category: "SERVICE",
        description: "Restores 35% of your Servant's Max HP immediately.",
      },
      {
        id: "ETHER_INFUSION",
        name: "Ether Infusion",
        basePriceYen: 120,
        category: "SERVICE",
        description: "Restores 40% of your Servant's Max Mana immediately.",
      },
      {
        id: "FULL_RESTORATION",
        name: "Full Restoration",
        basePriceYen: 220,
        category: "SERVICE",
        description: "Restores 50% Servant HP + 50% Mana and cleanses Servant debuffs.",
      },
    ],
  },
  INFORMANT_BAR: {
    shopType: "INFORMANT_BAR",
    name: "Bohemian District — Informant Bar",
    sectorId: 5,
    sectorName: "Bohemian District",
    npcTraffic: "LOW",
    riskLabel: "Low NPC Traffic (Moderate)",
    description: "Brokered intelligence: district traffic rumors and Notebook dossiers.",
    items: [
      {
        id: "SECTOR_RUMOR",
        name: "Sector Rumor",
        basePriceYen: 90,
        category: "SERVICE",
        description: "Reveals rival Master visits (last 6t) & active Bounded Field presence in 1 sector.",
      },
      {
        id: "TARGET_DOSSIER",
        name: "Target Dossier",
        basePriceYen: 160,
        category: "SERVICE",
        description: "Grants +15% (+150 pts) Master or Servant intel on a spotted rival.",
      },
      {
        id: "INVESTIGATE_PERSON",
        name: CONSUMABLE_DEFINITIONS.INVESTIGATE_PERSON.name,
        basePriceYen: CONSUMABLE_DEFINITIONS.INVESTIGATE_PERSON.basePriceYen,
        category: "CONSUMABLE",
        description: CONSUMABLE_DEFINITIONS.INVESTIGATE_PERSON.description,
      },
    ],
  },
  BOUTIQUE: {
    shopType: "BOUTIQUE",
    name: "Shopping Mall — Boutique / Salon",
    sectorId: 2,
    sectorName: "Shopping Mall",
    npcTraffic: "HIGH",
    riskLabel: "High NPC Traffic (Safe Cover)",
    description: "Tailored wardrobe & identity cover to shake off pursuers.",
    items: [
      {
        id: "DISGUISE_SWAP",
        name: "Disguise Swap",
        basePriceYen: BOUTIQUE_DISGUISE_BASE_PRICE,
        category: "SERVICE",
        description:
          "Once per match per player: swap civilian attire & drop maxed rival Master intel to 65%. Price rises +¥60 globally after each use.",
      },
    ],
  },
  CHURCH: {
    shopType: "CHURCH",
    name: "Church Hill — Church (Mediator)",
    sectorId: 6,
    sectorName: "Church Hill",
    npcTraffic: "HIGH",
    riskLabel: "Neutral Zone (Combat Disabled)",
    description: "Holy Mediator sanctuary offering contracts, cleansing blessings, and Executor keys.",
    items: [
      {
        id: "CHURCH_BLESSING",
        name: "Protective Blessing",
        basePriceYen: 100,
        category: "SERVICE",
        description: "Cleanses Master debuffs and grants +10% Damage Resist for 4 turns.",
      },
      {
        id: "FREE_BLACK_KEYS",
        name: "Replenish Black Keys (Executor Only)",
        basePriceYen: 0,
        category: "AMMO",
        description: "Free consecrated Black Keys (refills up to 6) exclusively for Kirei Kotomine.",
      },
    ],
  },
  FLORIST: {
    shopType: "FLORIST",
    name: "Residential District — Florist / Alchemy",
    sectorId: 4,
    sectorName: "Residential District",
    npcTraffic: "HIGH",
    riskLabel: "High NPC Traffic (Safe Cover)",
    description: "Discreet mystic ingredients, Bounded Field upgrade kits, and Arcane Alarms.",
    items: [
      {
        id: "BOUNDED_KIT_LV2",
        name: "Bounded Field Kit Lv. 2",
        basePriceYen: 140,
        category: "BOUNDED_KIT",
        description:
          "Halves Lv.2 upgrade duration (4t → 2t) with instant channeling. Kayneth: 50% off.",
      },
      {
        id: "BOUNDED_KIT_LV3",
        name: "Bounded Field Kit Lv. 3",
        basePriceYen: 240,
        category: "BOUNDED_KIT",
        description:
          "Halves Lv.3 upgrade duration (6t → 3t) when upgrading base. Kayneth: 50% off.",
      },
      {
        id: "BOUNDED_KIT_LV4",
        name: "Bounded Field Kit Lv. 4",
        basePriceYen: 380,
        category: "BOUNDED_KIT",
        description:
          "Halves Lv.4 upgrade duration (8t → 4t) when upgrading base. Kayneth: 50% off.",
      },
      {
        id: "ARCANE_ALARM",
        name: "Portable Arcane Alarm",
        basePriceYen: 100,
        category: "CONSUMABLE",
        description: "Hidden trip-sensor alerting your Master when an enemy steps adjacent.",
      },
    ],
  },
  JEWELER: {
    shopType: "JEWELER",
    name: "Harbor / Docks — Arcane Jeweler",
    sectorId: 8,
    sectorName: "Harbor / Docks",
    npcTraffic: "LOW",
    riskLabel: "Low NPC Traffic (Moderate)",
    description: "Carved mystic Mana Jewels (Tohsaka discount) and 50% Pawn Counter.",
    items: [
      {
        id: "MANA_JEWEL",
        name: "Mana Jewel",
        basePriceYen: 120,
        category: "CONSUMABLE",
        description: "Consumable storing +120 portable Mana (¥90 for Tokiomi Tohsaka).",
      },
    ],
  },
  BIKE_SHOP: {
    shopType: "BIKE_SHOP",
    name: "School District — Cycle & Skate Shop",
    sectorId: 9,
    sectorName: "School District",
    npcTraffic: "HIGH",
    riskLabel: "High NPC Traffic (Safe Cover)",
    description:
      "Bicycles, inline skates, skateboards, and sports tonics for faster traversal across Fuyuki.",
    items: [
      {
        id: "SKATEBOARD",
        name: "Street Skateboard",
        basePriceYen: 260,
        category: "MOBILITY_GEAR",
        description:
          "Equippable Mobility Gear: +2 Exploration MOV / +1 Combat MOV for Master (lasts 10 turns).",
      },
      {
        id: "INLINE_SKATES",
        name: "Pro Inline Skates",
        basePriceYen: 380,
        category: "MOBILITY_GEAR",
        description:
          "Equippable Mobility Gear: +2 Exploration MOV / +2 Combat MOV & -35% Sprint Stamina cost (lasts 10 turns).",
      },
      {
        id: "ROAD_BICYCLE",
        name: "Carbon Road Bicycle",
        basePriceYen: 520,
        category: "MOBILITY_GEAR",
        description:
          "Equippable Mobility Gear: +4 Exploration MOV / +1 Combat MOV & -50% Sprint Stamina cost (lasts 10 turns).",
      },
      {
        id: "ENERGY_DRINK",
        name: "Sports Energy Drink",
        basePriceYen: 65,
        category: "CONSUMABLE",
        description: "Consumable: restores +45 Stamina and grants +2t Master MOV for 2 turns.",
      },
    ],
  },
};

export const ALL_SHOP_TYPES: ReadonlyArray<ShopType> = [
  "DINER",
  "BLACK_MARKET",
  "SHRINE",
  "INFORMANT_BAR",
  "BOUTIQUE",
  "CHURCH",
  "FLORIST",
  "JEWELER",
  "BIKE_SHOP",
];

export function createEmptyInventory(): MasterInventory {
  return {
    equippedWeapon: "STARTER_WEAPON",
    equippedMobility: "NONE",
    equippedMobilityTurnsRemaining: 0,
    consumables: [],
  };
}

export function getMobilityGearDefinition(id?: MobilityGearId): MobilityGearDefinition {
  return MOBILITY_GEAR_DEFINITIONS[id ?? "NONE"] ?? MOBILITY_GEAR_DEFINITIONS.NONE;
}

export function getMobilityGearMoveBonus(
  id: MobilityGearId | undefined,
  mode: "EXPLORATION" | "COMBAT",
): number {
  const def = getMobilityGearDefinition(id);
  return mode === "EXPLORATION" ? def.explorationMoveBonus : def.combatMoveBonus;
}

export function getMobilityGearSprintMultiplier(id?: MobilityGearId): number {
  return getMobilityGearDefinition(id).sprintStaminaMult;
}

export function getWeaponDefinition(id: WeaponItemId): WeaponDefinition {
  return WEAPON_DEFINITIONS[id] ?? WEAPON_DEFINITIONS.STARTER_WEAPON;
}

export function getConsumableDefinition(id: ConsumableItemId): ConsumableDefinition {
  return CONSUMABLE_DEFINITIONS[id];
}

export function getCatalogEntry(itemId: ShopCatalogItemId): ShopCatalogEntry | undefined {
  for (const shop of Object.values(SHOP_DEFINITIONS)) {
    const found = shop.items.find((i) => i.id === itemId);
    if (found) return found;
  }
  return undefined;
}

export function getBoutiqueDisguisePrice(globalDisguiseCount: number): number {
  return (
    BOUTIQUE_DISGUISE_BASE_PRICE +
    Math.max(0, Math.floor(globalDisguiseCount)) * BOUTIQUE_DISGUISE_ESCALATION_STEP
  );
}

/**
 * Returns the true price of a catalog item/service for a given Master archetype:
 * - Tokiomi pays ¥90 instead of ¥120 for Mana Jewels at Arcane Jeweler
 * - Kayneth pays 50% for Bounded Field Kits
 * - Kirei receives Black Keys for Free at Church, and Church Blessing reduces Church service costs by 30%
 * - Boutique Disguise Swap escalates by +¥60 globally each time any player uses it
 */
export function getItemEffectivePrice(
  itemId: ShopCatalogItemId,
  masterId: string,
  boutiqueDisguiseCount = 0,
  kireiChurchDiscount = false,
): number {
  const entry = getCatalogEntry(itemId);
  if (!entry) return 999999;
  if (itemId === "DISGUISE_SWAP") {
    return getBoutiqueDisguisePrice(boutiqueDisguiseCount);
  }
  if (itemId === "MANA_JEWEL" && masterId === "tokiomi") {
    return 90;
  }
  if (
    masterId === "kayneth" &&
    (itemId === "BOUNDED_KIT_LV2" || itemId === "BOUNDED_KIT_LV3" || itemId === "BOUNDED_KIT_LV4")
  ) {
    return Math.ceil(entry.basePriceYen / 2);
  }
  if (itemId === "FREE_BLACK_KEYS") {
    return 0;
  }
  if (
    kireiChurchDiscount &&
    entry.basePriceYen > 0 &&
    SHOP_DEFINITIONS.CHURCH.items.some((i) => i.id === itemId)
  ) {
    return Math.round(entry.basePriceYen * 0.7);
  }
  return entry.basePriceYen;
}

export function getPawnSellValue(
  kind: "WEAPON" | "CONSUMABLE" | "MOBILITY_GEAR",
  itemId: string,
): number {
  if (kind === "WEAPON") {
    const def = WEAPON_DEFINITIONS[itemId as WeaponItemId];
    return def ? Math.floor(def.basePriceYen * 0.5) : 0;
  }
  if (kind === "MOBILITY_GEAR") {
    const def = MOBILITY_GEAR_DEFINITIONS[itemId as MobilityGearId];
    return def ? Math.floor(def.basePriceYen * 0.5) : 0;
  }
  const def = CONSUMABLE_DEFINITIONS[itemId as ConsumableItemId];
  return def ? Math.floor(def.basePriceYen * 0.5) : 0;
}

export function addConsumableToInventory(
  inv: MasterInventory,
  itemId: ConsumableItemId,
  quantity = 1,
): { ok: boolean; inventory: MasterInventory; reason?: string } {
  const nextStacks = inv.consumables.map((s) => ({ ...s }));
  let remaining = Math.max(1, Math.floor(quantity));

  for (const stack of nextStacks) {
    if (stack.itemId !== itemId) continue;
    const room = MAX_CONSUMABLE_STACK - stack.quantity;
    if (room > 0) {
      const add = Math.min(room, remaining);
      stack.quantity += add;
      remaining -= add;
    }
    if (remaining <= 0) break;
  }

  while (remaining > 0) {
    if (nextStacks.length >= MAX_CONSUMABLE_SLOTS) {
      return {
        ok: false,
        inventory: inv,
        reason: `Inventory full (max ${MAX_CONSUMABLE_SLOTS} consumable slots × ${MAX_CONSUMABLE_STACK} stack).`,
      };
    }
    const add = Math.min(MAX_CONSUMABLE_STACK, remaining);
    nextStacks.push({ itemId, quantity: add });
    remaining -= add;
  }

  return {
    ok: true,
    inventory: {
      equippedWeapon: inv.equippedWeapon,
      equippedMobility: inv.equippedMobility ?? "NONE",
      equippedMobilityTurnsRemaining: inv.equippedMobilityTurnsRemaining ?? 0,
      consumables: nextStacks,
    },
  };
}

export function removeConsumableFromInventory(
  inv: MasterInventory,
  itemId: ConsumableItemId,
  quantity = 1,
): { ok: boolean; inventory: MasterInventory } {
  let needed = Math.max(1, Math.floor(quantity));
  const totalOwned = inv.consumables
    .filter((s) => s.itemId === itemId)
    .reduce((acc, s) => acc + s.quantity, 0);
  if (totalOwned < needed) {
    return { ok: false, inventory: inv };
  }

  const nextStacks: InventoryStack[] = [];
  for (const stack of inv.consumables) {
    if (stack.itemId !== itemId || needed <= 0) {
      nextStacks.push({ ...stack });
      continue;
    }
    if (stack.quantity > needed) {
      nextStacks.push({ itemId: stack.itemId, quantity: stack.quantity - needed });
      needed = 0;
    } else {
      needed -= stack.quantity;
    }
  }

  return {
    ok: true,
    inventory: {
      equippedWeapon: inv.equippedWeapon,
      equippedMobility: inv.equippedMobility ?? "NONE",
      equippedMobilityTurnsRemaining: inv.equippedMobilityTurnsRemaining ?? 0,
      consumables: nextStacks,
    },
  };
}

export function getShopNpcTrafficTier(map: SectorMapData, building: BuildingDefinition): NpcTrafficTier {
  const sector = map.sectors?.find((s) => s.id === building.sectorId);
  if (sector) return sector.npcTraffic;
  const shopDef = building.shopType ? SHOP_DEFINITIONS[building.shopType as ShopType] : undefined;
  return shopDef?.npcTraffic ?? "HIGH";
}

/**
 * Detects whether a Master at `pos` stands inside an interactive Shop and adjacent (`<= 2.2` tiles)
 * to its counter/altar prop (or anywhere inside its Ground interior if it has no counter prop).
 */
export function getNearbyInteractiveShop(
  map: SectorMapData,
  pos: GridCoord,
): { shopType: ShopType; building: BuildingDefinition; definition: ShopDefinition } | null {
  if (pos.z !== 0) return null;
  const b = getBuildingAt(map, pos.x, pos.y);
  if (!b || b.category !== "SHOP" || !b.shopType) return null;
  if (!isPosInsideBuildingInterior(map, b, pos)) return null;
  const def = SHOP_DEFINITIONS[b.shopType as ShopType];
  if (!def) return null;

  const counters = (map.props ?? []).filter(
    (p) =>
      p.buildingId === b.id &&
      p.z === 0 &&
      (p.kind === "COUNTER" || p.kind === "ALTAR"),
  );
  if (counters.length === 0) {
    return { shopType: b.shopType as ShopType, building: b, definition: def };
  }

  const nearCounter = counters.some((c) => Math.hypot(c.x - pos.x, c.y - pos.y) <= 2.2);
  return nearCounter
    ? { shopType: b.shopType as ShopType, building: b, definition: def }
    : null;
}

/**
 * Picks a walkable Ground interior tile right in front of the requested Shop's counter/altar.
 */
export function findShopCounterInteractionTile(
  map: SectorMapData,
  shopType: ShopType,
): GridCoord | null {
  const b = map.buildings.find((bld) => bld.category === "SHOP" && bld.shopType === shopType);
  if (!b) return null;

  const counters = (map.props ?? []).filter(
    (p) =>
      p.buildingId === b.id &&
      p.z === 0 &&
      (p.kind === "COUNTER" || p.kind === "ALTAR"),
  );

  for (const c of counters) {
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      const cand: GridCoord = { x: c.x + dx, y: c.y + dy, z: 0 };
      if (isPosInsideBuildingInterior(map, b, cand) && isTileWalkable(map, cand.x, cand.y, 0)) {
        return cand;
      }
    }
  }

  for (let ty = b.y + 1; ty < b.y + b.height - 1; ty++) {
    for (let tx = b.x + 1; tx < b.x + b.width - 1; tx++) {
      const cand: GridCoord = { x: tx, y: ty, z: 0 };
      if (isPosInsideBuildingInterior(map, b, cand) && isTileWalkable(map, tx, ty, 0)) {
        return cand;
      }
    }
  }
  return null;
}

/**
 * Expands active `SmokeCloudRecord` instances into blocked `"x,y,z"` tile keys
 * for server and client Line-of-Sight checks.
 */
export function computeSmokeBlockedTileKeys(
  smokeClouds: ReadonlyArray<SmokeCloudRecord>,
): Set<string> {
  const blocked = new Set<string>();
  for (const cloud of smokeClouds) {
    if (cloud.turnsRemaining <= 0) continue;
    const r = Math.max(0, Math.floor(cloud.radius));
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        blocked.add(`${cloud.center.x + dx},${cloud.center.y + dy},${cloud.center.z}`);
      }
    }
  }
  return blocked;
}

export interface MercurySensorRecord {
  id: string;
  ownerPlayerId: string;
  pos: GridCoord;
  radius: number;
  createdTurn: number;
}

export interface MercurySensorDetection {
  ownerPlayerId: string;
  targetPlayerId: string;
  targetKind: "MASTER" | "SERVANT";
  pos: GridCoord;
  sensorId: string;
  expiresAfterTurn: number;
}

export const MAX_MERCURY_SENSORS = 2;
export const MERCURY_SENSOR_RADIUS = 3;
export const VOLUMEN_COOLDOWN_TURNS = 5;
export const MASTERS_DOMAIN_VISION_BONUS = 3;

/** Ryuunosuke Uryuu possesses Profane Mind (near-zero Magic Circuits), making him immune to magical sensors. */
export function isImmuneToMagicSensors(masterId: string): boolean {
  return masterId === "ryuunosuke";
}

export const SPY_SWARM_DURATION_TURNS = 6;
export const SPY_SWARM_VISION_RADIUS = 3;
export const SPY_SWARM_MOV = 6;
export const INSECT_PLAGUE_DURATION_TURNS = 3;

export interface SpySwarmRecord {
  id: string;
  ownerPlayerId: string;
  pos: GridCoord;
  turnsRemaining: number;
  visionRadius: number;
  movBudget: number;
  pendingPath: GridCoord[];
  tailTargetPlayerId?: string | null;
  tailTargetNpcId?: string | null;
}

export interface InsectPlagueZone {
  id: string;
  ownerPlayerId: string;
  center: GridCoord;
  turnsRemaining: number;
  tickDamage: number;
}

export const TRAIL_OF_TERROR_LURE_RANGE = 10;
export const TRAIL_OF_TERROR_DURATION_TURNS = 3;

export interface TrailOfTerrorZone {
  id: string;
  ownerPlayerId: string;
  sectorId: number;
  pos: GridCoord;
  turnsRemaining: number;
}
