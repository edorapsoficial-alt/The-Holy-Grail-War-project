import { useEffect, useMemo, useState } from "react";
import {
  CONSUMABLE_DEFINITIONS,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  MOBILITY_GEAR_DEFINITIONS,
  SHOP_DEFINITIONS,
  WEAPON_DEFINITIONS,
  computeLiveSkillPreview,
  computeMasterDerived,
  computeServantDerived,
  getMasterRank,
  getServantRank,
  type SkillDefinition,
  type SkillPreviewActorContext,
} from "@hgw/shared";
import {
  CompendiumBookIcon,
  GrailCupIcon,
  GrailSwordIcon,
  IgwLaurelTitle,
  IgwOrnateFrame,
  SettingsGearIcon,
  TutorialCapIcon,
} from "../MainMenuBackdrop.js";
import { DEFAULT_USER_SETTINGS, type UserSettings } from "../MainMenuOverlay.js";
import { SemanticTagBadge, SemanticText } from "../SemanticText.js";
import { useAltKeyHeld } from "../SkillTooltip.js";
import {
  SkillIcon,
  getMasterSkillIconId,
  getServantSkillIconId,
} from "../icons/SkillIconSuite.js";
import { playSfxCue } from "../../audio/soundEngine.js";
import {
  TUTORIAL_ACTS,
  TUTORIAL_SHOP_GUIDES,
  TUTORIAL_STEPS,
} from "../../tutorial/tutorialSteps.js";
import type {
  TutorialActDefinition,
  TutorialActId,
  TutorialStepId,
} from "../../tutorial/tutorialTypes.js";

// ============================================================================
// SHARED COMPENDIUM HELPERS
// ============================================================================

type IndexTab = "masters" | "servants" | "items" | "rules";

