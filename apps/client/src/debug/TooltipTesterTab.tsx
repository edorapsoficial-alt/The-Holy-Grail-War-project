import { useMemo, useState } from "react";
import {
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  SEMANTIC_COLORS,
  type SemanticTokenType,
  type SkillPreviewActorContext,
} from "@hgw/shared";
import { SemanticTagBadge, SemanticText } from "../ui/SemanticText.js";
import { SkillTooltipContent, SkillTooltipTrigger } from "../ui/SkillTooltip.js";

const DEBUG_TOOLS_ENABLED = import.meta.env.VITE_ENABLE_DEBUG_TOOLS === "true";

const DEFAULT_PLAYGROUND_TEXT =
  "{{np:[NOBLE PHANTASM]}} Deals {{phys:65 (+85% STR)}} + {{mag:50 (+95% MC)}}, boosts {{prec:+15% AIM}}, restores {{hp:40 HP}}, adds {{int:+20% Notebook}}, inflicts {{cc:[CC: Rooted 1t]}}, grants {{buff:[BUFF: +2 Mov]}}, applies {{debuff:[DEBUFF: -15% AGI]}}, raises {{shield:[SHIELD: 120 HP]}}, grants {{util:[VISION: Radius 5]}}, and costs {{cost:1 Origin Bullet + 30 Mana}}.";

interface TooltipTesterTabProps {
  selectedMasterId: string;
  selectedServantId: string;
}

/**
 * DevPanel tab for verifying all 12 semantic color tokens, inspecting side-by-side
 * Master & Servant tooltips (Simplified vs Hold [Alt] Detailed + live Skill Damage),
 * and live-testing custom {{token:...}} markup strings.
 */
