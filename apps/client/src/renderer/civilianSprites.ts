import * as THREE from "three";
import {
  getCivilianAppearance,
  type ShopType,
} from "@hgw/shared";

export const CIVILIAN_CANVAS_WIDTH = 512;
export const CIVILIAN_CANVAS_HEIGHT = 640;

export type CivilianPose = "idle" | "walk" | "sprint" | "sleep" | "corpse";

export type CivilianHairStyle =
  | "layered_bob"
  | "hime_long"
  | "twin_tails"
  | "high_ponytail"
  | "messy_spiky"
  | "slick_back"
  | "wavy_shoulder"
  | "side_swept"
  | "braids"
  | "bun_hairpin"
  | "undercut"
  | "curly_fluff"
  | "short_crop"
  | "curtain_bangs"
  | "half_up"
  | "buzz_cut";

export type CivilianHatStyle =
  | "none"
  | "beret"
  | "newsboy_cap"
  | "fedora"
  | "knit_beanie"
  | "headphones"
  | "hair_ribbon";

export type CivilianOutfitStyle =
  | "trench_coat"
  | "tailored_blazer"
  | "sailor_uniform"
  | "gakuran_jacket"
  | "varsity_jacket"
  | "knit_sweater"
  | "leather_biker"
  | "kimono_yukata"
  | "streetwear_hoodie"
  | "lab_coat"
  | "turtleneck_coat"
  | "pleated_cardigan"
  | "work_jumpsuit"
  | "shop_apron";

export type CivilianAccessory =
  | "none"
  | "anime_glasses"
  | "sunglasses"
  | "knit_scarf"
  | "crossbody_bag"
  | "leather_briefcase"
  | "folded_umbrella"
  | "camera_strap";

export interface CitizenVisualProfileInput {
  citizenId?: string;
  appearanceId?: string;
  job?: string;
  isShopkeeper?: boolean;
  shopkeeperOf?: ShopType;
  isPlayerDisguise?: boolean;
  masterId?: string;
}

export interface CitizenVisualProfile {
  seedKey: string;
  appearanceId: string;
  skinColor: string;
  hairColor: string;
  eyeColor: string;
  hairStyle: CivilianHairStyle;
  hatStyle: CivilianHatStyle;
  hatColor: string;
  outfitStyle: CivilianOutfitStyle;
  coatColor: string;
  trimColor: string;
  trouserColor: string;
  accessory: CivilianAccessory;
  isShopkeeper: boolean;
  hasApron: boolean;
  apronColor: string | null;
  shopkeeperOf?: ShopType;
}

export interface RenderCivilianStandeeOptions {
  profile?: CitizenVisualProfile;
  citizenInput?: CitizenVisualProfileInput;
  pose?: CivilianPose;
  animPhase?: number;
  boutiqueSwapFlash?: number;
  ringColor?: number;
  topLabel?: string;
  topColor?: string;
  hp?: number;
  hpMax?: number;
  shield?: number;
}

const INK = "#18131a";

const SKIN_TONES: ReadonlyArray<string> = [
  "#fde4d0",
  "#f8d7be",
  "#f1c7a5",
  "#e7b58e",
  "#d89e74",
  "#c6895a",
];

const HAIR_COLORS: ReadonlyArray<string> = [
  "#1a1820", // jet ink black
  "#2d242c", // dark plum-black
  "#473026", // rich espresso
  "#6e452b", // warm chestnut
  "#8c5630", // caramel auburn
  "#b4692e", // copper ginger
  "#c89b4b", // honey blonde
  "#e2c478", // pale flaxen
  "#303c54", // midnight navy
  "#43536d", // slate blue
  "#626878", // silver-ash
  "#9a9ea8", // platinum grey
  "#7b2b3a", // wine burgundy
  "#2f4f4a", // deep forest teal
];

const EYE_COLORS: ReadonlyArray<string> = [
  "#2b3a55", // sapphire navy
  "#3b2d24", // warm umber
  "#28544b", // emerald teal
  "#6e4726", // amber gold
  "#4f3b68", // muted violet
  "#6b2634", // garnet brown
  "#344e6c", // steel blue
  "#495b36", // olive moss
  "#22252e", // obsidian
  "#7b502b", // honey hazel
];

export const CIVILIAN_HAIR_STYLES: ReadonlyArray<CivilianHairStyle> = [
  "layered_bob",
  "hime_long",
  "twin_tails",
  "high_ponytail",
  "messy_spiky",
  "slick_back",
  "wavy_shoulder",
  "side_swept",
  "braids",
  "bun_hairpin",
  "undercut",
  "curly_fluff",
  "short_crop",
  "curtain_bangs",
  "half_up",
  "buzz_cut",
];

export const CIVILIAN_HAT_STYLES: ReadonlyArray<CivilianHatStyle> = [
  "none",
  "none",
  "none",
  "beret",
  "newsboy_cap",
  "fedora",
  "knit_beanie",
  "headphones",
  "hair_ribbon",
];

export const NON_SHOPKEEPER_OUTFIT_STYLES: ReadonlyArray<
  Exclude<CivilianOutfitStyle, "shop_apron">
> = [
  "trench_coat",
  "tailored_blazer",
  "sailor_uniform",
  "gakuran_jacket",
  "varsity_jacket",
  "knit_sweater",
  "leather_biker",
  "kimono_yukata",
  "streetwear_hoodie",
  "lab_coat",
  "turtleneck_coat",
  "pleated_cardigan",
  "work_jumpsuit",
];

export const CIVILIAN_ACCESSORIES: ReadonlyArray<CivilianAccessory> = [
  "none",
  "none",
  "anime_glasses",
  "sunglasses",
  "knit_scarf",
  "crossbody_bag",
  "leather_briefcase",
  "folded_umbrella",
  "camera_strap",
];

const TROUSER_COLORS: ReadonlyArray<string> = [
  "#1e293b",
  "#27272a",
  "#334155",
  "#3f3f46",
  "#292524",
  "#1f2937",
  "#2e2a3b",
  "#38322c",
];

