import * as THREE from "three";
import type { ServantClass, ServantVisualState } from "@hgw/shared";
import type { CitizenVisualProfile } from "./civilianSprites.js";
import { SERVANT_SPRITE_PROFILES, type ServantVisualToggles, type Set01ServantId } from "./servantSprites.js";

export const RIG_BASE_HEIGHT_CIVILIAN = 1.6;
export const RIG_SCALE_BY_SERVANT: Readonly<Record<string, number>> = {
  iskandar: 1.14,
  bb: 0.95,
};

export interface CharacterRigBones {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  forearmL: THREE.Group;
  forearmR: THREE.Group;
  thighL: THREE.Group;
  thighR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  cape?: THREE.Group;
  skirt?: THREE.Group;
  weaponL?: THREE.Group;
  weaponR?: THREE.Group;
  fxAnchor?: THREE.Group;
  hitProxy: THREE.Mesh;
  overheadSprite: THREE.Sprite;
  groundRing: THREE.Mesh;
  shadowDisc: THREE.Mesh;
}

export interface OverheadBadgeParams {
  topLabel?: string;
  topColor?: string;
  hp?: number;
  hpMax?: number;
  shield?: number;
}

export interface HeadTextureOpts {
  skin: string;
  eye: string;
  brow?: string;
  glasses?: "none" | "glasses" | "sunglasses";
  beautyMark?: boolean;
  mask?: "none" | "skull" | "visor";
  expression?: "neutral" | "serious" | "smile";
}

export interface CharacterRigAssetPool {
  geo: {
    torso: THREE.BufferGeometry;
    waist: THREE.BufferGeometry;
    head: THREE.BufferGeometry;
    upperArm: THREE.BufferGeometry;
    forearm: THREE.BufferGeometry;
    hand: THREE.BufferGeometry;
    thigh: THREE.BufferGeometry;
    shin: THREE.BufferGeometry;
    foot: THREE.BufferGeometry;
    sole: THREE.BufferGeometry;
    skirtCone: THREE.BufferGeometry;
    capePlane: THREE.BufferGeometry;
    hairCap: THREE.BufferGeometry;
    bangStrand: THREE.BufferGeometry;
    sideLock: THREE.BufferGeometry;
    hitCylinder: THREE.BufferGeometry;
    shadowDisc: THREE.BufferGeometry;
    groundRing: THREE.BufferGeometry;
    bladeLong: THREE.BufferGeometry;
    bladeShort: THREE.BufferGeometry;
    spearShaft: THREE.BufferGeometry;
    orbSmall: THREE.BufferGeometry;
  };
  hitProxyMat: THREE.MeshBasicMaterial;
  shadowDiscMat: THREE.MeshBasicMaterial;
  getMat: (
    color: string | number,
    opts?: {
      roughness?: number;
      metalness?: number;
      emissive?: string | number;
      emissiveIntensity?: number;
      opacity?: number;
      doubleSide?: boolean;
    },
  ) => THREE.MeshStandardMaterial;
  getHeadTexture: (opts: HeadTextureOpts) => THREE.CanvasTexture;
  createOverheadTexture: (params: OverheadBadgeParams) => THREE.CanvasTexture;
  dispose: () => void;
}

function parseHexColor(color: string | number): number {
  if (typeof color === "number") return color;
  const cleaned = color.startsWith("#") ? color.slice(1) : color;
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed : 0x94a3b8;
}

