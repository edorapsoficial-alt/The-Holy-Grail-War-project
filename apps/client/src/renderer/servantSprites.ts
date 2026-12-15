import * as THREE from "three";
import type { ServantClass, ServantVisualState } from "@hgw/shared";

export const SERVANT_CANVAS_WIDTH = 512;
export const SERVANT_CANVAS_HEIGHT = 640;

export type ServantPose = "idle" | "move" | "cast" | "hit";

export interface ServantVisualToggles {
  invisibleAir?: boolean;
  goldenArmor?: boolean;
  spiritForm?: boolean;
}

export interface ServantSpriteProfile {
  id: string;
  servantClass: ServantClass;
  trueName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  hairColor: string;
  skinColor: string;
  eyeColor: string;
  weaponName: string;
  auraColor: string;
}

export interface RenderServantStandeeOptions {
  servantId?: string;
  servantClass?: ServantClass;
  visualState: ServantVisualState;
  pose?: ServantPose;
  animPhase?: number;
  toggles?: ServantVisualToggles;
  ringColor?: number;
  topLabel?: string;
  topColor?: string;
  hp?: number;
  hpMax?: number;
  shield?: number;
}

export const SET_01_SERVANT_IDS = [
  "artoria",
  "gilgamesh",
  "diarmuid",
  "iskandar",
  "gilles",
  "hassan",
  "lancelot",
  "bb",
] as const;

export type Set01ServantId = (typeof SET_01_SERVANT_IDS)[number];

export const SERVANT_SPRITE_PROFILES: Readonly<Record<Set01ServantId, ServantSpriteProfile>> = {
  artoria: {
    id: "artoria",
    servantClass: "SABER",
    trueName: "Artoria Pendragon",
    primaryColor: "#1d4ed8",
    secondaryColor: "#cbd5e1",
    accentColor: "#facc15",
    hairColor: "#fbbf24",
    skinColor: "#fde2c8",
    eyeColor: "#10b981",
    weaponName: "Excalibur",
    auraColor: "#38bdf8",
  },
  gilgamesh: {
    id: "gilgamesh",
    servantClass: "ARCHER",
    trueName: "Gilgamesh",
    primaryColor: "#eab308",
    secondaryColor: "#991b1b",
    accentColor: "#fef08a",
    hairColor: "#facc15",
    skinColor: "#fce3ca",
    eyeColor: "#dc2626",
    weaponName: "Gate of Babylon",
    auraColor: "#fbbf24",
  },
  diarmuid: {
    id: "diarmuid",
    servantClass: "LANCER",
    trueName: "Diarmuid Ua Duibhne",
    primaryColor: "#0f766e",
    secondaryColor: "#1e293b",
    accentColor: "#ef4444",
    hairColor: "#1e293b",
    skinColor: "#f7d7bc",
    eyeColor: "#d97706",
    weaponName: "Gae Dearg & Gae Buidhe",
    auraColor: "#2dd4bf",
  },
  iskandar: {
    id: "iskandar",
    servantClass: "RIDER",
    trueName: "Iskandar",
    primaryColor: "#b91c1c",
    secondaryColor: "#b45309",
    accentColor: "#fde047",
    hairColor: "#dc2626",
    skinColor: "#e8b48e",
    eyeColor: "#92400e",
    weaponName: "Gordius Wheel & Spatha",
    auraColor: "#a855f7",
  },
  gilles: {
    id: "gilles",
    servantClass: "CASTER",
    trueName: "Gilles de Rais",
    primaryColor: "#312e81",
    secondaryColor: "#1e1b4b",
    accentColor: "#c084fc",
    hairColor: "#334155",
    skinColor: "#d6d3d1",
    eyeColor: "#a855f7",
    weaponName: "Prelati's Spellbook",
    auraColor: "#8b5cf6",
  },
  hassan: {
    id: "hassan",
    servantClass: "ASSASSIN",
    trueName: "Hassan of the Hundred Personas",
    primaryColor: "#18181b",
    secondaryColor: "#3f3f46",
    accentColor: "#e2e8f0",
    hairColor: "#09090b",
    skinColor: "#a1a1aa",
    eyeColor: "#ef4444",
    weaponName: "Zabaniya Dirks",
    auraColor: "#64748b",
  },
  lancelot: {
    id: "lancelot",
    servantClass: "BERSERKER",
    trueName: "Lancelot",
    primaryColor: "#0f172a",
    secondaryColor: "#312e81",
    accentColor: "#ef4444",
    hairColor: "#1e1b4b",
    skinColor: "#94a3b8",
    eyeColor: "#ef4444",
    weaponName: "Arondight",
    auraColor: "#dc2626",
  },
  bb: {
    id: "bb",
    servantClass: "EXTRA",
    trueName: "B.B.",
    primaryColor: "#18181b",
    secondaryColor: "#9d174d",
    accentColor: "#f472b6",
    hairColor: "#7e22ce",
    skinColor: "#fde8d7",
    eyeColor: "#ec4899",
    weaponName: "Moon Cell Pointer",
    auraColor: "#ec4899",
  },
};

const CLASS_TO_FALLBACK_ID: Record<ServantClass, Set01ServantId> = {
  SABER: "artoria",
  ARCHER: "gilgamesh",
  LANCER: "diarmuid",
  RIDER: "iskandar",
  CASTER: "gilles",
  ASSASSIN: "hassan",
  BERSERKER: "lancelot",
  EXTRA: "bb",
};

const INK = "#0f172a";

export function getServantSpriteProfile(
  servantId?: string,
  servantClass?: ServantClass,
): ServantSpriteProfile {
  if (servantId && servantId in SERVANT_SPRITE_PROFILES) {
    return SERVANT_SPRITE_PROFILES[servantId as Set01ServantId];
  }
  const fallbackId = servantClass ? CLASS_TO_FALLBACK_ID[servantClass] : "artoria";
  return SERVANT_SPRITE_PROFILES[fallbackId];
}

function hexCss(n: number): string {
  return `#${(n & 0xffffff).toString(16).padStart(6, "0")}`;
}

function resolveCtx(
  canvasOrCtx: HTMLCanvasElement | CanvasRenderingContext2D,
): CanvasRenderingContext2D {
  if ("getContext" in canvasOrCtx) {
    const ctx = canvasOrCtx.getContext("2d");
    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context for servant standee.");
    }
    return ctx;
  }
  return canvasOrCtx;
}

function fillAndInk(
  ctx: CanvasRenderingContext2D,
  fill: string,
  stroke = INK,
  lineWidth = 3.2,
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ringColor?: string,
): void {
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(cx, cy, rx * 0.15, cx, cy, rx);
  shadowGrad.addColorStop(0, "rgba(0, 0, 0, 0.62)");
  shadowGrad.addColorStop(0.75, "rgba(0, 0, 0, 0.35)");
  shadowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  if (ringColor) {
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - 6, ry - 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - 11, ry - 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

interface AnimeHeadOptions {
  skinColor: string;
  shadowColor: string;
  jawWidth?: number;
  chinY?: number;
  neckWidth?: number;
  neckY?: number;
  showEars?: boolean;
}

function drawAnimeNeckAndHead(ctx: CanvasRenderingContext2D, opts: AnimeHeadOptions): void {
  const jw = opts.jawWidth ?? 36;
  const chinY = opts.chinY ?? -72;
  const nw = opts.neckWidth ?? 13;
  const neckTop = chinY - 12;
  const neckBot = opts.neckY ?? -48;

  // Neck
  ctx.beginPath();
  ctx.moveTo(-nw, neckTop);
  ctx.lineTo(-nw - 2, neckBot);
  ctx.lineTo(nw + 2, neckBot);
  ctx.lineTo(nw, neckTop);
  ctx.closePath();
  fillAndInk(ctx, opts.skinColor, INK, 3);

  // Chin cast shadow on neck
  ctx.fillStyle = opts.shadowColor;
  ctx.beginPath();
  ctx.moveTo(-nw + 1, neckTop + 2);
  ctx.lineTo(nw - 1, neckTop + 2);
  ctx.lineTo(nw - 1, neckTop + 14);
  ctx.quadraticCurveTo(0, neckTop + 19, -nw + 1, neckTop + 10);
  ctx.closePath();
  ctx.fill();

  // Optional ears
  if (opts.showEars !== false) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (jw - 1), chinY - 36, 6, 10, side * 0.15, 0, Math.PI * 2);
      fillAndInk(ctx, opts.skinColor, INK, 2.5);
    }
  }

  // Sculpted anime jawline
  ctx.beginPath();
  ctx.moveTo(-jw, chinY - 46);
  ctx.bezierCurveTo(-jw - 2, chinY - 16, -jw * 0.55, chinY - 4, 0, chinY);
  ctx.bezierCurveTo(jw * 0.55, chinY - 4, jw + 2, chinY - 16, jw, chinY - 46);
  ctx.bezierCurveTo(jw, chinY - 78, -jw, chinY - 78, -jw, chinY - 46);
  ctx.closePath();
  fillAndInk(ctx, opts.skinColor, INK, 3.2);

  // Cel-shaded cheek shadow along right jaw
  ctx.fillStyle = opts.shadowColor;
  ctx.beginPath();
  ctx.moveTo(jw - 2, chinY - 44);
  ctx.bezierCurveTo(jw, chinY - 17, jw * 0.52, chinY - 5, 0, chinY - 2);
  ctx.bezierCurveTo(jw * 0.35, chinY - 12, jw - 8, chinY - 24, jw - 7, chinY - 46);
  ctx.closePath();
  ctx.fill();
}

