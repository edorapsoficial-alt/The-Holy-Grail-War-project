import { useMemo, useState } from "react";
import type { ShopType } from "@hgw/shared";
import {
  TUTORIAL_SHOP_GUIDES,
  TUTORIAL_STEPS,
  getCompletedTutorialSteps,
  getTutorialActForStep,
  isLastStepOfAct,
} from "./tutorialSteps.js";
import type { TutorialActId, TutorialShopGuideEntry, TutorialStepDefinition } from "./tutorialTypes.js";

export interface TutorialCoachOverlayProps {
  stepIndex: number;
  stepCompleted: boolean;
  actCompleted: boolean;
  completedChecklistIds: string[];
  visitedShops: ShopType[];
  onSelectStep: (index: number) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onStartNextAct: () => void;
  onReplayCurrentAct: () => void;
  onReturnToTutorialMenu: () => void;
  onSimulateDeathstruck: () => void;
  onTeleportAndOpenShop: (shopType: ShopType) => void;
  onOpenContracts: () => void;
  onPreviewEndgame: (day: 10 | 12 | 14) => void;
  onCompleteTutorial: () => void;
  onExitTutorial: () => void;
  activeEndgamePreviewDay?: 10 | 12 | 14 | null;
}

const ACT_ROMAN: Record<TutorialActId, string> = {
  1: "ACT I",
  2: "ACT II",
  3: "ACT III",
  4: "ACT IV",
  5: "ACT V",
};

const ROMAN_NUMERAL: Record<TutorialActId, string> = {
  1: "I",
  2: "II",
  3: "III",
  4: "IV",
  5: "V",
};

const SHOP_GUIDE_BY_TYPE: Record<ShopType, TutorialShopGuideEntry> = TUTORIAL_SHOP_GUIDES.reduce(
  (acc, entry) => {
    acc[entry.shopType] = entry;
    return acc;
  },
  {} as Record<ShopType, TutorialShopGuideEntry>,
);

/**
 * Interactive Fate-styled Fuyuki Field Manual overlay.
 * Positioned below SectorPlaqueHud (top-16 left-3) so it never overlaps
 * TopWarClockHud, BottomActionHud, or TurnPhaseBanner.
 */
