import * as THREE from "three";
import type { ServantClass, ServantVisualState } from "@hgw/shared";
import type { RenderServantStandeeOptions } from "./servantSprites.js";

type ServantSpritesModule = typeof import("./servantSprites.js");

const FALLBACK_WIDTH = 256;
const FALLBACK_HEIGHT = 320;
const BESPOKE_WIDTH = 512;
const BESPOKE_HEIGHT = 640;

const MAX_FALLBACK_CACHE_ENTRIES = 64;
const MAX_BESPOKE_CACHE_ENTRIES = 128;

let loadedServantModule: ServantSpritesModule | null = null;
let loadingPromise: Promise<ServantSpritesModule> | null = null;

const FALLBACK_TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();
const BESPOKE_TEXTURE_KEYS = new Set<string>();

export interface LazySpriteMemoryStats {
  servantChunkLoaded: boolean;
  cachedTextures: number;
  estimatedKb: number;
}

const CLASS_CREST_COLORS: Readonly<
  Record<ServantClass, { primary: string; secondary: string; glyph: string }>
> = {
  SABER: { primary: "#1d4ed8", secondary: "#60a5fa", glyph: "SWD" },
  ARCHER: { primary: "#b91c1c", secondary: "#facc15", glyph: "BOW" },
  LANCER: { primary: "#0f766e", secondary: "#2dd4bf", glyph: "SPR" },
  RIDER: { primary: "#7e22ce", secondary: "#c084fc", glyph: "RDR" },
  CASTER: { primary: "#312e81", secondary: "#a855f7", glyph: "CST" },
  ASSASSIN: { primary: "#334155", secondary: "#94a3b8", glyph: "ASN" },
  BERSERKER: { primary: "#450a0a", secondary: "#ef4444", glyph: "BRK" },
  EXTRA: { primary: "#9d174d", secondary: "#f472b6", glyph: "EXT" },
};

function hexCss(colorNum: number): string {
  return `#${(colorNum & 0xffffff).toString(16).padStart(6, "0")}`;
}

