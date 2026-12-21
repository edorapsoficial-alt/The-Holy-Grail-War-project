import { useEffect, useRef } from "react";
import { Application, Container, Graphics, Text } from "pixi.js";
import type { GridCoord } from "@hgw/shared";
import { VFX_PRESET_CATALOG } from "./vfxCatalog.js";
import type {
  FloatingPopupKind,
  FloatingPopupSpec,
  VfxTriggerRequest,
} from "./vfxTypes.js";

export interface PixiVfxOverlayProps {
  projectWorldToScreen:
    | ((pos: GridCoord) => { x: number; y: number } | null)
    | null;
  activeEffects: VfxTriggerRequest[];
  activePopups: FloatingPopupSpec[];
  onEffectComplete?: (id: string) => void;
  onPopupComplete?: (id: string) => void;
}

interface ScreenPoint {
  x: number;
  y: number;
}

interface ActiveEffectEntry {
  req: VfxTriggerRequest;
  startedAt: number;
  gfx: Graphics;
}

interface ActivePopupEntry {
  spec: FloatingPopupSpec;
  startedAt: number;
  textObj: Text;
}

const POPUP_DURATION_MS = 1150;

const POPUP_STYLE_COLORS: Record<
  FloatingPopupKind,
  { fill: number; fontSize: number }
> = {
  damage: { fill: 0xf87171, fontSize: 18 },
  crit: { fill: 0xfacc15, fontSize: 22 },
  shield: { fill: 0x38bdf8, fontSize: 16 },
  heal: { fill: 0x4ade80, fontSize: 17 },
  status: { fill: 0xc084fc, fontSize: 15 },
  mana: { fill: 0x60a5fa, fontSize: 16 },
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp01(t);
  return 1 - inv * inv * inv;
}

function drawPolygonRing(
  gfx: Graphics,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rotation: number,
  color: number,
  alpha: number,
  strokeWidth = 2,
): void {
  if (radius <= 0.5 || alpha <= 0.01) return;
  const pts: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * Math.PI * 2;
    pts.push(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
  }
  gfx.poly(pts).stroke({ width: strokeWidth, color, alpha });
}

