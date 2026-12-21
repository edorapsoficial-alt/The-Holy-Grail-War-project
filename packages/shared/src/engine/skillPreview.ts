import mastersJson from "../data/masters/fate_zero.json";
import servantsJson from "../data/servants/fate_zero.json";
import type {
  MasterDefinition,
  MasterStats,
  ServantDefinition,
  ServantStats,
  SkillDefinition,
} from "../types/characters.js";
import { getWeaponDefinition, type WeaponItemId } from "./economyShops.js";
import type { ActiveStatus, StatusEffectKind } from "./effectRunner.js";
import { computeMasterDerived, computeServantDerived } from "./formulas.js";
import { getEffectiveServantStats } from "./sleepAndSeals.js";
import { computeGillesBasicAttackRawDamage, computeTentacleSpiralRawDamage } from "./servants/gillesCaster.js";
import { computeGordiusWheelRawDamage, computeViaExpugnatioRawDamage } from "./servants/iskandarRider.js";
import { getLancelotOutgoingDamageMultiplier } from "./servants/lancelotBerserker.js";
import {
  GIANT_HORROR_STATS,
  IONIOI_SOLDIER_STATS,
  SEA_HORROR_STATS,
  type KnightOfOwnerMode,
} from "./servants/types.js";

const MASTERS_DATA = mastersJson as MasterDefinition[];
const SERVANTS_DATA = servantsJson as ServantDefinition[];

export interface SkillPreviewActorContext {
  actorKind: "MASTER" | "SERVANT";
  actorId: string;
  masterStats?: MasterStats;
  servantStats?: ServantStats;
  equippedWeapon?: WeaponItemId;
  masterStatuses?: ActiveStatus[];
  servantStatuses?: ActiveStatus[];
  activeFlags?: {
    invisibleAirActive?: boolean;
    arondightActive?: boolean;
    madEnhancementActive?: boolean;
    ridingActive?: boolean;
  };
}

export interface SkillPreviewResult {
  simplifiedDescription: string;
  liveDamage: number | null;
  damageLabel?: string;
  damageNote?: string;
  scalingStats?: string[];
}

function hasActiveStatus(
  statuses: ReadonlyArray<ActiveStatus> | undefined,
  kind: StatusEffectKind,
): boolean {
  return Boolean(statuses?.some((s) => s.kind === kind && s.turnsRemaining > 0));
}

/**
 * Computes effective Master stats for skill preview, applying active status
 * modifiers (Gandr Curse, Love Spot, Profane Ritual, and Sniper Perch).
 */
export function computeEffectiveMasterStatsForPreview(
  base: MasterStats,
  statuses?: ActiveStatus[],
  opts?: { sniperPerchActive?: boolean },
): MasterStats {
  const gandrCursed = hasActiveStatus(statuses, "GANDR_CURSE");
  const loveSpot = hasActiveStatus(statuses, "LOVE_SPOT");
  const profaneRitual = hasActiveStatus(statuses, "PROFANE_RITUAL");
  const sniperPerch = Boolean(opts?.sniperPerchActive) || hasActiveStatus(statuses, "SNIPER_PERCH");

  if (!gandrCursed && !loveSpot && !profaneRitual && !sniperPerch) {
    return base;
  }

  const agiMult = (gandrCursed ? 0.85 : 1) * (loveSpot ? 0.85 : 1);
  const aimMult = (gandrCursed ? 0.9 : 1) * (loveSpot ? 0.85 : 1);

  let agi = Math.max(1, Math.round(base.agi * agiMult));
  let aim = Math.max(1, Math.round(base.aim * aimMult));

  if (profaneRitual) {
    aim = Math.max(1, Math.round(aim * 0.8));
  }
  if (sniperPerch) {
    aim = Math.max(1, Math.round(aim * 1.15));
  }

  return {
    ...base,
    agi,
    aim,
  };
}

function computeEffectiveServantStatsForPreview(
  base: ServantStats,
  context?: SkillPreviewActorContext,
): ServantStats {
  const statuses = context?.servantStatuses;
  const flags = context?.activeFlags;
  return getEffectiveServantStats(
    base,
    hasActiveStatus(statuses, "COMMAND_SEAL_OVERDRIVE"),
    hasActiveStatus(statuses, "GANDR_CURSE"),
    hasActiveStatus(statuses, "BLOOD_SACRIFICE"),
    hasActiveStatus(statuses, "LOVE_SPOT"),
    {
      madEnhancementActive:
        Boolean(flags?.madEnhancementActive) || hasActiveStatus(statuses, "MAD_ENHANCEMENT"),
      arondightActive:
        Boolean(flags?.arondightActive) || hasActiveStatus(statuses, "ARONDIGHT"),
      profaneRitualActive: hasActiveStatus(statuses, "PROFANE_RITUAL"),
    },
  );
}

interface PreviewRuleContext {
  masterDef?: MasterDefinition;
  servantDef?: ServantDefinition;
  effMasterStats?: MasterStats;
  effServantStats?: ServantStats;
  equippedWeapon: WeaponItemId;
  masterStatuses?: ActiveStatus[];
  servantStatuses?: ActiveStatus[];
  activeFlags?: SkillPreviewActorContext["activeFlags"];
}

type PreviewRule = (ctx: PreviewRuleContext) => SkillPreviewResult;

