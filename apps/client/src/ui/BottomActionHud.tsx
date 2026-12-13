import { useMemo, useState } from "react";
import {
  BLACK_KEYS_MAX,
  C4_CHARGES_MAX,
  CREST_WORMS_MANA_PER_HP,
  CREST_WORMS_MANA_TRANSFER_HP_MULT,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  ORIGIN_BULLETS_MAX,
  STANDARD_MANA_TRANSFER_MAX,
  STANDARD_MANA_TRANSFER_MIN,
  computeMasterDerived,
  computeServantDerived,
  computeTetherUpkeepForServant,
  getEffectiveMasterStats,
  getEffectiveServantStats,
  getKariyaCrestWormsMaxMana,
  getMasterManaTransferMultiplier,
  getMobilityGearDefinition,
  getMobilityGearMoveBonus,
  getServantDailyManaUpkeep,
  getWeaponDefinition,
  type ActionSlot,
  type ActiveStatus,
  type CombatActorKind,
  type InventoryStack,
  type MobilityGearId,
  type MovementMode,
  type SkillDefinition,
  type SpySwarmRecord,
  type StatusEffectKind,
  type WeaponItemId,
} from "@hgw/shared";
import { SkillTooltipTrigger } from "./SkillTooltip.js";

interface BottomActionHudProps {
  selectedMasterId: string;
  selectedServantId: string;
  currentStamina?: number;
  maxStamina?: number;
  servantMaterialized?: boolean;
  canToggleServant?: boolean;
  onToggleServantMaterialize?: () => void;
  hp?: number;
  hpMax?: number;
  mana?: number;
  manaMax?: number;
  shield?: number;
  volumenCooldownTurns?: number;
  servantHp?: number;
  servantHpMax?: number;
  servantMana?: number;
  servantManaMax?: number;
  servantShield?: number;
  invisibleAirActive?: boolean;
  masterCooldowns?: Record<string, number>;
  servantCooldowns?: Record<string, number>;
  masterStatuses?: ActiveStatus[];
  servantStatuses?: ActiveStatus[];
  ammo?: {
    originBullets: number;
    c4Charges: number;
    blackKeys?: number;
    pistolAmmo?: number;
    sniperAmmo?: number;
  };
  equippedWeapon?: WeaponItemId;
  equippedMobility?: MobilityGearId;
  equippedMobilityTurnsRemaining?: number;
  consumables?: InventoryStack[];
  tetherDistance?: number;
  queuedMasterSlot?: ActionSlot | null;
  queuedManaTransferAmount?: number | null;
  queuedServantSlot?: ActionSlot | null;
  targetingActor?: CombatActorKind | null;
  targetingSlot?: ActionSlot | null;
  activeControlActor?: CombatActorKind | "SWARM";
  ownSpySwarm?: SpySwarmRecord | null;
  onSelectControlActor?: (actor: CombatActorKind | "SWARM") => void;
  onSelectSkill?: (actor: CombatActorKind, slot: ActionSlot) => void;
  onSelectManaTransfer?: (amount: number | null) => void;
  combatInteractable?: boolean;
  movementMode?: MovementMode;
  commandSeals?: number;
  onSelectCommandSeal?: (
    slot: "COMMAND_SEAL_RECHARGE" | "COMMAND_SEAL_TELEPORT" | "COMMAND_SEAL_OVERDRIVE",
  ) => void;
}

function WeaponIcon({ weaponId }: { weaponId: WeaponItemId }) {
  switch (weaponId) {
    case "TACTICAL_PISTOL":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M3 8h15v3H9l-1 6H5l1-6H3V8Z" strokeLinejoin="round" />
          <path d="M18 9h3" strokeLinecap="round" />
        </svg>
      );
    case "SUPPRESSED_PISTOL":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 8h11v3H7l-1 6H3.5l1-6H2V8Z" strokeLinejoin="round" />
          <rect x="13.5" y="7.5" width="8.5" height="3" rx="1" />
        </svg>
      );
    case "SAWED_OFF_SHOTGUN":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 10h19v2.5H9.5l-3 4.5H3.5l2.5-4.5H2V10Z" strokeLinejoin="round" />
          <path d="M10 12.5h5" strokeLinecap="round" />
        </svg>
      );
    case "SNIPER_RIFLE":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 12h14l2-1h4M5 12l-2 4.5h3.5l2-4.5" strokeLinejoin="round" />
          <rect x="8.5" y="7.5" width="6" height="2.2" rx="0.8" />
          <path d="M10 9.7v2.3M13 9.7v2.3" />
        </svg>
      );
    case "ANTI_MATERIEL_RIFLE":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M1.5 11.5h15.5l1.5-1h3v3h-3l-1.5-1H8l-2.5 5H2.5l2-5H1.5v-1Z" strokeLinejoin="round" />
          <path d="M12.5 12.5l1.5 4.5M15 12.5l-1 4.5" strokeLinecap="round" />
        </svg>
      );
    case "TRANQUILIZER_RIFLE":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 11h14l4-1v2l-4-1M6 11l-2.5 5H6.5L8 11" strokeLinejoin="round" />
          <circle cx="11.5" cy="8.5" r="1.5" />
        </svg>
      );
    case "RUNIC_DAGGER":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M19 3L9 13l2 2L21 5l-2-2Z" strokeLinejoin="round" />
          <path d="M7 11l6 6M4 20l4-4" strokeLinecap="round" />
        </svg>
      );
    case "SHOCK_BATON":
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 20l5-5M9 15l9-9 2 2-9 9" strokeLinejoin="round" />
          <path d="M14 5l2-2M19 10l2-2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3l6 6-7 7H5v-6l7-7Z" strokeLinejoin="round" />
          <path d="M5 19h14" strokeLinecap="round" />
        </svg>
      );
  }
}

