import { useMemo } from "react";
import { VERSION as PIXI_VERSION } from "pixi.js";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  computeMasterDerived,
  computeServantDerived,
  getMasterRank,
  getServantRank,
  validateMasterPool,
  type MasterDefinition,
  type ServantDefinition,
  type SkillDefinition,
} from "@hgw/shared";
import { SemanticTagBadge, SemanticText } from "./SemanticText.js";
import { SkillTooltipTrigger } from "./SkillTooltip.js";
import { SkillIconTile } from "./icons/SkillIconSuite.js";

export type SandboxTab = "masters" | "servants";

interface CharacterSandboxProps {
  tab: SandboxTab;
  onTabChange: (tab: SandboxTab) => void;
  selectedMasterId: string;
  onSelectMaster: (id: string) => void;
  selectedServantId: string;
  onSelectServant: (id: string) => void;
  onOpenDebug: () => void;
  debugEnabled: boolean;
}

function StatBox({
  label,
  rank,
  rawValue,
  accent = "text-[#c8aa6e]",
}: {
  label: string;
  rank: string;
  rawValue: number;
  accent?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded border border-[#c8aa6e]/25 bg-[#121722] px-3 py-2.5 shadow-inner">
      <span className="text-[11px] font-medium uppercase tracking-wider text-[#9ba3b4]">
        {label}
      </span>
      <span className={`font-fate-serif mt-0.5 text-2xl font-bold ${accent}`}>{rank}</span>
      <span className="mt-0.5 text-[11px] font-mono text-[#7c8496]">{rawValue}</span>
    </div>
  );
}

function DerivedStatChip({
  label,
  value,
  sub,
  color = "text-[#e7dec8]",
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded border border-white/10 bg-[#11151f] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-[#8c95a6]">{label}</div>
      <div className={`mt-0.5 text-base font-bold ${color}`}>{value}</div>
      {sub ? <div className="text-[10px] text-[#737c8c]">{sub}</div> : null}
    </div>
  );
}

/**
 * Interactive HUD skill hotbar preview so players can hover any slot
 * to inspect the floating <SkillTooltip /> exactly as it appears in-match.
 */
function HudSkillHotbar({
  skills,
  ownerId,
  ownerLabel,
}: {
  skills: SkillDefinition[];
  ownerId: string;
  ownerLabel: string;
}) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-[#9ba3b4]">
        HUD Skill Hotbar Preview (Hover or Focus any Slot)
      </h3>
      <div className="flex flex-wrap gap-2 rounded-lg border border-[#c8aa6e]/25 bg-[#0b0e14] p-2.5">
        {skills.map((skill) => {
          const isNp = skill.slot === "NP";
          const isPassive = skill.slot === "PASSIVE";
          const shortKey = isPassive
            ? "P"
            : isNp
              ? "NP"
              : skill.slot.replace("SKILL_", "");

          return (
            <SkillTooltipTrigger
              key={skill.slot}
              skill={skill}
              ownerLabel={ownerLabel}
            >
              <button
                type="button"
                className={`flex min-w-[116px] items-center gap-2 rounded-md border px-2.5 py-2 text-left transition ${
                  isNp
                    ? "border-[#facc15]/55 bg-[#1b180e] hover:border-[#facc15]"
                    : isPassive
                      ? "border-[#14b8a6]/40 bg-[#0e191b] hover:border-[#14b8a6]"
                      : "border-[#c8aa6e]/35 bg-[#121722] hover:border-[#c8aa6e]"
                }`}
              >
                <SkillIconTile
                  iconId={`${ownerId}:${skill.slot}`}
                  label={skill.name}
                  hotkey={shortKey}
                  size="sm"
                  active={isNp}
                />
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-semibold text-[#f4ecd8]">
                    {skill.name}
                  </div>
                  <div className="truncate text-[10px] text-[#8f98a8]">
                    {skill.cost === "—" ? "Passive" : skill.cost}
                  </div>
                </div>
              </button>
            </SkillTooltipTrigger>
          );
        })}
      </div>
    </div>
  );
}

function SkillCard({ skill, ownerId }: { skill: SkillDefinition; ownerId: string }) {
  const slotLabel =
    skill.slot === "PASSIVE"
      ? "Passive"
      : skill.slot === "NP"
        ? "Noble Phantasm"
        : skill.slot.replace("SKILL_", "Skill ");

  const isNp = skill.slot === "NP";

  return (
    <div
      className={`rounded-lg border p-3.5 transition-colors ${
        isNp
          ? "border-[#facc15]/40 bg-[#1a1810]"
          : "border-[#c8aa6e]/20 bg-[#11151f] hover:border-[#c8aa6e]/40"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <SkillIconTile
            iconId={`${ownerId}:${skill.slot}`}
            label={skill.name}
            hotkey={skill.slot === "PASSIVE" ? "P" : skill.slot === "NP" ? "NP" : skill.slot.replace("SKILL_", "")}
            size="md"
            active={isNp}
          />
          <div>
            <span
              className={`text-[10px] font-bold uppercase tracking-widest ${
                isNp ? "text-[#facc15]" : "text-[#c8aa6e]"
              }`}
            >
              {slotLabel}
            </span>
            <h4 className="font-fate-serif text-base font-bold text-[#f4ecd8]">{skill.name}</h4>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {skill.tags.map((tag, idx) => (
            <SemanticTagBadge key={`${tag}-${idx}`} tag={tag} />
          ))}
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 rounded bg-black/25 px-2.5 py-1.5 text-xs sm:grid-cols-4">
        <div>
          <span className="text-[#7e8799]">Range:</span>{" "}
          <span className="text-[#d9d0ba]">{skill.range}</span>
        </div>
        <div>
          <span className="text-[#7e8799]">Area:</span>{" "}
          <span className="text-[#d9d0ba]">{skill.area}</span>
        </div>
        <div>
          <span className="text-[#7e8799]">Cost:</span>{" "}
          <span className="text-[#f59e0b]">{skill.cost}</span>
        </div>
        <div>
          <span className="text-[#7e8799]">CD:</span>{" "}
          <span className="text-[#93c5fd]">{skill.cooldown}</span>
        </div>
      </div>

      {skill.damageText !== "—" ? (
        <div className="mt-2 text-xs text-[#b8b09c]">
          <span className="font-semibold text-[#8c95a6]">Scaling / Value: </span>
          {skill.damageText}
        </div>
      ) : null}

      <p className="mt-2 text-sm leading-relaxed text-[#d7cfbc]">
        <SemanticText text={skill.description} />
      </p>
    </div>
  );
}

function MasterSheet({ master }: { master: MasterDefinition }) {
  const derived = useMemo(
    () => computeMasterDerived(master.stats, master.passiveFlags),
    [master],
  );
  const poolCheck = useMemo(() => validateMasterPool(master.stats), [master]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#c8aa6e]/20 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-[#c8aa6e]/40 bg-[#c8aa6e]/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-[#c8aa6e]">
              Master · Set 01 Fate/Zero
            </span>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-mono ${
                poolCheck.valid
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/40 bg-red-500/10 text-red-300"
              }`}
            >
              Pool: {poolCheck.total}/300 pts
            </span>
          </div>
          <h2 className="font-fate-serif mt-2 text-3xl font-bold text-[#f6eedc]">
            {master.title}
          </h2>
          <p className="text-sm text-[#a69e8c]">
            Archetype: <span className="font-semibold text-[#d7cfbc]">{master.canonName}</span> —{" "}
            {master.role}
          </p>
          <p className="mt-1 text-xs text-[#8f98a8]">
            <span className="font-semibold text-[#c8aa6e]">Starting Gear:</span>{" "}
            {master.startingGear}
          </p>
        </div>
      </div>

      {/* Parameter blocks styled after classic Fate character sheets */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-[#9ba3b4]">
          Master Parameters (0–100 · Ranks E- to S+)
        </h3>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          <StatBox
            label="Strength"
            rank={getMasterRank(master.stats.str)}
            rawValue={master.stats.str}
            accent="text-[#f97316]"
          />
          <StatBox
            label="Agility"
            rank={getMasterRank(master.stats.agi)}
            rawValue={master.stats.agi}
            accent="text-[#eab308]"
          />
          <StatBox
            label="Magic Circuit"
            rank={getMasterRank(master.stats.mc)}
            rawValue={master.stats.mc}
            accent="text-[#3b82f6]"
          />
          <StatBox
            label="Endurance"
            rank={getMasterRank(master.stats.end)}
            rawValue={master.stats.end}
            accent="text-[#22c55e]"
          />
          <StatBox
            label="Intelligence"
            rank={getMasterRank(master.stats.int)}
            rawValue={master.stats.int}
            accent="text-[#8b5cf6]"
          />
          <StatBox
            label="Aim"
            rank={getMasterRank(master.stats.aim)}
            rawValue={master.stats.aim}
            accent="text-[#eab308]"
          />
        </div>
      </div>

      {/* Derived status summary */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-[#9ba3b4]">
          Derived Status (Base 100 / 100 / 100)
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
          <DerivedStatChip
            label="Max HP"
            value={`${derived.hpMax}`}
            sub={master.passiveFlags?.kireiScaling ? "END × 4.5 (Passive)" : "100 + END × 2.5"}
            color="text-[#22c55e]"
          />
          <DerivedStatChip
            label="Max Mana"
            value={`${derived.manaMax}`}
            sub="100 + MC × 3.0"
            color="text-[#3b82f6]"
          />
          <DerivedStatChip
            label="Max Stamina"
            value={`${derived.staminaMax}`}
            sub={master.passiveFlags?.kireiScaling ? "END × 3.0 (Passive)" : "100 + END × 1.5"}
            color="text-[#f59e0b]"
          />
          <DerivedStatChip
            label="Hit M / R"
            value={`${derived.hitMelee}% / ${derived.hitRanged}%`}
            sub={`Basic: ${derived.basicAttackDamage} Physical`}
            color="text-[#eab308]"
          />
          <DerivedStatChip
            label="Dodge / END Red."
            value={`${derived.dodge}% / -${derived.endDamageReduction}%`}
            sub={`Combat ${derived.mov} (Sprint ${derived.combatSprintMov}) · Expl ${derived.explorationMov} (${derived.explorationSprintMov})`}
            color="text-[#38bdf8]"
          />
          <DerivedStatChip
            label="Notebook"
            value={`${derived.notebookSpeed}x`}
            sub={
              master.passiveFlags?.waverNotebookBonus
                ? "INT + 0.25x Passive"
                : "0.70 + INT × 0.008"
            }
            color="text-[#8b5cf6]"
          />
        </div>
      </div>

      {/* HUD Hotbar Tooltip Preview */}
      <HudSkillHotbar
        skills={[master.passive, ...master.skills]}
        ownerId={master.id}
        ownerLabel={master.title}
      />

      {/* Full skill kit */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-[#9ba3b4]">
          Skill Kit (1 Passive + 4 Active Skills)
        </h3>
        <SkillCard skill={master.passive} ownerId={master.id} />
        {master.skills.map((skill) => (
          <SkillCard key={skill.slot} skill={skill} ownerId={master.id} />
        ))}
      </div>
    </div>
  );
}

function ServantSheet({ servant }: { servant: ServantDefinition }) {
  const derived = useMemo(
    () => computeServantDerived(servant.stats, servant),
    [servant],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#c8aa6e]/20 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-[#facc15]/40 bg-[#facc15]/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-[#facc15]">
              {servant.servantClass} · Set 01
            </span>
            <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-mono text-[#c5ccd9]">
              Tether: {derived.tetherRange} tiles
            </span>
          </div>
          <h2 className="font-fate-serif mt-2 text-3xl font-bold text-[#f6eedc]">
            {servant.trueName}
          </h2>
          <p className="text-sm text-[#a69e8c]">{servant.style}</p>
          <p className="mt-1 text-xs text-[#8f98a8]">
            <span className="font-semibold text-[#c8aa6e]">Basic Attack:</span>{" "}
            {servant.basicAttackText}
          </p>
        </div>
      </div>

      {/* Servant parameter blocks */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-[#9ba3b4]">
          Servant Parameters (0–1000 · Ranks E- to S+)
        </h3>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          <StatBox
            label="Strength"
            rank={getServantRank(servant.stats.str)}
            rawValue={servant.stats.str}
            accent="text-[#f97316]"
          />
          <StatBox
            label="Endurance"
            rank={getServantRank(servant.stats.end)}
            rawValue={servant.stats.end}
            accent="text-[#22c55e]"
          />
          <StatBox
            label="Agility"
            rank={getServantRank(servant.stats.agi)}
            rawValue={servant.stats.agi}
            accent="text-[#eab308]"
          />
          <StatBox
            label="Mana"
            rank={getServantRank(servant.stats.mana)}
            rawValue={servant.stats.mana}
            accent="text-[#3b82f6]"
          />
          <StatBox
            label="Luck"
            rank={getServantRank(servant.stats.lck)}
            rawValue={servant.stats.lck}
            accent="text-[#10b981]"
          />
          <StatBox
            label="Aim"
            rank={getServantRank(servant.stats.aim)}
            rawValue={servant.stats.aim}
            accent="text-[#eab308]"
          />
        </div>
      </div>

      {/* Derived and tertiary stats */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-[#9ba3b4]">
          Derived & Tertiary Stats (Base 300 / 300)
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
          <DerivedStatChip
            label="Max HP"
            value={`${derived.hpMax}`}
            sub="300 + END × 1.0"
            color="text-[#22c55e]"
          />
          <DerivedStatChip
            label="Max Mana"
            value={`${derived.manaMax}`}
            sub="300 + MANA × 0.8"
            color="text-[#3b82f6]"
          />
          <DerivedStatChip
            label="Mov / Range"
            value={`${derived.mov}${servant.movDismounted ? ` (${servant.movDismounted} on foot)` : ""} / R${derived.range}`}
            sub={`Expl: ${derived.explorationMov}t · Tether: ${derived.tetherRange}t`}
            color="text-[#14b8a6]"
          />
          <DerivedStatChip
            label="Hit M / R"
            value={`${derived.hitMelee}% / ${derived.hitRanged}%`}
            sub={`Crit / CC Resist: ${derived.critAndCcResist}%`}
            color="text-[#eab308]"
          />
          <DerivedStatChip
            label="Dodge / END Red."
            value={`${derived.dodge}% / -${derived.endDamageReduction}%`}
            sub={`Base Melee: ${derived.basicMeleeDamage}`}
            color="text-[#38bdf8]"
          />
        </div>
      </div>

      {/* HUD Hotbar Tooltip Preview */}
      <HudSkillHotbar
        skills={[servant.passive, ...servant.skills, servant.noblePhantasm]}
        ownerId={servant.id}
        ownerLabel={servant.trueName}
      />

      {/* Passive + 4 skills + Noble Phantasm */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-[#9ba3b4]">
          Servant Kit (1 Passive + 4 Skills + Noble Phantasm)
        </h3>
        <SkillCard skill={servant.passive} ownerId={servant.id} />
        {servant.skills.map((skill) => (
          <SkillCard key={skill.slot} skill={skill} ownerId={servant.id} />
        ))}
        <SkillCard skill={servant.noblePhantasm} ownerId={servant.id} />
      </div>
    </div>
  );
}

export function CharacterSandbox({
  tab,
  onTabChange,
  selectedMasterId,
  onSelectMaster,
  selectedServantId,
  onSelectServant,
  onOpenDebug,
  debugEnabled,
}: CharacterSandboxProps) {
  const activeMaster =
    FATE_ZERO_MASTERS.find((m) => m.id === selectedMasterId) ?? FATE_ZERO_MASTERS[0];
  const activeServant =
    FATE_ZERO_SERVANTS.find((s) => s.id === selectedServantId) ?? FATE_ZERO_SERVANTS[0];

  return (
    <div className="min-h-screen bg-[#0b0e14] text-[#e7dec8]">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#c8aa6e]/25 bg-[#0d1119]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded border border-[#c8aa6e]/50 bg-[#c8aa6e]/10 font-fate-serif text-lg font-bold text-[#c8aa6e]">
              聖
            </div>
            <div>
              <h1 className="font-fate-serif text-lg font-bold tracking-wide text-[#f4ecd8]">
                The Holy Grail War — Character Sandbox
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8d96a8]">
                <span>State 1 · Subphase 1.1.2</span>
                <span>•</span>
                <span className="text-emerald-400">@hgw/shared OK</span>
                <span>•</span>
                <span className="text-sky-400">PixiJS v{PIXI_VERSION}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-[#c8aa6e]/30 bg-[#121722] p-0.5">
              <button
                type="button"
                onClick={() => onTabChange("masters")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === "masters"
                    ? "bg-[#c8aa6e] text-[#0b0e14]"
                    : "text-[#b6ad99] hover:text-white"
                }`}
              >
                7 Masters (Set 01)
              </button>
              <button
                type="button"
                onClick={() => onTabChange("servants")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === "servants"
                    ? "bg-[#c8aa6e] text-[#0b0e14]"
                    : "text-[#b6ad99] hover:text-white"
                }`}
              >
                8 Servants (Set 01)
              </button>
            </div>

            {debugEnabled ? (
              <button
                type="button"
                onClick={onOpenDebug}
                className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
              >
                [F9] DevPanel
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 py-6 lg:grid-cols-[280px_1fr]">
        {/* Sidebar Character Selector */}
        <aside className="space-y-2">
          <div className="px-1 text-[11px] font-bold uppercase tracking-widest text-[#8f98a8]">
            {tab === "masters" ? "Master Archetypes" : "Classes & Servants"}
          </div>
          {tab === "masters"
            ? FATE_ZERO_MASTERS.map((m) => {
                const selected = m.id === activeMaster.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMaster(m.id)}
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      selected
                        ? "border-[#c8aa6e] bg-[#171d2b] shadow-lg shadow-[#c8aa6e]/5"
                        : "border-white/10 bg-[#11151f] hover:border-[#c8aa6e]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-fate-serif text-sm font-bold text-[#f4ecd8]">
                        {m.title}
                      </span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-[#c8aa6e]">
                        300
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#8f98a8]">{m.canonName}</div>
                  </button>
                );
              })
            : FATE_ZERO_SERVANTS.map((s) => {
                const selected = s.id === activeServant.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onSelectServant(s.id)}
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      selected
                        ? "border-[#facc15]/80 bg-[#1a1c26] shadow-lg shadow-[#facc15]/5"
                        : "border-white/10 bg-[#11151f] hover:border-[#c8aa6e]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-fate-serif text-sm font-bold text-[#f4ecd8]">
                        {s.trueName}
                      </span>
                      <span className="rounded bg-[#facc15]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#facc15]">
                        {s.servantClass}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#8f98a8]">
                      Mov {s.mov} (Expl {s.mov * 2}) · R{s.range} · Tether {s.tetherRange}
                    </div>
                  </button>
                );
              })}
        </aside>

        {/* Sheet Panel */}
        <section className="rounded-xl border border-[#c8aa6e]/25 bg-[#0e131d] p-5 shadow-2xl">
          {tab === "masters" ? (
            <MasterSheet master={activeMaster} />
          ) : (
            <ServantSheet servant={activeServant} />
          )}
        </section>
      </main>
    </div>
  );
}