const SIMPLIFIED_DESCRIPTIONS: Record<string, string> = {
  // Kiritsugu
  "MASTER:kiritsugu:PASSIVE":
    "Deals bonus final damage to enemy Masters and leaves half as many movement trails at Night.",
  "MASTER:kiritsugu:SKILL_1":
    "Instantly boosts Kiritsugu's movement by +5 tiles this turn at the cost of Stamina and HP.",
  "MASTER:kiritsugu:SKILL_2":
    "Long-range Origin Bullet shot that scales with the target's Magic Circuits, bypasses magic shields, and Silences hit Masters for 2 turns.",
  "MASTER:kiritsugu:SKILL_3":
    "Plants a hidden C4 explosive in a 3x3 area that can be remotely detonated as a free Reaction, dealing triple damage to Bounded Fields.",
  "MASTER:kiritsugu:SKILL_4":
    "While on a Rooftop or in cover, grants +15% AIM, +2 Range, and a guaranteed 1.5x Critical Hit on the next shot.",

  // Kirei
  "MASTER:kirei:PASSIVE":
    "Grants superior HP and Stamina scaling from Endurance compared to standard Masters.",
  "MASTER:kirei:SKILL_1":
    "Throws Black Keys in a line up to Range 5, pinning the first target's shadow and Rooting them for 1 turn.",
  "MASTER:kirei:SKILL_2":
    "Heavy melee strike that pushes the target 2 tiles back, dealing bonus damage if they collide with a wall or fall from a Rooftop.",
  "MASTER:kirei:SKILL_3":
    "Restores HP, cleanses all debuffs on self, and reduces Church service costs by 30% for 3 turns.",
  "MASTER:kirei:SKILL_4":
    "Mid-range curse strike that drains 50 Mana from a target Master and halves their Mana Transfer efficiency for 2 turns.",

  // Tokiomi
  "MASTER:tokiomi:PASSIVE":
    "Grants +30% daily Yen stipend and a 25% discount on Mana Jewels at the Arcane Jeweler.",
  "MASTER:tokiomi:SKILL_1":
    "Fast arcane curse shot at Range 5 that reduces the target's AGI and AIM for 2 turns.",
  "MASTER:tokiomi:SKILL_2":
    "Consumes a Mana Jewel to launch a 3x3 fire blast that bypasses partial cover and scorches the ground for 1 turn.",
  "MASTER:tokiomi:SKILL_3":
    "Conjures a protective magical barrier around Tokiomi or his Servant, absorbing incoming damage for 2 turns.",
  "MASTER:tokiomi:SKILL_4":
    "Transfers a large burst of Mana to Tokiomi's Servant and grants +1 Range to their next skill this turn.",

  // Kayneth
  "MASTER:kayneth:PASSIVE":
    "Automatically deploys a mercury shield that blocks the first incoming attack and recharges every 5 turns.",
  "MASTER:kayneth:SKILL_1":
    "Strikes a target within Range 4 with liquid mercury and pulls or pushes them 1 tile out of cover.",
  "MASTER:kayneth:SKILL_2":
    "Places a hidden mercury orb (max 2) that reveals and marks nearby units with Magic Circuits, breaking NPC disguises.",
  "MASTER:kayneth:SKILL_3":
    "Passively halves Bounded Field build, upgrade, and upkeep costs while boosting structural HP by 50%.",
  "MASTER:kayneth:SKILL_4":
    "Expands vision around your Bounded Field for 3 turns and instantly teleports your Servant back inside the base.",

  // Waver
  "MASTER:waver:PASSIVE":
    "Boosts Notebook analysis speed and grants a +20 bonus on INT Breach rolls against fully analyzed Bounded Fields.",
  "MASTER:waver:SKILL_1":
    "Scans a 5x5 area through thin walls, revealing traps, Bounded Fields, and recent movement trails.",
  "MASTER:waver:SKILL_2":
    "Observes an enemy Servant in line of sight to rapidly advance Notebook progress, revealing their Class and one random skill.",
  "MASTER:waver:SKILL_3":
    "Grants your Servant +2 Movement and +10% Hit and Dodge for the current turn.",
  "MASTER:waver:SKILL_4":
    "Grants +2 Movement while ignoring Zone of Control this turn and leaves a false trail in the opposite direction.",

  // Kariya
  "MASTER:kariya:PASSIVE":
    "Allows Kariya to pay Mana costs with HP (minimum 1 HP left) and regenerates HP out of combat.",
  "MASTER:kariya:SKILL_1":
    "Deploys an invisible insect familiar that patrols or tails a suspect to provide continuous Radius-3 vision for 6 turns.",
  "MASTER:kariya:SKILL_2":
    "Sacrifices 60 HP to recharge your Servant's Mana and boost their STR and AGI by 15% for 2 turns.",
  "MASTER:kariya:SKILL_3":
    "Unleashes a 3x3 swarm for 3 turns that deals magic damage per turn, strips stealth, and reveals enemies inside.",
  "MASTER:kariya:SKILL_4":
    "Infects a target with a 3-turn parasite that deals magic damage and drains 25 Mana per turn directly to your Servant.",

  // Ryuunosuke
  "MASTER:ryuunosuke:PASSIVE":
    "Immune to magic sensors and leaks 60% less Notebook progress when observed near civilians.",
  "MASTER:ryuunosuke:SKILL_1":
    "At Night with no witnesses in sight, eliminates an isolated civilian to heal your Servant and restore 100 Mana.",
  "MASTER:ryuunosuke:SKILL_2":
    "Vicious melee ambush that inflicts Bleeding for 2 turns and guarantees a 1.5x Critical Hit from Interiors or stealth.",
  "MASTER:ryuunosuke:SKILL_3":
    "Lures the nearest civilian toward Ryuunosuke while triggering 3-turn false alarms on enemy sensors in the sector.",
  "MASTER:ryuunosuke:SKILL_4":
    "Cleanses slows and roots this turn while marking a visible target to gain +3 Movement for up to 3 turns.",

  // Artoria (Saber)
  "SERVANT:artoria:PASSIVE":
    "Heavily reduces incoming magical damage and grants extra resistance against magical debuffs and crowd control.",
  "SERVANT:artoria:SKILL_1":
    "Toggleable wind sheath that slows enemy Notebook discovery and grants +5% Hit and Dodge; must be off to cast Strike Air or Excalibur.",
  "SERVANT:artoria:SKILL_2":
    "Instant buff empowering Artoria's next melee strike (+45% damage) without spending her action, or queued Street-to-Rooftop leap.",
  "SERVANT:artoria:SKILL_3":
    "Reaction-phase battle sense granting +25% Dodge against skillshots and -35% damage taken from out-of-sight ambushes.",
  "SERVANT:artoria:SKILL_4":
    "Requires Invisible Air off. Unleashes a 5-tile wind blast that pushes enemies 2 tiles back and clears smoke and traps.",
  "SERVANT:artoria:NP":
    "Requires Invisible Air off. Fires a massive 10x3 beam piercing walls and dealing triple damage to Bounded Fields, at the cost of heavy Notebook exposure.",

  // Diarmuid (Lancer)
  "SERVANT:diarmuid:PASSIVE":
    "When dueling a single enemy within 3 tiles, gains +10% Dodge and initiative tiebreak priority.",
  "SERVANT:diarmuid:SKILL_1":
    "Thrusts the yellow spear to inflict Cursed Wound for 3 turns, blocking 100% of HP healing on the target.",
  "SERVANT:diarmuid:SKILL_2":
    "Pierces with the red spear to dispel active shields and buffs before impact, dealing 4x damage to Bounded Fields.",
  "SERVANT:diarmuid:SKILL_3":
    "Dashes up to 3 tiles ignoring rough terrain and strikes a single target upon arrival.",
  "SERVANT:diarmuid:SKILL_4":
    "Emits a 3-tile mystic aura that reduces the AIM and AGI of nearby enemies by 15% for 2 turns.",
  "SERVANT:diarmuid:NP":
    "High-precision dual spear strike (+20% Hit) that bypasses magical defenses and cuts the target's Max HP by 15% until the end of the Day.",

  // Gilgamesh (Archer)
  "SERVANT:gilgamesh:PASSIVE":
    "Extends Tether Range to 35 tiles and halves progressive Mana upkeep penalties beyond the limit.",
  "SERVANT:gilgamesh:SKILL_1":
    "Rains blades across a 3x3 area up to Range 7, gaining +2 Range when fired from a Rooftop.",
  "SERVANT:gilgamesh:SKILL_2":
    "Chains a target in the Reaction Phase; enemies that fail the AGI check are struck and Rooted for 2 turns immediately, canceling movement.",
  "SERVANT:gilgamesh:SKILL_3":
    "Equips golden armor that reduces both physical and magical damage taken by 35% for 2 turns.",
  "SERVANT:gilgamesh:SKILL_4":
    "Restores 160 Mana and arms an automatic Basic Attack reaction shot against the next enemy entering Range 6.",
  "SERVANT:gilgamesh:NP":
    "Fires a 9x5 world-rending blast that deals 4x damage to Bounded Fields and shatters rooftops and cover in the area.",

  // Iskandar (Rider)
  "SERVANT:iskandar:PASSIVE":
    "Increases movement to 9 on the chariot outdoors and allows Iskandar to carry his Master while moving.",
  "SERVANT:iskandar:SKILL_1":
    "Charges 5 tiles straight ahead with the chariot, pushing all units in the path 1 tile sideways.",
  "SERVANT:iskandar:SKILL_2":
    "Restores 35 Master Stamina, grants +15% team damage resistance, and lowers nearby enemies' Hit by 10% for 2 turns.",
  "SERVANT:iskandar:SKILL_3":
    "Flies up to 6 tiles onto Rooftops or across rivers and obstacles, optionally carrying his Master.",
  "SERVANT:iskandar:SKILL_4":
    "Unleashes an electrified chariot sweep dealing hybrid physical and magical damage across a 2x3 area.",
  "SERVANT:iskandar:NP":
    "Creates a radius-6 Reality Marble for 4 turns that traps enemies inside, nullifies internal walls, and summons 4 Soldiers.",

  // Gilles de Rais (Caster)
  "SERVANT:gilles:PASSIVE":
    "Regenerates 25 Mana per turn passively with zero upkeep and grants immunity to mental and fear crowd control.",
  "SERVANT:gilles:SKILL_1":
    "Summons up to 2 Sea Horrors (max 2 active) that exert Zone of Control and attack nearby enemies.",
  "SERVANT:gilles:SKILL_2":
    "Erupts tentacles in a 3x3 area up to Range 5, pulling hit targets 1 tile toward the center.",
  "SERVANT:gilles:SKILL_3":
    "Creates a radius-3 terror field for 4 turns that lowers enemy AIM by 20% and Movement by 1.",
  "SERVANT:gilles:SKILL_4":
    "Detonates active Sea Horrors to deal magic AoE damage around them while healing Gilles for 60 HP per Horror.",
  "SERVANT:gilles:NP":
    "Summons a 3x3 Giant Horror for 5 turns with 750 HP and radius-2 magical AoE attacks.",

  // Hassan of the Hundred Personas (Assassin)
  "SERVANT:hassan:PASSIVE":
    "Remains invisible beyond 2 tiles while not attacking and climbs Rooftops at zero extra movement cost.",
  "SERVANT:hassan:SKILL_1":
    "Deploys a fast, tether-free Recon Clone that scouts and investigates civilians while spoofing Hassan's true HP.",
  "SERVANT:hassan:SKILL_2":
    "Throws daggers up to Range 4; firing from a Rooftop preserves Presence Concealment at turn end.",
  "SERVANT:hassan:SKILL_3":
    "Imperceptibly swaps positions with an active clone in the same sector with no visual or log alert.",
  "SERVANT:hassan:SKILL_4":
    "Lethal melee strike that deals +50% critical damage against Masters or targets struck from stealth.",
  "SERVANT:hassan:NP":
    "Summons 6 illusion clones for 6 turns that mirror Hassan's full Hit, Dodge, and Basic Attack damage.",

  // Lancelot (Berserker)
  "SERVANT:lancelot:PASSIVE":
    "Dealing or taking damage activates Mad Enhancement for 2 turns, boosting STR, AGI, and outgoing damage at the cost of Master Mana.",
  "SERVANT:lancelot:SKILL_1":
    "Equips an improvised weapon for 5 turns: Pillar (+25% melee + push), Lamppost (Range 5 shot), or Car (180 Shield + 15% mitigation).",
  "SERVANT:lancelot:SKILL_2":
    "Passively conceals Lancelot's identity, slowing enemy Notebook discovery by 20%.",
  "SERVANT:lancelot:SKILL_3":
    "Ignores Zone of Control and slows this turn while reducing incoming damage by 25%.",
  "SERVANT:lancelot:SKILL_4":
    "Smashes a melee target, dealing 2.5x damage to Bounded Fields, breaking light cover, and Stunning for 1 turn.",
  "SERVANT:lancelot:NP":
    "Draws Arondight for 3 turns, raising STR, END, and AGI to 960 (S+) while disabling For Someone's Glory.",

  // B.B. (Extra)
  "SERVANT:bb:PASSIVE":
    "Reduces the duration of all incoming debuffs and crowd control by 1 turn (minimum 1 turn).",
  "SERVANT:bb:SKILL_1":
    "At the start of each Day, reduces rival Notebook discovery of B.B.'s team in the same district by 10%.",
  "SERVANT:bb:SKILL_2":
    "Cleanses all debuffs on B.B. and her Master while restoring HP to both.",
  "SERVANT:bb:SKILL_3":
    "Strikes a 3x3 area and applies a random 2-turn debuff: Silence, -2 Movement, or 40 Mana Drain.",
  "SERVANT:bb:SKILL_4":
    "Plants a hidden digital trap on a tile or shop (max 2) that damages and reveals the next enemy who triggers it.",
  "SERVANT:bb:NP":
    "Unleashes a 5x5 digital crater that shuffles hit enemies' positions and drains 120 Mana.",
};

