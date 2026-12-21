import * as THREE from "three";
import type { BuildingDefinition } from "@hgw/shared";
import type { AnimatedInteractableMarker, PropMatGetter } from "./transitAndKioskModels.js";
import type { PropTexturePack } from "./propTextures.js";

const FLOOR_H = 2.6;

export interface HotelTextureCache {
  marquee: THREE.CanvasTexture;
  badge: THREE.CanvasTexture;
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

export function createHotelTextureCache(): HotelTextureCache {
  const marquee = makeTex(384, 112, (ctx, w, h) => {
    ctx.fillStyle = "#101728";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 40px serif";
    ctx.fillText("HOTEL", w / 2, 42);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 19px sans-serif";
    ctx.fillText("REST · NIGHT 18–06", w / 2, 82);
  });

  const badge = makeTex(448, 108, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(10, 14, 24, 0.86)";
    ctx.beginPath();
    ctx.roundRect(22, 12, w - 44, h - 24, 22);
    ctx.fill();
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText("HOTEL · REST", w / 2, 42);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("Safe Sleep (18:00–06:00)", w / 2, 74);
  });

  return {
    marquee,
    badge,
    dispose: () => {
      marquee.dispose();
      badge.dispose();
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

function resolvePrimaryDoor(b: BuildingDefinition): {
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

export function buildHotelLandmark3D({
  building,
  l0Walls,
  l0Interior,
  l0CeilingCap,
  l2RoofGroup,
  hBonus,
  mat,
  texCache,
  propTex,
  animatedOut,
}: {
  building: BuildingDefinition;
  l0Walls: THREE.Group;
  l0Interior: THREE.Group;
  l0CeilingCap: THREE.Group;
  l2RoofGroup: THREE.Group;
  hBonus: number;
  mat: PropMatGetter;
  texCache: HotelTextureCache;
  propTex: PropTexturePack;
  animatedOut: AnimatedInteractableMarker[];
}): void {
  const { doorX, doorY, yaw, outX, outY } = resolvePrimaryDoor(building);
  const cx = building.x + building.width / 2;
  const cz = building.y + building.height / 2;

  const front = new THREE.Group();
  front.position.set(doorX + 0.5, 0, doorY + 0.5);
  front.rotation.y = yaw;

  // Brass-trimmed navy porte-cochère entrance canopy
  const canopyMat = mat("hotelCanopy", 0x172554);
  const brassMat = mat("hotelBrass", 0xd4af37, { emissive: 0xb45309, emissiveIntensity: 0.25 });
  const sconceGlow = mat("hotelSconce", 0xfef3c7, { emissive: 0xf59e0b, emissiveIntensity: 1.25 });

  addBox(front, 2.45, 0.16, 1.15, 0, 2.28, 0.96, canopyMat);
  addBox(front, 2.52, 0.08, 1.20, 0, 2.22, 0.96, brassMat, false);
  // Two slender brass support columns
  addBox(front, 0.09, 2.20, 0.09, -1.04, 1.10, 1.38, brassMat);
  addBox(front, 0.09, 2.20, 0.09, 1.04, 1.10, 1.38, brassMat);

  // Twin warm entrance wall sconces
  for (const sx of [-0.82, 0.82]) {
    addBox(front, 0.14, 0.28, 0.14, sx, 1.56, 0.72, sconceGlow, false);
    addBox(front, 0.18, 0.06, 0.18, sx, 1.72, 0.72, brassMat, false);
  }

  // Illuminated "HOTEL" marquee signboard
  const marqueeMat = new THREE.MeshStandardMaterial({
    map: texCache.marquee,
    emissive: 0xf59e0b,
    emissiveMap: texCache.marquee,
    emissiveIntensity: 0.55,
    roughness: 0.38,
  });
  const sideMat = mat("hotelSignSide", 0x0f172a);
  const marquee = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.58, 0.12), [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    marqueeMat,
    marqueeMat,
  ]);
  marquee.position.set(0, 2.72, 0.72);
  marquee.castShadow = true;
  front.add(marquee);

  l0Walls.add(front);

  // Subtle pulsing warm-gold entrance floor ring
  const entX = doorX + 0.5 + outX * 0.95;
  const entZ = doorY + 0.5 + outY * 0.95;
  const entRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.60, 26),
    new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  entRing.rotation.x = -Math.PI / 2;
  entRing.position.set(entX, 0.044, entZ);
  l0Walls.add(entRing);

  // Warm woven lobby rug inside L0 interior (non-blocking ground decal)
  const rugW = Math.max(1.8, Math.min(3.6, building.width - 2.6));
  const rugD = Math.max(1.4, Math.min(2.8, building.height - 2.6));
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(rugW, rugD),
    new THREE.MeshStandardMaterial({
      map: propTex.rugPattern,
      roughness: 0.92,
      metalness: 0.02,
      depthWrite: false,
    }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(cx, 0.028, cz);
  l0Interior.add(rug);

  // Compact floating "HOTEL · REST" badges on L0 cap & L2 roof
  const l0Badge = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texCache.badge, transparent: true, depthTest: false }),
  );
  const l0BadgeY = FLOOR_H + 1.15;
  l0Badge.scale.set(3.55, 0.86, 1);
  l0Badge.position.set(cx, l0BadgeY, cz);
  l0Badge.renderOrder = 9;
  l0CeilingCap.add(l0Badge);

  const l2Badge = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texCache.badge, transparent: true, depthTest: false }),
  );
  const l2BadgeY = FLOOR_H * 2 + 1.45 + hBonus;
  l2Badge.scale.set(3.85, 0.92, 1);
  l2Badge.position.set(cx, l2BadgeY, cz);
  l2Badge.renderOrder = 9;
  l2RoofGroup.add(l2Badge);

  const phaseOffset = cx * 0.19 + cz * 0.29;
  animatedOut.push({
    ringMesh: entRing,
    ringBaseOpacity: 0.62,
    badgeSprite: l0Badge,
    badgeBaseY: l0BadgeY,
    phaseOffset,
  });
  animatedOut.push({
    badgeSprite: l2Badge,
    badgeBaseY: l2BadgeY,
    phaseOffset: phaseOffset + 0.6,
  });
}
