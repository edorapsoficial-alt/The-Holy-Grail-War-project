import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface TutorialSpotlightOverlayProps {
  active: boolean;
  targetId: string | null;
  label?: string;
  secondaryTargetIds?: string[];
}

interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const PADDING_PX = 4;
const VIEWPORT_MARGIN_PX = 12;
const TOP_FLIP_THRESHOLD_PX = 68;
const POLL_INTERVAL_MS = 120;

function queryTutorialElement(targetId: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const escaped =
    typeof CSS !== "undefined" && typeof CSS.escape === "function"
      ? CSS.escape(targetId)
      : targetId.replace(/"/g, '\\"');
  const el = document.querySelector<HTMLElement>(`[data-tutorial-target="${escaped}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 && rect.height <= 0) return null;
  return el;
}

function toTargetRect(rect: DOMRect): TargetRect {
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

function rectsEqual(a: TargetRect | null, b: TargetRect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function rectListsEqual(a: TargetRect[], b: TargetRect[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!rectsEqual(a[i]!, b[i]!)) return false;
  }
  return true;
}

/**
 * Non-blocking HUD spotlight overlay for interactive tutorials.
 * Highlights the target element matching `[data-tutorial-target="<targetId>"]`
 * with a pulsing golden ring, outer ripple, and clamped floating callout pill.
 */
export function TutorialSpotlightOverlay({
  active,
  targetId,
  label,
  secondaryTargetIds,
}: TutorialSpotlightOverlayProps) {
  const [primaryRect, setPrimaryRect] = useState<TargetRect | null>(null);
  const [secondaryRects, setSecondaryRects] = useState<TargetRect[]>([]);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== "undefined" ? window.innerWidth : 1280,
    height: typeof window !== "undefined" ? window.innerHeight : 720,
  }));
  const [pillWidth, setPillWidth] = useState<number>(220);

  const pillRef = useRef<HTMLDivElement | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const observedElRef = useRef<HTMLElement | null>(null);

  const secondaryKey = secondaryTargetIds?.join("\u0000") ?? "";

  const measureTargets = useCallback(() => {
    if (!active || !targetId) {
      setPrimaryRect((prev) => (prev === null ? prev : null));
      setSecondaryRects((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const primaryEl = queryTutorialElement(targetId);
    const nextPrimary = primaryEl ? toTargetRect(primaryEl.getBoundingClientRect()) : null;
    setPrimaryRect((prev) => (rectsEqual(prev, nextPrimary) ? prev : nextPrimary));

    // Re-attach ResizeObserver if the target element changed or mounted later.
    if (resizeObserverRef.current && observedElRef.current !== primaryEl) {
      if (observedElRef.current) {
        resizeObserverRef.current.unobserve(observedElRef.current);
      }
      if (primaryEl) {
        resizeObserverRef.current.observe(primaryEl);
      }
      observedElRef.current = primaryEl;
    }

    const nextSecondary: TargetRect[] = [];
    if (secondaryTargetIds && secondaryTargetIds.length > 0) {
      for (const secId of secondaryTargetIds) {
        if (!secId || secId === targetId) continue;
        const secEl = queryTutorialElement(secId);
        if (secEl) {
          nextSecondary.push(toTargetRect(secEl.getBoundingClientRect()));
        }
      }
    }
    setSecondaryRects((prev) => (rectListsEqual(prev, nextSecondary) ? prev : nextSecondary));

    if (typeof window !== "undefined") {
      setViewport((prev) =>
        prev.width === window.innerWidth && prev.height === window.innerHeight
          ? prev
          : { width: window.innerWidth, height: window.innerHeight },
      );
    }
  }, [active, targetId, secondaryKey]);

  useEffect(() => {
    if (!active || !targetId) {
      setPrimaryRect(null);
      setSecondaryRects([]);
      observedElRef.current = null;
      return;
    }

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            measureTargets();
          })
        : null;
    resizeObserverRef.current = ro;

    measureTargets();

    const handleWindowChange = () => {
      measureTargets();
    };

    window.addEventListener("resize", handleWindowChange);
    window.addEventListener("scroll", handleWindowChange, true);
    const intervalId = window.setInterval(measureTargets, POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener("resize", handleWindowChange);
      window.removeEventListener("scroll", handleWindowChange, true);
      window.clearInterval(intervalId);
      if (ro) {
        ro.disconnect();
      }
      resizeObserverRef.current = null;
      observedElRef.current = null;
    };
  }, [active, targetId, measureTargets]);

  useLayoutEffect(() => {
    if (!pillRef.current) return;
    const measured = pillRef.current.offsetWidth;
    if (measured > 0 && Math.abs(measured - pillWidth) > 1) {
      setPillWidth(measured);
    }
  }, [primaryRect, label, pillWidth]);

  if (!active || !targetId || !primaryRect) {
    return null;
  }

  const ringLeft = primaryRect.left - PADDING_PX;
  const ringTop = primaryRect.top - PADDING_PX;
  const ringWidth = primaryRect.width + PADDING_PX * 2;
  const ringHeight = primaryRect.height + PADDING_PX * 2;

  const flipBelow = ringTop < TOP_FLIP_THRESHOLD_PX;
  const targetCenterX = ringLeft + ringWidth / 2;
  const maxAllowedLeft = Math.max(
    VIEWPORT_MARGIN_PX,
    viewport.width - VIEWPORT_MARGIN_PX - pillWidth,
  );
  const pillLeft = Math.max(
    VIEWPORT_MARGIN_PX,
    Math.min(maxAllowedLeft, targetCenterX - pillWidth / 2),
  );
  const pillTop = flipBelow ? ringTop + ringHeight + 10 : Math.max(8, ringTop - 42);
  const calloutText = label
    ? `${flipBelow ? "▲" : "▼"} CLICK HERE: ${label}`
    : `${flipBelow ? "▲" : "▼"} CLICK HERE`;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-45 overflow-hidden"
      aria-hidden="true"
    >
      {/* Secondary target dashed outlines */}
      {secondaryRects.map((rect, idx) => (
        <div
          key={`sec-${idx}`}
          className="fixed pointer-events-none rounded-lg border border-dashed border-amber-400/75 shadow-[0_0_12px_rgba(251,191,36,0.3)]"
          style={{
            left: rect.left - PADDING_PX,
            top: rect.top - PADDING_PX,
            width: rect.width + PADDING_PX * 2,
            height: rect.height + PADDING_PX * 2,
          }}
        />
      ))}

      {/* Animated outer ripple */}
      <div
        className="fixed pointer-events-none rounded-xl border-2 border-amber-400/75 animate-ping"
        style={{
          left: ringLeft,
          top: ringTop,
          width: ringWidth,
          height: ringHeight,
          animationDuration: "1.6s",
        }}
      />

      {/* Crisp pulsing golden highlight ring */}
      <div
        className="fixed pointer-events-none rounded-xl border-2 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.85)] animate-pulse"
        style={{
          left: ringLeft,
          top: ringTop,
          width: ringWidth,
          height: ringHeight,
        }}
      />

      {/* Floating high-contrast callout pill */}
      <div
        ref={pillRef}
        className="fixed pointer-events-none px-3 py-1.5 rounded-full bg-slate-950/95 border border-amber-300 text-amber-200 text-[11px] font-bold tracking-wide uppercase whitespace-nowrap shadow-[0_6px_22px_rgba(0,0,0,0.85),0_0_16px_rgba(251,191,36,0.55)]"
        style={{
          left: pillLeft,
          top: pillTop,
          maxWidth: Math.max(120, viewport.width - VIEWPORT_MARGIN_PX * 2),
        }}
      >
        {calloutText}
      </div>
    </div>
  );
}