function buildMasterBasicResult(ctx: PreviewRuleContext): SkillPreviewResult {
  const stats = ctx.effMasterStats ?? ctx.masterDef!.stats;
  const wId = ctx.equippedWeapon;
  const wDef = getWeaponDefinition(wId);
  const derived = computeMasterDerived(stats, ctx.masterDef?.passiveFlags);
  const liveDamage =
    wId === "STARTER_WEAPON"
      ? derived.basicAttackDamage
      : wDef.strScale
        ? Math.round(wDef.damage + stats.str * wDef.strScale)
        : wDef.damage;
  const scalingStats =
    wDef.scalingStat === "AIM" ? ["AIM"] : ["STR"];
  const servantNote =
    wDef.entityMultVsServant === 1
      ? "100% vs Servants"
      : `${Math.round(wDef.entityMultVsServant * 100)}% vs Servants`;

  return {
    simplifiedDescription:
      wId === "STARTER_WEAPON"
        ? "Standard close-range Master strike scaled by Strength."
        : `Attack using ${wDef.name} (Range ${wDef.range}).`,
    liveDamage,
    damageLabel: "Basic Attack",
    damageNote: servantNote,
    scalingStats,
  };
}

function buildServantBasicResult(ctx: PreviewRuleContext): SkillPreviewResult {
  const sDef = ctx.servantDef!;
  const stats = ctx.effServantStats ?? sDef.stats;
  const derived = computeServantDerived(stats, sDef);

  if (sDef.id === "gilgamesh") {
    return {
      simplifiedDescription: "Long-range Gate of Babylon projectile scaled by AIM.",
      liveDamage: Math.round(25 + stats.aim * 0.1),
      damageLabel: "Basic Attack",
      scalingStats: ["AIM"],
    };
  }
  if (sDef.id === "gilles" || sDef.id === "bb") {
    return {
      simplifiedDescription:
        sDef.id === "gilles"
          ? "Ranged eldritch bolt dealing magical damage scaled by MANA."
          : "Ranged digital bolt dealing magical damage scaled by MANA.",
      liveDamage: computeGillesBasicAttackRawDamage(stats.mana),
      damageLabel: "Basic Attack",
      scalingStats: ["MAN", "AIM"],
    };
  }

  let liveDamage = derived.basicMeleeDamage;
  if (sDef.id === "artoria" && hasActiveStatus(ctx.servantStatuses, "MANA_BURST")) {
    liveDamage = Math.round(liveDamage * 1.45);
  }
  if (sDef.id === "lancelot") {
    const madActive =
      Boolean(ctx.activeFlags?.madEnhancementActive) ||
      hasActiveStatus(ctx.servantStatuses, "MAD_ENHANCEMENT");
    const koMode: KnightOfOwnerMode | null = hasActiveStatus(
      ctx.servantStatuses,
      "KNIGHT_OF_OWNER_PILLAR",
    )
      ? "PILLAR"
      : null;
    const mult = getLancelotOutgoingDamageMultiplier({
      madEnhancementActive: madActive,
      knightOfOwnerMode: koMode,
      isMelee: true,
    });
    liveDamage = Math.round(liveDamage * mult);
  }

  return {
    simplifiedDescription: `Standard ${sDef.range > 1 ? `Range-${sDef.range}` : "melee"} Servant strike scaled by STR.`,
    liveDamage,
    damageLabel: "Basic Attack",
    scalingStats: ["STR"],
  };
}

