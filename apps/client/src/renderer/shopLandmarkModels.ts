import * as THREE from "three";
import type { BuildingDefinition, ShopType } from "@hgw/shared";
import type { AnimatedInteractableMarker, PropMatGetter } from "./transitAndKioskModels.js";

const FLOOR_H = 2.6;

export interface ShopVisualTheme {
  shopType: ShopType;
  badgeTitle: string;
  badgeSubtitle: string;
  marqueeTitle: string;
  marqueeSubtitle: string;
  counterBadgeTitle: string;
  accentHex: string;
  accentNum: number;
  secondaryNum: number;
  stripeA: string;
  stripeB: string;
  hoverSummary: string;
  hoverAccentClass: string;
  hoverDotClass: string;
}

export const SHOP_VISUAL_THEMES: Record<ShopType, ShopVisualTheme> = {
  DINER: {
    shopType: "DINER",
    badgeTitle: "DINER · CAFÉ",
    badgeSubtitle: "Heal & Food · [E]",
    marqueeTitle: "DINER · CAFÉ",
    marqueeSubtitle: "HOT MEALS & SNACKS",
    counterBadgeTitle: "SHOP · [E]",
    accentHex: "#fbbf24",
    accentNum: 0xf59e0b,
    secondaryNum: 0xb91c1c,
    stripeA: "#b91c1c",
    stripeB: "#fef3c7",
    hoverSummary: "Warm meals (+HP / +Stamina) & takeout snacks",
    hoverAccentClass: "border-amber-400/75 text-amber-200",
    hoverDotClass: "bg-amber-400",
  },
  BLACK_MARKET: {
    shopType: "BLACK_MARKET",
    badgeTitle: "BLACK MARKET",
    badgeSubtitle: "Contraband & Ammo · [E]",
    marqueeTitle: "BLACK MARKET",
    marqueeSubtitle: "ILLICIT VAULT · AMMO",
    counterBadgeTitle: "DEALER · [E]",
    accentHex: "#c084fc",
    accentNum: 0xa855f7,
    secondaryNum: 0xf43f5e,
    stripeA: "#1e1b4b",
    stripeB: "#be123c",
    hoverSummary: "Illicit weapons, tactical gear, ammo & Dossier kits",
    hoverAccentClass: "border-purple-400/75 text-purple-200",
    hoverDotClass: "bg-purple-400",
  },
  SHRINE: {
    shopType: "SHRINE",
    badgeTitle: "SHRINE CLINIC",
    badgeSubtitle: "Servant Heal · [E]",
    marqueeTitle: "SHRINE CLINIC",
    marqueeSubtitle: "SPIRITUAL RESTORATION",
    counterBadgeTitle: "OFFERING · [E]",
    accentHex: "#2dd4bf",
    accentNum: 0x2dd4bf,
    secondaryNum: 0xdc2626,
    stripeA: "#991b1b",
    stripeB: "#f5efe0",
    hoverSummary: "Restore Servant HP & Mana and cleanse spiritual debuffs",
    hoverAccentClass: "border-teal-400/75 text-teal-200",
    hoverDotClass: "bg-teal-400",
  },
  INFORMANT_BAR: {
    shopType: "INFORMANT_BAR",
    badgeTitle: "INFORMANT BAR",
    badgeSubtitle: "Intel & Rumors · [E]",
    marqueeTitle: "INFORMANT BAR",
    marqueeSubtitle: "RUMORS · DOSSIERS",
    counterBadgeTitle: "BROKER · [E]",
    accentHex: "#e879f9",
    accentNum: 0xe879f9,
    secondaryNum: 0x34d399,
    stripeA: "#3b0764",
    stripeB: "#065f46",
    hoverSummary: "Buy Sector Rumors, Target Dossiers & Investigate kits",
    hoverAccentClass: "border-fuchsia-400/75 text-fuchsia-200",
    hoverDotClass: "bg-fuchsia-400",
  },
  BOUTIQUE: {
    shopType: "BOUTIQUE",
    badgeTitle: "BOUTIQUE · SALON",
    badgeSubtitle: "Disguise Swap · [E]",
    marqueeTitle: "BOUTIQUE · SALON",
    marqueeSubtitle: "TAILORED COVER",
    counterBadgeTitle: "STYLIST · [E]",
    accentHex: "#f472b6",
    accentNum: 0xf472b6,
    secondaryNum: 0xfacc15,
    stripeA: "#9d174d",
    stripeB: "#fde68a",
    hoverSummary: "Swap civilian attire & reduce rival Master Intel",
    hoverAccentClass: "border-pink-400/75 text-pink-200",
    hoverDotClass: "bg-pink-400",
  },
  CHURCH: {
    shopType: "CHURCH",
    badgeTitle: "CHURCH · MEDIATOR",
    badgeSubtitle: "Sanctuary & Contracts · [E]",
    marqueeTitle: "CHURCH",
    marqueeSubtitle: "NEUTRAL SANCTUARY",
    counterBadgeTitle: "MEDIATOR · [E]",
    accentHex: "#fbbf24",
    accentNum: 0xfbbf24,
    secondaryNum: 0x34d399,
    stripeA: "#1e293b",
    stripeB: "#d97706",
    hoverSummary: "Neutral Sanctuary (No Combat) · Contracts, Blessings & Black Keys",
    hoverAccentClass: "border-amber-300/80 text-amber-100",
    hoverDotClass: "bg-emerald-400",
  },
  FLORIST: {
    shopType: "FLORIST",
    badgeTitle: "FLORIST · ALCHEMY",
    badgeSubtitle: "Bounded Kits & Alarms · [E]",
    marqueeTitle: "FLORIST",
    marqueeSubtitle: "ALCHEMY & KITS",
    counterBadgeTitle: "SHOP · [E]",
    accentHex: "#4ade80",
    accentNum: 0x4ade80,
    secondaryNum: 0xf472b6,
    stripeA: "#166534",
    stripeB: "#fef9c3",
    hoverSummary: "Bounded Field Upgrade Kits (Lv.2–4) & Arcane Alarms",
    hoverAccentClass: "border-emerald-400/75 text-emerald-200",
    hoverDotClass: "bg-emerald-400",
  },
  JEWELER: {
    shopType: "JEWELER",
    badgeTitle: "ARCANE JEWELER",
    badgeSubtitle: "Mana Jewels & Pawn · [E]",
    marqueeTitle: "ARCANE JEWELER",
    marqueeSubtitle: "MANA GEMS · PAWN",
    counterBadgeTitle: "JEWELER · [E]",
    accentHex: "#38bdf8",
    accentNum: 0x38bdf8,
    secondaryNum: 0xfbbf24,
    stripeA: "#1e3a8a",
    stripeB: "#e0f2fe",
    hoverSummary: "Buy portable Mana Jewels & pawn spare items (50% value)",
    hoverAccentClass: "border-sky-400/75 text-sky-200",
    hoverDotClass: "bg-sky-400",
  },
  BIKE_SHOP: {
    shopType: "BIKE_SHOP",
    badgeTitle: "CYCLE & SKATE",
    badgeSubtitle: "48t Mobility Gear · [E]",
    marqueeTitle: "CYCLE & SKATE",
    marqueeSubtitle: "BIKES · SKATES · TONIC",
    counterBadgeTitle: "SHOP · [E]",
    accentHex: "#38bdf8",
    accentNum: 0x0ea5e9,
    secondaryNum: 0xfacc15,
    stripeA: "#0369a1",
    stripeB: "#facc15",
    hoverSummary: "48-turn Skateboards, Inline Skates, Bicycles & Energy Drinks",
    hoverAccentClass: "border-sky-400/75 text-sky-200",
    hoverDotClass: "bg-yellow-400",
  },
};