const SHOP_APRON_COLORS: Readonly<Record<ShopType, string>> = {
  DINER: "#fef3c7",
  BLACK_MARKET: "#3f3f46",
  SHRINE: "#fee2e2",
  INFORMANT_BAR: "#1e293b",
  BOUTIQUE: "#fce7f3",
  CHURCH: "#f8fafc",
  FLORIST: "#dcfce7",
  JEWELER: "#e0e7ff",
  BIKE_SHOP: "#ffedd5",
};

function hexCss(n: number): string {
  return `#${(n & 0xffffff).toString(16).padStart(6, "0")}`;
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3
    ? clean.split("").map((c) => c + c).join("")
    : clean, 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/** Shifts hex color brightness by factor (-1..1). Negative darkens, positive lightens. */
function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = parseHex(hex);
  if (factor < 0) {
    const k = 1 + factor;
    // Slight cool shift in shadows for anime cel-shading richness
    return `rgb(${clampByte(r * k)}, ${clampByte(g * k)}, ${clampByte(b * (k + 0.04))})`;
  }
  return `rgb(${clampByte(r + (255 - r) * factor)}, ${clampByte(g + (255 - g) * factor)}, ${clampByte(b + (255 - b) * factor)})`;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mapBaseHatStyle(hat: "none" | "cap" | "beret"): CivilianHatStyle {
  if (hat === "cap") return "newsboy_cap";
  if (hat === "beret") return "beret";
  return "none";
}

export function getCitizenVisualProfile(
  input: CitizenVisualProfileInput,
): CitizenVisualProfile {
  const isPlayerDisguise = input.isPlayerDisguise === true || Boolean(input.masterId);
  const effectiveShopkeeper =
    !isPlayerDisguise && (input.isShopkeeper === true || Boolean(input.shopkeeperOf));

  const seedKey =
    input.citizenId ||
    input.masterId ||
    input.appearanceId ||
    input.job ||
    "civ_01";
  const hash = hashString(`${seedKey}:${input.appearanceId ?? ""}:${input.job ?? ""}`);

  const baseAppearanceId =
    input.appearanceId ?? `civ_${String((hash % 12) + 1).padStart(2, "0")}`;
  const baseAppearance = getCivilianAppearance(baseAppearanceId);

  const skinColor = input.appearanceId
    ? hexCss(baseAppearance.skinColor)
    : SKIN_TONES[hash % SKIN_TONES.length];
  const hairColor = input.appearanceId
    ? hexCss(baseAppearance.hairColor)
    : HAIR_COLORS[(hash >>> 3) % HAIR_COLORS.length];
  const eyeColor = EYE_COLORS[(hash >>> 21) % EYE_COLORS.length];

  const coatColor = hexCss(baseAppearance.coatColor);
  const trimColor = hexCss(baseAppearance.trimColor);
  const trouserColor = TROUSER_COLORS[(hash >>> 6) % TROUSER_COLORS.length];

  const hairStyle = CIVILIAN_HAIR_STYLES[(hash >>> 9) % CIVILIAN_HAIR_STYLES.length];
  let hatStyle: CivilianHatStyle = input.appearanceId
    ? mapBaseHatStyle(baseAppearance.hatStyle)
    : CIVILIAN_HAT_STYLES[(hash >>> 12) % CIVILIAN_HAT_STYLES.length];

  let outfitStyle: CivilianOutfitStyle = effectiveShopkeeper
    ? "shop_apron"
    : NON_SHOPKEEPER_OUTFIT_STYLES[(hash >>> 15) % NON_SHOPKEEPER_OUTFIT_STYLES.length];
  let accessory: CivilianAccessory =
    CIVILIAN_ACCESSORIES[(hash >>> 18) % CIVILIAN_ACCESSORIES.length];

  if (!effectiveShopkeeper) {
    const jobLower = (input.job ?? "").toLowerCase();
    if (jobLower.includes("student") || jobLower.includes("high school")) {
      outfitStyle =
        hash % 3 === 0
          ? "sailor_uniform"
          : hash % 3 === 1
            ? "gakuran_jacket"
            : "tailored_blazer";
      accessory = hash % 2 === 0 ? "crossbody_bag" : "none";
    } else if (
      jobLower.includes("engineer") ||
      jobLower.includes("architect") ||
      jobLower.includes("analyst")
    ) {
      outfitStyle = hash % 2 === 0 ? "tailored_blazer" : "turtleneck_coat";
      accessory = hash % 2 === 0 ? "anime_glasses" : "leather_briefcase";
    } else if (
      jobLower.includes("courier") ||
      jobLower.includes("mechanic") ||
      jobLower.includes("dock")
    ) {
      outfitStyle = hash % 2 === 0 ? "work_jumpsuit" : "varsity_jacket";
      if (!input.appearanceId) {
        hatStyle = "newsboy_cap";
      }
    } else if (
      jobLower.includes("doctor") ||
      jobLower.includes("nurse") ||
      jobLower.includes("pharmacist")
    ) {
      outfitStyle = "lab_coat";
      accessory = hash % 2 === 0 ? "anime_glasses" : "none";
    } else if (jobLower.includes("artist") || jobLower.includes("photographer")) {
      outfitStyle = hash % 2 === 0 ? "pleated_cardigan" : "knit_sweater";
      accessory = "camera_strap";
      if (!input.appearanceId) {
        hatStyle = "beret";
      }
    } else if (jobLower.includes("priest") || jobLower.includes("monk") || jobLower.includes("shrine")) {
      outfitStyle = "kimono_yukata";
      accessory = hash % 2 === 0 ? "folded_umbrella" : "none";
    }
  }

  const hasApron = effectiveShopkeeper;
  const apronColor = hasApron
    ? SHOP_APRON_COLORS[input.shopkeeperOf ?? "DINER"] ?? "#fef3c7"
    : null;

  return {
    seedKey,
    appearanceId: baseAppearance.id,
    skinColor,
    hairColor,
    eyeColor,
    hairStyle,
    hatStyle,
    hatColor: trimColor,
    outfitStyle,
    coatColor,
    trimColor,
    trouserColor,
    accessory,
    isShopkeeper: effectiveShopkeeper,
    hasApron,
    apronColor,
    ...(effectiveShopkeeper && input.shopkeeperOf ? { shopkeeperOf: input.shopkeeperOf } : {}),
  };
}

function resolveCtx(
  canvasOrCtx: HTMLCanvasElement | CanvasRenderingContext2D,
): CanvasRenderingContext2D {
  if ("getContext" in canvasOrCtx) {
    const ctx = canvasOrCtx.getContext("2d");
    if (!ctx) {
      throw new Error("Could not acquire 2D canvas context for civilian standee.");
    }
    return ctx;
  }
  return canvasOrCtx;
}

function isSkirtOutfit(outfit: CivilianOutfitStyle): boolean {
  return outfit === "sailor_uniform" || outfit === "pleated_cardigan";
}

function drawCorpseCivilian(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
  phase: number,
  ringHex?: string,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  // Dark crimson aura pool
  const grad = ctx.createRadialGradient(256, 500, 24, 256, 500, 174 + pulse * 12);
  grad.addColorStop(0, "rgba(153, 27, 27, 0.82)");
  grad.addColorStop(0.58, "rgba(69, 10, 10, 0.52)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(256, 500, 174, 64, 0, 0, Math.PI * 2);
  ctx.fill();

  if (ringHex) {
    ctx.strokeStyle = ringHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(256, 508, 146, 44, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fallen horizontal cel-shaded anime body
  ctx.save();
  ctx.translate(256, 492);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Fallen legs + shoes
  ctx.fillStyle = profile.trouserColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(42, -26, 86, 24, 10);
  ctx.roundRect(46, 4, 80, 22, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#18181b";
  ctx.beginPath();
  ctx.roundRect(120, -28, 22, 26, 8);
  ctx.roundRect(118, 3, 22, 24, 8);
  ctx.fill();
  ctx.stroke();

  // Fallen torso
  ctx.fillStyle = profile.coatColor;
  ctx.beginPath();
  ctx.roundRect(-104, -34, 156, 64, 22);
  ctx.fill();
  ctx.stroke();

  // Cel shadow on lower edge of fallen torso
  ctx.fillStyle = shadeHex(profile.coatColor, -0.22);
  ctx.beginPath();
  ctx.roundRect(-100, 6, 148, 22, 12);
  ctx.fill();

  // Fallen arm
  ctx.fillStyle = shadeHex(profile.coatColor, -0.1);
  ctx.beginPath();
  ctx.roundRect(-64, 14, 72, 22, 10);
  ctx.fill();
  ctx.stroke();

  // Fallen anime head
  ctx.fillStyle = shadeHex(profile.skinColor, -0.08);
  ctx.beginPath();
  ctx.arc(-126, -4, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Darkened / crossed expression
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-136, -16);
  ctx.lineTo(-124, -6);
  ctx.moveTo(-124, -16);
  ctx.lineTo(-136, -6);
  ctx.moveTo(-136, 4);
  ctx.lineTo(-124, 14);
  ctx.moveTo(-124, 4);
  ctx.lineTo(-136, 14);
  ctx.stroke();

  // Fallen hair
  ctx.fillStyle = profile.hairColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-134, -8, 34, Math.PI * 0.45, Math.PI * 1.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawBackHair(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
): void {
  const hair = profile.hairColor;
  const hairShadow = shadeHex(hair, -0.22);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  switch (profile.hairStyle) {
    case "hime_long": {
      ctx.fillStyle = hairShadow;
      ctx.beginPath();
      ctx.moveTo(-48, -110);
      ctx.quadraticCurveTo(-56, -20, -46, 26);
      ctx.lineTo(46, 26);
      ctx.quadraticCurveTo(56, -20, 48, -110);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "layered_bob": {
      ctx.fillStyle = hairShadow;
      ctx.beginPath();
      ctx.moveTo(-46, -112);
      ctx.quadraticCurveTo(-54, -56, -38, -32);
      ctx.lineTo(38, -32);
      ctx.quadraticCurveTo(54, -56, 46, -112);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "wavy_shoulder": {
      ctx.fillStyle = hairShadow;
      ctx.beginPath();
      ctx.moveTo(-46, -112);
      ctx.bezierCurveTo(-60, -76, -38, -42, -50, -14);
      ctx.lineTo(50, -14);
      ctx.bezierCurveTo(38, -42, 60, -76, 46, -112);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "twin_tails": {
      ctx.fillStyle = hair;
      // Left twin-tail
      ctx.beginPath();
      ctx.moveTo(-36, -114);
      ctx.bezierCurveTo(-76, -98, -74, -34, -56, 6);
      ctx.quadraticCurveTo(-40, -18, -34, -84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right twin-tail
      ctx.beginPath();
      ctx.moveTo(36, -114);
      ctx.bezierCurveTo(76, -98, 74, -34, 56, 6);
      ctx.quadraticCurveTo(40, -18, 34, -84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "high_ponytail": {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.moveTo(24, -124);
      ctx.bezierCurveTo(64, -130, 74, -70, 56, -24);
      ctx.quadraticCurveTo(40, -54, 24, -104);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hair tie
      ctx.fillStyle = profile.trimColor;
      ctx.beginPath();
      ctx.arc(28, -116, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "braids": {
      ctx.fillStyle = hair;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(side * 42, -74 + i * 20, 10, 12, side * 0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }
    case "bun_hairpin": {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(0, -148, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hairpin stick
      ctx.strokeStyle = profile.trimColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-26, -156);
      ctx.lineTo(28, -140);
      ctx.stroke();
      break;
    }
    case "half_up": {
      ctx.fillStyle = hairShadow;
      ctx.beginPath();
      ctx.moveTo(-44, -106);
      ctx.quadraticCurveTo(-52, -32, -38, 8);
      ctx.lineTo(38, 8);
      ctx.quadraticCurveTo(52, -32, 44, -106);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "curly_fluff": {
      ctx.fillStyle = hairShadow;
      for (const [cx, cy, r] of [
        [-42, -96, 18],
        [42, -96, 18],
        [-38, -68, 16],
        [38, -68, 16],
      ] as const) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

function drawLegsAndShoes(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
  stride: number,
): void {
  const legColor = isSkirtOutfit(profile.outfitStyle)
    ? profile.skinColor
    : profile.trouserColor;
  const legShadow = shadeHex(legColor, -0.18);
  const shoeColor =
    profile.outfitStyle === "kimono_yukata"
      ? "#78350f"
      : profile.outfitStyle === "work_jumpsuit"
        ? "#451a03"
        : "#1e1b24";

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  // Left and right legs
  for (const [xBase, offset] of [
    [-30, -stride * 0.45],
    [6, stride * 0.45],
  ] as const) {
    const lx = xBase + offset;
    ctx.fillStyle = legColor;
    ctx.beginPath();
    ctx.roundRect(lx, 66, 24, 110, 10);
    ctx.fill();

    // Inner cel shadow
    ctx.fillStyle = legShadow;
    ctx.beginPath();
    ctx.roundRect(lx + 14, 68, 8, 104, 4);
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(lx, 66, 24, 110, 10);
    ctx.stroke();

    // Socks for sailor uniform / pleated cardigan
    if (isSkirtOutfit(profile.outfitStyle)) {
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.roundRect(lx + 1, 134, 22, 38, 4);
      ctx.fill();
      ctx.stroke();
    }

    // Detailed anime shoes / boots
    ctx.fillStyle = shoeColor;
    ctx.beginPath();
    ctx.roundRect(lx - 4, 168, 32, 22, 9);
    ctx.fill();
    ctx.stroke();

    // Sole rim + highlight
    ctx.fillStyle = "#e4e4e7";
    ctx.fillRect(lx - 1, 184, 26, 4);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.ellipse(lx + 10, 174, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawOutfit(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
): void {
  const coat = profile.coatColor;
  const coatShadow = shadeHex(coat, -0.2);
  const coatLight = shadeHex(coat, 0.14);
  const trim = profile.trimColor;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  const isLongCoat =
    profile.outfitStyle === "trench_coat" ||
    profile.outfitStyle === "lab_coat" ||
    profile.outfitStyle === "turtleneck_coat" ||
    profile.outfitStyle === "kimono_yukata";

  const torsoHeight = isLongCoat ? 152 : 122;

  // Base torso silhouette
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.roundRect(-48, -48, 96, torsoHeight, 22);
  ctx.fill();

  // Cel shadow on right side + hem
  ctx.fillStyle = coatShadow;
  ctx.beginPath();
  ctx.roundRect(14, -44, 30, torsoHeight - 8, 12);
  ctx.fill();

  // Upper shoulder cel highlight
  ctx.fillStyle = coatLight;
  ctx.beginPath();
  ctx.roundRect(-42, -44, 42, 16, 8);
  ctx.fill();

  // Outline torso
  ctx.beginPath();
  ctx.roundRect(-48, -48, 96, torsoHeight, 22);
  ctx.stroke();

  // Outfit-specific details
  switch (profile.outfitStyle) {
    case "trench_coat": {
      // Wide storm lapels
      ctx.fillStyle = coatLight;
      ctx.beginPath();
      ctx.moveTo(-24, -48);
      ctx.lineTo(-4, -8);
      ctx.lineTo(-34, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(24, -48);
      ctx.lineTo(4, -8);
      ctx.lineTo(34, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Waist belt & buckle
      ctx.fillStyle = coatShadow;
      ctx.fillRect(-48, 28, 96, 14);
      ctx.strokeRect(-48, 28, 96, 14);
      ctx.fillStyle = "#eab308";
      ctx.fillRect(-10, 26, 20, 18);
      ctx.strokeRect(-10, 26, 20, 18);

      // Double-breasted buttons
      ctx.fillStyle = trim;
      for (const by of [-4, 14, 54]) {
        for (const bx of [-16, 16]) {
          ctx.beginPath();
          ctx.arc(bx, by, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      break;
    }
    case "tailored_blazer": {
      // Crisp shirt V + tie
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(-18, -48);
      ctx.lineTo(0, 0);
      ctx.lineTo(18, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(-6, -42);
      ctx.lineTo(6, -42);
      ctx.lineTo(8, -8);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pocket square
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(18, -14, 16, 8);
      ctx.strokeRect(18, -14, 16, 8);
      break;
    }
    case "sailor_uniform": {
      // Sailor collar
      ctx.fillStyle = "#1e3a5f";
      ctx.beginPath();
      ctx.moveTo(-40, -48);
      ctx.lineTo(-34, -10);
      ctx.lineTo(0, -14);
      ctx.lineTo(34, -10);
      ctx.lineTo(40, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // White collar stripe
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-34, -16);
      ctx.lineTo(0, -20);
      ctx.lineTo(34, -16);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;

      // Center ribbon bow
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.moveTo(-14, -22);
      ctx.lineTo(0, -14);
      ctx.lineTo(14, -22);
      ctx.lineTo(10, -4);
      ctx.lineTo(0, -10);
      ctx.lineTo(-10, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pleated skirt
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.moveTo(-46, 36);
      ctx.lineTo(-56, 86);
      ctx.lineTo(56, 86);
      ctx.lineTo(46, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (const px of [-28, -10, 10, 28]) {
        ctx.beginPath();
        ctx.moveTo(px * 0.8, 38);
        ctx.lineTo(px, 84);
        ctx.stroke();
      }
      break;
    }
    case "gakuran_jacket": {
      // High stand collar + gold hooks
      ctx.fillStyle = coatShadow;
      ctx.fillRect(-20, -54, 40, 16);
      ctx.strokeRect(-20, -54, 40, 16);

      ctx.fillStyle = "#facc15";
      ctx.fillRect(-8, -50, 6, 8);
      ctx.fillRect(2, -50, 6, 8);

      // Center placket + 5 brass buttons
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(0, 68);
      ctx.stroke();

      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(0, -26 + i * 20, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case "varsity_jacket": {
      // Striped hem & collar
      ctx.fillStyle = trim;
      ctx.fillRect(-46, 58, 92, 14);
      ctx.strokeRect(-46, 58, 92, 14);

      // Snap buttons
      ctx.fillStyle = "#f8fafc";
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(0, -28 + i * 22, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Chest patch
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.roundRect(14, -26, 20, 22, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "knit_sweater": {
      // Collared shirt peeking at neck
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(-18, -48);
      ctx.lineTo(0, -28);
      ctx.lineTo(18, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Knit texture ribs
      ctx.strokeStyle = coatShadow;
      ctx.lineWidth = 3;
      for (const kx of [-26, -12, 12, 26]) {
        ctx.beginPath();
        ctx.moveTo(kx, -20);
        ctx.lineTo(kx, 54);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;

      // Ribbed bottom hem
      ctx.fillStyle = coatShadow;
      ctx.fillRect(-46, 56, 92, 16);
      ctx.strokeRect(-46, 56, 92, 16);
      break;
    }
    case "leather_biker": {
      // Asymmetrical diagonal zipper
      ctx.strokeStyle = "#e4e4e7";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-16, -44);
      ctx.lineTo(18, 58);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;

      // Notched lapels
      ctx.fillStyle = coatLight;
      ctx.beginPath();
      ctx.moveTo(-22, -48);
      ctx.lineTo(-4, -14);
      ctx.lineTo(-34, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(22, -48);
      ctx.lineTo(4, -14);
      ctx.lineTo(34, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Belt at bottom
      ctx.fillStyle = "#18181b";
      ctx.fillRect(-46, 52, 92, 14);
      ctx.strokeRect(-46, 52, 92, 14);
      break;
    }
    case "kimono_yukata": {
      // Left-over-right Y-collar
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(-22, -48);
      ctx.lineTo(16, 4);
      ctx.lineTo(4, 12);
      ctx.lineTo(-32, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(22, -48);
      ctx.lineTo(-10, -4);
      ctx.lineTo(0, 4);
      ctx.lineTo(32, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wide Obi sash
      ctx.fillStyle = trim;
      ctx.fillRect(-48, 18, 96, 28);
      ctx.strokeRect(-48, 18, 96, 28);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-48, 30, 96, 5);
      break;
    }
    case "streetwear_hoodie": {
      // Drawstrings
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, -44);
      ctx.lineTo(-12, -12);
      ctx.moveTo(10, -44);
      ctx.lineTo(12, -12);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;

      // Kangaroo pocket
      ctx.fillStyle = coatShadow;
      ctx.beginPath();
      ctx.moveTo(-30, 20);
      ctx.lineTo(30, 20);
      ctx.lineTo(36, 52);
      ctx.lineTo(-36, 52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "lab_coat": {
      // Crisp white lab coat overlay
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.roundRect(-48, -48, 96, torsoHeight, 22);
      ctx.fill();
      ctx.stroke();

      // Inner shirt + tie
      ctx.fillStyle = coat;
      ctx.beginPath();
      ctx.moveTo(-18, -48);
      ctx.lineTo(0, 6);
      ctx.lineTo(18, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pocket + pen clip
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(14, -4, 22, 22);
      ctx.strokeRect(14, -4, 22, 22);
      ctx.fillStyle = "#2563eb";
      ctx.fillRect(20, -10, 4, 10);
      break;
    }
    case "turtleneck_coat": {
      // Turtleneck inner sweater
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(-20, -52);
      ctx.lineTo(20, -52);
      ctx.lineTo(14, 62);
      ctx.lineTo(-14, 62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "pleated_cardigan": {
      // Inner shirt V
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(-16, -48);
      ctx.lineTo(0, -10);
      ctx.lineTo(16, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cardigan buttons
      ctx.fillStyle = "#78350f";
      for (const by of [0, 18, 36]) {
        ctx.beginPath();
        ctx.arc(0, by, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Pleated skirt
      ctx.fillStyle = profile.trouserColor;
      ctx.beginPath();
      ctx.moveTo(-46, 42);
      ctx.lineTo(-54, 88);
      ctx.lineTo(54, 88);
      ctx.lineTo(46, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "work_jumpsuit": {
      // Chest flap pockets
      ctx.fillStyle = coatShadow;
      ctx.fillRect(-34, -22, 22, 22);
      ctx.strokeRect(-34, -22, 22, 22);
      ctx.fillRect(12, -22, 22, 22);
      ctx.strokeRect(12, -22, 22, 22);

      // Utility belt
      ctx.fillStyle = "#451a03";
      ctx.fillRect(-48, 30, 96, 14);
      ctx.strokeRect(-48, 30, 96, 14);
      break;
    }
    case "shop_apron": {
      // Drawn via hasApron block below so shop_apron is always crisp
      break;
    }
  }

  // Distinct Shopkeeper Apron (strictly when profile.hasApron)
  if (profile.hasApron && profile.apronColor) {
    const apron = profile.apronColor;
    const apronShadow = shadeHex(apron, -0.15);

    ctx.fillStyle = apron;
    ctx.beginPath();
    ctx.roundRect(-36, -14, 72, 108, 12);
    ctx.fill();

    // Apron cel shadow
    ctx.fillStyle = apronShadow;
    ctx.beginPath();
    ctx.roundRect(10, -10, 22, 100, 8);
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(-36, -14, 72, 108, 12);
    ctx.stroke();

    // Apron straps
    ctx.strokeStyle = apron;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-24, -46);
    ctx.lineTo(-24, -14);
    ctx.moveTo(24, -46);
    ctx.lineTo(24, -14);
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-28, -46);
    ctx.lineTo(-28, -14);
    ctx.moveTo(-20, -46);
    ctx.lineTo(-20, -14);
    ctx.moveTo(20, -46);
    ctx.lineTo(20, -14);
    ctx.moveTo(28, -46);
    ctx.lineTo(28, -14);
    ctx.stroke();

    // Front utility pocket
    ctx.fillStyle = apronShadow;
    ctx.beginPath();
    ctx.roundRect(-22, 34, 44, 28, 6);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawArms(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
  stride: number,
): void {
  const sleeveColor =
    profile.outfitStyle === "varsity_jacket"
      ? profile.trimColor
      : profile.outfitStyle === "lab_coat"
        ? "#f8fafc"
        : profile.coatColor;
  const sleeveWidth = profile.outfitStyle === "kimono_yukata" ? 28 : 22;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  // Left arm
  ctx.fillStyle = sleeveColor;
  ctx.beginPath();
  ctx.roundRect(-68, -38 + stride * 0.35, sleeveWidth, 80, 11);
  ctx.fill();
  ctx.stroke();

  // Left hand
  ctx.fillStyle = profile.skinColor;
  ctx.beginPath();
  ctx.arc(-68 + sleeveWidth / 2, 46 + stride * 0.35, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Right arm
  ctx.fillStyle = sleeveColor;
  ctx.beginPath();
  ctx.roundRect(68 - sleeveWidth, -38 - stride * 0.35, sleeveWidth, 80, 11);
  ctx.fill();
  ctx.stroke();

  // Right hand
  ctx.fillStyle = profile.skinColor;
  ctx.beginPath();
  ctx.arc(68 - sleeveWidth / 2, 46 - stride * 0.35, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawAnimeHeadAndFace(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
  isSleep: boolean,
): void {
  const skin = profile.skinColor;
  const skinShadow = shadeHex(skin, -0.16);

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  // Neck + under-chin cel shadow
  ctx.fillStyle = skin;
  ctx.fillRect(-14, -66, 28, 26);
  ctx.fillStyle = skinShadow;
  ctx.fillRect(-14, -66, 28, 12);
  ctx.strokeRect(-14, -66, 28, 24);

  // Ears
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.ellipse(-40, -96, 8, 12, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(40, -96, 8, 12, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sculpted anime head with tapered chin
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(0, -142);
  ctx.bezierCurveTo(38, -142, 44, -106, 38, -84);
  ctx.quadraticCurveTo(32, -62, 0, -56);
  ctx.quadraticCurveTo(-32, -62, -38, -84);
  ctx.bezierCurveTo(-44, -106, -38, -142, 0, -142);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle cheek blush
  ctx.fillStyle = "rgba(244, 114, 122, 0.22)";
  ctx.beginPath();
  ctx.ellipse(-20, -84, 8, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(20, -84, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive anime eyes
  if (isSleep) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8, -94);
      ctx.quadraticCurveTo(side * 18, -88, side * 28, -95);
      ctx.stroke();
    }
  } else {
    for (const side of [-1, 1]) {
      const ex = side * 17;
      const ey = -96;

      // Sclera
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(ex, ey, 9, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Colored iris
      ctx.fillStyle = profile.eyeColor;
      ctx.beginPath();
      ctx.ellipse(ex, ey + 0.5, 6.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper iris shadow
      ctx.fillStyle = shadeHex(profile.eyeColor, -0.35);
      ctx.beginPath();
      ctx.arc(ex, ey - 1, 6.2, Math.PI, 0);
      ctx.fill();

      // Pupil
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex, ey + 1, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Dual anime catchlights
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex - 2.5, ey - 3.2, 2.3, 0, Math.PI * 2);
      ctx.arc(ex + 2.4, ey + 3.4, 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Bold upper eyelash arc
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(ex - 10, ey - 4);
      ctx.quadraticCurveTo(ex, ey - 13, ex + 10, ey - 4);
      ctx.stroke();

      // Subtle lower lash
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - 5, ey + 10);
      ctx.lineTo(ex + 5, ey + 10);
      ctx.stroke();
    }
  }

  // Eyebrows
  ctx.strokeStyle = shadeHex(profile.hairColor, -0.25);
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 8, -112);
    ctx.quadraticCurveTo(side * 18, -116, side * 27, -111);
    ctx.stroke();
  }

  // Minimal anime nose & calm mouth
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.lineTo(-1, -78);
  ctx.stroke();

  ctx.beginPath();
  if (isSleep) {
    ctx.arc(0, -68, 3, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-6, -68);
    ctx.quadraticCurveTo(0, -65, 6, -68);
  }
  ctx.stroke();

  ctx.restore();
}

function drawFrontHair(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
): void {
  const hair = profile.hairColor;
  const hairLight = shadeHex(hair, 0.24);

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.fillStyle = hair;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;

  if (profile.hairStyle === "buzz_cut") {
    ctx.beginPath();
    ctx.arc(0, -108, 40, Math.PI * 1.04, -0.04 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Crown & temple volume
  ctx.beginPath();
  ctx.moveTo(-42, -102);
  ctx.bezierCurveTo(-46, -152, 46, -152, 42, -102);

  switch (profile.hairStyle) {
    case "slick_back":
      ctx.quadraticCurveTo(22, -124, 0, -128);
      ctx.quadraticCurveTo(-22, -124, -42, -102);
      break;
    case "undercut":
      ctx.lineTo(28, -108);
      ctx.quadraticCurveTo(10, -126, -16, -98);
      ctx.lineTo(-42, -102);
      break;
    case "curtain_bangs":
      ctx.lineTo(34, -76);
      ctx.quadraticCurveTo(16, -96, 2, -120);
      ctx.quadraticCurveTo(-16, -96, -34, -76);
      ctx.lineTo(-42, -102);
      break;
    case "side_swept":
      ctx.lineTo(36, -84);
      ctx.quadraticCurveTo(4, -92, -30, -118);
      ctx.lineTo(-42, -102);
      break;
    case "messy_spiky":
      ctx.lineTo(28, -90);
      ctx.lineTo(16, -112);
      ctx.lineTo(2, -88);
      ctx.lineTo(-14, -114);
      ctx.lineTo(-28, -90);
      ctx.lineTo(-42, -102);
      break;
    case "short_crop":
      ctx.lineTo(24, -106);
      ctx.lineTo(10, -116);
      ctx.lineTo(-4, -104);
      ctx.lineTo(-20, -116);
      ctx.lineTo(-42, -102);
      break;
    case "curly_fluff":
      ctx.arc(24, -106, 14, 0, Math.PI, false);
      ctx.arc(0, -110, 14, 0, Math.PI, false);
      ctx.arc(-24, -106, 14, 0, Math.PI, false);
      break;
    default:
      // Layered anime bangs with pointed locks + cheek-framing side locks
      ctx.lineTo(38, -72);
      ctx.quadraticCurveTo(28, -98, 22, -108);
      ctx.lineTo(14, -96);
      ctx.lineTo(4, -114);
      ctx.lineTo(-6, -94);
      ctx.lineTo(-18, -110);
      ctx.quadraticCurveTo(-28, -96, -38, -72);
      ctx.lineTo(-42, -102);
      break;
  }

  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top spikes for messy_spiky
  if (profile.hairStyle === "messy_spiky") {
    ctx.beginPath();
    ctx.moveTo(-26, -134);
    ctx.lineTo(-16, -160);
    ctx.lineTo(-2, -142);
    ctx.lineTo(14, -162);
    ctx.lineTo(26, -134);
    ctx.fill();
    ctx.stroke();
  }

  // Glossy anime hair highlight arcs
  ctx.strokeStyle = hairLight;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -108, 30, Math.PI * 1.18, Math.PI * 1.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -108, 30, Math.PI * 1.54, Math.PI * 1.8);
  ctx.stroke();

  ctx.restore();
}

function drawHatAndAccessories(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
): void {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;

  // Body & hand accessories first
  switch (profile.accessory) {
    case "knit_scarf": {
      ctx.fillStyle = profile.trimColor;
      ctx.beginPath();
      ctx.roundRect(-34, -58, 68, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(6, -42, 18, 48, 6);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "crossbody_bag": {
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-36, -46);
      ctx.lineTo(36, 44);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.roundRect(22, 34, 30, 26, 6);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "leather_briefcase": {
      ctx.fillStyle = "#451a03";
      ctx.beginPath();
      ctx.roundRect(-92, 46, 44, 34, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#eab308";
      ctx.fillRect(-74, 56, 8, 6);
      break;
    }
    case "folded_umbrella": {
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(64, 42);
      ctx.lineTo(74, 152);
      ctx.stroke();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(58, 42, 6, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case "camera_strap": {
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-24, -48);
      ctx.lineTo(-8, -8);
      ctx.moveTo(24, -48);
      ctx.lineTo(8, -8);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillStyle = "#3f3f46";
      ctx.beginPath();
      ctx.roundRect(-16, -12, 32, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#93c5fd";
      ctx.beginPath();
      ctx.arc(0, -1, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "anime_glasses": {
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 3.5;
      ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
      ctx.beginPath();
      ctx.roundRect(-29, -107, 23, 18, 4);
      ctx.roundRect(6, -107, 23, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -98);
      ctx.lineTo(6, -98);
      ctx.stroke();
      break;
    }
    case "sunglasses": {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillStyle = "#09090b";
      ctx.beginPath();
      ctx.roundRect(-30, -107, 24, 17, 4);
      ctx.roundRect(6, -107, 24, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -99);
      ctx.lineTo(6, -99);
      ctx.stroke();
      // Lens shine
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-24, -103);
      ctx.lineTo(-16, -94);
      ctx.moveTo(12, -103);
      ctx.lineTo(20, -94);
      ctx.stroke();
      break;
    }
    default:
      break;
  }

  // Headgear
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  switch (profile.hatStyle) {
    case "beret": {
      ctx.fillStyle = profile.hatColor;
      ctx.beginPath();
      ctx.ellipse(-4, -142, 46, 18, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -160);
      ctx.lineTo(-2, -168);
      ctx.stroke();
      break;
    }
    case "newsboy_cap": {
      ctx.fillStyle = profile.hatColor;
      ctx.beginPath();
      ctx.arc(0, -124, 42, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shadeHex(profile.hatColor, -0.2);
      ctx.beginPath();
      ctx.roundRect(-36, -126, 82, 12, 6);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "fedora": {
      ctx.fillStyle = profile.hatColor;
      ctx.beginPath();
      ctx.roundRect(-30, -158, 60, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(-30, -134, 60, 7);
      ctx.fillStyle = profile.hatColor;
      ctx.beginPath();
      ctx.ellipse(0, -126, 54, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "knit_beanie": {
      ctx.fillStyle = profile.hatColor;
      ctx.beginPath();
      ctx.arc(0, -124, 42, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shadeHex(profile.hatColor, -0.15);
      ctx.beginPath();
      ctx.roundRect(-42, -130, 84, 14, 6);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "headphones": {
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -106, 46, Math.PI * 1.05, -0.05 * Math.PI);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(-50, -114, 14, 28, 6);
      ctx.roundRect(36, -114, 14, 28, 6);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "hair_ribbon": {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.moveTo(24, -132);
      ctx.lineTo(44, -144);
      ctx.lineTo(40, -124);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(24, -132);
      ctx.lineTo(8, -148);
      ctx.lineTo(6, -128);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, -132, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

function drawStandingCivilian(
  ctx: CanvasRenderingContext2D,
  profile: CitizenVisualProfile,
  pose: Exclude<CivilianPose, "corpse">,
  phase: number,
  ringHex?: string,
): void {
  const isSprint = pose === "sprint";
  const isWalk = pose === "walk";
  const isSleep = pose === "sleep";

  const stride = isWalk
    ? Math.sin(phase * Math.PI * 2) * 16
    : isSprint
      ? Math.sin(phase * Math.PI * 2) * 28
      : 0;
  const bob = isSleep
    ? 34 + Math.sin(phase * Math.PI * 2) * 3
    : isSprint
      ? Math.abs(Math.sin(phase * Math.PI * 2)) * -14
      : isWalk
        ? Math.abs(Math.sin(phase * Math.PI * 2)) * -8
        : Math.sin(phase * Math.PI * 2) * 4;
  const lean = isSprint ? 0.22 : isSleep ? 0.14 : 0;

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.beginPath();
  ctx.ellipse(256, 572, 88, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  if (ringHex) {
    ctx.strokeStyle = ringHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(256, 572, 82, 21, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sprint anime speed lines + ⚡
  if (isSprint) {
    ctx.save();
    ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const ly = 264 + i * 56;
      const offset = (phase * 80 + i * 22) % 48;
      ctx.beginPath();
      ctx.moveTo(76 - offset, ly);
      ctx.lineTo(148 - offset, ly);
      ctx.stroke();
    }
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("⚡", 96, 224);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(256, 376 + bob);
  ctx.rotate(lean);

  drawBackHair(ctx, profile);
  drawLegsAndShoes(ctx, profile, stride);
  drawOutfit(ctx, profile);
  drawArms(ctx, profile, stride);
  drawAnimeHeadAndFace(ctx, profile, isSleep);
  drawFrontHair(ctx, profile);
  drawHatAndAccessories(ctx, profile);

  ctx.restore();

  // Floating Zzz when sleeping
  if (isSleep) {
    const floatY = Math.sin(phase * Math.PI * 2) * 10;
    ctx.save();
    ctx.font = "bold 36px sans-serif";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.strokeText("Zzz", 328, 192 + floatY);
    ctx.fillStyle = "#93c5fd";
    ctx.fillText("Zzz", 328, 192 + floatY);
    ctx.restore();
  }
}

function drawBoutiqueSwapFlash(
  ctx: CanvasRenderingContext2D,
  flash: number,
): void {
  const intensity = Math.max(0, Math.min(1, flash));
  if (intensity <= 0.01) return;

  ctx.save();
  const radius = 72 + (1 - intensity) * 180;
  const grad = ctx.createRadialGradient(256, 350, 8, 256, 350, radius);
  grad.addColorStop(0, `rgba(254, 240, 138, ${0.88 * intensity})`);
  grad.addColorStop(0.5, `rgba(250, 204, 21, ${0.48 * intensity})`);
  grad.addColorStop(1, "rgba(250, 204, 21, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(256, 350, radius, 0, Math.PI * 2);
  ctx.fill();

  // 4-point anime sparkle stars
  ctx.fillStyle = `rgba(254, 249, 195, ${intensity})`;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (1 - intensity) * 1.6;
    const dist = 68 + (1 - intensity) * 112;
    const sx = 256 + Math.cos(a) * dist;
    const sy = 350 + Math.sin(a) * dist;
    const r = 9 * intensity + 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r * 0.3, sy - r * 0.3);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + r * 0.3, sy + r * 0.3);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r * 0.3, sy + r * 0.3);
    ctx.lineTo(sx - r, sy);
    ctx.lineTo(sx - r * 0.3, sy - r * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawTopOverlay(
  ctx: CanvasRenderingContext2D,
  opts: RenderCivilianStandeeOptions,
): void {
  let labelY = 52;
  if (typeof opts.hp === "number" && typeof opts.hpMax === "number" && opts.hpMax > 0) {
    const pct = Math.max(0, Math.min(1, opts.hp / opts.hpMax));
    ctx.fillStyle = "rgba(11, 14, 20, 0.9)";
    ctx.fillRect(136, 68, 240, 24);
    ctx.fillStyle = pct > 0.5 ? "#22c55e" : pct > 0.25 ? "#f59e0b" : "#ef4444";
    ctx.fillRect(140, 72, Math.round(232 * pct), 16);
    if (opts.shield && opts.shield > 0) {
      const sp = Math.min(1, opts.shield / opts.hpMax);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(140, 72, Math.round(232 * sp), 6);
    }
    labelY = 36;
  }

  if (opts.topLabel) {
    ctx.font = "bold 32px sans-serif";
    const text = opts.pose === "sprint" ? `${opts.topLabel} ⚡` : opts.topLabel;
    const tw = Math.min(480, ctx.measureText(text).width + 36);
    ctx.fillStyle = "rgba(10, 14, 22, 0.85)";
    ctx.beginPath();
    ctx.roundRect(256 - tw / 2, labelY - 24, tw, 48, 14);
    ctx.fill();
    ctx.fillStyle = opts.topColor ?? "#f4ecd8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, labelY);
  }
}

export function renderCivilianStandeeCanvas(
  canvasOrCtx: HTMLCanvasElement | CanvasRenderingContext2D,
  opts: RenderCivilianStandeeOptions,
): void {
  const ctx = resolveCtx(canvasOrCtx);
  ctx.clearRect(0, 0, CIVILIAN_CANVAS_WIDTH, CIVILIAN_CANVAS_HEIGHT);

  const profile =
    opts.profile ?? getCitizenVisualProfile(opts.citizenInput ?? {});
  const pose: CivilianPose = opts.pose ?? "idle";
  const phase = Number.isFinite(opts.animPhase)
    ? (((opts.animPhase ?? 0) % 1) + 1) % 1
    : 0;
  const ringHex =
    typeof opts.ringColor === "number" ? hexCss(opts.ringColor) : undefined;

  if (pose === "corpse") {
    drawCorpseCivilian(ctx, profile, phase, ringHex);
  } else {
    drawStandingCivilian(ctx, profile, pose, phase, ringHex);
  }

  if (typeof opts.boutiqueSwapFlash === "number" && opts.boutiqueSwapFlash > 0) {
    drawBoutiqueSwapFlash(ctx, opts.boutiqueSwapFlash);
  }

  drawTopOverlay(ctx, opts);
}

const CIVILIAN_TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();
const MAX_CACHE_ENTRIES = 256;

export function clearCivilianSpriteCache(): void {
  for (const tex of CIVILIAN_TEXTURE_CACHE.values()) {
    tex.dispose();
  }
  CIVILIAN_TEXTURE_CACHE.clear();
}

export function createCivilianStandeeCanvasTexture(
  opts: RenderCivilianStandeeOptions,
): THREE.CanvasTexture {
  const profile =
    opts.profile ?? getCitizenVisualProfile(opts.citizenInput ?? {});
  const quantizedPhase =
    Math.round(((((opts.animPhase ?? 0) % 1) + 1) % 1) * 12) / 12;
  const quantizedFlash = Math.round((opts.boutiqueSwapFlash ?? 0) * 10) / 10;

  const key = JSON.stringify({
    sk: profile.seedKey,
    ap: profile.hasApron ? profile.apronColor : "",
    p: opts.pose ?? "idle",
    ph: quantizedPhase,
    fl: quantizedFlash,
    rc: opts.ringColor ?? null,
    tl: opts.topLabel ?? "",
    hp: opts.hp ?? null,
    hm: opts.hpMax ?? null,
    sh: opts.shield ?? null,
  });

  const cached = CIVILIAN_TEXTURE_CACHE.get(key);
  if (cached) {
    return cached;
  }

  const canvas = document.createElement("canvas");
  canvas.width = CIVILIAN_CANVAS_WIDTH;
  canvas.height = CIVILIAN_CANVAS_HEIGHT;
  renderCivilianStandeeCanvas(canvas, { ...opts, profile });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (CIVILIAN_TEXTURE_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = CIVILIAN_TEXTURE_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      CIVILIAN_TEXTURE_CACHE.get(oldestKey)?.dispose();
      CIVILIAN_TEXTURE_CACHE.delete(oldestKey);
    }
  }
  CIVILIAN_TEXTURE_CACHE.set(key, tex);
  return tex;
}