function renderVfxPreset(
  gfx: Graphics,
  req: VfxTriggerRequest,
  origin: ScreenPoint,
  target: ScreenPoint,
  progress: number,
): void {
  const preset = VFX_PRESET_CATALOG[req.kind];
  const p = clamp01(progress);
  const fade = 1 - Math.pow(p, 2.2);
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const ux = dist > 1 ? dx / dist : 1;
  const uy = dist > 1 ? dy / dist : 0;
  const px = -uy;
  const py = ux;

  gfx.clear();

  switch (req.kind) {
    case "excalibur_beam": {
      const beamLen = Math.max(dist, 90) * easeOutCubic(Math.min(1, p * 2.2));
      const endX = origin.x + ux * beamLen;
      const endY = origin.y + uy * beamLen;
      const pulse = 1 + Math.sin(p * Math.PI * 8) * 0.14;
      const outerW = 34 * pulse * fade;
      const coreW = 14 * pulse * fade;

      gfx
        .moveTo(origin.x, origin.y)
        .lineTo(endX, endY)
        .stroke({ width: outerW, color: preset.accentColor, alpha: 0.35 * fade });
      gfx
        .moveTo(origin.x, origin.y)
        .lineTo(endX, endY)
        .stroke({ width: outerW * 0.72, color: preset.primaryColor, alpha: 0.75 * fade });
      gfx
        .moveTo(origin.x, origin.y)
        .lineTo(endX, endY)
        .stroke({ width: coreW, color: preset.secondaryColor, alpha: 0.95 * fade });

      const ringR = 14 + easeOutCubic(p) * 58;
      gfx
        .circle(endX, endY, ringR)
        .stroke({ width: 3, color: preset.primaryColor, alpha: 0.8 * fade });
      gfx
        .circle(origin.x, origin.y, 18 * (1 - p * 0.5))
        .fill({ color: preset.secondaryColor, alpha: 0.55 * fade });
      break;
    }

    case "gate_of_babylon": {
      const portalOffsets = [-32, -16, 0, 16, 32];
      for (let i = 0; i < portalOffsets.length; i += 1) {
        const offset = portalOffsets[i];
        const gateX = origin.x + px * offset - ux * 16;
        const gateY = origin.y + py * offset - uy * 16;
        gfx
          .circle(gateX, gateY, 8 + Math.sin(p * Math.PI) * 5)
          .stroke({ width: 2, color: preset.primaryColor, alpha: 0.8 * fade });

        const localP = clamp01((p - i * 0.08) / 0.65);
        if (localP > 0 && localP < 1) {
          const sx = gateX + (target.x - gateX) * localP;
          const sy = gateY + (target.y - gateY) * localP;
          const tailX = sx - ux * 20;
          const tailY = sy - uy * 20;
          gfx
            .moveTo(tailX, tailY)
            .lineTo(sx, sy)
            .stroke({ width: 3.5, color: preset.secondaryColor, alpha: 0.95 });
        }
      }
      if (p > 0.35) {
        const impactP = (p - 0.35) / 0.65;
        gfx
          .circle(target.x, target.y, 10 + impactP * 38)
          .stroke({ width: 2.5, color: preset.accentColor, alpha: 0.7 * (1 - impactP) });
      }
      break;
    }

    case "enkidu_chains": {
      const reach = easeOutCubic(Math.min(1, p * 1.8));
      const curX = origin.x + dx * reach;
      const curY = origin.y + dy * reach;
      const segments = 8;
      for (let i = 0; i < segments; i += 1) {
        const t0 = i / segments;
        const t1 = (i + 1) / segments;
        const wave0 = Math.sin(t0 * Math.PI * 3 + p * 12) * 8 * (1 - p);
        const wave1 = Math.sin(t1 * Math.PI * 3 + p * 12) * 8 * (1 - p);
        gfx
          .moveTo(
            origin.x + (curX - origin.x) * t0 + px * wave0,
            origin.y + (curY - origin.y) * t0 + py * wave0,
          )
          .lineTo(
            origin.x + (curX - origin.x) * t1 + px * wave1,
            origin.y + (curY - origin.y) * t1 + py * wave1,
          )
          .stroke({
            width: i % 2 === 0 ? 4 : 2.5,
            color: i % 2 === 0 ? preset.primaryColor : preset.secondaryColor,
            alpha: 0.9 * fade,
          });
      }
      const bindR = 32 - Math.min(1, p * 1.5) * 14;
      drawPolygonRing(
        gfx,
        target.x,
        target.y,
        bindR,
        6,
        p * Math.PI,
        preset.primaryColor,
        0.9 * fade,
        3,
      );
      break;
    }

    case "strike_air": {
      const travel = easeOutCubic(p);
      const cx = origin.x + dx * travel;
      const cy = origin.y + dy * travel;
      const arcR = 24 + travel * 22;
      gfx
        .arc(cx, cy, arcR, angle - 0.85, angle + 0.85)
        .stroke({ width: 5 * fade, color: preset.primaryColor, alpha: 0.9 * fade });
      gfx
        .arc(cx - ux * 10, cy - uy * 10, arcR * 0.72, angle - 0.65, angle + 0.65)
        .stroke({ width: 3 * fade, color: preset.secondaryColor, alpha: 0.8 * fade });
      break;
    }

    case "origin_bullet": {
      const boltP = Math.min(1, p * 2.5);
      const bx = origin.x + dx * boltP;
      const by = origin.y + dy * boltP;
      gfx
        .moveTo(origin.x, origin.y)
        .lineTo(bx, by)
        .stroke({ width: 4 * fade, color: preset.primaryColor, alpha: 0.95 * fade });
      gfx
        .circle(bx, by, 5)
        .fill({ color: preset.secondaryColor, alpha: 0.95 * fade });
      if (p > 0.3) {
        const burst = (p - 0.3) / 0.7;
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          const r1 = 6 + burst * 12;
          const r2 = 14 + burst * 28;
          gfx
            .moveTo(target.x + Math.cos(a) * r1, target.y + Math.sin(a) * r1)
            .lineTo(target.x + Math.cos(a) * r2, target.y + Math.sin(a) * r2)
            .stroke({ width: 2.5, color: preset.accentColor, alpha: (1 - burst) * 0.9 });
        }
      }
      break;
    }

    case "explosive_blast": {
      const epicX = dist > 1 ? target.x : origin.x;
      const epicY = dist > 1 ? target.y : origin.y;
      const r = 10 + easeOutCubic(p) * 58;
      gfx
        .circle(epicX, epicY, r * 0.65)
        .fill({ color: preset.primaryColor, alpha: 0.5 * fade });
      gfx
        .circle(epicX, epicY, r * 0.35)
        .fill({ color: preset.secondaryColor, alpha: 0.85 * fade });
      gfx
        .circle(epicX, epicY, r)
        .stroke({ width: 4 * fade, color: preset.accentColor, alpha: 0.9 * fade });
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + p * 0.8;
        const sr = r * 0.4;
        const er = r * 1.18;
        gfx
          .moveTo(epicX + Math.cos(a) * sr, epicY + Math.sin(a) * sr)
          .lineTo(epicX + Math.cos(a) * er, epicY + Math.sin(a) * er)
          .stroke({ width: 2, color: preset.secondaryColor, alpha: 0.8 * fade });
      }
      break;
    }

    case "jewel_burst": {
      const cx = dist > 1 ? target.x : origin.x;
      const cy = dist > 1 ? target.y : origin.y;
      const r = 10 + easeOutCubic(p) * 44;
      drawPolygonRing(gfx, cx, cy, r, 4, p * Math.PI, preset.primaryColor, 0.9 * fade, 3);
      drawPolygonRing(
        gfx,
        cx,
        cy,
        r * 0.7,
        4,
        -p * Math.PI + Math.PI / 4,
        preset.secondaryColor,
        0.85 * fade,
        2.5,
      );
      gfx
        .circle(cx, cy, r * 0.3)
        .fill({ color: preset.accentColor, alpha: 0.65 * fade });
      break;
    }

    case "gordius_wheel": {
      const travel = easeOutCubic(p);
      const cx = origin.x + dx * travel;
      const cy = origin.y + dy * travel;
      gfx
        .moveTo(origin.x, origin.y)
        .lineTo(cx, cy)
        .stroke({ width: 10 * fade, color: preset.primaryColor, alpha: 0.55 * fade });
      gfx
        .circle(cx, cy, 20)
        .stroke({ width: 3, color: preset.secondaryColor, alpha: 0.9 * fade });
      for (let i = 0; i < 4; i += 1) {
        const boltA = p * 16 + (i * Math.PI) / 2;
        gfx
          .moveTo(cx, cy)
          .lineTo(cx + Math.cos(boltA) * 28, cy + Math.sin(boltA) * 28)
          .stroke({ width: 2, color: preset.accentColor, alpha: 0.95 * fade });
      }
      break;
    }

    case "ccc_glitch": {
      const cx = dist > 1 ? target.x : origin.x;
      const cy = dist > 1 ? target.y : origin.y;
      const jitterX = Math.sin(p * 47) * 10;
      const jitterY = Math.cos(p * 39) * 8;
      gfx
        .rect(cx - 28 + jitterX, cy - 28, 56, 56)
        .stroke({ width: 2.5, color: preset.primaryColor, alpha: 0.85 * fade });
      gfx
        .rect(cx - 24 - jitterX, cy - 20 + jitterY, 48, 40)
        .stroke({ width: 2, color: preset.secondaryColor, alpha: 0.85 * fade });
      for (let i = -2; i <= 2; i += 1) {
        const yOff = i * 11;
        const barW = 24 + ((i * 17 + Math.floor(p * 20)) % 22);
        gfx
          .moveTo(cx - barW + jitterX * 0.5, cy + yOff)
          .lineTo(cx + barW + jitterX * 0.5, cy + yOff)
          .stroke({ width: 2, color: preset.accentColor, alpha: 0.7 * fade });
      }
      break;
    }

    case "bounded_field_pulse": {
      const r1 = 16 + easeOutCubic(p) * 72;
      const r2 = 8 + easeOutCubic(clamp01(p - 0.15)) * 56;
      drawPolygonRing(
        gfx,
        origin.x,
        origin.y,
        r1,
        6,
        p * 0.5,
        preset.primaryColor,
        0.85 * fade,
        3,
      );
      drawPolygonRing(
        gfx,
        origin.x,
        origin.y,
        r2,
        6,
        -p * 0.5,
        preset.secondaryColor,
        0.65 * fade,
        2,
      );
      break;
    }

    case "basic_slash": {
      const cx = dist > 1 ? target.x : origin.x;
      const cy = dist > 1 ? target.y : origin.y;
      const slashArc = angle - 1.1 + easeOutCubic(p) * 2.2;
      gfx
        .arc(cx, cy, 28, slashArc - 0.9, slashArc)
        .stroke({ width: 5 * fade, color: preset.primaryColor, alpha: 0.95 * fade });
      gfx
        .arc(cx, cy, 22, slashArc - 0.7, slashArc)
        .stroke({ width: 2.5 * fade, color: preset.accentColor, alpha: 0.85 * fade });
      break;
    }

    case "disguise_swap": {
      const swirlR = 14 + Math.sin(p * Math.PI) * 24;
      for (let i = 0; i < 6; i += 1) {
        const a = p * Math.PI * 3 + (i / 6) * Math.PI * 2;
        const sx = origin.x + Math.cos(a) * swirlR;
        const sy = origin.y + Math.sin(a) * swirlR * 0.65 - p * 18;
        gfx
          .circle(sx, sy, 5 * fade + 1.5)
          .fill({
            color: i % 2 === 0 ? preset.primaryColor : preset.secondaryColor,
            alpha: 0.75 * fade,
          });
      }
      gfx
        .circle(origin.x, origin.y, swirlR * 1.15)
        .stroke({ width: 2, color: preset.accentColor, alpha: 0.6 * fade });
      break;
    }
  }
}