function shadeHex(hex: string, delta: number): string {
  const num = parseHexColor(hex);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (num & 255) + delta));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export function createCharacterRigAssetPool(): CharacterRigAssetPool {
  // With phiStart = -Math.PI / 2, u = 0.5, v = 0.5 maps dead-center onto +Z (forward face) with zero seam!
  const headGeo = new THREE.SphereGeometry(0.205, 22, 18, -Math.PI / 2, Math.PI * 2, 0, Math.PI);
  headGeo.scale(1.02, 0.96, 0.95);

  const geo = {
    torso: new THREE.BoxGeometry(0.30, 0.30, 0.19),
    waist: new THREE.BoxGeometry(0.25, 0.12, 0.16),
    head: headGeo,
    upperArm: new THREE.CylinderGeometry(0.052, 0.044, 0.20, 8),
    forearm: new THREE.CylinderGeometry(0.042, 0.036, 0.19, 8),
    hand: new THREE.SphereGeometry(0.042, 8, 6),
    thigh: new THREE.CylinderGeometry(0.068, 0.056, 0.28, 8),
    shin: new THREE.CylinderGeometry(0.052, 0.042, 0.28, 8),
    foot: new THREE.BoxGeometry(0.095, 0.055, 0.17),
    sole: new THREE.BoxGeometry(0.10, 0.022, 0.18),
    skirtCone: new THREE.CylinderGeometry(0.145, 0.26, 0.32, 14),
    capePlane: new THREE.BoxGeometry(0.46, 0.78, 0.038),
    hairCap: new THREE.SphereGeometry(0.214, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    bangStrand: new THREE.ConeGeometry(0.048, 0.165, 5),
    sideLock: new THREE.ConeGeometry(0.042, 0.28, 5),
    hitCylinder: new THREE.CylinderGeometry(0.38, 0.38, 1.85, 8),
    shadowDisc: new THREE.CircleGeometry(0.38, 16),
    groundRing: new THREE.RingGeometry(0.36, 0.45, 24),
    bladeLong: new THREE.BoxGeometry(0.058, 0.96, 0.02),
    bladeShort: new THREE.BoxGeometry(0.045, 0.44, 0.02),
    spearShaft: new THREE.CylinderGeometry(0.018, 0.018, 1.56, 6),
    orbSmall: new THREE.OctahedronGeometry(0.09, 0),
  };
  for (const g of Object.values(geo)) {
    g.userData.pooled = true;
  }

  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  hitProxyMat.userData.pooled = true;
  const shadowDiscMat = new THREE.MeshBasicMaterial({
    color: 0x05080f,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  shadowDiscMat.userData.pooled = true;

  const matMap = new Map<string, THREE.MeshStandardMaterial>();
  const headTexMap = new Map<string, THREE.CanvasTexture>();
  const overheadTexCache = new Map<string, THREE.CanvasTexture>();

  const getMat: CharacterRigAssetPool["getMat"] = (color, opts) => {
    const colNum = parseHexColor(color);
    const rough = opts?.roughness ?? 0.62;
    const metal = opts?.metalness ?? 0.08;
    const emNum = opts?.emissive !== undefined ? parseHexColor(opts.emissive) : 0;
    const emInt = opts?.emissiveIntensity ?? 0;
    const op = opts?.opacity ?? 1;
    const dbl = Boolean(opts?.doubleSide);
    const key = `${colNum}_${rough.toFixed(2)}_${metal.toFixed(2)}_${emNum}_${emInt.toFixed(2)}_${op.toFixed(2)}_${dbl ? 1 : 0}`;
    let m = matMap.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: colNum,
        roughness: rough,
        metalness: metal,
        emissive: emNum,
        emissiveIntensity: emInt,
        transparent: op < 0.999,
        opacity: op,
        depthWrite: op >= 0.9,
        side: dbl ? THREE.DoubleSide : THREE.FrontSide,
      });
      m.userData.pooled = true;
      matMap.set(key, m);
    }
    return m;
  };

  /**
   * High-craft seamless UV-mapped anime head texture (512×256).
   * Front face sits centered at x = 256 (u = 0.5), y = 132 (v ≈ 0.48),
   * facing cleanly along +Z with zero floating quad or edge clipping.
   */
  const getHeadTexture: CharacterRigAssetPool["getHeadTexture"] = (opts) => {
    const key = `${opts.skin}_${opts.eye}_${opts.brow ?? ""}_${opts.glasses ?? "none"}_${opts.beautyMark ? 1 : 0}_${opts.mask ?? "none"}_${opts.expression ?? "neutral"}`;
    const existing = headTexMap.get(key);
    if (existing) return existing;
    if (headTexMap.size >= 160) {
      const oldestKey = headTexMap.keys().next().value;
      if (oldestKey) {
        headTexMap.get(oldestKey)?.dispose();
        headTexMap.delete(oldestKey);
      }
    }

    const w = 512;
    const h = 256;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;

    if (opts.mask === "visor") {
      // Gothic Black Knight helmet texture with glowing crimson T-visor
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, w, h);
      // Helmet metallic sheen band
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#312e81");
      g.addColorStop(0.5, "#111827");
      g.addColorStop(1, "#09090b");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Silver brow ridge
      ctx.fillStyle = "#475569";
      ctx.fillRect(190, 108, 132, 10);
      // Glowing crimson T-visor
      ctx.fillStyle = "#ef4444";
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 14;
      ctx.fillRect(216, 124, 80, 10);
      ctx.fillRect(250, 124, 12, 42);
      ctx.shadowBlur = 0;
    } else if (opts.mask === "skull") {
      // Hassan's sculpted bone-white skull mask over obsidian hood
      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#e5e7eb";
      ctx.beginPath();
      ctx.ellipse(256, 132, 56, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cheekbone shading
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.ellipse(222, 152, 16, 10, -0.2, 0, Math.PI * 2);
      ctx.ellipse(290, 152, 16, 10, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Hollow eye sockets with glowing crimson pinpoints
      for (const sx of [234, 278]) {
        ctx.fillStyle = "#09090b";
        ctx.beginPath();
        ctx.ellipse(sx, 128, 13, 11, sx < 256 ? -0.18 : 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(sx, 128, 4.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Nasal cavity & carved teeth
      ctx.fillStyle = "#09090b";
      ctx.beginPath();
      ctx.moveTo(256, 138);
      ctx.lineTo(249, 154);
      ctx.lineTo(263, 154);
      ctx.closePath();
      ctx.fill();
      for (let tx = 236; tx <= 276; tx += 8) {
        ctx.fillRect(tx, 166, 3.5, 16);
      }
    } else {
      // Smooth anime skin base with subtle chin/neck warm gradient
      const skinGrad = ctx.createLinearGradient(0, 0, 0, h);
      skinGrad.addColorStop(0, shadeHex(opts.skin, -12));
      skinGrad.addColorStop(0.5, opts.skin);
      skinGrad.addColorStop(1, shadeHex(opts.skin, -26));
      ctx.fillStyle = skinGrad;
      ctx.fillRect(0, 0, w, h);

      // Soft warm cheek blush
      ctx.fillStyle = "rgba(244, 114, 148, 0.24)";
      ctx.beginPath();
      ctx.ellipse(216, 156, 16, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(296, 156, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      const browCol = opts.brow ?? shadeHex(opts.eye, -30);

      // Expressive Fate / Nendoroid-style anime eyes centered around x = 232 / 280, y = 136
      for (const side of [-1, 1]) {
        const ex = 256 + side * 28;
        const ey = 136;

        // Subtle soft eyelid shadow crease
        ctx.strokeStyle = shadeHex(opts.skin, -42);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey - 2, 16, Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();

        // Sclera (clean white rounded anime eye shape)
        ctx.fillStyle = "#fcfdff";
        ctx.beginPath();
        ctx.ellipse(ex, ey + 1, 13.5, 15.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Vertical gradient iris
        const irisGrad = ctx.createLinearGradient(ex, ey - 12, ex, ey + 14);
        irisGrad.addColorStop(0, shadeHex(opts.eye, -58));
        irisGrad.addColorStop(0.55, opts.eye);
        irisGrad.addColorStop(1, shadeHex(opts.eye, 58));
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ex, ey + 2, 10.5, 13.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Luminous lower crescent highlight inside iris
        ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
        ctx.beginPath();
        ctx.ellipse(ex, ey + 9, 6.2, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Deep pupil
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.ellipse(ex, ey + 2, 4.6, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Double crisp specular catchlights
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex - 4.0, ey - 4.5, 3.6, 0, Math.PI * 2);
        ctx.arc(ex + 4.2, ey + 5.8, 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Bold dark curved upper eyelash with subtle outer wing
        ctx.strokeStyle = "#18131a";
        ctx.lineWidth = 5.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        if (side < 0) {
          ctx.moveTo(ex - 15, ey - 1);
          ctx.quadraticCurveTo(ex - 2, ey - 16, ex + 13, ey - 8);
        } else {
          ctx.moveTo(ex - 13, ey - 8);
          ctx.quadraticCurveTo(ex + 2, ey - 16, ex + 15, ey - 1);
        }
        ctx.stroke();

        // Hair-matched expressive eyebrow
        ctx.strokeStyle = browCol;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        const tilt = opts.expression === "serious" ? 3.5 : -1.5;
        ctx.moveTo(ex - side * 12, ey - 22 + tilt);
        ctx.quadraticCurveTo(ex, ey - 27, ex + side * 12, ey - 21 - tilt * 0.4);
        ctx.stroke();
      }

      // Delicate anime nose shadow dot
      ctx.fillStyle = shadeHex(opts.skin, -45);
      ctx.beginPath();
      ctx.arc(256, 155, 2.0, 0, Math.PI * 2);
      ctx.fill();

      // Clean mouth expression
      ctx.strokeStyle = shadeHex(opts.skin, -85);
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (opts.expression === "serious") {
        ctx.moveTo(247, 171);
        ctx.quadraticCurveTo(256, 169, 265, 171);
      } else if (opts.expression === "smile") {
        ctx.moveTo(245, 169);
        ctx.quadraticCurveTo(256, 177, 267, 169);
      } else {
        ctx.moveTo(248, 170);
        ctx.quadraticCurveTo(256, 174, 264, 170);
      }
      ctx.stroke();

      if (opts.beautyMark) {
        ctx.fillStyle = "#1e1b22";
        ctx.beginPath();
        ctx.arc(285, 154, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (opts.glasses === "glasses") {
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(211, 121, 34, 26, 6);
        ctx.roundRect(267, 121, 34, 26, 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(245, 132);
        ctx.lineTo(267, 132);
        ctx.stroke();
      } else if (opts.glasses === "sunglasses") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
        ctx.beginPath();
        ctx.roundRect(211, 123, 35, 22, 6);
        ctx.roundRect(266, 123, 35, 22, 6);
        ctx.fill();
        ctx.fillRect(246, 130, 20, 4);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    headTexMap.set(key, tex);
    return tex;
  };

  const createOverheadTexture = (params: OverheadBadgeParams): THREE.CanvasTexture => {
    const cacheKey = `${params.topLabel ?? ""}|${params.topColor ?? ""}|${params.hp ?? ""}|${params.hpMax ?? ""}|${params.shield ?? ""}`;
    const existing = overheadTexCache.get(cacheKey);
    if (existing) return existing;

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 80;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 256, 80);

    let barY = 44;
    if (typeof params.hp === "number" && typeof params.hpMax === "number" && params.hpMax > 0) {
      const pct = Math.max(0, Math.min(1, params.hp / params.hpMax));
      ctx.fillStyle = "rgba(9, 13, 22, 0.88)";
      ctx.beginPath();
      ctx.roundRect(62, 46, 132, 16, 5);
      ctx.fill();
      ctx.fillStyle = pct > 0.5 ? "#22c55e" : pct > 0.25 ? "#f59e0b" : "#ef4444";
      ctx.beginPath();
      ctx.roundRect(65, 49, Math.max(2, Math.round(126 * pct)), 10, 3);
      ctx.fill();
      if (params.shield && params.shield > 0) {
        const sp = Math.min(1, params.shield / params.hpMax);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(65, 49, Math.round(126 * sp), 4);
      }
      barY = 26;
    }

    if (params.topLabel) {
      ctx.font = "bold 21px sans-serif";
      const metrics = ctx.measureText(params.topLabel);
      const pillW = Math.min(248, Math.max(76, metrics.width + 24));
      const pillX = (256 - pillW) / 2;
      ctx.fillStyle = "rgba(9, 13, 22, 0.82)";
      ctx.beginPath();
      ctx.roundRect(pillX, barY - 16, pillW, 30, 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = params.topColor ?? "#f8fafc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(params.topLabel, 128, barY - 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.anisotropy = 1;
    tex.userData.pooled = true;
    if (overheadTexCache.size >= 120) {
      const oldestKey = overheadTexCache.keys().next().value;
      if (oldestKey !== undefined) {
        overheadTexCache.get(oldestKey)?.dispose();
        overheadTexCache.delete(oldestKey);
      }
    }
    overheadTexCache.set(cacheKey, tex);
    return tex;
  };

  return {
    geo,
    hitProxyMat,
    shadowDiscMat,
    getMat,
    getHeadTexture,
    createOverheadTexture,
    dispose: () => {
      Object.values(geo).forEach((g) => g.dispose());
      hitProxyMat.dispose();
      shadowDiscMat.dispose();
      matMap.forEach((m) => m.dispose());
      matMap.clear();
      headTexMap.forEach((t) => t.dispose());
      headTexMap.clear();
      overheadTexCache.forEach((t) => t.dispose());
      overheadTexCache.clear();
    },
  };
}

function buildSkeletonBase(
  pool: CharacterRigAssetPool,
  opts: {
    scale: number;
    skinColor: string | number;
    torsoColor: string | number;
    waistColor?: string | number;
    armColor: string | number;
    cuffColor?: string | number;
    legColor: string | number;
    shoeColor: string | number;
    ringColor: number;
    headOpts?: HeadTextureOpts;
    opacity?: number;
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
  },
): CharacterRigBones {
  const root = new THREE.Group();
  root.scale.setScalar(opts.scale);

  const shadowDisc = new THREE.Mesh(pool.geo.shadowDisc, pool.shadowDiscMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const groundRing = new THREE.Mesh(
    pool.geo.groundRing,
    new THREE.MeshBasicMaterial({
      color: opts.ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.032;
  root.add(groundRing);

  const hitProxy = new THREE.Mesh(pool.geo.hitCylinder, pool.hitProxyMat);
  hitProxy.position.y = 0.92;
  root.add(hitProxy);

  const op = opts.opacity ?? 1;
  const rough = opts.roughness ?? 0.62;
  const metal = opts.metalness ?? 0.08;
  const em = opts.emissive;
  const emInt = opts.emissiveIntensity ?? 0;

  const skinMat = pool.getMat(opts.skinColor, { roughness: 0.6, metalness: 0.02, opacity: op, emissive: em, emissiveIntensity: emInt * 0.35 });
  const torsoMat = pool.getMat(opts.torsoColor, { roughness: rough, metalness: metal, opacity: op, emissive: em, emissiveIntensity: emInt });
  const waistMat = pool.getMat(opts.waistColor ?? opts.torsoColor, { roughness: rough, metalness: metal, opacity: op });
  const armMat = pool.getMat(opts.armColor, { roughness: rough, metalness: metal, opacity: op, emissive: em, emissiveIntensity: emInt });
  const cuffMat = pool.getMat(opts.cuffColor ?? opts.torsoColor, { roughness: 0.52, metalness: 0.16, opacity: op });
  const legMat = pool.getMat(opts.legColor, { roughness: 0.72, metalness: 0.05, opacity: op, emissive: em, emissiveIntensity: emInt * 0.5 });
  const shoeMat = pool.getMat(opts.shoeColor, { roughness: 0.48, metalness: 0.15, opacity: op });
  const soleMat = pool.getMat(0x0f172a, { roughness: 0.85, metalness: 0.05, opacity: op });

  const hips = new THREE.Group();
  hips.position.y = 0.62;
  root.add(hips);

  const torso = new THREE.Group();
  torso.position.y = 0.14;
  hips.add(torso);

  // Sculpted lower waist + upper chest
  const waistMesh = new THREE.Mesh(pool.geo.waist, waistMat);
  waistMesh.position.y = 0.06;
  waistMesh.castShadow = true;
  torso.add(waistMesh);

  const torsoMesh = new THREE.Mesh(pool.geo.torso, torsoMat);
  torsoMesh.position.y = 0.24;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Neck cylinder
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.09, 10), skinMat);
  neck.position.y = 0.41;
  torso.add(neck);

  // Seamless UV-mapped anime head
  const head = new THREE.Group();
  head.position.y = 0.45;
  torso.add(head);

  const headMat = opts.headOpts
    ? new THREE.MeshStandardMaterial({
        map: pool.getHeadTexture(opts.headOpts),
        roughness: opts.headOpts.mask === "visor" ? 0.35 : 0.62,
        metalness: opts.headOpts.mask === "visor" ? 0.65 : 0.02,
        transparent: op < 0.999,
        opacity: op,
      })
    : skinMat;

  const headMesh = new THREE.Mesh(pool.geo.head, headMat);
  headMesh.position.y = 0.14;
  headMesh.castShadow = true;
  head.add(headMesh);

  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.205, 0.34, 0);
    const upper = new THREE.Mesh(pool.geo.upperArm, armMat);
    upper.position.y = -0.10;
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.20;
    const foreMesh = new THREE.Mesh(pool.geo.forearm, armMat);
    foreMesh.position.y = -0.095;
    foreMesh.castShadow = true;
    forearm.add(foreMesh);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.045, 0.045, 8), cuffMat);
    cuff.position.y = -0.17;
    forearm.add(cuff);

    const hand = new THREE.Mesh(pool.geo.hand, skinMat);
    hand.position.y = -0.21;
    forearm.add(hand);

    arm.add(forearm);
    torso.add(arm);
    return { arm, forearm };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const buildLeg = (side: -1 | 1) => {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.088, 0.0, 0);
    const thighMesh = new THREE.Mesh(pool.geo.thigh, legMat);
    thighMesh.position.y = -0.14;
    thighMesh.castShadow = true;
    thigh.add(thighMesh);

    const shin = new THREE.Group();
    shin.position.y = -0.28;
    const shinMesh = new THREE.Mesh(pool.geo.shin, legMat);
    shinMesh.position.y = -0.14;
    shinMesh.castShadow = true;
    shin.add(shinMesh);

    const foot = new THREE.Mesh(pool.geo.foot, shoeMat);
    foot.position.set(0, -0.285, 0.035);
    foot.castShadow = true;
    shin.add(foot);

    const sole = new THREE.Mesh(pool.geo.sole, soleMat);
    sole.position.set(0, -0.315, 0.035);
    shin.add(sole);

    thigh.add(shin);
    hips.add(thigh);
    return { thigh, shin };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const overheadSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ transparent: true, depthTest: false }),
  );
  overheadSprite.scale.set(1.9, 0.6, 1);
  overheadSprite.position.y = 2.08;
  overheadSprite.renderOrder = 15;
  root.add(overheadSprite);

  return {
    root,
    hips,
    torso,
    head,
    armL: leftArm.arm,
    armR: rightArm.arm,
    forearmL: leftArm.forearm,
    forearmR: rightArm.forearm,
    thighL: leftLeg.thigh,
    thighR: rightLeg.thigh,
    shinL: leftLeg.shin,
    shinR: rightLeg.shin,
    hitProxy,
    overheadSprite,
    groundRing,
    shadowDisc,
  };
}

/**
 * Volumetric multi-strand 3D anime hair inspired by Fate/Nendoroid silhouettes:
 * full sculpted crown + 5 feathered front bangs + twin cheek-framing side locks + style-specific back locks.
 */
function attachHair3D(
  head: THREE.Group,
  pool: CharacterRigAssetPool,
  style: string,
  color: string,
  opts?: { opacity?: number; ahoge?: boolean },
) {
  const opacity = opts?.opacity ?? 1;
  const hairMat = pool.getMat(color, { roughness: 0.54, metalness: 0.08, opacity });

  // Sculpted upper/back crown cap
  const cap = new THREE.Mesh(pool.geo.hairCap, hairMat);
  cap.position.set(0, 0.165, -0.014);
  cap.scale.set(1.03, 1.0, 1.01);
  cap.castShadow = true;
  head.add(cap);

  // Back fullness wrap so rear view looks complete
  const backShell = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.20, 0.14),
    hairMat,
  );
  backShell.position.set(0, 0.14, -0.13);
  backShell.castShadow = true;
  head.add(backShell);

  // 5 feathered front bang strands across the forehead (angled cleanly above the eyes)
  const bangAngles = [-0.28, -0.14, 0, 0.14, 0.28];
  bangAngles.forEach((zRot, idx) => {
    const strand = new THREE.Mesh(pool.geo.bangStrand, hairMat);
    const x = -0.11 + idx * 0.055;
    strand.position.set(x, 0.215, 0.168 - Math.abs(x) * 0.26);
    strand.rotation.x = Math.PI + 0.18;
    strand.rotation.z = zRot;
    strand.scale.set(0.85, idx === 2 ? 0.92 : 1.04, 0.55);
    head.add(strand);
  });

  // Twin cheek-framing side locks (signature anime silhouette)
  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(pool.geo.sideLock, hairMat);
    lock.position.set(side * 0.185, 0.075, 0.065);
    lock.rotation.x = Math.PI - 0.10;
    lock.rotation.z = side * 0.10;
    head.add(lock);
  }

  if (style === "hime_long" || style === "wavy_shoulder" || style === "layered_bob" || style === "curtain_bangs") {
    const h = style === "hime_long" ? 0.42 : 0.26;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.36, h, 0.12), hairMat);
    back.position.set(0, 0.08 - h * 0.30, -0.16);
    back.castShadow = true;
    head.add(back);
  } else if (style === "twin_tails") {
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 7), hairMat);
      tail.position.set(side * 0.23, 0.04, -0.10);
      tail.rotation.z = side * 0.32;
      tail.rotation.x = Math.PI + 0.12;
      head.add(tail);
    }
  } else if (style === "high_ponytail" || style === "bun_hairpin" || style === "half_up") {
    if (style === "bun_hairpin") {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), hairMat);
      bun.position.set(0, 0.22, -0.22);
      head.add(bun);
    } else {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.34, 8), hairMat);
      tail.position.set(0, 0.12, -0.24);
      tail.rotation.x = Math.PI * 0.80;
      head.add(tail);
    }
  } else if (style === "braids") {
    for (const side of [-1, 1]) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.34, 6), hairMat);
      braid.position.set(side * 0.17, -0.02, 0.06);
      head.add(braid);
    }
  } else if (style === "messy_spiky") {
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.17, 5), hairMat);
      spike.position.set(i * 0.075, 0.33, -0.01 + Math.abs(i) * -0.03);
      spike.rotation.z = -i * 0.34;
      spike.rotation.x = -0.12;
      head.add(spike);
    }
  }

  if (opts?.ahoge) {
    const ahoge = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.16, 5), hairMat);
    ahoge.position.set(0.02, 0.39, 0.04);
    ahoge.rotation.z = -0.35;
    ahoge.rotation.x = 0.28;
    head.add(ahoge);
  }
}

