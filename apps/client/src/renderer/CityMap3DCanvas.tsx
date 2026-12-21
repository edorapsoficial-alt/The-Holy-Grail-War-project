import { memo, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ALL_HEIGHT_LAYERS,
  CHAT_SPEECH_RADIUS,
  CHAT_WHISPER_RADIUS,
  INSPECT_BOUNDED_SCAN_RADIUS,
  SHOP_DEFINITIONS,
  canObserverSeeLayer,
  canSpawnGiantHorrorAt,
  computeSmokeBlockedTileKeys,
  computeVisibleTiles,
  findShortestPath,
  getBuildingAt,
  getCivilianAppearance,
  getGiantHorrorFootprintTiles,
  getLayerGrid,
  getLineTilesInDirection,
  getSectorAt,
  getShopNpcTrafficTier,
  getStairDestination,
  getTileAt,
  hasLineOfSight,
  isPosInsideBuildingInterior,
  isPosOnBuildingFootprint,
  isPosWithinBoundedAura,
  isPublicNamedBuilding,
  isTileWalkable,
  isValidArtoriaLeapTarget,
  tileKey,
  type BuildingDefinition,
  type CivilianAppearance,
  type ClientTurnReplay,
  type GridCoord,
  type HeightLayer,
  type InsectPlagueZone,
  type MapProp,
  type MercurySensorRecord,
  type ScorchedGroundZone,
  type SectorMapData,
  type ServantClass,
  type ServantVisualState,
  type ShopType,
  type SpySwarmRecord,
  type TileKind,
  type VisibleFootprintMark,
} from "@hgw/shared";
import type { IsoMapCanvasProps, LightingPreviewMode, MapUnitRenderInfo } from "./mapRendererTypes.js";
import { requestServantStandeeTexture } from "./lazyServantSprites.js";
import { createCivilianStandeeCanvasTexture } from "./civilianSprites.js";
import { createCityTexturePack, type BuildingFacadeStyleKey } from "./cityTextures.js";
import { buildRichProp3D, type GetPropMaterialFn } from "./buildingProps3D.js";
import {
  buildBusStop3D,
  buildFerryDock3D,
  buildNewsstand3D,
  buildSubwayEntrance3D,
  buildSubwayStationTrain3D,
  createLandmarkTextureCache,
  type AnimatedInteractableMarker,
  type LandmarkTextureCache,
  type PropMatGetter,
} from "./transitAndKioskModels.js";
import {
  SHOP_VISUAL_THEMES,
  buildShopCounterBeacon3D,
  buildShopStorefront3D,
  createShopTextureCache,
} from "./shopLandmarkModels.js";
import { createPropTexturePack, type PropTexturePack } from "./propTextures.js";
import {
  buildHotelLandmark3D,
  createHotelTextureCache,
} from "./hotelLandmarkModels.js";
import {
  buildBoundedFieldTierVisuals3D,
  buildVacantBaseInterior3D,
} from "./boundedFieldVisuals3D.js";
import { buildCityScenarioDetails3D } from "./cityScenarioDetails3D.js";
import {
  createCoastDistanceTexture,
  createStylizedWaterMaterial,
} from "./waterShader3D.js";
import {
  CharacterRigManager,
  type RigAnimClip,
  type RigEntitySpec,
} from "./characterRigAnimator.js";
import {
  FP_CAMERA_NEAR,
  FP_DEFAULT_FOV,
  FP_DEFAULT_PITCH,
  TACTICAL_CAMERA_FOV,
  TACTICAL_CAMERA_NEAR,
  applyFirstPersonLookDrag,
  clampFpFov,
  computeFirstPersonLookTarget,
  getFirstPersonEyeHeight,
  isFirstPersonRayHitValid,
  type CameraViewMode,
} from "./firstPersonCamera.js";
import {
  getGraphicsQualityConfig,
  type GraphicsQualityPreset,
  type RendererPerfStats,
} from "./graphicsQuality.js";

const FLOOR_H = 2.6;

interface SectorVisualTheme {
  streetHex: number;
  sidewalkHex: number;
  parkHex: number;
  bridgeHex: number;
  accentHex: number;
  trimHex: number;
}

const SECTOR_THEMES: Record<number, SectorVisualTheme> = {
  1: { streetHex: 0x1b2232, sidewalkHex: 0x3b485e, parkHex: 0x1f5940, bridgeHex: 0x475569, accentHex: 0x22d3ee, trimHex: 0xf472b6 }, // Commercial
  2: { streetHex: 0x262624, sidewalkHex: 0x44403c, parkHex: 0x2f5233, bridgeHex: 0x57534e, accentHex: 0xd97706, trimHex: 0x9a3412 }, // Industrial
  3: { streetHex: 0x28362e, sidewalkHex: 0x4d4c43, parkHex: 0x15803d, bridgeHex: 0x57534e, accentHex: 0xdc2626, trimHex: 0x991b1b }, // Park & Temple
  4: { streetHex: 0x2d3340, sidewalkHex: 0x574c41, parkHex: 0x225438, bridgeHex: 0x64748b, accentHex: 0xf59e0b, trimHex: 0x94a3b8 }, // Riverfront
  5: { streetHex: 0x303a4a, sidewalkHex: 0x526075, parkHex: 0x1e563c, bridgeHex: 0x4b5563, accentHex: 0x38bdf8, trimHex: 0xe2e8f0 }, // Downtown / Clinic
  6: { streetHex: 0x1f2430, sidewalkHex: 0x3f4654, parkHex: 0x1d4d35, bridgeHex: 0x475569, accentHex: 0xa855f7, trimHex: 0xcbd5e1 }, // Church Hill
  7: { streetHex: 0x2a2933, sidewalkHex: 0x4b423c, parkHex: 0x22543d, bridgeHex: 0x57534e, accentHex: 0xb45309, trimHex: 0x7c2d12 }, // Residential
  8: { streetHex: 0x232d38, sidewalkHex: 0x5c4738, parkHex: 0x1f4e3c, bridgeHex: 0x6b4f3a, accentHex: 0x06b6d4, trimHex: 0xeab308 }, // Harbor / Docks
  9: { streetHex: 0x303947, sidewalkHex: 0x56606e, parkHex: 0x225438, bridgeHex: 0x4b5563, accentHex: 0xf43f5e, trimHex: 0xd6d3d1 }, // School District
};

function resolveServantSpriteId(servantId?: string, trueName?: string): string | undefined {
  if (servantId) return servantId;
  if (!trueName) return undefined;
  const lower = trueName.toLowerCase();
  if (lower.includes("artoria") || lower.includes("saber")) return "artoria";
  if (lower.includes("gilgamesh")) return "gilgamesh";
  if (lower.includes("diarmuid")) return "diarmuid";
  if (lower.includes("iskandar")) return "iskandar";
  if (lower.includes("gilles")) return "gilles";
  if (lower.includes("hassan")) return "hassan";
  if (lower.includes("lancelot")) return "lancelot";
  if (lower.includes("b.b") || lower === "bb") return "bb";
  return undefined;
}

function createLampGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(254, 240, 138, 0.55)");
  grad.addColorStop(0.45, "rgba(253, 224, 71, 0.22)");
  grad.addColorStop(1, "rgba(253, 224, 71, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeTutorialBeaconGroup(group: THREE.Group): void {
  for (const child of [...group.children]) {
    const meshOrSprite = child as THREE.Mesh | THREE.Sprite;
    if ("geometry" in meshOrSprite && meshOrSprite.geometry) {
      meshOrSprite.geometry.dispose();
    }
    const mat = meshOrSprite.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if ("map" in m && m.map && m.map instanceof THREE.Texture) {
          m.map.dispose();
        }
        m.dispose();
      }
    } else if (mat) {
      if ("map" in mat && mat.map && mat.map instanceof THREE.Texture) {
        mat.map.dispose();
      }
      mat.dispose();
    }
  }
  group.clear();
}

function disposeGroupChildren(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if (obj === group) return;
    const meshOrSprite = obj as THREE.Mesh | THREE.Sprite;
    if (
      "geometry" in meshOrSprite &&
      meshOrSprite.geometry &&
      !meshOrSprite.geometry.userData?.pooled
    ) {
      meshOrSprite.geometry.dispose();
    }
    const mat = meshOrSprite.material;
    if (!mat) return;
    const list = Array.isArray(mat) ? mat : [mat];
    for (const m of list) {
      if ("map" in m && m.map instanceof THREE.Texture && !m.map.userData?.pooled) {
        m.map.dispose();
      }
      if (!m.userData?.pooled) {
        m.dispose();
      }
    }
  });
  group.clear();
}

const DECORATIVE_MICRO_PROP_KINDS = new Set<string>([
  "TRASH_CAN",
  "BOLLARD",
  "PLANTER_BOX",
  "AC_UNIT",
  "HYDRANT",
  "FLOWER_STAND",
]);

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const meshOrSprite = obj as THREE.Mesh | THREE.Sprite;
    if ("geometry" in meshOrSprite && meshOrSprite.geometry) {
      meshOrSprite.geometry.dispose();
    }
    const mat = meshOrSprite.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if ("map" in m && m.map && m.map instanceof THREE.Texture) {
          m.map.dispose();
        }
        m.dispose();
      }
    } else if (mat) {
      if ("map" in mat && mat.map && mat.map instanceof THREE.Texture) {
        mat.map.dispose();
      }
      mat.dispose();
    }
  });
  root.clear();
}

interface SenseMagicActiveEffect {
  group: THREE.Group;
  startMs: number;
  durationMs: number;
  kind: "WAVE" | "PING";
  maxRadius: number;
  inLos?: boolean;
  primaryMat: THREE.MeshBasicMaterial;
  primaryBaseOpacity: number;
  secondaryMat?: THREE.MeshBasicMaterial;
  secondaryBaseOpacity?: number;
  discMat?: THREE.MeshBasicMaterial;
  discBaseOpacity?: number;
  ringGroup?: THREE.Group;
  labelSprite?: THREE.Sprite;
  labelMat?: THREE.SpriteMaterial;
  labelBaseY?: number;
}