type EyeStyle = "noble" | "regal" | "charming" | "fierce" | "mad" | "playful";

interface AnimeEyesOptions {
  eyeColor: string;
  irisDark: string;
  browColor: string;
  centerY: number;
  spreadX?: number;
  style: EyeStyle;
}

function drawAnimeEyes(ctx: CanvasRenderingContext2D, opts: AnimeEyesOptions): void {
  const cy = opts.centerY;
  const sx = opts.spreadX ?? 15;
  const { style } = opts;

  for (const side of [-1, 1]) {
    const ex = side * sx;
    const eyeW = style === "regal" ? 10 : style === "mad" ? 9.5 : 10.5;
    const eyeH = style === "regal" ? 6.5 : style === "mad" ? 9.5 : style === "fierce" ? 7 : 9;

    // Wink for BB playful style on right eye
    if (style === "playful" && side === 1) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ex - 9, cy + 1);
      ctx.quadraticCurveTo(ex, cy - 7, ex + 9, cy + 2);
      ctx.stroke();

      // Eyebrow
      ctx.strokeStyle = opts.browColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex - 10, cy - 13);
      ctx.quadraticCurveTo(ex, cy - 17, ex + 10, cy - 12);
      ctx.stroke();
      continue;
    }

    // Sclera
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(ex, cy, eyeW, eyeH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris base
    const irisRx = style === "mad" ? 4.2 : 6.2;
    const irisRy = style === "mad" ? 4.2 : eyeH - 0.6;
    ctx.fillStyle = opts.eyeColor;
    ctx.beginPath();
    ctx.ellipse(ex, cy + 0.5, irisRx, irisRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upper iris cel-shadow crescent
    ctx.fillStyle = opts.irisDark;
    ctx.beginPath();
    ctx.ellipse(ex, cy - irisRy * 0.28, irisRx * 0.92, irisRy * 0.55, 0, Math.PI, 0);
    ctx.fill();

    // Pupil
    ctx.fillStyle = INK;
    if (style === "regal") {
      ctx.beginPath();
      ctx.ellipse(ex, cy + 0.5, 1.8, irisRy * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(ex, cy + 0.6, style === "mad" ? 1.8 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dual anime specular catchlights
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex - 2.3, cy - 2.5, style === "mad" ? 1.4 : 2.3, 0, Math.PI * 2);
    ctx.arc(ex + 2.4, cy + 2.4, style === "mad" ? 0.9 : 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line with outer wing
    ctx.strokeStyle = INK;
    ctx.lineWidth = style === "noble" || style === "playful" ? 3.4 : 3.0;
    ctx.beginPath();
    ctx.moveTo(ex - side * (eyeW + 2), cy - 2);
    ctx.quadraticCurveTo(ex, cy - eyeH - 3, ex + side * (eyeW + 3), cy - 1);
    ctx.stroke();

    // Subtle lower lid
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex - eyeW * 0.6, cy + eyeH - 0.5);
    ctx.quadraticCurveTo(ex, cy + eyeH + 1.5, ex + eyeW * 0.6, cy + eyeH - 0.5);
    ctx.stroke();

    // Expressive eyebrow
    ctx.strokeStyle = opts.browColor;
    ctx.lineWidth = style === "fierce" ? 4.2 : 2.6;
    ctx.beginPath();
    if (style === "regal" || style === "fierce") {
      ctx.moveTo(ex - side * 10, cy - eyeH - 3);
      ctx.lineTo(ex + side * 11, cy - eyeH - 9);
    } else if (style === "mad") {
      ctx.moveTo(ex - side * 9, cy - eyeH - 9);
      ctx.quadraticCurveTo(ex, cy - eyeH - 14, ex + side * 10, cy - eyeH - 5);
    } else {
      ctx.moveTo(ex - side * 10, cy - eyeH - 5);
      ctx.quadraticCurveTo(ex, cy - eyeH - 9, ex + side * 11, cy - eyeH - 7);
    }
    ctx.stroke();
  }
}

function drawAnimeMouth(
  ctx: CanvasRenderingContext2D,
  y: number,
  expr: "determined" | "smirk" | "grin" | "manic" | "tease",
): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (expr === "determined") {
    ctx.moveTo(-6, y);
    ctx.quadraticCurveTo(0, y - 1.5, 6, y);
    ctx.stroke();
  } else if (expr === "smirk") {
    ctx.moveTo(-6, y + 1);
    ctx.quadraticCurveTo(2, y + 2, 8, y - 3);
    ctx.stroke();
  } else if (expr === "tease") {
    ctx.moveTo(-7, y - 1);
    ctx.quadraticCurveTo(0, y + 5, 7, y - 1);
    ctx.stroke();
  } else if (expr === "grin") {
    ctx.fillStyle = "#ffffff";
    ctx.moveTo(-10, y - 2);
    ctx.quadraticCurveTo(0, y + 9, 10, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = "#450a0a";
    ctx.moveTo(-12, y - 1);
    ctx.quadraticCurveTo(0, y + 12, 12, y - 1);
    ctx.quadraticCurveTo(0, y + 3, -12, y - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawHairHighlightRibbon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.quadraticCurveTo(cx - rx * 0.4, cy - 8, cx - rx * 0.1, cy - 2);
  ctx.moveTo(cx + rx * 0.15, cy - 2);
  ctx.quadraticCurveTo(cx + rx * 0.5, cy - 8, cx + rx, cy);
  ctx.stroke();
  ctx.restore();
}

function drawAnimeLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  botY: number,
  width: number,
  legColor: string,
  bootColor: string,
  trimColor?: string,
): void {
  const kneeY = topY + (botY - topY) * 0.45;
  ctx.beginPath();
  ctx.moveTo(x - width * 0.55, topY);
  ctx.lineTo(x + width * 0.55, topY);
  ctx.lineTo(x + width * 0.45, kneeY);
  ctx.lineTo(x - width * 0.45, kneeY);
  ctx.closePath();
  fillAndInk(ctx, legColor, INK, 3);

  // Boot
  ctx.beginPath();
  ctx.moveTo(x - width * 0.48, kneeY);
  ctx.lineTo(x + width * 0.48, kneeY);
  ctx.lineTo(x + width * 0.52, botY - 8);
  ctx.lineTo(x + width * 0.65, botY);
  ctx.lineTo(x - width * 0.52, botY);
  ctx.closePath();
  fillAndInk(ctx, bootColor, INK, 3.2);

  if (trimColor) {
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.46, kneeY + 4);
    ctx.lineTo(x + width * 0.46, kneeY + 4);
    ctx.stroke();
  }
}

function drawHiddenServant(
  ctx: CanvasRenderingContext2D,
  pose: ServantPose,
  phase: number,
  ringHex?: string,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
  const bob =
    pose === "idle"
      ? Math.sin(phase * Math.PI * 2) * 6
      : pose === "move"
        ? Math.abs(Math.sin(phase * Math.PI * 2)) * -12
        : 0;
  const shakeX = pose === "hit" ? Math.sin(phase * Math.PI * 8) * 12 : 0;

  drawGroundShadow(ctx, 256, 574, 108, 27, ringHex ?? "#991b1b");

  ctx.save();
  ctx.translate(shakeX, bob);

  // Menacing dark-crimson/violet spectral aura
  const grad = ctx.createRadialGradient(256, 348, 32, 256, 348, 188 + pulse * 20);
  grad.addColorStop(0, "rgba(127, 29, 29, 0.88)");
  grad.addColorStop(0.55, "rgba(88, 28, 135, 0.58)");
  grad.addColorStop(1, "rgba(15, 10, 25, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(256, 356, 174, 210, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rising swirling shadow wisps
  ctx.fillStyle = "rgba(12, 8, 22, 0.92)";
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + phase * Math.PI * 2;
    const wx = 256 + Math.cos(angle) * (76 + pulse * 16);
    const wy = 400 + Math.sin(angle * 2) * 34 - i * 16;
    ctx.beginPath();
    ctx.ellipse(wx, wy, 20, 46, Math.sin(angle) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shrouded anime cloaked silhouette with jagged hem
  ctx.fillStyle = "#08060e";
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(256, 146);
  ctx.bezierCurveTo(322, 162, 342, 248, 358, 434);
  ctx.lineTo(342, 554);
  ctx.lineTo(304, 534);
  ctx.lineTo(278, 560);
  ctx.lineTo(256, 536);
  ctx.lineTo(234, 560);
  ctx.lineTo(208, 534);
  ctx.lineTo(170, 554);
  ctx.lineTo(154, 434);
  ctx.bezierCurveTo(170, 248, 190, 162, 256, 146);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner cloak fold shadows
  ctx.strokeStyle = "rgba(220, 38, 38, 0.32)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(222, 256);
  ctx.quadraticCurveTo(204, 380, 192, 512);
  ctx.moveTo(290, 256);
  ctx.quadraticCurveTo(308, 380, 320, 512);
  ctx.stroke();

  // Deep pointed anime hood
  ctx.fillStyle = "#040208";
  ctx.strokeStyle = "#991b1b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 126);
  ctx.bezierCurveTo(306, 148, 316, 204, 294, 246);
  ctx.quadraticCurveTo(256, 258, 218, 246);
  ctx.bezierCurveTo(196, 204, 206, 148, 256, 126);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing crimson anime eyes
  ctx.fillStyle = pose === "cast" ? "#f43f5e" : "#ef4444";
  ctx.shadowColor = "#ef4444";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(222, 206);
  ctx.quadraticCurveTo(236, 202, 244, 212);
  ctx.quadraticCurveTo(232, 216, 222, 206);
  ctx.moveTo(290, 206);
  ctx.quadraticCurveTo(276, 202, 268, 212);
  ctx.quadraticCurveTo(280, 216, 290, 206);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (pose === "cast") {
    ctx.strokeStyle = "rgba(244, 63, 94, 0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 336, 86 + pulse * 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawClassCrestServant(
  ctx: CanvasRenderingContext2D,
  servantClass: ServantClass,
  pose: ServantPose,
  phase: number,
  ringHex?: string,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
  const bob =
    pose === "idle"
      ? Math.sin(phase * Math.PI * 2) * 6
      : pose === "move"
        ? Math.abs(Math.sin(phase * Math.PI * 2)) * -10
        : 0;
  const lean = pose === "move" ? 0.08 : pose === "hit" ? -0.1 : 0;

  const classColors: Record<ServantClass, string> = {
    SABER: "#3b82f6",
    ARCHER: "#ef4444",
    LANCER: "#06b6d4",
    RIDER: "#a855f7",
    CASTER: "#6366f1",
    ASSASSIN: "#94a3b8",
    BERSERKER: "#f97316",
    EXTRA: "#facc15",
  };
  const crestColor = classColors[servantClass] ?? "#38bdf8";

  drawGroundShadow(ctx, 256, 574, 102, 26, ringHex ?? crestColor);

  ctx.save();
  ctx.translate(256, 362 + bob);
  ctx.rotate(lean);

  // Outer Fate Class Card medallion glow
  const glow = ctx.createRadialGradient(0, -18, 26, 0, -18, 184);
  glow.addColorStop(0, `${crestColor}66`);
  glow.addColorStop(0.6, `${crestColor}22`);
  glow.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -18, 184, 0, Math.PI * 2);
  ctx.fill();

  // Ornate double card ring behind silhouette
  ctx.strokeStyle = `${crestColor}aa`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -14, 132, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(248, 250, 252, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -14, 120, 0, Math.PI * 2);
  ctx.stroke();

  // Dark anime-proportioned silhouette bust behind crest
  ctx.fillStyle = "#0b1120";
  ctx.strokeStyle = crestColor;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, -114, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-74, -48);
  ctx.quadraticCurveTo(0, -64, 74, -48);
  ctx.lineTo(90, 174);
  ctx.lineTo(-90, 174);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp Class-crest weapon emblem
  ctx.save();
  ctx.translate(0, 16);
  ctx.strokeStyle = "#f8fafc";
  ctx.fillStyle = crestColor;
  ctx.lineWidth = 4.5;

  switch (servantClass) {
    case "SABER": {
      ctx.beginPath();
      ctx.moveTo(0, -108);
      ctx.lineTo(18, -64);
      ctx.lineTo(14, 50);
      ctx.lineTo(-14, 50);
      ctx.lineTo(-18, -64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-48, 46, 96, 16, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-8, 62, 16, 36);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "ARCHER": {
      ctx.beginPath();
      ctx.arc(-12, 0, 82, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, -82);
      ctx.lineTo(-12, 82);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-36, 0);
      ctx.lineTo(86, 0);
      ctx.lineTo(62, -16);
      ctx.moveTo(86, 0);
      ctx.lineTo(62, 16);
      ctx.stroke();
      break;
    }
    case "LANCER": {
      ctx.beginPath();
      ctx.moveTo(-62, 90);
      ctx.lineTo(62, -90);
      ctx.lineTo(36, -74);
      ctx.moveTo(62, -90);
      ctx.lineTo(54, -54);
      ctx.moveTo(62, 90);
      ctx.lineTo(-62, -90);
      ctx.stroke();
      break;
    }
    case "RIDER": {
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-52, -12);
      ctx.quadraticCurveTo(-96, -52, -80, 16);
      ctx.moveTo(52, -12);
      ctx.quadraticCurveTo(96, -52, 80, 16);
      ctx.stroke();
      break;
    }
    case "CASTER": {
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(0, 96);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -68, 28 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "ASSASSIN": {
      ctx.beginPath();
      ctx.arc(0, -20, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#09090b";
      ctx.beginPath();
      ctx.arc(-14, -24, 8, 0, Math.PI * 2);
      ctx.arc(14, -24, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-56, 68);
      ctx.lineTo(56, 20);
      ctx.moveTo(56, 68);
      ctx.lineTo(-56, 20);
      ctx.stroke();
      break;
    }
    case "BERSERKER": {
      ctx.beginPath();
      ctx.moveTo(-16, -88);
      ctx.lineTo(56, -56);
      ctx.lineTo(40, 24);
      ctx.lineTo(-16, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, -88);
      ctx.lineTo(-16, 94);
      ctx.stroke();
      break;
    }
    case "EXTRA": {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 68 : 28;
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();

  // Crisp Class tag banner
  ctx.fillStyle = "rgba(11, 16, 28, 0.94)";
  ctx.beginPath();
  ctx.roundRect(-96, 132, 192, 42, 10);
  ctx.fill();
  ctx.strokeStyle = crestColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 22px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(servantClass, 0, 153);

  ctx.restore();
}

function drawArtoria(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  pose: ServantPose,
  phase: number,
  toggles: ServantVisualToggles,
): void {
  const wind = Math.sin(phase * Math.PI * 2) * 6;

  // Back hair & ribbon tails
  ctx.beginPath();
  ctx.arc(0, -148, 22, 0, Math.PI * 2);
  fillAndInk(ctx, profile.hairColor, INK, 3.2);
  // Blue crown ribbon bow
  ctx.beginPath();
  ctx.moveTo(-26, -138);
  ctx.lineTo(-42, -148);
  ctx.lineTo(-34, -126);
  ctx.closePath();
  ctx.moveTo(26, -138);
  ctx.lineTo(42, -148);
  ctx.lineTo(34, -126);
  ctx.closePath();
  fillAndInk(ctx, "#2563eb", INK, 2.5);

  // Flowing royal blue billowing skirt
  ctx.beginPath();
  ctx.moveTo(-48, 28);
  ctx.bezierCurveTo(-74, 92, -92 + wind, 148, -96 + wind, 188);
  ctx.lineTo(96 + wind * 0.5, 188);
  ctx.bezierCurveTo(88, 146, 72, 90, 48, 28);
  ctx.closePath();
  fillAndInk(ctx, "#1e3a8a", INK, 3.5);

  // Cel-shaded skirt folds
  ctx.fillStyle = "#172554";
  ctx.beginPath();
  ctx.moveTo(-44, 42);
  ctx.lineTo(-68 + wind * 0.6, 186);
  ctx.lineTo(-42 + wind * 0.4, 186);
  ctx.closePath();
  ctx.moveTo(44, 42);
  ctx.lineTo(68 + wind * 0.4, 186);
  ctx.lineTo(42 + wind * 0.3, 186);
  ctx.closePath();
  ctx.fill();

  // White front apron panel & gold trim
  ctx.beginPath();
  ctx.moveTo(-22, 32);
  ctx.lineTo(-36 + wind * 0.3, 184);
  ctx.lineTo(36 + wind * 0.3, 184);
  ctx.lineTo(22, 32);
  ctx.closePath();
  fillAndInk(ctx, "#f8fafc", "#facc15", 3.5);

  // Silver armored tassets (hip plates)
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24, 30);
    ctx.lineTo(side * 64, 48);
    ctx.lineTo(side * 58, 94);
    ctx.lineTo(side * 22, 82);
    ctx.closePath();
    fillAndInk(ctx, "#cbd5e1", INK, 3);
    // Metallic highlight slash
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(side * 34, 44);
    ctx.lineTo(side * 50, 76);
    ctx.stroke();
  }

  // Royal blue torso tunic + silver breastplate
  ctx.beginPath();
  ctx.moveTo(-44, -52);
  ctx.lineTo(44, -52);
  ctx.lineTo(36, 36);
  ctx.lineTo(-36, 36);
  ctx.closePath();
  fillAndInk(ctx, "#1d4ed8", INK, 3.5);

  // Silver cuirass
  ctx.beginPath();
  ctx.moveTo(-40, -48);
  ctx.quadraticCurveTo(0, -56, 40, -48);
  ctx.lineTo(32, 16);
  ctx.quadraticCurveTo(0, 26, -32, 16);
  ctx.closePath();
  fillAndInk(ctx, "#cbd5e1", INK, 3.2);

  // Cuirass cel-shadow & specular
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.moveTo(6, -46);
  ctx.lineTo(38, -46);
  ctx.lineTo(30, 14);
  ctx.lineTo(4, 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-26, -34);
  ctx.lineTo(-14, -10);
  ctx.stroke();

  // Gold waist belt & emblem
  ctx.beginPath();
  ctx.roundRect(-36, 20, 72, 14, 5);
  fillAndInk(ctx, "#facc15", INK, 2.8);

  // Left arm & silver gauntlet
  ctx.beginPath();
  ctx.moveTo(-44, -40);
  ctx.lineTo(-68, 10);
  ctx.lineTo(-50, 18);
  ctx.lineTo(-32, -26);
  ctx.closePath();
  fillAndInk(ctx, "#1d4ed8", INK, 3);
  ctx.beginPath();
  ctx.roundRect(-72, 6, 22, 34, 6);
  fillAndInk(ctx, "#cbd5e1", INK, 3);

  // Winged silver pauldrons
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 28, -54);
    ctx.quadraticCurveTo(side * 66, -56, side * 72, -26);
    ctx.quadraticCurveTo(side * 52, -16, side * 28, -28);
    ctx.closePath();
    fillAndInk(ctx, "#e2e8f0", INK, 3.2);
  }

  // Head & sculpted face
  drawAnimeNeckAndHead(ctx, {
    skinColor: profile.skinColor,
    shadowColor: "#efc4a4",
    jawWidth: 34,
    chinY: -72,
  });

  // Emerald noble anime eyes & determined mouth
  drawAnimeEyes(ctx, {
    eyeColor: profile.eyeColor,
    irisDark: "#047857",
    browColor: "#b45309",
    centerY: -102,
    spreadX: 14,
    style: "noble",
  });
  drawAnimeMouth(ctx, -82, "determined");

  // Layered blonde bangs + side locks
  ctx.beginPath();
  ctx.moveTo(-38, -110);
  ctx.bezierCurveTo(-40, -152, 40, -152, 38, -110);
  ctx.lineTo(36, -68);
  ctx.lineTo(26, -86);
  ctx.lineTo(22, -106);
  ctx.lineTo(10, -96);
  ctx.lineTo(0, -112);
  ctx.lineTo(-10, -96);
  ctx.lineTo(-22, -106);
  ctx.lineTo(-26, -86);
  ctx.lineTo(-36, -68);
  ctx.closePath();
  fillAndInk(ctx, profile.hairColor, INK, 3);
  drawHairHighlightRibbon(ctx, 0, -124, 24, "#fef08a");

  // Iconic Saber ahoge
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, -144);
  ctx.quadraticCurveTo(18, -184, 38, -164);
  ctx.stroke();
  ctx.strokeStyle = profile.hairColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -144);
  ctx.quadraticCurveTo(18, -184, 38, -164);
  ctx.stroke();

  // Right arm & Excalibur / Invisible Air
  ctx.save();
  const swordAngle = pose === "cast" ? -0.28 : pose === "move" ? 0.45 : 0.3;
  ctx.translate(66, -12);
  ctx.rotate(swordAngle);

  // Gauntlet grip
  ctx.beginPath();
  ctx.roundRect(-12, 16, 24, 28, 6);
  fillAndInk(ctx, "#cbd5e1", INK, 3);

  if (toggles.invisibleAir) {
    // Translucent cyan wind vortex shroud
    for (let w = 0; w < 4; w++) {
      ctx.strokeStyle = w % 2 === 0 ? "rgba(125, 211, 252, 0.9)" : "rgba(224, 242, 254, 0.8)";
      ctx.lineWidth = 5 - w * 0.7;
      ctx.beginPath();
      ctx.ellipse(0, -76 + w * 28, 18 - w * 2, 46, 0.25 * (w % 2 === 0 ? 1 : -1), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.roundRect(-24, 16, 48, 12, 4);
    fillAndInk(ctx, "#facc15", INK, 2.8);
  } else {
    // Excalibur golden hilt + crossguard + gleaming blade
    ctx.beginPath();
    ctx.roundRect(-6, 26, 12, 34, 4);
    fillAndInk(ctx, "#1e3a8a", INK, 2.5);
    ctx.beginPath();
    ctx.arc(0, 62, 8, 0, Math.PI * 2);
    fillAndInk(ctx, "#facc15", INK, 2.5);

    // Blade
    ctx.beginPath();
    ctx.moveTo(0, -172);
    ctx.lineTo(13, -136);
    ctx.lineTo(11, 18);
    ctx.lineTo(-11, 18);
    ctx.lineTo(-13, -136);
    ctx.closePath();
    fillAndInk(ctx, "#e2e8f0", INK, 3);

    // Blade cel-shade half & gold fuller
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(0, -172);
    ctx.lineTo(13, -136);
    ctx.lineTo(11, 18);
    ctx.lineTo(0, 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -132);
    ctx.lineTo(0, 12);
    ctx.stroke();

    // Ornate golden crossguard
    ctx.beginPath();
    ctx.moveTo(-28, 14);
    ctx.lineTo(28, 14);
    ctx.lineTo(22, 28);
    ctx.lineTo(-22, 28);
    ctx.closePath();
    fillAndInk(ctx, "#facc15", INK, 2.8);
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(-10, 18, 20, 6);
  }
  ctx.restore();
}

function drawGilgamesh(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  pose: ServantPose,
  phase: number,
  toggles: ServantVisualToggles,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
  const armored = toggles.goldenArmor !== false;

  // Gate of Babylon golden portals behind him
  if (armored || pose === "cast") {
    for (let r = 0; r < 4; r++) {
      const rx = r < 2 ? -116 - r * 30 : 116 + (r - 2) * 30;
      const ry = -112 + (r % 2) * 74;
      const rad = 28 + pulse * 6;
      const gGrad = ctx.createRadialGradient(rx, ry, 4, rx, ry, rad);
      gGrad.addColorStop(0, "rgba(254, 240, 138, 0.95)");
      gGrad.addColorStop(0.6, "rgba(234, 179, 8, 0.55)");
      gGrad.addColorStop(1, "rgba(234, 179, 8, 0)");
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, rad * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Emerging ornate golden blade
      const dir = rx < 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 5);
      ctx.lineTo(rx + dir * 44, ry + 8);
      ctx.lineTo(rx, ry + 16);
      ctx.closePath();
      fillAndInk(ctx, "#fde047", INK, 2.2);
    }
  }

  // Boots / greaves
  drawAnimeLeg(ctx, -22, 84, 188, 28, "#1e293b", armored ? "#eab308" : "#0f172a", "#fef08a");
  drawAnimeLeg(ctx, 22, 84, 188, 28, "#1e293b", armored ? "#eab308" : "#0f172a", "#fef08a");

  // Crimson waist-cloth with gold border
  ctx.beginPath();
  ctx.moveTo(-46, 30);
  ctx.lineTo(-68, 174);
  ctx.lineTo(0, 186);
  ctx.lineTo(68, 174);
  ctx.lineTo(46, 30);
  ctx.closePath();
  fillAndInk(ctx, "#991b1b", "#eab308", 4);
  ctx.fillStyle = "#7f1d1d";
  ctx.beginPath();
  ctx.moveTo(8, 34);
  ctx.lineTo(64, 172);
  ctx.lineTo(14, 180);
  ctx.closePath();
  ctx.fill();

  // Torso: Golden Armor vs Sleek Dark Tunic
  ctx.beginPath();
  ctx.moveTo(-48, -54);
  ctx.lineTo(48, -54);
  ctx.lineTo(40, 36);
  ctx.lineTo(-40, 36);
  ctx.closePath();
  fillAndInk(ctx, armored ? "#eab308" : "#0f172a", INK, 3.5);

  if (armored) {
    // Cel-shaded gold armor plates & crimson gem
    ctx.fillStyle = "#ca8a04";
    ctx.beginPath();
    ctx.moveTo(4, -52);
    ctx.lineTo(46, -52);
    ctx.lineTo(38, 34);
    ctx.lineTo(4, 34);
    ctx.closePath();
    ctx.fill();

    // Specular gold shine
    ctx.strokeStyle = "#fef9c3";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-30, -38);
    ctx.lineTo(-14, -12);
    ctx.stroke();

    // Crimson chest jewel
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(10, -22);
    ctx.lineTo(0, -8);
    ctx.lineTo(-10, -22);
    ctx.closePath();
    fillAndInk(ctx, "#dc2626", "#fef08a", 2.2);

    // Ornate spiked golden pauldrons
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, -56);
      ctx.lineTo(side * 84, -68);
      ctx.lineTo(side * 72, -24);
      ctx.lineTo(side * 38, -22);
      ctx.closePath();
      fillAndInk(ctx, "#facc15", INK, 3.2);
    }
  } else {
    // Sleek crimson sash trim on dark tunic
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-28, -52);
    ctx.lineTo(0, -18);
    ctx.lineTo(28, -52);
    ctx.stroke();
  }

  // Arms & gauntlets
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(side === -1 ? -68 : 44, -26, 24, 62, 8);
    fillAndInk(ctx, armored ? "#eab308" : "#1e293b", INK, 3);
  }

  // Head & sculpted face
  drawAnimeNeckAndHead(ctx, {
    skinColor: profile.skinColor,
    shadowColor: "#e8bfa0",
    jawWidth: 34,
    chinY: -72,
  });

  drawAnimeEyes(ctx, {
    eyeColor: profile.eyeColor,
    irisDark: "#7f1d1d",
    browColor: "#b45309",
    centerY: -102,
    spreadX: 14,
    style: "regal",
  });
  drawAnimeMouth(ctx, -82, "smirk");

  // Spiky swept-back golden anime hair
  ctx.beginPath();
  ctx.moveTo(-40, -110);
  ctx.lineTo(-46, -138);
  ctx.lineTo(-28, -158);
  ctx.lineTo(-18, -146);
  ctx.lineTo(-4, -172);
  ctx.lineTo(12, -148);
  ctx.lineTo(30, -164);
  ctx.lineTo(44, -138);
  ctx.lineTo(40, -110);
  ctx.lineTo(26, -124);
  ctx.lineTo(8, -114);
  ctx.lineTo(-10, -126);
  ctx.lineTo(-26, -116);
  ctx.closePath();
  fillAndInk(ctx, profile.hairColor, INK, 3.2);
  drawHairHighlightRibbon(ctx, 0, -136, 24, "#fef9c3");
}