function attachHat3D(
  head: THREE.Group,
  pool: CharacterRigAssetPool,
  hatStyle: string,
  color: string,
) {
  if (hatStyle === "none") return;
  const mat = pool.getMat(color, { roughness: 0.7, metalness: 0.06 });
  if (hatStyle === "fedora") {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.025, 16), mat);
    brim.position.set(0, 0.29, 0);
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.13, 14), mat);
    crown.position.set(0, 0.355, 0);
    head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.192, 0.03, 14), pool.getMat(0x1e293b));
    band.position.set(0, 0.31, 0);
    head.add(band);
  } else if (hatStyle === "beret") {
    const beret = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), mat);
    beret.scale.set(1.12, 0.40, 1.05);
    beret.position.set(0.04, 0.30, -0.02);
    beret.rotation.z = -0.18;
    head.add(beret);
  } else if (hatStyle === "newsboy_cap" || hatStyle === "knit_beanie") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.218, 14, 10), mat);
    cap.scale.set(1.0, 0.56, 1.02);
    cap.position.set(0, 0.29, 0);
    head.add(cap);
    if (hatStyle === "newsboy_cap") {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.11), mat);
      visor.position.set(0, 0.255, 0.205);
      head.add(visor);
    }
  } else if (hatStyle === "headphones") {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.022, 8, 18, Math.PI), mat);
    band.position.set(0, 0.16, 0);
    head.add(band);
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.055, 12), mat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * 0.215, 0.14, 0);
      head.add(cup);
    }
  } else if (hatStyle === "hair_ribbon") {
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.08, 0.055), mat);
    bow.position.set(0, 0.32, -0.10);
    head.add(bow);
  }
}