function buildServantTextureKey(opts: RenderServantStandeeOptions): string {
  const quantizedPhase = Math.round(((((opts.animPhase ?? 0) % 1) + 1) % 1) * 12) / 12;
  return JSON.stringify({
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
}

function drawFallbackStandee(
  canvas: HTMLCanvasElement,
  opts: RenderServantStandeeOptions,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = FALLBACK_WIDTH;
  const h = FALLBACK_HEIGHT;
  ctx.clearRect(0, 0, w, h);

  const isHidden = opts.visualState === "HIDDEN";
  const sClass: ServantClass = opts.servantClass ?? "SABER";
  const palette = CLASS_CREST_COLORS[sClass] ?? CLASS_CREST_COLORS.SABER;
  const ringHex =
    typeof opts.ringColor === "number"
      ? hexCss(opts.ringColor)
      : isHidden
        ? "#475569"
        : palette.secondary;

  // Ground aura ring
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(w / 2, h - 24, 72, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = ringHex;
  ctx.stroke();
  ctx.restore();

  // Silhouette body
  ctx.save();
  const bodyGrad = ctx.createLinearGradient(w / 2, 64, w / 2, h - 28);
  if (isHidden) {
    bodyGrad.addColorStop(0, "#1e293b");
    bodyGrad.addColorStop(1, "#020617");
  } else {
    bodyGrad.addColorStop(0, palette.primary);
    bodyGrad.addColorStop(1, "#090d16");
  }

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = isHidden ? "#475569" : palette.secondary;
  ctx.lineWidth = 3;

  // Cloak / shoulders / torso
  ctx.beginPath();
  ctx.moveTo(w / 2 - 52, h - 30);
  ctx.quadraticCurveTo(w / 2 - 46, 150, w / 2 - 30, 126);
  ctx.lineTo(w / 2 + 30, 126);
  ctx.quadraticCurveTo(w / 2 + 46, 150, w / 2 + 52, h - 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hooded head silhouette
  ctx.beginPath();
  ctx.arc(w / 2, 92, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Center emblem (mystery "?" for HIDDEN, Class badge for CLASS / loading REVEALED)
  ctx.save();
  ctx.beginPath();
  ctx.arc(w / 2, 186, 24, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isHidden ? "#64748b" : palette.secondary;
  ctx.stroke();

  ctx.fillStyle = isHidden ? "#94a3b8" : palette.secondary;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText(isHidden ? "?" : palette.glyph, w / 2, 187);
  ctx.restore();

  // Top label & optional HP bar
  const hasHp =
    typeof opts.hp === "number" &&
    typeof opts.hpMax === "number" &&
    opts.hpMax > 0;
  if (hasHp) {
    const barW = 148;
    const barH = 11;
    const barX = (w - barW) / 2;
    const barY = 34;
    const ratio = Math.max(0, Math.min(1, (opts.hp ?? 0) / (opts.hpMax ?? 1)));

    ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
    ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    ctx.fillStyle = ratio > 0.5 ? "#22c55e" : ratio > 0.25 ? "#f59e0b" : "#ef4444";
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    if (typeof opts.shield === "number" && opts.shield > 0) {
      const shieldRatio = Math.max(0, Math.min(1, opts.shield / (opts.hpMax ?? 1)));
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(barX, barY + barH - 3, Math.round(barW * shieldRatio), 3);
    }
  }

  if (opts.topLabel) {
    ctx.save();
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textY = hasHp ? 18 : 26;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(2, 6, 23, 0.9)";
    ctx.strokeText(opts.topLabel, w / 2, textY);
    ctx.fillStyle = opts.topColor ?? (isHidden ? "#94a3b8" : "#f8fafc");
    ctx.fillText(opts.topLabel, w / 2, textY);
    ctx.restore();
  }
}

function getOrCreateFallbackTexture(
  opts: RenderServantStandeeOptions,
): THREE.CanvasTexture {
  const key = buildServantTextureKey(opts);
  const cached = FALLBACK_TEXTURE_CACHE.get(key);
  if (cached) {
    return cached;
  }

  const canvas = document.createElement("canvas");
  canvas.width = FALLBACK_WIDTH;
  canvas.height = FALLBACK_HEIGHT;
  drawFallbackStandee(canvas, opts);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (FALLBACK_TEXTURE_CACHE.size >= MAX_FALLBACK_CACHE_ENTRIES) {
    const oldestKey = FALLBACK_TEXTURE_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      FALLBACK_TEXTURE_CACHE.get(oldestKey)?.dispose();
      FALLBACK_TEXTURE_CACHE.delete(oldestKey);
    }
  }
  FALLBACK_TEXTURE_CACHE.set(key, tex);
  return tex;
}

function trackBespokeKey(key: string): void {
  if (BESPOKE_TEXTURE_KEYS.has(key)) return;
  if (BESPOKE_TEXTURE_KEYS.size >= MAX_BESPOKE_CACHE_ENTRIES) {
    const oldestKey = BESPOKE_TEXTURE_KEYS.keys().next().value;
    if (oldestKey !== undefined) {
      BESPOKE_TEXTURE_KEYS.delete(oldestKey);
    }
  }
  BESPOKE_TEXTURE_KEYS.add(key);
}

/**
 * Dynamically loads the heavy 512x640 bespoke Servant sprite renderer chunk.
 * Concurrent calls share a single in-flight import promise.
 */
export function loadServantSpritesModule(): Promise<ServantSpritesModule> {
  if (loadedServantModule) {
    return Promise.resolve(loadedServantModule);
  }
  if (!loadingPromise) {
    loadingPromise = import("./servantSprites.js")
      .then((mod) => {
        loadedServantModule = mod;
        return mod;
      })
      .catch((err) => {
        loadingPromise = null;
        throw err;
      });
  }
  return loadingPromise;
}

export function isServantSpritesChunkLoaded(): boolean {
  return loadedServantModule !== null;
}

/**
 * Returns an immediate texture for a Servant standee:
 * - For HIDDEN / CLASS states, returns a lightweight inline 256x320 silhouette
 *   without downloading the heavy `servantSprites.ts` chunk.
 * - For REVEALED state, returns the 512x640 bespoke texture immediately if the
 *   chunk is already loaded; otherwise returns a fallback silhouette and loads
 *   the chunk on demand, invoking `onLoaded(texture)` once ready.
 */
export function requestServantStandeeTexture(
  opts: RenderServantStandeeOptions,
  onLoaded?: (texture: THREE.CanvasTexture) => void,
): THREE.CanvasTexture {
  if (opts.visualState !== "REVEALED") {
    return getOrCreateFallbackTexture(opts);
  }

  const key = buildServantTextureKey(opts);
  if (loadedServantModule) {
    trackBespokeKey(key);
    return loadedServantModule.createServantStandeeCanvasTexture(opts);
  }

  const fallbackOpts: RenderServantStandeeOptions = {
    ...opts,
    visualState: "CLASS" satisfies ServantVisualState,
  };
  const fallbackTex = getOrCreateFallbackTexture(fallbackOpts);

  void loadServantSpritesModule()
    .then((mod) => {
      trackBespokeKey(key);
      const bespokeTex = mod.createServantStandeeCanvasTexture(opts);
      onLoaded?.(bespokeTex);
    })
    .catch(() => {
      // Keep fallback silhouette active if the dynamic chunk fails to load.
    });

  return fallbackTex;
}

export function clearLazyServantSpriteCache(): void {
  for (const tex of FALLBACK_TEXTURE_CACHE.values()) {
    tex.dispose();
  }
  FALLBACK_TEXTURE_CACHE.clear();
  BESPOKE_TEXTURE_KEYS.clear();
  loadedServantModule?.clearServantSpriteCache();
}

export function getLazySpriteMemoryStats(): LazySpriteMemoryStats {
  const fallbackCount = FALLBACK_TEXTURE_CACHE.size;
  const bespokeCount = BESPOKE_TEXTURE_KEYS.size;
  const fallbackKb = (fallbackCount * FALLBACK_WIDTH * FALLBACK_HEIGHT * 4) / 1024;
  const bespokeKb = (bespokeCount * BESPOKE_WIDTH * BESPOKE_HEIGHT * 4) / 1024;
  return {
    servantChunkLoaded: loadedServantModule !== null,
    cachedTextures: fallbackCount + bespokeCount,
    estimatedKb: Math.round(fallbackKb + bespokeKb),
  };
}