function drawDiarmuid(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  pose: ServantPose,
  _phase: number,
): void {
  // Athletic legs & armored boots
  drawAnimeLeg(ctx, -22, 60, 188, 28, "#1e293b", "#0f172a", "#14b8a6");
  drawAnimeLeg(ctx, 22, 60, 188, 28, "#1e293b", "#0f172a", "#14b8a6");

  // Sleek teal-navy Celtic bodysuit
  ctx.beginPath();
  ctx.moveTo(-44, -52);
  ctx.lineTo(44, -52);
  ctx.lineTo(36, 62);
  ctx.lineTo(-36, 62);
  ctx.closePath();
  fillAndInk(ctx, "#0f766e", INK, 3.4);

  // Cel-shaded torso musculature & leather strap
  ctx.fillStyle = "#115e59";
  ctx.beginPath();
  ctx.moveTo(4, -50);
  ctx.lineTo(42, -50);
  ctx.lineTo(34, 60);
  ctx.lineTo(4, 60);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-38, -48);
  ctx.lineTo(36, 46);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-38, 42, 76, 14, 4);
  fillAndInk(ctx, "#78350f", INK, 2.5);

  // Arms
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(side === -1 ? -64 : 42, -44, 22, 66, 8);
    fillAndInk(ctx, "#0f766e", INK, 3);
  }

  // Head & sculpted anime face
  drawAnimeNeckAndHead(ctx, {
    skinColor: profile.skinColor,
    shadowColor: "#ddb598",
    jawWidth: 33,
    chinY: -72,
  });

  drawAnimeEyes(ctx, {
    eyeColor: profile.eyeColor,
    irisDark: "#92400e",
    browColor: "#0f172a",
    centerY: -102,
    spreadX: 14,
    style: "charming",
  });
  // Iconic beauty mole under left eye
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(-16, -88, 2.2, 0, Math.PI * 2);
  ctx.fill();
  drawAnimeMouth(ctx, -82, "smirk");

  // Swept dark hair with loose locks
  ctx.beginPath();
  ctx.moveTo(-38, -110);
  ctx.bezierCurveTo(-40, -152, 40, -152, 38, -110);
  ctx.lineTo(28, -98);
  ctx.lineTo(14, -114);
  ctx.lineTo(2, -92);
  ctx.lineTo(-10, -114);
  ctx.lineTo(-26, -98);
  ctx.closePath();
  fillAndInk(ctx, profile.hairColor, INK, 3.2);
  drawHairHighlightRibbon(ctx, 0, -126, 22, "#64748b");

  // Gae Dearg (crimson long spear)
  ctx.save();
  const thrust = pose === "cast" ? -14 : pose === "move" ? 10 : 0;
  ctx.translate(thrust, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-88, 146);
  ctx.lineTo(66, -162);
  ctx.stroke();
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-88, 146);
  ctx.lineTo(66, -162);
  ctx.stroke();
  // Spearhead
  ctx.beginPath();
  ctx.moveTo(76, -182);
  ctx.lineTo(44, -148);
  ctx.lineTo(68, -136);
  ctx.closePath();
  fillAndInk(ctx, "#ef4444", INK, 2.8);

  // Gae Buidhe (golden curse spear)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(86, 134);
  ctx.lineTo(-48, -116);
  ctx.stroke();
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(86, 134);
  ctx.lineTo(-48, -116);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-58, -134);
  ctx.lineTo(-32, -106);
  ctx.lineTo(-50, -96);
  ctx.closePath();
  fillAndInk(ctx, "#fde047", INK, 2.5);
  ctx.restore();
}