/**
 * Builds an articulated 1:5.0 stylized PBR 3D rig for BOTH Civilian NPCs and Disguised Masters.
 * STRICTLY uses only CitizenVisualProfile so Masters and NPCs are visually indistinguishable.
 */
export function createCivilianRig3D(
  profile: CitizenVisualProfile,
  ringColor: number,
  pool: CharacterRigAssetPool,
): CharacterRigBones {
  const bones = buildSkeletonBase(pool, {
    scale: 1.0,
    skinColor: profile.skinColor,
    torsoColor: profile.coatColor,
    waistColor: profile.outfitStyle === "sailor_uniform" ? 0xf8fafc : profile.coatColor,
    armColor: profile.coatColor,
    cuffColor: profile.trimColor,
    legColor: profile.trouserColor,
    shoeColor: 0x1e293b,
    ringColor,
    headOpts: {
      skin: profile.skinColor,
      eye: profile.eyeColor,
      brow: profile.hairColor,
      glasses:
        profile.accessory === "anime_glasses"
          ? "glasses"
          : profile.accessory === "sunglasses"
            ? "sunglasses"
            : "none",
    },
    roughness: 0.72,
    metalness: 0.04,
  });

  const trimMat = pool.getMat(profile.trimColor, { roughness: 0.65, metalness: 0.08 });
  const whiteMat = pool.getMat(0xf8fafc, { roughness: 0.72, metalness: 0.02 });
  const buckleMat = pool.getMat(0xd4af37, { roughness: 0.32, metalness: 0.82 });

  // Waist belt + metallic buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.045, 0.18), pool.getMat(0x1e293b, { roughness: 0.55 }));
  belt.position.set(0, 0.06, 0);
  bones.torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.052, 0.03), buckleMat);
  buckle.position.set(0, 0.06, 0.095);
  bones.torso.add(buckle);

  // Outfit-specific multi-part detailing across all 14 styles
  if (profile.outfitStyle === "tailored_blazer" || profile.outfitStyle === "gakuran_jacket") {
    const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, 0.205), whiteMat);
    shirtV.position.set(0, 0.28, 0.01);
    bones.torso.add(shirtV);
    const tie = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.20, 0.025),
      profile.outfitStyle === "gakuran_jacket" ? buckleMat : trimMat,
    );
    tie.position.set(0, 0.23, 0.115);
    bones.torso.add(tie);
  } else if (profile.outfitStyle === "trench_coat" || profile.outfitStyle === "lab_coat") {
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.04), trimMat);
      lapel.position.set(s * 0.075, 0.27, 0.095);
      lapel.rotation.z = -s * 0.16;
      bones.torso.add(lapel);
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8), buckleMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(s * 0.05, 0.16, 0.105);
      bones.torso.add(btn);
    }
  } else if (profile.outfitStyle === "sailor_uniform" || profile.outfitStyle === "pleated_cardigan") {
    const sailorCollar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.23), pool.getMat(0x1e3a8a, { roughness: 0.68 }));
    sailorCollar.position.set(0, 0.36, -0.01);
    bones.torso.add(sailorCollar);
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.03), pool.getMat(0xdc2626));
    bow.position.set(0, 0.28, 0.112);
    bones.torso.add(bow);
  } else if (profile.outfitStyle === "streetwear_hoodie") {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.05, 8, 14), trimMat);
    hood.rotation.x = Math.PI / 2 + 0.3;
    hood.position.set(0, 0.38, -0.08);
    bones.torso.add(hood);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.03), trimMat);
    pocket.position.set(0, 0.14, 0.10);
    bones.torso.add(pocket);
  } else if (profile.outfitStyle === "kimono_yukata") {
    const obi = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.11, 0.21), trimMat);
    obi.position.set(0, 0.08, 0);
    bones.torso.add(obi);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), trimMat);
    knot.position.set(0, 0.10, -0.14);
    bones.torso.add(knot);
  } else {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.21), trimMat);
    collar.position.set(0, 0.35, 0.005);
    bones.torso.add(collar);
  }

  // Long coats / pleated skirts
  const hasLongHem =
    profile.outfitStyle === "trench_coat" ||
    profile.outfitStyle === "lab_coat" ||
    profile.outfitStyle === "turtleneck_coat" ||
    profile.outfitStyle === "sailor_uniform" ||
    profile.outfitStyle === "pleated_cardigan" ||
    profile.outfitStyle === "kimono_yukata";
  if (hasLongHem) {
    const skirtPivot = new THREE.Group();
    skirtPivot.position.y = 0.06;
    const hem = new THREE.Mesh(
      pool.geo.skirtCone,
      pool.getMat(profile.coatColor, { roughness: 0.72, metalness: 0.04 }),
    );
    hem.position.y = -0.14;
    hem.castShadow = true;
    skirtPivot.add(hem);
    const hemTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.265, 0.035, 14), trimMat);
    hemTrim.position.y = -0.28;
    skirtPivot.add(hemTrim);
    bones.hips.add(skirtPivot);
    bones.skirt = skirtPivot;
  }

  if (profile.hasApron && profile.apronColor) {
    const apMat = pool.getMat(profile.apronColor, { roughness: 0.85, metalness: 0.0 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.225), apMat);
    apron.position.set(0, 0.08, 0.015);
    bones.torso.add(apron);
    const apPocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.03), trimMat);
    apPocket.position.set(0, 0.04, 0.13);
    bones.torso.add(apPocket);
  }

  attachHair3D(bones.head, pool, profile.hairStyle, profile.hairColor);
  attachHat3D(bones.head, pool, profile.hatStyle, profile.hatColor);

  // Detailed accessories
  if (profile.accessory === "knit_scarf") {
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.045, 8, 16),
      pool.getMat(profile.trimColor, { roughness: 0.88 }),
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.40, 0);
    bones.torso.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.03), pool.getMat(profile.trimColor, { roughness: 0.88 }));
    tail.position.set(0.07, 0.26, 0.125);
    bones.torso.add(tail);
  } else if (profile.accessory === "crossbody_bag" || profile.accessory === "camera_strap") {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.40, 0.23), pool.getMat(0x3f2e21, { roughness: 0.7 }));
    strap.rotation.z = 0.55;
    strap.position.set(0, 0.18, 0);
    bones.torso.add(strap);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), pool.getMat(0x78350f, { roughness: 0.62 }));
    bag.position.set(-0.15, 0.04, 0.05);
    bones.torso.add(bag);
  } else if (profile.accessory === "leather_briefcase") {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.06), pool.getMat(0x451a03, { roughness: 0.52, metalness: 0.14 }));
    bag.position.set(0.04, -0.22, 0.0);
    bones.forearmR.add(bag);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.07), buckleMat);
    clasp.position.set(0.04, -0.15, 0);
    bones.forearmR.add(clasp);
  } else if (profile.accessory === "folded_umbrella") {
    const umb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.52, 6), pool.getMat(0x1e293b, { roughness: 0.55 }));
    umb.position.set(0.04, -0.18, 0.04);
    umb.rotation.x = 0.4;
    bones.forearmR.add(umb);
  }

  return bones;
}

