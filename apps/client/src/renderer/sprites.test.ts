import { describe, expect, it, vi } from "vitest";
import {
  ALL_HANDCRAFTED_CITIZENS,
  CIVILIAN_APPEARANCES,
  FATE_ZERO_MASTERS,
  FATE_ZERO_SERVANTS,
  type ServantVisualState,
} from "@hgw/shared";
import {
  SERVANT_SPRITE_PROFILES,
  SET_01_SERVANT_IDS,
  getServantSpriteProfile,
  renderServantStandeeCanvas,
  type ServantPose,
} from "./servantSprites.js";
import {
  CIVILIAN_ACCESSORIES,
  CIVILIAN_CANVAS_HEIGHT,
  CIVILIAN_CANVAS_WIDTH,
  CIVILIAN_HAIR_STYLES,
  CIVILIAN_HAT_STYLES,
  NON_SHOPKEEPER_OUTFIT_STYLES,
  getCitizenVisualProfile,
  renderCivilianStandeeCanvas,
  type CivilianPose,
} from "./civilianSprites.js";

function createMockCanvasContext(): CanvasRenderingContext2D {
  const noop = vi.fn();
  const gradient = { addColorStop: noop };
  const ctx = {
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    font: "12px sans-serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    lineJoin: "miter",
    lineCap: "butt",
    globalAlpha: 1,
    shadowColor: "transparent",
    shadowBlur: 0,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (text: string) => ({ width: text.length * 8 }),
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    createRadialGradient: () => gradient,
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe("2.7.2 Servant Standee Sprites", () => {
  it("provides deterministic profiles for all 8 Set 01 Servants", () => {
    expect(SET_01_SERVANT_IDS).toHaveLength(8);
    expect(FATE_ZERO_SERVANTS).toHaveLength(8);

    for (const servant of FATE_ZERO_SERVANTS) {
      const profileA = getServantSpriteProfile(servant.id, servant.servantClass);
      const profileB = getServantSpriteProfile(servant.id, servant.servantClass);

      expect(profileA).toEqual(profileB);
      expect(profileA.id).toBe(servant.id);
      expect(profileA.servantClass).toBe(servant.servantClass);
      expect(profileA.trueName).toBe(servant.trueName);
      expect(SERVANT_SPRITE_PROFILES[servant.id as keyof typeof SERVANT_SPRITE_PROFILES]).toBeDefined();
    }
  });

  it("renders all 8 Servants across all 3 Fog states and 4 poses without errors", () => {
    const fogStates: ServantVisualState[] = ["HIDDEN", "CLASS", "REVEALED"];
    const poses: ServantPose[] = ["idle", "move", "cast", "hit"];

    for (const servant of FATE_ZERO_SERVANTS) {
      for (const visualState of fogStates) {
        for (const pose of poses) {
          const ctx = createMockCanvasContext();
          expect(() =>
            renderServantStandeeCanvas(ctx, {
              servantId: servant.id,
              servantClass: servant.servantClass,
              visualState,
              pose,
              animPhase: 0.35,
              toggles: {
                invisibleAir: servant.id === "artoria",
                goldenArmor: servant.id === "gilgamesh",
                spiritForm: false,
              },
              topLabel: servant.trueName,
              hp: 500,
              hpMax: 1000,
              shield: 100,
            }),
          ).not.toThrow();
        }
      }
    }
  });

  it("applies spiritForm translucency when toggled on", () => {
    const ctx = createMockCanvasContext();
    let capturedAlpha = 1;
    const origSave = ctx.save;
    ctx.save = vi.fn(() => {
      origSave();
    });
    Object.defineProperty(ctx, "globalAlpha", {
      get: () => capturedAlpha,
      set: (val: number) => {
        capturedAlpha = val;
      },
      configurable: true,
    });

    renderServantStandeeCanvas(ctx, {
      servantId: "artoria",
      servantClass: "SABER",
      visualState: "REVEALED",
      pose: "idle",
      toggles: { spiritForm: true },
    });

    expect(capturedAlpha).toBeLessThan(1);
  });
});

describe("2.7.3 Civilian & Master Disguise Sprites", () => {
  it("uses 512x640 anime canvas dimensions and expanded variety pools", () => {
    expect(CIVILIAN_CANVAS_WIDTH).toBe(512);
    expect(CIVILIAN_CANVAS_HEIGHT).toBe(640);
    expect(CIVILIAN_HAIR_STYLES.length).toBeGreaterThanOrEqual(16);
    expect(NON_SHOPKEEPER_OUTFIT_STYLES.length + 1).toBeGreaterThanOrEqual(14);
    const uniqueCombinedAccessories = new Set([
      ...CIVILIAN_HAT_STYLES,
      ...CIVILIAN_ACCESSORIES,
    ]);
    expect(uniqueCombinedAccessories.size).toBeGreaterThanOrEqual(12);
  });

  it("generates deterministic visual profiles with broad variety across all 180 handcrafted citizens", () => {
    expect(ALL_HANDCRAFTED_CITIZENS).toHaveLength(180);

    const observedHairs = new Set<string>();
    const observedHairColors = new Set<string>();
    const observedOutfits = new Set<string>();
    const observedAccessories = new Set<string>();

    for (const citizen of ALL_HANDCRAFTED_CITIZENS) {
      const profileA = getCitizenVisualProfile({
        citizenId: citizen.id,
        job: citizen.job,
        isShopkeeper: Boolean(citizen.shopkeeperOf),
        shopkeeperOf: citizen.shopkeeperOf,
      });
      const profileB = getCitizenVisualProfile({
        citizenId: citizen.id,
        job: citizen.job,
        isShopkeeper: Boolean(citizen.shopkeeperOf),
        shopkeeperOf: citizen.shopkeeperOf,
      });

      expect(profileA).toEqual(profileB);
      expect(profileA.seedKey).toBe(citizen.id);

      observedHairs.add(profileA.hairStyle);
      observedHairColors.add(profileA.hairColor);
      observedOutfits.add(profileA.outfitStyle);
      observedAccessories.add(profileA.accessory);
      observedAccessories.add(profileA.hatStyle);
    }

    expect(observedHairs.size).toBeGreaterThanOrEqual(12);
    expect(observedHairColors.size).toBeGreaterThanOrEqual(10);
    expect(observedOutfits.size).toBeGreaterThanOrEqual(10);
    expect(observedAccessories.size).toBeGreaterThanOrEqual(10);
  });

  it("enforces shopkeeper apron separation (shopkeepers wear shop_apron, citizens and players never do)", () => {
    const shopkeepers = ALL_HANDCRAFTED_CITIZENS.filter((c) => Boolean(c.shopkeeperOf));
    const regularCitizens = ALL_HANDCRAFTED_CITIZENS.filter((c) => !c.shopkeeperOf);

    expect(shopkeepers.length).toBeGreaterThan(0);
    expect(regularCitizens.length).toBeGreaterThan(0);

    for (const keeper of shopkeepers) {
      const profile = getCitizenVisualProfile({
        citizenId: keeper.id,
        job: keeper.job,
        isShopkeeper: true,
        shopkeeperOf: keeper.shopkeeperOf,
      });
      expect(profile.isShopkeeper).toBe(true);
      expect(profile.hasApron).toBe(true);
      expect(profile.outfitStyle).toBe("shop_apron");
      expect(profile.apronColor).toBeTruthy();
    }

    for (const citizen of regularCitizens) {
      const profile = getCitizenVisualProfile({
        citizenId: citizen.id,
        job: citizen.job,
        isShopkeeper: false,
      });
      expect(profile.isShopkeeper).toBe(false);
      expect(profile.hasApron).toBe(false);
      expect(profile.outfitStyle).not.toBe("shop_apron");
      expect(profile.apronColor).toBeNull();
    }
  });

  it("generates deterministic non-shopkeeper disguise profiles for all 7 Masters", () => {
    expect(FATE_ZERO_MASTERS).toHaveLength(7);

    FATE_ZERO_MASTERS.forEach((master, index) => {
      const appearanceId = CIVILIAN_APPEARANCES[index % CIVILIAN_APPEARANCES.length].id;
      const profile = getCitizenVisualProfile({
        masterId: master.id,
        appearanceId,
        job: master.role,
        isShopkeeper: true, // Even if misflagged, player disguises must never wear shopkeeper aprons
        shopkeeperOf: "DINER",
        isPlayerDisguise: true,
      });

      expect(profile.isShopkeeper).toBe(false);
      expect(profile.hasApron).toBe(false);
      expect(profile.outfitStyle).not.toBe("shop_apron");
      expect(profile.apronColor).toBeNull();
      expect(profile.appearanceId).toBe(appearanceId);
    });
  });

  it("renders all 5 civilian poses, boutiqueSwapFlash, and all 180 citizens without errors", () => {
    const poses: CivilianPose[] = ["idle", "walk", "sprint", "sleep", "corpse"];
    const sampleCitizen = ALL_HANDCRAFTED_CITIZENS[0];
    const sampleProfile = getCitizenVisualProfile({
      citizenId: sampleCitizen.id,
      job: sampleCitizen.job,
      isShopkeeper: Boolean(sampleCitizen.shopkeeperOf),
      shopkeeperOf: sampleCitizen.shopkeeperOf,
    });

    for (const pose of poses) {
      const ctx = createMockCanvasContext();
      expect(() =>
        renderCivilianStandeeCanvas(ctx, {
          profile: sampleProfile,
          pose,
          animPhase: 0.5,
          boutiqueSwapFlash: pose === "idle" ? 0.85 : 0,
          topLabel: sampleCitizen.name,
          hp: 100,
          hpMax: 100,
          shield: 20,
        }),
      ).not.toThrow();
    }

    for (const citizen of ALL_HANDCRAFTED_CITIZENS) {
      const ctx = createMockCanvasContext();
      expect(() =>
        renderCivilianStandeeCanvas(ctx, {
          citizenInput: {
            citizenId: citizen.id,
            job: citizen.job,
            isShopkeeper: Boolean(citizen.shopkeeperOf),
            shopkeeperOf: citizen.shopkeeperOf,
          },
          pose: "idle",
          animPhase: 0.25,
        }),
      ).not.toThrow();
    }
  });
});