function drawIskandar(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  pose: ServantPose,
  phase: number,
): void {
  const wind = Math.sin(phase * Math.PI * 2) * 8;

  // Broad sweeping crimson cloak
  ctx.beginPath();
  ctx.moveTo(-70, -56);
  ctx.lineTo(-116 + wind, 186);
  ctx.lineTo(116 + wind * 0.6, 186);
  ctx.lineTo(70, -56);
  ctx.closePath();
  fillAndInk(ctx, "#991b1b", INK, 3.8);

  // Cloak shadow fold
  ctx.fillStyle = "#7f1d1d";
  ctx.beginPath();
  ctx.moveTo(-66, -40);
  ctx.lineTo(-110 + wind, 184);
  ctx.lineTo(-54 + wind * 0.5, 184);
  ctx.closePath();
  ctx.fill();

  // Sturdy legs & bronze greaves
  drawAnimeLeg(ctx, -28, 72, 188, 34, "#7f1d1d", "#92400e", "#fde047");
  drawAnimeLeg(ctx, 28, 72, 188, 34, "#7f1d1d", "#92400e", "#fde047");

  // Broad heroic bronze cuirass
  ctx.beginPath();
  ctx.moveTo(-62, -56);
  ctx.lineTo(62, -56);
  ctx.lineTo(50, 52);
  ctx.lineTo(-50, 52);
  ctx.closePath();
  fillAndInk(ctx, "#b45309", INK, 3.8);

  // Bronze pectoral plates & gold trim
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-48, -42, 42, 34, 8);
  ctx.roundRect(6, -42, 42, 34, 8);
  ctx.stroke();

  // Pteruges skirt strips
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.roundRect(i * 20 - 8, 50, 16, 36, 3);
    fillAndInk(ctx, i % 2 === 0 ? "#92400e" : "#78350f", "#fde047", 2.2);
  }

  // Gold lion brooches on shoulders
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 58, -48, 13, 0, Math.PI * 2);
    fillAndInk(ctx, "#facc15", INK, 2.8);
  }

  // Broad muscular arms
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(side === -1 ? -86 : 60, -40, 26, 70, 10);
    fillAndInk(ctx, profile.skinColor, INK, 3.2);
  }

  // Broad head, wild red mane & full sculpted beard
  drawAnimeNeckAndHead(ctx, {
    skinColor: profile.skinColor,
    shadowColor: "#c88e64",
    jawWidth: 42,
    chinY: -74,
    neckWidth: 20,
  });

  drawAnimeEyes(ctx, {
    eyeColor: profile.eyeColor,
    irisDark: "#451a03",
    browColor: "#991b1b",
    centerY: -108,
    spreadX: 16,
    style: "fierce",
  });

  // Sculpted beard & mustache
  ctx.beginPath();
  ctx.moveTo(-32, -92);
  ctx.quadraticCurveTo(0, -44, 32, -92);
  ctx.lineTo(18, -96);
  ctx.quadraticCurveTo(0, -86, -18, -96);
  ctx.closePath();
  fillAndInk(ctx, profile.hairColor, INK, 3);
  drawAnimeMouth(ctx, -88, "grin");

  // Wild red mane
  ctx.beginPath();
  ctx.moveTo(-46, -112);
  ctx.lineTo(-56, -142);
  ctx.lineTo(-32, -164);
  ctx.lineTo(-10, -156);
  ctx.lineTo(4, -174);
  ctx.lineTo(24, -158);
  ctx.lineTo(52, -146);
  ctx.lineTo(46, -112);
  ctx.quadraticCurveTo(0, -132, -46, -112);
  ctx.closePath();
  fillAndInk(ctx, profile.hairColor, INK, 3.4);

  // Spatha broadsword
  ctx.beginPath();
  ctx.moveTo(86, -148);
  ctx.lineTo(100, -112);
  ctx.lineTo(98, 28);
  ctx.lineTo(74, 28);
  ctx.lineTo(74, -112);
  ctx.closePath();
  fillAndInk(ctx, "#e2e8f0", INK, 3.2);
  ctx.beginPath();
  ctx.roundRect(62, 26, 48, 12, 4);
  fillAndInk(ctx, "#facc15", INK, 2.8);

  if (pose === "cast") {
    ctx.strokeStyle = "#c084fc";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-110, -80);
    ctx.lineTo(-76, -40);
    ctx.lineTo(-104, 10);
    ctx.moveTo(114, -70);
    ctx.lineTo(84, -20);
    ctx.stroke();
  }
}