/**
 * Builds high-detail bespoke 3D rigs for all 8 Servants across HIDDEN, CLASS, and REVEALED states.
 */
export function createServantRig3D(
  params: {
    servantId?: string;
    servantClass?: ServantClass;
    visualState: ServantVisualState;
    toggles?: ServantVisualToggles;
    ringColor: number;
  },
  pool: CharacterRigAssetPool,
): CharacterRigBones {
  const spiritOp = params.toggles?.spiritForm ? 0.52 : 1;

  if (params.visualState === "HIDDEN") {
    const bones = buildSkeletonBase(pool, {
      scale: 1.0,
      skinColor: 0x0b1120,
      torsoColor: 0x111827,
      armColor: 0x111827,
      legColor: 0x0b1120,
      shoeColor: 0x090d16,
      ringColor: params.ringColor,
      opacity: Math.min(spiritOp, 0.85),
      emissive: 0x4f46e5,
      emissiveIntensity: 0.45,
    });
    const mist = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.65, 12, 1, true),
      pool.getMat(0x4f46e5, { opacity: 0.25, emissive: 0x6366f1, emissiveIntensity: 0.6, doubleSide: true }),
    );
    mist.position.y = 0.32;
    bones.root.add(mist);
    return bones;
  }

  if (params.visualState === "CLASS") {
    const bones = buildSkeletonBase(pool, {
      scale: 1.03,
      skinColor: 0x1e293b,
      torsoColor: 0x1e293b,
      armColor: 0x334155,
      legColor: 0x0f172a,
      shoeColor: 0x0f172a,
      ringColor: params.ringColor,
      opacity: spiritOp,
      emissive: params.ringColor,
      emissiveIntensity: 0.35,
    });
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.34, 8),
      pool.getMat(0x1e293b, { emissive: params.ringColor, emissiveIntensity: 0.25, opacity: spiritOp }),
    );
    hood.position.set(0, 0.24, -0.02);
    bones.head.add(hood);

    const wR = new THREE.Group();
    wR.position.set(0, -0.20, 0.08);
    const classWeaponMat = pool.getMat(params.ringColor, { emissive: params.ringColor, emissiveIntensity: 0.85, opacity: spiritOp });
    if (params.servantClass === "LANCER") {
      const spear = new THREE.Mesh(pool.geo.spearShaft, classWeaponMat);
      spear.rotation.x = 0.35;
      wR.add(spear);
    } else if (params.servantClass === "CASTER") {
      const staff = new THREE.Mesh(pool.geo.spearShaft, classWeaponMat);
      staff.scale.set(1, 0.85, 1);
      wR.add(staff);
    } else if (params.servantClass === "ASSASSIN") {
      const dirk = new THREE.Mesh(pool.geo.bladeShort, classWeaponMat);
      wR.add(dirk);
    } else {
      const blade = new THREE.Mesh(pool.geo.bladeLong, classWeaponMat);
      blade.position.y = 0.35;
      wR.add(blade);
    }
    bones.forearmR.add(wR);
    bones.weaponR = wR;
    return bones;
  }

  // REVEALED — High-Detail Bespoke 3D Builds for all 8 Set-01 Servants
  const sId = (params.servantId ?? "artoria") as Set01ServantId;
  const prof = SERVANT_SPRITE_PROFILES[sId] ?? SERVANT_SPRITE_PROFILES.artoria;
  const scale = RIG_SCALE_BY_SERVANT[sId] ?? 1.0;

  const isGilArmor = sId === "gilgamesh" && Boolean(params.toggles?.goldenArmor);
  const bones = buildSkeletonBase(pool, {
    scale,
    skinColor: prof.skinColor,
    torsoColor: isGilArmor ? 0xeab308 : prof.primaryColor,
    waistColor: sId === "artoria" ? 0x1e3a8a : sId === "bb" ? 0x0f172a : prof.secondaryColor,
    armColor: isGilArmor ? 0xfacc15 : prof.primaryColor,
    cuffColor: sId === "artoria" ? 0xcbd5e1 : sId === "gilgamesh" ? 0xfacc15 : prof.accentColor,
    legColor: sId === "artoria" ? 0xe2e8f0 : prof.secondaryColor,
    shoeColor: sId === "artoria" ? 0x94a3b8 : 0x0f172a,
    ringColor: params.ringColor,
    headOpts: {
      skin: prof.skinColor,
      eye: prof.eyeColor,
      brow: prof.hairColor,
      beautyMark: sId === "diarmuid",
      mask: sId === "hassan" ? "skull" : sId === "lancelot" ? "visor" : "none",
      expression: sId === "bb" ? "smile" : sId === "artoria" || sId === "gilgamesh" ? "serious" : "neutral",
    },
    opacity: spiritOp,
    roughness: sId === "artoria" || sId === "gilgamesh" || sId === "lancelot" ? 0.34 : 0.62,
    metalness: sId === "artoria" || sId === "gilgamesh" || sId === "lancelot" ? 0.68 : 0.14,
    emissive: sId === "lancelot" ? 0x7f1d1d : undefined,
    emissiveIntensity: sId === "lancelot" ? 0.35 : 0,
  });

  const fxAnchor = new THREE.Group();
  fxAnchor.position.set(0, 0.28, 0);
  bones.torso.add(fxAnchor);
  bones.fxAnchor = fxAnchor;

  if (sId === "artoria") {
    const silverMat = pool.getMat(0xe2e8f0, { metalness: 0.85, roughness: 0.24, opacity: spiritOp });
    const blueMat = pool.getMat(0x1d4ed8, { roughness: 0.55, opacity: spiritOp });
    const goldMat = pool.getMat(0xfacc15, { metalness: 0.85, roughness: 0.25, opacity: spiritOp });
    const whiteMat = pool.getMat(0xf8fafc, { roughness: 0.65, opacity: spiritOp });

    attachHair3D(bones.head, pool, "bun_hairpin", prof.hairColor, { opacity: spiritOp, ahoge: true });
    // Royal-blue ribbon behind hair bun
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.04), blueMat);
    rib.position.set(0, 0.22, -0.17);
    bones.head.add(rib);

    // Sculpted silver chestplate cuirass with gold trim
    const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.225), silverMat);
    cuirass.position.set(0, 0.25, 0.01);
    bones.torso.add(cuirass);
    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.235), goldMat);
    goldTrim.position.set(0, 0.36, 0.01);
    bones.torso.add(goldTrim);

    // Flared white & royal-blue layered armored dress + 4 hinged silver hip tasset plates!
    const skirtPivot = new THREE.Group();
    skirtPivot.position.y = 0.08;
    const whiteDress = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.36, 0.52, 16), whiteMat);
    whiteDress.position.y = -0.24;
    whiteDress.castShadow = true;
    skirtPivot.add(whiteDress);
    // Front & back royal-blue tabards with gold border
    for (const tz of [-1, 1]) {
      const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.03), blueMat);
      tabard.position.set(0, -0.23, tz * 0.24);
      tabard.rotation.x = -tz * 0.34;
      skirtPivot.add(tabard);
    }
    const dressHem = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.37, 0.04, 16), goldMat);
    dressHem.position.y = -0.49;
    skirtPivot.add(dressHem);

    // 4 segmented silver hip tasset armor plates (matching Saber reference!)
    for (const sx of [-1, 1]) {
      for (let tier = 0; tier < 2; tier++) {
        const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.20, 0.22), silverMat);
        tasset.position.set(sx * (0.20 + tier * 0.065), -0.14 - tier * 0.18, 0);
        tasset.rotation.z = sx * 0.36;
        skirtPivot.add(tasset);
      }
    }
    bones.hips.add(skirtPivot);
    bones.skirt = skirtPivot;

    // Ornate Excalibur (or translucent cyan Invisible Air sheath + wind aura)
    const wR = new THREE.Group();
    wR.position.set(0.02, -0.20, 0.10);
    wR.rotation.x = Math.PI * 0.36;
    if (params.toggles?.invisibleAir) {
      const windBlade = new THREE.Mesh(
        pool.geo.bladeLong,
        pool.getMat(0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 1.35, opacity: 0.44 }),
      );
      windBlade.position.y = 0.46;
      wR.add(windBlade);
      const auraRing = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.58, 24),
        pool.getMat(0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 1.0, opacity: 0.4, doubleSide: true }),
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = 0.06;
      bones.root.add(auraRing);
    } else {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), blueMat);
      grip.position.y = -0.06;
      wR.add(grip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.065), goldMat);
      guard.position.y = 0.06;
      wR.add(guard);
      const blade = new THREE.Mesh(pool.geo.bladeLong, silverMat);
      blade.position.y = 0.55;
      wR.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), silverMat);
      tip.position.y = 1.09;
      wR.add(tip);
    }
    bones.forearmR.add(wR);
    bones.weaponR = wR;
  } else if (sId === "gilgamesh") {
    const goldMat = pool.getMat(0xfacc15, { metalness: 0.88, roughness: 0.22, opacity: spiritOp });
    const crimsonMat = pool.getMat(0x991b1b, { roughness: 0.62, opacity: spiritOp });
    attachHair3D(bones.head, pool, "messy_spiky", prof.hairColor, { opacity: spiritOp });

    // Layered spiked gold pauldrons & embossed cuirass
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), goldMat);
      pauldron.position.set(sx * 0.23, 0.35, 0);
      pauldron.rotation.z = -sx * 0.25;
      bones.torso.add(pauldron);
    }
    const waistDrape = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.22), crimsonMat);
    waistDrape.position.y = -0.10;
    bones.hips.add(waistDrape);

    // 6 radiant golden Gate of Babylon portals fanned in a semicircle behind torso
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const a = Math.PI * 0.15 + t * Math.PI * 0.70;
      const px = Math.cos(a) * 0.62;
      const py = 0.08 + Math.sin(a) * 0.44;
      const portal = new THREE.Mesh(
        new THREE.RingGeometry(0.085, 0.145, 16),
        pool.getMat(0xfde047, { emissive: 0xeab308, emissiveIntensity: 1.65, doubleSide: true, opacity: spiritOp }),
      );
      portal.position.set(px, py, -0.30);
      fxAnchor.add(portal);
      const sword = new THREE.Mesh(pool.geo.bladeShort, goldMat);
      sword.position.set(px, py, -0.14);
      sword.rotation.x = Math.PI / 2;
      fxAnchor.add(sword);
    }
  } else if (sId === "diarmuid") {
    const steelMat = pool.getMat(0xcbd5e1, { metalness: 0.85, roughness: 0.28, opacity: spiritOp });
    attachHair3D(bones.head, pool, "side_swept", prof.hairColor, { opacity: spiritOp });

    // Asymmetrical shoulder guard & cross-strap
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.22), steelMat);
    shoulder.position.set(-0.22, 0.35, 0);
    shoulder.rotation.z = 0.28;
    bones.torso.add(shoulder);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.21), pool.getMat(0x0f766e, { opacity: spiritOp }));
    strap.rotation.z = 0.55;
    strap.position.set(0, 0.22, 0);
    bones.torso.add(strap);

    // Gae Dearg (crimson long spear) & Gae Buidhe (golden shorter spear)
    const wR = new THREE.Group();
    const shaftR = new THREE.Mesh(pool.geo.spearShaft, pool.getMat(0x7f1d1d, { opacity: spiritOp }));
    shaftR.position.set(0, -0.10, 0.12);
    shaftR.rotation.x = 0.55;
    wR.add(shaftR);
    const tipR = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), pool.getMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.9, opacity: spiritOp }));
    tipR.position.set(0, 0.34, 0.62);
    tipR.rotation.x = 0.55;
    wR.add(tipR);
    bones.forearmR.add(wR);
    bones.weaponR = wR;

    const wL = new THREE.Group();
    const shaftL = new THREE.Mesh(pool.geo.spearShaft, pool.getMat(0x92400e, { opacity: spiritOp }));
    shaftL.scale.set(1, 0.78, 1);
    shaftL.position.set(0, -0.10, 0.08);
    shaftL.rotation.x = 0.35;
    wL.add(shaftL);
    const tipL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), pool.getMat(0xfacc15, { emissive: 0xd97706, emissiveIntensity: 0.8, opacity: spiritOp }));
    tipL.position.set(0, 0.38, 0.34);
    tipL.rotation.x = 0.35;
    wL.add(tipL);
    bones.forearmL.add(wL);
    bones.weaponL = wL;
  } else if (sId === "iskandar") {
    const bronzeMat = pool.getMat(0xd97706, { metalness: 0.82, roughness: 0.30, opacity: spiritOp });
    const crimsonMat = pool.getMat(0x991b1b, { roughness: 0.76, opacity: spiritOp });
    attachHair3D(bones.head, pool, "messy_spiky", prof.hairColor, { opacity: spiritOp });
    // Sculpted 3D beard
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.12), pool.getMat(prof.hairColor, { roughness: 0.7 }));
    beard.position.set(0, 0.01, 0.14);
    bones.head.add(beard);
    // Bronze cuirass + shoulder clasps + pteruges battle skirt
    const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.23), bronzeMat);
    cuirass.position.set(0, 0.24, 0.01);
    bones.torso.add(cuirass);
    const pteruges = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.26, 10), pool.getMat(0x78350f, { opacity: spiritOp }));
    pteruges.position.y = -0.10;
    bones.hips.add(pteruges);

    const capePivot = new THREE.Group();
    capePivot.position.set(0, 0.38, -0.12);
    const cape = new THREE.Mesh(pool.geo.capePlane, crimsonMat);
    cape.position.y = -0.38;
    cape.scale.set(1.38, 1.24, 1);
    capePivot.add(cape);
    bones.torso.add(capePivot);
    bones.cape = capePivot;

    const wR = new THREE.Group();
    const spatha = new THREE.Mesh(pool.geo.bladeLong, bronzeMat);
    spatha.scale.set(1.35, 0.82, 1);
    spatha.position.set(0, 0.22, 0.10);
    spatha.rotation.x = Math.PI * 0.35;
    wR.add(spatha);
    bones.forearmR.add(wR);
    bones.weaponR = wR;

    // Orbiting bronze Gordius Wheel crest
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 8, 18), pool.getMat(0xfde047, { emissive: 0xa855f7, emissiveIntensity: 0.9 }));
    wheel.position.set(-0.42, 0.12, -0.18);
    fxAnchor.add(wheel);
  } else if (sId === "gilles") {
    attachHair3D(bones.head, pool, "short_crop", prof.hairColor, { opacity: spiritOp });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.18, 10, 1, true), pool.getMat(0x1e1b4b, { doubleSide: true, opacity: spiritOp }));
    collar.position.set(0, 0.42, -0.02);
    bones.torso.add(collar);
    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.62, 0.22), pool.getMat(0xd4af37, { metalness: 0.65, opacity: spiritOp }));
    stole.position.set(0, 0.08, 0.01);
    bones.torso.add(stole);
    const robePivot = new THREE.Group();
    robePivot.position.y = 0.08;
    const robe = new THREE.Mesh(pool.geo.skirtCone, pool.getMat(0x312e81, { roughness: 0.78, opacity: spiritOp }));
    robe.scale.set(1.22, 1.56, 1.22);
    robe.position.y = -0.22;
    robePivot.add(robe);
    bones.hips.add(robePivot);
    bones.skirt = robePivot;

    // Open floating Prelati's Spellbook with violet rune ring
    const bookGroup = new THREE.Group();
    bookGroup.position.set(0.42, 0.16, 0.20);
    const pageMat = pool.getMat(0xfef3c7, { emissive: 0xa855f7, emissiveIntensity: 0.55 });
    const coverMat = pool.getMat(0x3b0764, { roughness: 0.5 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.02), pageMat);
    pL.rotation.y = 0.35;
    pL.position.x = -0.07;
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.02), pageMat);
    pR.rotation.y = -0.35;
    pR.position.x = 0.07;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.05), coverMat);
    bookGroup.add(pL, pR, spine);
    fxAnchor.add(bookGroup);
  } else if (sId === "hassan") {
    const blackMat = pool.getMat(0x09090b, { roughness: 0.85, opacity: spiritOp });
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.7), blackMat);
    hood.position.set(0, 0.17, -0.04);
    bones.head.add(hood);
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 0.38, -0.10);
    const cloak = new THREE.Mesh(pool.geo.capePlane, blackMat);
    cloak.position.y = -0.38;
    capePivot.add(cloak);
    bones.torso.add(capePivot);
    bones.cape = capePivot;

    for (const [side, fore] of [[-1, bones.forearmL], [1, bones.forearmR]] as const) {
      const wg = new THREE.Group();
      const dirk = new THREE.Mesh(pool.geo.bladeShort, pool.getMat(0xe2e8f0, { metalness: 0.92, roughness: 0.18, opacity: spiritOp }));
      dirk.position.set(0, -0.18, 0.12);
      dirk.rotation.x = Math.PI * 0.55;
      wg.add(dirk);
      fore.add(wg);
      if (side < 0) bones.weaponL = wg;
      else bones.weaponR = wg;
    }
  } else if (sId === "lancelot") {
    const armorMat = pool.getMat(0x0f172a, { metalness: 0.88, roughness: 0.26, emissive: 0x450a0a, emissiveIntensity: 0.4, opacity: spiritOp });
    const redGlow = pool.getMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.5, opacity: 0.85 });
    // Helmet crest & streaming dark plume
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.30), armorMat);
    crest.position.set(0, 0.33, 0);
    bones.head.add(crest);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.40, 6), pool.getMat(0x09090b, { emissive: 0x7f1d1d, emissiveIntensity: 0.75, opacity: spiritOp }));
    plume.position.set(0, 0.28, -0.22);
    plume.rotation.x = -1.0;
    bones.head.add(plume);
    // Spiked black pauldrons + glowing fracture seam
    for (const sx of [-1, 1]) {
      const pld = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.15, 0.26), armorMat);
      pld.position.set(sx * 0.24, 0.35, 0);
      pld.rotation.z = -sx * 0.32;
      bones.torso.add(pld);
    }
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.21), redGlow);
    seam.position.set(0, 0.22, 0.01);
    bones.torso.add(seam);

    const wR = new THREE.Group();
    const arondight = new THREE.Mesh(pool.geo.bladeLong, pool.getMat(0x1e1b4b, { emissive: 0xdc2626, emissiveIntensity: 1.0, metalness: 0.88, opacity: spiritOp }));
    arondight.scale.set(1.55, 1.22, 1.55);
    arondight.position.set(0, 0.42, 0.08);
    arondight.rotation.x = 0.4;
    wR.add(arondight);
    bones.forearmR.add(wR);
    bones.weaponR = wR;

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const wisp = new THREE.Mesh(pool.geo.orbSmall, redGlow);
      wisp.position.set(Math.cos(a) * 0.42, 0.12 + Math.sin(a) * 0.14, Math.sin(a) * 0.35);
      fxAnchor.add(wisp);
    }
  } else if (sId === "bb") {
    const pinkMat = pool.getMat(0xf472b6, { emissive: 0xec4899, emissiveIntensity: 0.9, opacity: spiritOp });
    const violetMat = pool.getMat(0xc084fc, { emissive: 0xe879f9, emissiveIntensity: 1.15, opacity: 0.72 });
    attachHair3D(bones.head, pool, "hime_long", prof.hairColor, { opacity: spiritOp });
    for (const s of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.05), pinkMat);
      rib.position.set(s * 0.18, 0.24, 0.06);
      bones.head.add(rib);
    }
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), pinkMat);
    bow.position.set(0, 0.30, 0.115);
    bones.torso.add(bow);

    const skirtPivot = new THREE.Group();
    skirtPivot.position.y = 0.08;
    const skirt = new THREE.Mesh(pool.geo.skirtCone, pool.getMat(0x831843, { roughness: 0.56, opacity: spiritOp }));
    skirt.position.y = -0.14;
    skirtPivot.add(skirt);
    const sTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.265, 0.035, 14), pinkMat);
    sTrim.position.y = -0.28;
    skirtPivot.add(sTrim);
    bones.hips.add(skirtPivot);
    bones.skirt = skirtPivot;

    const wR = new THREE.Group();
    const pointer = new THREE.Mesh(pool.geo.spearShaft, pinkMat);
    pointer.scale.set(1.1, 0.65, 1.1);
    pointer.position.set(0, 0.18, 0.12);
    pointer.rotation.x = 0.5;
    wR.add(pointer);
    const star = new THREE.Mesh(pool.geo.orbSmall, pinkMat);
    star.position.set(0, 0.62, 0.34);
    wR.add(star);
    bones.forearmR.add(wR);
    bones.weaponR = wR;

    const ribbonA = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.024, 8, 24), violetMat);
    ribbonA.rotation.x = Math.PI * 0.42;
    const ribbonB = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.018, 8, 24), pinkMat);
    ribbonB.rotation.y = Math.PI * 0.35;
    fxAnchor.add(ribbonA, ribbonB);
  }

  return bones;
}