export interface ShopTextureCache {
  getStripedAwning: (shopType: ShopType) => THREE.CanvasTexture;
  getMarqueeSign: (shopType: ShopType) => THREE.CanvasTexture;
  getOverheadBadge: (shopType: ShopType) => THREE.CanvasTexture;
  getCounterBadge: (shopType: ShopType) => THREE.CanvasTexture;
  getBladeSign: (text: string, accentHex: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createShopTextureCache(): ShopTextureCache {
  const allTextures: THREE.CanvasTexture[] = [];
  const cache = new Map<string, THREE.CanvasTexture>();

  const getOrCreate = (key: string, factory: () => THREE.CanvasTexture): THREE.CanvasTexture => {
    const existing = cache.get(key);
    if (existing) return existing;
    const created = factory();
    allTextures.push(created);
    cache.set(key, created);
    return created;
  };

  return {
    getStripedAwning: (shopType) =>
      getOrCreate(`awning_${shopType}`, () => {
        const theme = SHOP_VISUAL_THEMES[shopType];
        return makeTex(256, 128, (ctx, w, h) => {
          const stripes = shopType === "BIKE_SHOP" ? 10 : 8;
          const sw = w / stripes;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 === 0 ? theme.stripeA : theme.stripeB;
            ctx.fillRect(i * sw, 0, sw + 1, h);
          }
          ctx.fillStyle = "rgba(10, 14, 22, 0.28)";
          ctx.fillRect(0, h - 18, w, 18);
          ctx.fillStyle = theme.accentHex;
          ctx.fillRect(0, h - 7, w, 7);
        });
      }),

    getMarqueeSign: (shopType) =>
      getOrCreate(`marquee_${shopType}`, () => {
        const theme = SHOP_VISUAL_THEMES[shopType];
        return makeTex(384, 112, (ctx, w, h) => {
          ctx.fillStyle = "#0f1420";
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = theme.accentHex;
          ctx.lineWidth = 8;
          ctx.strokeRect(5, 5, w - 10, h - 10);
          ctx.fillStyle = "#f8fafc";
          ctx.font = "bold 36px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(theme.marqueeTitle, w / 2, 42);
          ctx.fillStyle = theme.accentHex;
          ctx.font = "bold 20px sans-serif";
          ctx.fillText(theme.marqueeSubtitle, w / 2, 80);
        });
      }),

    getOverheadBadge: (shopType) =>
      getOrCreate(`badge_${shopType}`, () => {
        const theme = SHOP_VISUAL_THEMES[shopType];
        return makeTex(512, 128, (ctx, w, h) => {
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = "rgba(9, 13, 22, 0.92)";
          ctx.beginPath();
          ctx.roundRect(18, 12, w - 36, h - 24, 24);
          ctx.fill();
          ctx.strokeStyle = theme.accentHex;
          ctx.lineWidth = 6;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#f8fafc";
          ctx.font = "bold 36px sans-serif";
          ctx.fillText(theme.badgeTitle, w / 2, 47);
          ctx.fillStyle = theme.accentHex;
          ctx.font = "bold 23px sans-serif";
          ctx.fillText(theme.badgeSubtitle, w / 2, 86);
        });
      }),

    getCounterBadge: (shopType) =>
      getOrCreate(`counter_${shopType}`, () => {
        const theme = SHOP_VISUAL_THEMES[shopType];
        return makeTex(384, 96, (ctx, w, h) => {
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = "rgba(9, 13, 22, 0.9)";
          ctx.beginPath();
          ctx.roundRect(18, 12, w - 36, h - 24, 20);
          ctx.fill();
          ctx.strokeStyle = theme.accentHex;
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = theme.accentHex;
          ctx.font = "bold 34px sans-serif";
          ctx.fillText(theme.counterBadgeTitle, w / 2, h / 2 + 2);
        });
      }),

    getBladeSign: (text, accentHex) =>
      getOrCreate(`blade_${text}_${accentHex}`, () =>
        makeTex(96, 256, (ctx, w, h) => {
          ctx.fillStyle = "#0b0f19";
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 6;
          ctx.strokeRect(4, 4, w - 8, h - 8);
          ctx.fillStyle = accentHex;
          ctx.font = "bold 36px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const chars = text.split("");
          const step = (h - 48) / Math.max(1, chars.length);
          chars.forEach((ch, idx) => {
            ctx.fillText(ch, w / 2, 28 + step * idx + step / 2);
          });
        }),
      ),

    dispose: () => {
      for (const tex of allTextures) tex.dispose();
      cache.clear();
    },
  };
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function resolvePrimaryDoorOrientation(b: BuildingDefinition): {
  doorX: number;
  doorY: number;
  yaw: number;
  outX: number;
  outY: number;
} {
  const d = b.doors[0] ?? {
    x: b.x + Math.floor(b.width / 2),
    y: b.y + b.height - 1,
  };
  if (d.y === b.y + b.height - 1) return { doorX: d.x, doorY: d.y, yaw: 0, outX: 0, outY: 1 };
  if (d.y === b.y) return { doorX: d.x, doorY: d.y, yaw: Math.PI, outX: 0, outY: -1 };
  if (d.x === b.x + b.width - 1) return { doorX: d.x, doorY: d.y, yaw: Math.PI / 2, outX: 1, outY: 0 };
  if (d.x === b.x) return { doorX: d.x, doorY: d.y, yaw: -Math.PI / 2, outX: -1, outY: 0 };
  return { doorX: d.x, doorY: d.y, yaw: 0, outX: 0, outY: 1 };
}

export interface BuildShopStorefrontParams {
  building: BuildingDefinition;
  l0Walls: THREE.Group;
  l0CeilingCap: THREE.Group;
  l2RoofGroup: THREE.Group;
  hBonus: number;
  mat: PropMatGetter;
  texCache: ShopTextureCache;
  animatedOut: AnimatedInteractableMarker[];
}

/**
 * Builds bespoke exterior 3D storefront signage, doorway props, pulsing entrance ring,
 * and animated overhead floating badge for each of the 9 main Shop types.
 */
export function buildShopStorefront3D({
  building,
  l0Walls,
  l0CeilingCap,
  l2RoofGroup,
  hBonus,
  mat,
  texCache,
  animatedOut,
}: BuildShopStorefrontParams): void {
  const shopType = building.shopType as ShopType;
  const theme = SHOP_VISUAL_THEMES[shopType];
  if (!theme) return;

  const { doorX, doorY, yaw, outX, outY } = resolvePrimaryDoorOrientation(building);
  const cx = building.x + building.width / 2;
  const cz = building.y + building.height / 2;

  // Local group anchored on the primary door, oriented with +Z pointing straight OUT onto the street
  const front = new THREE.Group();
  front.position.set(doorX + 0.5, 0, doorY + 0.5);
  front.rotation.y = yaw;

  const awningFaceMat = new THREE.MeshStandardMaterial({
    map: texCache.getStripedAwning(shopType),
    roughness: 0.62,
    metalness: 0.06,
  });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: texCache.getMarqueeSign(shopType),
    emissive: theme.accentNum,
    emissiveMap: texCache.getMarqueeSign(shopType),
    emissiveIntensity: 0.72,
    roughness: 0.35,
  });
  const signSideMat = mat(`shopSignSide_${shopType}`, 0x0f172a);
  const makeMarquee = (w: number, h: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), [
      signSideMat,
      signSideMat,
      signSideMat,
      signSideMat,
      signFaceMat,
      signFaceMat,
    ]);
    m.position.set(0, y, z);
    m.castShadow = true;
    front.add(m);
    return m;
  };

  // Bespoke storefront canopy + signature 3D street-facing details per shop
  switch (shopType) {
    case "DINER": {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.92), awningFaceMat);
      awning.position.set(0, 2.28, 0.92);
      awning.rotation.x = 0.24;
      front.add(awning);
      makeMarquee(2.35, 0.62, 2.78, 0.66);
      // Side cafe menu board + warm glowing neon bar strip
      addBox(front, 0.42, 0.72, 0.10, -1.08, 0.46, 0.92, mat("dinerBoard", 0x1c1917));
      addBox(
        front,
        0.34,
        0.48,
        0.04,
        -1.08,
        0.52,
        0.98,
        mat("dinerGlow", 0xfef3c7, { emissive: 0xf59e0b, emissiveIntensity: 0.85 }),
        false,
      );
      addBox(front, 0.14, 0.14, 0.14, 1.08, 0.88, 0.95, mat("dinerCup", 0xf8fafc));
      addBox(front, 0.48, 0.06, 0.48, 1.08, 0.78, 0.95, mat("dinerTable", 0xb91c1c));
      addBox(front, 0.07, 0.76, 0.07, 1.08, 0.38, 0.95, mat("dinerLeg", 0x334155));
      break;
    }

    case "BLACK_MARKET": {
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.88), awningFaceMat);
      canopy.position.set(0, 2.26, 0.90);
      canopy.rotation.x = 0.18;
      front.add(canopy);
      makeMarquee(2.45, 0.62, 2.76, 0.68);
      // Stacked illicit contraband crates + violet beacon strip
      addBox(front, 0.56, 0.52, 0.46, -1.08, 0.26, 0.88, mat("bmCrate", 0x3f2e21));
      addBox(front, 0.42, 0.38, 0.38, -1.04, 0.71, 0.86, mat("bmCrateDark", 0x1e293b));
      addBox(
        front,
        2.52,
        0.09,
        0.09,
        0,
        2.16,
        1.32,
        mat("bmNeon", 0xf43f5e, { emissive: 0xe11d48, emissiveIntensity: 1.35 }),
        false,
      );
      addBox(
        front,
        0.16,
        0.92,
        0.10,
        1.14,
        1.24,
        0.82,
        mat("bmStrip", 0xc084fc, { emissive: 0x9333ea, emissiveIntensity: 1.25 }),
        false,
      );
      break;
    }

    case "SHRINE": {
      // Vermilion Torii entrance arch framing the shrine door
      const toriiMat = mat("shrineTorii", 0xdc2626);
      const stoneMat = mat("shrineStone", 0x475569);
      addBox(front, 0.26, 0.24, 0.26, -0.92, 0.12, 0.98, stoneMat);
      addBox(front, 0.26, 0.24, 0.26, 0.92, 0.12, 0.98, stoneMat);
      addBox(front, 0.18, 2.25, 0.18, -0.92, 1.22, 0.98, toriiMat);
      addBox(front, 0.18, 2.25, 0.18, 0.92, 1.22, 0.98, toriiMat);
      addBox(front, 2.25, 0.14, 0.16, 0, 2.02, 0.98, toriiMat);
      addBox(front, 2.65, 0.22, 0.28, 0, 2.40, 0.98, mat("shrineToriiTop", 0x991b1b));
      // Hanging warm glowing paper lanterns
      const lanternMat = mat("shrineLantern", 0xfef08a, {
        emissive: 0xf59e0b,
        emissiveIntensity: 1.15,
      });
      addBox(front, 0.24, 0.34, 0.24, -0.68, 1.72, 1.02, lanternMat, false);
      addBox(front, 0.24, 0.34, 0.24, 0.68, 1.72, 1.02, lanternMat, false);
      makeMarquee(2.2, 0.56, 2.86, 0.66);
      break;
    }

    case "INFORMANT_BAR": {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.86), awningFaceMat);
      awning.position.set(0, 2.26, 0.88);
      awning.rotation.x = 0.20;
      front.add(awning);
      makeMarquee(2.4, 0.60, 2.74, 0.66);
      // Glowing vertical neon blade sign projecting outward
      const bladeFace = new THREE.MeshStandardMaterial({
        map: texCache.getBladeSign("INTEL", "#e879f9"),
        emissive: 0xe879f9,
        emissiveMap: texCache.getBladeSign("INTEL", "#e879f9"),
        emissiveIntensity: 0.9,
        roughness: 0.3,
      });
      const bladeSide = mat("bladeSide", 0x1e1b4b);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.45, 0.52), [
        bladeFace,
        bladeFace,
        bladeSide,
        bladeSide,
        bladeSide,
        bladeSide,
      ]);
      blade.position.set(1.24, 1.88, 1.08);
      front.add(blade);
      addBox(front, 0.12, 0.08, 0.50, 1.24, 2.52, 0.78, mat("ironBracket", 0x334155));
      break;
    }

    case "BOUTIQUE": {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.16, 0.92), awningFaceMat);
      awning.position.set(0, 2.30, 0.92);
      awning.rotation.x = 0.24;
      front.add(awning);
      makeMarquee(2.55, 0.64, 2.80, 0.68);
      // Twin illuminated display pedestals flanking the boutique entrance
      const glassMat = mat("btqGlass", 0xfce7f3, {
        emissive: 0xf472b6,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.68,
      });
      for (const sx of [-1.08, 1.08]) {
        addBox(front, 0.52, 0.44, 0.36, sx, 0.22, 0.86, mat("btqBase", 0x831843));
        addBox(front, 0.44, 0.68, 0.28, sx, 0.78, 0.86, glassMat, false);
        addBox(front, 0.56, 0.08, 0.40, sx, 1.15, 0.86, mat("btqGold", 0xfacc15));
      }
      break;
    }

    case "CHURCH": {
      // Gothic sanctuary arch + illuminated golden cross above entrance
      const archStone = mat("churchArchStone", 0x475569);
      const goldMat = mat("churchGold", 0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 1.05 });
      addBox(front, 0.26, 2.32, 0.34, -0.88, 1.16, 0.84, archStone);
      addBox(front, 0.26, 2.32, 0.34, 0.88, 1.16, 0.84, archStone);
      addBox(front, 2.08, 0.26, 0.38, 0, 2.32, 0.84, archStone);
      // Illuminated stained-glass side accents
      const stainedMat = mat("churchStained", 0x6ee7b7, { emissive: 0x10b981, emissiveIntensity: 0.75 });
      addBox(front, 0.14, 1.15, 0.06, -0.88, 1.24, 1.03, stainedMat, false);
      addBox(front, 0.14, 1.15, 0.06, 0.88, 1.24, 1.03, stainedMat, false);
      // Prominent Golden Cross rising above the marquee
      addBox(front, 0.18, 1.18, 0.14, 0, 3.35, 0.78, goldMat, false);
      addBox(front, 0.78, 0.18, 0.14, 0, 3.55, 0.78, goldMat, false);
      makeMarquee(2.25, 0.58, 2.74, 0.72);
      break;
    }

    case "FLORIST": {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.90), awningFaceMat);
      awning.position.set(0, 2.26, 0.90);
      awning.rotation.x = 0.22;
      front.add(awning);
      makeMarquee(2.35, 0.60, 2.76, 0.66);
      // Twin wooden flower planter boxes with colorful 3D blooms & glowing alchemy vial accents
      const bloomColors = [0xf43f5e, 0xfacc15, 0xf472b6, 0x4ade80];
      for (const sx of [-1.06, 1.06]) {
        addBox(front, 0.62, 0.34, 0.42, sx, 0.17, 0.92, mat("planterWood", 0x78350f));
        addBox(front, 0.54, 0.16, 0.34, sx, 0.42, 0.92, mat("planterFoliage", 0x15803d), false);
        bloomColors.forEach((col, i) => {
          addBox(
            front,
            0.12,
            0.12,
            0.12,
            sx - 0.18 + i * 0.12,
            0.55,
            0.86 + (i % 2) * 0.12,
            mat(`bloom_${col}`, col),
            false,
          );
        });
      }
      break;
    }

    case "JEWELER": {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.88), awningFaceMat);
      awning.position.set(0, 2.26, 0.88);
      awning.rotation.x = 0.20;
      front.add(awning);
      makeMarquee(2.5, 0.62, 2.76, 0.68);
      // Rotating glowing 3D Arcane Crystal centerpiece hovering above the marquee
      const crystalMat = mat("jewelerCrystal", 0x7dd3fc, {
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.45,
        transparent: true,
        opacity: 0.92,
      });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), crystalMat);
      crystal.position.set(0, 3.48, 0.88);
      crystal.scale.set(0.85, 1.28, 0.85);
      front.add(crystal);
      animatedOut.push({
        spinMesh: crystal,
        spinSpeed: 1.65,
        phaseOffset: cx * 0.31 + cz * 0.19,
      });
      // Golden display trim bars flanking the doorway
      addBox(front, 0.10, 1.65, 0.10, -0.78, 0.825, 0.72, mat("jewelGold", 0xfacc15));
      addBox(front, 0.10, 1.65, 0.10, 0.78, 0.825, 0.72, mat("jewelGold", 0xfacc15));
      break;
    }

    case "BIKE_SHOP": {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 0.92), awningFaceMat);
      awning.position.set(0, 2.28, 0.92);
      awning.rotation.x = 0.22;
      front.add(awning);
      makeMarquee(2.5, 0.62, 2.78, 0.68);
      // Stylized 3D display bicycle parked outside the entrance
      const bike = new THREE.Group();
      bike.position.set(1.12, 0, 0.98);
      const tireMat = mat("bikeTire", 0x0f172a);
      const frameMat = mat("bikeFrame", 0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.35 });
      for (const wx of [-0.28, 0.28]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16), tireMat);
        wheel.position.set(wx, 0.22, 0);
        bike.add(wheel);
      }
      addBox(bike, 0.56, 0.06, 0.06, 0, 0.36, 0, frameMat, false);
      addBox(bike, 0.06, 0.34, 0.06, 0.24, 0.44, 0, mat("bikeStem", 0xfacc15), false);
      addBox(bike, 0.08, 0.06, 0.28, 0.24, 0.60, 0, mat("bikeBar", 0xe2e8f0), false);
      front.add(bike);
      break;
    }
  }

  l0Walls.add(front);

  // Pulsing doorway interaction ring right outside the shop entrance
  const entX = doorX + 0.5 + outX * 0.95;
  const entZ = doorY + 0.5 + outY * 0.95;
  const doorDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 24),
    new THREE.MeshBasicMaterial({
      color: theme.accentNum,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  doorDisc.rotation.x = -Math.PI / 2;
  doorDisc.position.set(entX, 0.038, entZ);
  l0Walls.add(doorDisc);

  const doorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.64, 28),
    new THREE.MeshBasicMaterial({
      color: theme.accentNum,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  doorRing.rotation.x = -Math.PI / 2;
  doorRing.position.set(entX, 0.045, entZ);
  l0Walls.add(doorRing);

  // Floating overhead shop UI badge (visible on both L0 cap and L2 roof)
  const badgeTex = texCache.getOverheadBadge(shopType);
  const l0Badge = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
  );
  const l0BadgeY = FLOOR_H + 1.35;
  l0Badge.scale.set(4.5, 1.12, 1);
  l0Badge.position.set(cx, l0BadgeY, cz);
  l0Badge.renderOrder = 10;
  l0CeilingCap.add(l0Badge);

  const l2Badge = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
  );
  const l2BadgeY = FLOOR_H * 2 + 1.65 + hBonus;
  l2Badge.scale.set(4.8, 1.2, 1);
  l2Badge.position.set(cx, l2BadgeY, cz);
  l2Badge.renderOrder = 10;
  l2RoofGroup.add(l2Badge);

  const phaseOffset = cx * 0.23 + cz * 0.37;
  animatedOut.push({
    ringMesh: doorRing,
    ringBaseOpacity: 0.8,
    badgeSprite: l0Badge,
    badgeBaseY: l0BadgeY,
    phaseOffset,
  });
  animatedOut.push({
    badgeSprite: l2Badge,
    badgeBaseY: l2BadgeY,
    phaseOffset: phaseOffset + 0.5,
  });
}