function drawGilles(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  pose: ServantPose,
  phase: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  // Tall indigo-violet clerical robes
  ctx.beginPath();
  ctx.moveTo(-50, -48);
  ctx.bezierCurveTo(-68, 42, -82, 122, -90, 190);
  ctx.lineTo(90, 190);
  ctx.bezierCurveTo(82, 122, 68, 42, 50, -48);
  ctx.closePath();
  fillAndInk(ctx, "#1e1b4b", INK, 3.5);

  // Gold occult trim lines
  ctx.strokeStyle = "#c084fc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -44);
  ctx.lineTo(-30, 188);
  ctx.moveTo(20, -44);
  ctx.lineTo(30, 188);
  ctx.stroke();

  // High flared collar
  ctx.beginPath();
  ctx.moveTo(-48, -46);
  ctx.lineTo(-68, -104);
  ctx.lineTo(-26, -74);
  ctx.lineTo(26, -74);
  ctx.lineTo(68, -104);
  ctx.lineTo(48, -46);
  ctx.closePath();
  fillAndInk(ctx, "#312e81", "#c084fc", 3);

  // Gaunt pale head
  drawAnimeNeckAndHead(ctx, {
    skinColor: profile.skinColor,
    shadowColor: "#a8a29e",
    jawWidth: 30,
    chinY: -74,
    showEars: false,
  });

  // Wide unblinking manic eyes
  drawAnimeEyes(ctx, {
    eyeColor: profile.eyeColor,
    irisDark: "#581c87",
    browColor: "#334155",
    centerY: -106,
    spreadX: 13,
    style: "mad",
  });
  drawAnimeMouth(ctx, -84, "manic");

  // Unkempt slate-grey hair
  ctx.beginPath();
  ctx.moveTo(-34, -116);
  ctx.lineTo(-38, -148);
  ctx.lineTo(-14, -158);
  ctx.lineTo(8, -154);
  ctx.lineTo(36, -144);
  ctx.lineTo(34, -116);
  ctx.lineTo(14, -126);
  ctx.lineTo(-12, -124);
  ctx.closePath();
  fillAndInk(ctx, profile.hairColor, INK, 3);

  // Prelati's Spellbook
  ctx.save();
  ctx.translate(-76, 18);
  ctx.rotate(-0.12);
  ctx.beginPath();
  ctx.roundRect(-28, -36, 56, 72, 6);
  fillAndInk(ctx, "#7c2d12", "#c084fc", 3.2);
  // Eldritch eye on book cover
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
  fillAndInk(ctx, "#a855f7", "#fef08a", 2);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (pose === "cast") {
    ctx.strokeStyle = "rgba(192, 132, 252, 0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-76, 18, 46 + pulse * 10, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHassan(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  pose: ServantPose,
  phase: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  // Agile legs
  drawAnimeLeg(ctx, -24, 64, 188, 24, "#18181b", "#09090b", "#52525b");
  drawAnimeLeg(ctx, 24, 64, 188, 24, "#18181b", "#09090b", "#52525b");

  // Tattered midnight assassin cloak
  ctx.beginPath();
  ctx.moveTo(-48, -48);
  ctx.lineTo(-84, 168);
  ctx.lineTo(-42, 146);
  ctx.lineTo(-14, 174);
  ctx.lineTo(14, 146);
  ctx.lineTo(44, 174);
  ctx.lineTo(84, 168);
  ctx.lineTo(48, -48);
  ctx.closePath();
  fillAndInk(ctx, "#18181b", "#52525b", 3.4);

  // Bandaged arms
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(side === -1 ? -64 : 42, -38, 22, 66, 8);
    fillAndInk(ctx, "#27272a", INK, 3);
    ctx.strokeStyle = "#a1a1aa";
    ctx.lineWidth = 2.5;
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.moveTo(side === -1 ? -62 : 44, -20 + b * 14);
      ctx.lineTo(side === -1 ? -44 : 62, -14 + b * 14);
      ctx.stroke();
    }
  }

  // Deep hood
  ctx.beginPath();
  ctx.arc(0, -106, 48, 0, Math.PI * 2);
  fillAndInk(ctx, "#09090b", "#3f3f46", 3.4);

  // Sculpted pale skull mask
  ctx.beginPath();
  ctx.moveTo(-28, -118);
  ctx.bezierCurveTo(-30, -144, 30, -144, 28, -118);
  ctx.lineTo(24, -84);
  ctx.lineTo(14, -72);
  ctx.lineTo(-14, -72);
  ctx.lineTo(-24, -84);
  ctx.closePath();
  fillAndInk(ctx, "#e2e8f0", INK, 3.2);

  // Skull eye sockets & glowing crimson eyes
  ctx.fillStyle = "#09090b";
  ctx.beginPath();
  ctx.ellipse(-12, -106, 8, 6, 0.15, 0, Math.PI * 2);
  ctx.ellipse(12, -106, 8, 6, -0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = profile.eyeColor;
  ctx.shadowColor = "#ef4444";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.ellipse(-12, -106, 4.5, 2.5, 0.15, 0, Math.PI * 2);
  ctx.ellipse(12, -106, 4.5, 2.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Skull teeth lines
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (let t = -8; t <= 8; t += 4) {
    ctx.beginPath();
    ctx.moveTo(t, -82);
    ctx.lineTo(t, -73);
    ctx.stroke();
  }

  // Dual curved Zabaniya throwing dirks
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 54, 16);
    ctx.quadraticCurveTo(side * 96, -8, side * 112, -40);
    ctx.quadraticCurveTo(side * 84, -22, side * 48, 8);
    ctx.closePath();
    fillAndInk(ctx, "#cbd5e1", INK, 2.8);
  }

  if (pose === "cast") {
    ctx.strokeStyle = `rgba(100, 116, 139, ${0.4 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -20, 118, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawLancelot(
  ctx: CanvasRenderingContext2D,
  _profile: ServantSpriteProfile,
  pose: ServantPose,
  phase: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  // Heavy black-iron greaves
  drawAnimeLeg(ctx, -26, 68, 188, 34, "#0f172a", "#090d16", "#6366f1");
  drawAnimeLeg(ctx, 26, 68, 188, 34, "#0f172a", "#090d16", "#6366f1");

  // Jagged black plate cuirass
  ctx.beginPath();
  ctx.moveTo(-54, -54);
  ctx.lineTo(54, -54);
  ctx.lineTo(44, 68);
  ctx.lineTo(-44, 68);
  ctx.closePath();
  fillAndInk(ctx, "#0f172a", "#6366f1", 3.5);

  // Glowing crimson/violet corruption veins
  ctx.strokeStyle = pose === "cast" ? "#f43f5e" : "#ef4444";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-34, -34);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-24, 30);
  ctx.moveTo(32, -30);
  ctx.lineTo(12, 4);
  ctx.lineTo(28, 44);
  ctx.stroke();

  // Spiked pauldrons
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 34, -56);
    ctx.lineTo(side * 86, -68);
    ctx.lineTo(side * 76, -18);
    ctx.lineTo(side * 38, -22);
    ctx.closePath();
    fillAndInk(ctx, "#090d16", "#6366f1", 3.2);
  }

  // Trailing crimson helm plume
  ctx.beginPath();
  ctx.moveTo(0, -142);
  ctx.quadraticCurveTo(-58, -166, -74, -104);
  ctx.quadraticCurveTo(-36, -124, 0, -124);
  ctx.closePath();
  fillAndInk(ctx, "#dc2626", INK, 3);

  // Spiked full-face dark helm
  ctx.beginPath();
  ctx.moveTo(-38, -82);
  ctx.lineTo(-32, -156);
  ctx.lineTo(-8, -134);
  ctx.lineTo(0, -162);
  ctx.lineTo(8, -134);
  ctx.lineTo(32, -156);
  ctx.lineTo(38, -82);
  ctx.lineTo(0, -68);
  ctx.closePath();
  fillAndInk(ctx, "#090d16", "#6366f1", 3.4);

  // Glowing crimson visor slit
  ctx.fillStyle = "#ef4444";
  ctx.shadowColor = "#ef4444";
  ctx.shadowBlur = 16 + pulse * 6;
  ctx.beginPath();
  ctx.moveTo(-24, -108);
  ctx.lineTo(24, -108);
  ctx.lineTo(18, -98);
  ctx.lineTo(-18, -98);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  // Arondight massive dark-steel broadsword
  ctx.beginPath();
  ctx.moveTo(78, -174);
  ctx.lineTo(94, -132);
  ctx.lineTo(90, 48);
  ctx.lineTo(66, 48);
  ctx.lineTo(66, -132);
  ctx.closePath();
  fillAndInk(ctx, "#1e1b4b", "#ef4444", 3.2);
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(79, -126);
  ctx.lineTo(79, 36);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(54, 44, 50, 14, 4);
  fillAndInk(ctx, "#090d16", "#ef4444", 2.8);
}

function drawBB(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  _pose: ServantPose,
  phase: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  // Moon Cell holographic glitch squares
  ctx.fillStyle = "rgba(236, 72, 153, 0.42)";
  ctx.fillRect(-118, -138 + pulse * 8, 32, 32);
  ctx.fillStyle = "rgba(56, 189, 248, 0.42)";
  ctx.fillRect(86, -96 - pulse * 8, 28, 28);
  ctx.fillRect(-98, 42, 20, 20);

  // Back violet hair curtain
  ctx.beginPath();
  ctx.roundRect(-48, -138, 96, 154, 34);
  fillAndInk(ctx, profile.hairColor, INK, 3.4);

  // Slender legs & heeled boots
  drawAnimeLeg(ctx, -18, 114, 188, 20, "#18181b", "#09090b", "#f472b6");
  drawAnimeLeg(ctx, 18, 114, 188, 20, "#18181b", "#09090b", "#f472b6");

  // Pleated magenta-plum skirt
  ctx.beginPath();
  ctx.moveTo(-40, 42);
  ctx.lineTo(-64, 122);
  ctx.lineTo(64, 122);
  ctx.lineTo(40, 42);
  ctx.closePath();
  fillAndInk(ctx, "#9d174d", INK, 3.2);
  ctx.strokeStyle = "#f472b6";
  ctx.lineWidth = 2.2;
  for (const px of [-24, 0, 24]) {
    ctx.beginPath();
    ctx.moveTo(px, 46);
    ctx.lineTo(px * 1.4, 120);
    ctx.stroke();
  }

  // Dark tailored blazer & crimson ribbon
  ctx.beginPath();
  ctx.roundRect(-42, -48, 84, 94, 14);
  fillAndInk(ctx, "#18181b", "#f472b6", 3.2);
  ctx.beginPath();
  ctx.moveTo(-18, -48);
  ctx.lineTo(0, -14);
  ctx.lineTo(18, -48);
  ctx.closePath();
  fillAndInk(ctx, "#f8fafc", INK, 2.5);
  // Crimson bow
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(-18, -38);
  ctx.lineTo(-14, -20);
  ctx.closePath();
  ctx.moveTo(0, -30);
  ctx.lineTo(18, -38);
  ctx.lineTo(14, -20);
  ctx.closePath();
  fillAndInk(ctx, "#e11d48", INK, 2.2);

  // Head & expressive playful anime face
  drawAnimeNeckAndHead(ctx, {
    skinColor: profile.skinColor,
    shadowColor: "#efc4b4",
    jawWidth: 32,
    chinY: -70,
  });

  drawAnimeEyes(ctx, {
    eyeColor: profile.eyeColor,
    irisDark: "#9d174d",
    browColor: "#581c87",
    centerY: -100,
    spreadX: 13,
    style: "playful",
  });
  drawAnimeMouth(ctx, -80, "tease");

  // Violet bangs + twin pink hair ribbons
  ctx.beginPath();
  ctx.moveTo(-36, -110);
  ctx.bezierCurveTo(-38, -150, 38, -150, 36, -110);
  ctx.lineTo(24, -98);
  ctx.lineTo(10, -112);
  ctx.lineTo(0, -96);
  ctx.lineTo(-10, -112);
  ctx.lineTo(-24, -98);
  ctx.closePath();
  fillAndInk(ctx, profile.hairColor, INK, 3);
  drawHairHighlightRibbon(ctx, 0, -124, 22, "#f472b6");

  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 34, -128, 8, 0, Math.PI * 2);
    fillAndInk(ctx, "#ec4899", INK, 2.2);
  }

  // Moon Cell Pointer baton
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(48, 16);
  ctx.lineTo(108, -94);
  ctx.stroke();
  ctx.strokeStyle = "#f472b6";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(48, 16);
  ctx.lineTo(108, -94);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(112, -100, 12, 0, Math.PI * 2);
  fillAndInk(ctx, "#ec4899", "#f8fafc", 2.5);
}

function drawRevealedServant(
  ctx: CanvasRenderingContext2D,
  profile: ServantSpriteProfile,
  pose: ServantPose,
  phase: number,
  toggles: ServantVisualToggles,
  ringHex?: string,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
  const bob =
    pose === "idle"
      ? Math.sin(phase * Math.PI * 2) * 6
      : pose === "move"
        ? Math.abs(Math.sin(phase * Math.PI * 2)) * -12
        : pose === "cast"
          ? -8 - pulse * 6
          : 0;
  const lean = pose === "move" ? 0.1 : pose === "hit" ? -0.14 : 0;
  const hitJitterX = pose === "hit" ? Math.sin(phase * Math.PI * 10) * 10 : 0;

  drawGroundShadow(ctx, 256, 576, 110, 28, ringHex ?? profile.auraColor);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (toggles.spiritForm) {
    ctx.globalAlpha = 0.45;
  }
  ctx.translate(256 + hitJitterX, 368 + bob);
  ctx.rotate(lean);

  // Background aura for cast or goldenArmor
  if (pose === "cast" || toggles.goldenArmor) {
    const auraRadius = toggles.goldenArmor ? 210 : 176;
    const auraGrad = ctx.createRadialGradient(0, -20, 28, 0, -20, auraRadius);
    auraGrad.addColorStop(
      0,
      toggles.goldenArmor ? "rgba(250, 204, 21, 0.55)" : `${profile.auraColor}66`,
    );
    auraGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, -20, auraRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hit flash impact lines
  if (pose === "hit") {
    ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-84, -110);
    ctx.lineTo(84, 70);
    ctx.moveTo(76, -100);
    ctx.lineTo(-68, 50);
    ctx.stroke();
  }

  switch (profile.id) {
    case "artoria":
      drawArtoria(ctx, profile, pose, phase, toggles);
      break;
    case "gilgamesh":
      drawGilgamesh(ctx, profile, pose, phase, toggles);
      break;
    case "diarmuid":
      drawDiarmuid(ctx, profile, pose, phase);
      break;
    case "iskandar":
      drawIskandar(ctx, profile, pose, phase);
      break;
    case "gilles":
      drawGilles(ctx, profile, pose, phase);
      break;
    case "hassan":
      drawHassan(ctx, profile, pose, phase);
      break;
    case "lancelot":
      drawLancelot(ctx, profile, pose, phase);
      break;
    case "bb":
      drawBB(ctx, profile, pose, phase);
      break;
  }

  ctx.restore();
}

function drawTopOverlay(
  ctx: CanvasRenderingContext2D,
  opts: RenderServantStandeeOptions,
): void {
  let labelY = 48;
  if (typeof opts.hp === "number" && typeof opts.hpMax === "number" && opts.hpMax > 0) {
    const pct = Math.max(0, Math.min(1, opts.hp / opts.hpMax));
    ctx.fillStyle = "rgba(11, 14, 20, 0.9)";
    ctx.beginPath();
    ctx.roundRect(136, 66, 240, 22, 6);
    ctx.fill();
    ctx.fillStyle = pct > 0.5 ? "#22c55e" : pct > 0.25 ? "#f59e0b" : "#ef4444";
    ctx.fillRect(140, 70, Math.round(232 * pct), 14);
    if (opts.shield && opts.shield > 0) {
      const sp = Math.min(1, opts.shield / opts.hpMax);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(140, 70, Math.round(232 * sp), 5);
    }
    labelY = 36;
  }

  if (opts.topLabel) {
    ctx.font = "bold 28px sans-serif";
    const tw = Math.min(480, ctx.measureText(opts.topLabel).width + 34);
    ctx.fillStyle = "rgba(10, 14, 22, 0.86)";
    ctx.beginPath();
    ctx.roundRect(256 - tw / 2, labelY - 22, tw, 44, 12);
    ctx.fill();
    ctx.fillStyle = opts.topColor ?? "#f4ecd8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.topLabel, 256, labelY);
  }
}

export function renderServantStandeeCanvas(
  canvasOrCtx: HTMLCanvasElement | CanvasRenderingContext2D,
  opts: RenderServantStandeeOptions,
): void {
  const ctx = resolveCtx(canvasOrCtx);
  ctx.clearRect(0, 0, SERVANT_CANVAS_WIDTH, SERVANT_CANVAS_HEIGHT);

  const pose: ServantPose = opts.pose ?? "idle";
  const phase = Number.isFinite(opts.animPhase) ? (((opts.animPhase ?? 0) % 1) + 1) % 1 : 0;
  const toggles: ServantVisualToggles = opts.toggles ?? {};
  const ringHex = typeof opts.ringColor === "number" ? hexCss(opts.ringColor) : undefined;
  const profile = getServantSpriteProfile(opts.servantId, opts.servantClass);

  if (opts.visualState === "HIDDEN") {
    drawHiddenServant(ctx, pose, phase, ringHex);
  } else if (opts.visualState === "CLASS") {
    drawClassCrestServant(ctx, opts.servantClass ?? profile.servantClass, pose, phase, ringHex);
  } else {
    drawRevealedServant(ctx, profile, pose, phase, toggles, ringHex);
  }

  drawTopOverlay(ctx, opts);
}

const SERVANT_TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();
const MAX_CACHE_ENTRIES = 128;

export function clearServantSpriteCache(): void {
  for (const tex of SERVANT_TEXTURE_CACHE.values()) {
    tex.dispose();
  }
  SERVANT_TEXTURE_CACHE.clear();
}

export function createServantStandeeCanvasTexture(
  opts: RenderServantStandeeOptions,
): THREE.CanvasTexture {
  const quantizedPhase = Math.round((((opts.animPhase ?? 0) % 1) + 1) % 1 * 12) / 12;
  const key = JSON.stringify({
    id: opts.servantId ?? "",
    cls: opts.servantClass ?? "",
    vs: opts.visualState,
    p: opts.pose ?? "idle",
    ph: quantizedPhase,
    t: opts.toggles ?? {},
    rc: opts.ringColor ?? null,
    tl: opts.topLabel ?? "",
    hp: opts.hp ?? null,
    hm: opts.hpMax ?? null,
    sh: opts.shield ?? null,
  });

  const cached = SERVANT_TEXTURE_CACHE.get(key);
  if (cached) {
    return cached;
  }

  const canvas = document.createElement("canvas");
  canvas.width = SERVANT_CANVAS_WIDTH;
  canvas.height = SERVANT_CANVAS_HEIGHT;
  renderServantStandeeCanvas(canvas, opts);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (SERVANT_TEXTURE_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = SERVANT_TEXTURE_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      SERVANT_TEXTURE_CACHE.get(oldestKey)?.dispose();
      SERVANT_TEXTURE_CACHE.delete(oldestKey);
    }
  }
  SERVANT_TEXTURE_CACHE.set(key, tex);
  return tex;
}
