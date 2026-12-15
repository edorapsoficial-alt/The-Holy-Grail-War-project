import { useCallback, useEffect, useState } from "react";

export interface HudSafeAreaOverlayProps {
  enabled: boolean;
  onClose: () => void;
}

interface MeasuredHudZone {
  zone: string;
  left: number;
  top: number;
  width: number;
  height: number;
  overlaps: string[];
  outOfBounds: boolean;
}

const TARGET_MIN_WIDTH = 1280;
const TARGET_MIN_HEIGHT = 720;
const SAFE_MARGIN_PX = 12;

function rectsOverlap(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number },
): boolean {
  if (a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return false;
  return !(
    a.left + a.width <= b.left ||
    b.left + b.width <= a.left ||
    a.top + a.height <= b.top ||
    b.top + b.height <= a.top
  );
}

/**
 * DevPanel 2.7.8 HUD Safe-Area & Overlap Diagnostic Overlay.
 * Measures all `[data-hud-zone]` elements in the DOM, renders bounding boxes,
 * 1280x720 safe-area guides, viewport dimensions, and OK / OVERLAP status badges.
 */
export function HudSafeAreaOverlay({ enabled, onClose }: HudSafeAreaOverlayProps) {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== "undefined" ? window.innerWidth : TARGET_MIN_WIDTH,
    height: typeof window !== "undefined" ? window.innerHeight : TARGET_MIN_HEIGHT,
  }));
  const [zones, setZones] = useState<MeasuredHudZone[]>([]);

  const measureZones = useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ width: vw, height: vh });

    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-hud-zone]"));
    const raw = nodes
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          zone: el.getAttribute("data-hud-zone") || "unnamed-zone",
          left: Math.round(rect.left),
          top: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      })
      .filter((r) => r.width > 0 && r.height > 0);

    const measured: MeasuredHudZone[] = raw.map((item, idx) => {
      const overlaps: string[] = [];
      for (let j = 0; j < raw.length; j += 1) {
        if (idx === j) continue;
        if (rectsOverlap(item, raw[j])) {
          overlaps.push(raw[j].zone);
        }
      }
      const outOfBounds =
        item.left < 0 ||
        item.top < 0 ||
        item.left + item.width > vw ||
        item.top + item.height > vh;

      return {
        ...item,
        overlaps,
        outOfBounds,
      };
    });

    setZones(measured);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    measureZones();
    const onResize = () => measureZones();
    window.addEventListener("resize", onResize);
    const intervalId = window.setInterval(measureZones, 500);

    return () => {
      window.removeEventListener("resize", onResize);
      window.clearInterval(intervalId);
    };
  }, [enabled, measureZones]);

  if (!enabled) return null;

  const hasAnyIssue = zones.some((z) => z.overlaps.length > 0 || z.outOfBounds);
  const meetsMinTarget =
    viewport.width >= TARGET_MIN_WIDTH && viewport.height >= TARGET_MIN_HEIGHT;

  return (
    <div
      aria-label="HUD Safe Area Overlay"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* 1280x720 Safe-Area Margin Guide */}
      <div
        className="absolute border border-dashed border-cyan-400/55"
        style={{
          left: SAFE_MARGIN_PX,
          top: SAFE_MARGIN_PX,
          right: SAFE_MARGIN_PX,
          bottom: SAFE_MARGIN_PX,
        }}
      />

      {/* Centered 1280x720 Reference Frame */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border border-dotted border-amber-400/45"
        style={{
          width: Math.min(TARGET_MIN_WIDTH, viewport.width),
          height: Math.min(TARGET_MIN_HEIGHT, viewport.height),
        }}
      >
        <span className="absolute top-1 left-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-amber-300">
          1280×720 Reference Frame
        </span>
      </div>

      {/* Measured [data-hud-zone] Bounding Boxes */}
      {zones.map((z, idx) => {
        const hasIssue = z.overlaps.length > 0 || z.outOfBounds;
        return (
          <div
            key={`${z.zone}-${idx}`}
            className={`absolute border-2 ${
              hasIssue
                ? "border-rose-500 bg-rose-500/12"
                : "border-emerald-400/80 bg-emerald-500/8"
            }`}
            style={{
              left: z.left,
              top: z.top,
              width: z.width,
              height: z.height,
            }}
          >
            <div className="inline-flex items-center gap-1.5 rounded-br bg-black/85 px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-white shadow">
              <span className="font-bold text-[#f4ecd8]">{z.zone}</span>
              <span className="text-[#9ba3b4]">
                {z.width}×{z.height}
              </span>
              <span
                className={`rounded px-1 py-0.2 font-bold ${
                  hasIssue
                    ? "bg-rose-500/30 text-rose-200"
                    : "bg-emerald-500/30 text-emerald-200"
                }`}
              >
                {hasIssue ? "OVERLAP" : "OK"}
              </span>
            </div>
          </div>
        );
      })}

      {/* Floating Diagnostic Summary Pill */}
      <div className="fate-panel pointer-events-auto absolute top-3 left-3 flex flex-wrap items-center gap-2.5 rounded-xl px-3.5 py-2 text-[11px] shadow-2xl backdrop-blur-md">
        <span className="font-fate-serif font-bold text-[#facc15]">HUD Safe-Area</span>
        <span
          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
            meetsMinTarget
              ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
              : "border-amber-400/60 bg-amber-500/20 text-amber-200"
          }`}
        >
          {viewport.width} × {viewport.height}
        </span>
        <span className="font-mono text-[10px] tabular-nums text-[#cbd5e1]">
          Zones: <strong>{zones.length}</strong>
        </span>
        <span
          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
            hasAnyIssue
              ? "border-rose-400/70 bg-rose-500/25 text-rose-200"
              : "border-emerald-400/70 bg-emerald-500/25 text-emerald-200"
          }`}
        >
          {hasAnyIssue ? "OVERLAP" : "OK"}
        </span>
        <button
          type="button"
          onClick={measureZones}
          className="rounded border border-white/20 bg-black/40 px-2 py-0.5 text-[10px] font-bold text-[#e7dec8] hover:bg-white/10"
        >
          Refresh
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-[#c8aa6e]/50 bg-[#c8aa6e]/20 px-2 py-0.5 text-[10px] font-bold text-[#facc15] hover:bg-[#c8aa6e]/35"
        >
          Close
        </button>
      </div>
    </div>
  );
}