function WeaponAmmoMiniHud({
  weaponId,
  ammo,
  isKiritsugu,
  isKirei,
  isTokiomi,
  manaJewels,
}: {
  weaponId: WeaponItemId;
  ammo?: BottomActionHudProps["ammo"];
  isKiritsugu: boolean;
  isKirei: boolean;
  isTokiomi: boolean;
  manaJewels: number;
}) {
  const wDef = getWeaponDefinition(weaponId);
  const maxAmmo = wDef.maxAmmo ?? 0;
  const curAmmo = wDef.ammoKey ? (ammo?.[wDef.ammoKey] ?? 0) : 0;
  const isFirearm = Boolean(wDef.ammoKey && maxAmmo > 0);
  const isHeavy = wDef.ammoKey === "sniperAmmo";
  const isEmpty = isFirearm && curAmmo <= 0;
  const isLow = isFirearm && curAmmo > 0 && curAmmo <= Math.max(1, Math.ceil(maxAmmo * 0.25));

  const toneClasses = isEmpty
    ? "border-rose-500/60 bg-rose-950/55 text-rose-200"
    : isLow
      ? "border-amber-400/55 bg-amber-950/45 text-amber-200"
      : isFirearm
        ? "border-emerald-400/40 bg-[#0d1914]/90 text-emerald-200"
        : "border-[#c8aa6e]/35 bg-[#121722]/90 text-[#e7dcc0]";

  return (
    <div
      title={wDef.description}
      className={`flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-[10px] ${toneClasses}`}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <WeaponIcon weaponId={weaponId} />
        <span className="truncate font-bold tracking-wide">{wDef.name}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2 font-mono">
        {isFirearm ? (
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5" aria-label={`${curAmmo} of ${maxAmmo} rounds`}>
              {Array.from({ length: maxAmmo }, (_, idx) => {
                const loaded = idx < curAmmo;
                return (
                  <span
                    key={idx}
                    className={`inline-block rounded-t-sm transition-colors ${
                      isHeavy ? "h-3 w-1.5" : "h-2.5 w-1"
                    } ${
                      loaded
                        ? isLow
                          ? "bg-amber-300"
                          : isHeavy
                            ? "bg-amber-400"
                            : "bg-emerald-400"
                        : "bg-white/15"
                    }`}
                  />
                );
              })}
            </div>
            <span className={`font-bold ${isEmpty ? "text-rose-300" : isLow ? "text-amber-300" : "text-white"}`}>
              {isEmpty ? `EMPTY 0/${maxAmmo}` : `${curAmmo}/${maxAmmo}`}
            </span>
          </div>
        ) : (
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-[#d8ceb8]">
            MELEE · ∞
          </span>
        )}

        {isKiritsugu && ammo ? (
          <span className="border-l border-white/15 pl-2 text-[9px] font-semibold text-amber-300">
            OB {ammo.originBullets}/{ORIGIN_BULLETS_MAX} · C4 {ammo.c4Charges}/{C4_CHARGES_MAX}
          </span>
        ) : null}
        {isKirei && ammo ? (
          <span className="border-l border-white/15 pl-2 text-[9px] font-semibold text-sky-300">
            Keys {ammo.blackKeys ?? 0}/{BLACK_KEYS_MAX}
          </span>
        ) : null}
        {(isTokiomi || manaJewels > 0) ? (
          <span
            className={`border-l border-white/15 pl-2 text-[9px] font-semibold ${
              manaJewels > 0 ? "text-amber-300" : "text-rose-300"
            }`}
          >
            Jewels {manaJewels}
          </span>
        ) : null}
      </div>
    </div>
  );
}

interface HudStatBadge {
  abbr: string;
  value: string;
  state: "neutral" | "buff" | "debuff";
  title: string;
}

function HudStatStrip({ stats }: { stats: HudStatBadge[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1 pt-0.5">
      {stats.map((st) => {
        const toneClass =
          st.state === "buff"
            ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
            : st.state === "debuff"
              ? "border-rose-400/60 bg-rose-500/15 text-rose-200"
              : "border-[#c8aa6e]/20 bg-[#121622] text-[#c8c0ae]";
        return (
          <span
            key={st.abbr}
            title={st.title}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] leading-none transition ${toneClass}`}
          >
            <span className="text-[8px] font-semibold opacity-80">{st.abbr}</span>
            <span className="font-bold">{st.value}</span>
          </span>
        );
      })}
    </div>
  );
}

function getStatusTurns(
  statuses: ActiveStatus[] | undefined,
  kind: StatusEffectKind,
): number {
  return statuses?.find((s) => s.kind === kind && s.turnsRemaining > 0)?.turnsRemaining ?? 0;
}

function makeBasicSkillDef(owner: "MASTER" | "SERVANT"): SkillDefinition {
  if (owner === "MASTER") {
    return {
      slot: "SKILL_1",
      name: "Basic Strike",
      range: "1–3 tiles (Weapon)",
      area: "Single Target",
      damageText: "STR / AIM Scaling",
      cost: "0 Mana",
      cooldown: "0 turns",
      tags: ["phys"],
      description:
        "Standard firearm/melee strike scaling with Master STR/AIM vs Enemy END.",
    };
  }
  return {
    slot: "SKILL_1",
    name: "Servant Strike",
    range: "1–2 tiles",
    area: "Single Target",
    damageText: "STR / AGI Scaling",
    cost: "0 Mana",
    cooldown: "0 turns",
    tags: ["phys", "mag"],
    description:
      "Basic Servant weapon attack scaling with STR/AGI vs Target END. Inflicts Zone of Control.",
  };
}

function HudSkillSlot({
  skill,
  ownerLabel,
  hotkey,
  cooldownTurns = 0,
  isQueued = false,
  isTargeting = false,
  isLocked = false,
  isToggleOn = false,
  forcePassive = false,
  onClick,
}: {
  skill: SkillDefinition;
  ownerLabel: string;
  hotkey: string;
  cooldownTurns?: number;
  isQueued?: boolean;
  isTargeting?: boolean;
  isLocked?: boolean;
  isToggleOn?: boolean;
  forcePassive?: boolean;
  onClick?: () => void;
}) {
  const isNp = skill.slot === "NP";
  const isPassive = forcePassive || skill.slot === "PASSIVE";
  const isInactive = isPassive || cooldownTurns > 0 || isLocked || !onClick;

  return (
    <SkillTooltipTrigger skill={skill} ownerLabel={ownerLabel}>
      <button
        type="button"
        aria-disabled={isInactive}
        onClick={() => {
          if (!isInactive && onClick) {
            onClick();
          }
        }}
        className={`group relative flex h-12 w-12 flex-col items-center justify-center rounded-md border transition-transform ${
          isInactive && !isPassive && onClick
            ? "cursor-not-allowed opacity-55"
            : "hover:-translate-y-0.5"
        } ${
          isTargeting
            ? "border-amber-300 bg-amber-500/30 text-amber-100 ring-2 ring-amber-400"
            : isQueued
              ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 ring-2 ring-emerald-400/80"
              : isNp
                ? "border-[#facc15]/70 bg-gradient-to-b from-[#2b230d] to-[#171308] text-[#facc15]"
                : isPassive
                  ? "border-[#14b8a6]/55 bg-gradient-to-b from-[#102427] to-[#0a1517] text-[#5eead4]"
                  : "border-[#c8aa6e]/55 bg-gradient-to-b from-[#1a202d] to-[#0f131c] text-[#f4ecd8] hover:border-[#facc15]"
        }`}
      >
        <span className="font-fate-serif text-sm font-bold leading-none">{hotkey}</span>
        <span className="mt-1 max-w-[42px] truncate text-[8px] uppercase tracking-tight text-[#b3ac99]">
          {skill.name.split(" ")[0]}
        </span>
        {isToggleOn ? (
          <span className="absolute -right-1 -top-1 rounded bg-sky-500 px-1 text-[8px] font-bold text-slate-950">
            ON
          </span>
        ) : null}
        {cooldownTurns > 0 ? (
          <span className="absolute inset-0 flex items-center justify-center rounded-md bg-black/75 font-mono text-xs font-bold text-rose-300">
            {cooldownTurns}t
          </span>
        ) : isLocked ? (
          <span className="absolute -bottom-1 rounded bg-rose-700/90 px-1 text-[7px] font-bold uppercase text-white">
            Seal
          </span>
        ) : null}
      </button>
    </SkillTooltipTrigger>
  );
}

/**
 * Official Bottom-Center Split HUD matching the design layout:
 * Left cluster = Master HP/Mana/(Stamina) + Skills
 * Right cluster = Servant HP/Mana + Skills + Noble Phantasm
 */
export function BottomActionHud({
  selectedMasterId,
  selectedServantId,
  currentStamina,
  maxStamina,
  servantMaterialized = false,
  canToggleServant = false,
  onToggleServantMaterialize,
  hp,
  hpMax,
  mana,
  manaMax,
  shield = 0,
  volumenCooldownTurns = 0,
  servantHp,
  servantHpMax,
  servantMana,
  servantManaMax,
  servantShield = 0,
  invisibleAirActive = false,
  masterCooldowns = {},
  servantCooldowns = {},
  masterStatuses,
  servantStatuses,
  ammo,
  equippedWeapon = "STARTER_WEAPON",
  equippedMobility = "NONE",
  equippedMobilityTurnsRemaining = 0,
  consumables,
  tetherDistance = 0,
  queuedMasterSlot = null,
  queuedManaTransferAmount = null,
  queuedServantSlot = null,
  targetingActor = null,
  targetingSlot = null,
  activeControlActor = "MASTER",
  ownSpySwarm = null,
  onSelectControlActor,
  onSelectSkill,
  onSelectManaTransfer,
  combatInteractable = false,
  movementMode = "COMBAT",
  commandSeals = 3,
  onSelectCommandSeal,
}: BottomActionHudProps) {
  const [sealMenuOpen, setSealMenuOpen] = useState(false);
  const [manaTransferMenuOpen, setManaTransferMenuOpen] = useState(false);
  const [manaTransferAmount, setManaTransferAmount] = useState(STANDARD_MANA_TRANSFER_MAX);
  const master =
    FATE_ZERO_MASTERS.find((m) => m.id === selectedMasterId) ?? FATE_ZERO_MASTERS[0];
  const servant =
    FATE_ZERO_SERVANTS.find((s) => s.id === selectedServantId) ?? FATE_ZERO_SERVANTS[0];

  const baseMasterDerived = useMemo(
    () => computeMasterDerived(master.stats, master.passiveFlags),
    [master],
  );
  const masterGandrTurns = getStatusTurns(masterStatuses, "GANDR_CURSE");
  const effectiveMasterStats = useMemo(
    () => getEffectiveMasterStats(master.stats, masterStatuses ?? []),
    [master.stats, masterStatuses],
  );
  const masterDerived = useMemo(
    () => computeMasterDerived(effectiveMasterStats, master.passiveFlags),
    [effectiveMasterStats, master.passiveFlags],
  );
  const overdriveTurns = getStatusTurns(servantStatuses, "COMMAND_SEAL_OVERDRIVE");
  const servantGandrTurns = getStatusTurns(servantStatuses, "GANDR_CURSE");
  const bloodSacrificeTurns = getStatusTurns(servantStatuses, "BLOOD_SACRIFICE");
  const servantLoveSpotTurns = getStatusTurns(servantStatuses, "LOVE_SPOT");
  const servantCursedWoundTurns = getStatusTurns(servantStatuses, "CURSED_WOUND");
  const servantTwinSpearTurns = getStatusTurns(servantStatuses, "TWIN_SPEAR_WOUND");
  const effectiveServantStats = useMemo(
    () =>
      getEffectiveServantStats(
        servant.stats,
        overdriveTurns > 0,
        servantGandrTurns > 0,
        bloodSacrificeTurns > 0,
        servantLoveSpotTurns > 0,
      ),
    [servant.stats, overdriveTurns, servantGandrTurns, bloodSacrificeTurns, servantLoveSpotTurns],
  );
  const servantDerived = useMemo(
    () => computeServantDerived(effectiveServantStats, servant),
    [effectiveServantStats, servant],
  );
  const baseServantDerived = useMemo(
    () => computeServantDerived(servant.stats, servant),
    [servant],
  );

  const basicMasterSkill = useMemo(() => makeBasicSkillDef("MASTER"), []);
  const basicServantSkill = useMemo(() => makeBasicSkillDef("SERVANT"), []);

  const masterSkills: Array<{ skill: SkillDefinition; key: string; slot?: ActionSlot }> = [
    { skill: master.passive, key: "P" },
    { skill: basicMasterSkill, key: "Q", slot: "BASIC" },
    { skill: master.skills[0], key: "1", slot: "SKILL_1" },
    { skill: master.skills[1], key: "2", slot: "SKILL_2" },
    { skill: master.skills[2], key: "3", slot: "SKILL_3" },
    { skill: master.skills[3], key: "4", slot: "SKILL_4" },
  ];

  const servantSkills: Array<{ skill: SkillDefinition; key: string; slot?: ActionSlot }> = [
    { skill: servant.passive, key: "P" },
    { skill: basicServantSkill, key: "Q", slot: "BASIC" },
    { skill: servant.skills[0], key: "1", slot: "SKILL_1" },
    { skill: servant.skills[1], key: "2", slot: "SKILL_2" },
    { skill: servant.skills[2], key: "3", slot: "SKILL_3" },
    { skill: servant.skills[3], key: "4", slot: "SKILL_4" },
    { skill: servant.noblePhantasm, key: "NP", slot: "NP" },
  ];

  const effMasterHpMax = hpMax ?? masterDerived.hpMax;
  const effMasterHp = Math.max(0, Math.min(effMasterHpMax, hp ?? effMasterHpMax));
  const masterHpPct = Math.round((effMasterHp / Math.max(1, effMasterHpMax)) * 100);

  const effMasterManaMax = manaMax ?? masterDerived.manaMax;
  const effMasterMana = Math.max(0, Math.min(effMasterManaMax, mana ?? effMasterManaMax));
  const masterManaPct = Math.round((effMasterMana / Math.max(1, effMasterManaMax)) * 100);

  const effServantHpMax = servantHpMax ?? servantDerived.hpMax;
  const effServantHp = Math.max(0, Math.min(effServantHpMax, servantHp ?? effServantHpMax));
  const servantHpPct = Math.round((effServantHp / Math.max(1, effServantHpMax)) * 100);

  const effServantManaMax = servantManaMax ?? servantDerived.manaMax;
  const effServantMana = Math.max(
    0,
    Math.min(effServantManaMax, servantMana ?? effServantManaMax),
  );
  const servantManaPct = Math.round((effServantMana / Math.max(1, effServantManaMax)) * 100);

  const effectiveMaxStamina = maxStamina ?? masterDerived.staminaMax;
  const effectiveStamina = Math.max(
    0,
    Math.min(effectiveMaxStamina, currentStamina ?? effectiveMaxStamina),
  );
  const staminaPct = Math.round((effectiveStamina / Math.max(1, effectiveMaxStamina)) * 100);

  const isArtoria = servant.id === "artoria";
  const isKiritsugu = master.id === "kiritsugu";
  const isKirei = master.id === "kirei";
  const isTokiomi = master.id === "tokiomi";
  const isKayneth = master.id === "kayneth";
  const isKariya = master.id === "kariya";
  const isRyuunosuke = master.id === "ryuunosuke";
  const mastersDomainTurns = getStatusTurns(masterStatuses, "MASTERS_DOMAIN");
  const masterParasiteTurns = getStatusTurns(masterStatuses, "SILENT_PARASITE");
  const masterPlagueRevealedTurns = getStatusTurns(masterStatuses, "REVEALED");
  const servantParasiteTurns = getStatusTurns(servantStatuses, "SILENT_PARASITE");
  const servantPlagueRevealedTurns = getStatusTurns(servantStatuses, "REVEALED");
  const effectiveMasterTransferBudget = isKariya
    ? getKariyaCrestWormsMaxMana(effMasterMana, effMasterHp, CREST_WORMS_MANA_TRANSFER_HP_MULT)
    : effMasterMana;
  const manaJewelCount =
    consumables?.find((c) => c.itemId === "MANA_JEWEL")?.quantity ?? 0;
  const masterSilencedTurns = getStatusTurns(masterStatuses, "SILENCED");
  const masterRootedTurns = getStatusTurns(masterStatuses, "ROOTED");
  const sadisticRootImmune = getStatusTurns(masterStatuses, "SADISTIC_ROOT_IMMUNE") > 0;
  const sadisticAdrenalineTurns = getStatusTurns(masterStatuses, "SADISTIC_ADRENALINE");
  const masterBleedingTurns = getStatusTurns(masterStatuses, "BLEEDING");
  const servantBleedingTurns = getStatusTurns(servantStatuses, "BLEEDING");
  const masterCursedWoundTurns = getStatusTurns(masterStatuses, "CURSED_WOUND");
  const masterLoveSpotTurns = getStatusTurns(masterStatuses, "LOVE_SPOT");
  const masterTwinSpearTurns = getStatusTurns(masterStatuses, "TWIN_SPEAR_WOUND");
  const timeAlterActive = getStatusTurns(masterStatuses, "TIME_ALTER") > 0;
  const sniperPerchActive = getStatusTurns(masterStatuses, "SNIPER_PERCH") > 0;
  const calculatedRetreatActive = getStatusTurns(masterStatuses, "CALCULATED_RETREAT") > 0;
  const churchBlessingTurns = getStatusTurns(masterStatuses, "CHURCH_BLESSING");
  const kireiChurchDiscountTurns = getStatusTurns(masterStatuses, "KIREI_CHURCH_DISCOUNT");
  const sealBrokenTurns = getStatusTurns(masterStatuses, "SEAL_BROKEN");
  const masterBarrierTurns = getStatusTurns(masterStatuses, "ELEGANT_BARRIER");
  const adrenalineTurns = getStatusTurns(masterStatuses, "ADRENALINE_RUSH");
  const sportsBoostTurns = getStatusTurns(masterStatuses, "SPORTS_BOOST");
  const aegisTurns = getStatusTurns(masterStatuses, "AEGIS_WARD");
  const cloakTurns = getStatusTurns(masterStatuses, "OPTICAL_CLOAK");
  const thermalTurns = getStatusTurns(masterStatuses, "THERMAL_VISION");
  const blindedTurns = getStatusTurns(masterStatuses, "BLINDED");
  const poisonedTurns = getStatusTurns(masterStatuses, "POISONED");
  const equippedWeaponDef = getWeaponDefinition(equippedWeapon);
  const equippedMobilityDef = getMobilityGearDefinition(equippedMobility);
  const mobilityMoveBonus = getMobilityGearMoveBonus(equippedMobility, movementMode);
  const servantSilencedTurns = getStatusTurns(servantStatuses, "SILENCED");
  const servantRootedTurns = getStatusTurns(servantStatuses, "ROOTED");
  const servantBarrierTurns = getStatusTurns(servantStatuses, "ELEGANT_BARRIER");
  const aristocratFlowRangeActive =
    getStatusTurns(servantStatuses, "ARISTOCRAT_FLOW_RANGE") > 0;
  const manaBurstActive = getStatusTurns(servantStatuses, "MANA_BURST") > 0;
  const goldenArmorActive = getStatusTurns(servantStatuses, "GOLDEN_ARMOR") > 0;
  const tacticalPlanActive = getStatusTurns(servantStatuses, "TACTICAL_PLAN") > 0;
  const instinctActive = getStatusTurns(servantStatuses, "INSTINCT") > 0;

  const baseMasterMov =
    movementMode === "EXPLORATION" ? masterDerived.explorationMov : masterDerived.mov;
  const effMasterMov =
    masterRootedTurns > 0 && !sadisticRootImmune
      ? 0
      : baseMasterMov +
        (timeAlterActive ? 5 : 0) +
        (calculatedRetreatActive ? 2 : 0) +
        (adrenalineTurns > 0 ? 3 : 0) +
        (sadisticAdrenalineTurns > 0 ? 3 : 0) +
        (sportsBoostTurns > 0 ? 2 : 0) +
        mobilityMoveBonus;
  const effMasterHit =
    masterDerived.hitRanged +
    (sniperPerchActive ? 15 : 0) +
    (thermalTurns > 0 ? 15 : 0) -
    (blindedTurns > 0 ? 30 : 0);

  const masterStatStrip: HudStatBadge[] = [
    { abbr: "STR", value: String(effectiveMasterStats.str), state: "neutral", title: `Strength ${effectiveMasterStats.str}` },
    { abbr: "END", value: String(effectiveMasterStats.end), state: "neutral", title: `Endurance ${effectiveMasterStats.end}` },
    {
      abbr: "AGI",
      value: String(effectiveMasterStats.agi),
      state: masterGandrTurns > 0 || masterLoveSpotTurns > 0 ? "debuff" : "neutral",
      title: `Agility ${effectiveMasterStats.agi}${masterGandrTurns > 0 ? " (Gandr -15%)" : ""}${masterLoveSpotTurns > 0 ? " (Love Spot -15%)" : ""}`,
    },
    { abbr: "INT", value: String(effectiveMasterStats.int), state: "neutral", title: `Intelligence ${effectiveMasterStats.int}` },
    {
      abbr: "MC",
      value: String(effectiveMasterStats.mc),
      state: masterSilencedTurns > 0 ? "debuff" : "neutral",
      title:
        masterSilencedTurns > 0
          ? `Magic Circuit ${effectiveMasterStats.mc} (SILENCED ${masterSilencedTurns}t)`
          : `Magic Circuit ${effectiveMasterStats.mc}`,
    },
    {
      abbr: "AIM",
      value: String(effectiveMasterStats.aim),
      state:
        masterGandrTurns > 0 || masterLoveSpotTurns > 0
          ? "debuff"
          : sniperPerchActive
            ? "buff"
            : "neutral",
      title: `Aim ${effectiveMasterStats.aim}${masterGandrTurns > 0 ? " (Gandr -10%)" : ""}${masterLoveSpotTurns > 0 ? " (Love Spot -15%)" : ""}${sniperPerchActive ? " (Sniper Perch +15% Hit)" : ""}`,
    },
    {
      abbr: "MOV",
      value: String(effMasterMov),
      state:
        masterRootedTurns > 0
          ? "debuff"
          : effMasterMov > baseMasterMov
            ? "buff"
            : effMasterMov < (movementMode === "EXPLORATION" ? baseMasterDerived.explorationMov : baseMasterDerived.mov)
              ? "debuff"
              : "neutral",
      title: `Movement ${effMasterMov}t (${movementMode}, base ${movementMode === "EXPLORATION" ? baseMasterDerived.explorationMov : baseMasterDerived.mov}t)`,
    },
    {
      abbr: "HIT",
      value: `${effMasterHit}%`,
      state:
        masterGandrTurns > 0 || blindedTurns > 0
          ? "debuff"
          : sniperPerchActive || thermalTurns > 0
            ? "buff"
            : "neutral",
      title: `Melee ${masterDerived.hitMelee}% · Ranged ${effMasterHit}%${sniperPerchActive ? " (+15% Perch)" : ""}${masterGandrTurns > 0 ? " (Gandr)" : ""}`,
    },
    {
      abbr: "DDG",
      value: `${masterDerived.dodge}%`,
      state: masterGandrTurns > 0 || masterLoveSpotTurns > 0 ? "debuff" : "neutral",
      title: `Dodge ${masterDerived.dodge}%`,
    },
    {
      abbr: "DR",
      value: `${Math.round(masterDerived.endDamageReduction)}%`,
      state: "neutral",
      title: `END Damage Reduction ${masterDerived.endDamageReduction}%`,
    },
  ];

  const overdriveActive = overdriveTurns > 0;
  const baseServantMov =
    movementMode === "EXPLORATION" ? servantDerived.explorationMov : servantDerived.mov;
  const effServantMov =
    servantRootedTurns > 0 ? 0 : baseServantMov + (tacticalPlanActive ? 2 : 0);
  const baseServantHit =
    servant.range <= 2 ? baseServantDerived.hitMelee : baseServantDerived.hitRanged;
  const overdriveHitBase =
    servant.range <= 2 ? servantDerived.hitMelee : servantDerived.hitRanged;
  const effServantHit =
    overdriveHitBase + (isArtoria && invisibleAirActive ? 5 : 0) + (tacticalPlanActive ? 10 : 0);
  const effServantDodge =
    servantDerived.dodge +
    (isArtoria && invisibleAirActive ? 5 : 0) +
    (tacticalPlanActive ? 10 : 0) +
    (instinctActive ? 25 : 0);
  const baseServantDr = Math.round(baseServantDerived.endDamageReduction);
  const effServantDr = Math.round(servantDerived.endDamageReduction) + (goldenArmorActive ? 35 : 0);

  const servantStatStrip: HudStatBadge[] = [
    {
      abbr: "STR",
      value: String(effectiveServantStats.str),
      state: overdriveActive || bloodSacrificeTurns > 0 ? "buff" : "neutral",
      title: `Strength ${effectiveServantStats.str}${overdriveActive ? " (+30% Overdrive)" : ""}${bloodSacrificeTurns > 0 ? " (+15% Blood Sacrifice)" : ""}`,
    },
    {
      abbr: "END",
      value: String(effectiveServantStats.end),
      state: overdriveActive ? "buff" : "neutral",
      title: `Endurance ${effectiveServantStats.end}${overdriveActive ? " (+30% Command Seal Overdrive)" : ""}`,
    },
    {
      abbr: "AGI",
      value: String(effectiveServantStats.agi),
      state:
        servantGandrTurns > 0 || servantLoveSpotTurns > 0
          ? "debuff"
          : overdriveActive || bloodSacrificeTurns > 0
            ? "buff"
            : "neutral",
      title: `Agility ${effectiveServantStats.agi}${overdriveActive ? " (+30% Overdrive)" : ""}${bloodSacrificeTurns > 0 ? " (+15% Blood Sacrifice)" : ""}${servantGandrTurns > 0 ? " (Gandr -15%)" : ""}${servantLoveSpotTurns > 0 ? " (Love Spot -15%)" : ""}`,
    },
    {
      abbr: "MAN",
      value: String(effectiveServantStats.mana),
      state: servantSilencedTurns > 0 ? "debuff" : overdriveActive ? "buff" : "neutral",
      title: `Mana ${effectiveServantStats.mana}${overdriveActive ? " (+30% Command Seal Overdrive)" : ""}`,
    },
    {
      abbr: "LCK",
      value: String(effectiveServantStats.lck),
      state: overdriveActive ? "buff" : "neutral",
      title: `Luck ${effectiveServantStats.lck}${overdriveActive ? " (+30% Command Seal Overdrive)" : ""}`,
    },
    {
      abbr: "AIM",
      value: String(effectiveServantStats.aim),
      state:
        servantGandrTurns > 0 || servantLoveSpotTurns > 0
          ? "debuff"
          : overdriveActive
            ? "buff"
            : "neutral",
      title: `Aim ${effectiveServantStats.aim}${overdriveActive ? " (+30% Overdrive)" : ""}${servantGandrTurns > 0 ? " (Gandr -10%)" : ""}${servantLoveSpotTurns > 0 ? " (Love Spot -15%)" : ""}`,
    },
    {
      abbr: "MOV",
      value: String(effServantMov),
      state:
        servantRootedTurns > 0
          ? "debuff"
          : effServantMov > baseServantMov
            ? "buff"
            : effServantMov < (movementMode === "EXPLORATION" ? baseServantDerived.explorationMov : baseServantDerived.mov)
              ? "debuff"
              : "neutral",
      title: `Movement ${effServantMov}t (${movementMode}, base ${baseServantMov}t)`,
    },
    {
      abbr: "HIT",
      value: `${effServantHit}%`,
      state: effServantHit > baseServantHit ? "buff" : effServantHit < baseServantHit ? "debuff" : "neutral",
      title: `Base Hit ${baseServantHit}% → Effective ${effServantHit}%`,
    },
    {
      abbr: "DDG",
      value: `${effServantDodge}%`,
      state:
        effServantDodge > baseServantDerived.dodge
          ? "buff"
          : effServantDodge < baseServantDerived.dodge
            ? "debuff"
            : "neutral",
      title: `Base Dodge ${baseServantDerived.dodge}% → Effective ${effServantDodge}%`,
    },
    {
      abbr: "DR",
      value: `${effServantDr}%`,
      state: effServantDr > baseServantDr ? "buff" : "neutral",
      title: `Damage Reduction ${servantDerived.endDamageReduction}% END${goldenArmorActive ? " + 35% Golden Armor" : ""}${overdriveActive ? " + Overdrive" : ""}`,
    },
    ...(manaBurstActive
      ? [
          {
            abbr: "DMG",
            value: "+45%",
            state: "buff" as const,
            title: "Mana Burst active: +45% next melee damage",
          },
        ]
      : []),
  ];

  return (
    <div className="pointer-events-auto flex flex-wrap items-end justify-center gap-4 rounded-xl border border-[#c8aa6e]/35 bg-[#0b0e14]/90 px-4 py-2.5 shadow-2xl backdrop-blur">
      {/* Left Cluster: Weapon/Ammo Mini-HUD + Master HP, Mana, Stamina + Master Skills */}
      <div
        className={`flex flex-col gap-1.5 rounded-lg p-1.5 transition ${
          servantMaterialized && activeControlActor === "MASTER"
            ? "ring-1 ring-[#facc15]/60 bg-[#facc15]/[0.03]"
            : ""
        }`}
      >
        <WeaponAmmoMiniHud
          weaponId={equippedWeapon}
          ammo={ammo}
          isKiritsugu={isKiritsugu}
          isKirei={isKirei}
          isTokiomi={isTokiomi}
          manaJewels={manaJewelCount}
        />
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#c8aa6e]">
          <div className="flex items-center gap-1.5">
            <span>Master · {master.title}</span>
            {shield > 0 ? (
              <span className="rounded bg-cyan-500/25 px-1 font-mono text-[9px] text-cyan-200">
                +{shield} SHD
              </span>
            ) : null}
            {masterSilencedTurns > 0 ? (
              <span className="rounded bg-rose-500/25 px-1 text-[8px] text-rose-200">
                SILENCE {masterSilencedTurns}t
              </span>
            ) : null}
            {masterRootedTurns > 0 ? (
              <span className="rounded bg-amber-500/25 px-1 text-[8px] text-amber-200">
                ROOT {masterRootedTurns}t
              </span>
            ) : null}
            {timeAlterActive ? (
              <span className="rounded bg-emerald-500/25 px-1 text-[8px] text-emerald-200">
                +5 MOV
              </span>
            ) : null}
            {sniperPerchActive ? (
              <span className="rounded bg-amber-400/25 px-1 text-[8px] text-amber-200">
                PERCH
              </span>
            ) : null}
            {calculatedRetreatActive ? (
              <span className="rounded bg-cyan-500/25 px-1 text-[8px] text-cyan-200">
                RETREAT +2
              </span>
            ) : null}
            {churchBlessingTurns > 0 ? (
              <span
                title={`Church Protective Blessing active: +10% Master Damage Resistance (${churchBlessingTurns} turn(s) remaining)`}
                className="rounded border border-sky-400/50 bg-sky-500/20 px-1.5 text-[8px] font-bold text-sky-200"
              >
                ✝ BLESSING -10% ({churchBlessingTurns}t)
              </span>
            ) : null}
            {kireiChurchDiscountTurns > 0 ? (
              <span
                title={`Kirei Church Blessing discount: -30% Church service costs (${kireiChurchDiscountTurns} turn(s) remaining)`}
                className="rounded border border-amber-400/50 bg-amber-500/20 px-1.5 text-[8px] font-bold text-amber-200"
              >
                CHURCH -30% ({kireiChurchDiscountTurns}t)
              </span>
            ) : null}
            {sealBrokenTurns > 0 ? (
              <span
                title={`Seal Broken: Master → Servant Mana transfer halved (${sealBrokenTurns} turn(s) remaining)`}
                className="rounded border border-rose-500/60 bg-rose-500/25 px-1.5 text-[8px] font-bold text-rose-200"
              >
                SEAL BROKEN -50% XFER ({sealBrokenTurns}t)
              </span>
            ) : null}
            {masterGandrTurns > 0 ? (
              <span
                title={`Gandr Curse: -15% AGI, -10% AIM (${masterGandrTurns} turn(s) remaining)`}
                className="rounded border border-purple-500/60 bg-purple-500/25 px-1.5 text-[8px] font-bold text-purple-200"
              >
                GANDR ({masterGandrTurns}t)
              </span>
            ) : null}
            {isKayneth ? (
              <span
                title={
                  volumenCooldownTurns <= 0
                    ? "Volumen Hydrargyrum ready: automatically blocks up to 130 dmg on next hit"
                    : `Volumen Hydrargyrum recharging (${volumenCooldownTurns} turn(s) remaining)`
                }
                className={`rounded border px-1.5 text-[8px] font-bold ${
                  volumenCooldownTurns <= 0
                    ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                    : "border-white/20 bg-white/5 text-[#9ba3b4]"
                }`}
              >
                {volumenCooldownTurns <= 0 ? "VOLUMEN READY (130)" : `VOLUMEN CD (${volumenCooldownTurns}t)`}
              </span>
            ) : null}
            {isKariya ? (
              <span
                title={`Crest Worms: skills pay 1 HP = 1.5 Mana, Mana Transfer costs 2x HP (leaving min 1 HP; reserve ${Math.floor(Math.max(0, effMasterHp - 1) * CREST_WORMS_MANA_PER_HP)}M) · +9.5 HP/t out of combat`}
                className="rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 text-[8px] font-bold text-emerald-200"
              >
                CREST WORMS (1HP=1.5M)
              </span>
            ) : null}
            {isRyuunosuke ? (
              <span
                title="Profane Mind: Zero Magic Circuits render you immune to magical sensors (Mercury Sensors) and cut rival Master Notebook progress by 60% when observed near active NPCs"
                className="rounded border border-rose-400/50 bg-rose-500/20 px-1.5 text-[8px] font-bold text-rose-200"
              >
                PROFANE MIND
              </span>
            ) : null}
            {sadisticAdrenalineTurns > 0 ? (
              <span
                title={`Sadistic Adrenaline: +3 MOV while marked target is in LOS or within 1 grace turn (${sadisticAdrenalineTurns} turn(s) remaining)`}
                className="rounded border border-rose-400/60 bg-rose-500/25 px-1 text-[8px] font-bold text-rose-200"
              >
                SADISTIC +3 MOV ({sadisticAdrenalineTurns}t)
              </span>
            ) : null}
            {masterParasiteTurns > 0 ? (
              <span
                title={`Silent Parasite: taking Magical DoT & draining 25 Mana/t (${masterParasiteTurns} turn(s) remaining)`}
                className="rounded border border-lime-500/60 bg-lime-950/50 px-1.5 text-[8px] font-bold text-lime-200"
              >
                PARASITE ({masterParasiteTurns}t)
              </span>
            ) : null}
            {masterPlagueRevealedTurns > 0 ? (
              <span
                title={`Insect Plague Revealed: position exposed through Fog of Knowledge (${masterPlagueRevealedTurns} turn(s) remaining)`}
                className="rounded border border-emerald-400/60 bg-emerald-950/50 px-1.5 text-[8px] font-bold text-emerald-200"
              >
                REVEALED ({masterPlagueRevealedTurns}t)
              </span>
            ) : null}
            {mastersDomainTurns > 0 ? (
              <span
                title={`Master's Domain active: +3 Vision around base (${mastersDomainTurns} turn(s) remaining)`}
                className="rounded border border-sky-400/60 bg-sky-500/25 px-1.5 text-[8px] font-bold text-sky-200"
              >
                DOMAIN +3 VIS ({mastersDomainTurns}t)
              </span>
            ) : null}
            {masterBarrierTurns > 0 ? (
              <span
                title={`Elegant Barrier active (${masterBarrierTurns} turn(s) remaining)`}
                className="rounded border border-cyan-400/50 bg-cyan-500/20 px-1 text-[8px] font-bold text-cyan-200"
              >
                BARRIER ({masterBarrierTurns}t)
              </span>
            ) : null}
            {aegisTurns > 0 ? (
              <span
                title={`Mystic Aegis Charm: +25% Master Damage Resistance (${aegisTurns}t remaining)`}
                className="rounded border border-indigo-400/50 bg-indigo-500/20 px-1 text-[8px] font-bold text-indigo-200"
              >
                AEGIS -25% ({aegisTurns}t)
              </span>
            ) : null}
            {adrenalineTurns > 0 ? (
              <span className="rounded bg-lime-500/25 px-1 text-[8px] text-lime-200">
                ADR +3 MOV ({adrenalineTurns}t)
              </span>
            ) : null}
            {sportsBoostTurns > 0 ? (
              <span className="rounded bg-emerald-500/25 px-1 text-[8px] text-emerald-200">
                ENERGY +2 MOV ({sportsBoostTurns}t)
              </span>
            ) : null}
            {equippedMobility !== "NONE" ? (
              <span
                title={equippedMobilityDef.description}
                className="rounded border border-sky-400/50 bg-sky-500/20 px-1 text-[8px] font-bold text-sky-200"
              >
                {equippedMobilityDef.name} (+{mobilityMoveBonus} MOV
                {equippedMobilityTurnsRemaining > 0
                  ? ` · ${equippedMobilityTurnsRemaining}t`
                  : ""}
                )
              </span>
            ) : null}
            {cloakTurns > 0 ? (
              <span className="rounded bg-teal-500/25 px-1 text-[8px] text-teal-200">
                CLOAK ({cloakTurns}t)
              </span>
            ) : null}
            {thermalTurns > 0 ? (
              <span className="rounded bg-amber-500/25 px-1 text-[8px] text-amber-200">
                THERMAL +15% ({thermalTurns}t)
              </span>
            ) : null}
            {blindedTurns > 0 ? (
              <span className="rounded bg-rose-500/30 px-1 text-[8px] text-rose-200">
                BLINDED -30% ({blindedTurns}t)
              </span>
            ) : null}
            {poisonedTurns > 0 ? (
              <span className="rounded bg-emerald-500/30 px-1 text-[8px] text-emerald-200">
                POISON 20/t ({poisonedTurns}t)
              </span>
            ) : null}
            {masterBleedingTurns > 0 ? (
              <span
                title={`Macabre Ambush Bleed: taking 15 Physical HP damage/turn (${masterBleedingTurns}t remaining)`}
                className="rounded border border-red-500/60 bg-red-950/60 px-1 text-[8px] font-bold text-red-200"
              >
                BLEED 15/t ({masterBleedingTurns}t)
              </span>
            ) : null}
            {masterCursedWoundTurns > 0 ? (
              <span
                title={`Gáe Buidhe Cursed Wound: all HP healing blocked (${masterCursedWoundTurns}t remaining)`}
                className="rounded border border-amber-500/60 bg-amber-950/60 px-1 text-[8px] font-bold text-amber-200"
              >
                CURSED WOUND ({masterCursedWoundTurns}t)
              </span>
            ) : null}
            {masterLoveSpotTurns > 0 ? (
              <span
                title={`Love Spot: -15% AGI & AIM (${masterLoveSpotTurns}t remaining)`}
                className="rounded border border-pink-500/60 bg-pink-950/60 px-1 text-[8px] font-bold text-pink-200"
              >
                LOVE SPOT -15% ({masterLoveSpotTurns}t)
              </span>
            ) : null}
            {masterTwinSpearTurns > 0 ? (
              <span
                title="Twin Spear Wound: Max HP cut by 15% until Dawn"
                className="rounded border border-red-400/60 bg-red-950/60 px-1 text-[8px] font-bold text-red-200"
              >
                MAX HP -15%
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2 font-mono text-[#9ba3b4]">
            <span>
              Stamina {effectiveStamina}/{effectiveMaxStamina}
            </span>
          </div>
        </div>

        {/* HP Bar (Green) */}
        <div className="relative h-3.5 w-full overflow-hidden rounded border border-emerald-500/40 bg-[#0d1912]">
          <div
            className="h-full bg-gradient-to-r from-emerald-600 to-emerald-500 transition-all duration-200"
            style={{ width: `${masterHpPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-bold text-white drop-shadow">
            HP {effMasterHp} / {effMasterHpMax}
          </span>
        </div>

        {/* Mana Bar (Blue) */}
        <div className="relative h-3 w-full overflow-hidden rounded border border-sky-500/40 bg-[#0d1521]">
          <div
            className="h-full bg-gradient-to-r from-blue-600 to-sky-500 transition-all duration-200"
            style={{ width: `${masterManaPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-bold text-white drop-shadow">
            Mana {effMasterMana} / {effMasterManaMax}
          </span>
        </div>

        {/* Slim Stamina Strip (Amber) */}
        <div className="h-1.5 w-full overflow-hidden rounded bg-[#1f180b]">
          <div
            className="h-full bg-amber-500/90 transition-all duration-200"
            style={{ width: `${staminaPct}%` }}
          />
        </div>

        <HudStatStrip stats={masterStatStrip} />

        {/* Master Skill Icons */}
        <div className="flex gap-1.5 pt-0.5">
          {masterSkills.map(({ skill, key, slot }) => {
            const isKaynethPassiveSlot = Boolean(isKayneth && slot === "SKILL_3");
            const cd = slot ? (masterCooldowns[slot] ?? 0) : 0;
            const locked =
              !isKaynethPassiveSlot &&
              (Boolean(
                slot &&
                  slot !== "BASIC" &&
                  masterSilencedTurns > 0 &&
                  !(isKirei && slot === "SKILL_3"),
              ) ||
                Boolean(
                  slot === "BASIC" &&
                    equippedWeaponDef.ammoKey &&
                    (ammo?.[equippedWeaponDef.ammoKey] ?? 0) <= 0,
                ) ||
                Boolean(
                  isKiritsugu &&
                    ((slot === "SKILL_2" && (ammo?.originBullets ?? 0) <= 0) ||
                      (slot === "SKILL_3" && (ammo?.c4Charges ?? 0) <= 0)),
                ) ||
                Boolean(isKirei && slot === "SKILL_1" && (ammo?.blackKeys ?? 0) <= 0) ||
                Boolean(isTokiomi && slot === "SKILL_2" && manaJewelCount <= 0));
            return (
              <HudSkillSlot
                key={`${key}-${skill.slot}`}
                skill={skill}
                ownerLabel={master.title}
                hotkey={key}
                cooldownTurns={cd}
                isQueued={Boolean(!isKaynethPassiveSlot && slot && queuedMasterSlot === slot)}
                isTargeting={Boolean(
                  !isKaynethPassiveSlot &&
                    slot &&
                    targetingActor === "MASTER" &&
                    targetingSlot === slot,
                )}
                isLocked={locked}
                forcePassive={isKaynethPassiveSlot}
                onClick={
                  combatInteractable && slot && !isKaynethPassiveSlot && onSelectSkill
                    ? () => onSelectSkill("MASTER", slot)
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>

      {/* Center Divider, Command Seals & Actor Control Selector */}
      <div className="relative flex flex-col items-center justify-between gap-1.5 self-stretch">
        {combatInteractable && onSelectCommandSeal ? (
          <div className="relative flex flex-col items-center">
            {sealMenuOpen ? (
              <div className="absolute bottom-full z-40 mb-2 flex w-60 flex-col gap-1 rounded-lg border border-rose-400/70 bg-[#140a10]/95 p-2 text-left shadow-2xl backdrop-blur">
                <div className="flex items-center justify-between border-b border-white/10 pb-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                  <span>Command Seals ({commandSeals})</span>
                  <button
                    type="button"
                    onClick={() => setSealMenuOpen(false)}
                    className="text-[#9ba3b4] hover:text-white"
                  >
                    ✕
                  </button>
                </div>
                {[
                  {
                    slot: "COMMAND_SEAL_RECHARGE" as const,
                    label: "1. Emergency Recharge",
                    desc: "+50% Servant Max Mana (Phase 1)",
                  },
                  {
                    slot: "COMMAND_SEAL_TELEPORT" as const,
                    label: "2. Tactical Teleport",
                    desc: "Teleport Master + Servant 10t (Phase 1)",
                  },
                  {
                    slot: "COMMAND_SEAL_OVERDRIVE" as const,
                    label: "3. Power Overdrive",
                    desc: "+30% All Servant Stats 3t (Phase 1)",
                  },
                ].map((opt) => {
                  const isQ = queuedMasterSlot === opt.slot;
                  const isT = targetingActor === "MASTER" && targetingSlot === opt.slot;
                  return (
                    <button
                      key={opt.slot}
                      type="button"
                      disabled={commandSeals <= 0 && !isQ}
                      onClick={() => {
                        onSelectCommandSeal(opt.slot);
                        setSealMenuOpen(false);
                      }}
                      className={`rounded border px-2 py-1 text-left transition ${
                        isQ
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                          : isT
                            ? "border-amber-300 bg-amber-500/25 text-amber-100"
                            : commandSeals > 0
                              ? "border-rose-400/40 bg-rose-950/40 text-rose-100 hover:bg-rose-900/50"
                              : "cursor-not-allowed border-white/10 bg-black/40 text-[#64748b]"
                      }`}
                    >
                      <div className="text-[11px] font-bold">{opt.label}</div>
                      <div className="text-[9px] opacity-80">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setSealMenuOpen((v) => !v)}
              title="Command Seals (Consumes turn primary action in Phase 1)"
              className={`flex flex-col items-center rounded border px-2 py-1 font-mono text-[9px] font-bold transition ${
                queuedMasterSlot === "COMMAND_SEAL_RECHARGE" ||
                queuedMasterSlot === "COMMAND_SEAL_TELEPORT" ||
                queuedMasterSlot === "COMMAND_SEAL_OVERDRIVE"
                  ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                  : targetingActor === "MASTER" &&
                      targetingSlot === "COMMAND_SEAL_TELEPORT"
                    ? "border-amber-300 bg-amber-500/25 text-amber-100"
                    : commandSeals > 0
                      ? "border-rose-400/75 bg-rose-950/60 text-rose-200 hover:bg-rose-900/60"
                      : "border-white/15 bg-black/40 text-[#64748b]"
              }`}
            >
              <span>SEALS</span>
              <span className="mt-0.5 flex items-center gap-0.5">
                {Array.from({ length: Math.max(3, commandSeals) }).map((_, i) => (
                  <span
                    key={i}
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      i < commandSeals ? "bg-rose-400" : "bg-white/15"
                    }`}
                  />
                ))}
              </span>
            </button>
          </div>
        ) : (
          <div className="hidden w-px flex-1 bg-[#c8aa6e]/25 sm:block" />
        )}
        {combatInteractable && onSelectManaTransfer ? (
          <div className="relative flex flex-col items-center">
            {manaTransferMenuOpen ? (
              (() => {
                const transferMult = getMasterManaTransferMultiplier(masterStatuses ?? []);
                const maxAvail = Math.max(
                  STANDARD_MANA_TRANSFER_MIN,
                  Math.min(STANDARD_MANA_TRANSFER_MAX, effectiveMasterTransferBudget),
                );
                const selectedAmt = Math.max(
                  STANDARD_MANA_TRANSFER_MIN,
                  Math.min(maxAvail, manaTransferAmount),
                );
                const crestHpCost =
                  isKariya && selectedAmt > effMasterMana
                    ? Math.ceil(
                        (selectedAmt - effMasterMana) /
                          (CREST_WORMS_MANA_PER_HP / CREST_WORMS_MANA_TRANSFER_HP_MULT),
                      )
                    : 0;
                const missingSrv = Math.max(0, effServantManaMax - effServantMana);
                const previewGain = Math.min(
                  missingSrv,
                  Math.max(1, Math.round(selectedAmt * transferMult)),
                );
                return (
                  <div className="absolute bottom-full z-40 mb-2 flex w-64 flex-col gap-2 rounded-lg border border-sky-400/70 bg-[#0b1320]/95 p-2.5 text-left shadow-2xl backdrop-blur">
                    <div className="flex items-center justify-between border-b border-white/10 pb-1 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      <span>Mana Transfer (Phase 2)</span>
                      <button
                        type="button"
                        onClick={() => setManaTransferMenuOpen(false)}
                        className="text-[#9ba3b4] hover:text-white"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-[#cbd5e1]">Amount (10–50)</span>
                        <strong className="text-sky-300">{selectedAmt} Mana</strong>
                      </div>
                      <input
                        type="range"
                        min={STANDARD_MANA_TRANSFER_MIN}
                        max={maxAvail}
                        step={1}
                        value={selectedAmt}
                        onChange={(e) => setManaTransferAmount(Number(e.target.value))}
                        className="w-full accent-sky-400"
                      />
                      <div className="grid grid-cols-5 gap-1">
                        {[10, 20, 30, 40, 50].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            disabled={effectiveMasterTransferBudget < preset}
                            onClick={() => setManaTransferAmount(preset)}
                            className={`rounded border py-0.5 font-mono text-[9px] font-bold transition ${
                              selectedAmt === preset
                                ? "border-sky-400 bg-sky-500/25 text-sky-100"
                                : "border-white/15 bg-black/40 text-[#9ba3b4] hover:text-white"
                            } disabled:opacity-35`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="rounded bg-black/45 px-2 py-1 font-mono text-[9px] text-[#d7cfbc]">
                      Master -{selectedAmt} Mana{crestHpCost > 0 ? ` (-${crestHpCost} HP · 2× Crest)` : ""} →{" "}
                      <strong className="text-emerald-300">+{previewGain} Servant Mana</strong>
                      {transferMult < 1 ? (
                        <span className="ml-1 text-rose-300">(Seal Broken 0.5×)</span>
                      ) : null}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectManaTransfer(selectedAmt);
                          setManaTransferMenuOpen(false);
                        }}
                        className="flex-1 rounded border border-sky-400/70 bg-sky-500/20 px-2 py-1 font-mono text-[10px] font-bold text-sky-100 hover:bg-sky-500/30"
                      >
                        Queue Transfer ({selectedAmt})
                      </button>
                      {queuedMasterSlot === "MANA_TRANSFER" ? (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectManaTransfer(null);
                            setManaTransferMenuOpen(false);
                          }}
                          className="rounded border border-rose-400/60 bg-rose-500/15 px-2 py-1 font-mono text-[10px] font-bold text-rose-200 hover:bg-rose-500/25"
                        >
                          Cancel
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })()
            ) : null}

            <button
              type="button"
              onClick={() => setManaTransferMenuOpen((v) => !v)}
              disabled={
                queuedMasterSlot !== "MANA_TRANSFER" &&
                (masterSilencedTurns > 0 ||
                  effectiveMasterTransferBudget < STANDARD_MANA_TRANSFER_MIN ||
                  effServantMana >= effServantManaMax ||
                  (servantMaterialized && tetherDistance > servant.tetherRange + 0.5))
              }
              title={`Phase 2 Mana Transfer (Choose 10–50 Master Mana → Servant Mana${sealBrokenTurns > 0 ? " · 0.5× Seal Broken" : ""})`}
              className={`rounded border px-2 py-1 font-mono text-[9px] font-bold transition ${
                queuedMasterSlot === "MANA_TRANSFER"
                  ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                  : "border-sky-400/60 bg-sky-950/50 text-sky-200 hover:bg-sky-900/55"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {queuedMasterSlot === "MANA_TRANSFER"
                ? `Transfer (${queuedManaTransferAmount ?? STANDARD_MANA_TRANSFER_MAX})`
                : "Mana Transfer"}
            </button>
          </div>
        ) : null}
        {(servantMaterialized || ownSpySwarm) && onSelectControlActor ? (
          <div className="flex flex-col gap-1">
            {servantMaterialized ? (
              <button
                type="button"
                onClick={() =>
                  onSelectControlActor(activeControlActor === "SERVANT" ? "MASTER" : "SERVANT")
                }
                title="Switch movement unit [Tab] — or click unit sprite on map"
                className={`rounded border px-2 py-1 font-mono text-[10px] font-bold transition ${
                  activeControlActor === "SERVANT"
                    ? "border-cyan-400 bg-cyan-500/25 text-cyan-100"
                    : "border-[#c8aa6e]/60 bg-[#1a202d] text-[#f4ecd8]"
                }`}
              >
                {activeControlActor === "SERVANT" ? "Move: Servant" : "Move: Master"}
              </button>
            ) : null}
            {ownSpySwarm && ownSpySwarm.turnsRemaining > 0 ? (
              <button
                type="button"
                onClick={() =>
                  onSelectControlActor(activeControlActor === "SWARM" ? "MASTER" : "SWARM")
                }
                title={`Control Spy Swarm (Mov ${ownSpySwarm.movBudget} · ${ownSpySwarm.turnsRemaining}t left): click tile to patrol or suspect to tail`}
                className={`rounded border px-2 py-1 font-mono text-[10px] font-bold transition ${
                  activeControlActor === "SWARM"
                    ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                    : "border-emerald-400/45 bg-[#101c16] text-emerald-200 hover:border-emerald-400"
                }`}
              >
                {activeControlActor === "SWARM"
                  ? `Moving Swarm (${ownSpySwarm.turnsRemaining}t)`
                  : `Swarm (${ownSpySwarm.turnsRemaining}t)`}
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="hidden w-px flex-1 bg-[#c8aa6e]/25 sm:block" />
      </div>

      {/* Right Cluster: Servant HP, Mana + Servant Skills + NP */}
      <div
        className={`flex flex-col gap-1.5 rounded-lg p-1.5 transition ${
          servantMaterialized && activeControlActor === "SERVANT"
            ? "ring-1 ring-cyan-400/75 bg-cyan-400/[0.04]"
            : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#facc15]">
          <div className="flex items-center gap-1.5">
            <span>
              {servant.servantClass} · {servant.trueName}
            </span>
            {servantShield > 0 ? (
              <span className="rounded bg-cyan-500/25 px-1 font-mono text-[9px] text-cyan-200">
                +{servantShield} SHD
              </span>
            ) : null}
            {servantRootedTurns > 0 ? (
              <span className="rounded bg-amber-500/25 px-1 text-[8px] text-amber-200">
                BIND {servantRootedTurns}t
              </span>
            ) : null}
            {manaBurstActive ? (
              <span className="rounded bg-amber-500/25 px-1 text-[8px] text-amber-200">
                +45% MELEE
              </span>
            ) : null}
            {goldenArmorActive ? (
              <span className="rounded bg-amber-400/25 px-1 text-[8px] text-amber-200">
                ARMOR -35%
              </span>
            ) : null}
            {overdriveActive ? (
              <span className="rounded bg-rose-500/30 px-1 text-[8px] text-rose-200">
                OVERDRIVE +30% ({overdriveTurns}t)
              </span>
            ) : null}
            {servantGandrTurns > 0 ? (
              <span
                title={`Gandr Curse: -15% AGI, -10% AIM (${servantGandrTurns} turn(s) remaining)`}
                className="rounded border border-purple-500/60 bg-purple-500/25 px-1 text-[8px] font-bold text-purple-200"
              >
                GANDR ({servantGandrTurns}t)
              </span>
            ) : null}
            {servantBarrierTurns > 0 ? (
              <span
                title={`Elegant Barrier active (${servantBarrierTurns} turn(s) remaining)`}
                className="rounded border border-cyan-400/50 bg-cyan-500/20 px-1 text-[8px] font-bold text-cyan-200"
              >
                BARRIER ({servantBarrierTurns}t)
              </span>
            ) : null}
            {aristocratFlowRangeActive ? (
              <span
                title="Aristocrat's Flow: +1 Range on next Servant skill this turn"
                className="rounded border border-amber-400/60 bg-amber-500/25 px-1 text-[8px] font-bold text-amber-200"
              >
                +1 RANGE
              </span>
            ) : null}
            {bloodSacrificeTurns > 0 ? (
              <span
                title={`Blood Sacrifice active: +15% STR & +15% AGI (${bloodSacrificeTurns} turn(s) remaining)`}
                className="rounded border border-rose-400/60 bg-rose-500/25 px-1 text-[8px] font-bold text-rose-200"
              >
                BLOOD +15% ({bloodSacrificeTurns}t)
              </span>
            ) : null}
            {servantParasiteTurns > 0 ? (
              <span
                title={`Silent Parasite: taking Magical DoT & draining 25 Mana/t (${servantParasiteTurns} turn(s) remaining)`}
                className="rounded border border-lime-500/60 bg-lime-950/50 px-1 text-[8px] font-bold text-lime-200"
              >
                PARASITE ({servantParasiteTurns}t)
              </span>
            ) : null}
            {servantPlagueRevealedTurns > 0 ? (
              <span
                title={`Insect Plague Revealed (${servantPlagueRevealedTurns} turn(s) remaining)`}
                className="rounded border border-emerald-400/60 bg-emerald-950/50 px-1 text-[8px] font-bold text-emerald-200"
              >
                REVEALED ({servantPlagueRevealedTurns}t)
              </span>
            ) : null}
            {servantBleedingTurns > 0 ? (
              <span
                title={`Macabre Ambush Bleed: Servant taking 15 Physical HP damage/turn (${servantBleedingTurns}t remaining)`}
                className="rounded border border-red-500/60 bg-red-950/60 px-1 text-[8px] font-bold text-red-200"
              >
                BLEED 15/t ({servantBleedingTurns}t)
              </span>
            ) : null}
            {servant.id === "diarmuid" ? (
              <span
                title="Eye of the Mind (True): +10% Dodge and Phase 3/4 initiative tiebreak when engaged with 1 enemy within 3 tiles"
                className="rounded border border-amber-400/50 bg-amber-500/20 px-1 text-[8px] font-bold text-amber-200"
              >
                EYE OF THE MIND (+10% 1v1)
              </span>
            ) : null}
            {servantCursedWoundTurns > 0 ? (
              <span
                title={`Gáe Buidhe Cursed Wound: all HP healing blocked (${servantCursedWoundTurns}t remaining)`}
                className="rounded border border-amber-500/60 bg-amber-950/60 px-1 text-[8px] font-bold text-amber-200"
              >
                CURSED WOUND ({servantCursedWoundTurns}t)
              </span>
            ) : null}
            {servantLoveSpotTurns > 0 ? (
              <span
                title={`Love Spot: -15% AGI & AIM (${servantLoveSpotTurns}t remaining)`}
                className="rounded border border-pink-500/60 bg-pink-950/60 px-1 text-[8px] font-bold text-pink-200"
              >
                LOVE SPOT -15% ({servantLoveSpotTurns}t)
              </span>
            ) : null}
            {servantTwinSpearTurns > 0 ? (
              <span
                title="Twin Spear Wound: Max HP cut by 15% until Dawn"
                className="rounded border border-red-400/60 bg-red-950/60 px-1 text-[8px] font-bold text-red-200"
              >
                MAX HP -15%
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5">
            {canToggleServant && onToggleServantMaterialize ? (
              <button
                type="button"
                onClick={onToggleServantMaterialize}
                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold transition ${
                  servantMaterialized
                    ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30"
                    : "border-amber-400/70 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                }`}
              >
                {servantMaterialized ? "Spirit Form" : "Materialize"}
              </button>
            ) : null}
            {(() => {
              const outOfTether =
                servantMaterialized && tetherDistance > servant.tetherRange + 0.5;
              const drainPerTurn = servantMaterialized
                ? computeTetherUpkeepForServant(servant.id, tetherDistance, servant.tetherRange)
                : 0;
              const dailyUpkeep = getServantDailyManaUpkeep(servant.id);
              return (
                <span
                  title={`Tether ${Math.round(tetherDistance)}/${servant.tetherRange}t (${drainPerTurn > 0 ? `-${drainPerTurn} Mana/t out of range` : "In range"}) · Dawn Daily Upkeep: ${dailyUpkeep} Mana`}
                  className={`font-mono ${
                    outOfTether ? "font-bold text-rose-400" : "text-[#9ba3b4]"
                  }`}
                >
                  {servantMaterialized
                    ? `Tether ${Math.round(tetherDistance)}/${servant.tetherRange}t${drainPerTurn > 0 ? ` (-${drainPerTurn}/t)` : ""}`
                    : `Tether ${servant.tetherRange}t`}
                </span>
              );
            })()}
          </div>
        </div>

        {/* HP Bar (Green) */}
        <div className="relative h-3.5 w-full overflow-hidden rounded border border-emerald-500/40 bg-[#0d1912]">
          <div
            className="h-full bg-gradient-to-r from-emerald-600 to-emerald-500 transition-all duration-200"
            style={{ width: `${servantHpPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-bold text-white drop-shadow">
            HP {effServantHp} / {effServantHpMax}
          </span>
        </div>

        {/* Mana Bar (Blue) */}
        <div className="relative h-3 w-full overflow-hidden rounded border border-sky-500/40 bg-[#0d1521]">
          <div
            className="h-full bg-gradient-to-r from-blue-600 to-sky-500 transition-all duration-200"
            style={{ width: `${servantManaPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-bold text-white drop-shadow">
            Mana {effServantMana} / {effServantManaMax}
          </span>
        </div>

        {/* Spacer matching Master Stamina strip height for clean bottom alignment */}
        <div className="h-1.5 w-full" />

        <HudStatStrip stats={servantStatStrip} />

        {/* Servant Skill Icons */}
        <div className="flex gap-1.5 pt-0.5">
          {servantSkills.map(({ skill, key, slot }) => {
            const cd = slot ? (servantCooldowns[slot] ?? 0) : 0;
            const lockedBySilence = Boolean(
              slot && slot !== "BASIC" && servantSilencedTurns > 0,
            );
            const lockedByInvisibleAir = Boolean(
              isArtoria &&
                invisibleAirActive &&
                (slot === "SKILL_4" || slot === "NP"),
            );
            const lockedBySpirit = Boolean(slot && !servantMaterialized);

            return (
              <HudSkillSlot
                key={`${key}-${skill.slot}`}
                skill={skill}
                ownerLabel={servant.trueName}
                hotkey={key}
                cooldownTurns={cd}
                isQueued={Boolean(slot && queuedServantSlot === slot)}
                isTargeting={Boolean(
                  slot && targetingActor === "SERVANT" && targetingSlot === slot,
                )}
                isLocked={lockedBySilence || lockedByInvisibleAir || lockedBySpirit}
                isToggleOn={Boolean(
                  (isArtoria && invisibleAirActive && slot === "SKILL_1") ||
                    (servant.id === "gilgamesh" && goldenArmorActive && slot === "SKILL_3"),
                )}
                onClick={
                  combatInteractable && slot && onSelectSkill
                    ? () => onSelectSkill("SERVANT", slot)
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