export function TutorialCoachOverlay({
  stepIndex,
  stepCompleted,
  actCompleted,
  completedChecklistIds,
  visitedShops,
  onSelectStep,
  onPrevStep,
  onNextStep,
  onStartNextAct,
  onReplayCurrentAct,
  onReturnToTutorialMenu,
  onSimulateDeathstruck,
  onTeleportAndOpenShop,
  onOpenContracts,
  onPreviewEndgame,
  onCompleteTutorial,
  onExitTutorial: _onExitTutorial,
  activeEndgamePreviewDay = null,
}: TutorialCoachOverlayProps) {
  const [minimized, setMinimized] = useState(false);
  const [chapterMenuOpen, setChapterMenuOpen] = useState(false);
  const [localPreviewDay, setLocalPreviewDay] = useState<10 | 12 | 14 | null>(null);

  const clampedIndex = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
  const step: TutorialStepDefinition = TUTORIAL_STEPS[clampedIndex]!;
  const currentAct = getTutorialActForStep(clampedIndex);
  const isFirstInAct = step.lessonInAct === 1;
  const isLastInAct = isLastStepOfAct(clampedIndex);
  const effectivePreviewDay = activeEndgamePreviewDay ?? localPreviewDay;

  const currentActItems = useMemo(() => {
    return currentAct.stepIndices
      .map((index) => {
        const entry = TUTORIAL_STEPS[index];
        return entry ? { index, step: entry } : null;
      })
      .filter((item): item is { index: number; step: TutorialStepDefinition } => item !== null);
  }, [currentAct]);

  const completedChecklistSet = useMemo(
    () => new Set(completedChecklistIds),
    [completedChecklistIds],
  );
  const firstIncompleteChecklistIdx = useMemo(
    () => step.clickChecklist.findIndex((item) => !completedChecklistSet.has(item.id)),
    [step.clickChecklist, completedChecklistSet],
  );

  const completedSteps = getCompletedTutorialSteps();

  const requiredShopGuides = useMemo(() => {
    if (!step.requiredShops || step.requiredShops.length === 0) {
      return [];
    }
    return step.requiredShops
      .map((shopType) => SHOP_GUIDE_BY_TYPE[shopType])
      .filter((entry): entry is TutorialShopGuideEntry => Boolean(entry));
  }, [step.requiredShops]);

  const handlePreviewDay = (day: 10 | 12 | 14) => {
    setLocalPreviewDay(day);
    onPreviewEndgame(day);
  };

  if (minimized) {
    return (
      <div
        data-hud-zone="tutorial-coach"
        className="fixed top-16 left-3 z-35"
      >
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="fate-panel flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[#f3e6c8] shadow-xl transition hover:border-amber-300/70 hover:text-amber-100"
          title="Expand Tutorial Guide"
        >
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              stepCompleted
                ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                : "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]"
            }`}
          />
          <span className="font-fate-serif tracking-wide">
            {ACT_ROMAN[step.act]} · Lesson {step.lessonInAct}/{step.totalLessonsInAct}
          </span>
          <span className="text-[10px] text-[#c8aa6e]">Expand ▾</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      data-hud-zone="tutorial-coach"
      aria-label="Fuyuki Field Manual Tutorial Coach"
      className="fate-panel fixed top-16 left-3 z-35 flex max-h-[calc(100vh-11rem)] w-[min(92vw,23rem)] flex-col overflow-hidden rounded-xl backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <span className="rounded border border-[#c8aa6e]/40 bg-[#c8aa6e]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#e7dec8]">
            {ACT_ROMAN[step.act]} · LESSON {step.lessonInAct} / {step.totalLessonsInAct}
          </span>
          {stepCompleted ? (
            <span className="rounded border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
              ✓ Ready
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setChapterMenuOpen((prev) => !prev)}
          className="rounded border border-[#c8aa6e]/35 bg-slate-900/70 px-2 py-1 text-[11px] font-medium text-[#e7dec8] transition hover:border-amber-300/60 hover:text-amber-100"
          aria-expanded={chapterMenuOpen}
        >
          Chapters {chapterMenuOpen ? "▴" : "▾"}
        </button>
      </div>

      {/* Collapsible Act-Scoped Chapter Jump Menu */}
      {chapterMenuOpen ? (
        <div className="mx-3 mb-2 max-h-56 overflow-y-auto rounded-lg border border-[#c8aa6e]/30 bg-slate-950/90 p-2 shadow-inner">
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c8aa6e]">
              {currentAct.shortTitle}
            </span>
            <span className="text-[10px] text-slate-400">
              {currentActItems.length} Lessons
            </span>
          </div>
          <div className="space-y-0.5">
            {currentActItems.map(({ index, step: entry }) => {
              const isCurrent = index === clampedIndex;
              const isDone = completedSteps.has(entry.id);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    onSelectStep(index);
                    setChapterMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-[11px] transition ${
                    isCurrent
                      ? "border border-amber-400/55 bg-amber-400/15 font-semibold text-amber-100"
                      : "text-slate-300 hover:bg-slate-800/75 hover:text-white"
                  }`}
                >
                  <span className="truncate">
                    <span className="mr-1.5 font-mono text-[10px] text-[#c8aa6e]">
                      {String(entry.lessonInAct).padStart(2, "0")}.
                    </span>
                    {entry.title}
                  </span>
                  {isCurrent ? (
                    <span className="ml-2 shrink-0 text-[9px] uppercase tracking-wider text-amber-300">
                      Active
                    </span>
                  ) : isDone ? (
                    <span className="ml-2 shrink-0 text-[10px] font-semibold text-emerald-400">
                      ✓
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="fate-gold-divider" />

      {/* Scrollable Body */}
      <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3 text-xs leading-relaxed text-slate-200">
        <div>
          <h2 className="font-fate-serif text-base font-bold tracking-wide text-[#f7ecd2]">
            {step.title}
          </h2>
          <p className="mt-0.5 text-[11px] font-medium text-[#c8aa6e]">{step.subtitle}</p>
        </div>

        <p className="text-[12px] text-slate-200/95">{step.summary}</p>

        {step.bulletPoints.length > 0 ? (
          <ul className="space-y-1.5 pl-0.5">
            {step.bulletPoints.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-2 text-[11.5px] text-slate-200/90">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-[#c8aa6e]" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {step.tip ? (
          <div className="rounded-lg border border-sky-400/30 bg-sky-950/35 px-2.5 py-2 text-[11px] text-sky-100/90">
            <span className="font-semibold text-sky-300">Field Tip: </span>
            {step.tip}
          </div>
        ) : null}

        {/* Current Objective Box */}
        <div
          className={`rounded-lg border px-3 py-2.5 transition-all ${
            stepCompleted
              ? "border-emerald-400/70 bg-emerald-950/55 shadow-[0_0_18px_rgba(16,185,129,0.28)]"
              : "border-amber-400/45 bg-amber-950/30"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                stepCompleted ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              Current Objective
            </span>
            {stepCompleted ? (
              <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                ✓ Objective Complete!
              </span>
            ) : step.focusHint ? (
              <span className="text-[10px] text-amber-200/80">{step.focusHint}</span>
            ) : null}
          </div>
          <p className="mt-1 text-[12px] font-medium text-white">{step.objectiveLabel}</p>

          {/* Interactive Click-by-Click Checklist */}
          {step.clickChecklist.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {step.clickChecklist.map((item, idx) => {
                const isDone = completedChecklistSet.has(item.id);
                const isNextActive = !isDone && idx === firstIncompleteChecklistIdx;
                return (
                  <li
                    key={item.id}
                    className={`rounded-md border px-2 py-1.5 text-[11px] transition ${
                      isDone
                        ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-200"
                        : isNextActive
                          ? "border-amber-400/60 bg-amber-500/15 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.18)]"
                          : "border-slate-700/60 bg-slate-950/45 text-slate-400"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {isDone ? (
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/25 text-[10px] font-bold text-emerald-300">
                          ✓
                        </span>
                      ) : isNextActive ? (
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 animate-pulse items-center justify-center rounded-full bg-amber-400/25 text-[10px] font-bold text-amber-300">
                          ▸
                        </span>
                      ) : (
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] text-slate-500">
                          ○
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className={isDone ? "font-medium line-through opacity-85" : "font-medium"}>
                          {item.label}
                        </div>
                        {isNextActive ? (
                          <div className="mt-0.5 text-[10px] font-semibold text-amber-300">
                            {item.actionHint}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        {/* Deathstruck Live Demo Trigger */}
        {step.id === "deathstruck_survival" ? (
          <button
            type="button"
            onClick={onSimulateDeathstruck}
            className="w-full rounded-lg border border-rose-400/70 bg-gradient-to-r from-rose-950/80 via-amber-950/60 to-rose-950/80 px-3 py-2 text-xs font-bold text-amber-100 shadow-[0_0_16px_rgba(244,63,94,0.28)] transition hover:border-amber-300 hover:from-rose-900/85 hover:to-amber-900/70"
          >
            ⚡ Simulate Fatal Strike (Test Deathstruck)
          </button>
        ) : null}

        {/* Strict Act Completion Gate */}
        {actCompleted ? (
          <div className="rounded-xl border-2 border-[#f6d77d]/80 bg-gradient-to-br from-[#2b1e10]/95 via-[#13182b]/95 to-[#0b0e1a]/95 p-3 shadow-[0_0_24px_rgba(246,215,125,0.25)]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-fate-serif text-sm font-bold tracking-wide text-[#fde68a]">
                {ACT_ROMAN[step.act]} Complete!
              </span>
              <span className="rounded border border-[#f6d77d]/50 bg-[#f6d77d]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#f6d77d]">
                Cleared
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-200/90">
              {currentAct.shortTitle} is complete. Choose how to continue:
            </p>
            <div className="mt-2.5 flex flex-col gap-1.5">
              {step.act < 5 ? (
                <button
                  type="button"
                  onClick={onStartNextAct}
                  className="w-full rounded-lg border border-[#f6d77d]/80 bg-amber-500/25 px-3 py-2 text-xs font-bold text-[#fff2cc] shadow-[0_0_14px_rgba(246,215,125,0.2)] transition hover:bg-amber-500/35"
                >
                  Go to Act {ROMAN_NUMERAL[(step.act + 1) as TutorialActId]} →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onCompleteTutorial}
                  className="w-full rounded-lg border border-emerald-400/75 bg-emerald-500/25 px-3 py-2 text-xs font-bold text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.25)] transition hover:bg-emerald-500/35"
                >
                  Finish &amp; Return to Main Menu
                </button>
              )}
              <button
                type="button"
                onClick={onReturnToTutorialMenu}
                className="w-full rounded-lg border border-[#c8aa6e]/50 bg-slate-900/85 px-3 py-1.5 text-[11px] font-semibold text-[#f3e6c8] transition hover:border-amber-300/75 hover:bg-slate-800"
              >
                Return to Tutorial Menu
              </button>
              <button
                type="button"
                onClick={onReplayCurrentAct}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/75 px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-[#c8aa6e]/50 hover:text-white"
              >
                {step.act === 5 ? "Replay Act V" : `Replay ${ACT_ROMAN[step.act]}`}
              </button>
            </div>
          </div>
        ) : null}

        {/* Steps 10-13: Interactive Shop Cards */}
        {requiredShopGuides.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c8aa6e]">
                Interactive Shop Tour
              </span>
              <span className="text-[10px] text-slate-400">
                {requiredShopGuides.filter((g) => visitedShops.includes(g.shopType)).length}/
                {requiredShopGuides.length} Visited
              </span>
            </div>

            {requiredShopGuides.map((guide) => {
              const isVisited = visitedShops.includes(guide.shopType);
              return (
                <div
                  key={guide.shopType}
                  className={`rounded-lg border p-2.5 transition ${
                    isVisited
                      ? "border-emerald-400/45 bg-emerald-950/25"
                      : "border-[#c8aa6e]/30 bg-slate-900/75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-fate-serif text-[12.5px] font-bold text-[#f7ecd2]">
                          {guide.name}
                        </span>
                        {isVisited ? (
                          <span className="rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-emerald-200">
                            ✓ Visited
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[10px] text-[#c8aa6e]">
                        Sector {guide.sectorId} · {guide.district}
                      </div>
                    </div>
                  </div>

                  <p className="mt-1.5 text-[11px] text-slate-300">{guide.purpose}</p>

                  {guide.keyItems.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {guide.keyItems.map((item) => (
                        <span
                          key={item}
                          className="rounded border border-slate-700/80 bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-300"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => onTeleportAndOpenShop(guide.shopType)}
                    className="mt-2 w-full rounded border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100 transition hover:border-amber-300/80 hover:bg-amber-500/25"
                  >
                    Go &amp; Open {guide.name}
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Step 13: Church & Seal Contracts 1-Click Helpers */}
        {step.id === "church_and_contracts" ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onTeleportAndOpenShop("CHURCH")}
              className="rounded-lg border border-amber-400/55 bg-amber-500/15 px-2.5 py-2 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/25"
            >
              Open Church Shop
            </button>
            <button
              type="button"
              onClick={onOpenContracts}
              className="rounded-lg border border-rose-400/55 bg-rose-500/15 px-2.5 py-2 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/25"
            >
              Open Seal Contracts
            </button>
          </div>
        ) : null}

        {/* Step 15: Endgame Escalation Preview & Reconnect Guide */}
        {step.id === "endgame_and_reconnect" ? (
          <div className="space-y-2.5">
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#c8aa6e]">
                Live Escalation Previews
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePreviewDay(10)}
                  className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                    effectivePreviewDay === 10
                      ? "border-amber-300/80 bg-amber-500/25 text-amber-100"
                      : "border-[#c8aa6e]/40 bg-slate-900/80 text-slate-200 hover:border-amber-300/60"
                  }`}
                >
                  Preview Day 10 Map
                </button>
                <button
                  type="button"
                  onClick={() => handlePreviewDay(12)}
                  className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                    effectivePreviewDay === 12
                      ? "border-amber-300/80 bg-amber-500/25 text-amber-100"
                      : "border-[#c8aa6e]/40 bg-slate-900/80 text-slate-200 hover:border-amber-300/60"
                  }`}
                >
                  Preview Day 12 Grail
                </button>
                <button
                  type="button"
                  onClick={() => handlePreviewDay(14)}
                  className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                    effectivePreviewDay === 14
                      ? "border-rose-400/80 bg-rose-500/25 text-rose-100"
                      : "border-rose-400/40 bg-slate-900/80 text-rose-100/90 hover:border-rose-300/70"
                  }`}
                >
                  Preview Day 14 Night Storm
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-indigo-400/35 bg-indigo-950/35 p-2.5 text-[11px] text-indigo-100/90">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-300">
                Reconnect Token &amp; Link Guide
              </div>
              <p className="mt-1">
                Every online match assigns a personal <strong>Reconnect Token</strong> and shareable{" "}
                <strong>Reconnect Link</strong> in the Lobby / Top Bar. If your tab closes or drops,
                open the link or paste the token under <em>Rejoin Match</em> to resume your exact
                Master, Servant, and turn state.
              </p>
            </div>
          </div>
        ) : null}

        {/* Step 16: Graduation Summary & Actions */}
        {step.id === "graduation" ? (
          <div className="space-y-2.5">
            <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/25 p-2.5 text-[11px] text-emerald-100/90">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                Grail War Readiness Summary
              </div>
              <ul className="mt-1.5 space-y-1 text-slate-200">
                <li>• WEGO 4-Phase Turns, 4 Height Layers &amp; Door-Line Stealth</li>
                <li>• Investigation, Counter-Intel &amp; Notebook Fog of Knowledge</li>
                <li>• Servant Tether, Command Seals, Sleep &amp; Bounded Fields</li>
                <li>• Fuyuki Shops Explored: {visitedShops.length} / 9 Venues</li>
              </ul>
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={onCompleteTutorial}
                className="w-full rounded-lg border border-emerald-400/70 bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.22)] transition hover:bg-emerald-500/30"
              >
                Finish &amp; Return to Main Menu
              </button>
              <button
                type="button"
                onClick={() => onSelectStep(0)}
                className="w-full rounded-lg border border-[#c8aa6e]/40 bg-slate-900/75 px-3 py-1.5 text-[11px] font-semibold text-[#e7dec8] transition hover:border-amber-300/60"
              >
                Replay Tutorial
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="fate-gold-divider" />

      {/* Footer Controls */}
      <div className="flex items-center justify-between gap-1.5 bg-slate-950/60 px-3 py-2">
        <button
          type="button"
          onClick={onPrevStep}
          disabled={isFirstInAct}
          className="rounded border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-[#c8aa6e]/60 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ← Back
        </button>

        <button
          type="button"
          onClick={onNextStep}
          disabled={actCompleted}
          className="rounded border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLastInAct ? `Complete ${ACT_ROMAN[step.act]} →` : "Skip / Next →"}
        </button>

        <button
          type="button"
          onClick={() => setMinimized(true)}
          className="rounded border border-slate-700/80 bg-slate-900/80 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          Minimize
        </button>

        <button
          type="button"
          onClick={onReturnToTutorialMenu}
          className="rounded border border-rose-500/45 bg-rose-950/40 px-2 py-1 text-[11px] font-medium text-rose-200 transition hover:border-rose-400/70 hover:bg-rose-900/50"
        >
          Tutorial Menu
        </button>
      </div>
    </aside>
  );
}
