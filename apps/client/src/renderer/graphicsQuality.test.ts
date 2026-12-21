import { describe, expect, it } from "vitest";
import {
  GRAPHICS_QUALITY_PRESETS,
  getGraphicsQualityConfig,
  isGraphicsQualityPreset,
} from "./graphicsQuality.js";

describe("Graphics Quality Presets", () => {
  it("validates preset identifiers and defaults safely to medium", () => {
    expect(isGraphicsQualityPreset("low")).toBe(true);
    expect(isGraphicsQualityPreset("medium")).toBe(true);
    expect(isGraphicsQualityPreset("high")).toBe(true);
    expect(isGraphicsQualityPreset("ultra")).toBe(false);
    expect(isGraphicsQualityPreset(null)).toBe(false);

    expect(getGraphicsQualityConfig(undefined).preset).toBe("medium");
    expect(getGraphicsQualityConfig("low")).toBe(GRAPHICS_QUALITY_PRESETS.low);
    expect(getGraphicsQualityConfig("high")).toBe(GRAPHICS_QUALITY_PRESETS.high);
  });

  it("maintains monotonic quality progression across low, medium, and high", () => {
    const low = getGraphicsQualityConfig("low");
    const med = getGraphicsQualityConfig("medium");
    const high = getGraphicsQualityConfig("high");

    expect(low.maxPixelRatio).toBeLessThan(med.maxPixelRatio);
    expect(med.maxPixelRatio).toBeLessThan(high.maxPixelRatio);

    expect(low.shadowsEnabled).toBe(false);
    expect(med.shadowsEnabled).toBe(true);
    expect(high.shadowsEnabled).toBe(true);
    expect(high.shadowMapSize).toBe(2048);
    expect(med.shadowMapSize).toBe(1024);

    expect(low.waterQuality).toBe(0);
    expect(med.waterQuality).toBe(1);
    expect(high.waterQuality).toBe(2);

    expect(low.showDecorativeProps).toBe(false);
    expect(med.showDecorativeProps).toBe(true);
    expect(high.showDecorativeProps).toBe(true);
  });
});