export function TooltipTesterTab({
  selectedMasterId,
  selectedServantId,
}: TooltipTesterTabProps) {
  const [customMarkup, setCustomMarkup] = useState(DEFAULT_PLAYGROUND_TEXT);
  const [masterStatBonus, setMasterStatBonus] = useState(0);
  const [servantStatBonus, setServantStatBonus] = useState(0);
  const [forceDetailedPreview, setForceDetailedPreview] = useState(false);

  const activeMaster =
    FATE_ZERO_MASTERS.find((m) => m.id === selectedMasterId) ?? FATE_ZERO_MASTERS[0];
  const activeServant =
    FATE_ZERO_SERVANTS.find((s) => s.id === selectedServantId) ?? FATE_ZERO_SERVANTS[0];

  const masterPreviewContext = useMemo<SkillPreviewActorContext>(
    () => ({
      actorKind: "MASTER",
      actorId: activeMaster.id,
      masterStats: {
        ...activeMaster.stats,
        str: activeMaster.stats.str + masterStatBonus,
        mc: activeMaster.stats.mc + masterStatBonus,
        aim: activeMaster.stats.aim + masterStatBonus,
      },
    }),
    [activeMaster, masterStatBonus],
  );

  const servantPreviewContext = useMemo<SkillPreviewActorContext>(
    () => ({
      actorKind: "SERVANT",
      actorId: activeServant.id,
      servantStats: {
        ...activeServant.stats,
        str: activeServant.stats.str + servantStatBonus,
        mana: activeServant.stats.mana + servantStatBonus,
      },
    }),
    [activeServant, servantStatBonus],
  );

  if (!DEBUG_TOOLS_ENABLED) return null;

  const masterSkill = activeMaster.skills[1];
  const servantNp = activeServant.noblePhantasm;
  const tokenEntries = Object.entries(SEMANTIC_COLORS) as Array<
    [SemanticTokenType, (typeof SEMANTIC_COLORS)[SemanticTokenType]]
  >;

  return (
    <div className="space-y-4 text-xs">
      {/* Live Skill Damage & Simplified/Alt Mode Controls */}
      <div className="rounded-lg border border-amber-400/35 bg-[#121722] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-wider text-amber-300">
            Live Skill Damage &amp; Alt Preview Controls
          </span>
          <button
            type="button"
            onClick={() => {
              setMasterStatBonus(0);
              setServantStatBonus(0);
              setForceDetailedPreview(false);
            }}
            className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-[#b8b09c] hover:bg-white/10"
          >
            Reset
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMasterStatBonus((v) => v + 50)}
            className="rounded border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            +50 Master STR/MC/AIM ({masterStatBonus >= 0 ? `+${masterStatBonus}` : masterStatBonus})
          </button>
          <button
            type="button"
            onClick={() => setServantStatBonus((v) => v + 200)}
            className="rounded border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            +200 Servant STR/MAN ({servantStatBonus >= 0 ? `+${servantStatBonus}` : servantStatBonus})
          </button>
          <button
            type="button"
            onClick={() => setForceDetailedPreview((v) => !v)}
            className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
              forceDetailedPreview
                ? "border-emerald-400/70 bg-emerald-500/25 text-emerald-100"
                : "border-white/20 bg-white/5 text-[#cbd5e1] hover:bg-white/10"
            }`}
          >
            {forceDetailedPreview ? "Detailed [Alt] Forced: ON" : "Toggle [Alt] Detailed Preview"}
          </button>
        </div>
      </div>

      {/* 12-Token Reference Grid */}
      <div className="rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[#d7cfbc]">
            12 Semantic Color Tokens
          </span>
          <span className="font-mono text-[10px] text-[#8f98a8]">
            {"{{token:text}}"}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {tokenEntries.map(([token, meta]) => (
            <div
              key={token}
              className="flex items-center justify-between rounded border border-white/5 bg-black/30 px-2 py-1.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-3 w-3 shrink-0 rounded-sm border border-white/20"
                  style={{ backgroundColor: meta.hex }}
                />
                <code className="text-[11px] text-[#e7dec8]">{token}</code>
                <span className="font-mono text-[10px] text-[#7e8799]">{meta.hex}</span>
              </div>
              <SemanticTagBadge tag={token} />
            </div>
          ))}
        </div>
      </div>

      {/* Hover Boundary Test Triggers */}
      <div className="rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="mb-2 font-bold uppercase tracking-wider text-[#d7cfbc]">
          Floating Hover Boundary Test
        </div>
        <p className="mb-2 text-[11px] text-[#8f98a8]">
          Hover or focus these slots near panel edges to verify viewport clamping (hold [Alt] for full):
        </p>
        <div className="flex items-center justify-between gap-2">
          <SkillTooltipTrigger
            skill={masterSkill}
            ownerLabel={activeMaster.title}
            previewContext={masterPreviewContext}
            forceDetailed={forceDetailedPreview}
          >
            <button
              type="button"
              className="rounded border border-[#c8aa6e]/50 bg-[#181f2e] px-2.5 py-1.5 text-[11px] font-semibold text-[#f4ecd8] hover:border-[#c8aa6e]"
            >
              Hover Master Skill
            </button>
          </SkillTooltipTrigger>

          <SkillTooltipTrigger
            skill={servantNp}
            ownerLabel={activeServant.trueName}
            previewContext={servantPreviewContext}
            forceDetailed={forceDetailedPreview}
          >
            <button
              type="button"
              className="rounded border border-[#facc15]/50 bg-[#1f1c11] px-2.5 py-1.5 text-[11px] font-semibold text-[#facc15] hover:border-[#facc15]"
            >
              Hover Servant NP
            </button>
          </SkillTooltipTrigger>
        </div>
      </div>

      {/* Side-by-Side Inline Master vs Servant Previews */}
      <div className="rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="mb-2 font-bold uppercase tracking-wider text-[#d7cfbc]">
          Side-by-Side Tooltip Comparison
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="min-w-0 flex-1">
            <SkillTooltipContent
              skill={masterSkill}
              ownerLabel={activeMaster.title}
              previewContext={masterPreviewContext}
              forceDetailed={forceDetailedPreview}
            />
          </div>
          <div className="min-w-0 flex-1">
            <SkillTooltipContent
              skill={servantNp}
              ownerLabel={activeServant.trueName}
              previewContext={servantPreviewContext}
              forceDetailed={forceDetailedPreview}
            />
          </div>
        </div>
      </div>

      {/* Custom Semantic Markup Playground */}
      <div className="space-y-2 rounded-lg border border-white/10 bg-[#121722] p-3">
        <div className="flex items-center justify-between">
          <span className="font-bold uppercase tracking-wider text-[#d7cfbc]">
            Markup Playground
          </span>
          <button
            type="button"
            onClick={() => setCustomMarkup(DEFAULT_PLAYGROUND_TEXT)}
            className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-[#b8b09c] hover:bg-white/10"
          >
            Reset Sample
          </button>
        </div>
        <textarea
          rows={3}
          value={customMarkup}
          onChange={(e) => setCustomMarkup(e.target.value)}
          className="w-full rounded border border-white/15 bg-black/40 p-2 font-mono text-[11px] text-[#e7dec8] focus:border-amber-400/60 focus:outline-none"
        />
        <div className="rounded border border-[#c8aa6e]/25 bg-[#0b0e14] p-2.5 text-xs leading-relaxed">
          <SemanticText text={customMarkup} />
        </div>
      </div>
    </div>
  );
}