export function PixiVfxOverlay({
  projectWorldToScreen,
  activeEffects,
  activePopups,
  onEffectComplete,
  onPopupComplete,
}: PixiVfxOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const projectRef = useRef(projectWorldToScreen);
  const effectsPropRef = useRef(activeEffects);
  const popupsPropRef = useRef(activePopups);
  const onEffectCompleteRef = useRef(onEffectComplete);
  const onPopupCompleteRef = useRef(onPopupComplete);
  const appRef = useRef<Application | null>(null);

  projectRef.current = projectWorldToScreen;
  effectsPropRef.current = activeEffects;
  popupsPropRef.current = activePopups;
  onEffectCompleteRef.current = onEffectComplete;
  onPopupCompleteRef.current = onPopupComplete;

  // Wake sleeping Pixi ticker when any new VFX effect or popup arrives
  useEffect(() => {
    const app = appRef.current;
    if (!app) return;
    if ((activeEffects.length > 0 || activePopups.length > 0) && !app.ticker.started) {
      app.ticker.start();
    }
  }, [activeEffects, activePopups]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let initialized = false;
    const app = new Application();
    const effectLayer = new Container();
    const popupLayer = new Container();
    const activeEffectMap = new Map<string, ActiveEffectEntry>();
    const activePopupMap = new Map<string, ActivePopupEntry>();
    const finishedEffects = new Set<string>();
    const finishedPopups = new Set<string>();

    const cleanupEntries = () => {
      for (const entry of activeEffectMap.values()) {
        entry.gfx.destroy();
      }
      activeEffectMap.clear();
      for (const entry of activePopupMap.values()) {
        entry.textObj.destroy();
      }
      activePopupMap.clear();
    };

    const boot = async () => {
      try {
        await app.init({
          backgroundAlpha: 0,
          resizeTo: container,
          antialias: true,
        });
      } catch {
        return;
      }

      if (cancelled) {
        app.destroy({ removeView: true }, { children: true, texture: true });
        return;
      }

      initialized = true;
      appRef.current = app;
      app.canvas.className = "pointer-events-none block h-full w-full";
      app.canvas.style.pointerEvents = "none";
      container.appendChild(app.canvas);
      app.stage.addChild(effectLayer, popupLayer);

      app.ticker.add(() => {
        if (cancelled) return;
        const now = performance.now();
        const project = projectRef.current;
        const incomingEffects = effectsPropRef.current;
        const incomingPopups = popupsPropRef.current;

        const incomingEffectIds = new Set(incomingEffects.map((e) => e.id));
        for (const id of finishedEffects) {
          if (!incomingEffectIds.has(id)) finishedEffects.delete(id);
        }
        const incomingPopupIds = new Set(incomingPopups.map((p) => p.id));
        for (const id of finishedPopups) {
          if (!incomingPopupIds.has(id)) finishedPopups.delete(id);
        }

        for (const req of incomingEffects) {
          if (activeEffectMap.has(req.id) || finishedEffects.has(req.id)) {
            continue;
          }
          const gfx = new Graphics();
          effectLayer.addChild(gfx);
          activeEffectMap.set(req.id, { req, startedAt: now, gfx });
        }

        for (const [id, entry] of activeEffectMap.entries()) {
          const duration = VFX_PRESET_CATALOG[entry.req.kind].durationMs;
          const progress = (now - entry.startedAt) / duration;
          if (progress >= 1 || !incomingEffectIds.has(id)) {
            effectLayer.removeChild(entry.gfx);
            entry.gfx.destroy();
            activeEffectMap.delete(id);
            if (progress >= 1) {
              finishedEffects.add(id);
              onEffectCompleteRef.current?.(id);
            }
            continue;
          }

          if (!project) {
            entry.gfx.clear();
            continue;
          }
          const originPt = project(entry.req.origin);
          if (!originPt) {
            entry.gfx.clear();
            continue;
          }
          const targetPt = entry.req.target
            ? (project(entry.req.target) ?? originPt)
            : originPt;
          renderVfxPreset(entry.gfx, entry.req, originPt, targetPt, progress);
        }

        for (const spec of incomingPopups) {
          if (activePopupMap.has(spec.id) || finishedPopups.has(spec.id)) {
            continue;
          }
          const styleCfg = POPUP_STYLE_COLORS[spec.kind];
          const textObj = new Text({
            text: spec.text,
            style: {
              fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
              fontSize: styleCfg.fontSize,
              fontWeight: "800",
              fill: styleCfg.fill,
              stroke: { color: 0x090d16, width: 4 },
            },
          });
          textObj.anchor.set(0.5);
          popupLayer.addChild(textObj);
          activePopupMap.set(spec.id, { spec, startedAt: now, textObj });
        }

        for (const [id, entry] of activePopupMap.entries()) {
          const progress = (now - entry.startedAt) / POPUP_DURATION_MS;
          if (progress >= 1 || !incomingPopupIds.has(id)) {
            popupLayer.removeChild(entry.textObj);
            entry.textObj.destroy();
            activePopupMap.delete(id);
            if (progress >= 1) {
              finishedPopups.add(id);
              onPopupCompleteRef.current?.(id);
            }
            continue;
          }

          if (!project) {
            entry.textObj.visible = false;
            continue;
          }
          const screenPt = project(entry.spec.pos);
          if (!screenPt) {
            entry.textObj.visible = false;
            continue;
          }
          entry.textObj.visible = true;
          const rise = easeOutCubic(progress) * 34;
          entry.textObj.position.set(screenPt.x, screenPt.y - 26 - rise);
          entry.textObj.alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;
          const popScale =
            progress < 0.15 ? 0.7 + (progress / 0.15) * 0.4 : 1.1 - progress * 0.1;
          entry.textObj.scale.set(popScale);
        }

        // Sleep the Pixi WebGL ticker whenever there are no active VFX or popups (0% idle GPU/CPU)
        if (
          incomingEffects.length === 0 &&
          incomingPopups.length === 0 &&
          activeEffectMap.size === 0 &&
          activePopupMap.size === 0
        ) {
          app.renderer.render(app.stage);
          app.ticker.stop();
        }
      });

      if (effectsPropRef.current.length === 0 && popupsPropRef.current.length === 0) {
        app.renderer.render(app.stage);
        app.ticker.stop();
      }
    };

    void boot();

    return () => {
      cancelled = true;
      appRef.current = null;
      cleanupEntries();
      if (initialized) {
        app.destroy({ removeView: true }, { children: true, texture: true });
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      aria-hidden="true"
    />
  );
}
