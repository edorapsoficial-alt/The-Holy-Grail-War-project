export type GraphicsQualityPreset = "low" | "medium" | "high";

export interface RendererPerfStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
}

export interface GraphicsQualityConfig {
  preset: GraphicsQualityPreset;
  label: string;
  description: string;
  maxPixelRatio: number;
  antialias: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  shadowSoft: boolean;
  characterRealTimeShadows: boolean;
  waterQuality: 0 | 1 | 2;
  waterSegments: 32 | 48 | 64;
  textureAnisotropy: 1 | 2 | 4;
  enableBumpMaps: boolean;
  showDecorativeProps: boolean;
  showLampGlows: boolean;
  rigLodDistance: number;
  rigFarFrameSkip: 1 | 2 | 4;
}

export const GRAPHICS_QUALITY_PRESETS: Record<GraphicsQualityPreset, GraphicsQualityConfig> = {
  low: {
    preset: "low",
    label: "Low",
    description:
      "Fastest for laptops & integrated GPUs. Caps DPR at 1×, disables real-time shadows & bump maps, simplifies water shader, and hides decorative micro-props.",
    maxPixelRatio: 1.0,
    antialias: false,
    shadowsEnabled: false,
    shadowMapSize: 512,
    shadowSoft: false,
    characterRealTimeShadows: false,
    waterQuality: 0,
    waterSegments: 32,
    textureAnisotropy: 1,
    enableBumpMaps: false,
    showDecorativeProps: false,
    showLampGlows: false,
    rigLodDistance: 16,
    rigFarFrameSkip: 4,
  },
  medium: {
    preset: "medium",
    label: "Medium (Recommended)",
    description:
      "Balanced quality and FPS. Caps DPR at 1.5×, 1024×1024 crisp shadows (blob shadows for characters), light water caustics, and full props.",
    maxPixelRatio: 1.5,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowSoft: false,
    characterRealTimeShadows: false,
    waterQuality: 1,
    waterSegments: 48,
    textureAnisotropy: 2,
    enableBumpMaps: true,
    showDecorativeProps: true,
    showLampGlows: true,
    rigLodDistance: 20,
    rigFarFrameSkip: 2,
  },
  high: {
    preset: "high",
    label: "High",
    description:
      "Maximum visual fidelity. DPR up to 2×, 2048×2048 soft shadows including characters, dual-layer water caustics, and full atmospheric lighting.",
    maxPixelRatio: 2.0,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowSoft: true,
    characterRealTimeShadows: true,
    waterQuality: 2,
    waterSegments: 64,
    textureAnisotropy: 4,
    enableBumpMaps: true,
    showDecorativeProps: true,
    showLampGlows: true,
    rigLodDistance: 26,
    rigFarFrameSkip: 2,
  },
};

export function isGraphicsQualityPreset(value: unknown): value is GraphicsQualityPreset {
  return value === "low" || value === "medium" || value === "high";
}

export function getGraphicsQualityConfig(
  preset: GraphicsQualityPreset | undefined,
): GraphicsQualityConfig {
  if (preset && preset in GRAPHICS_QUALITY_PRESETS) {
    return GRAPHICS_QUALITY_PRESETS[preset];
  }
  return GRAPHICS_QUALITY_PRESETS.medium;
}