function OrnateSkillCard({
  skill,
  iconId,
  previewContext,
}: {
  skill: SkillDefinition;
  iconId?: string;
  previewContext?: SkillPreviewActorContext;
}) {
  const altHeld = useAltKeyHeld();
  const preview = computeLiveSkillPreview(skill, previewContext);
  const isNp = skill.slot === "NP";
  const isPassive = skill.slot === "PASSIVE";
  const slotLabel = isPassive
    ? "Passive"
    : isNp
      ? "Noble Phantasm"
      : skill.slot.replace("SKILL_", "Skill ");

  return (
    <div
      className={`rounded-xl border p-3.5 transition ${
        isNp
          ? "border-[#f6d77d]/55 bg-gradient-to-br from-[#23190c]/90 via-[#15121d]/95 to-[#0b0e1c]/95 shadow-[0_0_22px_rgba(246,215,125,0.12)]"
          : isPassive
            ? "border-teal-400/40 bg-gradient-to-br from-[#0b1b20]/90 to-[#0a0e1b]/95"
            : "border-[#d4af6a]/28 bg-[#0c1122]/85"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          {iconId ? (
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-black/50 ${
                isNp
                  ? "border-[#f6d77d]/60 shadow-[0_0_12px_rgba(246,215,125,0.25)]"
                  : isPassive
                    ? "border-teal-400/45"
                    : "border-[#d4af6a]/35"
              }`}
            >
              <SkillIcon
                iconId={iconId}
                size={24}
                tone={isNp ? "gold" : isPassive ? "teal" : undefined}
              />
            </div>
          ) : null}
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[10px] font-bold uppercase tracking-[0.2em] ${
                  isNp ? "text-[#f6d77d]" : isPassive ? "text-teal-300" : "text-[#d4af6a]"
                }`}
              >
                {slotLabel}
              </span>
              {altHeld ? (
                <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1 text-[9px] font-bold uppercase tracking-wider text-amber-300">
                  DETAILED [ALT]
                </span>
              ) : null}
            </div>
            <h4 className="font-fate-serif text-sm font-bold text-[#f8eed6]">{skill.name}</h4>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
          {skill.range !== "—" ? (
            <span className="rounded border border-white/15 bg-black/45 px-2 py-0.5 text-[#d4dce8]">
              {skill.range}
            </span>
          ) : null}
          {skill.cooldown !== "—" ? (
            <span className="rounded border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-sky-300">
              CD {skill.cooldown}
            </span>
          ) : null}
          {skill.cost !== "—" ? (
            <span className="rounded border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 text-amber-300">
              {skill.cost}
            </span>
          ) : null}
        </div>
      </div>

      {preview.liveDamage !== null ? (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded border border-rose-400/35 bg-rose-950/35 px-2.5 py-1.5 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-rose-200">
            <span>⚔ {preview.damageLabel ?? "Skill Damage"}:</span>
            <span className="font-mono text-xs font-bold text-rose-100">
              {preview.liveDamage}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            {preview.damageNote ? (
              <span className="text-amber-200/90">{preview.damageNote}</span>
            ) : null}
            {preview.scalingStats && preview.scalingStats.length > 0 ? (
              <span className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#c8aa6e]">
                {preview.scalingStats.join(" / ")}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {altHeld ? (
        <>
          {skill.damageText !== "—" ? (
            <div className="mt-2 text-[11px] text-[#b8b09c]">
              <span className="font-semibold text-[#8c95a6]">Scaling: </span>
              {skill.damageText}
            </div>
          ) : null}
          <p className="mt-2 text-xs leading-relaxed text-[#ddd3bc]">
            <SemanticText text={skill.description} />
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1">
            {skill.tags.map((tag, idx) => (
              <SemanticTagBadge key={`${skill.slot}-${tag}-${idx}`} tag={tag} />
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="mt-2.5 text-xs leading-relaxed text-[#ddd3bc]">
            {preview.simplifiedDescription}
          </p>
          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-1.5 text-[10px] text-[#8f98a8]">
            <span>Hold [Alt] for full details</span>
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#c8aa6e]/80">
              Simplified
            </span>
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// 1. INDEX COMPENDIUM VIEW
// ============================================================================

const GAME_RULES_ENTRIES: ReadonlyArray<{ title: string; tag: string; body: string }> = [
  {
    title: "1. Day / Night Cycle (14-Day War)",
    tag: "WAR CLOCK",
    body: "Each day alternates between Daytime (Investigation, Shopping, Bounded Field setup, and Social Cover) and Nighttime (High-lethality Servant Clashes, Raids, and Noble Phantasms). Eliminate all rival pairs or survive to claim the Grail.",
  },
  {
    title: "2. 4-Phase WEGO Turn Structure",
    tag: "RESOLUTION",
    body: "All players plan simultaneously, then resolve in 4 deterministic phases: Phase 1 (Prep, Items & Utility), Phase 2 (Simultaneous Movement), Phase 3 (Reaction Checks & Ambush Triggers), and Phase 4 (Combat Resolution & End-of-Turn Ticks).",
  },
  {
    title: "3. Daytime Secrecy & Mystery Alerts",
    tag: "SECRECY",
    body: "Materializing a Servant, casting overt Magecraft, or firing weapons in high-traffic sectors during Daytime triggers Mystery Breach alerts—broadcasting directional pings to rival Masters and risking Church Command Seal penalties.",
  },
  {
    title: "4. Servant Tether Upkeep & Spirit Form CD",
    tag: "TETHER",
    body: "Materialized Servants consume Master Mana each turn and suffer severe parameter penalties if they stray beyond their Class Tether Range without Spirit Form or Independent Action. Toggling Materialize / Spirit Form triggers a 2-turn cooldown.",
  },
  {
    title: "5. Bounded Fields (Lv1–Lv4) & Passive Sense",
    tag: "TERRITORY",
    body: "Masters can erect, reinforce, or dismantle Bounded Fields in buildings to gain Mana regeneration, alarm wards, and defensive territory control—or scan them with Inspect Bounded Field [B]. Passive sense notifies owners when magi enter 7/8/10/12t (Lv1–4) and warns intruders at 5/6/7/8t (Lv1–4).",
  },
  {
    title: "6. Fog of Knowledge & 100% True Name",
    tag: "INTEL",
    body: "Rival Masters appear as disguised civilians and Servants appear as generic class silhouettes until you gather 100% True Name Intelligence through direct combat observation, Bounded Field scans, or investigation.",
  },
  {
    title: "7. Unified Investigate [V], Sense Magic [L] & Tracks [F]",
    tag: "FIELD WORK",
    body: "Fuyuki's 180 citizens follow daily schedules. Investigate [V] unifies People + Life (1st attempt always grants the Dossier; repeats advance Notebook intel with no 1-day fail lockout). Sense Magic [L] (10 Mana, 10t, 3t CD, MC roll) reveals 2t LOS zones or 4t out-of-LOS zones. Tracks [F] works Day & Night (15t radius) and follows up to 2 Marked Dossiers. Instant Stairs [E] allow 1 immediate layer transition per turn, and Mobility Gear lasts 48t.",
  },
  {
    title: "8. Deathstruck (Masters Only)",
    tag: "SURVIVAL",
    body: "Masters start with 3 permanent Deathstruck tokens. Taking lethal damage leaves the Master at 1 HP and grants 2 turns of damage immunity (unable to deal damage during this window). Limited to 1 trigger per day, resetting at 06:00; Servants do not have Deathstruck.",
  },
  {
    title: "9. Church Seal Contracts (Day 3+)",
    tag: "ANTI-CAMPING",
    body: "From Day 3 onward (day ≥ 3), if a Master goes 24 hours (24 turns) without combat, the Church posts a Seal Contract bounty against them. Completing Church contracts rewards extra Command Seals or ¥ merit bonuses.",
  },
];

export function IndexCompendiumView() {
  const [activeTab, setActiveTab] = useState<IndexTab>("masters");
  const [selectedMasterId, setSelectedMasterId] = useState<string>(
    FATE_ZERO_MASTERS[0]?.id ?? "kiritsugu",
  );
  const [selectedServantId, setSelectedServantId] = useState<string>(
    FATE_ZERO_SERVANTS[0]?.id ?? "saber",
  );

  const selectedMaster = useMemo(
    () => FATE_ZERO_MASTERS.find((m) => m.id === selectedMasterId) ?? FATE_ZERO_MASTERS[0],
    [selectedMasterId],
  );
  const selectedMasterDerived = useMemo(
    () => computeMasterDerived(selectedMaster.stats, selectedMaster.passiveFlags),
    [selectedMaster],
  );

  const selectedServant = useMemo(
    () => FATE_ZERO_SERVANTS.find((s) => s.id === selectedServantId) ?? FATE_ZERO_SERVANTS[0],
    [selectedServantId],
  );
  const selectedServantDerived = useMemo(
    () =>
      computeServantDerived(selectedServant.stats, {
        mov: selectedServant.mov,
        range: selectedServant.range,
        tetherRange: selectedServant.tetherRange,
      }),
    [selectedServant],
  );

  const tabs: Array<{ id: IndexTab; label: string }> = [
    { id: "masters", label: `Masters (${FATE_ZERO_MASTERS.length})` },
    { id: "servants", label: `Servants (${FATE_ZERO_SERVANTS.length})` },
    { id: "items", label: "Items" },
    { id: "rules", label: "Game Rules" },
  ];

  return (
    <IgwOrnateFrame className="igw-view-enter mx-auto w-full max-w-6xl p-4 sm:p-6">
      <IgwLaurelTitle title="INDEX" subtitle="Holy Grail War Compendium" />

      {/* 4 Ornate Pill Tabs */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playSfxCue("ui_click");
                setActiveTab(tab.id);
              }}
              className={`font-fate-serif cursor-pointer rounded-full border px-5 py-2 text-xs font-bold tracking-[0.14em] uppercase transition ${
                active
                  ? "border-[#f6d77d]/90 bg-gradient-to-b from-[#331924]/95 to-[#161a30]/95 text-[#fff1c4] shadow-[0_0_20px_rgba(246,215,125,0.32),inset_0_0_12px_rgba(225,29,72,0.22)]"
                  : "border-[#d4af6a]/30 bg-[#0b0f20]/80 text-[#c9bda0] hover:border-[#d4af6a]/65 hover:text-[#f6dfa4]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {/* MASTERS TAB */}
        {activeTab === "masters" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-4">
              {FATE_ZERO_MASTERS.map((m) => {
                const active = m.id === selectedMaster.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playSfxCue("ui_click");
                      setSelectedMasterId(m.id);
                    }}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? "border-[#f6d77d]/85 bg-gradient-to-r from-[#2c1922]/90 to-[#13182d]/95 text-[#fff2cc] shadow-[0_0_18px_rgba(246,215,125,0.24)]"
                        : "border-[#d4af6a]/25 bg-[#0b0f1f]/80 text-[#c2b79c] hover:border-[#d4af6a]/60 hover:text-[#f6dfa4]"
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-black/50 ${
                        active ? "border-[#f6d77d]/70" : "border-[#d4af6a]/30"
                      }`}
                    >
                      <SkillIcon
                        iconId={getMasterSkillIconId(m.id, "PASSIVE")}
                        size={22}
                        tone={active ? "gold" : undefined}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-[#d4af6a]">
                        {m.title}
                      </div>
                      <div className="font-fate-serif truncate text-sm font-bold">{m.canonName}</div>
                    </div>
                    {active ? (
                      <span className="h-2 w-2 shrink-0 rotate-45 border border-[#fde68a] bg-rose-600" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="space-y-4 rounded-xl border border-[#d4af6a]/35 bg-[#090d1b]/90 p-4 sm:p-5 lg:col-span-8">
              {/* Banner Header */}
              <div className="border-b border-[#d4af6a]/25 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#d4af6a]">
                      {selectedMaster.title}
                    </div>
                    <h3 className="font-fate-serif text-2xl font-bold text-[#fff2cc]">
                      {selectedMaster.canonName}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#b8ae97]">{selectedMaster.role}</div>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#f6d77d]/50 bg-[#14172b] shadow-[0_0_18px_rgba(246,215,125,0.2)]">
                    <SkillIcon
                      iconId={getMasterSkillIconId(selectedMaster.id, "PASSIVE")}
                      size={28}
                      tone="gold"
                    />
                  </div>
                </div>

                {/* Starting Gear Strip */}
                <div className="mt-3 rounded-lg border border-[#d4af6a]/25 bg-black/40 px-3 py-2 text-xs text-[#e2d7be]">
                  <strong className="text-[#f6d77d]">Starting Gear: </strong>
                  {selectedMaster.startingGear}
                </div>
              </div>

              {/* 6-Stat Rank Grid */}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {(
                  [
                    ["STR", selectedMaster.stats.str],
                    ["AGI", selectedMaster.stats.agi],
                    ["MC", selectedMaster.stats.mc],
                    ["END", selectedMaster.stats.end],
                    ["INT", selectedMaster.stats.int],
                    ["AIM", selectedMaster.stats.aim],
                  ] as const
                ).map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-[#d4af6a]/25 bg-black/40 px-2 py-2 text-center"
                  >
                    <div className="text-[10px] font-semibold tracking-wider text-[#9ba3b4]">
                      {label}
                    </div>
                    <div className="font-fate-serif text-lg font-bold text-[#f6d77d]">
                      {getMasterRank(val)}
                    </div>
                    <div className="font-mono text-[10px] text-[#7c8599]">{val}</div>
                  </div>
                ))}
              </div>

              {/* HP / Mana / Stamina / Move Card */}
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#d4af6a]/25 bg-[#0e1326]/80 p-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[#9ba3b4]">HP: </span>
                  <strong className="font-mono text-emerald-300">{selectedMasterDerived.hpMax}</strong>
                </div>
                <div>
                  <span className="text-[#9ba3b4]">Mana: </span>
                  <strong className="font-mono text-sky-300">{selectedMasterDerived.manaMax}</strong>
                </div>
                <div>
                  <span className="text-[#9ba3b4]">Stamina: </span>
                  <strong className="font-mono text-amber-300">
                    {selectedMasterDerived.staminaMax}
                  </strong>
                </div>
                <div>
                  <span className="text-[#9ba3b4]">Move (C/E): </span>
                  <strong className="font-mono text-[#f6eedc]">
                    {selectedMasterDerived.mov}/{selectedMasterDerived.explorationMov}
                  </strong>
                </div>
              </div>

              {/* Ornate Skill Cards */}
              <div className="space-y-3">
                <OrnateSkillCard
                  skill={selectedMaster.passive}
                  iconId={getMasterSkillIconId(selectedMaster.id, "PASSIVE")}
                  previewContext={{
                    actorKind: "MASTER",
                    actorId: selectedMaster.id,
                    masterStats: selectedMaster.stats,
                  }}
                />
                {selectedMaster.skills.map((sk) => (
                  <OrnateSkillCard
                    key={sk.slot}
                    skill={sk}
                    iconId={getMasterSkillIconId(selectedMaster.id, sk.slot)}
                    previewContext={{
                      actorKind: "MASTER",
                      actorId: selectedMaster.id,
                      masterStats: selectedMaster.stats,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* SERVANTS TAB */}
        {activeTab === "servants" ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-4">
              {FATE_ZERO_SERVANTS.map((s) => {
                const active = s.id === selectedServant.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      playSfxCue("ui_click");
                      setSelectedServantId(s.id);
                    }}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? "border-[#f6d77d]/85 bg-gradient-to-r from-[#2c1922]/90 to-[#13182d]/95 text-[#fff2cc] shadow-[0_0_18px_rgba(246,215,125,0.24)]"
                        : "border-[#d4af6a]/25 bg-[#0b0f1f]/80 text-[#c2b79c] hover:border-[#d4af6a]/60 hover:text-[#f6dfa4]"
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-black/50 ${
                        active ? "border-[#f6d77d]/70" : "border-[#d4af6a]/30"
                      }`}
                    >
                      <SkillIcon
                        iconId={getServantSkillIconId(s.id, "NP")}
                        size={22}
                        tone={active ? "gold" : undefined}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-[#d4af6a]">
                        {s.servantClass}
                      </div>
                      <div className="font-fate-serif truncate text-sm font-bold">{s.trueName}</div>
                    </div>
                    {active ? (
                      <span className="h-2 w-2 shrink-0 rotate-45 border border-[#fde68a] bg-rose-600" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="space-y-4 rounded-xl border border-[#d4af6a]/35 bg-[#090d1b]/90 p-4 sm:p-5 lg:col-span-8">
              {/* Banner Header */}
              <div className="border-b border-[#d4af6a]/25 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#d4af6a]">
                      Class: {selectedServant.servantClass}
                    </div>
                    <h3 className="font-fate-serif text-2xl font-bold text-[#fff2cc]">
                      {selectedServant.trueName}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#b8ae97]">{selectedServant.style}</div>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#f6d77d]/50 bg-[#14172b] shadow-[0_0_18px_rgba(246,215,125,0.2)]">
                    <SkillIcon
                      iconId={getServantSkillIconId(selectedServant.id, "NP")}
                      size={28}
                      tone="gold"
                    />
                  </div>
                </div>

                {/* Basic Attack / Gear Strip */}
                <div className="mt-3 rounded-lg border border-[#d4af6a]/25 bg-black/40 px-3 py-2 text-xs text-[#e2d7be]">
                  <strong className="text-[#f6d77d]">Basic Attack: </strong>
                  {selectedServant.basicAttackText}
                </div>
              </div>

              {/* 6-Stat Rank Grid */}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {(
                  [
                    ["STR", selectedServant.stats.str],
                    ["END", selectedServant.stats.end],
                    ["AGI", selectedServant.stats.agi],
                    ["MANA", selectedServant.stats.mana],
                    ["LCK", selectedServant.stats.lck],
                    ["AIM", selectedServant.stats.aim],
                  ] as const
                ).map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-[#d4af6a]/25 bg-black/40 px-2 py-2 text-center"
                  >
                    <div className="text-[10px] font-semibold tracking-wider text-[#9ba3b4]">
                      {label}
                    </div>
                    <div className="font-fate-serif text-lg font-bold text-[#f6d77d]">
                      {getServantRank(val)}
                    </div>
                    <div className="font-mono text-[10px] text-[#7c8599]">{val}</div>
                  </div>
                ))}
              </div>

              {/* HP / Mana / MOV / Tether Card */}
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#d4af6a]/25 bg-[#0e1326]/80 p-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[#9ba3b4]">HP: </span>
                  <strong className="font-mono text-emerald-300">
                    {selectedServantDerived.hpMax}
                  </strong>
                </div>
                <div>
                  <span className="text-[#9ba3b4]">Mana: </span>
                  <strong className="font-mono text-sky-300">
                    {selectedServantDerived.manaMax}
                  </strong>
                </div>
                <div>
                  <span className="text-[#9ba3b4]">MOV / Range: </span>
                  <strong className="font-mono text-[#f6eedc]">
                    {selectedServant.mov} / {selectedServant.range}
                  </strong>
                </div>
                <div>
                  <span className="text-[#9ba3b4]">Tether: </span>
                  <strong className="font-mono text-amber-300">
                    {selectedServant.tetherRange === 0
                      ? "Unlimited"
                      : `${selectedServant.tetherRange}t`}
                  </strong>
                </div>
              </div>

              {/* Ornate Skill Cards */}
              <div className="space-y-3">
                <OrnateSkillCard
                  skill={selectedServant.passive}
                  iconId={getServantSkillIconId(selectedServant.id, "PASSIVE")}
                  previewContext={{
                    actorKind: "SERVANT",
                    actorId: selectedServant.id,
                    servantStats: selectedServant.stats,
                  }}
                />
                {selectedServant.skills.map((sk) => (
                  <OrnateSkillCard
                    key={sk.slot}
                    skill={sk}
                    iconId={getServantSkillIconId(selectedServant.id, sk.slot)}
                    previewContext={{
                      actorKind: "SERVANT",
                      actorId: selectedServant.id,
                      servantStats: selectedServant.stats,
                    }}
                  />
                ))}
                <OrnateSkillCard
                  skill={selectedServant.noblePhantasm}
                  iconId={getServantSkillIconId(selectedServant.id, "NP")}
                  previewContext={{
                    actorKind: "SERVANT",
                    actorId: selectedServant.id,
                    servantStats: selectedServant.stats,
                  }}
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* ITEMS & SHOPS TAB */}
        {activeTab === "items" ? (
          <div className="space-y-6 text-xs">
            {/* Weapons */}
            <div className="space-y-2.5">
              <h3 className="font-fate-serif text-sm font-bold tracking-[0.14em] text-[#f6d77d] uppercase">
                Weapons ({Object.values(WEAPON_DEFINITIONS).length})
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {Object.values(WEAPON_DEFINITIONS).map((w) => (
                  <div
                    key={w.id}
                    className="igw-emblem-card rounded-xl p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SkillIcon iconId={w.id} size={20} tone="amber" className="shrink-0" />
                        <span className="font-fate-serif font-bold text-[#f6eedc]">{w.name}</span>
                      </div>
                      <span className="shrink-0 rounded border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                        {w.basePriceYen > 0 ? `¥${w.basePriceYen}` : "Starter"}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-[#9ba3b4]">
                      <span>Range {w.range}</span>
                      <span>Dmg {w.damage > 0 ? w.damage : "STR-scaled"}</span>
                      <span>Scale {w.scalingStat}</span>
                      {w.maxAmmo ? <span>Ammo {w.initialAmmo}/{w.maxAmmo}</span> : null}
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-[#d7cfbc]">
                      <SemanticText text={w.description} />
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Consumables */}
            <div className="space-y-2.5">
              <h3 className="font-fate-serif text-sm font-bold tracking-[0.14em] text-[#f6d77d] uppercase">
                Consumables ({Object.values(CONSUMABLE_DEFINITIONS).length})
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {Object.values(CONSUMABLE_DEFINITIONS).map((c) => (
                  <div
                    key={c.id}
                    className="igw-emblem-card rounded-xl p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SkillIcon iconId={c.id} size={20} tone="emerald" className="shrink-0" />
                        <span className="font-fate-serif font-bold text-[#f6eedc]">{c.name}</span>
                      </div>
                      <span className="shrink-0 rounded border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                        ¥{c.basePriceYen}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-[#9ba3b4]">
                      <span>Phase {c.phase}</span>
                      <span>Target {c.targetType}</span>
                      <span>Range {c.range}</span>
                      {c.aoeRadius > 0 ? <span>AoE r={c.aoeRadius}</span> : null}
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-[#d7cfbc]">
                      <SemanticText text={c.description} />
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Mobility Gear */}
            <div className="space-y-2.5">
              <h3 className="font-fate-serif text-sm font-bold tracking-[0.14em] text-[#f6d77d] uppercase">
                Mobility Gear ({Object.values(MOBILITY_GEAR_DEFINITIONS).length})
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {Object.values(MOBILITY_GEAR_DEFINITIONS).map((g) => (
                  <div
                    key={g.id}
                    className="igw-emblem-card rounded-xl p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <SkillIcon iconId={g.id} size={20} tone="azure" className="shrink-0" />
                        <span className="font-fate-serif font-bold text-[#f6eedc]">{g.name}</span>
                      </div>
                      <span className="shrink-0 rounded border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                        {g.basePriceYen > 0 ? `¥${g.basePriceYen}` : "Default"}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] text-[#9ba3b4]">
                      <span>+{g.explorationMoveBonus} Expl MOV</span>
                      <span>+{g.combatMoveBonus} Combat MOV</span>
                      <span>Sprint ×{g.sprintStaminaMult}</span>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-[#d7cfbc]">
                      <SemanticText text={g.description} />
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* All 9 Fuyuki Shops */}
            <div className="space-y-2.5">
              <h3 className="font-fate-serif text-sm font-bold tracking-[0.14em] text-[#f6d77d] uppercase">
                All 9 Fuyuki Shops &amp; Venues ({Object.values(SHOP_DEFINITIONS).length})
              </h3>
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {Object.values(SHOP_DEFINITIONS).map((shop) => (
                  <div
                    key={shop.shopType}
                    className="rounded-xl border border-[#d4af6a]/30 bg-[#0b0f1f]/85 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-fate-serif text-sm font-bold text-[#fff0c2]">
                        {shop.name}
                      </span>
                      <span className="rounded border border-cyan-400/35 bg-cyan-500/12 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                        {shop.riskLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#c2b8a0]">{shop.description}</p>
                    <div className="mt-3 space-y-1">
                      {shop.items.slice(0, 6).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between rounded border border-white/10 bg-black/35 px-2.5 py-1 text-[11px]"
                        >
                          <span className="text-[#e7dec8]">{item.name}</span>
                          <span className="font-mono text-amber-200">¥{item.basePriceYen}</span>
                        </div>
                      ))}
                      {shop.items.length > 6 ? (
                        <div className="text-[10px] text-[#9ba3b4]">
                          +{shop.items.length - 6} additional rotating vault items
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* GAME RULES TAB */}
        {activeTab === "rules" ? (
          <div className="grid grid-cols-1 gap-3.5 text-xs md:grid-cols-2">
            {GAME_RULES_ENTRIES.map((rule) => (
              <div
                key={rule.title}
                className="igw-emblem-card rounded-xl p-4"
              >
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af6a]">
                  {rule.tag}
                </div>
                <h3 className="font-fate-serif mt-1 text-sm font-bold text-[#fff0c2]">
                  {rule.title}
                </h3>
                <p className="mt-2 leading-relaxed text-[#d7cfbc]">{rule.body}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </IgwOrnateFrame>
  );
}

// ============================================================================
// 2. SETTINGS VIEW (ZERO CHEAT TOGGLES)
// ============================================================================

type SettingsCategory = "graphics" | "audio" | "camera" | "controls" | "interface";

const SETTINGS_CATEGORIES: ReadonlyArray<{
  id: SettingsCategory;
  label: string;
  subtitle: string;
}> = [
  { id: "graphics", label: "Graphics", subtitle: "Motion & Effects" },
  { id: "audio", label: "Audio", subtitle: "Volume & Mute" },
  { id: "camera", label: "Camera", subtitle: "Pan & Turn Focus" },
  { id: "controls", label: "Controls", subtitle: "Hotkey Reference" },
  { id: "interface", label: "Interface (UI)", subtitle: "HUD & Storage" },
];

const HOTKEY_REFERENCE: ReadonlyArray<{ keys: string; action: string; context: string }> = [
  { keys: "WASD / Click Tile", action: "Move Master or Servant", context: "Movement Planning" },
  { keys: "[ / ] or Right-Drag", action: "Rotate 3D City Camera", context: "Exploration & Combat" },
  { keys: "Scroll Wheel", action: "Zoom Camera In / Out", context: "Exploration & Combat" },
  { keys: "E", action: "Use Stairs / Elevators (Layer -1 to 2)", context: "Vertical Traversal" },
  { keys: "V / L / F", action: "Investigate People / Life / Tracks", context: "Intel Gathering" },
  { keys: "B", action: "Inspect Bounded Field", context: "Suspected Base" },
  { keys: "M / N / I", action: "City Map / Notebook / Inventory", context: "Quick Drawers" },
  { keys: "Space", action: "Lock In / Ready Turn", context: "WEGO Resolution" },
];

export interface SettingsViewProps {
  settings: UserSettings;
  onApplySettings: (next: UserSettings) => void;
  onResetSettings: () => void;
  onCancel: () => void;
}

export function SettingsView({
  settings,
  onApplySettings,
  onResetSettings,
  onCancel,
}: SettingsViewProps) {
  const [category, setCategory] = useState<SettingsCategory>("graphics");
  const [draft, setDraft] = useState<UserSettings>(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const patchDraft = (patch: Partial<UserSettings>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  return (
    <IgwOrnateFrame className="igw-view-enter mx-auto w-full max-w-5xl p-4 sm:p-6">
      <IgwLaurelTitle title="SETTINGS" subtitle="Preferences & Client Settings" />

      {/* Grail Banner Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d4af6a]/30 bg-gradient-to-r from-[#26121b]/80 via-[#0d1224]/90 to-[#26121b]/80 px-4 py-2 text-[11px] text-[#ded3ba]">
        <div className="flex items-center gap-2">
          <GrailCupIcon className="h-4 w-4 text-[#f6d77d]" />
          <span>Client preferences are stored locally in your browser.</span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#d4af6a]">
          Fuyuki Client v1
        </span>
      </div>

      {/* Main 2-Column Layout */}
      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-12">
        {/* Left Category Sidebar */}
        <aside className="space-y-2 md:col-span-4">
          {SETTINGS_CATEGORIES.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playSfxCue("ui_click");
                  setCategory(item.id);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                  active
                    ? "border-[#f6d77d]/85 bg-gradient-to-r from-[#2c1922]/90 to-[#13182d]/95 text-[#fff2cc] shadow-[0_0_16px_rgba(246,215,125,0.22)]"
                    : "border-[#d4af6a]/25 bg-[#0b0f1f]/80 text-[#c2b79c] hover:border-[#d4af6a]/60 hover:text-[#f6dfa4]"
                }`}
              >
                <div>
                  <div className="font-fate-serif text-xs font-bold tracking-wider uppercase">
                    {item.label}
                  </div>
                  <div className="text-[10px] text-[#9ba3b4]">{item.subtitle}</div>
                </div>
                <SettingsGearIcon
                  className={`h-4 w-4 ${active ? "text-[#f6d77d]" : "text-[#d4af6a]/55"}`}
                />
              </button>
            );
          })}
        </aside>

        {/* Right Category Panel */}
        <section className="min-h-[300px] rounded-xl border border-[#d4af6a]/30 bg-[#090d1b]/90 p-4 sm:p-5 md:col-span-8">
          {category === "graphics" ? (
            <div className="space-y-5">
              <div className="space-y-3">
                <div>
                  <h3 className="font-fate-serif text-base font-bold text-[#fff0c2]">
                    3D Graphics Quality
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9ba3b4]">
                    Balance 3D visual fidelity and frame rate for your hardware. Changing this rebuilds the 3D scene immediately.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        value: "low",
                        title: "Low",
                        desc: "DPR 1× · No real-time shadows · Simple water · No decorative micro-props.",
                      },
                      {
                        value: "medium",
                        title: "Medium (Default)",
                        desc: "DPR 1.5× · 1024px shadows · Light water caustics · Balanced FPS.",
                      },
                      {
                        value: "high",
                        title: "High",
                        desc: "DPR 2× · 2048px soft shadows · Dual-layer water caustics · Full FX.",
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = draft.graphicsQuality === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          playSfxCue("ui_click");
                          patchDraft({ graphicsQuality: opt.value });
                        }}
                        className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${
                          selected
                            ? "border-[#f6d77d]/85 bg-[#1b1728]/95 text-[#fff2cc] shadow-[0_0_16px_rgba(246,215,125,0.2)]"
                            : "border-[#d4af6a]/25 bg-black/35 text-[#c2b79c] hover:border-[#d4af6a]/55"
                        }`}
                      >
                        <div className="font-fate-serif text-xs font-bold uppercase tracking-wider">
                          {opt.title}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#a8b0c0]">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 border-t border-[#d4af6a]/15 pt-4">
                <div>
                  <h3 className="font-fate-serif text-base font-bold text-[#fff0c2]">
                    Menu Motion
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9ba3b4]">
                    Control atmospheric menu motion, rotating Grail magic circles, and particle embers.
                  </p>
                </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "high",
                      title: "High (Full Effects)",
                      desc: "Enables Ken Burns background drift, rotating magic circles, rising embers, and click ripples.",
                    },
                    {
                      value: "reduced",
                      title: "Reduced Motion",
                      desc: "Disables background motion, embers, and transition animations for maximum clarity.",
                    },
                  ] as const
                ).map((opt) => {
                  const selected = draft.animationQuality === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        playSfxCue("ui_click");
                        patchDraft({ animationQuality: opt.value });
                      }}
                      className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-[#f6d77d]/85 bg-[#1b1728]/95 text-[#fff2cc] shadow-[0_0_16px_rgba(246,215,125,0.2)]"
                          : "border-[#d4af6a]/25 bg-black/35 text-[#c2b79c] hover:border-[#d4af6a]/55"
                      }`}
                    >
                      <div className="font-fate-serif text-xs font-bold uppercase tracking-wider">
                        {opt.title}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#a8b0c0]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
              </div>
            </div>
          ) : null}

          {category === "audio" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-fate-serif text-base font-bold text-[#fff0c2]">
                    Audio Mixer
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9ba3b4]">
                    Tune Master, Music, and tactical Sound Effect channels.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => playSfxCue("spell_cast")}
                  className="cursor-pointer rounded-lg border border-[#d4af6a]/50 bg-[#181c33] px-3 py-1.5 text-[11px] font-semibold tracking-wider text-[#f6dfa4] uppercase transition hover:border-[#f6d77d] hover:bg-[#232847]"
                >
                  Test SFX
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#d4af6a]/25 bg-black/35 px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-[#e7dec8]">Mute All Audio</span>
                <input
                  type="checkbox"
                  checked={draft.muted}
                  onChange={(e) => patchDraft({ muted: e.target.checked })}
                  className="h-4 w-4 accent-[#d4af6a]"
                />
              </label>

              <div className="space-y-3.5">
                {(
                  [
                    ["Master Volume", "masterVolume"],
                    ["Music Volume", "musicVolume"],
                    ["SFX Volume", "sfxVolume"],
                  ] as const
                ).map(([label, key]) => (
                  <label key={key} className="block space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#c9bda0]">{label}</span>
                      <span className="font-mono text-[#f6d77d]">{draft[key]}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={draft[key]}
                      disabled={draft.muted}
                      onChange={(e) => patchDraft({ [key]: Number(e.target.value) })}
                      className="igw-slider disabled:opacity-40"
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {category === "camera" ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-fate-serif text-base font-bold text-[#fff0c2]">
                  Tactical Camera
                </h3>
                <p className="mt-0.5 text-xs text-[#9ba3b4]">
                  Adjust panning responsiveness and turn-start framing across Fuyuki City.
                </p>
              </div>

              <label className="block space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#c9bda0]">Camera Pan Speed</span>
                  <span className="font-mono text-[#f6d77d]">
                    {draft.cameraPanSpeed.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={draft.cameraPanSpeed}
                  onChange={(e) => patchDraft({ cameraPanSpeed: Number(e.target.value) })}
                  className="igw-slider"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#d4af6a]/25 bg-black/35 px-3.5 py-2.5 text-xs">
                <div>
                  <div className="font-semibold text-[#e7dec8]">Screen-Edge Panning</div>
                  <div className="text-[10px] text-[#9ba3b4]">
                    Pan the camera automatically when your cursor approaches viewport edges.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.edgePanning}
                  onChange={(e) => patchDraft({ edgePanning: e.target.checked })}
                  className="h-4 w-4 accent-[#d4af6a]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#d4af6a]/25 bg-black/35 px-3.5 py-2.5 text-xs">
                <div>
                  <div className="font-semibold text-[#e7dec8]">Auto-Center on Turn Start</div>
                  <div className="text-[10px] text-[#9ba3b4]">
                    Focus the camera on your Master when a new WEGO planning phase begins.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.autoCenterOnTurn}
                  onChange={(e) => patchDraft({ autoCenterOnTurn: e.target.checked })}
                  className="h-4 w-4 accent-[#d4af6a]"
                />
              </label>
            </div>
          ) : null}

          {category === "controls" ? (
            <div className="space-y-3">
              <div>
                <h3 className="font-fate-serif text-base font-bold text-[#fff0c2]">
                  Controls &amp; Keybindings
                </h3>
                <p className="mt-0.5 text-xs text-[#9ba3b4]">
                  Standard tactical keyboard &amp; mouse bindings for Fuyuki City.
                </p>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#d4af6a]/25 bg-black/35">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#d4af6a]/20 bg-[#121629] text-[10px] uppercase tracking-wider text-[#d4af6a]">
                    <tr>
                      <th className="px-3 py-2">Input</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2 hidden sm:table-cell">Context</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {HOTKEY_REFERENCE.map((row) => (
                      <tr key={row.keys} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2 font-mono text-[11px] font-semibold text-[#f6d77d]">
                          {row.keys}
                        </td>
                        <td className="px-3 py-2 text-[#e7dec8]">{row.action}</td>
                        <td className="hidden px-3 py-2 text-[11px] text-[#9ba3b4] sm:table-cell">
                          {row.context}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {category === "interface" ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-fate-serif text-base font-bold text-[#fff0c2]">
                  Interface (UI) Summary
                </h3>
                <p className="mt-0.5 text-xs text-[#9ba3b4]">
                  Overview of active client HUD and persistence behavior.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl border border-[#d4af6a]/25 bg-black/35 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#d4af6a]">
                    3D Quality &amp; Motion
                  </div>
                  <div className="font-fate-serif mt-1 text-sm font-bold text-[#fff0c2]">
                    {draft.graphicsQuality.toUpperCase()} ·{" "}
                    {draft.animationQuality === "high" ? "Full Motion" : "Reduced Motion"}
                  </div>
                  <p className="mt-1 text-[11px] text-[#9ba3b4]">
                    Applies to menu backdrop drift, rotating sigils, and view transitions.
                  </p>
                </div>

                <div className="rounded-xl border border-[#d4af6a]/25 bg-black/35 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#d4af6a]">
                    HUD Camera Framing
                  </div>
                  <div className="font-fate-serif mt-1 text-sm font-bold text-[#fff0c2]">
                    {draft.autoCenterOnTurn ? "Auto-Center Enabled" : "Manual Camera Lock"}
                  </div>
                  <p className="mt-1 text-[11px] text-[#9ba3b4]">
                    Pan Speed {draft.cameraPanSpeed.toFixed(1)}× · Edge Panning{" "}
                    {draft.edgePanning ? "On" : "Off"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#d4af6a]/25 bg-[#0e1326]/75 p-3.5 text-xs text-[#d7cfbc]">
                All Fog of Knowledge, Line of Sight, and coordinate rules are strictly server-authoritative to preserve fair multiplayer information warfare.
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Footer Actions */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#d4af6a]/25 pt-4">
        <button
          type="button"
          onClick={() => {
            playSfxCue("ui_click");
            setDraft({ ...DEFAULT_USER_SETTINGS });
            onResetSettings();
          }}
          className="cursor-pointer rounded-lg border border-[#d4af6a]/35 bg-[#0c1020] px-4 py-2 text-xs font-semibold tracking-wider text-[#cfc3a3] uppercase transition hover:border-[#f6d77d]/70 hover:text-white"
        >
          Reset to Default
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              playSfxCue("ui_click");
              setDraft(settings);
              onCancel();
            }}
            className="cursor-pointer rounded-lg border border-white/15 bg-black/40 px-4 py-2 text-xs font-semibold tracking-wider text-[#b8b09c] uppercase transition hover:border-white/35 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              playSfxCue("ui_click");
              onApplySettings(draft);
            }}
            className="igw-btn-gold cursor-pointer rounded-lg px-5 py-2 text-xs uppercase"
          >
            Apply Changes
          </button>
        </div>
      </div>
    </IgwOrnateFrame>
  );
}

// ============================================================================
// 3. PLAYABLE TUTORIAL HUB VIEW (5-ACT CURRICULUM)
// ============================================================================

const ACT_ROMAN: Record<TutorialActId, string> = {
  1: "I",
  2: "II",
  3: "III",
  4: "IV",
  5: "V",
};

const ACT_SCHEMATIC_FLOWS: Record<TutorialActId, readonly string[]> = {
  1: ["Plan WEGO", "Traverse 4 Layers", "Respect Daylight", "Blend & Chat"],
  2: ["Investigate [V]/[L]", "Probe Tracks [F]", "Reveal Dossier", "Notebook Intel"],
  3: ["Materialize", "[Alt] Skill Info", "Deathstruck 3/3", "Command Seals"],
  4: ["Service Shops", "Tactical Gear", "Disguise & Bike", "Day 3+ Contracts"],
  5: ["Fortify Lv4", "Breach Wards", "Survive Day 14", "Claim the Grail"],
};

function ActIcon({ kind, className = "h-4 w-4" }: { kind: TutorialActDefinition["iconKind"]; className?: string }) {
  switch (kind) {
    case "BASICS":
      return <TutorialCapIcon className={className} />;
    case "INTEL":
      return <CompendiumBookIcon className={className} />;
    case "COMBAT":
      return <GrailSwordIcon className={className} />;
    case "ECONOMY":
      return <GrailCupIcon className={className} />;
    case "BOUNDED":
    default:
      return <SettingsGearIcon className={className} />;
  }
}

export interface PlayableTutorialHubViewProps {
  onStartLesson: (stepIndex: number) => void;
  completedSteps: Set<TutorialStepId>;
}

export function PlayableTutorialHubView({
  onStartLesson,
  completedSteps,
}: PlayableTutorialHubViewProps) {
  const [selectedStepIndex, setSelectedStepIndex] = useState<number>(0);

  const selectedStep = TUTORIAL_STEPS[selectedStepIndex] ?? TUTORIAL_STEPS[0];
  const currentAct =
    TUTORIAL_ACTS.find((a) => a.id === selectedStep.act) ?? TUTORIAL_ACTS[0];
  const actStepIndices = currentAct.stepIndices;
  const posInAct = Math.max(0, actStepIndices.indexOf(selectedStepIndex));

  const totalCompletedCount = useMemo(
    () => TUTORIAL_STEPS.filter((s) => completedSteps.has(s.id)).length,
    [completedSteps],
  );

  const matchingShopGuides = useMemo(() => {
    if (!selectedStep.requiredShops?.length) return [];
    const req = new Set(selectedStep.requiredShops);
    return TUTORIAL_SHOP_GUIDES.filter((g) => req.has(g.shopType));
  }, [selectedStep]);

  const schematicFlow = ACT_SCHEMATIC_FLOWS[currentAct.id];

  const handleSelectAct = (act: TutorialActDefinition) => {
    playSfxCue("ui_click");
    const firstIncomplete = act.stepIndices.find((idx) => {
      const step = TUTORIAL_STEPS[idx];
      return step ? !completedSteps.has(step.id) : false;
    });
    setSelectedStepIndex(firstIncomplete ?? act.stepIndices[0] ?? 0);
  };

  return (
    <IgwOrnateFrame className="igw-view-enter mx-auto w-full max-w-6xl p-4 sm:p-6">
      <IgwLaurelTitle
        title="TUTORIAL"
        subtitle="Learn the systems of Infinite Grail War."
      />

      {/* Scenic Header Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d4af6a]/35 bg-gradient-to-r from-[#28131d]/85 via-[#0e1429]/92 to-[#1f1710]/85 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-[#f6d77d]/50 bg-[#f6d77d]/12 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.18em] text-[#f6d77d] uppercase">
            100% Offline · Scripted Bots
          </span>
          <span className="text-[#ded3ba]">
            Interactive Fuyuki Field Manual across 5 Playable Acts and all 9 City Shops.
          </span>
        </div>
        <div className="font-mono text-[11px] font-semibold text-[#f6d77d]">
          {totalCompletedCount} / {TUTORIAL_STEPS.length} Lessons Complete
        </div>
      </div>

      {/* Main 2-Column Hub */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Sidebar: 5 Playable Acts */}
        <aside className="space-y-2.5 lg:col-span-4">
          {TUTORIAL_ACTS.map((act) => {
            const active = act.id === currentAct.id;
            const doneCount = act.stepIndices.filter((idx) => {
              const st = TUTORIAL_STEPS[idx];
              return st ? completedSteps.has(st.id) : false;
            }).length;
            const totalCount = act.stepIndices.length;
            const actComplete = doneCount === totalCount && totalCount > 0;

            return (
              <button
                key={act.id}
                type="button"
                onClick={() => handleSelectAct(act)}
                className={`w-full cursor-pointer rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-[#f6d77d]/85 bg-gradient-to-r from-[#2c1922]/90 to-[#13182d]/95 text-[#fff2cc] shadow-[0_0_18px_rgba(246,215,125,0.24)]"
                    : "border-[#d4af6a]/25 bg-[#0b0f1f]/80 text-[#c2b79c] hover:border-[#d4af6a]/60 hover:text-[#f6dfa4]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-black/45 ${
                        active ? "border-[#f6d77d]/70 text-[#f6d77d]" : "border-[#d4af6a]/30 text-[#d4af6a]"
                      }`}
                    >
                      <ActIcon kind={act.iconKind} className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-fate-serif text-xs font-bold tracking-wide">
                        {act.shortTitle}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#9ba3b4]">{act.subtitle}</div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px]">
                    <span
                      className={`rounded border px-1.5 py-0.5 ${
                        actComplete
                          ? "border-[#f6d77d]/60 bg-[#f6d77d]/15 text-[#f6d77d]"
                          : "border-white/15 bg-black/40 text-[#c9bda0]"
                      }`}
                    >
                      {doneCount}/{totalCount}
                    </span>
                    {actComplete ? (
                      <span
                        className="font-bold text-[#f6d77d]"
                        title="Act Complete"
                        aria-label="Act Complete"
                      >
                        ✓
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Panel: Selected Lesson Details */}
        <section className="flex flex-col justify-between rounded-xl border border-[#d4af6a]/35 bg-[#090d1b]/90 p-4 sm:p-5 lg:col-span-8">
          <div className="space-y-4">
            {/* Lesson Header */}
            <div className="border-b border-[#d4af6a]/25 pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#d4af6a]">
                  ACT {ACT_ROMAN[currentAct.id]} — LESSON {posInAct + 1} OF {actStepIndices.length}
                </span>
                {completedSteps.has(selectedStep.id) ? (
                  <span className="rounded-full border border-[#f6d77d]/55 bg-[#f6d77d]/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#f6d77d] uppercase">
                    Completed ✓
                  </span>
                ) : (
                  <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#9ba3b4] uppercase">
                    Step {selectedStep.stepNumber} / {selectedStep.totalSteps}
                  </span>
                )}
              </div>

              <h3 className="font-fate-serif mt-1.5 text-xl font-bold text-[#fff2cc]">
                {selectedStep.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#d7cfbc]">
                {selectedStep.summary}
              </p>
            </div>

            {/* Visual Fate Schematic Flow */}
            <div className="rounded-xl border border-[#d4af6a]/25 bg-[#0e1326]/85 px-3.5 py-3">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af6a]">
                Tactical Loop Schematic
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {schematicFlow.map((node, idx) => (
                  <div key={node} className="flex items-center gap-2">
                    <span className="rounded-lg border border-[#d4af6a]/40 bg-black/45 px-2.5 py-1 font-semibold text-[#f6eedc]">
                      {node}
                    </span>
                    {idx < schematicFlow.length - 1 ? (
                      <span aria-hidden="true" className="text-[#f6d77d]">
                        →
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            {/* Learning Objectives Checklist */}
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af6a]">
                Learning Objectives
              </div>
              <ul className="space-y-1.5 text-xs text-[#d7cfbc]">
                {selectedStep.bulletPoints.map((bp, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-[#f6d77d]" />
                    <span>{bp}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                <strong>Objective: </strong>
                {selectedStep.objectiveLabel}
              </div>
            </div>

            {/* Practice Kit Highlight Card */}
            <div className="rounded-xl border border-[#d4af6a]/30 bg-gradient-to-br from-[#191524]/90 to-[#0c1020]/95 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-fate-serif text-xs font-bold tracking-wider text-[#f6d77d] uppercase">
                  Practice Kit
                </span>
                {selectedStep.focusHint ? (
                  <span className="rounded border border-[#d4af6a]/30 bg-black/40 px-2 py-0.5 text-[10px] text-[#ded3ba]">
                    {selectedStep.focusHint}
                  </span>
                ) : null}
              </div>

              {selectedStep.tip ? (
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#cfc6b0]">
                  <strong className="text-[#f6d77d]">Field Tip: </strong>
                  {selectedStep.tip}
                </p>
              ) : null}

              {matchingShopGuides.length > 0 ? (
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {matchingShopGuides.map((shop) => (
                    <div
                      key={shop.shopType}
                      className="rounded-lg border border-white/10 bg-black/40 p-2 text-[11px]"
                    >
                      <div className="font-semibold text-[#f6eedc]">
                        {shop.name} <span className="text-[#9ba3b4]">(S{shop.sectorId})</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#b8b09c]">{shop.purpose}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Bottom Pager + Start Lesson CTA */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#d4af6a]/25 pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={selectedStepIndex <= 0}
                onClick={() => {
                  playSfxCue("ui_click");
                  setSelectedStepIndex((prev) => Math.max(0, prev - 1));
                }}
                className="cursor-pointer rounded-lg border border-[#d4af6a]/35 bg-[#0c1020] px-3 py-1.5 text-xs font-semibold text-[#ded3ba] transition hover:border-[#f6d77d]/70 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                &lt; Prev Lesson
              </button>

              {/* Diamond Pager Dots */}
              <div className="flex items-center gap-1.5 px-1" aria-label="Act lesson selector">
                {actStepIndices.map((idx) => {
                  const isCurrent = idx === selectedStepIndex;
                  const st = TUTORIAL_STEPS[idx];
                  const isDone = st ? completedSteps.has(st.id) : false;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        playSfxCue("ui_click");
                        setSelectedStepIndex(idx);
                      }}
                      title={st?.title}
                      className={`cursor-pointer text-sm leading-none transition ${
                        isCurrent
                          ? "scale-110 text-[#f6d77d]"
                          : isDone
                            ? "text-[#d4af6a]/85 hover:text-[#f6d77d]"
                            : "text-[#6d7688] hover:text-[#cfc3a3]"
                      }`}
                    >
                      {isCurrent ? "◆" : "◇"}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={selectedStepIndex >= TUTORIAL_STEPS.length - 1}
                onClick={() => {
                  playSfxCue("ui_click");
                  setSelectedStepIndex((prev) =>
                    Math.min(TUTORIAL_STEPS.length - 1, prev + 1),
                  );
                }}
                className="cursor-pointer rounded-lg border border-[#d4af6a]/35 bg-[#0c1020] px-3 py-1.5 text-xs font-semibold text-[#ded3ba] transition hover:border-[#f6d77d]/70 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next Lesson &gt;
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playSfxCue("ui_click");
                onStartLesson(selectedStepIndex);
              }}
              className="igw-btn-gold cursor-pointer rounded-lg px-5 py-2 text-xs uppercase"
            >
              Start Lesson &gt;
            </button>
          </div>
        </section>
      </div>
    </IgwOrnateFrame>
  );
}