/**
 * Adds a pulsing color-coded floor ring and compact floating "[E]" interaction badge
 * directly above a shop's interior COUNTER or ALTAR prop.
 */
export function buildShopCounterBeacon3D({
  parent,
  px,
  py,
  pz,
  shopType,
  texCache,
  animatedOut,
}: {
  parent: THREE.Group;
  px: number;
  py: number;
  pz: number;
  shopType: ShopType;
  texCache: ShopTextureCache;
  animatedOut: AnimatedInteractableMarker[];
}): void {
  const theme = SHOP_VISUAL_THEMES[shopType];
  if (!theme) return;

  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 24),
    new THREE.MeshBasicMaterial({
      color: theme.accentNum,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(px, py + 0.04, pz);
  parent.add(disc);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.86, 28),
    new THREE.MeshBasicMaterial({
      color: theme.accentNum,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(px, py + 0.048, pz);
  parent.add(ring);

  const badgeTex = texCache.getCounterBadge(shopType);
  const badge = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
  );
  const badgeBaseY = py + 1.92;
  badge.position.set(px, badgeBaseY, pz);
  badge.scale.set(2.15, 0.54, 1);
  badge.renderOrder = 11;
  parent.add(badge);

  animatedOut.push({
    ringMesh: ring,
    ringBaseOpacity: 0.86,
    badgeSprite: badge,
    badgeBaseY,
    phaseOffset: px * 0.51 + pz * 0.39,
  });
}