const PREVIEW_RULES: Record<string, PreviewRule> = {
  // Kiritsugu
  "MASTER:kiritsugu:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kiritsugu:PASSIVE"],
    liveDamage: null,
  }),
  "MASTER:kiritsugu:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kiritsugu:SKILL_1"],
    liveDamage: null,
  }),
  "MASTER:kiritsugu:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kiritsugu:SKILL_2"],
    liveDamage: 55,
    damageLabel: "Base Damage",
    damageNote: "+25% target MC",
    scalingStats: ["AIM"],
  }),
  "MASTER:kiritsugu:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kiritsugu:SKILL_3"],
    liveDamage: 65,
    damageLabel: "Trap Damage",
    damageNote: "+200% vs Bounded Fields",
    scalingStats: [],
  }),
  "MASTER:kiritsugu:SKILL_4": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kiritsugu:SKILL_4"],
    liveDamage: null,
  }),

  // Kirei
  "MASTER:kirei:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kirei:PASSIVE"],
    liveDamage: null,
  }),
  "MASTER:kirei:SKILL_1": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kirei:SKILL_1"],
    liveDamage: Math.round(30 + effMasterStats!.str * 0.2),
    damageLabel: "Skill Damage",
    scalingStats: ["STR", "AIM"],
  }),
  "MASTER:kirei:SKILL_2": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kirei:SKILL_2"],
    liveDamage: Math.round(35 + effMasterStats!.str * 0.85),
    damageLabel: "Skill Damage",
    damageNote: "+25 on wall/fall",
    scalingStats: ["STR"],
  }),
  "MASTER:kirei:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kirei:SKILL_3"],
    liveDamage: null,
  }),
  "MASTER:kirei:SKILL_4": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kirei:SKILL_4"],
    liveDamage: Math.round(20 + effMasterStats!.mc * 0.5),
    damageLabel: "Skill Damage",
    damageNote: "Drains 50 Mana",
    scalingStats: ["MC"],
  }),

  // Tokiomi
  "MASTER:tokiomi:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:tokiomi:PASSIVE"],
    liveDamage: null,
  }),
  "MASTER:tokiomi:SKILL_1": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:tokiomi:SKILL_1"],
    liveDamage: Math.round(20 + effMasterStats!.mc * 0.45),
    damageLabel: "Skill Damage",
    scalingStats: ["MC", "AIM"],
  }),
  "MASTER:tokiomi:SKILL_2": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:tokiomi:SKILL_2"],
    liveDamage: Math.round(50 + effMasterStats!.mc * 0.95),
    damageLabel: "Skill Damage",
    scalingStats: ["MC"],
  }),
  "MASTER:tokiomi:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:tokiomi:SKILL_3"],
    liveDamage: null,
  }),
  "MASTER:tokiomi:SKILL_4": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:tokiomi:SKILL_4"],
    liveDamage: null,
  }),

  // Kayneth
  "MASTER:kayneth:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kayneth:PASSIVE"],
    liveDamage: null,
  }),
  "MASTER:kayneth:SKILL_1": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kayneth:SKILL_1"],
    liveDamage: Math.round(25 + effMasterStats!.mc * 0.65),
    damageLabel: "Skill Damage",
    scalingStats: ["MC", "AIM"],
  }),
  "MASTER:kayneth:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kayneth:SKILL_2"],
    liveDamage: null,
  }),
  "MASTER:kayneth:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kayneth:SKILL_3"],
    liveDamage: null,
  }),
  "MASTER:kayneth:SKILL_4": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kayneth:SKILL_4"],
    liveDamage: null,
  }),

  // Waver
  "MASTER:waver:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:waver:PASSIVE"],
    liveDamage: null,
  }),
  "MASTER:waver:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:waver:SKILL_1"],
    liveDamage: null,
  }),
  "MASTER:waver:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:waver:SKILL_2"],
    liveDamage: null,
  }),
  "MASTER:waver:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:waver:SKILL_3"],
    liveDamage: null,
  }),
  "MASTER:waver:SKILL_4": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:waver:SKILL_4"],
    liveDamage: null,
  }),

  // Kariya
  "MASTER:kariya:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kariya:PASSIVE"],
    liveDamage: null,
  }),
  "MASTER:kariya:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kariya:SKILL_1"],
    liveDamage: null,
  }),
  "MASTER:kariya:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kariya:SKILL_2"],
    liveDamage: null,
  }),
  "MASTER:kariya:SKILL_3": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kariya:SKILL_3"],
    liveDamage: Math.round(15 + effMasterStats!.mc * 0.35),
    damageLabel: "Per-Turn Hazard",
    damageNote: "3 turns (3×3)",
    scalingStats: ["MC"],
  }),
  "MASTER:kariya:SKILL_4": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:kariya:SKILL_4"],
    liveDamage: Math.round(12 + effMasterStats!.mc * 0.3),
    damageLabel: "Per-Turn DoT",
    damageNote: "3 turns + 25 Mana drain/t",
    scalingStats: ["MC"],
  }),

  // Ryuunosuke
  "MASTER:ryuunosuke:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:ryuunosuke:PASSIVE"],
    liveDamage: null,
  }),
  "MASTER:ryuunosuke:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:ryuunosuke:SKILL_1"],
    liveDamage: null,
  }),
  "MASTER:ryuunosuke:SKILL_2": ({ effMasterStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:ryuunosuke:SKILL_2"],
    liveDamage: Math.round(40 + effMasterStats!.str * 0.9),
    damageLabel: "Skill Damage",
    damageNote: "1.5× ambush crit + 15 Bleed/t",
    scalingStats: ["STR"],
  }),
  "MASTER:ryuunosuke:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:ryuunosuke:SKILL_3"],
    liveDamage: null,
  }),
  "MASTER:ryuunosuke:SKILL_4": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["MASTER:ryuunosuke:SKILL_4"],
    liveDamage: null,
  }),

  // Artoria (Saber)
  "SERVANT:artoria:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:artoria:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:artoria:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:artoria:SKILL_1"],
    liveDamage: null,
  }),
  "SERVANT:artoria:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:artoria:SKILL_2"],
    liveDamage: null,
  }),
  "SERVANT:artoria:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:artoria:SKILL_3"],
    liveDamage: null,
  }),
  "SERVANT:artoria:SKILL_4": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:artoria:SKILL_4"],
    liveDamage: Math.round(65 + effServantStats!.str * 0.15 + effServantStats!.mana * 0.1),
    damageLabel: "Skill Damage",
    scalingStats: ["STR", "MAN"],
  }),
  "SERVANT:artoria:NP": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:artoria:NP"],
    liveDamage: Math.round(180 + effServantStats!.mana * 0.25),
    damageLabel: "NP Damage",
    damageNote: "+200% vs Bounded Fields",
    scalingStats: ["MAN"],
  }),

  // Diarmuid (Lancer)
  "SERVANT:diarmuid:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:diarmuid:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:diarmuid:SKILL_1": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:diarmuid:SKILL_1"],
    liveDamage: Math.round(60 + effServantStats!.str * 0.16),
    damageLabel: "Skill Damage",
    scalingStats: ["STR"],
  }),
  "SERVANT:diarmuid:SKILL_2": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:diarmuid:SKILL_2"],
    liveDamage: Math.round(55 + effServantStats!.str * 0.15),
    damageLabel: "Skill Damage",
    damageNote: "+300% vs Bounded Fields",
    scalingStats: ["STR"],
  }),
  "SERVANT:diarmuid:SKILL_3": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:diarmuid:SKILL_3"],
    liveDamage: Math.round(45 + effServantStats!.str * 0.14),
    damageLabel: "Skill Damage",
    scalingStats: ["STR"],
  }),
  "SERVANT:diarmuid:SKILL_4": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:diarmuid:SKILL_4"],
    liveDamage: null,
  }),
  "SERVANT:diarmuid:NP": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:diarmuid:NP"],
    liveDamage: Math.round(150 + effServantStats!.str * 0.24),
    damageLabel: "NP Damage",
    scalingStats: ["STR"],
  }),

  // Gilgamesh (Archer)
  "SERVANT:gilgamesh:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilgamesh:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:gilgamesh:SKILL_1": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilgamesh:SKILL_1"],
    liveDamage: Math.round(60 + effServantStats!.aim * 0.12 + effServantStats!.mana * 0.08),
    damageLabel: "Skill Damage",
    scalingStats: ["AIM", "MAN"],
  }),
  "SERVANT:gilgamesh:SKILL_2": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilgamesh:SKILL_2"],
    liveDamage: Math.round(35 + effServantStats!.mana * 0.1),
    damageLabel: "Skill Damage",
    scalingStats: ["MAN", "AIM"],
  }),
  "SERVANT:gilgamesh:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilgamesh:SKILL_3"],
    liveDamage: null,
  }),
  "SERVANT:gilgamesh:SKILL_4": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilgamesh:SKILL_4"],
    liveDamage: Math.round(25 + effServantStats!.aim * 0.1),
    damageLabel: "Reaction Shot",
    damageNote: "+160 Mana",
    scalingStats: ["AIM"],
  }),
  "SERVANT:gilgamesh:NP": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilgamesh:NP"],
    liveDamage: Math.round(200 + effServantStats!.mana * 0.28),
    damageLabel: "NP Damage",
    damageNote: "+300% vs Bounded Fields",
    scalingStats: ["MAN"],
  }),

  // Iskandar (Rider)
  "SERVANT:iskandar:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:iskandar:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:iskandar:SKILL_1": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:iskandar:SKILL_1"],
    liveDamage: computeGordiusWheelRawDamage(effServantStats!.str),
    damageLabel: "Skill Damage",
    scalingStats: ["STR"],
  }),
  "SERVANT:iskandar:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:iskandar:SKILL_2"],
    liveDamage: null,
  }),
  "SERVANT:iskandar:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:iskandar:SKILL_3"],
    liveDamage: null,
  }),
  "SERVANT:iskandar:SKILL_4": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:iskandar:SKILL_4"],
    liveDamage: computeViaExpugnatioRawDamage(effServantStats!.str, effServantStats!.mana),
    damageLabel: "Skill Damage",
    scalingStats: ["STR", "MAN"],
  }),
  "SERVANT:iskandar:NP": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:iskandar:NP"],
    liveDamage: IONIOI_SOLDIER_STATS.damage,
    damageLabel: "Summon Atk",
    damageNote: "×4 Soldiers",
    scalingStats: [],
  }),

  // Gilles de Rais (Caster)
  "SERVANT:gilles:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilles:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:gilles:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilles:SKILL_1"],
    liveDamage: SEA_HORROR_STATS.damage,
    damageLabel: "Summon Atk",
    damageNote: "×2 Horrors",
    scalingStats: [],
  }),
  "SERVANT:gilles:SKILL_2": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilles:SKILL_2"],
    liveDamage: computeTentacleSpiralRawDamage(effServantStats!.mana),
    damageLabel: "Skill Damage",
    scalingStats: ["MAN", "AIM"],
  }),
  "SERVANT:gilles:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilles:SKILL_3"],
    liveDamage: null,
  }),
  "SERVANT:gilles:SKILL_4": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilles:SKILL_4"],
    liveDamage: Math.round(65 + effServantStats!.mana * 0.15),
    damageLabel: "Skill Damage",
    damageNote: "Per Horror (+60 HP heal)",
    scalingStats: ["MAN"],
  }),
  "SERVANT:gilles:NP": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:gilles:NP"],
    liveDamage: GIANT_HORROR_STATS.damage,
    damageLabel: "Summon Atk",
    damageNote: "AoE Radius 2",
    scalingStats: [],
  }),

  // Hassan of the Hundred Personas (Assassin)
  "SERVANT:hassan:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:hassan:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:hassan:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:hassan:SKILL_1"],
    liveDamage: null,
  }),
  "SERVANT:hassan:SKILL_2": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:hassan:SKILL_2"],
    liveDamage: Math.round(45 + effServantStats!.aim * 0.12),
    damageLabel: "Skill Damage",
    scalingStats: ["AIM"],
  }),
  "SERVANT:hassan:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:hassan:SKILL_3"],
    liveDamage: null,
  }),
  "SERVANT:hassan:SKILL_4": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:hassan:SKILL_4"],
    liveDamage: Math.round(70 + effServantStats!.str * 0.18),
    damageLabel: "Skill Damage",
    damageNote: "+50% ambush crit",
    scalingStats: ["STR"],
  }),
  "SERVANT:hassan:NP": ({ effServantStats, servantDef }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:hassan:NP"],
    liveDamage: computeServantDerived(effServantStats!, servantDef!).basicMeleeDamage,
    damageLabel: "Clone Atk",
    damageNote: "×6 Clones",
    scalingStats: ["STR"],
  }),

  // Lancelot (Berserker)
  "SERVANT:lancelot:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:lancelot:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:lancelot:SKILL_1": ({ effServantStats, servantStatuses, activeFlags }) => {
    const madActive =
      Boolean(activeFlags?.madEnhancementActive) ||
      hasActiveStatus(servantStatuses, "MAD_ENHANCEMENT");
    const mult = getLancelotOutgoingDamageMultiplier({
      madEnhancementActive: madActive,
      knightOfOwnerMode: null,
      isMelee: false,
    });
    const baseRaw = Math.round(40 + effServantStats!.aim * 0.14);
    return {
      simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:lancelot:SKILL_1"],
      liveDamage: Math.round(baseRaw * mult),
      damageLabel: "Lamppost Atk",
      damageNote: "Pillar +25% / Car 180 Shield",
      scalingStats: ["AIM"],
    };
  },
  "SERVANT:lancelot:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:lancelot:SKILL_2"],
    liveDamage: null,
  }),
  "SERVANT:lancelot:SKILL_3": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:lancelot:SKILL_3"],
    liveDamage: null,
  }),
  "SERVANT:lancelot:SKILL_4": ({ effServantStats, servantStatuses, activeFlags }) => {
    const madActive =
      Boolean(activeFlags?.madEnhancementActive) ||
      hasActiveStatus(servantStatuses, "MAD_ENHANCEMENT");
    const koMode: KnightOfOwnerMode | null = hasActiveStatus(
      servantStatuses,
      "KNIGHT_OF_OWNER_PILLAR",
    )
      ? "PILLAR"
      : null;
    const mult = getLancelotOutgoingDamageMultiplier({
      madEnhancementActive: madActive,
      knightOfOwnerMode: koMode,
      isMelee: true,
    });
    return {
      simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:lancelot:SKILL_4"],
      liveDamage: Math.round((70 + effServantStats!.str * 0.18) * mult),
      damageLabel: "Skill Damage",
      damageNote: "+150% vs Bounded Fields",
      scalingStats: ["STR"],
    };
  },
  "SERVANT:lancelot:NP": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:lancelot:NP"],
    liveDamage: null,
  }),

  // B.B. (Extra)
  "SERVANT:bb:PASSIVE": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:bb:PASSIVE"],
    liveDamage: null,
  }),
  "SERVANT:bb:SKILL_1": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:bb:SKILL_1"],
    liveDamage: null,
  }),
  "SERVANT:bb:SKILL_2": () => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:bb:SKILL_2"],
    liveDamage: null,
  }),
  "SERVANT:bb:SKILL_3": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:bb:SKILL_3"],
    liveDamage: Math.round(55 + effServantStats!.mana * 0.16),
    damageLabel: "Skill Damage",
    scalingStats: ["MAN", "AIM"],
  }),
  "SERVANT:bb:SKILL_4": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:bb:SKILL_4"],
    liveDamage: Math.round(60 + effServantStats!.mana * 0.14),
    damageLabel: "Trap Damage",
    scalingStats: ["MAN"],
  }),
  "SERVANT:bb:NP": ({ effServantStats }) => ({
    simplifiedDescription: SIMPLIFIED_DESCRIPTIONS["SERVANT:bb:NP"],
    liveDamage: Math.round(160 + effServantStats!.mana * 0.24),
    damageLabel: "NP Damage",
    damageNote: "Drains 120 Mana",
    scalingStats: ["MAN"],
  }),
};

