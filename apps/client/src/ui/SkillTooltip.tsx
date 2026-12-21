import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  computeLiveSkillPreview,
  type SkillDefinition,
  type SkillPreviewActorContext,
} from "@hgw/shared";
import { SemanticTagBadge, SemanticText } from "./SemanticText.js";

/**
 * Tracks whether the user is currently holding the Alt key for detailed tooltip mode.
 */
export function useAltKeyHeld(): boolean {
  const [altHeld, setAltHeld] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Alt") {
        setAltHeld(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Alt") {
        setAltHeld(false);
      }
    };
    const onBlur = () => setAltHeld(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  return altHeld;
}

interface SkillTooltipContentProps {
  skill: SkillDefinition;
  ownerLabel?: string;
  previewContext?: SkillPreviewActorContext;
  forceDetailed?: boolean;
}

/**
 * Formatted tactical tooltip card shared between floating hover popovers,
 * Compendium previews, and the DevPanel Tooltip Tester.
 * Defaults to Simplified view with live calculated damage; holding [Alt] reveals
 * the full semantic formula breakdown.
 */
export function SkillTooltipContent({
  skill,
  ownerLabel,
  previewContext,
  forceDetailed = false,
}: SkillTooltipContentProps) {
  const altHeld = useAltKeyHeld();
  const isDetailed = forceDetailed || altHeld;
  const preview = computeLiveSkillPreview(skill, previewContext);

  const isNp = skill.slot === "NP";
  const slotLabel =
    skill.slot === "PASSIVE"
      ? "Passive"
      : skill.slot === "BASIC"
        ? "Basic Attack"
        : isNp
          ? "Noble Phantasm"
          : skill.slot.replace("SKILL_", "Skill ");

  return (
    <div
      className={`w-[340px] max-w-[90vw] rounded-lg border p-3.5 text-left shadow-2xl ${
        isNp
          ? "border-[#facc15]/60 bg-[#17150e] shadow-[#facc15]/10"
          : "border-[#c8aa6e]/45 bg-[#0e131d] shadow-black/70"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[10px] font-bold uppercase tracking-widest ${
                isNp ? "text-[#facc15]" : "text-[#c8aa6e]"
              }`}
            >
              {slotLabel}
            </span>
            {ownerLabel ? (
              <span className="text-[10px] text-[#7e8799]">· {ownerLabel}</span>
            ) : null}
            {isDetailed ? (
              <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1 py-0.2 text-[9px] font-bold uppercase tracking-wider text-amber-300">
                DETAILED [ALT]
              </span>
            ) : null}
          </div>
          <div className="font-fate-serif mt-0.5 text-sm font-bold text-[#f6eedc]">
            {skill.name}
          </div>
        </div>
        <span className="shrink-0 rounded border border-sky-400/30 bg-sky-400/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
          CD: {skill.cooldown}
        </span>
      </div>

      {/* Metadata strip */}
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 rounded bg-black/35 px-2.5 py-1.5 text-[11px]">
        <div>
          <span className="text-[#7e8799]">Range:</span>{" "}
          <span className="text-[#e7dec8]">{skill.range}</span>
        </div>
        <div>
          <span className="text-[#7e8799]">Area:</span>{" "}
          <span className="text-[#e7dec8]">{skill.area}</span>
        </div>
        <div className="col-span-2">
          <span className="text-[#7e8799]">Cost:</span>{" "}
          <span className="font-semibold text-[#f59e0b]">{skill.cost}</span>
        </div>
      </div>

      {/* Real-time live skill damage badge (shown in BOTH Simplified and Detailed modes) */}
      {preview.liveDamage !== null ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 rounded border border-rose-400/35 bg-rose-950/35 px-2.5 py-1.5 text-[11px]">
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

      {isDetailed ? (
        <>
          {/* Full Scaling line */}
          {skill.damageText !== "—" ? (
            <div className="mt-2 text-[11px] text-[#b8b09c]">
              <span className="font-semibold text-[#8c95a6]">Scaling: </span>
              {skill.damageText}
            </div>
          ) : null}

          {/* Full Semantic description */}
          <p className="mt-2 text-xs leading-relaxed text-[#ddd5c2]">
            <SemanticText text={skill.description} />
          </p>

          {/* Tag pills */}
          <div className="mt-2.5 flex flex-wrap gap-1 border-t border-white/10 pt-2">
            {skill.tags.map((tag, idx) => (
              <SemanticTagBadge key={`${tag}-${idx}`} tag={tag} />
            ))}
          </div>
        </>
      ) : (
        <>
          {/* Simplified tactical description */}
          <p className="mt-2 text-xs leading-relaxed text-[#ddd5c2]">
            {preview.simplifiedDescription}
          </p>

          {/* Subtle footer prompt */}
          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-1.5 text-[10px] text-[#8f98a8]">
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

interface SkillTooltipTriggerProps {
  skill: SkillDefinition;
  ownerLabel?: string;
  previewContext?: SkillPreviewActorContext;
  forceDetailed?: boolean;
  children: ReactNode;
}

/**
 * Hover and focus trigger that positions the floating tooltip inside the viewport
 * so it never clips past the top, bottom, left, or right screen boundaries.
 */
export function SkillTooltipTrigger({
  skill,
  ownerLabel,
  previewContext,
  forceDetailed,
  children,
}: SkillTooltipTriggerProps) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 });
  const altHeld = useAltKeyHeld();

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const tipEl = tooltipRef.current;
    if (!triggerEl || !tipEl) return;

    const tr = triggerEl.getBoundingClientRect();
    const tip = tipEl.getBoundingClientRect();
    const margin = 10;

    // Prefer placing above the trigger; flip below if insufficient space
    let top = tr.top - tip.height - margin;
    if (top < margin) {
      top = tr.bottom + margin;
    }
    if (top + tip.height > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - tip.height - margin);
    }

    // Center horizontally on trigger and clamp inside viewport
    let left = tr.left + tr.width / 2 - tip.width / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - tip.width - margin));

    setPos({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    }
  }, [open, altHeld, forceDetailed, previewContext, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleReposition = () => updatePosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, updatePosition]);

  return (
    <div
      ref={triggerRef}
      className="inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={tooltipRef}
              role="tooltip"
              style={{ top: pos.top, left: pos.left }}
              className="pointer-events-none fixed z-[80]"
            >
              <SkillTooltipContent
                skill={skill}
                ownerLabel={ownerLabel}
                previewContext={previewContext}
                forceDetailed={forceDetailed}
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