function createTutorialBeaconLabelTexture(
  label: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const text = `▼ ${label}`;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = "bold 32px Inter, Segoe UI, system-ui, sans-serif";
  const measured = ctx.measureText(text).width;
  const pillW = Math.min(492, Math.max(180, measured + 56));
  const pillH = 72;
  const x = (canvas.width - pillW) / 2;
  const y = (canvas.height - pillH) / 2;
  const r = 36;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + pillW - r, y);
  ctx.quadraticCurveTo(x + pillW, y, x + pillW, y + r);
  ctx.lineTo(x + pillW, y + pillH - r);
  ctx.quadraticCurveTo(x + pillW, y + pillH, x + pillW - r, y + pillH);
  ctx.lineTo(x + r, y + pillH);
  ctx.quadraticCurveTo(x, y + pillH, x, y + pillH - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = "rgba(11, 14, 20, 0.92)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = "#fef08a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1, pillW - 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createZocTileMaterial(timeUniform: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float edge = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5));
        float border = smoothstep(0.36, 0.48, edge);
        float scan = 0.5 + 0.5 * sin((vUv.x + vUv.y) * 14.0 - uTime * 4.2);
        float pulse = 0.65 + 0.35 * sin(uTime * 3.2);
        vec3 col = mix(vec3(0.88, 0.11, 0.28), vec3(0.98, 0.45, 0.52), border * 0.65 + scan * 0.2);
        float alpha = (0.16 + border * 0.38 + scan * 0.08) * pulse;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createTetherRingMaterial(timeUniform: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float ang = atan(c.y, c.x);
        float dash = 0.5 + 0.5 * sin(ang * 24.0 + uTime * 2.5);
        float pulse = 0.72 + 0.28 * sin(uTime * 3.0);
        vec3 col = mix(vec3(0.08, 0.72, 0.85), vec3(0.4, 0.92, 0.98), dash);
        gl_FragColor = vec4(col, (0.35 + 0.45 * dash) * pulse);
      }
    `,
  });
}

function createAoeTileMaterial(timeUniform: { value: number }, valid: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uColor: { value: new THREE.Color(valid ? 0xfacc15 : 0xef4444) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float dist = length(vUv - 0.5) * 2.0;
        float ring = smoothstep(0.65, 0.92, dist);
        float pulse = 0.72 + 0.28 * sin(uTime * 5.0);
        float alpha = (0.22 + ring * 0.36) * pulse;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

const TILE_HEX: Record<TileKind, number> = {
  EMPTY: 0x000000,
  STREET: 0x222938,
  SIDEWALK: 0x374151,
  PARK: 0x225438,
  WATER: 0x133554,
  BRIDGE: 0x4b5563,
  FLOOR_INTERIOR: 0x4b4237,
  BALCONY: 0x475569,
  ROOF: 0x4b3f40,
  SUBWAY_PLATFORM: 0x334155,
  RAIL_TRACK: 0x111827,
  STAIRS_UP: 0xd97706,
  STAIRS_DOWN: 0x0891b2,
  DOOR: 0x855e36,
  WALL: 0x2b3342,
};

function createGridTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createTextBadgeTexture(
  text: string,
  color = "#f4ecd8",
  bg = "rgba(11, 14, 20, 0.72)",
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "bold 30px sans-serif";
  const metrics = ctx.measureText(text);
  const w = Math.min(490, Math.max(120, metrics.width + 36));
  const x = (512 - w) / 2;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, 18, w, 58, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStandeeTexture(opts: {
  topLabel?: string;
  topColor?: string;
  bodyHex: number;
  ringHex: number;
  badgeText?: string;
  jacketHex?: number;
  hairHex?: number;
  hatHex?: number | null;
  sprinted?: boolean;
  hp?: number;
  hpMax?: number;
  shield?: number;
}): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  const hexCss = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

  // Shadow oval
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(128, 232, 38, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body capsule
  ctx.fillStyle = hexCss(opts.jacketHex ?? opts.bodyHex);
  ctx.strokeStyle = hexCss(opts.ringHex);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(96, 126, 64, 98, 22);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = "#f4d7b8";
  ctx.beginPath();
  ctx.arc(128, 108, 24, 0, Math.PI * 2);
  ctx.fill();

  // Hair / Hat
  ctx.fillStyle = hexCss(opts.hatHex ?? opts.hairHex ?? 0x1e293b);
  ctx.beginPath();
  ctx.arc(128, 100, 24, Math.PI, 0);
  ctx.fill();
  if (opts.hatHex !== null && opts.hatHex !== undefined) {
    ctx.fillRect(98, 96, 60, 7);
  }

  // Class badge on chest
  if (opts.badgeText) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.badgeText, 128, 174);
  }

  // HP Bar
  let labelY = 58;
  if (typeof opts.hp === "number" && typeof opts.hpMax === "number" && opts.hpMax > 0) {
    const pct = Math.max(0, Math.min(1, opts.hp / opts.hpMax));
    ctx.fillStyle = "rgba(11,14,20,0.88)";
    ctx.fillRect(68, 66, 120, 14);
    ctx.fillStyle = pct > 0.5 ? "#22c55e" : pct > 0.25 ? "#f59e0b" : "#ef4444";
    ctx.fillRect(70, 68, Math.round(116 * pct), 10);
    if (opts.shield && opts.shield > 0) {
      const sp = Math.min(1, opts.shield / opts.hpMax);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(70, 68, Math.round(116 * sp), 4);
    }
    labelY = 44;
  }

  // Top Nameplate
  if (opts.topLabel) {
    ctx.font = "bold 22px sans-serif";
    const text = opts.sprinted ? `${opts.topLabel} ⚡` : opts.topLabel;
    const tw = Math.min(246, ctx.measureText(text).width + 20);
    ctx.fillStyle = "rgba(10, 14, 22, 0.78)";
    ctx.beginPath();
    ctx.roundRect(128 - tw / 2, labelY - 16, tw, 30, 8);
    ctx.fill();
    ctx.fillStyle = opts.topColor ?? "#f4ecd8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, labelY);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SERVANT_CLASS_SHORT: Record<ServantClass, string> = {
  SABER: "S",
  ARCHER: "A",
  LANCER: "L",
  RIDER: "R",
  CASTER: "C",
  ASSASSIN: "As",
  BERSERKER: "B",
  EXTRA: "Ex",
};

const SERVANT_CLASS_COLOR: Record<ServantClass, number> = {
  SABER: 0x3b82f6,
  ARCHER: 0xef4444,
  LANCER: 0x06b6d4,
  RIDER: 0xa855f7,
  CASTER: 0x6366f1,
  ASSASSIN: 0x64748b,
  BERSERKER: 0xf97316,
  EXTRA: 0xfacc15,
};

function addBoxMesh(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
  uvScale?: [number, number],
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (uvScale) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uvScale[0], uv.getY(i) * uvScale[1]);
    }
    uv.needsUpdate = true;
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function getChairFacingYaw(
  prop: MapProp,
  propByPos?: Map<string, MapProp>,
): number {
  if (!propByPos) return 0;
  const targets = new Set(["TABLE", "DESK", "COUNTER"]);
  const check = (dx: number, dy: number) => {
    const nb = propByPos.get(`${prop.x + dx},${prop.y + dy},${prop.z}`);
    return nb ? targets.has(nb.kind) : false;
  };
  // Default backrest is at -Z (local), so it faces +Z (South, dy=+1)
  if (check(0, 1)) return 0;
  if (check(0, -1)) return Math.PI;
  if (check(1, 0)) return Math.PI / 2;
  if (check(-1, 0)) return -Math.PI / 2;
  return 0;
}

function addProp3D(
  parent: THREE.Group,
  prop: MapProp,
  lampGlowGroup: THREE.Group | null,
  matCache: Map<string, THREE.Material>,
  propByPos?: Map<string, MapProp>,
  lampGlowTex?: THREE.CanvasTexture,
  map?: SectorMapData,
  landmarkTexCache?: LandmarkTextureCache,
  animatedInteractables?: AnimatedInteractableMarker[],
  propTex?: PropTexturePack,
) {
  const getRichMat: GetPropMaterialFn = (
    key,
    color,
    roughness = 0.72,
    metalness = 0.1,
    emissive = 0x000000,
    emissiveIntensity = 0,
  ) => {
    const fullKey = `${key}_${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}`;
    let m = matCache.get(fullKey) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity,
      });
      matCache.set(fullKey, m);
    }
    return m;
  };
  if (prop.z === 0 && lampGlowGroup) {
    const addStreetGlowPool = (
      cacheKey: string,
      color: number,
      size: number,
      opacity: number,
    ) => {
      let poolMat = matCache.get(cacheKey);
      if (!poolMat) {
        poolMat = new THREE.MeshBasicMaterial({
          map: lampGlowTex ?? null,
          color,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        matCache.set(cacheKey, poolMat);
      }
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(size, size), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(prop.x + 0.5, prop.z * FLOOR_H + 0.035, prop.y + 0.5);
      lampGlowGroup.add(pool);
    };

    if (prop.kind === "NEON_STREET_SIGN") {
      const isMagenta = (prop.x + prop.y) % 2 === 0;
      addStreetGlowPool(
        isMagenta ? "neonStreetGlowMagenta" : "neonStreetGlowCyan",
        isMagenta ? 0xec4899 : 0x06b6d4,
        4.6,
        0.62,
      );
    } else if (prop.kind === "NEON_ARCH_SIGN") {
      const isCyan = (prop.x + prop.y) % 2 === 0;
      addStreetGlowPool(
        isCyan ? "neonArchGlowCyan" : "neonArchGlowMagenta",
        isCyan ? 0x22d3ee : 0xe879f9,
        5.4,
        0.68,
      );
    } else if (prop.kind === "PAPER_LANTERN_POST") {
      addStreetGlowPool("paperLanternGlow", 0xf59e0b, 3.6, 0.66);
    } else if (prop.kind === "STONE_LANTERN") {
      addStreetGlowPool("stoneLanternGlow", 0xfbbf24, 3.2, 0.58);
    } else if (prop.kind === "FLOODLIGHT_TOWER") {
      addStreetGlowPool("floodlightTowerGlow", 0xe0f2fe, 6.8, 0.74);
    }
  }

  const propSectorId = map ? getSectorAt(map, prop.x, prop.y)?.id : undefined;
  const propYaw = getChairFacingYaw(prop, propByPos);
  if (
    buildRichProp3D(parent, prop, matCache, getRichMat, {
      yaw: propYaw,
      sectorId: propSectorId,
      propTex,
    })
  ) {
    return;
  }

  const mat = (key: string, color: number, opts?: { emissive?: number; emissiveIntensity?: number; transparent?: boolean; opacity?: number }) => {
    const fullKey = `${key}_${color}`;
    let m = matCache.get(fullKey);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.72,
        metalness: 0.1,
        emissive: opts?.emissive ?? 0x000000,
        emissiveIntensity: opts?.emissiveIntensity ?? 0,
        transparent: opts?.transparent ?? false,
        opacity: opts?.opacity ?? 1,
      });
      matCache.set(fullKey, m);
    }
    return m;
  };

  const px = prop.x + 0.5;
  const py = prop.z * FLOOR_H;
  const pz = prop.y + 0.5;

  switch (prop.kind) {
    case "LAMP_POST": {
      addBoxMesh(parent, 0.1, 2.2, 0.1, px, py + 1.1, pz, mat("iron", 0x334155));
      const bulb = addBoxMesh(
        parent,
        0.26,
        0.24,
        0.26,
        px,
        py + 2.25,
        pz,
        mat("lamp", 0xfef08a, { emissive: 0xfde047, emissiveIntensity: 1.4 }),
        false,
        false,
      );
      if (lampGlowGroup) {
        let poolMat = matCache.get("lampGlowPoolMat");
        if (!poolMat) {
          poolMat = new THREE.MeshBasicMaterial({
            map: lampGlowTex ?? null,
            color: 0xfef08a,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          matCache.set("lampGlowPoolMat", poolMat);
        }
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), poolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(px, py + 0.035, pz);
        lampGlowGroup.add(pool);
      }
      void bulb;
      break;
    }
    case "TRASH_CAN":
      addBoxMesh(parent, 0.38, 0.65, 0.38, px, py + 0.325, pz, mat("steel", 0x475569));
      addBoxMesh(parent, 0.44, 0.1, 0.44, px, py + 0.68, pz, mat("steelTop", 0x64748b));
      break;
    case "BENCH":
      addBoxMesh(parent, 0.85, 0.12, 0.38, px, py + 0.35, pz, mat("wood", 0x92400e));
      addBoxMesh(parent, 0.85, 0.32, 0.08, px, py + 0.55, pz - 0.15, mat("wood", 0x78350f));
      addBoxMesh(parent, 0.08, 0.35, 0.36, px - 0.38, py + 0.2, pz, mat("iron", 0x334155));
      addBoxMesh(parent, 0.08, 0.35, 0.36, px + 0.38, py + 0.2, pz, mat("iron", 0x334155));
      break;
    case "TREE": {
      addBoxMesh(parent, 0.24, 1.1, 0.24, px, py + 0.55, pz, mat("trunk", 0x5c3a21));
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.68, 0),
        mat("foliage", 0x15803d),
      );
      crown.position.set(px, py + 1.55, pz);
      crown.castShadow = true;
      parent.add(crown);
      break;
    }
    case "HYDRANT":
      addBoxMesh(parent, 0.26, 0.55, 0.26, px, py + 0.275, pz, mat("red", 0xdc2626));
      break;
    case "VENDING_MACHINE":
      addBoxMesh(parent, 0.55, 1.35, 0.45, px, py + 0.675, pz, mat("vm", 0x1d4ed8));
      addBoxMesh(
        parent,
        0.42,
        0.6,
        0.04,
        px,
        py + 0.86,
        pz + 0.23,
        mat("vmGlow", 0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 0.9 }),
        false,
      );
      addBoxMesh(
        parent,
        0.34,
        0.16,
        0.04,
        px,
        py + 0.34,
        pz + 0.23,
        mat("vmSlot", 0x0f172a),
        false,
      );
      break;
    case "NEWS_STAND":
      if (landmarkTexCache && animatedInteractables) {
        buildNewsstand3D(parent, px, py, pz, mat, landmarkTexCache, animatedInteractables);
      } else {
        addBoxMesh(parent, 0.78, 1.1, 0.62, px, py + 0.55, pz, mat("kiosk", 0x1e293b));
        addBoxMesh(parent, 0.88, 0.18, 0.74, px, py + 1.18, pz, mat("awning", 0xb45309));
      }
      break;
    case "BOLLARD":
      addBoxMesh(parent, 0.16, 0.52, 0.16, px, py + 0.26, pz, mat("bollard", 0xfacc15));
      break;
    case "SHIPPING_CRATE":
      addBoxMesh(parent, 0.9, 0.95, 0.82, px, py + 0.475, pz, mat("crate", 0x9a3412));
      break;
    case "GRAVESTONE":
      addBoxMesh(parent, 0.36, 0.78, 0.16, px, py + 0.39, pz, mat("stone", 0x64748b));
      break;
    case "TORII_GATE":
      addBoxMesh(parent, 0.26, 0.22, 0.26, px - 0.6, py + 0.11, pz, mat("stone", 0x475569));
      addBoxMesh(parent, 0.26, 0.22, 0.26, px + 0.6, py + 0.11, pz, mat("stone", 0x475569));
      addBoxMesh(parent, 0.18, 2.2, 0.18, px - 0.6, py + 1.1, pz, mat("torii", 0xdc2626));
      addBoxMesh(parent, 0.18, 2.2, 0.18, px + 0.6, py + 1.1, pz, mat("torii", 0xdc2626));
      addBoxMesh(parent, 1.5, 0.14, 0.14, px, py + 1.82, pz, mat("torii", 0xdc2626));
      addBoxMesh(parent, 1.95, 0.24, 0.28, px, py + 2.25, pz, mat("toriiTop", 0x991b1b));
      break;
    case "LIGHTHOUSE_BEACON": {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.55, 4.4, 10),
        mat("lh", 0xe2e8f0),
      );
      tower.position.set(px, py + 2.2, pz);
      tower.castShadow = true;
      parent.add(tower);
      addBoxMesh(
        parent,
        0.48,
        0.48,
        0.48,
        px,
        py + 4.65,
        pz,
        mat("lhBeacon", 0x67e8f9, { emissive: 0x22d3ee, emissiveIntensity: 2.0 }),
        false,
      );
      break;
    }
    case "AC_UNIT":
      addBoxMesh(parent, 0.55, 0.4, 0.42, px, py + 0.2, pz, mat("ac", 0x94a3b8));
      break;
    case "SUBWAY_ENTRANCE":
      if (landmarkTexCache && animatedInteractables) {
        buildSubwayEntrance3D(parent, px, py, pz, mat, landmarkTexCache, animatedInteractables);
      } else {
        addBoxMesh(parent, 0.9, 1.4, 0.78, px, py + 0.7, pz, mat("subWall", 0x1e293b));
        addBoxMesh(
          parent,
          1.05,
          0.22,
          0.92,
          px,
          py + 1.5,
          pz,
          mat("subRoof", 0x4f46e5, { emissive: 0x4338ca, emissiveIntensity: 0.45 }),
        );
      }
      break;
    case "BUS_STOP":
      if (landmarkTexCache && animatedInteractables) {
        buildBusStop3D(parent, prop, map, mat, landmarkTexCache, animatedInteractables);
      } else {
        addBoxMesh(parent, 0.1, 1.8, 0.1, px - 0.35, py + 0.9, pz, mat("steel", 0x64748b));
        addBoxMesh(parent, 0.1, 1.8, 0.1, px + 0.35, py + 0.9, pz, mat("steel", 0x64748b));
        addBoxMesh(
          parent,
          0.95,
          0.14,
          0.52,
          px,
          py + 1.85,
          pz,
          mat("busCanopy", 0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.3 }),
        );
      }
      break;
    case "FERRY_PIER_SIGN":
      if (landmarkTexCache && animatedInteractables) {
        buildFerryDock3D(parent, px, py, pz, mat, landmarkTexCache, animatedInteractables);
      } else {
        addBoxMesh(parent, 0.1, 1.6, 0.1, px, py + 0.8, pz, mat("steel", 0x334155));
        addBoxMesh(
          parent,
          0.82,
          0.44,
          0.12,
          px,
          py + 1.65,
          pz,
          mat("ferrySign", 0x0891b2, { emissive: 0x22d3ee, emissiveIntensity: 0.45 }),
        );
      }
      break;
    case "TICKET_GATE":
      addBoxMesh(parent, 0.16, 0.85, 0.55, px - 0.28, py + 0.425, pz, mat("steel", 0x94a3b8));
      addBoxMesh(parent, 0.16, 0.85, 0.55, px + 0.28, py + 0.425, pz, mat("steel", 0x94a3b8));
      addBoxMesh(parent, 0.4, 0.12, 0.12, px, py + 0.52, pz, mat("gateBar", 0xef4444));
      break;
    case "TABLE":
      addBoxMesh(parent, 0.68, 0.08, 0.68, px, py + 0.52, pz, mat("oak", 0xb45309));
      addBoxMesh(parent, 0.12, 0.5, 0.12, px, py + 0.25, pz, mat("oakLeg", 0x78350f));
      break;
    case "CHAIR": {
      const cg = new THREE.Group();
      cg.position.set(px, py, pz);
      cg.rotation.y = getChairFacingYaw(prop, propByPos);
      addBoxMesh(cg, 0.36, 0.36, 0.36, 0, 0.18, 0, mat("chair", 0x92400e));
      addBoxMesh(cg, 0.36, 0.4, 0.08, 0, 0.52, -0.14, mat("chair", 0x78350f));
      parent.add(cg);
      break;
    }
    case "COUNTER":
      addBoxMesh(parent, 0.88, 0.72, 0.48, px, py + 0.36, pz, mat("counter", 0x78350f));
      addBoxMesh(parent, 0.92, 0.08, 0.52, px, py + 0.75, pz, mat("marble", 0xe7e5e4));
      break;
    case "BAR_STOOL":
      addBoxMesh(parent, 0.1, 0.5, 0.1, px, py + 0.25, pz, mat("steel", 0x94a3b8));
      addBoxMesh(parent, 0.32, 0.1, 0.32, px, py + 0.54, pz, mat("crimson", 0xb91c1c));
      break;
    case "BED":
      addBoxMesh(parent, 0.78, 0.34, 0.9, px, py + 0.17, pz, mat("bedFrame", 0x78350f));
      addBoxMesh(parent, 0.72, 0.12, 0.64, px, py + 0.38, pz + 0.1, mat("blanket", 0x3b82f6));
      addBoxMesh(parent, 0.52, 0.14, 0.2, px, py + 0.4, pz - 0.3, mat("pillow", 0xf8fafc));
      break;
    case "BOOKSHELF":
      addBoxMesh(parent, 0.76, 1.35, 0.32, px, py + 0.675, pz, mat("shelf", 0x78350f));
      break;
    case "SOFA": {
      const sg = new THREE.Group();
      sg.position.set(px, py, pz);
      sg.rotation.y = getChairFacingYaw(prop, propByPos);
      addBoxMesh(sg, 0.85, 0.36, 0.48, 0, 0.18, 0, mat("sofa", 0x991b1b));
      addBoxMesh(sg, 0.85, 0.36, 0.12, 0, 0.46, -0.18, mat("sofa", 0x7f1d1d));
      parent.add(sg);
      break;
    }
    case "DISPLAY_CASE":
      addBoxMesh(parent, 0.76, 0.48, 0.48, px, py + 0.24, pz, mat("caseBase", 0x334155));
      addBoxMesh(
        parent,
        0.72,
        0.38,
        0.44,
        px,
        py + 0.66,
        pz,
        mat("glass", 0xbae6fd, { transparent: true, opacity: 0.48 }),
        false,
      );
      break;
    case "PEW":
      addBoxMesh(parent, 0.88, 0.38, 0.4, px, py + 0.19, pz, mat("pew", 0x78350f));
      break;
    case "ALTAR":
      addBoxMesh(parent, 0.88, 0.82, 0.56, px, py + 0.41, pz, mat("altar", 0xcbd5e1));
      addBoxMesh(parent, 0.94, 0.1, 0.62, px, py + 0.86, pz, mat("gold", 0xfacc15));
      break;
    case "WORKBENCH":
      addBoxMesh(parent, 0.86, 0.68, 0.48, px, py + 0.34, pz, mat("bench", 0x57534e));
      break;
    case "FLOWER_STAND":
      addBoxMesh(parent, 0.64, 0.45, 0.45, px, py + 0.225, pz, mat("wood", 0x78350f));
      addBoxMesh(parent, 0.55, 0.2, 0.35, px, py + 0.55, pz, mat("flowers", 0xf43f5e));
      break;
    case "DESK":
      addBoxMesh(parent, 0.78, 0.56, 0.46, px, py + 0.28, pz, mat("desk", 0x92400e));
      break;
    case "CRATE_STACK":
      addBoxMesh(parent, 0.65, 0.65, 0.65, px, py + 0.325, pz, mat("crateA", 0xa16207));
      addBoxMesh(parent, 0.42, 0.42, 0.42, px + 0.05, py + 0.86, pz - 0.05, mat("crateB", 0xca8a04));
      break;
  }
}

type WallFace = "north" | "south" | "east" | "west";

interface TaggedWallObj {
  obj: THREE.Object3D;
  faces: WallFace[];
}

interface Door3DEntry {
  x: number;
  y: number;
  buildingId: string;
  pivot: THREE.Group;
  openAngle: number;
}

interface Building3DGroups {
  building: BuildingDefinition;
  wallMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  targetRoofOpacity: number;
  currentRoofOpacity: number;
  l0Walls: THREE.Group;
  l0WallTags: TaggedWallObj[];
  l0Interior: THREE.Group;
  l0CeilingCap: THREE.Group;
  l0PeekShroudGroup: THREE.Group;
  l0InteriorTileShrouds: Map<string, THREE.Mesh>;
  l0InteriorPropBuckets: Array<{ key: string; obj: THREE.Object3D }>;
  l1Group: THREE.Group;
  l1WallTags: TaggedWallObj[];
  l1CeilingCap: THREE.Group;
  l2RoofGroup: THREE.Group;
  doors: Door3DEntry[];
}

interface AnimatedStandeeEntry {
  sprite: THREE.Sprite;
  baseY: number;
  baseScaleY: number;
  phaseOffset: number;
}

interface Scene3DCache {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  waterMesh: THREE.Mesh;
  waterMat: THREE.ShaderMaterial;
  layerTerrainGroups: Record<HeightLayer, THREE.Group>;
  streetPropGroup: THREE.Group;
  leylineGroup: THREE.Group;
  undergroundWallsGroup: THREE.Group;
  undergroundWallTags: TaggedWallObj[];
  undergroundPropGroup: THREE.Group;
  buildingGroups: Map<string, Building3DGroups>;
  lampGlowGroup: THREE.Group;
  fogData: Uint8Array;
  fogTexture: THREE.DataTexture;
  fogMesh: THREE.Mesh;
  overlayGroup: THREE.Group;
  districtOverlayGroup: THREE.Group;
  grailAuraGroup: THREE.Group;
  transitOverlayGroup: THREE.Group;
  standeeGroup: THREE.Group;
  hoverGroup: THREE.Group;
  tutorialBeaconGroup: THREE.Group;
  senseMagicGroup: THREE.Group;
  standeeHitTargets: THREE.Object3D[];
  animatedStandees: AnimatedStandeeEntry[];
  animatedInteractables: AnimatedInteractableMarker[];
  boundedFieldDynamicMarkers: AnimatedInteractableMarker[];
  rigManager: CharacterRigManager;
  propTexPack: PropTexturePack;
  gridHelper: THREE.GridHelper;
  showLampGlows: boolean;
}

export interface CityMap3DCanvasProps extends IsoMapCanvasProps {
  tutorialMapHighlight?: {
    pos: GridCoord;
    label: string;
    color?: string;
  } | null;
  debugRigPoseOverride?: RigAnimClip | "AUTO";
  turnReplay?: ClientTurnReplay | null;
  debugReplaySignal?: number;
  debugReplaySpeedMult?: number;
  graphicsQuality?: GraphicsQualityPreset;
  onReportPerfStats?: (stats: RendererPerfStats) => void;
  cinematicCameraOverride?: {
    targetX: number;
    targetY: number;
    targetZ: number;
    yaw: number;
    pitch: number;
    distance: number;
    firstPerson?: boolean;
    fov?: number;
  } | null;
  onRegisterCinematicCamera?: (
    setter:
      | ((
          cam: {
            targetX: number;
            targetY: number;
            targetZ: number;
            yaw: number;
            pitch: number;
            distance: number;
            firstPerson?: boolean;
            fov?: number;
          } | null,
        ) => void)
      | null,
  ) => void;
  hideBottomControls?: boolean;
  forceFullBuildings?: boolean;
  clearCameraLineOfSight?: boolean;
}

/**
 * Side-by-side Three.js 3D Tactical Grid Renderer implementing IsoMapCanvasProps.
 * Uses InstancedMesh terrain, solid 1F/2F buildings (zero floating roofs), Z-buffered
 * XCOM-style reachable movement perimeter, HD-2D standees, and rotatable tactical camera.
 */
export const CityMap3DCanvas = memo(function CityMap3DCanvas({
  map,
  activeUnit,
  otherUnits,
  ownServant = null,
  visibleCivilians = [],
  visibleServants = [],
  debugGmEntities,
  onMoveActiveUnit,
  showGridCoords,
  xRayBuildings,
  dimOtherLayers,
  fogEnabled,
  showLosOverlay,
  showChatRadii = false,
  centerSignal,
  cameraPanSpeed = 1.0,
  edgePanning = true,
  wegoActive = false,
  reachableTiles,
  normalMoveLimit = 10,
  plannedPath = [],
  servantPlannedPath = [],
  plannedStairTarget = null,
  servantPlannedStairTarget = null,
  onPlanTileClick,
  onStepKeyInWego,
  activeControlActor = "MASTER",
  onSelectControlActor,
  ownSummons = [],
  visibleSummons = [],
  selectedSummonId = null,
  onSelectSummon,
  ionioiArenas = [],
  profaneRitualZones = [],
  ownBugTraps = [],
  targetingPreview = null,
  queuedMasterTarget = null,
  queuedServantTarget = null,
  zocTiles = [],
  visibleTraps = [],
  showTetherRadius = false,
  tetherRange = 15,
  dayPhase = "NIGHT",
  daytimeAlerts = [],
  showDistrictOverlay = false,
  showTransitRoutes = false,
  openDoors = [],
  visibleBoundedFields = [],
  sealedDoorTiles = [],
  showBoundedScanRadius = false,
  smokeClouds = [],
  scorchedZones = [],
  ownMercurySensors = [],
  ownSpySwarm = null,
  insectPlagueZones = [],
  domainVisionOrigin = null,
  extraVisionRadius = 0,
  visibleGroundDrops = [],
  visibleFootprints = [],
  senseMagicPulse = null,
  showShopTrafficOverlay = false,
  showNpcRouteOverlay = false,
  debugNpcRouteOverlay = null,
  onCombatTargetClick,
  lightingPreviewMode = "AUTO",
  onRegisterProjector,
  boutiqueSwapTrigger = 0,
  onHoverInvalidReason,
  grailSectorId = null,
  tutorialMapHighlight = null,
  debugRigPoseOverride = "AUTO",
  turnReplay = null,
  debugReplaySignal = 0,
  debugReplaySpeedMult = 1,
  graphicsQuality = "medium",
  onReportPerfStats,
  cinematicCameraOverride = null,
  onRegisterCinematicCamera,
  hideBottomControls = false,
  forceFullBuildings = false,
  clearCameraLineOfSight = false,
}: CityMap3DCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const cacheRef = useRef<Scene3DCache | null>(null);
  const cutawayFnRef = useRef<((force?: boolean) => void) | null>(null);
  const lastCutawayKeyRef = useRef<string>("");
  const showGridCoordsRef = useRef<boolean>(showGridCoords);
  showGridCoordsRef.current = showGridCoords;
  const hostRectRef = useRef<DOMRect | null>(null);
  const onReportPerfStatsRef = useRef(onReportPerfStats);
  onReportPerfStatsRef.current = onReportPerfStats;
  const rayNdcRef = useRef(new THREE.Vector2());
  const rayPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const rayHitPtRef = useRef(new THREE.Vector3());
  const lastHoverTileKeyRef = useRef<string>("NONE");
  const lastHoverTargetKeyRef = useRef<string>("NONE");
  const tacticalTimeUniformRef = useRef<{ value: number }>({ value: 0 });
  const lightingPreviewModeRef = useRef<LightingPreviewMode>(lightingPreviewMode);
  lightingPreviewModeRef.current = lightingPreviewMode;
  const debugRigPoseOverrideRef = useRef<RigAnimClip | "AUTO">(debugRigPoseOverride);
  debugRigPoseOverrideRef.current = debugRigPoseOverride;
  const debugReplaySpeedMultRef = useRef<number>(debugReplaySpeedMult);
  debugReplaySpeedMultRef.current = debugReplaySpeedMult;
  const onRegisterProjectorRef = useRef(onRegisterProjector);
  onRegisterProjectorRef.current = onRegisterProjector;
  const onRegisterCinematicCameraRef = useRef(onRegisterCinematicCamera);
  onRegisterCinematicCameraRef.current = onRegisterCinematicCamera;
  const cinematicCameraOverrideRef = useRef(cinematicCameraOverride);
  cinematicCameraOverrideRef.current = cinematicCameraOverride;
  const forceFullBuildingsRef = useRef(forceFullBuildings);
  forceFullBuildingsRef.current = forceFullBuildings;
  const clearCameraLineOfSightRef = useRef(clearCameraLineOfSight);
  clearCameraLineOfSightRef.current = clearCameraLineOfSight;
  const onHoverInvalidReasonRef = useRef(onHoverInvalidReason);
  onHoverInvalidReasonRef.current = onHoverInvalidReason;
  const lastInvalidReasonRef = useRef<string | null>(null);
  const senseMagicEffectsRef = useRef<SenseMagicActiveEffect[]>([]);
  const lastSenseMagicKeyRef = useRef<string | null>(null);
  const boutiqueFlashUntilRef = useRef<number>(0);
  const prevBoutiqueTriggerRef = useRef<number>(boutiqueSwapTrigger);
  if (boutiqueSwapTrigger !== prevBoutiqueTriggerRef.current) {
    prevBoutiqueTriggerRef.current = boutiqueSwapTrigger;
    if (boutiqueSwapTrigger > 0) {
      boutiqueFlashUntilRef.current = performance.now() + 1400;
    }
  }
  const cameraPanSpeedRef = useRef(cameraPanSpeed);
  cameraPanSpeedRef.current = cameraPanSpeed;
  const edgePanningRef = useRef(edgePanning);
  edgePanningRef.current = edgePanning;
  const edgePanVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const cameraCtrlRef = useRef({
    targetX: activeUnit.pos.x + 0.5,
    targetY: activeUnit.pos.z * FLOOR_H,
    targetZ: activeUnit.pos.y + 0.5,
    yaw: Math.PI / 4,
    pitch: 0.86,
    distance: 34,
    initialized: false,
  });

  const [cameraViewMode, setCameraViewMode] = useState<CameraViewMode>("TACTICAL");
  const cameraViewModeRef = useRef<CameraViewMode>(cameraViewMode);
  cameraViewModeRef.current = cameraViewMode;
  const fpCtrlRef = useRef({
    yaw: Math.PI / 4,
    pitch: FP_DEFAULT_PITCH,
    fov: FP_DEFAULT_FOV,
  });
  const summonHitTargetsRef = useRef<THREE.Object3D[]>([]);

  const [hoverTile, setHoverTile] = useState<{ x: number; y: number; z?: HeightLayer } | null>(null);
  const [hoverRevealedUnit, setHoverRevealedUnit] = useState<{
    pos: GridCoord;
    range: number;
  } | null>(null);
  const [hoverTargetStandee, setHoverTargetStandee] = useState<{
    pos: GridCoord;
    isServant: boolean;
  } | null>(null);

  const activeOwnSummon =
    activeControlActor === "SUMMON"
      ? (ownSummons.find((s) => s.id === selectedSummonId) ??
        ownSummons.find((s) => s.hp > 0 && s.turnsRemaining > 0) ??
        null)
      : null;

  const interactionOrigin =
    targetingPreview?.actorPos ??
    (activeControlActor === "SUMMON" && activeOwnSummon
      ? activeOwnSummon.pos
      : activeControlActor === "SWARM" && ownSpySwarm
        ? ownSpySwarm.pos
        : activeControlActor === "SERVANT" && ownServant
          ? ownServant.pos
          : activeUnit.pos);

  const controlledActorPos =
    activeControlActor === "SUMMON" && activeOwnSummon
      ? activeOwnSummon.pos
      : activeControlActor === "SWARM" && ownSpySwarm
        ? ownSpySwarm.pos
        : activeControlActor === "SERVANT" && ownServant
          ? ownServant.pos
          : activeUnit.pos;

  const activePosRef = useRef(activeUnit.pos);
  activePosRef.current = activeUnit.pos;
  const controlledPosRef = useRef(controlledActorPos);
  controlledPosRef.current = controlledActorPos;
  const prevMasterPosRef = useRef<GridCoord | null>(null);
  const ownSummonsRef = useRef(ownSummons);
  ownSummonsRef.current = ownSummons;
  const visibleSummonsRef = useRef(visibleSummons);
  visibleSummonsRef.current = visibleSummons;
  const onSelectSummonRef = useRef(onSelectSummon);
  onSelectSummonRef.current = onSelectSummon;
  const interactionPosRef = useRef(interactionOrigin);
  interactionPosRef.current = interactionOrigin;
  const onMoveRef = useRef(onMoveActiveUnit);
  onMoveRef.current = onMoveActiveUnit;
  const wegoActiveRef = useRef(wegoActive);
  wegoActiveRef.current = wegoActive;
  const onPlanClickRef = useRef(onPlanTileClick);
  onPlanClickRef.current = onPlanTileClick;
  const targetingPreviewRef = useRef(targetingPreview);
  targetingPreviewRef.current = targetingPreview;
  const onCombatTargetClickRef = useRef(onCombatTargetClick);
  onCombatTargetClickRef.current = onCombatTargetClick;
  const activeControlActorRef = useRef(activeControlActor);
  activeControlActorRef.current = activeControlActor;
  const onSelectControlActorRef = useRef(onSelectControlActor);
  onSelectControlActorRef.current = onSelectControlActor;
  const onStepKeyRef = useRef(onStepKeyInWego);
  onStepKeyRef.current = onStepKeyInWego;

  const getActiveFpRigKey = (): string | null => {
    if (activeControlActorRef.current === "MASTER") return "self_master";
    if (activeControlActorRef.current === "SERVANT") return "self_servant";
    return null;
  };

  const syncCameraTransform = (skipCutaway = false, bobY = 0) => {
    const cache = cacheRef.current;
    if (!cache) return;
    if (cameraViewModeRef.current === "FIRST_PERSON") {
      const fp = fpCtrlRef.current;
      if (cache.camera.fov !== fp.fov || cache.camera.near !== FP_CAMERA_NEAR) {
        cache.camera.fov = fp.fov;
        cache.camera.near = FP_CAMERA_NEAR;
        cache.camera.updateProjectionMatrix();
      }
      const fpKey = getActiveFpRigKey();
      const rigPos = fpKey ? cache.rigManager.getRigWorldPosition(fpKey) : null;
      const baseX = rigPos ? rigPos.x : controlledPosRef.current.x + 0.5;
      const baseY = rigPos ? rigPos.y : controlledPosRef.current.z * FLOOR_H;
      const baseZ = rigPos ? rigPos.z : controlledPosRef.current.y + 0.5;
      const eyeY = baseY + getFirstPersonEyeHeight(activeControlActorRef.current) + bobY;
      cache.camera.position.set(baseX, eyeY, baseZ);
      const look = computeFirstPersonLookTarget(baseX, eyeY, baseZ, fp.yaw, fp.pitch, 10);
      cache.camera.lookAt(look.x, look.y, look.z);

      cache.sunLight.position.set(baseX + 26, baseY + 42, baseZ + 18);
      cache.sunLight.target.position.set(baseX, baseY, baseZ);
      cache.sunLight.target.updateMatrixWorld();
      if (!skipCutaway) cutawayFnRef.current?.();
      return;
    }

    const c = cameraCtrlRef.current;
    const ov = cinematicCameraOverrideRef.current;
    if (ov?.firstPerson) {
      const targetFov = ov.fov ?? FP_DEFAULT_FOV;
      if (cache.camera.fov !== targetFov || cache.camera.near !== FP_CAMERA_NEAR) {
        cache.camera.fov = targetFov;
        cache.camera.near = FP_CAMERA_NEAR;
        cache.camera.updateProjectionMatrix();
      }
      cache.rigManager.setHiddenRigKey("self_master");
      cache.camera.position.set(ov.targetX, ov.targetY, ov.targetZ);
      const look = computeFirstPersonLookTarget(ov.targetX, ov.targetY, ov.targetZ, ov.yaw, ov.pitch, 10);
      cache.camera.lookAt(look.x, look.y, look.z);
      cache.sunLight.position.set(ov.targetX + 26, ov.targetY + 42, ov.targetZ + 18);
      cache.sunLight.target.position.set(ov.targetX, ov.targetY, ov.targetZ);
      cache.sunLight.target.updateMatrixWorld();
      if (!skipCutaway) cutawayFnRef.current?.();
      return;
    }
    cache.rigManager.setHiddenRigKey(null);
    if (ov) {
      c.targetX = ov.targetX;
      c.targetY = ov.targetY;
      c.targetZ = ov.targetZ;
      c.yaw = ov.yaw;
      c.pitch = ov.pitch;
      c.distance = ov.distance;
    }
    if (cache.camera.fov !== TACTICAL_CAMERA_FOV || cache.camera.near !== TACTICAL_CAMERA_NEAR) {
      cache.camera.fov = TACTICAL_CAMERA_FOV;
      cache.camera.near = TACTICAL_CAMERA_NEAR;
      cache.camera.updateProjectionMatrix();
    }
    const cosP = Math.cos(c.pitch);
    const sinP = Math.sin(c.pitch);
    const camX = c.targetX + c.distance * cosP * Math.sin(c.yaw);
    const camY = c.targetY + c.distance * sinP;
    const camZ = c.targetZ + c.distance * cosP * Math.cos(c.yaw);
    cache.camera.position.set(camX, camY, camZ);
    cache.camera.lookAt(c.targetX, c.targetY + 0.6, c.targetZ);

    // Keep shadow frustum centered around camera focus
    cache.sunLight.position.set(c.targetX + 26, c.targetY + 42, c.targetZ + 18);
    cache.sunLight.target.position.set(c.targetX, c.targetY, c.targetZ);
    cache.sunLight.target.updateMatrixWorld();
    if (!skipCutaway) cutawayFnRef.current?.();
  };

  const toggleCameraViewMode = () => {
    const cache = cacheRef.current;
    if (cameraViewModeRef.current === "TACTICAL") {
      fpCtrlRef.current.yaw = cameraCtrlRef.current.yaw;
      fpCtrlRef.current.pitch = FP_DEFAULT_PITCH;
      fpCtrlRef.current.fov = FP_DEFAULT_FOV;
      cameraViewModeRef.current = "FIRST_PERSON";
      setCameraViewMode("FIRST_PERSON");
      if (cache) {
        cache.rigManager.setHiddenRigKey(getActiveFpRigKey());
        cache.standeeHitTargets = [
          ...cache.rigManager.getHitTargets(),
          ...summonHitTargetsRef.current,
        ];
      }
    } else {
      cameraCtrlRef.current.yaw = fpCtrlRef.current.yaw;
      cameraCtrlRef.current.targetX = controlledPosRef.current.x + 0.5;
      cameraCtrlRef.current.targetY = controlledPosRef.current.z * FLOOR_H;
      cameraCtrlRef.current.targetZ = controlledPosRef.current.y + 0.5;
      cameraViewModeRef.current = "TACTICAL";
      setCameraViewMode("TACTICAL");
      if (cache) {
        cache.rigManager.setHiddenRigKey(null);
        cache.standeeHitTargets = [
          ...cache.rigManager.getHitTargets(),
          ...summonHitTargetsRef.current,
        ];
      }
    }
    syncCameraTransform();
  };

  // 1) Build 3D World Scene
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0f1a);
    scene.fog = new THREE.FogExp2(0x0a0f1a, 0.0045);

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.5,
      480,
    );

    const q = getGraphicsQualityConfig(graphicsQuality);

    const renderer = new THREE.WebGLRenderer({
      antialias: q.antialias,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.maxPixelRatio));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.shadowMap.enabled = q.shadowsEnabled;
    renderer.shadowMap.type = q.shadowSoft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);
    hostRectRef.current = host.getBoundingClientRect();

    const hemiLight = new THREE.HemisphereLight(0xbcd4ff, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.25);
    sunLight.castShadow = q.shadowsEnabled;
    sunLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 140;
    const d = 42;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Animated Stylized Water Base Plane (renderOrder=1 enables Early-Z rejection under solid land)
    const coastTex = createCoastDistanceTexture(map);
    const waterMat = createStylizedWaterMaterial(coastTex, map.width, map.height, q.waterQuality);
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width + 80, map.height + 80, q.waterSegments, q.waterSegments),
      waterMat,
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(map.width / 2, -0.14, map.height / 2);
    waterMesh.renderOrder = 1;
    scene.add(waterMesh);

    const gridTex = createGridTileTexture();
    const texPack = createCityTexturePack();
    const applyAniso = (t: THREE.Texture | undefined) => {
      if (t) t.anisotropy = q.textureAnisotropy;
    };
    applyAniso(texPack.asphaltMap);
    applyAniso(texPack.asphaltBumpMap);
    applyAniso(texPack.sidewalkMap);
    applyAniso(texPack.sidewalkBumpMap);
    applyAniso(texPack.parkMap);
    applyAniso(texPack.interiorFloorMap);
    applyAniso(texPack.roofMap);
    applyAniso(texPack.windowGlassMap);
    for (const ft of Object.values(texPack.facadeTextures)) {
      applyAniso(ft.map);
      applyAniso(ft.bumpMap);
    }
    const dummy = new THREE.Object3D();

    // Instanced terrain tiles by (z, TileKind) across Layers -1, 0, 1, 2
    const buckets = new Map<string, Array<{ x: number; y: number; z: HeightLayer }>>();
    const undergroundWallCoords: Array<{ x: number; y: number }> = [];
    for (const z of ALL_HEIGHT_LAYERS) {
      const grid = getLayerGrid(map, z);
      if (!grid) continue;
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const tile = grid[y][x];
          if (tile === "EMPTY" || tile === "WATER") continue;
          if (tile === "WALL") {
            if (z === -1) undergroundWallCoords.push({ x, y });
            continue;
          }
          // Skip ROOF here; roofs are built per building for clean cutaway
          if (tile === "ROOF" && getBuildingAt(map, x, y)) continue;
          const key = `${z}:${tile}`;
          let arr = buckets.get(key);
          if (!arr) {
            arr = [];
            buckets.set(key, arr);
          }
          arr.push({ x, y, z });
        }
      }
    }

    const layerTerrainGroups: Record<HeightLayer, THREE.Group> = {
      [-1]: new THREE.Group(),
      0: new THREE.Group(),
      1: new THREE.Group(),
      2: new THREE.Group(),
    };
    scene.add(
      layerTerrainGroups[-1],
      layerTerrainGroups[0],
      layerTerrainGroups[1],
      layerTerrainGroups[2],
    );

    const tileGeo = new THREE.BoxGeometry(1, 0.2, 1);
    const tmpTileColor = new THREE.Color();
    const whiteColor = new THREE.Color(0xffffff);
    for (const [key, coords] of buckets.entries()) {
      const [zStr, tileStr] = key.split(":");
      const zIdx = Number(zStr) as HeightLayer;
      const tileKind = tileStr as TileKind;
      const useSectorTint =
        zIdx === 0 &&
        (tileKind === "STREET" ||
          tileKind === "SIDEWALK" ||
          tileKind === "PARK" ||
          tileKind === "BRIDGE");
      const hasRichTileTex =
        tileKind === "STREET" ||
        tileKind === "SIDEWALK" ||
        tileKind === "PARK" ||
        tileKind === "FLOOR_INTERIOR";
      const tileMap =
        tileKind === "STREET"
          ? texPack.asphaltMap
          : tileKind === "SIDEWALK"
            ? texPack.sidewalkMap
            : tileKind === "PARK"
              ? texPack.parkMap
              : tileKind === "FLOOR_INTERIOR"
                ? texPack.interiorFloorMap
                : gridTex;
      const tileBumpMap =
        tileKind === "STREET"
          ? texPack.asphaltBumpMap
          : tileKind === "SIDEWALK"
            ? texPack.sidewalkBumpMap
            : undefined;
      const mat = new THREE.MeshStandardMaterial({
        color: useSectorTint
          ? 0xffffff
          : tileKind === "FLOOR_INTERIOR"
            ? 0xdcd6ce
            : (TILE_HEX[tileKind] ?? 0x334155),
        map: tileMap,
        bumpMap: tileBumpMap,
        bumpScale: tileKind === "STREET" ? 0.03 : 0.025,
        roughness: tileKind === "STREET" ? 0.88 : tileKind === "FLOOR_INTERIOR" ? 0.76 : 0.82,
        metalness: 0.06,
      });
      const inst = new THREE.InstancedMesh(tileGeo, mat, coords.length);
      inst.receiveShadow = true;
      const yOffset = tileKind === "RAIL_TRACK" ? -0.22 : -0.1;
      for (let i = 0; i < coords.length; i++) {
        const c = coords[i];
        dummy.position.set(c.x + 0.5, c.z * FLOOR_H + yOffset, c.y + 0.5);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        if (useSectorTint) {
          const secId = getSectorAt(map, c.x, c.y)?.id ?? 1;
          const theme = SECTOR_THEMES[secId];
          const hex =
            theme === undefined
              ? (TILE_HEX[tileKind] ?? 0x334155)
              : tileKind === "STREET"
                ? theme.streetHex
                : tileKind === "SIDEWALK"
                  ? theme.sidewalkHex
                  : tileKind === "PARK"
                    ? theme.parkHex
                    : theme.bridgeHex;
          tmpTileColor.setHex(hex);
          if (hasRichTileTex) {
            tmpTileColor.lerp(whiteColor, 0.72);
          }
          inst.setColorAt(i, tmpTileColor);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (useSectorTint && inst.instanceColor) {
        inst.instanceColor.needsUpdate = true;
      }
      layerTerrainGroups[zIdx].add(inst);
    }

    // Underground Station Walls & Badges (Layer -1)
    const undergroundWallsGroup = new THREE.Group();
    const undergroundWallTags: TaggedWallObj[] = [];
    const undergroundWallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.82,
    });
    const underGrid = map.undergroundLayer;
    for (const wc of undergroundWallCoords) {
      const faces: WallFace[] = [];
      if (underGrid && underGrid[wc.y + 1]?.[wc.x] === "EMPTY") faces.push("south");
      if (underGrid && underGrid[wc.y - 1]?.[wc.x] === "EMPTY") faces.push("north");
      if (underGrid && underGrid[wc.y]?.[wc.x + 1] === "EMPTY") faces.push("east");
      if (underGrid && underGrid[wc.y]?.[wc.x - 1] === "EMPTY") faces.push("west");
      const mesh = addBoxMesh(
        undergroundWallsGroup,
        1,
        FLOOR_H,
        1,
        wc.x + 0.5,
        -FLOOR_H + FLOOR_H / 2,
        wc.y + 0.5,
        undergroundWallMat,
      );
      undergroundWallTags.push({ obj: mesh, faces });
    }
    if (map.transitStations) {
      // Subway station trains, exit portals & badges are built in buildSubwayStationTrain3D (undergroundPropGroup)
    }
    scene.add(undergroundWallsGroup);

    // Stronger Grid Lines toggle (built once and toggled via separate lightweight useEffect)
    const gridHelper = new THREE.GridHelper(
      Math.max(map.width, map.height),
      Math.max(map.width, map.height),
      0x64748b,
      0x334155,
    );
    gridHelper.position.set(map.width / 2, 0.02, map.height / 2);
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.28;
    gridHelper.visible = showGridCoordsRef.current;
    scene.add(gridHelper);

    // Leyline Floor Rings
    const leylineGroup = new THREE.Group();
    scene.add(leylineGroup);
    if (map.leylines) {
      for (const ley of map.leylines) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(ley.radius - 0.35, ley.radius, 36),
          new THREE.MeshBasicMaterial({
            color: 0x22d3ee,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(ley.center.x + 0.5, 0.04, ley.center.y + 0.5);
        leylineGroup.add(ring);
      }
    }

    // Solid 3D Buildings (1F walls rise flush to Layer 2 roof -> ZERO floating roofs!)
    const buildingGroups = new Map<string, Building3DGroups>();
    const buildingById = new Map<string, BuildingDefinition>(map.buildings.map((bld) => [bld.id, bld]));
    const matCache = new Map<string, THREE.Material>();
    const landmarkTexCache = createLandmarkTextureCache();
    const shopTexCache = createShopTextureCache();
    const hotelTexCache = createHotelTextureCache();
    const propTexPack = createPropTexturePack();
    const animatedInteractables: AnimatedInteractableMarker[] = [];
    const boundedFieldDynamicMarkers: AnimatedInteractableMarker[] = [];
    const rigManager = new CharacterRigManager();
    rigManager.setCastShadowsEnabled(q.characterRealTimeShadows);
    const getLandmarkMat: PropMatGetter = (key, color, opts) => {
      const fullKey = `${key}_${color}`;
      let m = matCache.get(fullKey);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.68,
          metalness: 0.14,
          emissive: opts?.emissive ?? 0x000000,
          emissiveIntensity: opts?.emissiveIntensity ?? 0,
          transparent: opts?.transparent ?? false,
          opacity: opts?.opacity ?? 1,
        });
        matCache.set(fullKey, m);
      }
      return m;
    };
    const foundationMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: texPack.facadeTextures.CONCRETE.map,
      roughness: 0.9,
      metalness: 0.05,
    });
    const doorThresholdMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.85,
      metalness: 0.08,
    });

    for (const b of map.buildings) {
      const hBonus = Math.max(0, Math.min(2.2, b.visualHeightOffset ?? 0));
      const bSectorId =
        b.sectorId ?? getSectorAt(map, b.x + b.width / 2, b.y + b.height / 2)?.id ?? 1;
      const facadeStyle = (b.facadeStyle ?? "CONCRETE") as BuildingFacadeStyleKey;
      const facadeTex = texPack.facadeTextures[facadeStyle] ?? texPack.facadeTextures.CONCRETE;

      const l0Walls = new THREE.Group();
      const l0WallTags: TaggedWallObj[] = [];
      const l0Interior = new THREE.Group();
      const l0CeilingCap = new THREE.Group();
      const l0PeekShroudGroup = new THREE.Group();
      const l0InteriorTileShrouds = new Map<string, THREE.Mesh>();
      const l0InteriorPropBuckets: Array<{ key: string; obj: THREE.Object3D }> = [];
      const l1Group = new THREE.Group();
      const l1WallTags: TaggedWallObj[] = [];
      const l1CeilingCap = new THREE.Group();
      const l2RoofGroup = new THREE.Group();
      const doors: Door3DEntry[] = [];
      const wallMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.wallColor).lerp(whiteColor, 0.32),
        map: facadeTex.map,
        ...(q.enableBumpMaps ? { bumpMap: facadeTex.bumpMap, bumpScale: 0.04 } : {}),
        roughness: 0.78,
      });
      const capMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.roofColor).lerp(whiteColor, 0.55),
        map: texPack.roofMap,
        roughness: 0.76,
      });
      const windowMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: texPack.windowGlassMap,
        emissive: 0xffffff,
        emissiveMap: texPack.windowEmissiveMap,
        emissiveIntensity: 0.72,
        roughness: 0.2,
        metalness: 0.2,
      });
      const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.65 });
      const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
      const matMat = new THREE.MeshStandardMaterial({ color: 0xc8aa6e, roughness: 0.9 });
      const awningColor = SECTOR_THEMES[bSectorId]?.trimHex ?? b.roofColor;
      let awningMat = matCache.get(`awning_${awningColor}`);
      if (!awningMat) {
        awningMat = new THREE.MeshStandardMaterial({
          color: awningColor,
          roughness: 0.65,
          metalness: 0.12,
        });
        matCache.set(`awning_${awningColor}`, awningMat);
      }
      const roofMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.roofColor).lerp(whiteColor, 0.55),
        map: texPack.roofMap,
        roughness: 0.76,
      });

      // Solid foundation ground slab across every building footprint so waterMesh never peeks underneath
      if (b.isLockedPreset) {
        addBoxMesh(
          layerTerrainGroups[0],
          b.width,
          0.04,
          b.height,
          b.x + b.width / 2,
          0.0,
          b.y + b.height / 2,
          foundationMat,
          false,
          true,
          [b.width, b.height],
        );
      } else {
        addBoxMesh(
          layerTerrainGroups[0],
          b.width,
          0.16,
          b.height,
          b.x + b.width / 2,
          -0.09,
          b.y + b.height / 2,
          foundationMat,
          false,
          true,
          [b.width, b.height],
        );
      }

      scene.add(
        l0Walls,
        l0Interior,
        l0CeilingCap,
        l0PeekShroudGroup,
        l1Group,
        l1CeilingCap,
        l2RoofGroup,
      );
      buildingGroups.set(b.id, {
        building: b,
        wallMat,
        capMat,
        roofMat,
        targetRoofOpacity: 1,
        currentRoofOpacity: 1,
        l0Walls,
        l0WallTags,
        l0Interior,
        l0CeilingCap,
        l0PeekShroudGroup,
        l0InteriorTileShrouds,
        l0InteriorPropBuckets,
        l1Group,
        l1WallTags,
        l1CeilingCap,
        l2RoofGroup,
        doors,
      });

      const getWallFaces = (bx: number, by: number): WallFace[] => {
        const faces: WallFace[] = [];
        if (by === b.y) faces.push("north");
        if (by === b.y + b.height - 1) faces.push("south");
        if (bx === b.x) faces.push("west");
        if (bx === b.x + b.width - 1) faces.push("east");
        return faces;
      };

      const addDoorAssembly = (
        dx: number,
        dy: number,
        faces: WallFace[],
        isLockedDummy: boolean,
      ) => {
        const frameGroup = new THREE.Group();
        const isNS = dy === b.y || dy === b.y + b.height - 1;
        // Lintel above doorway
        addBoxMesh(frameGroup, 1, 0.52, 1, dx + 0.5, FLOOR_H - 0.26, dy + 0.5, wallMat);
        // Solid threshold floor pad beneath EVERY door (both normal & locked) to block water bleed
        addBoxMesh(frameGroup, 1.0, 0.04, 1.0, dx + 0.5, 0.02, dy + 0.5, doorThresholdMat, false);
        // Threshold mat on ground so real entrances pop
        if (!isLockedDummy) {
          addBoxMesh(frameGroup, 0.82, 0.02, 0.82, dx + 0.5, 0.045, dy + 0.5, matMat, false);
        }
        // Storefront awning / canopy projecting above the exterior face
        if (faces.includes("south")) {
          addBoxMesh(frameGroup, 0.96, 0.14, 0.48, dx + 0.5, 2.24, dy + 1.24, awningMat);
        } else if (faces.includes("north")) {
          addBoxMesh(frameGroup, 0.96, 0.14, 0.48, dx + 0.5, 2.24, dy - 0.24, awningMat);
        } else if (faces.includes("east")) {
          addBoxMesh(frameGroup, 0.48, 0.14, 0.96, dx + 1.24, 2.24, dy + 0.5, awningMat);
        } else if (faces.includes("west")) {
          addBoxMesh(frameGroup, 0.48, 0.14, 0.96, dx - 0.24, 2.24, dy + 0.5, awningMat);
        }
        // Jambs + Pivoting Door Panel
        const pivot = new THREE.Group();
        if (isNS) {
          addBoxMesh(frameGroup, 0.12, 2.08, 0.28, dx + 0.08, 1.04, dy + 0.5, doorFrameMat);
          addBoxMesh(frameGroup, 0.12, 2.08, 0.28, dx + 0.92, 1.04, dy + 0.5, doorFrameMat);
          pivot.position.set(dx + 0.14, 0, dy + 0.5);
          addBoxMesh(pivot, 0.72, 2.04, 0.12, 0.36, 1.02, 0, doorWoodMat);
        } else {
          addBoxMesh(frameGroup, 0.28, 2.08, 0.12, dx + 0.5, 1.04, dy + 0.08, doorFrameMat);
          addBoxMesh(frameGroup, 0.28, 2.08, 0.12, dx + 0.5, 1.04, dy + 0.92, doorFrameMat);
          pivot.position.set(dx + 0.5, 0, dy + 0.14);
          addBoxMesh(pivot, 0.12, 2.04, 0.72, 0, 1.02, 0.36, doorWoodMat);
        }
        frameGroup.add(pivot);
        l0Walls.add(frameGroup);
        l0WallTags.push({ obj: frameGroup, faces });
        if (!isLockedDummy) {
          doors.push({
            x: dx,
            y: dy,
            buildingId: b.id,
            pivot,
            openAngle: isNS ? (dy === b.y ? 1.45 : -1.45) : dx === b.x ? -1.45 : 1.45,
          });
        }
      };

      for (let by = b.y; by < b.y + b.height; by++) {
        for (let bx = b.x; bx < b.x + b.width; bx++) {
          const tile0 = map.layers[0][by][bx];
          const faces = getWallFaces(bx, by);

          if (tile0 === "FLOOR_INTERIOR" || tile0 === "STAIRS_UP" || tile0 === "STAIRS_DOWN") {
            const shroudMesh = addBoxMesh(
              l0PeekShroudGroup,
              1,
              0.12,
              1,
              bx + 0.5,
              FLOOR_H - 0.06,
              by + 0.5,
              capMat,
              false,
            );
            l0InteriorTileShrouds.set(tileKey(bx, by, 0), shroudMesh);
          }

          if (tile0 === "DOOR") {
            addDoorAssembly(bx, by, faces, false);
          } else if (tile0 === "WALL") {
            const isPerim = faces.length > 0;
            const isMidLockDoor =
              b.isLockedPreset &&
              isPerim &&
              ((by === b.y + b.height - 1 && bx === b.x + Math.floor(b.width / 2)) ||
                (bx === b.x + b.width - 1 && by === b.y + Math.floor(b.height / 2)));

            if (isMidLockDoor) {
              addDoorAssembly(bx, by, faces, true);
            } else {
              // Layer 0 wall (always FLOOR_H = 2.6m for clean Layer 0 slicing)
              const w0 = addBoxMesh(
                l0Walls,
                1,
                FLOOR_H,
                1,
                bx + 0.5,
                FLOOR_H / 2,
                by + 0.5,
                wallMat,
              );
              l0WallTags.push({ obj: w0, faces });

              if (isPerim && (bx + by) % 2 === 0) {
                const win0 = addBoxMesh(
                  l0Walls,
                  1.04,
                  0.75,
                  1.04,
                  bx + 0.5,
                  FLOOR_H * 0.58,
                  by + 0.5,
                  windowMat,
                  false,
                  false,
                );
                l0WallTags.push({ obj: win0, faces });
              }
            }

            // 1-story buildings extend upper facade inside l1Group so L1/L2 views have zero floating gaps
            if (!b.hasSecondFloor) {
              const upperH = isPerim ? FLOOR_H + hBonus : FLOOR_H;
              const wUpper = addBoxMesh(
                l1Group,
                1,
                upperH,
                1,
                bx + 0.5,
                FLOOR_H + upperH / 2,
                by + 0.5,
                wallMat,
              );
              l1WallTags.push({ obj: wUpper, faces });
              if (isPerim) {
                const cornice = addBoxMesh(
                  l1Group,
                  1.08,
                  0.1,
                  1.08,
                  bx + 0.5,
                  FLOOR_H + 0.05,
                  by + 0.5,
                  doorFrameMat,
                  false,
                );
                l1WallTags.push({ obj: cornice, faces });
              }
            }
          }

          // Layer 1 walls if 2-story
          if (b.hasSecondFloor && map.layers[1][by][bx] === "WALL") {
            const isPerim1 = faces.length > 0;
            const upperH1 = isPerim1 ? FLOOR_H + hBonus : FLOOR_H;
            const w1 = addBoxMesh(
              l1Group,
              1,
              upperH1,
              1,
              bx + 0.5,
              FLOOR_H + upperH1 / 2,
              by + 0.5,
              wallMat,
            );
            l1WallTags.push({ obj: w1, faces });
            if (isPerim1) {
              const cornice1 = addBoxMesh(
                l1Group,
                1.08,
                0.1,
                1.08,
                bx + 0.5,
                FLOOR_H + 0.05,
                by + 0.5,
                doorFrameMat,
                false,
              );
              l1WallTags.push({ obj: cornice1, faces });
            }
            if (isPerim1 && (bx + by) % 2 === 0) {
              const win1 = addBoxMesh(
                l1Group,
                1.04,
                0.75,
                1.04,
                bx + 0.5,
                FLOOR_H * 1.58,
                by + 0.5,
                windowMat,
                false,
                false,
              );
              l1WallTags.push({ obj: win1, faces });
            }
          }

          // Layer 2 Rooftop slab (recessed deck at FLOOR_H * 2) + perimeter parapet coping
          if (map.layers[2][by][bx] === "ROOF") {
            addBoxMesh(
              l2RoofGroup,
              1,
              0.24,
              1,
              bx + 0.5,
              FLOOR_H * 2 - 0.12,
              by + 0.5,
              roofMat,
            );
            if (faces.length > 0) {
              const parapetH = 0.24 + hBonus;
              addBoxMesh(
                l2RoofGroup,
                1.02,
                parapetH,
                1.02,
                bx + 0.5,
                FLOOR_H * 2 + parapetH / 2,
                by + 0.5,
                wallMat,
              );
              addBoxMesh(
                l2RoofGroup,
                1.08,
                0.08,
                1.08,
                bx + 0.5,
                FLOOR_H * 2 + parapetH + 0.04,
                by + 0.5,
                doorFrameMat,
              );
            }
          }
        }
      }

      // Opaque Ceiling Caps for Closed-Interior Concealment on Layer 0 & Layer 1
      const isThemedShop =
        b.category === "SHOP" && Boolean(b.shopType && b.shopType in SHOP_VISUAL_THEMES);
      const isHotel = b.category === "HOTEL";
      const showBuildingLabel = !isThemedShop && !isHotel && isPublicNamedBuilding(b);
      const labelTex = showBuildingLabel ? createTextBadgeTexture(b.name.split(" (")[0]) : null;
      addBoxMesh(
        l0CeilingCap,
        b.width - 0.15,
        0.12,
        b.height - 0.15,
        b.x + b.width / 2,
        FLOOR_H - 0.06,
        b.y + b.height / 2,
        capMat,
        false,
        true,
        [b.width, b.height],
      );
      if (labelTex) {
        const l0Label = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
        );
        l0Label.scale.set(5.2, 1.0, 1);
        l0Label.position.set(b.x + b.width / 2, FLOOR_H + 0.9, b.y + b.height / 2);
        l0CeilingCap.add(l0Label);
      }

      addBoxMesh(
        l1CeilingCap,
        b.width - 0.15,
        0.12,
        b.height - 0.15,
        b.x + b.width / 2,
        FLOOR_H * 2 - 0.06,
        b.y + b.height / 2,
        roofMat,
        false,
        true,
        [b.width, b.height],
      );

      // Building label floating above Layer 2 rooftop (Public venues only)
      if (labelTex) {
        const labelSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
        );
        labelSprite.scale.set(5.5, 1.05, 1);
        labelSprite.position.set(b.x + b.width / 2, FLOOR_H * 2 + 1.1 + hBonus, b.y + b.height / 2);
        l2RoofGroup.add(labelSprite);
      }

      if (isThemedShop) {
        buildShopStorefront3D({
          building: b,
          l0Walls,
          l0CeilingCap,
          l2RoofGroup,
          hBonus,
          mat: getLandmarkMat,
          texCache: shopTexCache,
          animatedOut: animatedInteractables,
        });
      } else if (isHotel) {
        buildHotelLandmark3D({
          building: b,
          l0Walls,
          l0Interior,
          l0CeilingCap,
          l2RoofGroup,
          hBonus,
          mat: getLandmarkMat,
          texCache: hotelTexCache,
          propTex: propTexPack,
          animatedOut: animatedInteractables,
        });
      } else if (b.isEmptyForBase && !b.isLockedPreset) {
        buildVacantBaseInterior3D({
          building: b,
          l0Interior,
          propTex: propTexPack,
          mat: getLandmarkMat,
        });
      }

      // Per-sector architectural rooftop & facade accents
      const bCenterX = b.x + b.width / 2;
      const bCenterZ = b.y + b.height / 2;
      const roofTopY = FLOOR_H * 2;
      const parapetTopY = FLOOR_H * 2 + 0.28 + hBonus;
      if (bSectorId === 1) {
        // Commercial neon rooftop sign strip
        const neonColor = (b.x + b.y) % 2 === 0 ? 0x22d3ee : 0xf472b6;
        let neonMat = matCache.get(`neon_${neonColor}`);
        if (!neonMat) {
          neonMat = new THREE.MeshStandardMaterial({
            color: neonColor,
            emissive: neonColor,
            emissiveIntensity: 1.3,
            roughness: 0.25,
          });
          matCache.set(`neon_${neonColor}`, neonMat);
        }
        addBoxMesh(
          l2RoofGroup,
          Math.max(1.2, b.width - 1.4),
          0.26,
          0.18,
          bCenterX,
          parapetTopY + 0.16,
          b.y + b.height - 0.15,
          neonMat,
          false,
          false,
        );
      } else if (bSectorId === 3 || b.shopType === "SHRINE") {
        // Temple Shrine vermilion ridge beam
        let vermMat = matCache.get("shrine_vermilion");
        if (!vermMat) {
          vermMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 });
          matCache.set("shrine_vermilion", vermMat);
        }
        addBoxMesh(
          l2RoofGroup,
          Math.max(1.4, b.width - 0.6),
          0.24,
          0.34,
          bCenterX,
          roofTopY + 0.14,
          bCenterZ,
          vermMat,
        );
      } else if (bSectorId === 6 || b.shopType === "CHURCH") {
        // Church Hill gothic slate spire
        let slateMat = matCache.get("church_slate");
        if (!slateMat) {
          slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
          matCache.set("church_slate", slateMat);
        }
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.2, 4), slateMat);
        spire.position.set(bCenterX, roofTopY + 1.1, bCenterZ);
        spire.rotation.y = Math.PI / 4;
        spire.castShadow = true;
        l2RoofGroup.add(spire);
      } else if (bSectorId === 2 || bSectorId === 8) {
        // Industrial / Harbor rusted steel vents
        let rustMat = matCache.get("rust_steel");
        if (!rustMat) {
          rustMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85, metalness: 0.35 });
          matCache.set("rust_steel", rustMat);
        }
        addBoxMesh(
          l2RoofGroup,
          0.9,
          0.42,
          0.9,
          bCenterX - 0.6,
          roofTopY + 0.21,
          bCenterZ,
          rustMat,
        );
      }
    }

    // Street, Underground & Interior 3D Props
    const streetPropGroup = new THREE.Group();
    const undergroundPropGroup = new THREE.Group();
    const lampGlowGroup = new THREE.Group();
    scene.add(streetPropGroup, undergroundPropGroup, lampGlowGroup);
    const lampGlowTex = createLampGlowTexture();

    if (map.transitStations) {
      for (const st of map.transitStations) {
        if (st.mode !== "SUBWAY") continue;
        buildSubwayStationTrain3D(
          undergroundPropGroup,
          st,
          map,
          getLandmarkMat,
          landmarkTexCache,
          animatedInteractables,
        );
      }
    }

    if (map.props) {
      const propByPos = new Map<string, MapProp>();
      for (const prop of map.props) {
        propByPos.set(`${prop.x},${prop.y},${prop.z}`, prop);
      }
      for (const prop of map.props) {
        if (!q.showDecorativeProps && !prop.buildingId && DECORATIVE_MICRO_PROP_KINDS.has(prop.kind)) {
          continue;
        }
        if (prop.z === -1) {
          addProp3D(
            undergroundPropGroup,
            prop,
            null,
            matCache,
            propByPos,
            lampGlowTex,
            map,
            landmarkTexCache,
            animatedInteractables,
            propTexPack,
          );
        } else if (prop.buildingId) {
          const bg = buildingGroups.get(prop.buildingId);
          if (bg) {
            if (prop.z === 0) {
              const bucket = new THREE.Group();
              addProp3D(
                bucket,
                prop,
                null,
                matCache,
                propByPos,
                lampGlowTex,
                map,
                landmarkTexCache,
                animatedInteractables,
                propTexPack,
              );
              const ownerBld = buildingById.get(prop.buildingId);
              if (
                ownerBld?.category === "SHOP" &&
                ownerBld.shopType &&
                ownerBld.shopType in SHOP_VISUAL_THEMES &&
                (prop.kind === "COUNTER" || prop.kind === "ALTAR")
              ) {
                buildShopCounterBeacon3D({
                  parent: bucket,
                  px: prop.x + 0.5,
                  py: 0,
                  pz: prop.y + 0.5,
                  shopType: ownerBld.shopType as ShopType,
                  texCache: shopTexCache,
                  animatedOut: animatedInteractables,
                });
              }
              bg.l0Interior.add(bucket);
              bg.l0InteriorPropBuckets.push({
                key: tileKey(prop.x, prop.y, 0),
                obj: bucket,
              });
            } else {
              const target = prop.z === 1 ? bg.l1Group : bg.l2RoofGroup;
              addProp3D(
                target,
                prop,
                null,
                matCache,
                propByPos,
                lampGlowTex,
                map,
                landmarkTexCache,
                animatedInteractables,
                propTexPack,
              );
            }
          }
        } else if (prop.z === 2) {
          const b = getBuildingAt(map, prop.x, prop.y);
          const bg = b ? buildingGroups.get(b.id) : undefined;
          addProp3D(
            bg ? bg.l2RoofGroup : streetPropGroup,
            prop,
            null,
            matCache,
            propByPos,
            lampGlowTex,
            map,
            landmarkTexCache,
            animatedInteractables,
            propTexPack,
          );
        } else {
          addProp3D(
            streetPropGroup,
            prop,
            lampGlowGroup,
            matCache,
            propByPos,
            lampGlowTex,
            map,
            landmarkTexCache,
            animatedInteractables,
            propTexPack,
          );
        }
      }
    }

    // Enriched sector-specific ambient landmarks (Harbor cranes & Temple stone lanterns)
    if (map.sectors) {
      const harborSector = map.sectors.find((s) => s.id === 8);
      if (harborSector) {
        const craneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6, metalness: 0.4 });
        const craneDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.5 });
        for (const cx of [harborSector.centerPoint.x - 8, harborSector.centerPoint.x + 8]) {
          const cz = Math.min(map.height - 4, harborSector.bounds.y + harborSector.bounds.height - 3);
          addBoxMesh(streetPropGroup, 0.55, 4.8, 0.55, cx + 0.5, 2.4, cz + 0.5, craneMat);
          addBoxMesh(streetPropGroup, 3.6, 0.32, 0.32, cx + 1.8, 4.7, cz + 0.5, craneMat);
          addBoxMesh(streetPropGroup, 0.08, 1.4, 0.08, cx + 3.2, 3.9, cz + 0.5, craneDarkMat, false);
        }
      }
      const templeSector = map.sectors.find((s) => s.id === 3);
      if (templeSector) {
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
        const lanternGlowMat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.1,
        });
        for (const lx of [templeSector.centerPoint.x - 3, templeSector.centerPoint.x + 3]) {
          const lz = templeSector.centerPoint.y + 4;
          addBoxMesh(streetPropGroup, 0.34, 0.8, 0.34, lx + 0.5, 0.4, lz + 0.5, stoneMat);
          addBoxMesh(streetPropGroup, 0.28, 0.28, 0.28, lx + 0.5, 0.94, lz + 0.5, lanternGlowMat, false);
          addBoxMesh(streetPropGroup, 0.46, 0.14, 0.46, lx + 0.5, 1.15, lz + 0.5, stoneMat);
        }
      }
    }

    // Fog of War DataTexture (1 draw call for entire city)
    const fogData = new Uint8Array(map.width * map.height * 4);
    const fogTexture = new THREE.DataTexture(fogData, map.width, map.height, THREE.RGBAFormat);
    fogTexture.magFilter = THREE.NearestFilter;
    fogTexture.minFilter = THREE.NearestFilter;
    const fogMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width, map.height),
      new THREE.MeshBasicMaterial({
        map: fogTexture,
        transparent: true,
        depthWrite: false,
      }),
    );
    fogMesh.rotation.x = -Math.PI / 2;
    fogMesh.position.set(map.width / 2, 0.03, map.height / 2);
    scene.add(fogMesh);

    const overlayGroup = new THREE.Group();
    const districtOverlayGroup = new THREE.Group();
    const grailAuraGroup = new THREE.Group();
    const transitOverlayGroup = new THREE.Group();
    const standeeGroup = new THREE.Group();
    const hoverGroup = new THREE.Group();
    const tutorialBeaconGroup = new THREE.Group();
    tutorialBeaconGroup.visible = false;
    const senseMagicGroup = new THREE.Group();
    // Non-blocking city scenario polish: instanced zebra crosswalks + Japanese rooftop skyline details
    buildCityScenarioDetails3D({
      map,
      streetPropGroup,
      buildingGroups,
      matCache,
      includeRooftopDetails: q.showDecorativeProps,
    });

    scene.add(
      overlayGroup,
      districtOverlayGroup,
      grailAuraGroup,
      transitOverlayGroup,
      standeeGroup,
      rigManager.rootGroup,
      hoverGroup,
      tutorialBeaconGroup,
      senseMagicGroup,
    );

    cacheRef.current = {
      scene,
      camera,
      renderer,
      sunLight,
      hemiLight,
      waterMesh,
      waterMat,
      layerTerrainGroups,
      streetPropGroup,
      leylineGroup,
      undergroundWallsGroup,
      undergroundWallTags,
      undergroundPropGroup,
      buildingGroups,
      lampGlowGroup,
      fogData,
      fogTexture,
      fogMesh,
      overlayGroup,
      districtOverlayGroup,
      grailAuraGroup,
      transitOverlayGroup,
      standeeGroup,
      hoverGroup,
      tutorialBeaconGroup,
      senseMagicGroup,
      standeeHitTargets: [],
      animatedStandees: [],
      animatedInteractables,
      boundedFieldDynamicMarkers,
      rigManager,
      propTexPack,
      gridHelper,
      showLampGlows: q.showLampGlows,
    };

    const projectToScreen = (pos: GridCoord): { x: number; y: number } | null => {
      const currentHost = hostRef.current;
      const currentCache = cacheRef.current;
      if (!currentHost || !currentCache) return null;
      const worldPt = new THREE.Vector3(pos.x + 0.5, pos.z * FLOOR_H + 0.35, pos.y + 0.5);
      // Reject points behind the camera (prevents inverted VFX popups in First-Person mode)
      const camForward = new THREE.Vector3();
      currentCache.camera.getWorldDirection(camForward);
      const toPt = worldPt.clone().sub(currentCache.camera.position);
      if (camForward.dot(toPt) <= 0.1) return null;
      const v = worldPt.project(currentCache.camera);
      if (v.z > 1 || v.z < -1) return null;
      const w = currentHost.clientWidth;
      const h = currentHost.clientHeight;
      if (w <= 0 || h <= 0) return null;
      return {
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
      };
    };
    onRegisterProjectorRef.current?.(projectToScreen);
    onRegisterCinematicCameraRef.current?.((cam) => {
      cinematicCameraOverrideRef.current = cam;
      if (cam) syncCameraTransform(false);
    });

    if (!cameraCtrlRef.current.initialized) {
      cameraCtrlRef.current.targetX = activePosRef.current.x + 0.5;
      cameraCtrlRef.current.targetY = activePosRef.current.z * FLOOR_H;
      cameraCtrlRef.current.targetZ = activePosRef.current.y + 0.5;
      cameraCtrlRef.current.initialized = true;
    }
    syncCameraTransform();

    let rafId = 0;
    let lastTimeMs = performance.now();
    let frameCounter = 0;
    let perfFrames = 0;
    let perfLastSampleMs = lastTimeMs;
    const startTimeMs = lastTimeMs;
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      frameCounter += 1;
      const nowMs = performance.now();
      const dt = Math.min(0.1, (nowMs - lastTimeMs) / 1000);
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;

      waterMat.uniforms.uTime.value = elapsed;
      tacticalTimeUniformRef.current.value = elapsed;

      const curCache = cacheRef.current;
      if (curCache) {
        // Wave 2: Procedural articulated 3D rig animation + smooth tile interpolation
        curCache.rigManager.updateFrame(
          elapsed,
          dt,
          curCache.camera.position,
          frameCounter,
          debugRigPoseOverrideRef.current,
          q.rigLodDistance,
          q.rigFarFrameSkip,
        );

        // Subtle idle bob / breathing animation on live standee sprites (summons)
        for (const entry of curCache.animatedStandees) {
          const wave = Math.sin(elapsed * 2.4 + entry.phaseOffset);
          entry.sprite.position.y = entry.baseY + wave * 0.04;
          entry.sprite.scale.y = entry.baseScaleY * (1 + wave * 0.015);
        }

        // Bounded Field dynamic arcane sigils & Lv.4 crystal halos
        for (const marker of curCache.boundedFieldDynamicMarkers) {
          if (marker.spinMesh) {
            marker.spinMesh.rotation.y =
              elapsed * (marker.spinSpeed ?? 0.5) + marker.phaseOffset;
          }
        }

        // Pulsing rings, bobbing overhead badges, and directional chevrons on interactable landmarks
        for (const marker of curCache.animatedInteractables) {
          if (marker.ringMesh && typeof marker.ringBaseOpacity === "number") {
            const pulse = Math.sin(elapsed * 3.0 + marker.phaseOffset);
            const scale = 1 + 0.08 * pulse;
            marker.ringMesh.scale.set(scale, scale, 1);
            const rMat = marker.ringMesh.material as THREE.MeshBasicMaterial;
            rMat.opacity = marker.ringBaseOpacity * (0.62 + 0.38 * (0.5 + 0.5 * pulse));
          }
          if (marker.badgeSprite && typeof marker.badgeBaseY === "number") {
            marker.badgeSprite.position.y =
              marker.badgeBaseY + Math.sin(elapsed * 2.2 + marker.phaseOffset) * 0.08;
          }
          if (marker.chevronMesh && typeof marker.chevronBaseY === "number") {
            marker.chevronMesh.position.y =
              marker.chevronBaseY + Math.sin(elapsed * 3.6 + marker.phaseOffset) * 0.10;
          }
          if (marker.spinMesh) {
            marker.spinMesh.rotation.y =
              elapsed * (marker.spinSpeed ?? 1.6) + marker.phaseOffset;
          }
        }

        // Day 12+ Grail District golden aura pulse
        if (curCache.grailAuraGroup.children.length > 0) {
          const auraPulse = 0.72 + 0.28 * Math.sin(elapsed * 2.4);
          for (const child of curCache.grailAuraGroup.children) {
            const baseOpacity = child.userData.baseOpacity as number | undefined;
            const mat = (child as THREE.Mesh | THREE.LineLoop).material as
              | THREE.Material
              | undefined;
            if (typeof baseOpacity === "number" && mat && "opacity" in mat) {
              (mat as THREE.MeshBasicMaterial).opacity = baseOpacity * auraPulse;
            }
          }
        }

        // Interactive tutorial beacon pulse & bob
        if (curCache.tutorialBeaconGroup.visible) {
          const ringPulse = 1 + 0.16 * Math.sin(elapsed * 4.2);
          const opacityPulse = 0.72 + 0.28 * Math.sin(elapsed * 4.2);
          for (const child of curCache.tutorialBeaconGroup.children) {
            const role = child.userData.tutorialRole as string | undefined;
            if (role === "ring") {
              child.scale.set(ringPulse, ringPulse, 1);
              const baseOpacity = child.userData.baseOpacity as number | undefined;
              const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
              if (typeof baseOpacity === "number" && mat) {
                mat.opacity = baseOpacity * opacityPulse;
              }
            } else if (role === "cylinder") {
              const baseOpacity = child.userData.baseOpacity as number | undefined;
              const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
              if (typeof baseOpacity === "number" && mat) {
                mat.opacity = baseOpacity * (0.75 + 0.25 * Math.sin(elapsed * 3.1));
              }
            } else if (role === "label") {
              const baseY = child.userData.baseY as number | undefined;
              if (typeof baseY === "number") {
                child.position.y = baseY + Math.sin(elapsed * 3.0) * 0.16;
              }
            }
          }
        }

        // Tech-vision Sense Magic radial scan wave & pulsing detection zones
        const smEffects = senseMagicEffectsRef.current;
        if (smEffects.length > 0) {
          for (let i = smEffects.length - 1; i >= 0; i--) {
            const eff = smEffects[i];
            const t = (nowMs - eff.startMs) / eff.durationMs;
            if (t >= 1) {
              curCache.senseMagicGroup.remove(eff.group);
              disposeObjectTree(eff.group);
              smEffects.splice(i, 1);
              continue;
            }
            if (eff.kind === "WAVE") {
              const eased = 1 - Math.pow(1 - t, 3);
              const r = 0.5 + (eff.maxRadius - 0.5) * eased;
              eff.group.scale.set(r, 1, r);
              const fade = Math.max(0, 1 - Math.pow(t, 1.8));
              eff.primaryMat.opacity = eff.primaryBaseOpacity * fade;
              if (eff.secondaryMat && typeof eff.secondaryBaseOpacity === "number") {
                eff.secondaryMat.opacity = eff.secondaryBaseOpacity * fade;
              }
              if (eff.discMat && typeof eff.discBaseOpacity === "number") {
                eff.discMat.opacity = eff.discBaseOpacity * fade;
              }
            } else {
              const fadeIn = Math.min(1, t / 0.08);
              const fadeOut = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
              const env = fadeIn * fadeOut;
              const pulseSpeed = eff.inLos ? 5.6 : 3.2;
              const pulse = 0.62 + 0.38 * Math.sin(elapsed * pulseSpeed);
              eff.primaryMat.opacity = eff.primaryBaseOpacity * env * pulse;
              if (eff.secondaryMat && typeof eff.secondaryBaseOpacity === "number") {
                eff.secondaryMat.opacity = eff.secondaryBaseOpacity * env * (0.7 + 0.3 * Math.sin(elapsed * (pulseSpeed + 1.1)));
              }
              if (eff.discMat && typeof eff.discBaseOpacity === "number") {
                eff.discMat.opacity = eff.discBaseOpacity * env * (0.55 + 0.45 * Math.sin(elapsed * (pulseSpeed * 0.85)));
              }
              if (eff.ringGroup) {
                const s = 1 + (eff.inLos ? 0.045 : 0.025) * Math.sin(elapsed * 4.0);
                eff.ringGroup.scale.set(s, 1, s);
              }
              if (eff.labelSprite && eff.labelMat && typeof eff.labelBaseY === "number") {
                eff.labelMat.opacity = env * (0.85 + 0.15 * pulse);
                eff.labelSprite.position.y = eff.labelBaseY + Math.sin(elapsed * 3.0) * 0.12;
              }
            }
          }
        }

        // Smooth roof cutaway opacity transitions
        for (const bg of curCache.buildingGroups.values()) {
          if (Math.abs(bg.currentRoofOpacity - bg.targetRoofOpacity) > 0.01) {
            bg.currentRoofOpacity += (bg.targetRoofOpacity - bg.currentRoofOpacity) * Math.min(1, dt * 10);
          } else {
            bg.currentRoofOpacity = bg.targetRoofOpacity;
          }
          const isOpaque = bg.currentRoofOpacity >= 0.98;
          const nextTransparent = !isOpaque;
          const transparentChanged = bg.roofMat.transparent !== nextTransparent;
          if (transparentChanged || Math.abs(bg.roofMat.opacity - bg.currentRoofOpacity) > 0.01) {
            bg.roofMat.transparent = nextTransparent;
            bg.roofMat.opacity = bg.currentRoofOpacity;
            bg.roofMat.depthWrite = isOpaque;
            // Only flag needsUpdate when transparency flips (never during continuous opacity lerp!)
            if (transparentChanged) {
              bg.roofMat.needsUpdate = true;
            }
          }
          if (bg.l2RoofGroup.visible !== (bg.currentRoofOpacity > 0.03)) {
            bg.l2RoofGroup.visible = bg.currentRoofOpacity > 0.03;
          }
        }
      }

      if (cameraViewModeRef.current === "FIRST_PERSON" && curCache) {
        const fpKey = getActiveFpRigKey();
        const bobY =
          fpKey && curCache.rigManager.isRigMoving(fpKey) ? Math.sin(elapsed * 11) * 0.032 : 0;
        syncCameraTransform(true, bobY);
      }

      if (
        cameraViewModeRef.current === "TACTICAL" &&
        edgePanningRef.current &&
        (edgePanVecRef.current.x !== 0 || edgePanVecRef.current.y !== 0)
      ) {
        const c = cameraCtrlRef.current;
        const speed = 0.22 * cameraPanSpeedRef.current;
        const rightX = Math.cos(c.yaw);
        const rightZ = -Math.sin(c.yaw);
        const fwdX = -Math.sin(c.yaw);
        const fwdZ = -Math.cos(c.yaw);
        const ex = edgePanVecRef.current.x;
        const ey = edgePanVecRef.current.y;
        c.targetX += (ex * rightX - ey * fwdX) * speed;
        c.targetZ += (ex * rightZ - ey * fwdZ) * speed;
        syncCameraTransform();
      }
      renderer.render(scene, camera);

      const perfCb = onReportPerfStatsRef.current;
      if (perfCb) {
        perfFrames += 1;
        const sampleElapsed = nowMs - perfLastSampleMs;
        if (sampleElapsed >= 500) {
          perfCb({
            fps: Math.round((perfFrames * 1000) / Math.max(1, sampleElapsed)),
            drawCalls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
            programs: renderer.info.programs?.length ?? 0,
          });
          perfFrames = 0;
          perfLastSampleMs = nowMs;
        }
      }
    };
    renderLoop();

    const onResize = () => {
      if (!host) return;
      camera.aspect = Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
      hostRectRef.current = host.getBoundingClientRect();
    };
    window.addEventListener("resize", onResize);

    return () => {
      onRegisterProjectorRef.current?.(null);
      onRegisterCinematicCameraRef.current?.(null);
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(rafId);
      disposeTutorialBeaconGroup(tutorialBeaconGroup);
      disposeObjectTree(senseMagicGroup);
      senseMagicEffectsRef.current = [];
      disposeGroupChildren(overlayGroup);
      disposeGroupChildren(districtOverlayGroup);
      disposeGroupChildren(grailAuraGroup);
      disposeGroupChildren(transitOverlayGroup);
      disposeGroupChildren(standeeGroup);
      disposeGroupChildren(hoverGroup);
      matCache.forEach((m) => m.dispose());
      matCache.clear();
      texPack.dispose();
      landmarkTexCache.dispose();
      shopTexCache.dispose();
      hotelTexCache.dispose();
      propTexPack.dispose();
      coastTex.dispose();
      waterMat.dispose();
      rigManager.dispose();
      gridTex.dispose();
      renderer.dispose();
      cacheRef.current = null;
    };
  }, [map, graphicsQuality]);

  // 1a) Lightweight GridHelper visibility toggle (never destroys the WebGL scene!)
  useEffect(() => {
    const cache = cacheRef.current;
    if (cache) {
      cache.gridHelper.visible = showGridCoords;
    }
  }, [showGridCoords]);

  // 2) Dynamic Atmospheric Lighting (Day / Sunset / Night / Interiors)
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const effectiveMode = lightingPreviewMode === "AUTO" ? dayPhase : lightingPreviewMode;
    if (effectiveMode === "DAY") {
      cache.scene.background = new THREE.Color(0x1b2b44);
      cache.scene.fog = new THREE.FogExp2(0x1b2b44, 0.0028);
      cache.hemiLight.color.setHex(0xdbeafe);
      cache.hemiLight.groundColor.setHex(0x334155);
      cache.hemiLight.intensity = 1.05;
      cache.sunLight.color.setHex(0xfff3d6);
      cache.sunLight.intensity = 1.45;
      cache.lampGlowGroup.visible = false;
      cache.waterMat.uniforms.uDeepColor.value.setHex(0x0b3a60);
      cache.waterMat.uniforms.uShallowColor.value.setHex(0x1ca3c8);
      cache.waterMat.uniforms.uSpecularColor.value.setHex(0xf8fdff);
      cache.waterMat.uniforms.uFoamColor.value.setHex(0xeef8ff);
    } else if (effectiveMode === "SUNSET") {
      cache.scene.background = new THREE.Color(0x2a1829);
      cache.scene.fog = new THREE.FogExp2(0x2a1829, 0.0038);
      cache.hemiLight.color.setHex(0xfdba74);
      cache.hemiLight.groundColor.setHex(0x312e81);
      cache.hemiLight.intensity = 0.85;
      cache.sunLight.color.setHex(0xfb923c);
      cache.sunLight.intensity = 1.25;
      cache.lampGlowGroup.visible = true;
      cache.waterMat.uniforms.uDeepColor.value.setHex(0x1d2248);
      cache.waterMat.uniforms.uShallowColor.value.setHex(0x8e5672);
      cache.waterMat.uniforms.uSpecularColor.value.setHex(0xffd28a);
      cache.waterMat.uniforms.uFoamColor.value.setHex(0xffe9cf);
    } else if (effectiveMode === "INTERIORS") {
      cache.scene.background = new THREE.Color(0x162033);
      cache.scene.fog = new THREE.FogExp2(0x162033, 0.0012);
      cache.hemiLight.color.setHex(0xf8fafc);
      cache.hemiLight.groundColor.setHex(0x475569);
      cache.hemiLight.intensity = 1.35;
      cache.sunLight.color.setHex(0xffffff);
      cache.sunLight.intensity = 1.15;
      cache.lampGlowGroup.visible = false;
      cache.waterMat.uniforms.uDeepColor.value.setHex(0x0f2f4e);
      cache.waterMat.uniforms.uShallowColor.value.setHex(0x2179a8);
      cache.waterMat.uniforms.uSpecularColor.value.setHex(0xd4f1ff);
      cache.waterMat.uniforms.uFoamColor.value.setHex(0xe2f3ff);
    } else {
      cache.scene.background = new THREE.Color(0x070b13);
      cache.scene.fog = new THREE.FogExp2(0x070b13, 0.005);
      cache.hemiLight.color.setHex(0x93c5fd);
      cache.hemiLight.groundColor.setHex(0x0f172a);
      cache.hemiLight.intensity = 0.55;
      cache.sunLight.color.setHex(0x93c5fd);
      cache.sunLight.intensity = 0.72;
      cache.lampGlowGroup.visible = true;
      cache.waterMat.uniforms.uDeepColor.value.setHex(0x061529);
      cache.waterMat.uniforms.uShallowColor.value.setHex(0x134e7c);
      cache.waterMat.uniforms.uSpecularColor.value.setHex(0x7dd3fc);
      cache.waterMat.uniforms.uFoamColor.value.setHex(0xa8d8ef);
    }
    cutawayFnRef.current?.();
  }, [dayPhase, lightingPreviewMode, map]);

  // 3) Center camera on trigger
  useEffect(() => {
    if (centerSignal === 0) return;
    if (cameraViewModeRef.current === "FIRST_PERSON") {
      fpCtrlRef.current.pitch = FP_DEFAULT_PITCH;
      fpCtrlRef.current.fov = FP_DEFAULT_FOV;
      syncCameraTransform();
      return;
    }
    const focusPos = controlledPosRef.current;
    cameraCtrlRef.current.targetX = focusPos.x + 0.5;
    cameraCtrlRef.current.targetY = focusPos.z * FLOOR_H;
    cameraCtrlRef.current.targetZ = focusPos.y + 0.5;
    syncCameraTransform();
  }, [centerSignal]);

  // 3a) Auto-center camera on spawn, teleports, or long-distance jumps (>= 8 tiles or far off-center)
  useEffect(() => {
    if (cinematicCameraOverrideRef.current) return;
    const pos = activeUnit.pos;
    const prev = prevMasterPosRef.current;
    const c = cameraCtrlRef.current;
    const isInitial = prev === null;
    const jumpDist = prev ? Math.hypot(pos.x - prev.x, pos.y - prev.y) : 0;
    const camDist = Math.hypot(pos.x + 0.5 - c.targetX, pos.y + 0.5 - c.targetZ);

    if (isInitial || jumpDist >= 8 || (jumpDist > 0 && camDist > 12)) {
      c.targetX = pos.x + 0.5;
      c.targetY = pos.z * FLOOR_H;
      c.targetZ = pos.y + 0.5;
      syncCameraTransform();
    }
    prevMasterPosRef.current = { ...pos };
  }, [activeUnit.pos.x, activeUnit.pos.y, activeUnit.pos.z]);

  // 3b) Auto-track camera elevation when active controlled unit changes height layer (e.g. L0 <-> L-1)
  const trackedZ =
    activeControlActor === "SUMMON" && activeOwnSummon
      ? activeOwnSummon.pos.z
      : activeControlActor === "SWARM" && ownSpySwarm
        ? ownSpySwarm.pos.z
        : activeControlActor === "SERVANT" && ownServant
          ? ownServant.pos.z
          : activeUnit.pos.z;
  useEffect(() => {
    cameraCtrlRef.current.targetY = trackedZ * FLOOR_H;
    syncCameraTransform();
  }, [trackedZ]);

  // 3c) Keep hidden self-rig & hitboxes synced when toggling First-Person or switching controlled actor
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const fpKey =
      cameraViewMode === "FIRST_PERSON"
        ? activeControlActor === "MASTER"
          ? "self_master"
          : activeControlActor === "SERVANT"
            ? "self_servant"
            : null
        : null;
    cache.rigManager.setHiddenRigKey(fpKey);
    cache.standeeHitTargets = [
      ...cache.rigManager.getHitTargets(),
      ...summonHitTargetsRef.current,
    ];
    syncCameraTransform();
  }, [cameraViewMode, activeControlActor, ownServant?.pos.z]);

  // 4) Fog of War, Building Cutaway & HD-2D Standees
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;

    const unitPos = activeUnit.pos;
    const controlledPos =
      activeControlActor === "SUMMON" && activeOwnSummon
        ? activeOwnSummon.pos
        : activeControlActor === "SWARM" && ownSpySwarm
          ? ownSpySwarm.pos
          : activeControlActor === "SERVANT" && ownServant
            ? ownServant.pos
            : activeUnit.pos;
    const activeBuilding = getBuildingAt(map, controlledPos.x, controlledPos.y);
    const activeSmokeKeys = computeSmokeBlockedTileKeys(smokeClouds);
    const sealedDoorKeySet = new Set(sealedDoorTiles.map((d) => tileKey(d.x, d.y, d.z)));
    const openDoorKeySet = new Set(
      openDoors
        .filter((d) => !sealedDoorKeySet.has(tileKey(d.x, d.y, d.z)))
        .map((d) => tileKey(d.x, d.y, d.z)),
    );

    let visibleTiles: Set<string> | null = null;
    if (fogEnabled || showLosOverlay) {
      visibleTiles = computeVisibleTiles(
        map,
        unitPos,
        sealedDoorKeySet,
        activeSmokeKeys,
        extraVisionRadius,
        ionioiArenas,
        openDoorKeySet,
      );
      if (ownServant) {
        for (const k of computeVisibleTiles(
          map,
          ownServant.pos,
          sealedDoorKeySet,
          activeSmokeKeys,
          extraVisionRadius,
          ionioiArenas,
          openDoorKeySet,
        )) {
          visibleTiles.add(k);
        }
      }
      for (const sm of ownSummons) {
        if (
          sm.hp > 0 &&
          sm.turnsRemaining > 0 &&
          (sm.kind === "HASSAN_RECON_CLONE" || sm.kind === "HASSAN_ZABANIYA_CLONE")
        ) {
          for (const k of computeVisibleTiles(
            map,
            sm.pos,
            sealedDoorKeySet,
            activeSmokeKeys,
            extraVisionRadius,
            ionioiArenas,
            openDoorKeySet,
          )) {
            visibleTiles.add(k);
          }
        }
      }
      if (domainVisionOrigin) {
        for (const k of computeVisibleTiles(
          map,
          domainVisionOrigin,
          sealedDoorKeySet,
          activeSmokeKeys,
          Math.max(3, extraVisionRadius),
          ionioiArenas,
          openDoorKeySet,
        )) {
          visibleTiles.add(k);
        }
      }
      for (const s of ownMercurySensors) {
        for (let dy = -s.radius; dy <= s.radius; dy++) {
          for (let dx = -s.radius; dx <= s.radius; dx++) {
            if (Math.hypot(dx, dy) > s.radius + 0.5) continue;
            const tx = s.pos.x + dx;
            const ty = s.pos.y + dy;
            if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
            visibleTiles.add(tileKey(tx, ty, s.pos.z));
          }
        }
      }
      if (ownSpySwarm && ownSpySwarm.turnsRemaining > 0) {
        for (let dy = -ownSpySwarm.visionRadius; dy <= ownSpySwarm.visionRadius; dy++) {
          for (let dx = -ownSpySwarm.visionRadius; dx <= ownSpySwarm.visionRadius; dx++) {
            if (Math.hypot(dx, dy) > ownSpySwarm.visionRadius + 0.25) continue;
            const tx = ownSpySwarm.pos.x + dx;
            const ty = ownSpySwarm.pos.y + dy;
            if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
            const pt: GridCoord = { x: tx, y: ty, z: ownSpySwarm.pos.z };
            if (
              hasLineOfSight(
                map,
                ownSpySwarm.pos,
                pt,
                sealedDoorKeySet,
                activeSmokeKeys,
                0,
                ionioiArenas,
                openDoorKeySet,
              ).visible
            ) {
              visibleTiles.add(tileKey(tx, ty, ownSpySwarm.pos.z));
            }
          }
        }
      }
    }

    // Update Fog DataTexture
    const fogZ: HeightLayer = unitPos.z === -1 ? -1 : 0;
    cache.fogMesh.position.y = fogZ * FLOOR_H + 0.03;
    if (fogEnabled && visibleTiles) {
      cache.fogMesh.visible = true;
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const idx = (y * map.width + x) * 4;
          const isVis = visibleTiles.has(tileKey(x, y, fogZ));
          cache.fogData[idx] = 5;
          cache.fogData[idx + 1] = 8;
          cache.fogData[idx + 2] = 17;
          cache.fogData[idx + 3] = isVis ? 0 : 128;
        }
      }
      cache.fogTexture.needsUpdate = true;
    } else {
      cache.fogMesh.visible = false;
    }

    lastCutawayKeyRef.current = "";
    const applyCutawayAndDoors = (force = false) => {
      const isFirstPerson = cameraViewModeRef.current === "FIRST_PERSON";
      const isCinematicFp = Boolean(cinematicCameraOverrideRef.current?.firstPerson);
      const solidFullBuildings = isFirstPerson || isCinematicFp || forceFullBuildingsRef.current;
      const yaw = isFirstPerson
        ? fpCtrlRef.current.yaw
        : isCinematicFp
          ? (cinematicCameraOverrideRef.current?.yaw ?? cameraCtrlRef.current.yaw)
          : cameraCtrlRef.current.yaw;
      const camDirX = Math.sin(yaw);
      const camDirZ = Math.cos(yaw);
      const frontFaces: Record<WallFace, boolean> = {
        east: camDirX > 0.15,
        west: camDirX < -0.15,
        south: camDirZ > 0.15,
        north: camDirZ < -0.15,
      };
      const frontMask =
        (frontFaces.east ? 1 : 0) |
        (frontFaces.west ? 2 : 0) |
        (frontFaces.south ? 4 : 0) |
        (frontFaces.north ? 8 : 0);

      // Slice per-layer terrain (fixes 2F floor slab & floating cyan stairs on L0, and isolates Layer -1!)
      const viewLayer: HeightLayer =
        targetingPreviewRef.current?.targetLayer === 2 ? 2 : controlledPos.z;
      const clearLos = clearCameraLineOfSightRef.current && !solidFullBuildings;
      const focusX = cinematicCameraOverrideRef.current
        ? cinematicCameraOverrideRef.current.targetX
        : controlledPos.x + 0.5;
      const focusZ = cinematicCameraOverrideRef.current
        ? cinematicCameraOverrideRef.current.targetZ
        : controlledPos.y + 0.5;
      const clearLosKey = clearLos
        ? `${Math.round(focusX)},${Math.round(focusZ)},${Math.round(yaw * 10)}`
        : "0";
      const cutawayKey = `${isFirstPerson ? 1 : 0}|${isCinematicFp ? 1 : 0}|${forceFullBuildingsRef.current ? 1 : 0}|${clearLos ? 1 : 0}|${clearLosKey}|${viewLayer}|${frontMask}|${controlledPos.x},${controlledPos.y},${controlledPos.z}|${xRayBuildings ? 1 : 0}|${lightingPreviewModeRef.current}|${dayPhase}`;
      if (!force && cutawayKey === lastCutawayKeyRef.current) return;
      lastCutawayKeyRef.current = cutawayKey;

      const isUnderground = viewLayer === -1;
      const forceInteriors = lightingPreviewModeRef.current === "INTERIORS";
      const effectiveMode =
        lightingPreviewModeRef.current === "AUTO" ? dayPhase : lightingPreviewModeRef.current;
      cache.waterMesh.visible = !isUnderground;
      cache.streetPropGroup.visible = !isUnderground;
      cache.leylineGroup.visible = !isUnderground;
      cache.lampGlowGroup.visible =
        cache.showLampGlows &&
        !isUnderground &&
        (effectiveMode === "NIGHT" || effectiveMode === "SUNSET");
      cache.layerTerrainGroups[-1].visible = isUnderground;
      cache.undergroundWallsGroup.visible = isUnderground;
      cache.undergroundPropGroup.visible = isUnderground;
      cache.layerTerrainGroups[0].visible = !isUnderground;
      cache.layerTerrainGroups[1].visible =
        !isUnderground && (viewLayer >= 1 || xRayBuildings || forceInteriors || solidFullBuildings);
      cache.layerTerrainGroups[2].visible =
        !isUnderground && !forceInteriors && (viewLayer === 2 || solidFullBuildings);

      if (isUnderground) {
        for (const tag of cache.undergroundWallTags) {
          tag.obj.visible = isFirstPerson ? true : !tag.faces.some((f) => frontFaces[f]);
        }
      }

      const openKeySet = new Set<string>(openDoors.map((d) => `${d.x},${d.y},${d.z}`));
      const sealedKeySet = new Set<string>(sealedDoorTiles.map((d) => `${d.x},${d.y},${d.z}`));
      const openBuildingIds = new Set<string>(openDoors.map((d) => d.buildingId));

      const setTranslucent = (mat: THREE.MeshStandardMaterial, ghost: boolean) => {
        const nextOpacity = ghost ? 0.24 : 1;
        if (mat.transparent !== ghost || mat.opacity !== nextOpacity) {
          mat.transparent = ghost;
          mat.opacity = nextOpacity;
          mat.depthWrite = !ghost;
          mat.needsUpdate = true;
        }
      };

      for (const b of map.buildings) {
        const bg = cache.buildingGroups.get(b.id);
        if (!bg) continue;

        for (const d of bg.doors) {
          const dKey = `${d.x},${d.y},0`;
          const isSealed = sealedKeySet.has(dKey);
          const nearMaster =
            activeUnit.pos.z === 0 &&
            Math.abs(activeUnit.pos.x - d.x) + Math.abs(activeUnit.pos.y - d.y) <= 1;
          const nearServant =
            ownServant !== null &&
            ownServant.pos.z === 0 &&
            Math.abs(ownServant.pos.x - d.x) + Math.abs(ownServant.pos.y - d.y) <= 1;
          const isOpen = !isSealed && (openKeySet.has(dKey) || nearMaster || nearServant);
          d.pivot.rotation.y = isOpen ? d.openAngle : 0;
          if (isOpen) openBuildingIds.add(b.id);
        }

        const isInside = activeBuilding?.id === b.id;
        const hasOpenDoor = openBuildingIds.has(b.id);
        const distX =
          controlledPos.x < b.x
            ? b.x - controlledPos.x
            : controlledPos.x >= b.x + b.width
              ? controlledPos.x - (b.x + b.width - 1)
              : 0;
        const distY =
          controlledPos.y < b.y
            ? b.y - controlledPos.y
            : controlledPos.y >= b.y + b.height
              ? controlledPos.y - (b.y + b.height - 1)
              : 0;
        const nearBuilding = Math.max(distX, distY) <= 3;
        const bCenterX = b.x + b.width / 2;
        const bCenterY = b.y + b.height / 2;
        const onCameraSide =
          (bCenterX - (controlledPos.x + 0.5)) * camDirX +
            (bCenterY - (controlledPos.y + 0.5)) * camDirZ >
          -1.5;

        if (isUnderground) {
          bg.l0Walls.visible = false;
          bg.l0Interior.visible = false;
          bg.l0CeilingCap.visible = false;
          bg.l0PeekShroudGroup.visible = false;
          bg.l1Group.visible = false;
          bg.l1CeilingCap.visible = false;
          bg.targetRoofOpacity = 0;
        } else if (solidFullBuildings) {
          // Solid full-height architecture in First-Person or Layer-3 aerial showcase mode
          bg.l0Walls.visible = true;
          bg.l1Group.visible = true;
          bg.targetRoofOpacity = forceInteriors || xRayBuildings ? 0 : 1;
          bg.l0CeilingCap.visible = false;
          bg.l1CeilingCap.visible = false;
          bg.l0PeekShroudGroup.visible = false;
          setTranslucent(bg.wallMat, false);
          setTranslucent(bg.capMat, false);
          for (const tag of bg.l0WallTags) tag.obj.visible = true;
          for (const tag of bg.l1WallTags) tag.obj.visible = true;

          const fullRevealInterior = forceInteriors || xRayBuildings || isInside;
          let peekingVisibleInterior = false;
          if (!fullRevealInterior && visibleTiles && bg.l0InteriorTileShrouds.size > 0) {
            for (const tileK of bg.l0InteriorTileShrouds.keys()) {
              if (visibleTiles.has(tileK)) {
                peekingVisibleInterior = true;
                break;
              }
            }
          }
          if (fullRevealInterior) {
            bg.l0Interior.visible = true;
            for (const bucket of bg.l0InteriorPropBuckets) bucket.obj.visible = true;
          } else if (peekingVisibleInterior && visibleTiles) {
            bg.l0Interior.visible = true;
            for (const bucket of bg.l0InteriorPropBuckets) {
              bucket.obj.visible = visibleTiles.has(bucket.key);
            }
          } else {
            bg.l0Interior.visible = false;
          }
        } else if (viewLayer === 0) {
          if (clearLos) {
            const dx = bCenterX - focusX;
            const dz = bCenterY - focusZ;
            const proj = dx * camDirX + dz * camDirZ;
            const perp = Math.abs(dx * camDirZ - dz * camDirX);
            if (proj > -1.0 && proj < 26 && perp < Math.max(b.width, b.height) * 0.75 + 6.0) {
              bg.l0Walls.visible = false;
              bg.l0CeilingCap.visible = false;
              bg.l0Interior.visible = false;
              bg.l0PeekShroudGroup.visible = false;
              bg.l1Group.visible = false;
              bg.l1CeilingCap.visible = false;
              bg.targetRoofOpacity = 0;
              bg.l2RoofGroup.visible = false;
              continue;
            }
          }
          bg.l0Walls.visible = true;
          bg.l1Group.visible = false;
          bg.l1CeilingCap.visible = false;
          bg.targetRoofOpacity = 0;
          if (!solidFullBuildings) {
            bg.l2RoofGroup.visible = false;
          }

          const fullRevealInterior = forceInteriors || xRayBuildings || isInside;
          let peekingVisibleInterior = false;
          if (!fullRevealInterior && visibleTiles && bg.l0InteriorTileShrouds.size > 0) {
            for (const tileK of bg.l0InteriorTileShrouds.keys()) {
              if (visibleTiles.has(tileK)) {
                peekingVisibleInterior = true;
                break;
              }
            }
          }

          if (fullRevealInterior) {
            bg.l0Interior.visible = true;
            bg.l0CeilingCap.visible = false;
            bg.l0PeekShroudGroup.visible = false;
            for (const bucket of bg.l0InteriorPropBuckets) {
              bucket.obj.visible = true;
            }
            setTranslucent(bg.wallMat, false);
            setTranslucent(bg.capMat, false);
            for (const tag of bg.l0WallTags) {
              tag.obj.visible = !tag.faces.some((f) => frontFaces[f]);
            }
          } else if (peekingVisibleInterior && visibleTiles) {
            bg.l0Interior.visible = true;
            bg.l0CeilingCap.visible = false;
            bg.l0PeekShroudGroup.visible = true;
            for (const [tileK, shroudMesh] of bg.l0InteriorTileShrouds.entries()) {
              shroudMesh.visible = !visibleTiles.has(tileK);
            }
            for (const bucket of bg.l0InteriorPropBuckets) {
              bucket.obj.visible = visibleTiles.has(bucket.key);
            }
            setTranslucent(bg.wallMat, false);
            setTranslucent(bg.capMat, false);
            for (const tag of bg.l0WallTags) {
              tag.obj.visible = !tag.faces.some((f) => frontFaces[f]);
            }
          } else {
            // Closed building (even if a door is open off-axis): keep interior concealed
            bg.l0Interior.visible = false;
            bg.l0CeilingCap.visible = true;
            bg.l0PeekShroudGroup.visible = false;
            const ghostAlley = nearBuilding && onCameraSide;
            setTranslucent(bg.wallMat, ghostAlley);
            setTranslucent(bg.capMat, ghostAlley);
            for (const tag of bg.l0WallTags) {
              tag.obj.visible = true;
            }
          }
        } else if (viewLayer === 1) {
          bg.l0Walls.visible = true;
          setTranslucent(bg.wallMat, false);
          setTranslucent(bg.capMat, false);
          bg.l1Group.visible = true;
          bg.targetRoofOpacity = 0;
          bg.l0CeilingCap.visible = false;
          bg.l0PeekShroudGroup.visible = false;
          bg.l0Interior.visible = true;
          for (const bucket of bg.l0InteriorPropBuckets) {
            bucket.obj.visible = true;
          }

          const revealL1 = forceInteriors || xRayBuildings || isInside;
          bg.l1CeilingCap.visible = b.hasSecondFloor && !revealL1;

          const cutL0 = forceInteriors || xRayBuildings || isInside;
          for (const tag of bg.l0WallTags) {
            tag.obj.visible = !cutL0 || !tag.faces.some((f) => frontFaces[f]);
          }
          const cutL1 = forceInteriors || xRayBuildings || isInside || (nearBuilding && onCameraSide);
          for (const tag of bg.l1WallTags) {
            tag.obj.visible = !cutL1 || !tag.faces.some((f) => frontFaces[f]);
          }
        } else {
          bg.l0Walls.visible = true;
          setTranslucent(bg.wallMat, false);
          setTranslucent(bg.capMat, false);
          bg.l1Group.visible = true;
          bg.targetRoofOpacity = forceInteriors || xRayBuildings ? 0 : 1;
          bg.l0CeilingCap.visible = false;
          bg.l0PeekShroudGroup.visible = false;
          bg.l1CeilingCap.visible = false;
          bg.l0Interior.visible = forceInteriors || xRayBuildings;
          for (const bucket of bg.l0InteriorPropBuckets) {
            bucket.obj.visible = true;
          }
          for (const tag of bg.l0WallTags) {
            tag.obj.visible = !(forceInteriors || xRayBuildings) || !tag.faces.some((f) => frontFaces[f]);
          }
          for (const tag of bg.l1WallTags) {
            tag.obj.visible = !(forceInteriors || xRayBuildings) || !tag.faces.some((f) => frontFaces[f]);
          }
        }
      }
    };

    cutawayFnRef.current = applyCutawayAndDoors;
    applyCutawayAndDoors(true);

    // Rebuild Articulated 3D Character Rigs (via persistent keyed pool) + Summon Standees
    let standeeDisposed = false;
    disposeGroupChildren(cache.standeeGroup);
    cache.animatedStandees = [];
    const summonHitTargets: THREE.Object3D[] = [];
    const rigSpecs: RigEntitySpec[] = [];

    const addStandee = (
      pos: GridCoord,
      tex: THREE.CanvasTexture,
      meta: {
        kind:
          | "SELF_MASTER"
          | "SELF_SERVANT"
          | "SELF_SUMMON"
          | "ENEMY_SERVANT"
          | "ENEMY_SUMMON"
          | "CIVILIAN";
        entityId: string | null;
      },
      scaleMult = 1,
      opts?: { isBespokeStandee?: boolean; opacity?: number; animateIdle?: boolean },
    ): THREE.Sprite | null => {
      if ((pos.z === -1) !== (controlledPos.z === -1)) return null;
      const opacity = opts?.opacity ?? 1;
      const isBespoke = opts?.isBespokeStandee !== false;
      if (isBespoke) {
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 4;
      }
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          opacity,
          alphaTest: opacity < 1 ? 0.02 : 0.05,
        }),
      );
      const scaleH = (isBespoke ? 1.85 : 1.55) * scaleMult;
      const scaleW = isBespoke ? scaleH * 0.8 : 1.55 * scaleMult;
      const baseY = pos.z * FLOOR_H + (isBespoke ? 0.92 : 0.78) * scaleMult;
      sprite.scale.set(scaleW, scaleH, 1);
      sprite.position.set(pos.x + 0.5, baseY, pos.y + 0.5);
      sprite.userData = { ...meta, pos };
      cache.standeeGroup.add(sprite);
      summonHitTargets.push(sprite);
      if (opts?.animateIdle !== false) {
        const phaseOffset = ((pos.x * 13 + pos.y * 7) % 16) * 0.4;
        cache.animatedStandees.push({
          sprite,
          baseY,
          baseScaleY: scaleH,
          phaseOffset,
        });
      }
      return sprite;
    };

    const addLazyServantStandee = (
      pos: GridCoord,
      texOpts: Parameters<typeof requestServantStandeeTexture>[0],
      meta: Parameters<typeof addStandee>[2],
      scaleMult = 1,
      opts?: Parameters<typeof addStandee>[4],
    ) => {
      let standeeSprite: THREE.Sprite | null = null;
      const initialTex = requestServantStandeeTexture(texOpts, (loadedTex) => {
        if (standeeDisposed || !standeeSprite) return;
        loadedTex.magFilter = THREE.LinearFilter;
        loadedTex.anisotropy = 4;
        standeeSprite.material.map = loadedTex;
        standeeSprite.material.needsUpdate = true;
      });
      standeeSprite = addStandee(pos, initialTex, meta, scaleMult, opts);
    };

    const pushMasterRig = (key: string, u: MapUnitRenderInfo, isSelf: boolean) => {
      if ((u.pos.z === -1) !== (controlledPos.z === -1)) return;
      const isEliminated = u.isEliminated || (typeof u.hp === "number" && u.hp <= 0);
      const desiredClip: RigAnimClip = isEliminated
        ? "CORPSE"
        : u.isAsleep
          ? "SLEEP"
          : u.sprintedLastTurn
            ? "SPRINT"
            : "IDLE";
      const appearanceId = u.appearanceId ?? "civ_01";
      rigSpecs.push({
        key,
        kind: isSelf ? "SELF_MASTER" : "CIVILIAN",
        entityId: null,
        pos: u.pos,
        desiredClip,
        sprintedLastTurn: u.sprintedLastTurn,
        ringColor: u.ringColor,
        visualSignature: `civ:${appearanceId}:${u.isShopkeeper ? 1 : 0}:${u.shopkeeperOf ?? ""}`,
        citizenInput: {
          appearanceId,
          isPlayerDisguise: true,
          isShopkeeper: u.isShopkeeper,
          shopkeeperOf: u.shopkeeperOf,
          job: u.job,
        },
        overhead: {
          topLabel: u.hideLabel ? undefined : u.sprintedLastTurn ? `${u.label} ⚡` : u.label,
          topColor: isSelf ? "#fef08a" : u.highlightedMasterName ? "#f59e0b" : "#cbd5e1",
          hp: u.hp,
          hpMax: u.hpMax,
          shield: u.shield,
        },
      });
    };

    pushMasterRig("self_master", activeUnit, true);
    otherUnits.forEach((other, idx) => {
      pushMasterRig(`other_${idx}_${other.appearanceId ?? idx}`, other, false);
    });

    if (ownServant && (ownServant.pos.z === -1) === (controlledPos.z === -1)) {
      const ownSrvExt = ownServant as typeof ownServant & {
        servantId?: string;
        invisibleAir?: boolean;
        invisibleAirActive?: boolean;
        goldenArmor?: boolean;
        spiritForm?: boolean;
        fogState?: ServantVisualState;
      };
      const resolvedId = resolveServantSpriteId(ownSrvExt.servantId, ownServant.trueName);
      const visState: ServantVisualState = ownSrvExt.fogState ?? "REVEALED";
      const invAir = Boolean(ownSrvExt.invisibleAir ?? ownSrvExt.invisibleAirActive);
      const goldArm = Boolean(ownSrvExt.goldenArmor);
      const spForm = Boolean(ownSrvExt.spiritForm);
      const isEliminated = typeof ownServant.hp === "number" && ownServant.hp <= 0;
      rigSpecs.push({
        key: "self_servant",
        kind: "SELF_SERVANT",
        entityId: null,
        pos: ownServant.pos,
        desiredClip: isEliminated ? "HIT_REACT" : "IDLE",
        ringColor: 0x38bdf8,
        visualSignature: `srv:${resolvedId}:${visState}:${invAir ? 1 : 0}:${goldArm ? 1 : 0}:${spForm ? 1 : 0}`,
        servantSpec: {
          servantId: resolvedId,
          servantClass: ownServant.servantClass,
          visualState: visState,
          toggles: { invisibleAir: invAir, goldenArmor: goldArm, spiritForm: spForm },
        },
        overhead: {
          topLabel: `${ownServant.trueName} (Yours)`,
          topColor: "#67e8f9",
          hp: ownServant.hp,
          hpMax: ownServant.hpMax,
          shield: ownServant.shield,
        },
      });
    }

    for (const civ of visibleCivilians) {
      if ((civ.pos.z === -1) !== (controlledPos.z === -1)) continue;
      const civExt = civ as typeof civ & {
        isAsleep?: boolean;
        sleeping?: boolean;
        isEliminated?: boolean;
        isShopkeeper?: boolean;
        shopkeeperOf?: ShopType;
        job?: string;
      };
      const isEliminated = civExt.isEliminated || (typeof civ.hp === "number" && civ.hp <= 0);
      const isAsleep = Boolean(civExt.isAsleep || civExt.sleeping);
      const desiredClip: RigAnimClip = isEliminated
        ? "CORPSE"
        : isAsleep
          ? "SLEEP"
          : civ.sprintedLastTurn
            ? "SPRINT"
            : "IDLE";
      const baseLabel = civ.highlightedMasterName
        ? civ.highlightedMasterName
        : civ.plagueRevealed
          ? civ.dossierName
            ? `${civ.dossierName} (PLAGUE)`
            : "REVEALED (PLAGUE)"
          : civ.sensorDetected
            ? civ.dossierName
              ? `${civ.dossierName} (MAGE)`
              : "MAGE DETECTED"
            : civ.dossierName
              ? civ.dossierName
              : civ.sprintedLastTurn
                ? "Sprinter"
                : "NPC";
      rigSpecs.push({
        key: `civ:${civ.publicEntityId}`,
        kind: "CIVILIAN",
        entityId: civ.publicEntityId,
        pos: civ.pos,
        desiredClip,
        sprintedLastTurn: civ.sprintedLastTurn,
        ringColor: civ.highlightedMasterName
          ? 0xf59e0b
          : civ.plagueRevealed
            ? 0x4ade80
            : civ.sensorDetected
              ? 0x22d3ee
              : civ.sprintedLastTurn
                ? 0xfbbf24
                : 0x64748b,
        visualSignature: `civ:${civ.appearanceId}:${civExt.isShopkeeper ? 1 : 0}:${civExt.shopkeeperOf ?? ""}`,
        citizenInput: {
          citizenId: civ.publicEntityId,
          appearanceId: civ.appearanceId,
          isShopkeeper: civExt.isShopkeeper,
          shopkeeperOf: civExt.shopkeeperOf,
          job: civExt.job,
        },
        overhead: {
          topLabel: civ.sprintedLastTurn ? `${baseLabel} ⚡` : baseLabel,
          topColor: civ.highlightedMasterName
            ? "#f59e0b"
            : civ.plagueRevealed
              ? "#4ade80"
              : civ.sensorDetected
                ? "#22d3ee"
                : civ.dossierName
                  ? "#e2e8f0"
                  : civ.sprintedLastTurn
                    ? "#fbbf24"
                    : "#94a3b8",
          hp: civ.hp,
          hpMax: civ.hpMax,
          shield: civ.shield,
        },
      });
    }

    for (const srv of visibleServants) {
      if ((srv.pos.z === -1) !== (controlledPos.z === -1)) continue;
      const srvExt = srv as typeof srv & {
        invisibleAir?: boolean;
        goldenArmor?: boolean;
        spiritForm?: boolean;
        fogState?: ServantVisualState;
      };
      const visualState: ServantVisualState = srvExt.fogState ?? srv.visualState;
      const isEliminated = typeof srv.hp === "number" && srv.hp <= 0;
      const resolvedId = resolveServantSpriteId(srv.servantId, srv.trueName);
      const invAir = Boolean(srvExt.invisibleAir ?? srv.invisibleAirActive);
      const goldArm = Boolean(srvExt.goldenArmor);
      const spForm = Boolean(srvExt.spiritForm);
      rigSpecs.push({
        key: `srv:${srv.publicServantId}`,
        kind: "ENEMY_SERVANT",
        entityId: srv.publicServantId,
        pos: srv.pos,
        desiredClip: isEliminated ? "HIT_REACT" : "IDLE",
        ringColor: srv.plagueRevealed
          ? 0x4ade80
          : srv.sensorDetected
            ? 0x22d3ee
            : visualState === "REVEALED"
              ? 0xfacc15
              : 0xef4444,
        visualSignature: `srv:${resolvedId}:${srv.servantClass ?? ""}:${visualState}:${invAir ? 1 : 0}:${goldArm ? 1 : 0}:${spForm ? 1 : 0}`,
        servantSpec: {
          servantId: resolvedId,
          servantClass: srv.servantClass,
          visualState,
          toggles: { invisibleAir: invAir, goldenArmor: goldArm, spiritForm: spForm },
        },
        overhead: {
          topLabel:
            visualState === "REVEALED" && srv.trueName
              ? `${srv.trueName}${srv.plagueRevealed ? " [REVEALED]" : ""}${srv.sensorDetected ? " [SENSOR]" : ""}`
              : visualState === "CLASS" && srv.servantClass
                ? `[${srv.servantClass}]${srv.plagueRevealed ? " [REVEALED]" : ""}${srv.sensorDetected ? " [SENSOR]" : ""}`
                : srv.plagueRevealed || srv.sensorDetected
                  ? `Shadow${srv.plagueRevealed ? " [REVEALED]" : ""}${srv.sensorDetected ? " [SENSOR]" : ""}`
                  : "Shadow",
          topColor: srv.plagueRevealed
            ? "#4ade80"
            : srv.sensorDetected
              ? "#22d3ee"
              : visualState === "REVEALED"
                ? "#facc15"
                : visualState === "CLASS"
                  ? "#38bdf8"
                  : "#94a3b8",
          hp: srv.hp,
          hpMax: srv.hpMax,
          shield: srv.shield,
        },
      });
    }

    cache.rigManager.setHiddenRigKey(
      cameraViewModeRef.current === "FIRST_PERSON" ? getActiveFpRigKey() : null,
    );
    cache.rigManager.reconcile(rigSpecs);
    if (turnReplay) {
      cache.rigManager.startTurnReplay(turnReplay, {
        speedMult: debugReplaySpeedMultRef.current,
      });
    }

    for (const sm of visibleSummons) {
      const isClone =
        sm.kind === "HASSAN_RECON_CLONE" || sm.kind === "HASSAN_ZABANIYA_CLONE";
      const isGiant = sm.kind === "GIANT_HORROR";
      const isSea = sm.kind === "SEA_HORROR";
      const isSelectedOwn = Boolean(
        sm.isOwn &&
          activeControlActor === "SUMMON" &&
          activeOwnSummon &&
          activeOwnSummon.publicEntityId === sm.publicEntityId,
      );

      if (isClone) {
        if (sm.isOwn) {
          addLazyServantStandee(
            sm.pos,
            {
              servantId: "hassan",
              servantClass: "ASSASSIN",
              visualState: "REVEALED",
              pose: "idle",
              ringColor: isSelectedOwn ? 0xfacc15 : 0x2dd4bf,
              topLabel: `${sm.kind === "HASSAN_RECON_CLONE" ? "RECON" : "CLONE"} · 1 HP`,
              topColor: "#5eead4",
              hp: sm.realHp ?? 1,
              hpMax: 1,
            },
            { kind: "SELF_SUMMON", entityId: sm.publicEntityId },
            1,
            { isBespokeStandee: true },
          );
        } else {
          const visualState: ServantVisualState = sm.visualState ?? "CLASS";
          const sClass = sm.servantClass;
          addLazyServantStandee(
            sm.pos,
            {
              servantId: sClass === "ASSASSIN" ? "hassan" : undefined,
              servantClass: sClass,
              visualState,
              pose: "idle",
              ringColor: visualState === "REVEALED" ? 0xfacc15 : 0xef4444,
              topLabel:
                visualState === "REVEALED" && sm.trueName
                  ? sm.trueName
                  : visualState === "CLASS" && sClass
                    ? `[${sClass}]`
                    : "Shadow",
              topColor:
                visualState === "REVEALED"
                  ? "#facc15"
                  : visualState === "CLASS"
                    ? "#38bdf8"
                    : "#94a3b8",
              ...(sm.hp !== undefined && sm.hpMax !== undefined
                ? { hp: sm.hp, hpMax: sm.hpMax }
                : {}),
            },
            { kind: "ENEMY_SUMMON", entityId: sm.publicEntityId },
            1,
            { isBespokeStandee: true },
          );
        }
      } else {
        addStandee(
          sm.pos,
          createStandeeTexture({
            topLabel: isGiant
              ? `${sm.isOwn ? "Own " : ""}Giant Horror (${sm.hp}/${sm.hpMax})`
              : isSea
                ? `${sm.isOwn ? "Own " : ""}Sea Horror (${sm.turnsRemaining}t)`
                : `${sm.isOwn ? "Own " : ""}Soldier (${sm.turnsRemaining}t)`,
            topColor: sm.isOwn ? "#67e8f9" : isGiant ? "#f0abfc" : "#fca5a5",
            bodyHex: isGiant ? 0x581c87 : isSea ? 0x0f766e : 0xb45309,
            ringHex: isSelectedOwn
              ? 0xfacc15
              : sm.isOwn
                ? 0x22d3ee
                : isGiant
                  ? 0xe879f9
                  : 0xf87171,
            badgeText: isGiant ? "GH" : isSea ? "SH" : "I",
            hp: sm.hp,
            hpMax: sm.hpMax,
          }),
          { kind: sm.isOwn ? "SELF_SUMMON" : "ENEMY_SUMMON", entityId: sm.publicEntityId },
          isGiant ? 1.65 : 1,
          { isBespokeStandee: false },
        );
      }
    }

    if (debugGmEntities) {
      for (const gm of debugGmEntities) {
        const badgeTex = createTextBadgeTexture(
          `${gm.entityKind}: ${gm.displayName ?? gm.publicEntityId}`,
          gm.entityKind === "PLAYER" ? "#fda4af" : "#86efac",
        );
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
        );
        s.scale.set(4.2, 0.8, 1);
        s.position.set(gm.pos.x + 0.5, gm.pos.z * FLOOR_H + 1.85, gm.pos.y + 0.5);
        cache.standeeGroup.add(s);
      }
    }

    summonHitTargetsRef.current = summonHitTargets;
    cache.standeeHitTargets = [...cache.rigManager.getHitTargets(), ...summonHitTargets];

    return () => {
      standeeDisposed = true;
    };
  }, [
    map,
    activeUnit,
    otherUnits,
    ownServant,
    visibleCivilians,
    visibleServants,
    visibleSummons,
    ownSummons,
    selectedSummonId,
    debugGmEntities,
    xRayBuildings,
    dimOtherLayers,
    fogEnabled,
    showLosOverlay,
    activeControlActor,
    openDoors,
    sealedDoorTiles,
    smokeClouds,
    ownMercurySensors,
    ownSpySwarm,
    domainVisionOrigin,
    extraVisionRadius,
    targetingPreview?.targetLayer,
    ionioiArenas,
    boutiqueSwapTrigger,
    turnReplay,
  ]);

  // Manual DevPanel replay trigger
  useEffect(() => {
    if (debugReplaySignal > 0 && turnReplay && cacheRef.current) {
      cacheRef.current.rigManager.startTurnReplay(turnReplay, {
        force: true,
        speedMult: debugReplaySpeedMultRef.current,
      });
    }
  }, [debugReplaySignal]);

  // 5) District & Leyline Debug Overlay (Hexagonal Borders) + Shop NPC Traffic Overlay
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    disposeGroupChildren(cache.districtOverlayGroup);
    if (showShopTrafficOverlay) {
      for (const b of map.buildings) {
        if (!b.shopType) continue;
        const tier = getShopNpcTrafficTier(map, b);
        const shopName = SHOP_DEFINITIONS[b.shopType as ShopType]?.name ?? b.name;
        const badgeColor =
          tier === "HIGH" ? "#6ee7b7" : tier === "LOW" ? "#fcd34d" : "#fda4af";
        const tex = createTextBadgeTexture(
          `${shopName.split("—")[1]?.trim() ?? b.shopType}: ${tier} NPC`,
          badgeColor,
          "rgba(11, 14, 20, 0.86)",
        );
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
        );
        sp.scale.set(6.4, 1.2, 1);
        sp.position.set(b.x + b.width / 2, FLOOR_H * 2 + 2.2, b.y + b.height / 2);
        cache.districtOverlayGroup.add(sp);
      }
    }
    if (!showDistrictOverlay) return;

    if (map.sectors) {
      for (const s of map.sectors) {
        if (s.hexVertices && s.hexVertices.length === 6) {
          const pts = s.hexVertices.map((v) => new THREE.Vector3(v.x, 0.25, v.y));
          const loop = new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: s.accentColor }),
          );
          cache.districtOverlayGroup.add(loop);
        }
        const tex = createTextBadgeTexture(`S${s.id}: ${s.name} [${s.presetCode}]`, "#fde68a");
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
        );
        sp.scale.set(9.5, 1.8, 1);
        sp.position.set(s.centerPoint.x + 0.5, FLOOR_H * 2 + 2.8, s.centerPoint.y + 0.5);
        cache.districtOverlayGroup.add(sp);
      }
    }
  }, [map, showDistrictOverlay, showShopTrafficOverlay]);

  // 5a) Day 12+ Grail District Golden Aura & Beacon
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const gg = cache.grailAuraGroup;
    disposeGroupChildren(gg);

    if (!grailSectorId || !map.sectors) return;
    const sector = map.sectors.find((s) => s.id === grailSectorId);
    if (!sector) return;

    if (sector.hexVertices && sector.hexVertices.length === 6) {
      const outerPts = sector.hexVertices.map((v) => new THREE.Vector3(v.x, 0.28, v.y));
      const outerMat = new THREE.LineBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
      });
      const outerLoop = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(outerPts),
        outerMat,
      );
      outerLoop.userData.baseOpacity = 0.85;
      gg.add(outerLoop);

      const cx = sector.centerPoint.x + 0.5;
      const cz = sector.centerPoint.y + 0.5;
      const innerPts = sector.hexVertices.map(
        (v) =>
          new THREE.Vector3(
            cx + (v.x - cx) * 0.94,
            0.55,
            cz + (v.y - cz) * 0.94,
          ),
      );
      const innerMat = new THREE.LineBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.45,
      });
      const innerLoop = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(innerPts),
        innerMat,
      );
      innerLoop.userData.baseOpacity = 0.45;
      gg.add(innerLoop);
    }

    const bx = sector.centerPoint.x + 0.5;
    const bz = sector.centerPoint.y + 0.5;

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.35, 28), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(bx, 0.14, bz);
    halo.userData.baseOpacity = 0.48;
    gg.add(halo);

    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.45, 16, 18, 1, true),
      beaconMat,
    );
    beacon.position.set(bx, 8.1, bz);
    beacon.userData.baseOpacity = 0.14;
    gg.add(beacon);
  }, [map, grailSectorId]);

  // 5a-2) Interactive Tutorial Map Highlight Beacon
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const tb = cache.tutorialBeaconGroup;
    disposeTutorialBeaconGroup(tb);

    if (!tutorialMapHighlight) {
      tb.visible = false;
      return;
    }

    const accentHex = tutorialMapHighlight.color ?? "#fbbf24";
    const beaconColor = new THREE.Color(accentHex);

    tb.position.set(
      tutorialMapHighlight.pos.x + 0.5,
      tutorialMapHighlight.pos.z * FLOOR_H,
      tutorialMapHighlight.pos.y + 0.5,
    );
    tb.visible = true;

    const ringMat = new THREE.MeshBasicMaterial({
      color: beaconColor,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.08, 0);
    ring.userData.tutorialRole = "ring";
    ring.userData.baseOpacity = 0.9;
    tb.add(ring);

    const cylinderMat = new THREE.MeshBasicMaterial({
      color: beaconColor,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 6.5, 20, 1, true),
      cylinderMat,
    );
    cylinder.position.set(0, 3.3, 0);
    cylinder.userData.tutorialRole = "cylinder";
    cylinder.userData.baseOpacity = 0.24;
    tb.add(cylinder);

    const labelTex = createTutorialBeaconLabelTexture(
      tutorialMapHighlight.label,
      accentHex,
    );
    const spriteMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.renderOrder = 999;
    sprite.scale.set(3.4, 0.85, 1);
    sprite.position.set(0, 6.8, 0);
    sprite.userData.tutorialRole = "label";
    sprite.userData.baseY = 6.8;
    tb.add(sprite);

    return () => {
      disposeTutorialBeaconGroup(tb);
      tb.visible = false;
    };
  }, [
    tutorialMapHighlight?.pos.x,
    tutorialMapHighlight?.pos.y,
    tutorialMapHighlight?.pos.z,
    tutorialMapHighlight?.label,
    tutorialMapHighlight?.color,
  ]);

  // 5a-2) Tech-Vision Sense Magic Radial Scan Wave & Pulsing Detection Zones
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache || !senseMagicPulse) return;
    const key = `${senseMagicPulse.turnNumber}:${senseMagicPulse.origin.x}:${senseMagicPulse.origin.y}:${senseMagicPulse.origin.z}:${senseMagicPulse.detectedCount}:${senseMagicPulse.pings.length}`;
    if (key === lastSenseMagicKeyRef.current) return;
    lastSenseMagicKeyRef.current = key;

    const nowMs = performance.now();
    const smGroup = cache.senseMagicGroup;
    const { origin, range, pings } = senseMagicPulse;

    // Expanding radial scan wave (radius 0.5 -> range over ~2.6s)
    const waveGroup = new THREE.Group();
    waveGroup.position.set(origin.x + 0.5, origin.z * FLOOR_H + 0.08, origin.y + 0.5);
    waveGroup.scale.set(0.5, 1, 0.5);

    const primaryWaveMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const primaryWave = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 64), primaryWaveMat);
    primaryWave.rotation.x = -Math.PI / 2;

    const outerAuraMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerAura = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.08, 64), outerAuraMat);
    outerAura.rotation.x = -Math.PI / 2;
    outerAura.position.y = 0.01;

    const innerWashMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerWash = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.92, 64), innerWashMat);
    innerWash.rotation.x = -Math.PI / 2;
    innerWash.position.y = -0.005;

    waveGroup.add(innerWash, primaryWave, outerAura);
    smGroup.add(waveGroup);
    senseMagicEffectsRef.current.push({
      group: waveGroup,
      startMs: nowMs,
      durationMs: 2600,
      kind: "WAVE",
      maxRadius: Math.max(1, range || 10),
      primaryMat: primaryWaveMat,
      primaryBaseOpacity: 0.92,
      secondaryMat: outerAuraMat,
      secondaryBaseOpacity: 0.38,
      discMat: innerWashMat,
      discBaseOpacity: 0.16,
    });

    // Pulsing detection zones (~5.0s each)
    for (const ping of pings) {
      const zoneRadius = ping.inLos ? 2 : 4;
      const pingGroup = new THREE.Group();
      pingGroup.position.set(
        ping.center.x + 0.5,
        ping.center.z * FLOOR_H + 0.09,
        ping.center.y + 0.5,
      );

      const ringGroup = new THREE.Group();
      const ringColor = ping.inLos ? 0xfbbf24 : 0x818cf8;
      const secondaryRingColor = ping.inLos ? 0x22d3ee : 0x38bdf8;
      const discColor = ping.inLos ? 0x22d3ee : 0x6366f1;
      const discOpacity = ping.inLos ? 0.22 : 0.14;

      const discMat = new THREE.MeshBasicMaterial({
        color: discColor,
        transparent: true,
        opacity: discOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(zoneRadius - 0.12, ping.inLos ? 56 : 64),
        discMat,
      );
      disc.rotation.x = -Math.PI / 2;

      const ringMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: ping.inLos ? 0.9 : 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(zoneRadius - 0.16, zoneRadius, ping.inLos ? 56 : 64),
        ringMat,
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.01;

      const innerRingMat = new THREE.MeshBasicMaterial({
        color: secondaryRingColor,
        transparent: true,
        opacity: ping.inLos ? 0.7 : 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(zoneRadius * 0.52, zoneRadius * 0.58, 48),
        innerRingMat,
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.015;

      ringGroup.add(disc, outerRing, innerRing);
      pingGroup.add(ringGroup);

      const labelText = ping.inLos ? "MAGUS DETECTED (~2t)" : "ARCANE SIGNATURE";
      const labelColor = ping.inLos ? "#fde68a" : "#a5b4fc";
      const labelBg = ping.inLos ? "rgba(8, 22, 34, 0.92)" : "rgba(15, 18, 40, 0.88)";
      const labelTex = createTextBadgeTexture(labelText, labelColor, labelBg);
      const labelMat = new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        depthTest: false,
        opacity: 1,
      });
      const labelSprite = new THREE.Sprite(labelMat);
      const labelBaseY = ping.inLos ? 2.15 : 2.3;
      labelSprite.scale.set(ping.inLos ? 3.5 : 3.2, ping.inLos ? 0.66 : 0.6, 1);
      labelSprite.position.set(0, labelBaseY, 0);
      pingGroup.add(labelSprite);

      smGroup.add(pingGroup);
      senseMagicEffectsRef.current.push({
        group: pingGroup,
        startMs: nowMs,
        durationMs: 5000,
        kind: "PING",
        maxRadius: zoneRadius,
        inLos: ping.inLos,
        primaryMat: ringMat,
        primaryBaseOpacity: ping.inLos ? 0.9 : 0.72,
        secondaryMat: innerRingMat,
        secondaryBaseOpacity: ping.inLos ? 0.7 : 0.45,
        discMat,
        discBaseOpacity: discOpacity,
        ringGroup,
        labelSprite,
        labelMat,
        labelBaseY,
      });
    }
  }, [senseMagicPulse]);

  // 5b) Public Transit Routes & Debug NPC Daily Route Overlay
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const tg = cache.transitOverlayGroup;
    disposeGroupChildren(tg);

    if (showTransitRoutes && map.transitRoutes && map.transitStations) {
      const stationMap = new Map(map.transitStations.map((s) => [s.id, s]));
      for (const route of map.transitRoutes) {
        const pts = route.stationIds
          .map((id) => stationMap.get(id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s));
        if (pts.length < 2) continue;
        const vecs = pts.map(
          (s) => new THREE.Vector3(s.pos.x + 0.5, s.pos.z * FLOOR_H + 0.25, s.pos.y + 0.5),
        );
        if (route.isLoop) vecs.push(vecs[0].clone());
        tg.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(vecs),
            new THREE.LineBasicMaterial({ color: route.color }),
          ),
        );
      }

      for (const st of map.transitStations) {
        const col = st.mode === "SUBWAY" ? 0x818cf8 : st.mode === "BUS" ? 0xf59e0b : 0x22d3ee;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.65, 0.95, 24),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(st.pos.x + 0.5, st.pos.z * FLOOR_H + 0.14, st.pos.y + 0.5);
        tg.add(ring);

        const badgeTex = createTextBadgeTexture(`${st.mode}: ${st.name}`, "#f8fafc", "rgba(11, 14, 20, 0.85)");
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
        );
        sp.scale.set(5.2, 0.95, 1);
        sp.position.set(st.pos.x + 0.5, st.pos.z * FLOOR_H + 2.2, st.pos.y + 0.5);
        tg.add(sp);
      }
    }

    if (showNpcRouteOverlay && debugNpcRouteOverlay && debugNpcRouteOverlay.waypoints.length > 0) {
      const wps = debugNpcRouteOverlay.waypoints;
      if (wps.length >= 2) {
        const routeVecs = wps.map(
          (wp) => new THREE.Vector3(wp.pos.x + 0.5, wp.pos.z * FLOOR_H + 0.45, wp.pos.y + 0.5),
        );
        tg.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(routeVecs),
            new THREE.LineBasicMaterial({ color: 0x38bdf8 }),
          ),
        );
      }
      for (let idx = 0; idx < wps.length; idx++) {
        const wp = wps[idx];
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.5, 0.82, 24),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(wp.pos.x + 0.5, wp.pos.z * FLOOR_H + 0.3, wp.pos.y + 0.5);
        tg.add(ring);

        const badgeTex = createTextBadgeTexture(
          `#${idx + 1} T${wp.turn} S0${wp.sectorId}`,
          "#fef08a",
          "rgba(11, 14, 20, 0.9)",
        );
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
        );
        sp.scale.set(4.2, 0.85, 1);
        sp.position.set(wp.pos.x + 0.5, wp.pos.z * FLOOR_H + 2.35, wp.pos.y + 0.5);
        tg.add(sp);
      }
    }
  }, [map, showTransitRoutes, showNpcRouteOverlay, debugNpcRouteOverlay]);

  // 6) XCOM-Style Clean Reachable Movement Perimeter, Paths, ZoC & Targeting Overlays
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const g = cache.overlayGroup;
    disposeGroupChildren(g);

    const origin =
      activeControlActor === "SUMMON" && activeOwnSummon
        ? activeOwnSummon.pos
        : activeControlActor === "SWARM" && ownSpySwarm
          ? ownSpySwarm.pos
          : activeControlActor === "SERVANT" && ownServant
            ? ownServant.pos
            : activeUnit.pos;

    // Active Control Halo
    if (wegoActive) {
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 24),
        new THREE.MeshBasicMaterial({
          color:
            activeControlActor === "SUMMON" && activeOwnSummon
              ? 0xa855f7
              : activeControlActor === "SERVANT" && ownServant
                ? 0x22d3ee
                : 0xfacc15,
          side: THREE.DoubleSide,
        }),
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.set(origin.x + 0.5, origin.z * FLOOR_H + 0.06, origin.y + 0.5);
      g.add(halo);
    }

    // Daytime Combat Alerts
    for (const alert of daytimeAlerts) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 0.9, 24),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(alert.pos.x + 0.5, alert.pos.z * FLOOR_H + 0.08, alert.pos.y + 0.5);
      g.add(ring);
    }

    if (!wegoActive) return;

    // ZoC tiles (animated crimson tactical shader)
    const zocMat = zocTiles.length > 0 ? createZocTileMaterial(tacticalTimeUniformRef.current) : null;
    for (const zt of zocTiles) {
      if (zt.z !== origin.z || !zocMat) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), zocMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(zt.x + 0.5, zt.z * FLOOR_H + 0.05, zt.y + 0.5);
      g.add(m);
    }

    // Visible Traps
    for (const trap of visibleTraps) {
      if (trap.pos.z !== origin.z) continue;
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.1, 12),
        new THREE.MeshBasicMaterial({ color: trap.isOwn ? 0xfacc15 : 0xf97316 }),
      );
      m.position.set(trap.pos.x + 0.5, trap.pos.z * FLOOR_H + 0.06, trap.pos.y + 0.5);
      g.add(m);
    }

    // Ionioi Hetairoi Reality Marble Arenas (radius-6 desert dome boundary + golden ground tint)
    for (const arena of ionioiArenas) {
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(arena.radius + 0.4, 48),
        new THREE.MeshBasicMaterial({
          color: 0xd97706,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(arena.center.x + 0.5, arena.center.z * FLOOR_H + 0.045, arena.center.y + 0.5);
      g.add(disc);

      const perimeter = new THREE.Mesh(
        new THREE.RingGeometry(arena.radius + 0.22, arena.radius + 0.45, 48),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      perimeter.rotation.x = -Math.PI / 2;
      perimeter.position.set(arena.center.x + 0.5, arena.center.z * FLOOR_H + 0.07, arena.center.y + 0.5);
      g.add(perimeter);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(arena.radius + 0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.08,
          wireframe: true,
          depthWrite: false,
        }),
      );
      dome.position.set(arena.center.x + 0.5, arena.center.z * FLOOR_H + 0.04, arena.center.y + 0.5);
      g.add(dome);

      const badgeTex = createTextBadgeTexture(
        `IONIOI HETAIROI (${arena.turnsRemaining}t)`,
        "#fde68a",
        "rgba(69, 26, 3, 0.85)",
      );
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
      );
      sp.scale.set(5.4, 0.9, 1);
      sp.position.set(arena.center.x + 0.5, arena.center.z * FLOOR_H + 3.2, arena.center.y + 0.5);
      g.add(sp);
    }

    // Gilles Profane Ritual Zones (dark purple aura)
    for (const pz of profaneRitualZones) {
      if (pz.center.z !== origin.z) continue;
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(pz.radius + 0.35, 36),
        new THREE.MeshBasicMaterial({
          color: 0x6b21a8,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(pz.center.x + 0.5, pz.center.z * FLOOR_H + 0.05, pz.center.y + 0.5);
      g.add(disc);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(pz.radius + 0.18, pz.radius + 0.38, 36),
        new THREE.MeshBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pz.center.x + 0.5, pz.center.z * FLOOR_H + 0.065, pz.center.y + 0.5);
      g.add(ring);
    }

    // Giant Horror 3x3 Boss Footprint
    for (const sm of visibleSummons) {
      if (sm.footprintRadius <= 0 || sm.pos.z !== origin.z) continue;
      for (let dy = -sm.footprintRadius; dy <= sm.footprintRadius; dy++) {
        for (let dx = -sm.footprintRadius; dx <= sm.footprintRadius; dx++) {
          const tx = sm.pos.x + dx;
          const ty = sm.pos.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const tile = new THREE.Mesh(
            new THREE.PlaneGeometry(0.92, 0.92),
            new THREE.MeshBasicMaterial({
              color: sm.isOwn ? 0x22d3ee : 0x9333ea,
              transparent: true,
              opacity: 0.32,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          tile.rotation.x = -Math.PI / 2;
          tile.position.set(tx + 0.5, sm.pos.z * FLOOR_H + 0.062, ty + 0.5);
          g.add(tile);
        }
      }
    }

    // B.B. Own Bug Injection Traps
    for (const bug of ownBugTraps) {
      if (bug.pos.z !== origin.z) continue;
      const cube = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: 0xe879f9 }),
      );
      cube.position.set(bug.pos.x + 0.5, bug.pos.z * FLOOR_H + 0.24, bug.pos.y + 0.5);
      g.add(cube);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.4, 16),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(bug.pos.x + 0.5, bug.pos.z * FLOOR_H + 0.07, bug.pos.y + 0.5);
      g.add(ring);
    }

    // Smoke Grenade Clouds (3x3 opaque obscuring volumes)
    for (const sc of smokeClouds) {
      if (sc.center.z !== origin.z) continue;
      for (let dy = -sc.radius; dy <= sc.radius; dy++) {
        for (let dx = -sc.radius; dx <= sc.radius; dx++) {
          const tx = sc.center.x + dx;
          const ty = sc.center.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const smokeBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.92, 1.35, 0.92),
            new THREE.MeshBasicMaterial({
              color: 0x94a3b8,
              transparent: true,
              opacity: 0.48,
            }),
          );
          smokeBox.position.set(tx + 0.5, sc.center.z * FLOOR_H + 0.7, ty + 0.5);
          g.add(smokeBox);
        }
      }
    }

    // Scorched Ground Burn Zones (3x3 Jewel Burst Fire hazard)
    for (const sz of scorchedZones) {
      if (sz.center.z !== origin.z) continue;
      for (let dy = -sz.radius; dy <= sz.radius; dy++) {
        for (let dx = -sz.radius; dx <= sz.radius; dx++) {
          const tx = sz.center.x + dx;
          const ty = sz.center.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const emberTile = new THREE.Mesh(
            new THREE.PlaneGeometry(0.92, 0.92),
            new THREE.MeshBasicMaterial({
              color: 0xf97316,
              transparent: true,
              opacity: 0.45,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          emberTile.rotation.x = -Math.PI / 2;
          emberTile.position.set(tx + 0.5, sz.center.z * FLOOR_H + 0.055, ty + 0.5);
          g.add(emberTile);
        }
      }
    }

    // Own Mercury Sensor Orbs (hidden silver spheres + radius 3 detection perimeter)
    for (const ms of ownMercurySensors) {
      if (ms.pos.z !== origin.z) continue;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
      );
      orb.position.set(ms.pos.x + 0.5, ms.pos.z * FLOOR_H + 0.34, ms.pos.y + 0.5);
      g.add(orb);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.4, ms.radius - 0.1), ms.radius + 0.1, 36),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ms.pos.x + 0.5, ms.pos.z * FLOOR_H + 0.06, ms.pos.y + 0.5);
      g.add(ring);
    }

    // Insect Plague Zones (3x3 infested green hazard tiles)
    for (const iz of insectPlagueZones) {
      if (iz.center.z !== origin.z) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = iz.center.x + dx;
          const ty = iz.center.y + dy;
          if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
          const plagueTile = new THREE.Mesh(
            new THREE.PlaneGeometry(0.9, 0.9),
            new THREE.MeshBasicMaterial({
              color: 0x22c55e,
              transparent: true,
              opacity: 0.36,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          plagueTile.rotation.x = -Math.PI / 2;
          plagueTile.position.set(tx + 0.5, iz.center.z * FLOOR_H + 0.056, ty + 0.5);
          g.add(plagueTile);
        }
      }
    }

    // Own Invisible Spy Swarm (emerald buzzing familiar + radius 3 ring + patrol path)
    if (ownSpySwarm && ownSpySwarm.turnsRemaining > 0 && ownSpySwarm.pos.z === origin.z) {
      const swarmOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      );
      swarmOrb.position.set(
        ownSpySwarm.pos.x + 0.5,
        ownSpySwarm.pos.z * FLOOR_H + 0.42,
        ownSpySwarm.pos.y + 0.5,
      );
      g.add(swarmOrb);
      const swarmRing = new THREE.Mesh(
        new THREE.RingGeometry(
          Math.max(0.4, ownSpySwarm.visionRadius - 0.1),
          ownSpySwarm.visionRadius + 0.1,
          36,
        ),
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      swarmRing.rotation.x = -Math.PI / 2;
      swarmRing.position.set(
        ownSpySwarm.pos.x + 0.5,
        ownSpySwarm.pos.z * FLOOR_H + 0.06,
        ownSpySwarm.pos.y + 0.5,
      );
      g.add(swarmRing);
      if (ownSpySwarm.pendingPath.length > 0) {
        const linePts = [ownSpySwarm.pos, ...ownSpySwarm.pendingPath].map(
          (pt) => new THREE.Vector3(pt.x + 0.5, pt.z * FLOOR_H + 0.16, pt.y + 0.5),
        );
        g.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(linePts),
            new THREE.LineBasicMaterial({ color: 0x4ade80 }),
          ),
        );
      }
    }

    // Ground Loot Drops (Gold Satchel Box)
    for (const drop of visibleGroundDrops) {
      if (drop.pos.z !== origin.z) continue;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.26, 0.45),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      );
      box.position.set(drop.pos.x + 0.5, drop.pos.z * FLOOR_H + 0.16, drop.pos.y + 0.5);
      g.add(box);
    }

    // Search Footprints (Nighttime LOS colored directional tracks per player + marked Dossier targets)
    if (visibleFootprints.length > 0) {
      const fpByTile = new Map<string, VisibleFootprintMark[]>();
      const freshestMarkedBySlot = new Map<1 | 2, VisibleFootprintMark>();
      for (const fp of visibleFootprints) {
        if (fp.pos.z !== origin.z) continue;
        const k = tileKey(fp.pos.x, fp.pos.y, fp.pos.z);
        const list = fpByTile.get(k) ?? [];
        list.push(fp);
        fpByTile.set(k, list);
        if ((fp.markedSlot === 1 || fp.markedSlot === 2) && fp.markedLabel) {
          freshestMarkedBySlot.set(fp.markedSlot, fp);
        }
      }
      for (const list of fpByTile.values()) {
        for (let idx = 0; idx < list.length; idx++) {
          const fp = list[idx];
          const angle = list.length > 1 ? (idx * Math.PI * 2) / list.length : 0;
          const spread = list.length > 1 ? 0.24 : 0;
          const cx = fp.pos.x + 0.5 + Math.cos(angle) * spread;
          const cz = fp.pos.y + 0.5 + Math.sin(angle) * spread;
          const yPos = fp.pos.z * FLOOR_H + 0.06;
          const yaw = Math.atan2(fp.dirX || 0, fp.dirY || 0);
          const isSlot1 = fp.markedSlot === 1;
          const isSlot2 = fp.markedSlot === 2;
          const colNum = isSlot1
            ? 0xfacc15
            : isSlot2
              ? 0x22d3ee
              : Number.parseInt(fp.colorHex.replace("#", ""), 16) || 0x38bdf8;
          const grp = new THREE.Group();
          grp.position.set(cx, yPos, cz);
          grp.rotation.y = yaw;
          if (isSlot1 || isSlot2) {
            grp.scale.setScalar(1.32);
            const glowRing = new THREE.Mesh(
              new THREE.RingGeometry(0.16, 0.25, 24),
              new THREE.MeshBasicMaterial({
                color: colNum,
                transparent: true,
                opacity: 0.62,
                side: THREE.DoubleSide,
                depthWrite: false,
              }),
            );
            glowRing.rotation.x = -Math.PI / 2;
            glowRing.position.y = -0.015;
            grp.add(glowRing);
          }

          const bootGeo = new THREE.BoxGeometry(0.09, 0.03, 0.17);
          const bootMat = new THREE.MeshBasicMaterial({ color: colNum });
          const leftBoot = new THREE.Mesh(bootGeo, bootMat);
          leftBoot.position.set(-0.06, 0, -0.04);
          const rightBoot = new THREE.Mesh(bootGeo, bootMat);
          rightBoot.position.set(0.06, 0, 0.05);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), bootMat);
          tip.rotation.x = Math.PI / 2;
          tip.position.set(0, 0.01, 0.19);
          grp.add(leftBoot, rightBoot, tip);
          g.add(grp);
        }
      }
      for (const [slot, fp] of freshestMarkedBySlot.entries()) {
        if (!fp.markedLabel) continue;
        const text = `#${slot} ${fp.markedLabel}`;
        const labelColor = slot === 1 ? "#fde047" : "#67e8f9";
        const labelBg = slot === 1 ? "rgba(38, 28, 6, 0.88)" : "rgba(6, 30, 38, 0.88)";
        const tex = createTextBadgeTexture(text, labelColor, labelBg);
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
        );
        sprite.scale.set(2.15, 0.4, 1);
        sprite.position.set(fp.pos.x + 0.5, fp.pos.z * FLOOR_H + 0.62, fp.pos.y + 0.5);
        g.add(sprite);
      }
    }

    // Bounded Fields (Own + Revealed >= 70%): 10-tile walkable perimeter, Lv.1–4 arcane visuals, door seals & HP label
    cache.boundedFieldDynamicMarkers = [];
    for (const bf of visibleBoundedFields) {
      const b = map.buildings.find((bld) => bld.id === bf.buildingId);
      if (!b) continue;
      const accent = bf.isOwn ? 0x22d3ee : bf.breachedBySelf ? 0xfacc15 : 0xc084fc;
      const accentHex = bf.isOwn ? "#67e8f9" : bf.breachedBySelf ? "#fde047" : "#e9d5ff";
      buildBoundedFieldTierVisuals3D({
        group: g,
        building: b,
        field: bf,
        accent,
        propTex: cache.propTexPack,
        animatedOut: cache.boundedFieldDynamicMarkers,
      });

      const edgePts: number[] = [];
      const minX = Math.max(0, b.x - bf.auraRadius);
      const maxX = Math.min(map.width - 1, b.x + b.width - 1 + bf.auraRadius);
      const minY = Math.max(0, b.y - bf.auraRadius);
      const maxY = Math.min(map.height - 1, b.y + b.height - 1 + bf.auraRadius);
      const yLine = 0.09;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (!isPosWithinBoundedAura(b, { x, y }, bf.auraRadius)) continue;
          if (!isPosWithinBoundedAura(b, { x, y: y - 1 }, bf.auraRadius)) edgePts.push(x, yLine, y, x + 1, yLine, y);
          if (!isPosWithinBoundedAura(b, { x, y: y + 1 }, bf.auraRadius)) edgePts.push(x, yLine, y + 1, x + 1, yLine, y + 1);
          if (!isPosWithinBoundedAura(b, { x: x - 1, y }, bf.auraRadius)) edgePts.push(x, yLine, y, x, yLine, y + 1);
          if (!isPosWithinBoundedAura(b, { x: x + 1, y }, bf.auraRadius)) edgePts.push(x + 1, yLine, y, x + 1, yLine, y + 1);
        }
      }
      if (edgePts.length > 0) {
        const edgeGeo = new THREE.BufferGeometry();
        edgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(edgePts, 3));
        g.add(new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: accent })));
      }

      for (const d of b.doors) {
        const seal = new THREE.Mesh(
          new THREE.PlaneGeometry(0.92, 0.92),
          new THREE.MeshBasicMaterial({
            color: accent,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        seal.rotation.x = -Math.PI / 2;
        seal.position.set(d.x + 0.5, 0.08, d.y + 0.5);
        g.add(seal);
      }

      const tagText = `${bf.isOwn ? "OWN" : "BASE"} Lv.${bf.level} (${bf.hp}/${bf.hpMax} HP)${
        bf.upgradeTargetLevel !== null ? ` ↑Lv.${bf.upgradeTargetLevel}` : ""
      }${bf.breachedBySelf ? " [BREACHED]" : ""}`;
      const badgeTex = createTextBadgeTexture(tagText, accentHex, "rgba(10, 14, 22, 0.88)");
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
      );
      sp.scale.set(6.2, 1.05, 1);
      sp.position.set(b.x + b.width / 2, FLOOR_H * 2 + 0.85, b.y + b.height / 2);
      g.add(sp);
    }

    // 3-tile Inspect Bounded Field scan radius around Master
    if (showBoundedScanRadius) {
      const scanRing = new THREE.Mesh(
        new THREE.RingGeometry(INSPECT_BOUNDED_SCAN_RADIUS - 0.14, INSPECT_BOUNDED_SCAN_RADIUS, 48),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
        }),
      );
      scanRing.rotation.x = -Math.PI / 2;
      scanRing.position.set(activeUnit.pos.x + 0.5, activeUnit.pos.z * FLOOR_H + 0.06, activeUnit.pos.y + 0.5);
      g.add(scanRing);
    }

    // Chat Radii
    if (showChatRadii) {
      for (const [r, col] of [
        [CHAT_SPEECH_RADIUS, 0x38bdf8],
        [CHAT_WHISPER_RADIUS, 0xa855f7],
      ] as const) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(r - 0.15, r, 48),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(activeUnit.pos.x + 0.5, activeUnit.pos.z * FLOOR_H + 0.05, activeUnit.pos.y + 0.5);
        g.add(ring);
      }
    }

    // Tether Radius (animated rotating cyan boundary ring)
    if (showTetherRadius && ownServant) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(tetherRange - 0.22, tetherRange + 0.08, 64),
        createTetherRingMaterial(tacticalTimeUniformRef.current),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(activeUnit.pos.x + 0.5, activeUnit.pos.z * FLOOR_H + 0.05, activeUnit.pos.y + 0.5);
      g.add(ring);
    }

    // Targeting Preview OR XCOM-style Clean Reachable Perimeter
    if (targetingPreview) {
      const tOrigin = targetingPreview.actorPos;
      if (targetingPreview.isSelfClick) {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.95),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(tOrigin.x + 0.5, tOrigin.z * FLOOR_H + 0.06, tOrigin.y + 0.5);
        g.add(m);
      } else if (targetingPreview.isBodySwap) {
        const originSectorId = getSectorAt(map, tOrigin.x, tOrigin.y)?.id;
        for (const sm of ownSummons) {
          if (
            sm.hp > 0 &&
            sm.turnsRemaining > 0 &&
            (sm.kind === "HASSAN_RECON_CLONE" || sm.kind === "HASSAN_ZABANIYA_CLONE") &&
            getSectorAt(map, sm.pos.x, sm.pos.y)?.id === originSectorId
          ) {
            const m = new THREE.Mesh(
              new THREE.PlaneGeometry(0.95, 0.95),
              new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.52, side: THREE.DoubleSide }),
            );
            m.rotation.x = -Math.PI / 2;
            m.position.set(sm.pos.x + 0.5, sm.pos.z * FLOOR_H + 0.06, sm.pos.y + 0.5);
            g.add(m);
          }
        }
      } else {
        const isLeap = targetingPreview.targetLayer !== undefined;
        const allowDownward = !isLeap && targetingPreview.range > 2;
        const rMax = Math.ceil(targetingPreview.range + 1);
        const minX = Math.max(0, tOrigin.x - rMax);
        const maxX = Math.min(map.width - 1, tOrigin.x + rMax);
        const minY = Math.max(0, tOrigin.y - rMax);
        const maxY = Math.min(map.height - 1, tOrigin.y + rMax);
        const layersToDraw: HeightLayer[] = isLeap
          ? [targetingPreview.targetLayer!]
          : allowDownward
            ? ([0, 1, 2] as HeightLayer[]).filter((z) => canObserverSeeLayer(tOrigin.z, z))
            : [tOrigin.z];

        const coords: Array<{ x: number; y: number; z: HeightLayer }> = [];
        const blockedDoorsSet = new Set(
          sealedDoorTiles.map((d) => tileKey(d.x, d.y, d.z)),
        );
        const activeSmokeKeys = computeSmokeBlockedTileKeys(smokeClouds);
        const revealedEnemyBuildings = visibleBoundedFields
          .filter((bf) => !bf.isOwn && bf.status === "ACTIVE")
          .map((bf) => map.buildings.find((bld) => bld.id === bf.buildingId))
          .filter((b): b is BuildingDefinition => Boolean(b));
        for (const z of layersToDraw) {
          for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
              const tile = getTileAt(map, x, y, z);
              if (tile === "EMPTY") continue;
              if (isLeap) {
                if (targetingPreview.leapKind === "CHARIOT_FLIGHT") {
                  if (!isTileWalkable(map, x, y, z)) continue;
                  if (Math.hypot(x - tOrigin.x, y - tOrigin.y) > targetingPreview.range + 0.5) continue;
                } else if (!isValidArtoriaLeapTarget(map, tOrigin, { x, y, z })) {
                  continue;
                }
              } else {
                const onShopTile = Boolean(
                  targetingPreview.allowShopTarget && getBuildingAt(map, x, y)?.shopType,
                );
                if (z !== tOrigin.z && !isTileWalkable(map, x, y, z) && !onShopTile) continue;
                if (Math.hypot(x - tOrigin.x, y - tOrigin.y) > targetingPreview.range + 0.5) continue;
                const cand = { x, y, z };
                const inLos = hasLineOfSight(
                  map,
                  tOrigin,
                  cand,
                  blockedDoorsSet,
                  activeSmokeKeys,
                  0,
                  ionioiArenas,
                ).visible;
                const onRevealedBase =
                  z === 0 && revealedEnemyBuildings.some((b) => isPosOnBuildingFootprint(b, cand));
                if (!inLos && !onRevealedBase && !onShopTile) continue;
              }
              coords.push({ x, y, z });
            }
          }
        }
        if (coords.length > 0) {
          const inst = new THREE.InstancedMesh(
            new THREE.PlaneGeometry(0.96, 0.96),
            new THREE.MeshBasicMaterial({
              color: isLeap ? 0x38bdf8 : 0xf43f5e,
              transparent: true,
              opacity: 0.24,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
            coords.length,
          );
          const dummy = new THREE.Object3D();
          dummy.rotation.x = -Math.PI / 2;
          for (let i = 0; i < coords.length; i++) {
            dummy.position.set(coords[i].x + 0.5, coords[i].z * FLOOR_H + 0.05, coords[i].y + 0.5);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
          g.add(inst);
        }
      }
    } else if (reachableTiles) {
      // Soft translucent fill + outer perimeter contour ONLY (no messy internal grid!)
      const walkCoords: Array<{ x: number; y: number }> = [];
      const sprintCoords: Array<{ x: number; y: number }> = [];
      const walkSet = new Set<string>();
      const allReachSet = new Set<string>();

      for (const [key, dist] of reachableTiles.entries()) {
        const [xs, ys, zs] = key.split(",");
        const x = Number(xs);
        const y = Number(ys);
        const z = Number(zs) as HeightLayer;
        if (z !== origin.z) continue;
        allReachSet.add(`${x},${y}`);
        if (dist === 0) {
          walkSet.add(`${x},${y}`);
          continue;
        }
        if (dist > normalMoveLimit) {
          sprintCoords.push({ x, y });
        } else {
          walkCoords.push({ x, y });
          walkSet.add(`${x},${y}`);
        }
      }

      const addFillBatch = (coords: Array<{ x: number; y: number }>, color: number, opacity: number) => {
        if (coords.length === 0) return;
        const inst = new THREE.InstancedMesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
          coords.length,
        );
        const dummy = new THREE.Object3D();
        dummy.rotation.x = -Math.PI / 2;
        const yLevel = origin.z * FLOOR_H + 0.04;
        for (let i = 0; i < coords.length; i++) {
          dummy.position.set(coords[i].x + 0.5, yLevel, coords[i].y + 0.5);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        g.add(inst);
      };

      addFillBatch(walkCoords, 0x14b8a6, 0.14);
      addFillBatch(sprintCoords, 0xf59e0b, 0.12);

      // Outer perimeter edges
      const buildPerimeterLines = (set: Set<string>, color: number, yOff: number) => {
        const pts: number[] = [];
        const y = origin.z * FLOOR_H + yOff;
        for (const k of set) {
          const [xs, ys] = k.split(",");
          const x = Number(xs);
          const z = Number(ys);
          if (!set.has(`${x},${z - 1}`)) pts.push(x, y, z, x + 1, y, z);
          if (!set.has(`${x},${z + 1}`)) pts.push(x, y, z + 1, x + 1, y, z + 1);
          if (!set.has(`${x - 1},${z}`)) pts.push(x, y, z, x, y, z + 1);
          if (!set.has(`${x + 1},${z}`)) pts.push(x + 1, y, z, x + 1, y, z + 1);
        }
        if (pts.length === 0) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
        g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color })));
      };

      buildPerimeterLines(walkSet, 0x2dd4bf, 0.055);
      if (sprintCoords.length > 0) {
        buildPerimeterLines(allReachSet, 0xf59e0b, 0.05);
      }
    }

    // Planned Paths
    const drawPathLine = (start: GridCoord, path: GridCoord[], color: number) => {
      if (path.length === 0) return;
      const pts = [start, ...path].map(
        (p) => new THREE.Vector3(p.x + 0.5, p.z * FLOOR_H + 0.12, p.y + 0.5),
      );
      g.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color }),
        ),
      );
      const end = path[path.length - 1];
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.35, 16),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
      );
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(end.x + 0.5, end.z * FLOOR_H + 0.12, end.y + 0.5);
      g.add(marker);
    };

    drawPathLine(activeUnit.pos, plannedPath, 0xfacc15);
    if (ownServant) {
      drawPathLine(ownServant.pos, servantPlannedPath, 0x22d3ee);
    }

    if (plannedStairTarget) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.42, 16),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(plannedStairTarget.x + 0.5, plannedStairTarget.z * FLOOR_H + 0.14, plannedStairTarget.y + 0.5);
      g.add(m);
    }
    if (servantPlannedStairTarget) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.42, 16),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(
        servantPlannedStairTarget.x + 0.5,
        servantPlannedStairTarget.z * FLOOR_H + 0.14,
        servantPlannedStairTarget.y + 0.5,
      );
      g.add(m);
    }

    for (const qm of [queuedMasterTarget, queuedServantTarget]) {
      if (!qm?.action.targetTile) continue;
      const t = qm.action.targetTile;
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 20),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(t.x + 0.5, t.z * FLOOR_H + 0.14, t.y + 0.5);
      g.add(m);
    }

    // Own Summons Planned Paths & Queued Attack Targets
    for (const sm of ownSummons) {
      if (sm.hp <= 0 || sm.turnsRemaining <= 0) continue;
      if (sm.pendingMovePath && sm.pendingMovePath.length > 0) {
        drawPathLine(sm.pos, sm.pendingMovePath, 0xa855f7);
      }
      if (sm.pendingAction?.targetTile) {
        const t = sm.pendingAction.targetTile;
        const m = new THREE.Mesh(
          new THREE.RingGeometry(0.3, 0.44, 20),
          new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(t.x + 0.5, t.z * FLOOR_H + 0.14, t.y + 0.5);
        g.add(m);
      }
    }
  }, [
    map,
    wegoActive,
    activeUnit.pos,
    ownServant,
    activeControlActor,
    reachableTiles,
    normalMoveLimit,
    plannedPath,
    servantPlannedPath,
    plannedStairTarget,
    servantPlannedStairTarget,
    targetingPreview,
    queuedMasterTarget,
    queuedServantTarget,
    zocTiles,
    visibleTraps,
    visibleBoundedFields,
    sealedDoorTiles,
    showBoundedScanRadius,
    smokeClouds,
    scorchedZones,
    ownMercurySensors,
    ownSpySwarm,
    ownSummons,
    visibleSummons,
    selectedSummonId,
    ionioiArenas,
    profaneRitualZones,
    ownBugTraps,
    insectPlagueZones,
    visibleGroundDrops,
    visibleFootprints,
    showChatRadii,
    showTetherRadius,
    tetherRange,
    daytimeAlerts,
  ]);

  // 7) Hover Tile & Preview Path
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const hg = cache.hoverGroup;
    disposeGroupChildren(hg);

    if (!targetingPreview && hoverRevealedUnit) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(hoverRevealedUnit.range - 0.15, hoverRevealedUnit.range, 36),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(
        hoverRevealedUnit.pos.x + 0.5,
        hoverRevealedUnit.pos.z * FLOOR_H + 0.08,
        hoverRevealedUnit.pos.y + 0.5,
      );
      hg.add(ring);
    }

    const reportInvalidReason = (reason: string | null) => {
      if (lastInvalidReasonRef.current !== reason) {
        lastInvalidReasonRef.current = reason;
        onHoverInvalidReasonRef.current?.(reason);
      }
    };

    if (!hoverTile) {
      reportInvalidReason(null);
      return;
    }
    const { x, y } = hoverTile;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
      reportInvalidReason(targetingPreview ? "Out of bounds" : null);
      return;
    }
    const hoverZ = hoverTile.z ?? targetingPreview?.targetLayer ?? interactionOrigin.z;

    if (targetingPreview) {
      const tOrigin = targetingPreview.actorPos;
      const blockedDoorsSet = new Set(sealedDoorTiles.map((d) => tileKey(d.x, d.y, d.z)));
      if (targetingPreview.isGiantHorrorSpawn) {
        const occupiedKeys = new Set<string>();
        occupiedKeys.add(tileKey(activeUnit.pos.x, activeUnit.pos.y, activeUnit.pos.z));
        if (ownServant) {
          occupiedKeys.add(tileKey(ownServant.pos.x, ownServant.pos.y, ownServant.pos.z));
        }
        for (const srv of visibleServants) {
          occupiedKeys.add(tileKey(srv.pos.x, srv.pos.y, srv.pos.z));
        }
        for (const civ of visibleCivilians) {
          occupiedKeys.add(tileKey(civ.pos.x, civ.pos.y, civ.pos.z));
        }
        for (const vs of visibleSummons) {
          for (let oy = -vs.footprintRadius; oy <= vs.footprintRadius; oy++) {
            for (let ox = -vs.footprintRadius; ox <= vs.footprintRadius; ox++) {
              occupiedKeys.add(tileKey(vs.pos.x + ox, vs.pos.y + oy, vs.pos.z));
            }
          }
        }
        const targetCenter: GridCoord = { x, y, z: hoverZ };
        const spawnCheck = canSpawnGiantHorrorAt(map, tOrigin, targetCenter, occupiedKeys, {
          blockedDoors: blockedDoorsSet,
        });
        reportInvalidReason(spawnCheck.valid ? null : (spawnCheck.reason ?? "Invalid spawn location"));
        const footprintTiles = getGiantHorrorFootprintTiles(targetCenter);
        for (const pt of footprintTiles) {
          let tileBlocked =
            !isTileWalkable(map, pt.x, pt.y, pt.z) ||
            occupiedKeys.has(tileKey(pt.x, pt.y, pt.z));
          if (!tileBlocked && blockedDoorsSet.size > 0 && pt.z < 2) {
            const b = getBuildingAt(map, pt.x, pt.y);
            if (b && isPosInsideBuildingInterior(map, b, pt)) {
              if (b.doors.some((d) => blockedDoorsSet.has(tileKey(d.x, d.y, 0)))) {
                tileBlocked = true;
              }
            }
          }
          const color = spawnCheck.valid
            ? 0x22c55e
            : tileBlocked
              ? 0xff1e42
              : 0xef4444;
          const opacity = spawnCheck.valid ? 0.48 : tileBlocked ? 0.78 : 0.36;
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(0.95, 0.95),
            new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity,
              side: THREE.DoubleSide,
            }),
          );
          m.rotation.x = -Math.PI / 2;
          m.position.set(pt.x + 0.5, hoverZ * FLOOR_H + 0.09, pt.y + 0.5);
          hg.add(m);
        }
        return;
      }
      const activeSmokeKeys = computeSmokeBlockedTileKeys(smokeClouds);
      const revealedEnemyBuildings = visibleBoundedFields
        .filter((bf) => !bf.isOwn && bf.status === "ACTIVE")
        .map((bf) => map.buildings.find((bld) => bld.id === bf.buildingId))
        .filter((b): b is BuildingDefinition => Boolean(b));
      const hoverCoord: GridCoord = { x, y, z: hoverZ };
      const hoverOnShop = Boolean(
        targetingPreview.allowShopTarget && getBuildingAt(map, x, y)?.shopType,
      );
      const hoverInLos =
        targetingPreview.leapKind === "CHARIOT_FLIGHT" ||
        hasLineOfSight(
          map,
          tOrigin,
          hoverCoord,
          blockedDoorsSet,
          activeSmokeKeys,
          0,
          ionioiArenas,
        ).visible ||
        (hoverZ === 0 && revealedEnemyBuildings.some((b) => isPosOnBuildingFootprint(b, hoverCoord))) ||
        hoverOnShop;
      const dist = Math.hypot(x - tOrigin.x, y - tOrigin.y);
      const valid =
        targetingPreview.targetLayer !== undefined
          ? targetingPreview.leapKind === "CHARIOT_FLIGHT"
            ? isTileWalkable(map, x, y, targetingPreview.targetLayer) &&
              dist <= targetingPreview.range + 0.5
            : isValidArtoriaLeapTarget(map, tOrigin, {
                x,
                y,
                z: targetingPreview.targetLayer,
              })
          : dist <= targetingPreview.range + 0.5 && hoverInLos;
      if (targetingPreview.isSelfClick) {
        reportInvalidReason(null);
      } else if (!valid) {
        if (dist > targetingPreview.range + 0.5) {
          reportInvalidReason("Out of range");
        } else if (targetingPreview.targetLayer !== undefined) {
          reportInvalidReason("Invalid landing tile");
        } else {
          reportInvalidReason("Blocked by line of sight");
        }
      } else {
        reportInvalidReason(null);
      }
      const tilesToMark: Array<{ x: number; y: number }> = [{ x, y }];
      if (targetingPreview.targetType === "LINE" && targetingPreview.lineWidth > 0) {
        for (const lt of getLineTilesInDirection(
          map,
          tOrigin,
          { x, y, z: hoverZ },
          targetingPreview.range,
          targetingPreview.lineWidth,
          false,
          blockedDoorsSet,
        )) {
          tilesToMark.push({ x: lt.x, y: lt.y });
        }
      } else if (targetingPreview.aoeRadius > 0) {
        const r = targetingPreview.aoeRadius;
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            if (ox === 0 && oy === 0) continue;
            if (Math.hypot(ox, oy) <= r + 0.25) {
              const splashCoord: GridCoord = { x: x + ox, y: y + oy, z: hoverZ };
              if (
                hasLineOfSight(
                  map,
                  tOrigin,
                  splashCoord,
                  blockedDoorsSet,
                  activeSmokeKeys,
                  0,
                  ionioiArenas,
                ).visible
              ) {
                tilesToMark.push({ x: x + ox, y: y + oy });
              }
            }
          }
        }
      }
      const aoeTileMat = createAoeTileMaterial(tacticalTimeUniformRef.current, valid);
      for (const pt of tilesToMark) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), aoeTileMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(pt.x + 0.5, hoverZ * FLOOR_H + 0.09, pt.y + 0.5);
        hg.add(m);
      }
      if (hoverTargetStandee) {
        const m = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.56, 20),
          new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(
          hoverTargetStandee.pos.x + 0.5,
          hoverTargetStandee.pos.z * FLOOR_H + 0.1,
          hoverTargetStandee.pos.y + 0.5,
        );
        hg.add(m);
      }
      return;
    }

    reportInvalidReason(null);
    const walkable = isTileWalkable(map, x, y, hoverZ);
    const tileMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        color: walkable ? 0xfacc15 : 0xef4444,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthTest: false,
      }),
    );
    tileMesh.renderOrder = 999;
    tileMesh.rotation.x = -Math.PI / 2;
    tileMesh.position.set(x + 0.5, hoverZ * FLOOR_H + 0.08, y + 0.5);
    hg.add(tileMesh);

    if (wegoActive && reachableTiles && walkable) {
      const key = tileKey(x, y, hoverZ);
      const dist = reachableTiles.get(key);
      if (dist !== undefined && dist > 0) {
        const preview = findShortestPath(map, interactionOrigin, { x, y, z: hoverZ }, dist);
        if (preview && preview.length > 0) {
          const pts = [interactionOrigin, ...preview].map(
            (p) => new THREE.Vector3(p.x + 0.5, p.z * FLOOR_H + 0.13, p.y + 0.5),
          );
          const line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({
              color: dist > normalMoveLimit ? 0xf59e0b : 0x38bdf8,
              depthTest: false,
            }),
          );
          line.renderOrder = 999;
          hg.add(line);
        }
      }
    }
  }, [
    hoverTile,
    hoverRevealedUnit,
    hoverTargetStandee,
    map,
    interactionOrigin,
    wegoActive,
    reachableTiles,
    normalMoveLimit,
    targetingPreview,
    sealedDoorTiles,
    smokeClouds,
    ionioiArenas,
    visibleBoundedFields,
  ]);

  // 8) Keyboard Movement (camera-yaw-aware WASD) + [ / ] Camera Rotation + [E] Stairs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (e.key === "c" || e.key === "C") {
        e.preventDefault();
        toggleCameraViewMode();
        return;
      }

      if (e.key === "[" || e.key === "]") {
        e.preventDefault();
        if (cameraViewModeRef.current === "FIRST_PERSON") {
          fpCtrlRef.current.yaw += e.key === "[" ? Math.PI / 8 : -Math.PI / 8;
        } else {
          cameraCtrlRef.current.yaw += e.key === "[" ? -Math.PI / 8 : Math.PI / 8;
        }
        syncCameraTransform();
        return;
      }

      if (e.key === "e" || e.key === "E") {
        const pos = interactionPosRef.current;
        const stair = getStairDestination(map, pos.x, pos.y, pos.z);
        if (stair) {
          e.preventDefault();
          if (wegoActiveRef.current && onPlanClickRef.current) {
            onPlanClickRef.current(stair.to);
          } else {
            onMoveRef.current(stair.to);
          }
        }
        return;
      }

      // Screen-relative cardinal vectors based on current camera yaw
      const yaw =
        cameraViewModeRef.current === "FIRST_PERSON"
          ? fpCtrlRef.current.yaw
          : cameraCtrlRef.current.yaw;
      const forwardX = -Math.sin(yaw);
      const forwardZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);

      const snapCardinal = (vx: number, vz: number): [number, number] => {
        if (Math.abs(vx) >= Math.abs(vz)) return [vx >= 0 ? 1 : -1, 0];
        return [0, vz >= 0 ? 1 : -1];
      };

      let step: [number, number] | null = null;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        step = snapCardinal(forwardX, forwardZ);
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        step = snapCardinal(-forwardX, -forwardZ);
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        step = snapCardinal(-rightX, -rightZ);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        step = snapCardinal(rightX, rightZ);
      }

      if (!step) return;
      e.preventDefault();

      if (wegoActiveRef.current && onStepKeyRef.current) {
        onStepKeyRef.current(step[0], step[1]);
        return;
      }

      const cur = activePosRef.current;
      const next: GridCoord = { x: cur.x + step[0], y: cur.y + step[1], z: cur.z };
      if (isTileWalkable(map, next.x, next.y, next.z)) {
        onMoveRef.current(next);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [map]);

  // 9) Mouse Raycasting, Pan, Rotate & Zoom
  const dragRef = useRef<{ mode: "PAN" | "ROTATE" | null; lastX: number; lastY: number }>({
    mode: null,
    lastX: 0,
    lastY: 0,
  });
  const raycasterRef = useRef(new THREE.Raycaster());

  const raycastWorld = (clientX: number, clientY: number) => {
    const host = hostRef.current;
    const cache = cacheRef.current;
    if (!host || !cache) return { standeeHit: null, tile: null as GridCoord | null };

    const rect = hostRectRef.current ?? host.getBoundingClientRect();
    hostRectRef.current = rect;
    const ndc = rayNdcRef.current.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycasterRef.current.setFromCamera(ndc, cache.camera);

    const spriteHits = raycasterRef.current.intersectObjects(cache.standeeHitTargets, false);
    const firstStandee = spriteHits.length > 0 ? spriteHits[0].object.userData : null;

    const tPrev = targetingPreviewRef.current;
    const baseZ = tPrev?.targetLayer ?? interactionPosRef.current.z;
    const allowDown = Boolean(tPrev && !tPrev.isSelfClick && tPrev.targetLayer === undefined && tPrev.range > 2);

    const hitOnLayer = (z: HeightLayer): GridCoord | null => {
      const plane = rayPlaneRef.current.setComponents(0, 1, 0, -z * FLOOR_H);
      const pt = rayHitPtRef.current;
      if (!raycasterRef.current.ray.intersectPlane(plane, pt)) return null;
      if (cameraViewModeRef.current === "FIRST_PERSON") {
        const orig = raycasterRef.current.ray.origin;
        if (!isFirstPersonRayHitValid(orig.x, orig.y, orig.z, pt.x, pt.y, pt.z)) return null;
      }
      const tx = Math.floor(pt.x);
      const ty = Math.floor(pt.z);
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return null;
      return { x: tx, y: ty, z };
    };

    let tile: GridCoord | null = null;
    if (allowDown && baseZ > 0) {
      for (let z = baseZ; z >= 0; z--) {
        const cand = hitOnLayer(z as HeightLayer);
        if (cand && isTileWalkable(map, cand.x, cand.y, z as HeightLayer)) {
          tile = cand;
          break;
        }
      }
    }
    if (!tile) tile = hitOnLayer(baseZ);

    return { standeeHit: firstStandee, tile };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2 || e.button === 1) {
      dragRef.current = {
        mode:
          cameraViewModeRef.current === "FIRST_PERSON"
            ? "ROTATE"
            : e.shiftKey
              ? "ROTATE"
              : "PAN",
        lastX: e.clientX,
        lastY: e.clientY,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0) return;
    const { standeeHit, tile } = raycastWorld(e.clientX, e.clientY);
    const tPrev = targetingPreviewRef.current;

    if (tPrev && onCombatTargetClickRef.current) {
      if (tPrev.isSelfClick) {
        onCombatTargetClickRef.current(tPrev.actorPos, null);
        return;
      }
      if (
        tPrev.targetLayer === undefined &&
        standeeHit &&
        (standeeHit.kind === "ENEMY_SERVANT" ||
          standeeHit.kind === "ENEMY_SUMMON" ||
          standeeHit.kind === "CIVILIAN" ||
          (tPrev.isBodySwap && standeeHit.kind === "SELF_SUMMON")) &&
        standeeHit.pos
      ) {
        onCombatTargetClickRef.current(standeeHit.pos, standeeHit.entityId);
        return;
      }
      if (tile) {
        const giantAtTile = visibleSummonsRef.current.find(
          (sm) =>
            !sm.isOwn &&
            sm.footprintRadius > 0 &&
            sm.pos.z === tile.z &&
            Math.abs(tile.x - sm.pos.x) <= sm.footprintRadius &&
            Math.abs(tile.y - sm.pos.y) <= sm.footprintRadius,
        );
        onCombatTargetClickRef.current(tile, giantAtTile?.publicEntityId ?? null);
      }
      return;
    }

    if (standeeHit?.kind === "SELF_SUMMON" && standeeHit.entityId && onSelectControlActorRef.current) {
      const ownMatch = ownSummonsRef.current.find(
        (s) => s.publicEntityId === standeeHit.entityId || s.id === standeeHit.entityId,
      );
      if (ownMatch) {
        onSelectSummonRef.current?.(ownMatch.id);
        onSelectControlActorRef.current("SUMMON");
        return;
      }
    }
    if (standeeHit?.kind === "SELF_SERVANT" && onSelectControlActorRef.current) {
      onSelectControlActorRef.current("SERVANT");
      return;
    }
    if (standeeHit?.kind === "SELF_MASTER" && onSelectControlActorRef.current) {
      onSelectControlActorRef.current("MASTER");
      return;
    }

    if (
      wegoActiveRef.current &&
      activeControlActorRef.current === "SWARM" &&
      standeeHit?.kind === "CIVILIAN" &&
      onPlanClickRef.current
    ) {
      onPlanClickRef.current(standeeHit.pos, standeeHit.entityId);
      return;
    }

    if (!tile) return;
    if (wegoActiveRef.current && onPlanClickRef.current) {
      onPlanClickRef.current(tile);
      return;
    }
    if (isTileWalkable(map, tile.x, tile.y, tile.z)) {
      onMoveRef.current(tile);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag.mode === "ROTATE") {
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      if (cameraViewModeRef.current === "FIRST_PERSON") {
        const nextLook = applyFirstPersonLookDrag(
          fpCtrlRef.current.yaw,
          fpCtrlRef.current.pitch,
          dx,
          dy,
        );
        fpCtrlRef.current.yaw = nextLook.yaw;
        fpCtrlRef.current.pitch = nextLook.pitch;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        syncCameraTransform(true);
        return;
      }
      cameraCtrlRef.current.yaw -= dx * 0.008;
      cameraCtrlRef.current.pitch = Math.max(
        0.35,
        Math.min(1.42, cameraCtrlRef.current.pitch + dy * 0.006),
      );
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      syncCameraTransform();
      return;
    }
    if (drag.mode === "PAN") {
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      const c = cameraCtrlRef.current;
      const panScale = c.distance * 0.0014 * cameraPanSpeedRef.current;
      const rightX = Math.cos(c.yaw);
      const rightZ = -Math.sin(c.yaw);
      const fwdX = -Math.sin(c.yaw);
      const fwdZ = -Math.cos(c.yaw);
      c.targetX -= (dx * rightX - dy * fwdX) * panScale;
      c.targetZ -= (dx * rightZ - dy * fwdZ) * panScale;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      syncCameraTransform();
      return;
    }

    if (
      cameraViewModeRef.current === "TACTICAL" &&
      edgePanningRef.current &&
      hostRef.current &&
      drag.mode === null
    ) {
      const rect = hostRectRef.current ?? hostRef.current.getBoundingClientRect();
      hostRectRef.current = rect;
      const margin = 24;
      let ex = 0;
      let ey = 0;
      if (e.clientX - rect.left < margin) ex = -1;
      else if (rect.right - e.clientX < margin) ex = 1;
      if (e.clientY - rect.top < margin) ey = -1;
      else if (rect.bottom - e.clientY < margin) ey = 1;
      edgePanVecRef.current = { x: ex, y: ey };
    } else {
      edgePanVecRef.current = { x: 0, y: 0 };
    }

    const { standeeHit, tile } = raycastWorld(e.clientX, e.clientY);
    const isTargetStandee =
      Boolean(targetingPreviewRef.current && !targetingPreviewRef.current.isSelfClick) &&
      Boolean(
        standeeHit &&
          (standeeHit.kind === "ENEMY_SERVANT" ||
            standeeHit.kind === "ENEMY_SUMMON" ||
            standeeHit.kind === "CIVILIAN" ||
            (targetingPreviewRef.current?.isBodySwap && standeeHit.kind === "SELF_SUMMON")) &&
          standeeHit.pos,
      );

    const nextTile = isTargetStandee && standeeHit?.pos ? standeeHit.pos : tile;
    const nextTileKey = nextTile ? `${nextTile.x},${nextTile.y},${nextTile.z ?? ""}` : "NULL";
    const nextTargetKey =
      isTargetStandee && standeeHit?.pos
        ? `${standeeHit.pos.x},${standeeHit.pos.y},${standeeHit.pos.z},${standeeHit.kind === "ENEMY_SERVANT" || standeeHit.kind === "ENEMY_SUMMON" ? 1 : 0}`
        : "NULL";

    if (nextTargetKey !== lastHoverTargetKeyRef.current) {
      lastHoverTargetKeyRef.current = nextTargetKey;
      if (isTargetStandee && standeeHit?.pos) {
        setHoverTargetStandee({
          pos: standeeHit.pos,
          isServant:
            standeeHit.kind === "ENEMY_SERVANT" || standeeHit.kind === "ENEMY_SUMMON",
        });
      } else {
        setHoverTargetStandee(null);
      }
    }
    if (nextTileKey !== lastHoverTileKeyRef.current) {
      lastHoverTileKeyRef.current = nextTileKey;
      setHoverTile(nextTile);
      setHoverRevealedUnit(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.mode) {
      dragRef.current.mode = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (cameraViewModeRef.current === "FIRST_PERSON") {
      fpCtrlRef.current.fov = clampFpFov(
        fpCtrlRef.current.fov + (e.deltaY > 0 ? 3.5 : -3.5),
      );
      syncCameraTransform(true);
      return;
    }
    const c = cameraCtrlRef.current;
    const factor = e.deltaY > 0 ? 1.1 : 0.9;
    c.distance = Math.max(14, Math.min(82, c.distance * factor));
    syncCameraTransform();
  };

  const rotateBy = (deltaYaw: number) => {
    if (cameraViewModeRef.current === "FIRST_PERSON") {
      fpCtrlRef.current.yaw -= deltaYaw;
      syncCameraTransform(true);
      return;
    }
    cameraCtrlRef.current.yaw += deltaYaw;
    syncCameraTransform();
  };

  // Interactive Landmark Hover Tooltip (Newsstand, Subway Entrance/Exit, Subway Train, Bus Stop, Ferry Dock)
  const hoveredLandmarkHint = (() => {
    if (!hoverTile || targetingPreview) return null;
    const hz = hoverTile.z ?? interactionOrigin.z;
    if (hz === 0) {
      const stand = (map.newspaperStands ?? []).find(
        (st) => Math.hypot(st.pos.x - hoverTile.x, st.pos.y - hoverTile.y) <= 1.45,
      );
      if (stand) {
        return {
          title: `Sector 0${stand.sectorId} Newspaper Stand`,
          hint: "Stand nearby & press [E] to read the Daily Newspaper",
          accentClass: "border-amber-400/70 text-amber-200",
          dotClass: "bg-amber-400",
        };
      }
      const subEnt = (map.transitStations ?? []).find(
        (st) =>
          st.mode === "SUBWAY" &&
          st.surfaceEntrancePos &&
          Math.hypot(
            st.surfaceEntrancePos.x - hoverTile.x,
            st.surfaceEntrancePos.y - hoverTile.y,
          ) <= 1.45,
      );
      if (subEnt) {
        return {
          title: `Subway Entrance — ${subEnt.name}`,
          hint: "Stand nearby & press [E] to descend to Subway Platform (Layer -1)",
          accentClass: "border-indigo-400/75 text-indigo-200",
          dotClass: "bg-indigo-400",
        };
      }
      const busStop = (map.transitStations ?? []).find(
        (st) =>
          st.mode === "BUS" &&
          Math.hypot(st.pos.x - hoverTile.x, st.pos.y - hoverTile.y) <= 1.65,
      );
      if (busStop) {
        return {
          title: busStop.name,
          hint: "Walk onto the Bus Stop to board the City Bus (Daytime 06:00–18:00)",
          accentClass: "border-amber-400/75 text-amber-200",
          dotClass: "bg-amber-400",
        };
      }
      const ferryDock = (map.transitStations ?? []).find(
        (st) =>
          st.mode === "FERRY" &&
          Math.hypot(st.pos.x - hoverTile.x, st.pos.y - hoverTile.y) <= 1.65,
      );
      if (ferryDock) {
        return {
          title: ferryDock.name,
          hint: "Walk onto the Ferry Pier to board Coastal Transit (Daytime 06:00–18:00)",
          accentClass: "border-cyan-400/75 text-cyan-200",
          dotClass: "bg-cyan-400",
        };
      }
      const hoveredBld = getBuildingAt(map, hoverTile.x, hoverTile.y);
      if (
        hoveredBld?.category === "SHOP" &&
        hoveredBld.shopType &&
        hoveredBld.shopType in SHOP_VISUAL_THEMES
      ) {
        const st = hoveredBld.shopType as ShopType;
        const theme = SHOP_VISUAL_THEMES[st];
        const def = SHOP_DEFINITIONS[st];
        return {
          title: def?.name ?? hoveredBld.name,
          hint:
            st === "CHURCH"
              ? `${theme.hoverSummary} · Enter & press [E]`
              : `${theme.hoverSummary} · Enter & press [E] near the counter`,
          accentClass: theme.hoverAccentClass,
          dotClass: theme.hoverDotClass,
        };
      }
      if (hoveredBld?.category === "HOTEL") {
        return {
          title: hoveredBld.name,
          hint: "Safe Rest Venue · Enter at Night (18:00–06:00) to Sleep & recover HP/Mana/Stamina",
          accentClass: "border-amber-300/75 text-amber-100",
          dotClass: "bg-amber-300",
        };
      }
    } else if (hz === -1) {
      const subExit = (map.transitStations ?? []).find(
        (st) =>
          st.mode === "SUBWAY" &&
          st.surfaceEntrancePos &&
          Math.hypot(
            st.surfaceEntrancePos.x - hoverTile.x,
            st.surfaceEntrancePos.y - hoverTile.y,
          ) <= 1.45,
      );
      if (subExit) {
        return {
          title: `Exit to Street — ${subExit.name}`,
          hint: "Stand nearby & press [E] to return to Street Level (Layer 0)",
          accentClass: "border-emerald-400/75 text-emerald-200",
          dotClass: "bg-emerald-400",
        };
      }
      const subTrain = (map.transitStations ?? []).find(
        (st) =>
          st.mode === "SUBWAY" &&
          Math.hypot(st.pos.x - hoverTile.x, st.pos.y - hoverTile.y) <= 2.4,
      );
      if (subTrain) {
        return {
          title: `Subway Train — ${subTrain.name}`,
          hint: "Walk onto the platform to board the Metro Train (Daytime 06:00–18:00)",
          accentClass: "border-indigo-400/75 text-indigo-200",
          dotClass: "bg-indigo-400",
        };
      }
    }
    return null;
  })();

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070b13]">
      <div
        ref={hostRef}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          edgePanVecRef.current = { x: 0, y: 0 };
          setHoverTile(null);
          setHoverTargetStandee(null);
        }}
        onWheel={handleWheel}
        className="h-full w-full cursor-crosshair select-none"
      />
      {hoveredLandmarkHint ? (
        <div
          className={`pointer-events-none fixed bottom-40 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-lg border bg-[#0b101a]/92 px-3.5 py-2 shadow-2xl backdrop-blur ${hoveredLandmarkHint.accentClass}`}
        >
          <span className={`h-2.5 w-2.5 rounded-full shadow ${hoveredLandmarkHint.dotClass}`} />
          <div className="flex flex-col leading-tight">
            <span className="text-xs font-bold text-[#f8fafc]">{hoveredLandmarkHint.title}</span>
            <span className="text-[10px] font-medium opacity-90">{hoveredLandmarkHint.hint}</span>
          </div>
        </div>
      ) : null}
      {/* Quick 3D Camera Rotation & First-Person Toggle Pill */}
      {!hideBottomControls ? (
      <div className="pointer-events-auto fixed top-14 right-3 z-30 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-[#0d1119]/90 px-2 py-1 text-[11px] font-bold text-sky-200 shadow-lg backdrop-blur">
          <button
            type="button"
            onClick={() => rotateBy(-Math.PI / 4)}
            title="Rotate Left ["
            className="rounded px-1.5 py-0.5 hover:bg-sky-500/20"
          >
            ↺ 45°
          </button>
          <span className="text-[10px] text-[#7e8799]">[ / ]</span>
          <button
            type="button"
            onClick={() => rotateBy(Math.PI / 4)}
            title="Rotate Right ]"
            className="rounded px-1.5 py-0.5 hover:bg-sky-500/20"
          >
            45° ↻
          </button>
          <span className="mx-0.5 h-3.5 w-px bg-white/15" />
          <button
            type="button"
            onClick={toggleCameraViewMode}
            title="Toggle First-Person Camera [C]"
            className={`rounded border px-2 py-0.5 text-[10px] font-bold tracking-wide transition ${
              cameraViewMode === "FIRST_PERSON"
                ? "border-amber-400/80 bg-amber-500/25 text-amber-100"
                : "border-sky-400/40 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25"
            }`}
          >
            {cameraViewMode === "FIRST_PERSON" ? "Tactical [C]" : "1st Person [C]"}
          </button>
        </div>
        {cameraViewMode === "FIRST_PERSON" ? (
          <div className="pointer-events-none rounded-md border border-amber-400/45 bg-[#0d1119]/88 px-2.5 py-1 text-[10px] font-medium text-amber-100/95 shadow backdrop-blur">
            First-Person · RMB Drag: Look · Wheel: Zoom · LMB: Move / Skill · [C]: Tactical
          </div>
        ) : null}
      </div>
      ) : null}
    </div>
  );
});