function stripSemanticTokens(text: string): string {
  return text.replace(/\{\{[a-z]+:([^}]+)\}\}/gi, "$1").trim();
}

function findActorBySkill(skill: SkillDefinition): {
  actorKind: "MASTER" | "SERVANT";
  actorId: string;
} | null {
  for (const m of MASTERS_DATA) {
    if (
      (skill.slot === "PASSIVE" && m.passive.name === skill.name) ||
      m.skills.some((s) => s.slot === skill.slot && s.name === skill.name)
    ) {
      return { actorKind: "MASTER", actorId: m.id };
    }
  }
  for (const s of SERVANTS_DATA) {
    if (
      (skill.slot === "PASSIVE" && s.passive.name === skill.name) ||
      (skill.slot === "NP" && s.noblePhantasm.name === skill.name) ||
      s.skills.some((sk) => sk.slot === skill.slot && sk.name === skill.name)
    ) {
      return { actorKind: "SERVANT", actorId: s.id };
    }
  }
  return null;
}

/**
 * Computes a simplified tactical description and real-time pre-mitigation damage
 * preview for any Master or Servant skill, passive, Noble Phantasm, or basic attack.
 */
export function computeLiveSkillPreview(
  skill: SkillDefinition,
  context?: SkillPreviewActorContext,
): SkillPreviewResult {
  const inferred = !context ? findActorBySkill(skill) : null;
  const actorKind = context?.actorKind ?? inferred?.actorKind ?? "MASTER";
  const actorId = context?.actorId ?? inferred?.actorId ?? "";

  const masterDef =
    actorKind === "MASTER"
      ? MASTERS_DATA.find((m) => m.id === actorId) ?? MASTERS_DATA[0]
      : undefined;
  const servantDef =
    actorKind === "SERVANT"
      ? SERVANTS_DATA.find((s) => s.id === actorId) ?? SERVANTS_DATA[0]
      : undefined;

  const effMasterStats = masterDef
    ? computeEffectiveMasterStatsForPreview(
        context?.masterStats ?? masterDef.stats,
        context?.masterStatuses,
      )
    : undefined;
  const effServantStats = servantDef
    ? computeEffectiveServantStatsForPreview(
        context?.servantStats ?? servantDef.stats,
        context,
      )
    : undefined;

  const ruleContext: PreviewRuleContext = {
    masterDef,
    servantDef,
    effMasterStats,
    effServantStats,
    equippedWeapon: context?.equippedWeapon ?? "STARTER_WEAPON",
    masterStatuses: context?.masterStatuses,
    servantStatuses: context?.servantStatuses,
    activeFlags: context?.activeFlags,
  };

  const lowerName = skill.name.toLowerCase();
  const isBasicAttack =
    skill.slot === "BASIC" ||
    lowerName.includes("basic attack") ||
    lowerName.includes("basic strike") ||
    lowerName.includes("servant strike");

  if (isBasicAttack) {
    return actorKind === "MASTER"
      ? buildMasterBasicResult(ruleContext)
      : buildServantBasicResult(ruleContext);
  }

  const ruleKey = `${actorKind}:${actorId}:${skill.slot}`;
  const rule = PREVIEW_RULES[ruleKey];
  if (rule) {
    return rule(ruleContext);
  }

  return {
    simplifiedDescription: stripSemanticTokens(skill.description),
    liveDamage: null,
  };
}
