import * as THREE from "three";
import type { PropTexturePack } from "./propTextures.js";

const FLOOR_HEIGHT = 2.6;

export interface RichPropBuildOpts {
  yaw?: number;
  sectorId?: number;
  propTex?: PropTexturePack;
}

export type GetPropMaterialFn = (
  key: string,
  color: number,
  roughness?: number,
  metalness?: number,
  emissive?: number,
  emissiveIntensity?: number,
) => THREE.MeshStandardMaterial;

function getGlassMat(
  matCache: Map<string, THREE.Material>,
  key: string,
  color: number,
  opacity: number,
  emissive = 0x000000,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  const fullKey = `rich_glass_${key}_${color}_${opacity}`;
  let mat = matCache.get(fullKey) as THREE.MeshStandardMaterial | undefined;
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity,
      emissive,
      emissiveIntensity,
      depthWrite: false,
    });
    matCache.set(fullKey, mat);
  }
  return mat;
}

function addBox(
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    mesh.rotation.set(rx, ry, rz);
  }
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addCyl(
  group: THREE.Group,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
  mesh.position.set(x, y, z);
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    mesh.rotation.set(rx, ry, rz);
  }
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addSphere(
  group: THREE.Group,
  radius: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function buildRichProp3D(
  parent: THREE.Group,
  prop: { kind: string; x: number; y: number; z: number },
  matCache: Map<string, THREE.Material>,
  getMat: GetPropMaterialFn,
  opts?: RichPropBuildOpts,
): boolean {
  const kind = prop.kind as string;
  const g = new THREE.Group();
  g.position.set(prop.x + 0.5, prop.z * FLOOR_HEIGHT, prop.y + 0.5);
  const propTex = opts?.propTex;
  const getTexMat = (
    key: string,
    color: number,
    map: THREE.Texture | undefined,
    roughness = 0.78,
    metalness = 0.08,
  ): THREE.MeshStandardMaterial => {
    const fullKey = `rich_tex_${key}_${color}_${map ? map.uuid : "none"}`;
    let m = matCache.get(fullKey) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        map: map ?? null,
        roughness,
        metalness,
      });
      matCache.set(fullKey, m);
    }
    return m;
  };

  switch (kind) {
    case "MANNEQUIN": {
      const plinth = getMat("manPlinth", 0xe2e8f0, 0.45, 0.15);
      const chrome = getMat("chrome", 0xcbd5e1, 0.2, 0.9);
      const body = getMat("manBody", 0xf8fafc, 0.5, 0.05);
      const coat = getMat("manCoat", 0xbe185d, 0.65, 0.05);
      addCyl(g, 0.22, 0.24, 0.08, 12, 0, 0.04, 0, plinth);
      addCyl(g, 0.025, 0.025, 0.68, 8, 0, 0.42, 0, chrome);
      // Legs & waist
      addCyl(g, 0.045, 0.04, 0.45, 8, -0.07, 0.55, 0, body);
      addCyl(g, 0.045, 0.04, 0.45, 8, 0.07, 0.55, 0, body);
      // Stylish boutique torso/dress
      addCyl(g, 0.14, 0.18, 0.42, 10, 0, 0.94, 0, coat);
      addBox(g, 0.34, 0.12, 0.16, 0, 1.14, 0, coat);
      // Articulated arms
      addCyl(g, 0.032, 0.028, 0.34, 8, -0.2, 0.96, 0.03, body, true, 0.15, 0, 0.18);
      addCyl(g, 0.032, 0.028, 0.34, 8, 0.2, 0.96, -0.02, body, true, -0.1, 0, -0.18);
      // Neck & head
      addCyl(g, 0.035, 0.04, 0.1, 8, 0, 1.24, 0, body);
      addSphere(g, 0.095, 0, 1.37, 0, body);
      break;
    }

    case "CLOTHING_RACK": {
      const chrome = getMat("chrome", 0xd1d5db, 0.22, 0.88);
      const darkMetal = getMat("rackBase", 0x334155, 0.4, 0.7);
      // Base feet & upright posts + top rail
      addBox(g, 0.06, 0.05, 0.44, -0.36, 0.025, 0, darkMetal);
      addBox(g, 0.06, 0.05, 0.44, 0.36, 0.025, 0, darkMetal);
      addCyl(g, 0.022, 0.022, 1.25, 8, -0.36, 0.65, 0, chrome);
      addCyl(g, 0.022, 0.022, 1.25, 8, 0.36, 0.65, 0, chrome);
      addCyl(g, 0.02, 0.02, 0.78, 8, 0, 1.26, 0, chrome, true, 0, 0, Math.PI / 2);
      // Hanging garments in varied colors
      const colors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xa855f7];
      for (let i = 0; i < colors.length; i++) {
        const gx = -0.24 + i * 0.12;
        const garmentMat = getMat(`garment_${i}`, colors[i]!, 0.78, 0.02);
        addBox(g, 0.07, 0.62, 0.24, gx, 0.88, 0, garmentMat);
        addBox(g, 0.02, 0.07, 0.02, gx, 1.22, 0, chrome, false);
      }
      break;
    }

    case "FOUNTAIN": {
      const stone = getMat("fountainStone", 0xcbd5e1, 0.75, 0.05);
      const darkStone = getMat("fountainTrim", 0x64748b, 0.7, 0.1);
      const water = getGlassMat(matCache, "fountainWater", 0x38bdf8, 0.72, 0x0284c7, 0.35);
      const foam = getMat("fountainFoam", 0xe0f2fe, 0.2, 0.1, 0x7dd3fc, 0.65);
      // Octagonal stone basin
      addCyl(g, 0.46, 0.48, 0.24, 8, 0, 0.12, 0, stone);
      addCyl(g, 0.42, 0.42, 0.06, 8, 0, 0.23, 0, water, false);
      addCyl(g, 0.48, 0.48, 0.05, 8, 0, 0.26, 0, darkStone);
      // Central tiered pedestal & upper bowl
      addCyl(g, 0.1, 0.14, 0.46, 8, 0, 0.42, 0, stone);
      addCyl(g, 0.24, 0.12, 0.12, 8, 0, 0.68, 0, stone);
      addCyl(g, 0.21, 0.21, 0.04, 8, 0, 0.74, 0, water, false);
      // Central water jet spire
      addCyl(g, 0.035, 0.06, 0.38, 8, 0, 0.93, 0, foam, false);
      addSphere(g, 0.07, 0, 1.12, 0, foam, false);
      break;
    }

    case "KIOSK": {
      const body = getMat("kioskBody", 0x1e293b, 0.5, 0.35);
      const counter = getMat("kioskCounter", 0xe2e8f0, 0.4, 0.2);
      const accent = getMat("kioskAccent", 0x0284c7, 0.35, 0.2, 0x38bdf8, 0.55);
      const screen = getMat("kioskScreen", 0x7dd3fc, 0.15, 0.1, 0x38bdf8, 1.1);
      const glass = getGlassMat(matCache, "kioskGlass", 0xbae6fd, 0.38);
      // Base counter & side pillars
      addBox(g, 0.84, 0.72, 0.64, 0, 0.36, 0, body);
      addBox(g, 0.88, 0.06, 0.68, 0, 0.74, 0, counter);
      addBox(g, 0.08, 0.76, 0.08, -0.38, 1.14, -0.26, body);
      addBox(g, 0.08, 0.76, 0.08, 0.38, 1.14, -0.26, body);
      // Glass front & digital info screen
      addBox(g, 0.7, 0.52, 0.03, 0, 1.02, 0.24, glass, false);
      addBox(g, 0.32, 0.26, 0.04, -0.14, 0.96, 0.1, screen, false);
      // Illuminated canopy roof
      addBox(g, 0.92, 0.16, 0.74, 0, 1.58, 0, body);
      addBox(g, 0.9, 0.06, 0.04, 0, 1.58, 0.38, accent, false);
      break;
    }

    case "PLANTER_BOX": {
      const wood = getMat("planterWood", 0x78350f, 0.78, 0.05);
      const soil = getMat("planterSoil", 0x3b2618, 0.92, 0);
      const leafA = getMat("planterLeafA", 0x15803d, 0.8, 0);
      const leafB = getMat("planterLeafB", 0x22c55e, 0.75, 0);
      const flower = getMat("planterFlower", 0xf43f5e, 0.65, 0);
      // Timber/stone trough & soil
      addBox(g, 0.82, 0.34, 0.44, 0, 0.17, 0, wood);
      addBox(g, 0.74, 0.05, 0.36, 0, 0.33, 0, soil);
      // Shrub clusters & blossoms
      addSphere(g, 0.16, -0.22, 0.46, 0, leafA);
      addSphere(g, 0.19, 0, 0.5, 0.02, leafB);
      addSphere(g, 0.15, 0.24, 0.45, -0.02, leafA);
      addSphere(g, 0.055, -0.24, 0.58, 0.06, flower, false);
      addSphere(g, 0.06, 0.04, 0.64, 0.05, flower, false);
      addSphere(g, 0.055, 0.22, 0.56, 0.04, flower, false);
      break;
    }

    case "ARCADE_CABINET": {
      const cab = getMat("arcCab", 0x1e1b4b, 0.45, 0.25);
      const trim = getMat("arcTrim", 0xf43f5e, 0.4, 0.3, 0xe11d48, 0.4);
      const screen = getMat("arcScreen", 0x67e8f9, 0.15, 0.1, 0x22d3ee, 1.25);
      const marquee = getMat("arcMarquee", 0xfef08a, 0.2, 0.1, 0xfacc15, 1.15);
      const stick = getMat("arcStick", 0xef4444, 0.35, 0.2);
      // Lower cabinet & control deck
      addBox(g, 0.56, 0.82, 0.54, 0, 0.41, 0, cab);
      addBox(g, 0.58, 0.12, 0.28, 0, 0.78, 0.22, trim);
      // Joystick & buttons
      addCyl(g, 0.015, 0.015, 0.08, 6, -0.14, 0.88, 0.24, stick, false);
      addSphere(g, 0.028, -0.14, 0.92, 0.24, stick, false);
      addCyl(g, 0.02, 0.02, 0.02, 8, 0.08, 0.85, 0.24, marquee, false);
      addCyl(g, 0.02, 0.02, 0.02, 8, 0.16, 0.85, 0.22, screen, false);
      // Upper CRT housing & angled screen
      addBox(g, 0.56, 0.62, 0.42, 0, 1.12, -0.06, cab);
      addBox(g, 0.44, 0.36, 0.04, 0, 1.08, 0.14, screen, false, -0.18, 0, 0);
      // Top glowing marquee
      addBox(g, 0.56, 0.18, 0.46, 0, 1.48, -0.02, cab);
      addBox(g, 0.48, 0.12, 0.04, 0, 1.48, 0.22, marquee, false);
      break;
    }

    case "ESCALATOR": {
      const steel = getMat("escSteel", 0x94a3b8, 0.3, 0.78);
      const tread = getMat("escTread", 0x1e293b, 0.65, 0.4);
      const rail = getMat("escRail", 0x0f172a, 0.5, 0.1);
      const strip = getMat("escStrip", 0x38bdf8, 0.2, 0.1, 0x0ea5e9, 0.9);
      const glass = getGlassMat(matCache, "escGlass", 0xbae6fd, 0.35);
      // Slanted deck & stepped treads
      addBox(g, 0.78, 0.18, 0.96, 0, 0.36, 0, steel, true, -0.45, 0, 0);
      for (let s = 0; s < 5; s++) {
        addBox(g, 0.64, 0.08, 0.16, 0, 0.12 + s * 0.13, 0.34 - s * 0.17, tread);
      }
      // Side glass balustrades + dark handrails + LED accent
      addBox(g, 0.04, 0.42, 0.94, -0.38, 0.64, 0, glass, false, -0.45, 0, 0);
      addBox(g, 0.04, 0.42, 0.94, 0.38, 0.64, 0, glass, false, -0.45, 0, 0);
      addBox(g, 0.06, 0.05, 0.96, -0.38, 0.85, 0, rail, true, -0.45, 0, 0);
      addBox(g, 0.06, 0.05, 0.96, 0.38, 0.85, 0, rail, true, -0.45, 0, 0);
      addBox(g, 0.02, 0.03, 0.9, -0.33, 0.46, 0, strip, false, -0.45, 0, 0);
      addBox(g, 0.02, 0.03, 0.9, 0.33, 0.46, 0, strip, false, -0.45, 0, 0);
      break;
    }

    case "ESPRESSO_MACHINE": {
      const counter = getMat("espCounter", 0x451a03, 0.6, 0.1);
      const steel = getMat("espSteel", 0xe2e8f0, 0.22, 0.88);
      const dark = getMat("espDark", 0x1e293b, 0.4, 0.5);
      const cup = getMat("espCup", 0xfefefe, 0.25, 0.05);
      const led = getMat("espLed", 0x22c55e, 0.2, 0.1, 0x4ade80, 1.1);
      // Bar counter base
      addBox(g, 0.78, 0.74, 0.52, 0, 0.37, 0, counter);
      // Machine chassis & drip tray
      addBox(g, 0.54, 0.38, 0.36, 0, 0.93, -0.02, steel);
      addBox(g, 0.54, 0.04, 0.12, 0, 0.76, 0.18, dark);
      // Group heads & portafilters
      addCyl(g, 0.045, 0.045, 0.08, 8, -0.14, 0.92, 0.16, dark);
      addCyl(g, 0.045, 0.045, 0.08, 8, 0.14, 0.92, 0.16, dark);
      // Ceramic cups on top warmer + status light
      addCyl(g, 0.035, 0.028, 0.06, 8, -0.12, 1.15, -0.04, cup, false);
      addCyl(g, 0.035, 0.028, 0.06, 8, 0.02, 1.15, -0.04, cup, false);
      addBox(g, 0.04, 0.03, 0.02, 0.2, 1.04, 0.17, led, false);
      break;
    }

    case "PHARMACY_SHELF": {
      const frame = getMat("pharmFrame", 0xf8fafc, 0.35, 0.1);
      const teal = getMat("pharmTeal", 0x0d9488, 0.4, 0.15);
      const cross = getMat("pharmCross", 0x10b981, 0.25, 0.1, 0x34d399, 0.85);
      // Shelving frame + 4 shelves
      addBox(g, 0.78, 1.48, 0.06, 0, 0.74, -0.15, frame);
      addBox(g, 0.05, 1.48, 0.34, -0.365, 0.74, 0, frame);
      addBox(g, 0.05, 1.48, 0.34, 0.365, 0.74, 0, frame);
      const boxColors = [0x38bdf8, 0xf43f5e, 0xfbbf24, 0xa78bfa];
      for (let s = 0; s < 4; s++) {
        const sy = 0.24 + s * 0.34;
        addBox(g, 0.72, 0.04, 0.32, 0, sy, 0, teal);
        for (let b = 0; b < 4; b++) {
          const bMat = getMat(`pharmBox_${b}`, boxColors[(s + b) % boxColors.length]!, 0.55, 0.05);
          addBox(g, 0.11, 0.14, 0.14, -0.24 + b * 0.16, sy + 0.09, 0.02, bMat, false);
        }
      }
      // Header sign with green cross
      addBox(g, 0.78, 0.16, 0.08, 0, 1.56, 0.04, teal);
      addBox(g, 0.1, 0.03, 0.02, 0, 1.56, 0.09, cross, false);
      addBox(g, 0.03, 0.1, 0.02, 0, 1.56, 0.09, cross, false);
      break;
    }

    case "MEDICAL_BED": {
      const steel = getMat("medSteel", 0xcbd5e1, 0.3, 0.8);
      const mattress = getMat("medMattress", 0xf8fafc, 0.75, 0.02);
      const blanket = getMat("medBlanket", 0x0284c7, 0.8, 0.02);
      const ivBag = getGlassMat(matCache, "ivBag", 0xbae6fd, 0.65);
      // Caster legs & bed frame
      addBox(g, 0.58, 0.08, 0.88, 0, 0.36, 0, steel);
      addCyl(g, 0.025, 0.025, 0.34, 6, -0.24, 0.17, -0.38, steel);
      addCyl(g, 0.025, 0.025, 0.34, 6, 0.24, 0.17, -0.38, steel);
      addCyl(g, 0.025, 0.025, 0.34, 6, -0.24, 0.17, 0.38, steel);
      addCyl(g, 0.025, 0.025, 0.34, 6, 0.24, 0.17, 0.38, steel);
      // Mattress, pillow & blue blanket
      addBox(g, 0.54, 0.12, 0.84, 0, 0.46, 0, mattress);
      addBox(g, 0.36, 0.08, 0.18, 0, 0.55, -0.28, mattress, false, 0.2, 0, 0);
      addBox(g, 0.55, 0.05, 0.48, 0, 0.51, 0.16, blanket);
      // Headboard + IV pole
      addBox(g, 0.58, 0.32, 0.05, 0, 0.58, -0.43, steel);
      addCyl(g, 0.015, 0.015, 1.35, 6, 0.34, 0.68, -0.36, steel);
      addBox(g, 0.08, 0.14, 0.04, 0.34, 1.24, -0.3, ivBag, false);
      break;
    }

    case "WEAPON_RACK": {
      const wood = getMat("wpRackWood", 0x5c3a21, 0.72, 0.05);
      const blade = getMat("wpBlade", 0xe2e8f0, 0.18, 0.92);
      const hilt = getMat("wpHilt", 0xf59e0b, 0.35, 0.75);
      const shield = getMat("wpShield", 0x991b1b, 0.5, 0.35);
      // Timber upright A-frame
      addBox(g, 0.76, 0.08, 0.34, 0, 0.04, 0, wood);
      addBox(g, 0.07, 1.15, 0.08, -0.32, 0.6, 0, wood);
      addBox(g, 0.07, 1.15, 0.08, 0.32, 0.6, 0, wood);
      addBox(g, 0.72, 0.06, 0.06, 0, 0.46, 0, wood);
      addBox(g, 0.72, 0.06, 0.06, 0, 0.92, 0, wood);
      // Mounted katana/sword + spear + shield
      addBox(g, 0.68, 0.03, 0.02, 0, 0.97, 0.04, blade);
      addBox(g, 0.14, 0.04, 0.03, -0.28, 0.97, 0.04, hilt);
      addCyl(g, 0.018, 0.018, 1.25, 6, 0.18, 0.65, -0.05, wood, true, 0, 0, 0.15);
      addCyl(g, 0.005, 0.03, 0.16, 6, 0.09, 1.32, -0.05, blade, true, 0, 0, 0.15);
      addCyl(g, 0.18, 0.18, 0.04, 10, -0.12, 0.56, 0.08, shield, true, Math.PI / 2, 0, 0);
      break;
    }

    case "RECEPTION_DESK": {
      const body = getMat("recBody", 0x1e293b, 0.48, 0.2);
      const marble = getMat("recMarble", 0xf1f5f9, 0.28, 0.1);
      const brass = getMat("recBrass", 0xfbbf24, 0.25, 0.85);
      const monitor = getMat("recMon", 0x38bdf8, 0.2, 0.1, 0x0ea5e9, 0.8);
      // L-shaped reception counter with marble top & brass trim
      addBox(g, 0.88, 0.88, 0.44, 0, 0.44, 0.08, body);
      addBox(g, 0.92, 0.06, 0.48, 0, 0.91, 0.08, marble);
      addBox(g, 0.9, 0.04, 0.03, 0, 0.82, 0.31, brass, false);
      // Desktop monitor & brass bell
      addBox(g, 0.28, 0.2, 0.03, -0.16, 1.08, 0.04, body);
      addBox(g, 0.24, 0.16, 0.02, -0.16, 1.08, 0.06, monitor, false);
      addCyl(g, 0.04, 0.05, 0.04, 8, 0.24, 0.96, 0.16, brass, false);
      break;
    }

    case "CHALKBOARD": {
      const wood = getMat("chalkWood", 0x92400e, 0.72, 0.05);
      const slate = getMat("chalkSlate", 0x14532d, 0.88, 0.02);
      const chalk = getMat("chalkWhite", 0xf8fafc, 0.9, 0);
      // Standing easel legs
      addBox(g, 0.06, 1.38, 0.06, -0.34, 0.69, 0, wood);
      addBox(g, 0.06, 1.38, 0.06, 0.34, 0.69, 0, wood);
      addBox(g, 0.76, 0.05, 0.28, 0, 0.03, 0, wood);
      // Framed slate board & chalk ledge
      addBox(g, 0.78, 0.64, 0.05, 0, 1.08, 0, wood);
      addBox(g, 0.68, 0.54, 0.02, 0, 1.08, 0.025, slate, false);
      addBox(g, 0.74, 0.04, 0.1, 0, 0.78, 0.05, wood);
      // Chalk stick & chalk lines
      addBox(g, 0.06, 0.018, 0.018, -0.12, 0.81, 0.07, chalk, false);
      addBox(g, 0.38, 0.015, 0.01, -0.08, 1.18, 0.038, chalk, false);
      addBox(g, 0.28, 0.015, 0.01, -0.13, 1.08, 0.038, chalk, false);
      break;
    }

    case "PALLET_FORKLIFT": {
      const pallet = getMat("palWood", 0xb45309, 0.82, 0.02);
      const boxA = getMat("palBoxA", 0xd97706, 0.78, 0.04);
      const boxB = getMat("palBoxB", 0x92400e, 0.78, 0.04);
      const yellow = getMat("forkYellow", 0xeab308, 0.42, 0.45);
      const iron = getMat("forkIron", 0x334155, 0.45, 0.75);
      // Wooden pallet + strapped cargo boxes
      addBox(g, 0.56, 0.08, 0.52, -0.12, 0.04, 0, pallet);
      addBox(g, 0.44, 0.36, 0.4, -0.12, 0.26, 0, boxA);
      addBox(g, 0.3, 0.24, 0.28, -0.14, 0.56, -0.02, boxB);
      // Compact electric pallet jack / forklift mast
      addBox(g, 0.28, 0.04, 0.08, 0.04, 0.06, -0.14, iron);
      addBox(g, 0.28, 0.04, 0.08, 0.04, 0.06, 0.14, iron);
      addBox(g, 0.24, 0.46, 0.38, 0.26, 0.25, 0, yellow);
      addBox(g, 0.06, 0.88, 0.34, 0.16, 0.46, 0, iron);
      addCyl(g, 0.06, 0.06, 0.06, 8, 0.32, 0.06, -0.14, iron, true, Math.PI / 2, 0, 0);
      addCyl(g, 0.06, 0.06, 0.06, 8, 0.32, 0.06, 0.14, iron, true, Math.PI / 2, 0, 0);
      break;
    }

    case "ROOF_WATER_TANK": {
      const steel = getMat("tankSteel", 0x475569, 0.5, 0.75);
      const tank = getMat("tankBody", 0xe2e8f0, 0.38, 0.45);
      const band = getMat("tankBand", 0x0284c7, 0.45, 0.35);
      // Steel support frame legs + cross brace
      addBox(g, 0.06, 0.72, 0.06, -0.24, 0.36, -0.24, steel);
      addBox(g, 0.06, 0.72, 0.06, 0.24, 0.36, -0.24, steel);
      addBox(g, 0.06, 0.72, 0.06, -0.24, 0.36, 0.24, steel);
      addBox(g, 0.06, 0.72, 0.06, 0.24, 0.36, 0.24, steel);
      addBox(g, 0.56, 0.06, 0.56, 0, 0.72, 0, steel);
      // Cylindrical water tank + blue accent band + dome cap + pipe
      addCyl(g, 0.32, 0.32, 0.76, 12, 0, 1.12, 0, tank);
      addCyl(g, 0.33, 0.33, 0.12, 12, 0, 1.14, 0, band);
      addCyl(g, 0.18, 0.32, 0.12, 12, 0, 1.56, 0, tank);
      addCyl(g, 0.03, 0.03, 0.74, 6, 0.22, 0.37, 0.22, steel);
      break;
    }

    // --- Upgraded multi-part versions of existing props ---

    case "DISPLAY_CASE": {
      const base = getMat("dispBase", 0x1e293b, 0.45, 0.35);
      const brass = getMat("dispBrass", 0xfbbf24, 0.25, 0.85);
      const velvet = getMat("dispVelvet", 0x7f1d1d, 0.88, 0.02);
      const gem = getMat("dispGem", 0x38bdf8, 0.1, 0.2, 0x0ea5e9, 0.85);
      const glass = getGlassMat(matCache, "dispGlass", 0xbae6fd, 0.42);
      // Plinth + brass trim + velvet display pad + glowing artifact + glass vitrine
      addBox(g, 0.76, 0.48, 0.48, 0, 0.24, 0, base);
      addBox(g, 0.78, 0.04, 0.5, 0, 0.48, 0, brass);
      addBox(g, 0.58, 0.05, 0.34, 0, 0.52, 0, velvet);
      addSphere(g, 0.075, 0, 0.62, 0, gem, false);
      addBox(g, 0.72, 0.38, 0.44, 0, 0.69, 0, glass, false);
      addBox(g, 0.73, 0.03, 0.45, 0, 0.88, 0, brass);
      break;
    }

    case "FLOWER_STAND": {
      const wood = getMat("flStandWood", 0x78350f, 0.76, 0.04);
      const leaf = getMat("flLeaf", 0x15803d, 0.78, 0);
      const rose = getMat("flRose", 0xf43f5e, 0.65, 0);
      const sun = getMat("flSun", 0xfacc15, 0.65, 0);
      const lav = getMat("flLav", 0xa855f7, 0.65, 0);
      // Tiered florist stand
      addBox(g, 0.72, 0.26, 0.52, 0, 0.13, 0.06, wood);
      addBox(g, 0.72, 0.5, 0.32, 0, 0.25, -0.1, wood);
      addBox(g, 0.72, 0.72, 0.18, 0, 0.36, -0.22, wood);
      // Potted flower clusters on 3 tiers
      addBox(g, 0.62, 0.1, 0.16, 0, 0.3, 0.14, leaf);
      addSphere(g, 0.07, -0.18, 0.38, 0.14, rose, false);
      addSphere(g, 0.07, 0.16, 0.38, 0.14, sun, false);
      addBox(g, 0.62, 0.1, 0.16, 0, 0.54, -0.08, leaf);
      addSphere(g, 0.075, -0.12, 0.62, -0.08, lav, false);
      addSphere(g, 0.075, 0.14, 0.62, -0.08, rose, false);
      addBox(g, 0.62, 0.1, 0.14, 0, 0.76, -0.22, leaf);
      addSphere(g, 0.07, 0, 0.84, -0.22, sun, false);
      break;
    }

    case "SOFA": {
      if (opts?.yaw) g.rotation.y = opts.yaw;
      const legs = getMat("sofaLegs", 0x451a03, 0.65, 0.1);
      const fabric = getMat("sofaFab", 0x991b1b, 0.85, 0.02);
      const cushion = getMat("sofaCush", 0xb91c1c, 0.82, 0.02);
      const pillow = getMat("sofaPill", 0xfef3c7, 0.85, 0.02);
      // Legs + base frame
      addBox(g, 0.86, 0.14, 0.48, 0, 0.14, 0, fabric);
      addCyl(g, 0.025, 0.02, 0.08, 6, -0.38, 0.04, -0.2, legs);
      addCyl(g, 0.025, 0.02, 0.08, 6, 0.38, 0.04, -0.2, legs);
      addCyl(g, 0.025, 0.02, 0.08, 6, -0.38, 0.04, 0.2, legs);
      addCyl(g, 0.025, 0.02, 0.08, 6, 0.38, 0.04, 0.2, legs);
      // 3 Seat cushions + backrest + rolled armrests + throw pillow
      addBox(g, 0.24, 0.1, 0.4, -0.26, 0.26, 0.03, cushion);
      addBox(g, 0.24, 0.1, 0.4, 0, 0.26, 0.03, cushion);
      addBox(g, 0.24, 0.1, 0.4, 0.26, 0.26, 0.03, cushion);
      addBox(g, 0.86, 0.38, 0.12, 0, 0.39, -0.18, fabric);
      addBox(g, 0.1, 0.26, 0.48, -0.39, 0.3, 0, fabric);
      addBox(g, 0.1, 0.26, 0.48, 0.39, 0.3, 0, fabric);
      addBox(g, 0.14, 0.14, 0.08, -0.24, 0.36, -0.06, pillow, false, -0.2, 0.2, 0.15);
      break;
    }

    case "ALTAR": {
      const marble = getMat("altarMarble", 0xe2e8f0, 0.35, 0.1);
      const cloth = getMat("altarCloth", 0x991b1b, 0.8, 0.05);
      const gold = getMat("altarGold", 0xfacc15, 0.22, 0.88);
      const flame = getMat("altarFlame", 0xfef08a, 0.2, 0, 0xf59e0b, 1.4);
      // Stepped dais + marble table + crimson cloth runner
      addBox(g, 0.92, 0.1, 0.66, 0, 0.05, 0, marble);
      addBox(g, 0.82, 0.72, 0.5, 0, 0.46, 0, marble);
      addBox(g, 0.86, 0.06, 0.54, 0, 0.85, 0, gold);
      addBox(g, 0.34, 0.45, 0.56, 0, 0.66, 0.01, cloth);
      // Twin candlesticks + central chalice
      addCyl(g, 0.025, 0.045, 0.2, 8, -0.28, 0.98, 0, gold, false);
      addCyl(g, 0.025, 0.045, 0.2, 8, 0.28, 0.98, 0, gold, false);
      addSphere(g, 0.03, -0.28, 1.11, 0, flame, false);
      addSphere(g, 0.03, 0.28, 1.11, 0, flame, false);
      addCyl(g, 0.055, 0.035, 0.14, 8, 0, 0.95, 0, gold, false);
      break;
    }

    case "VENDING_MACHINE": {
      const body = getMat("vmBody", 0x1d4ed8, 0.38, 0.35);
      const trim = getMat("vmTrim", 0xe2e8f0, 0.3, 0.6);
      const display = getMat("vmDisplay", 0xe0f2fe, 0.2, 0.1, 0x7dd3fc, 0.95);
      const slot = getMat("vmSlot", 0x0f172a, 0.5, 0.4);
      // Main chassis & top cap
      addBox(g, 0.56, 1.38, 0.46, 0, 0.69, 0, body);
      addBox(g, 0.58, 0.06, 0.48, 0, 1.39, 0, trim);
      // Recessed illuminated beverage display window
      addBox(g, 0.42, 0.58, 0.04, -0.02, 0.96, 0.22, display, false);
      // 3 rows of colorful drink cans inside display
      const canColors = [0xef4444, 0x22c55e, 0xf59e0b, 0x38bdf8];
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          const canMat = getMat(`vmCan_${col}`, canColors[col]!, 0.3, 0.5);
          addCyl(
            g,
            0.024,
            0.024,
            0.08,
            6,
            -0.14 + col * 0.08,
            0.78 + row * 0.16,
            0.245,
            canMat,
            false,
          );
        }
      }
      // Coin slot panel & bottom pickup flap
      addBox(g, 0.07, 0.22, 0.03, 0.22, 0.86, 0.23, trim, false);
      addBox(g, 0.36, 0.18, 0.05, 0, 0.32, 0.22, slot, false);
      break;
    }

    case "CONSTRUCTION_SCAFFOLD": {
      const steel = getMat("scaffSteel", 0x94a3b8, 0.4, 0.75);
      const plank = getMat("scaffPlank", 0xb45309, 0.85, 0.05);
      for (const sx of [-0.36, 0.36]) {
        for (const sz of [-0.28, 0.28]) {
          addCyl(g, 0.025, 0.025, 1.9, 6, sx, 0.95, sz, steel);
        }
      }
      for (const py of [0.85, 1.65]) {
        addBox(g, 0.82, 0.05, 0.62, 0, py, 0, plank);
        addBox(g, 0.78, 0.03, 0.03, 0, py + 0.22, 0.28, steel, false);
        addBox(g, 0.78, 0.03, 0.03, 0, py + 0.22, -0.28, steel, false);
      }
      addBox(g, 0.03, 1.0, 0.03, 0, 0.95, 0.28, steel, false, 0, 0, 0.65);
      break;
    }

    case "CONSTRUCTION_BARRIER": {
      const orange = getMat("barrierOrange", 0xf97316, 0.45, 0.1);
      const white = getMat("barrierWhite", 0xf8fafc, 0.45, 0.1);
      const dark = getMat("barrierDark", 0x334155, 0.6, 0.4);
      const beacon = getMat("barrierBeacon", 0xfbbf24, 0.2, 0.1, 0xf59e0b, 1.4);
      addBox(g, 0.12, 0.06, 0.32, -0.32, 0.03, 0, dark);
      addBox(g, 0.12, 0.06, 0.32, 0.32, 0.03, 0, dark);
      addBox(g, 0.05, 0.52, 0.05, -0.32, 0.29, 0, dark);
      addBox(g, 0.05, 0.52, 0.05, 0.32, 0.29, 0, dark);
      addBox(g, 0.84, 0.14, 0.06, 0, 0.46, 0, orange);
      addBox(g, 0.24, 0.145, 0.065, -0.2, 0.46, 0, white, false);
      addBox(g, 0.24, 0.145, 0.065, 0.2, 0.46, 0, white, false);
      addBox(g, 0.84, 0.1, 0.05, 0, 0.26, 0, orange);
      addCyl(g, 0.04, 0.05, 0.09, 8, -0.32, 0.59, 0, beacon, false);
      break;
    }

    case "MINI_CRANE": {
      const yellow = getMat("craneYellow", 0xeab308, 0.35, 0.4);
      const steel = getMat("craneSteel", 0x334155, 0.45, 0.7);
      const counter = getMat("craneCounter", 0x475569, 0.7, 0.2);
      const hook = getMat("craneHook", 0xef4444, 0.4, 0.5);
      addBox(g, 0.76, 0.16, 0.76, 0, 0.08, 0, steel);
      addCyl(g, 0.18, 0.22, 0.2, 10, 0, 0.26, 0, yellow);
      addBox(g, 0.22, 1.7, 0.22, 0, 1.15, 0, yellow);
      addBox(g, 1.45, 0.12, 0.14, 0.35, 2.05, 0, yellow, true, 0, 0, 0.14);
      addBox(g, 0.36, 0.24, 0.28, -0.28, 1.96, 0, counter);
      addCyl(g, 0.015, 0.015, 0.75, 6, 0.92, 1.72, 0, steel, false);
      addBox(g, 0.09, 0.12, 0.09, 0.92, 1.32, 0, hook);
      break;
    }

    case "STONE_LANTERN": {
      const stone = getMat("toroStone", 0x94a3b8, 0.92, 0.05);
      const darkStone = getMat("toroDark", 0x64748b, 0.92, 0.05);
      const glow = getMat("toroGlow", 0xfef08a, 0.2, 0.05, 0xfbbf24, 1.6);
      addCyl(g, 0.22, 0.26, 0.12, 6, 0, 0.06, 0, darkStone);
      addCyl(g, 0.09, 0.11, 0.48, 6, 0, 0.36, 0, stone);
      addCyl(g, 0.2, 0.14, 0.08, 6, 0, 0.64, 0, darkStone);
      addBox(g, 0.2, 0.22, 0.2, 0, 0.79, 0, glow, false);
      for (const sx of [-0.09, 0.09]) {
        for (const sz of [-0.09, 0.09]) {
          addBox(g, 0.035, 0.24, 0.035, sx, 0.79, sz, stone, false);
        }
      }
      addCyl(g, 0.04, 0.3, 0.16, 6, 0, 0.98, 0, darkStone);
      addSphere(g, 0.055, 0, 1.1, 0, stone, false);
      break;
    }

    case "WOODEN_GAZEBO": {
      const wood = getMat("gazeboWood", 0x78350f, 0.82, 0.05);
      const deck = getMat("gazeboDeck", 0x92400e, 0.85, 0.05);
      const shingle = getMat("gazeboRoof", 0x334155, 0.75, 0.1);
      const lantern = getMat("gazeboGlow", 0xfef3c7, 0.2, 0.05, 0xf59e0b, 1.2);
      addBox(g, 0.94, 0.1, 0.94, 0, 0.05, 0, deck);
      for (const sx of [-0.4, 0.4]) {
        for (const sz of [-0.4, 0.4]) {
          addBox(g, 0.07, 1.45, 0.07, sx, 0.82, sz, wood);
        }
      }
      addBox(g, 0.36, 0.05, 0.36, 0, 0.36, 0, deck);
      addCyl(g, 0.03, 0.45, 0.42, 4, 0, 1.75, 0, shingle, true, 0, Math.PI / 4, 0);
      addSphere(g, 0.07, 0, 1.42, 0, lantern, false);
      break;
    }

    case "POND_BRIDGE": {
      const redWood = getMat("pondBridgeRed", 0xb91c1c, 0.75, 0.08);
      const deckWood = getMat("pondBridgeDeck", 0x92400e, 0.82, 0.05);
      const capGold = getMat("pondBridgeCap", 0xfbbf24, 0.3, 0.7);
      addBox(g, 0.88, 0.08, 0.96, 0, 0.12, 0, deckWood);
      addBox(g, 0.88, 0.08, 0.36, 0, 0.18, 0, deckWood);
      for (const sx of [-0.42, 0.42]) {
        addBox(g, 0.06, 0.06, 0.96, sx, 0.56, 0, redWood);
        for (const sz of [-0.44, 0, 0.44]) {
          addBox(g, 0.07, 0.52, 0.07, sx, 0.34, sz, redWood);
          addSphere(g, 0.04, sx, 0.62, sz, capGold, false);
        }
      }
      break;
    }

    case "OUTDOOR_CAFE_TABLE": {
      const metal = getMat("cafeMetal", 0x1e293b, 0.4, 0.7);
      const top = getMat("cafeTop", 0xf8fafc, 0.35, 0.1);
      const umb = getMat("cafeUmbrella", 0xe11d48, 0.65, 0.05);
      const umbAlt = getMat("cafeUmbrellaAlt", 0xfef2f2, 0.65, 0.05);
      addCyl(g, 0.24, 0.24, 0.04, 12, 0, 0.52, 0, top);
      addCyl(g, 0.025, 0.03, 0.5, 8, 0, 0.26, 0, metal);
      addCyl(g, 0.14, 0.16, 0.03, 8, 0, 0.015, 0, metal);
      for (const sx of [-0.3, 0.3]) {
        addCyl(g, 0.11, 0.11, 0.03, 8, sx, 0.32, 0, metal);
        addCyl(g, 0.02, 0.02, 0.3, 6, sx, 0.16, 0, metal);
      }
      addCyl(g, 0.018, 0.018, 1.35, 8, 0, 1.18, 0, metal);
      addCyl(g, 0.04, 0.52, 0.22, 8, 0, 1.76, 0, umb);
      addCyl(g, 0.03, 0.32, 0.23, 4, 0, 1.765, 0, umbAlt, false);
      break;
    }

    case "NEON_STREET_SIGN": {
      const pole = getMat("neonPole", 0x1e293b, 0.4, 0.75);
      const frame = getMat("neonFrame", 0x0f172a, 0.5, 0.6);
      const neonCyan = getMat("neonCyan", 0x22d3ee, 0.15, 0.1, 0x06b6d4, 2.2);
      const neonPink = getMat("neonPink", 0xf472b6, 0.15, 0.1, 0xec4899, 2.2);
      addCyl(g, 0.035, 0.045, 1.85, 8, -0.22, 0.925, 0, pole);
      addBox(g, 0.44, 0.92, 0.08, 0.06, 1.32, 0, frame);
      addBox(g, 0.36, 0.78, 0.095, 0.06, 1.32, 0, neonCyan, false);
      addBox(g, 0.26, 0.14, 0.11, 0.06, 1.52, 0, neonPink, false);
      addBox(g, 0.26, 0.14, 0.11, 0.06, 1.14, 0, neonPink, false);
      break;
    }

    case "NEON_ARCH_SIGN": {
      const steel = getMat("archSteel", 0x1e293b, 0.35, 0.75);
      const neonMag = getMat("archNeonMag", 0xf43f5e, 0.15, 0.1, 0xe11d48, 2.3);
      const neonGold = getMat("archNeonGold", 0xfde047, 0.15, 0.1, 0xfacc15, 2.0);
      addCyl(g, 0.04, 0.05, 2.05, 8, -0.4, 1.025, 0, steel);
      addCyl(g, 0.04, 0.05, 2.05, 8, 0.4, 1.025, 0, steel);
      addBox(g, 0.92, 0.28, 0.12, 0, 1.92, 0, steel);
      addBox(g, 0.82, 0.18, 0.14, 0, 1.92, 0, neonMag, false);
      addBox(g, 0.72, 0.05, 0.16, 0, 2.06, 0, neonGold, false);
      addBox(g, 0.72, 0.05, 0.16, 0, 1.78, 0, neonGold, false);
      break;
    }

    case "PAPER_LANTERN_POST": {
      const timber = getMat("lanternTimber", 0x451a03, 0.82, 0.05);
      const cap = getMat("lanternCap", 0x0f172a, 0.6, 0.3);
      const paper = getMat("lanternPaper", 0xfecaca, 0.25, 0.02, 0xef4444, 1.65);
      addBox(g, 0.07, 1.65, 0.07, -0.14, 0.825, 0, timber);
      addBox(g, 0.34, 0.05, 0.05, 0.02, 1.62, 0, timber);
      addCyl(g, 0.008, 0.008, 0.14, 6, 0.16, 1.53, 0, cap, false);
      addCyl(g, 0.11, 0.11, 0.28, 10, 0.16, 1.34, 0, paper, false);
      addCyl(g, 0.08, 0.08, 0.03, 10, 0.16, 1.49, 0, cap, false);
      addCyl(g, 0.08, 0.08, 0.03, 10, 0.16, 1.19, 0, cap, false);
      break;
    }

    case "FLOODLIGHT_TOWER": {
      const steel = getMat("floodSteel", 0x64748b, 0.4, 0.75);
      const housing = getMat("floodHousing", 0x1e293b, 0.5, 0.5);
      const bulb = getMat("floodBulb", 0xf8fafc, 0.1, 0.1, 0xe0f2fe, 2.5);
      addBox(g, 0.36, 0.14, 0.36, 0, 0.07, 0, steel);
      addCyl(g, 0.045, 0.075, 2.35, 8, 0, 1.24, 0, steel);
      addBox(g, 0.58, 0.05, 0.06, 0, 2.38, 0, steel);
      for (const sx of [-0.18, 0.18]) {
        addBox(g, 0.18, 0.14, 0.12, sx, 2.46, 0.04, housing, true, 0.35, 0, 0);
        addBox(g, 0.14, 0.1, 0.03, sx, 2.44, 0.1, bulb, false, 0.35, 0, 0);
      }
      break;
    }

    case "CARGO_CONTAINER": {
      const hull = getMat("cargoHull", 0x0f766e, 0.55, 0.35);
      const rib = getMat("cargoRib", 0x115e59, 0.6, 0.4);
      const bar = getMat("cargoBar", 0xcbd5e1, 0.3, 0.85);
      addBox(g, 0.92, 0.88, 0.86, 0, 0.44, 0, hull);
      for (const rx of [-0.34, -0.17, 0, 0.17, 0.34]) {
        addBox(g, 0.04, 0.86, 0.89, rx, 0.44, 0, rib, false);
      }
      addBox(g, 0.03, 0.74, 0.03, -0.14, 0.44, 0.44, bar, false);
      addBox(g, 0.03, 0.74, 0.03, 0.14, 0.44, 0.44, bar, false);
      break;
    }

    case "STREET_STALL": {
      const wood = getMat("stallWood", 0x78350f, 0.8, 0.05);
      const counter = getMat("stallCounter", 0xd97706, 0.7, 0.05);
      const canopy = getMat("stallCanopy", 0xdc2626, 0.65, 0.05);
      const stripe = getMat("stallStripe", 0xfef3c7, 0.65, 0.05);
      const lamp = getMat("stallLamp", 0xfef08a, 0.2, 0.05, 0xfbbf24, 1.5);
      addBox(g, 0.86, 0.46, 0.44, 0, 0.23, 0.08, counter);
      for (const sx of [-0.39, 0.39]) {
        addBox(g, 0.05, 1.35, 0.05, sx, 0.675, -0.26, wood);
        addBox(g, 0.05, 1.25, 0.05, sx, 0.625, 0.26, wood);
      }
      addBox(g, 0.92, 0.08, 0.64, 0, 1.32, 0, canopy, true, 0.14, 0, 0);
      addBox(g, 0.28, 0.085, 0.645, 0, 1.325, 0, stripe, false, 0.14, 0, 0);
      addSphere(g, 0.06, 0, 1.15, 0.18, lamp, false);
      break;
    }

    case "BIKE_RACK": {
      const concrete = getMat("rackBase", 0x94a3b8, 0.9, 0.05);
      const chrome = getMat("rackChrome", 0xcbd5e1, 0.2, 0.85);
      const frame = getMat("bikeFrame", 0x2563eb, 0.35, 0.5);
      const tire = getMat("bikeTire", 0x0f172a, 0.8, 0.1);
      addBox(g, 0.82, 0.04, 0.46, 0, 0.02, 0, concrete);
      for (const rx of [-0.28, 0, 0.28]) {
        addBox(g, 0.03, 0.28, 0.03, rx, 0.16, -0.14, chrome);
        addBox(g, 0.03, 0.28, 0.03, rx, 0.16, 0.14, chrome);
        addBox(g, 0.03, 0.03, 0.31, rx, 0.3, 0, chrome);
      }
      // One parked bicycle in the middle slot
      addCyl(g, 0.12, 0.12, 0.03, 10, -0.14, 0.15, -0.16, tire, true, 0, 0, Math.PI / 2);
      addCyl(g, 0.12, 0.12, 0.03, 10, -0.14, 0.15, 0.18, tire, true, 0, 0, Math.PI / 2);
      addBox(g, 0.03, 0.03, 0.34, -0.14, 0.26, 0.01, frame);
      addBox(g, 0.16, 0.025, 0.025, -0.14, 0.34, 0.15, chrome);
      break;
    }

    case "TABLE": {
      const wood = getTexMat("tblWood", 0xb45309, propTex?.woodGrain, 0.68, 0.05);
      const leg = getMat("tblLeg", 0x5c2d0c, 0.72, 0.08);
      const accent = getMat("tblAccent", 0xfef3c7, 0.5, 0.05);
      addBox(g, 0.76, 0.06, 0.76, 0, 0.54, 0, wood);
      addBox(g, 0.70, 0.03, 0.70, 0, 0.50, 0, leg, false);
      for (const sx of [-0.30, 0.30]) {
        for (const sz of [-0.30, 0.30]) {
          addCyl(g, 0.03, 0.022, 0.50, 8, sx, 0.25, sz, leg);
        }
      }
      addBox(g, 0.22, 0.015, 0.16, 0.08, 0.58, 0, accent, false);
      break;
    }

    case "CHAIR": {
      if (opts?.yaw) g.rotation.y = opts.yaw;
      const wood = getTexMat("chrWood", 0x78350f, propTex?.woodGrain, 0.72, 0.05);
      const seat = getTexMat("chrFab", 0x9a3412, propTex?.fabricWeave, 0.85, 0.02);
      for (const sx of [-0.15, 0.15]) {
        for (const sz of [-0.15, 0.15]) {
          addCyl(g, 0.022, 0.018, 0.32, 6, sx, 0.16, sz, wood);
        }
      }
      addBox(g, 0.36, 0.06, 0.36, 0, 0.34, 0, wood);
      addBox(g, 0.32, 0.04, 0.32, 0, 0.38, 0.01, seat, false);
      addBox(g, 0.04, 0.38, 0.04, -0.15, 0.54, -0.16, wood);
      addBox(g, 0.04, 0.38, 0.04, 0.15, 0.54, -0.16, wood);
      addBox(g, 0.34, 0.08, 0.04, 0, 0.68, -0.16, wood);
      addBox(g, 0.30, 0.06, 0.03, 0, 0.54, -0.16, wood, false);
      break;
    }

    case "COUNTER": {
      const base = getTexMat("cntWood", 0x5c2d0c, propTex?.woodGrain, 0.72, 0.08);
      const top = getTexMat("cntMarble", 0xf1f5f9, propTex?.carvedStone, 0.38, 0.12);
      const brass = getMat("cntBrass", 0xd4af37, 0.3, 0.85);
      addBox(g, 0.90, 0.68, 0.48, 0, 0.34, 0, base);
      addBox(g, 0.92, 0.04, 0.50, 0, 0.66, 0, brass, false);
      addBox(g, 0.96, 0.08, 0.56, 0, 0.74, 0, top);
      addBox(g, 0.84, 0.04, 0.04, 0, 0.04, 0.23, brass, false);
      break;
    }

    case "BAR_STOOL": {
      const steel = getTexMat("stoolSteel", 0x94a3b8, propTex?.brushedSteel, 0.28, 0.85);
      const seat = getTexMat("stoolSeat", 0xb91c1c, propTex?.fabricWeave, 0.75, 0.04);
      const brass = getMat("stoolBrass", 0xd4af37, 0.3, 0.8);
      addCyl(g, 0.18, 0.22, 0.04, 12, 0, 0.02, 0, steel);
      addCyl(g, 0.035, 0.04, 0.52, 10, 0, 0.28, 0, steel);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 8, 16), brass);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.22, 0);
      g.add(ring);
      addCyl(g, 0.18, 0.17, 0.09, 12, 0, 0.56, 0, seat);
      break;
    }

    case "BED": {
      const frame = getTexMat("bedWood", 0x78350f, propTex?.woodGrain, 0.74, 0.05);
      const mattress = getTexMat("bedSheet", 0xf1f5f9, propTex?.fabricWeave, 0.9, 0.0);
      const duvet = getTexMat("bedDuvet", 0x2563eb, propTex?.fabricWeave, 0.86, 0.02);
      const pillow = getMat("bedPillow", 0xffffff, 0.9, 0.0);
      addBox(g, 0.82, 0.18, 0.92, 0, 0.15, 0, frame);
      addBox(g, 0.82, 0.44, 0.06, 0, 0.34, -0.44, frame);
      addBox(g, 0.82, 0.22, 0.05, 0, 0.24, 0.44, frame);
      addBox(g, 0.76, 0.14, 0.84, 0, 0.29, 0, mattress);
      addBox(g, 0.78, 0.09, 0.56, 0, 0.36, 0.14, duvet);
      addBox(g, 0.32, 0.11, 0.18, -0.18, 0.39, -0.28, pillow);
      addBox(g, 0.32, 0.11, 0.18, 0.18, 0.39, -0.28, pillow);
      break;
    }

    case "BOOKSHELF": {
      const wood = getTexMat("bsWood", 0x6b3f1e, propTex?.woodGrain, 0.74, 0.05);
      addBox(g, 0.78, 1.38, 0.05, 0, 0.69, -0.14, wood);
      addBox(g, 0.05, 1.38, 0.32, -0.37, 0.69, 0, wood);
      addBox(g, 0.05, 1.38, 0.32, 0.37, 0.69, 0, wood);
      const bookColors = [0x991b1b, 0x1e40af, 0x166534, 0xb45309, 0x581c87, 0x334155];
      for (let tier = 0; tier < 4; tier++) {
        const sy = 0.06 + tier * 0.34;
        addBox(g, 0.76, 0.04, 0.32, 0, sy, 0, wood);
        if (tier < 3) {
          for (let i = 0; i < 6; i++) {
            const bh = 0.18 + ((tier + i) % 3) * 0.03;
            addBox(
              g,
              0.08,
              bh,
              0.20,
              -0.26 + i * 0.105,
              sy + 0.02 + bh / 2,
              0.02,
              getMat(`bk_${(tier + i) % bookColors.length}`, bookColors[(tier + i) % bookColors.length]!, 0.82, 0.02),
              false,
            );
          }
        }
      }
      addBox(g, 0.80, 0.05, 0.34, 0, 1.38, 0, wood);
      break;
    }

    case "PEW": {
      const wood = getTexMat("pewWood", 0x6d3b1a, propTex?.woodGrain, 0.72, 0.05);
      addBox(g, 0.90, 0.06, 0.36, 0, 0.34, 0, wood);
      addBox(g, 0.90, 0.36, 0.05, 0, 0.54, -0.15, wood);
      addBox(g, 0.90, 0.04, 0.08, 0, 0.50, -0.19, wood, false);
      addBox(g, 0.06, 0.62, 0.40, -0.43, 0.31, -0.02, wood);
      addBox(g, 0.06, 0.62, 0.40, 0.43, 0.31, -0.02, wood);
      break;
    }

    case "WORKBENCH": {
      const steel = getTexMat("wbSteel", 0x475569, propTex?.brushedSteel, 0.5, 0.65);
      const top = getTexMat("wbWood", 0x92400e, propTex?.woodGrain, 0.78, 0.05);
      const vise = getMat("wbVise", 0x1d4ed8, 0.4, 0.6);
      for (const sx of [-0.38, 0.38]) {
        for (const sz of [-0.20, 0.20]) {
          addBox(g, 0.05, 0.64, 0.05, sx, 0.32, sz, steel);
        }
      }
      addBox(g, 0.88, 0.08, 0.52, 0, 0.66, 0, top);
      addBox(g, 0.84, 0.40, 0.04, 0, 0.88, -0.23, steel);
      addBox(g, 0.14, 0.12, 0.16, 0.30, 0.75, 0.18, vise);
      break;
    }

    case "DESK": {
      const wood = getTexMat("deskWood", 0x78350f, propTex?.woodGrain, 0.7, 0.05);
      const blotter = getMat("deskBlotter", 0x1e293b, 0.88, 0.04);
      const lamp = getMat("deskLamp", 0xfef08a, 0.2, 0.2, 0xfbbf24, 1.3);
      addBox(g, 0.88, 0.06, 0.52, 0, 0.62, 0, wood);
      addBox(g, 0.28, 0.58, 0.46, -0.28, 0.29, 0, wood);
      addBox(g, 0.06, 0.58, 0.46, 0.38, 0.29, 0, wood);
      addBox(g, 0.42, 0.015, 0.28, 0.08, 0.66, 0.04, blotter, false);
      addCyl(g, 0.02, 0.02, 0.22, 6, 0.32, 0.74, -0.14, blotter, false);
      addCyl(g, 0.07, 0.09, 0.08, 8, 0.32, 0.84, -0.14, lamp, false);
      break;
    }

    case "CRATE_STACK": {
      const wood = getTexMat("crateWood", 0x92400e, propTex?.woodGrain, 0.85, 0.02);
      const strap = getMat("crateStrap", 0x334155, 0.5, 0.6);
      addBox(g, 0.58, 0.46, 0.54, -0.10, 0.23, 0, wood);
      addBox(g, 0.60, 0.05, 0.56, -0.10, 0.23, 0, strap, false);
      addBox(g, 0.44, 0.38, 0.42, 0.08, 0.65, -0.02, wood, true, 0, 0.22, 0);
      break;
    }

    case "TREE": {
      const trunk = getTexMat("treeTrunk", 0x5c3a21, propTex?.woodGrain, 0.9, 0.02);
      const sec = opts?.sectorId ?? 1;
      const crownHex =
        sec === 3 ? 0x166534 : sec === 6 ? 0x14532d : sec === 4 ? 0x15803d : 0x1b7a3d;
      const crownHexAlt = sec === 3 ? 0x22c55e : 0x16a34a;
      const foliageA = getMat(`folA_${crownHex}`, crownHex, 0.88, 0.02);
      const foliageB = getMat(`folB_${crownHexAlt}`, crownHexAlt, 0.88, 0.02);
      addCyl(g, 0.11, 0.18, 1.05, 8, 0, 0.525, 0, trunk);
      addSphere(g, 0.52, 0, 1.48, 0, foliageA);
      addSphere(g, 0.38, -0.28, 1.38, 0.20, foliageB);
      addSphere(g, 0.36, 0.26, 1.42, -0.18, foliageB);
      addSphere(g, 0.30, 0.06, 1.82, 0.05, foliageA);
      break;
    }

    case "BENCH": {
      const wood = getTexMat("benchWood", 0x92400e, propTex?.woodGrain, 0.78, 0.04);
      const iron = getMat("benchIron", 0x1e293b, 0.45, 0.7);
      addBox(g, 0.88, 0.05, 0.14, 0, 0.34, 0.08, wood);
      addBox(g, 0.88, 0.05, 0.14, 0, 0.34, -0.09, wood);
      addBox(g, 0.88, 0.11, 0.05, 0, 0.52, -0.18, wood, true, -0.18, 0, 0);
      addBox(g, 0.88, 0.11, 0.05, 0, 0.66, -0.21, wood, true, -0.18, 0, 0);
      for (const sx of [-0.38, 0.38]) {
        addBox(g, 0.06, 0.36, 0.36, sx, 0.18, 0, iron);
        addBox(g, 0.05, 0.14, 0.28, sx, 0.44, -0.02, iron);
      }
      break;
    }

    case "TRASH_CAN": {
      const steel = getTexMat("trashSteel", 0x475569, propTex?.brushedSteel, 0.45, 0.68);
      const lid = getMat("trashLid", 0x1e293b, 0.5, 0.6);
      addCyl(g, 0.20, 0.18, 0.58, 10, 0, 0.29, 0, steel);
      addCyl(g, 0.22, 0.21, 0.08, 10, 0, 0.62, 0, lid);
      addBox(g, 0.18, 0.06, 0.08, 0, 0.68, 0.04, steel, false);
      break;
    }

    case "HYDRANT": {
      const red = getMat("hydRed", 0xdc2626, 0.45, 0.35);
      const cap = getMat("hydCap", 0xe2e8f0, 0.3, 0.8);
      addCyl(g, 0.15, 0.19, 0.08, 10, 0, 0.04, 0, red);
      addCyl(g, 0.11, 0.12, 0.42, 10, 0, 0.28, 0, red);
      addSphere(g, 0.115, 0, 0.50, 0, red);
      addCyl(g, 0.04, 0.04, 0.30, 8, 0, 0.36, 0, cap, false, 0, 0, Math.PI / 2);
      addCyl(g, 0.04, 0.04, 0.10, 6, 0, 0.62, 0, cap, false);
      break;
    }

    case "LAMP_POST": {
      const iron = getMat("lpIron", 0x1e293b, 0.42, 0.72);
      const glass = getMat("lpBulb", 0xfef08a, 0.12, 0.05, 0xfde047, 1.85);
      addCyl(g, 0.11, 0.16, 0.24, 8, 0, 0.12, 0, iron);
      addCyl(g, 0.045, 0.07, 2.05, 8, 0, 1.24, 0, iron);
      addBox(g, 0.36, 0.06, 0.06, 0.15, 2.26, 0, iron);
      addBox(g, 0.24, 0.22, 0.24, 0.28, 2.12, 0, glass, false);
      addBox(g, 0.30, 0.06, 0.30, 0.28, 2.26, 0, iron, false);
      break;
    }

    case "BOLLARD": {
      const body = getMat("bolDark", 0x334155, 0.45, 0.65);
      const stripe = getMat("bolYel", 0xfacc15, 0.38, 0.2, 0xeab308, 0.25);
      addCyl(g, 0.08, 0.095, 0.56, 10, 0, 0.28, 0, body);
      addCyl(g, 0.085, 0.085, 0.12, 10, 0, 0.42, 0, stripe, false);
      addSphere(g, 0.08, 0, 0.56, 0, body);
      break;
    }

    case "SHIPPING_CRATE": {
      const steel = getTexMat("shipCorrugated", 0x9a3412, propTex?.corrugatedMetal, 0.62, 0.42);
      const frame = getMat("shipFrame", 0x451a03, 0.58, 0.55);
      addBox(g, 0.90, 0.92, 0.82, 0, 0.46, 0, steel);
      for (const sx of [-0.44, 0.44]) {
        for (const sz of [-0.40, 0.40]) {
          addBox(g, 0.06, 0.94, 0.06, sx, 0.47, sz, frame, false);
        }
      }
      break;
    }

    case "GRAVESTONE": {
      const stone = getTexMat("grvStone", 0x94a3b8, propTex?.carvedStone, 0.85, 0.06);
      const trim = getMat("grvTrim", 0x475569, 0.82, 0.08);
      addBox(g, 0.48, 0.12, 0.28, 0, 0.06, 0, trim);
      addBox(g, 0.36, 0.66, 0.16, 0, 0.45, 0, stone);
      addBox(g, 0.26, 0.10, 0.14, 0, 0.82, 0, stone);
      addBox(g, 0.05, 0.28, 0.03, 0, 0.52, 0.08, trim, false);
      addBox(g, 0.16, 0.05, 0.03, 0, 0.56, 0.08, trim, false);
      break;
    }

    case "TORII_GATE": {
      const verm = getMat("toriiVerm", 0xdc2626, 0.55, 0.08);
      const dark = getMat("toriiDark", 0x7f1d1d, 0.55, 0.08);
      const stone = getTexMat("toriiStone", 0x64748b, propTex?.carvedStone, 0.85, 0.05);
      const gold = getMat("toriiGold", 0xd4af37, 0.35, 0.75);
      for (const sx of [-0.62, 0.62]) {
        addCyl(g, 0.15, 0.18, 0.26, 10, sx, 0.13, 0, stone);
        addCyl(g, 0.095, 0.11, 2.15, 10, sx, 1.24, 0, verm);
      }
      addBox(g, 1.56, 0.12, 0.12, 0, 1.88, 0, verm);
      addBox(g, 1.88, 0.16, 0.20, 0, 2.24, 0, verm);
      addBox(g, 2.08, 0.14, 0.26, 0, 2.38, 0, dark);
      addBox(g, 0.22, 0.28, 0.08, 0, 2.08, 0.06, gold, false);
      break;
    }

    case "LIGHTHOUSE_BEACON": {
      const white = getMat("lhWhite", 0xf1f5f9, 0.62, 0.08);
      const red = getMat("lhRed", 0xdc2626, 0.62, 0.08);
      const rail = getMat("lhRail", 0x334155, 0.45, 0.65);
      const glass = getGlassMat(matCache, "lhGlass", 0xbae6fd, 0.45, 0x22d3ee, 0.65);
      const core = getMat("lhCore", 0xe0f2fe, 0.1, 0.1, 0x22d3ee, 2.6);
      addCyl(g, 0.46, 0.56, 1.35, 12, 0, 0.675, 0, white);
      addCyl(g, 0.40, 0.46, 1.25, 12, 0, 1.975, 0, red);
      addCyl(g, 0.34, 0.40, 1.25, 12, 0, 3.225, 0, white);
      addCyl(g, 0.52, 0.48, 0.12, 12, 0, 3.90, 0, rail);
      addCyl(g, 0.28, 0.28, 0.68, 10, 0, 4.30, 0, glass, false);
      addSphere(g, 0.18, 0, 4.30, 0, core, false);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.36, 10), red);
      roof.position.set(0, 4.82, 0);
      g.add(roof);
      break;
    }

    case "AC_UNIT": {
      const body = getTexMat("acBody", 0xcbd5e1, propTex?.brushedSteel, 0.55, 0.42);
      const grille = getMat("acGrille", 0x1e293b, 0.6, 0.5);
      addBox(g, 0.60, 0.44, 0.38, 0, 0.22, 0, body);
      addCyl(g, 0.14, 0.14, 0.04, 12, -0.10, 0.22, 0.19, grille, false, Math.PI / 2, 0, 0);
      addBox(g, 0.14, 0.30, 0.03, 0.18, 0.22, 0.19, grille, false);
      break;
    }

    case "TICKET_GATE": {
      const body = getTexMat("tgSteel", 0xcbd5e1, propTex?.brushedSteel, 0.32, 0.78);
      const ic = getMat("tgIc", 0x38bdf8, 0.2, 0.1, 0x0ea5e9, 1.3);
      const flap = getGlassMat(matCache, "tgFlap", 0xf87171, 0.62, 0xdc2626, 0.45);
      for (const sx of [-0.30, 0.30]) {
        addBox(g, 0.16, 0.86, 0.64, sx, 0.43, 0, body);
        addBox(g, 0.12, 0.03, 0.16, sx, 0.88, 0.20, ic, false);
      }
      addBox(g, 0.24, 0.44, 0.04, -0.12, 0.50, 0, flap, false);
      addBox(g, 0.24, 0.44, 0.04, 0.12, 0.50, 0, flap, false);
      break;
    }

    default:
      return false;
  }

  parent.add(g);
  return true;
}
