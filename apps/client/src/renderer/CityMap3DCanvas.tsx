import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  ALL_HEIGHT_LAYERS,
  CHAT_SPEECH_RADIUS,
  CHAT_WHISPER_RADIUS,
  INSPECT_BOUNDED_SCAN_RADIUS,
  SHOP_DEFINITIONS,
  canObserverSeeLayer,
  computeSmokeBlockedTileKeys,
  computeVisibleTiles,
  findShortestPath,
  getBuildingAt,
  getCivilianAppearance,
  getLayerGrid,
  getLineTilesInDirection,
  getShopNpcTrafficTier,
  getStairDestination,
  getTileAt,
  hasLineOfSight,
  isPosOnBuildingFootprint,
  isPosWithinBoundedAura,
  isPublicNamedBuilding,
  isTileWalkable,
  isValidArtoriaLeapTarget,
  tileKey,
  type BuildingDefinition,
  type CivilianAppearance,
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
import type { IsoMapCanvasProps, MapUnitRenderInfo } from "./IsoMapCanvas.js";

const FLOOR_H = 2.6;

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
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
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
  parent: THREE.Object3D,
  prop: MapProp,
  lampGlowGroup: THREE.Group | null,
  matCache: Map<string, THREE.Material>,
  propByPos?: Map<string, MapProp>,
) {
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
        const pool = new THREE.Mesh(
          new THREE.CircleGeometry(1.6, 16),
          mat("lampPool", 0xfef08a, {
            emissive: 0xfde047,
            emissiveIntensity: 0.6,
            transparent: true,
            opacity: 0.14,
          }),
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(px, py + 0.03, pz);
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
        py + 0.82,
        pz + 0.23,
        mat("vmGlow", 0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 0.7 }),
        false,
      );
      break;
    case "NEWS_STAND":
      addBoxMesh(parent, 0.78, 1.1, 0.62, px, py + 0.55, pz, mat("kiosk", 0x1e293b));
      addBoxMesh(parent, 0.88, 0.18, 0.74, px, py + 1.18, pz, mat("awning", 0xb45309));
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
      addBoxMesh(parent, 0.18, 2.2, 0.18, px - 0.6, py + 1.1, pz, mat("torii", 0xdc2626));
      addBoxMesh(parent, 0.18, 2.2, 0.18, px + 0.6, py + 1.1, pz, mat("torii", 0xdc2626));
      addBoxMesh(parent, 1.75, 0.22, 0.26, px, py + 2.2, pz, mat("toriiTop", 0x991b1b));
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
      break;
    case "BUS_STOP":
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
      break;
    case "FERRY_PIER_SIGN":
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
  l0Walls: THREE.Group;
  l0WallTags: TaggedWallObj[];
  l0Interior: THREE.Group;
  l0CeilingCap: THREE.Group;
  l1Group: THREE.Group;
  l1WallTags: TaggedWallObj[];
  l1CeilingCap: THREE.Group;
  l2RoofGroup: THREE.Group;
  doors: Door3DEntry[];
}

interface Scene3DCache {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  waterMesh: THREE.Mesh;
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
  transitOverlayGroup: THREE.Group;
  standeeGroup: THREE.Group;
  hoverGroup: THREE.Group;
  standeeHitTargets: THREE.Sprite[];
}

/**
 * Side-by-side Three.js 3D Tactical Grid Renderer implementing IsoMapCanvasProps.
 * Uses InstancedMesh terrain, solid 1F/2F buildings (zero floating roofs), Z-buffered
 * XCOM-style reachable movement perimeter, HD-2D standees, and rotatable tactical camera.
 */
export function CityMap3DCanvas({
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
  showShopTrafficOverlay = false,
  onCombatTargetClick,
}: IsoMapCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const cacheRef = useRef<Scene3DCache | null>(null);
  const cutawayFnRef = useRef<(() => void) | null>(null);

  const cameraCtrlRef = useRef({
    targetX: activeUnit.pos.x + 0.5,
    targetY: activeUnit.pos.z * FLOOR_H,
    targetZ: activeUnit.pos.y + 0.5,
    yaw: Math.PI / 4,
    pitch: 0.86,
    distance: 34,
    initialized: false,
  });

  const [hoverTile, setHoverTile] = useState<{ x: number; y: number; z?: HeightLayer } | null>(null);
  const [hoverRevealedUnit, setHoverRevealedUnit] = useState<{
    pos: GridCoord;
    range: number;
  } | null>(null);
  const [hoverTargetStandee, setHoverTargetStandee] = useState<{
    pos: GridCoord;
    isServant: boolean;
  } | null>(null);

  const interactionOrigin =
    targetingPreview?.actorPos ??
    (activeControlActor === "SWARM" && ownSpySwarm
      ? ownSpySwarm.pos
      : activeControlActor === "SERVANT" && ownServant
        ? ownServant.pos
        : activeUnit.pos);

  const activePosRef = useRef(activeUnit.pos);
  activePosRef.current = activeUnit.pos;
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

  const syncCameraTransform = () => {
    const cache = cacheRef.current;
    if (!cache) return;
    const c = cameraCtrlRef.current;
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
    cutawayFnRef.current?.();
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

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xbcd4ff, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.25);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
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

    // Water Base Plane
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0f2d4a,
      roughness: 0.18,
      metalness: 0.25,
    });
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width + 80, map.height + 80),
      waterMat,
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(map.width / 2, -0.18, map.height / 2);
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    const gridTex = createGridTileTexture();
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
    for (const [key, coords] of buckets.entries()) {
      const [zStr, tileStr] = key.split(":");
      const zIdx = Number(zStr) as HeightLayer;
      const tileKind = tileStr as TileKind;
      const mat = new THREE.MeshStandardMaterial({
        color: TILE_HEX[tileKind] ?? 0x334155,
        map: gridTex,
        roughness: 0.85,
        metalness: 0.05,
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
      }
      inst.instanceMatrix.needsUpdate = true;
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
      for (const st of map.transitStations) {
        if (st.mode !== "SUBWAY") continue;
        const badgeTex = createTextBadgeTexture(st.name, "#a5b4fc", "rgba(15, 23, 42, 0.85)");
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false }),
        );
        sp.scale.set(5.4, 1.0, 1);
        sp.position.set(st.pos.x + 0.5, -FLOOR_H + 2.4, st.pos.y + 0.5);
        undergroundWallsGroup.add(sp);
      }
    }
    scene.add(undergroundWallsGroup);

    // Stronger Grid Lines toggle
    if (showGridCoords) {
      const gridHelper = new THREE.GridHelper(
        Math.max(map.width, map.height),
        Math.max(map.width, map.height),
        0x64748b,
        0x334155,
      );
      gridHelper.position.set(map.width / 2, 0.02, map.height / 2);
      (gridHelper.material as THREE.Material).transparent = true;
      (gridHelper.material as THREE.Material).opacity = 0.28;
      scene.add(gridHelper);
    }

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
    const matCache = new Map<string, THREE.Material>();

    for (const b of map.buildings) {
      const l0Walls = new THREE.Group();
      const l0WallTags: TaggedWallObj[] = [];
      const l0Interior = new THREE.Group();
      const l0CeilingCap = new THREE.Group();
      const l1Group = new THREE.Group();
      const l1WallTags: TaggedWallObj[] = [];
      const l1CeilingCap = new THREE.Group();
      const l2RoofGroup = new THREE.Group();
      const doors: Door3DEntry[] = [];
      const wallMat = new THREE.MeshStandardMaterial({
        color: b.wallColor,
        roughness: 0.78,
      });
      const capMat = new THREE.MeshStandardMaterial({
        color: b.roofColor,
        map: gridTex,
        roughness: 0.72,
      });
      const windowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0xfef08a,
        emissiveIntensity: 0.22,
        roughness: 0.25,
      });
      const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.65 });
      const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
      const matMat = new THREE.MeshStandardMaterial({ color: 0xc8aa6e, roughness: 0.9 });
      const roofMat = new THREE.MeshStandardMaterial({
        color: b.roofColor,
        map: gridTex,
        roughness: 0.72,
      });

      scene.add(l0Walls, l0Interior, l0CeilingCap, l1Group, l1CeilingCap, l2RoofGroup);
      buildingGroups.set(b.id, {
        building: b,
        wallMat,
        capMat,
        l0Walls,
        l0WallTags,
        l0Interior,
        l0CeilingCap,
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
        // Threshold mat on ground so entrances pop
        if (!isLockedDummy) {
          addBoxMesh(frameGroup, 0.88, 0.04, 0.88, dx + 0.5, 0.02, dy + 0.5, matMat, false);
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

              if (isPerim && (bx + by) % 2 === 0 && !b.isLockedPreset) {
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
              const wUpper = addBoxMesh(
                l1Group,
                1,
                FLOOR_H,
                1,
                bx + 0.5,
                FLOOR_H + FLOOR_H / 2,
                by + 0.5,
                wallMat,
              );
              l1WallTags.push({ obj: wUpper, faces });
            }
          }

          // Layer 1 walls if 2-story
          if (b.hasSecondFloor && map.layers[1][by][bx] === "WALL") {
            const w1 = addBoxMesh(
              l1Group,
              1,
              FLOOR_H,
              1,
              bx + 0.5,
              FLOOR_H + FLOOR_H / 2,
              by + 0.5,
              wallMat,
            );
            l1WallTags.push({ obj: w1, faces });
            if (faces.length > 0 && (bx + by) % 2 === 0) {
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

          // Layer 2 Rooftop slab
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
          }
        }
      }

      // Opaque Ceiling Caps for Closed-Interior Concealment on Layer 0 & Layer 1
      const showBuildingLabel = isPublicNamedBuilding(b);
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
      );

      // Building label floating above Layer 2 rooftop (Public venues only)
      if (labelTex) {
        const labelSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
        );
        labelSprite.scale.set(5.5, 1.05, 1);
        labelSprite.position.set(b.x + b.width / 2, FLOOR_H * 2 + 1.1, b.y + b.height / 2);
        l2RoofGroup.add(labelSprite);
      }
    }

    // Street, Underground & Interior 3D Props
    const streetPropGroup = new THREE.Group();
    const undergroundPropGroup = new THREE.Group();
    const lampGlowGroup = new THREE.Group();
    scene.add(streetPropGroup, undergroundPropGroup, lampGlowGroup);

    if (map.props) {
      const propByPos = new Map<string, MapProp>();
      for (const prop of map.props) {
        propByPos.set(`${prop.x},${prop.y},${prop.z}`, prop);
      }
      for (const prop of map.props) {
        if (prop.z === -1) {
          addProp3D(undergroundPropGroup, prop, null, matCache, propByPos);
        } else if (prop.buildingId) {
          const bg = buildingGroups.get(prop.buildingId);
          if (bg) {
            const target = prop.z === 0 ? bg.l0Interior : prop.z === 1 ? bg.l1Group : bg.l2RoofGroup;
            addProp3D(target, prop, null, matCache, propByPos);
          }
        } else if (prop.z === 2) {
          const b = getBuildingAt(map, prop.x, prop.y);
          const bg = b ? buildingGroups.get(b.id) : undefined;
          addProp3D(bg ? bg.l2RoofGroup : streetPropGroup, prop, null, matCache, propByPos);
        } else {
          addProp3D(streetPropGroup, prop, lampGlowGroup, matCache, propByPos);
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
    const transitOverlayGroup = new THREE.Group();
    const standeeGroup = new THREE.Group();
    const hoverGroup = new THREE.Group();
    scene.add(overlayGroup, districtOverlayGroup, transitOverlayGroup, standeeGroup, hoverGroup);

    cacheRef.current = {
      scene,
      camera,
      renderer,
      sunLight,
      hemiLight,
      waterMesh,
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
      transitOverlayGroup,
      standeeGroup,
      hoverGroup,
      standeeHitTargets: [],
    };

    if (!cameraCtrlRef.current.initialized) {
      cameraCtrlRef.current.targetX = activePosRef.current.x + 0.5;
      cameraCtrlRef.current.targetY = activePosRef.current.z * FLOOR_H;
      cameraCtrlRef.current.targetZ = activePosRef.current.y + 0.5;
      cameraCtrlRef.current.initialized = true;
    }
    syncCameraTransform();

    let rafId = 0;
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      renderer.render(scene, camera);
    };
    renderLoop();

    const onResize = () => {
      if (!host) return;
      camera.aspect = Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(rafId);
      renderer.dispose();
      cacheRef.current = null;
    };
  }, [map, showGridCoords]);

  // 2) Day/Night Atmosphere
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    if (dayPhase === "DAY") {
      cache.scene.background = new THREE.Color(0x1b2b44);
      cache.scene.fog = new THREE.FogExp2(0x1b2b44, 0.003);
      cache.hemiLight.intensity = 1.05;
      cache.sunLight.color.setHex(0xfff3d6);
      cache.sunLight.intensity = 1.45;
      cache.lampGlowGroup.visible = false;
    } else {
      cache.scene.background = new THREE.Color(0x070b13);
      cache.scene.fog = new THREE.FogExp2(0x070b13, 0.005);
      cache.hemiLight.intensity = 0.55;
      cache.sunLight.color.setHex(0x93c5fd);
      cache.sunLight.intensity = 0.72;
      cache.lampGlowGroup.visible = true;
    }
  }, [dayPhase, map]);

  // 3) Center camera on trigger
  useEffect(() => {
    if (centerSignal === 0) return;
    cameraCtrlRef.current.targetX = activePosRef.current.x + 0.5;
    cameraCtrlRef.current.targetY = activePosRef.current.z * FLOOR_H;
    cameraCtrlRef.current.targetZ = activePosRef.current.y + 0.5;
    syncCameraTransform();
  }, [centerSignal]);

  // 3b) Auto-track camera elevation when active controlled unit changes height layer (e.g. L0 <-> L-1)
  const trackedZ =
    activeControlActor === "SWARM" && ownSpySwarm
      ? ownSpySwarm.pos.z
      : activeControlActor === "SERVANT" && ownServant
        ? ownServant.pos.z
        : activeUnit.pos.z;
  useEffect(() => {
    cameraCtrlRef.current.targetY = trackedZ * FLOOR_H;
    syncCameraTransform();
  }, [trackedZ]);

  // 4) Fog of War, Building Cutaway & HD-2D Standees
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;

    const unitPos = activeUnit.pos;
    const controlledPos =
      activeControlActor === "SWARM" && ownSpySwarm
        ? ownSpySwarm.pos
        : activeControlActor === "SERVANT" && ownServant
          ? ownServant.pos
          : activeUnit.pos;
    const activeBuilding = getBuildingAt(map, controlledPos.x, controlledPos.y);
    const activeSmokeKeys = computeSmokeBlockedTileKeys(smokeClouds);

    let visibleTiles: Set<string> | null = null;
    if (fogEnabled || showLosOverlay) {
      visibleTiles = computeVisibleTiles(
        map,
        unitPos,
        undefined,
        activeSmokeKeys,
        extraVisionRadius,
      );
      if (ownServant) {
        for (const k of computeVisibleTiles(
          map,
          ownServant.pos,
          undefined,
          activeSmokeKeys,
          extraVisionRadius,
        )) {
          visibleTiles.add(k);
        }
      }
      if (domainVisionOrigin) {
        for (const k of computeVisibleTiles(
          map,
          domainVisionOrigin,
          undefined,
          activeSmokeKeys,
          Math.max(3, extraVisionRadius),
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
            if (hasLineOfSight(map, ownSpySwarm.pos, pt, undefined, activeSmokeKeys, 0).visible) {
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

    const applyCutawayAndDoors = () => {
      const yaw = cameraCtrlRef.current.yaw;
      const camDirX = Math.sin(yaw);
      const camDirZ = Math.cos(yaw);
      const frontFaces: Record<WallFace, boolean> = {
        east: camDirX > 0.15,
        west: camDirX < -0.15,
        south: camDirZ > 0.15,
        north: camDirZ < -0.15,
      };

      // Slice per-layer terrain (fixes 2F floor slab & floating cyan stairs on L0, and isolates Layer -1!)
      const viewLayer: HeightLayer =
        targetingPreviewRef.current?.targetLayer === 2 ? 2 : controlledPos.z;
      const isUnderground = viewLayer === -1;
      cache.waterMesh.visible = !isUnderground;
      cache.streetPropGroup.visible = !isUnderground;
      cache.leylineGroup.visible = !isUnderground;
      cache.lampGlowGroup.visible = !isUnderground && dayPhase === "NIGHT";
      cache.layerTerrainGroups[-1].visible = isUnderground;
      cache.undergroundWallsGroup.visible = isUnderground;
      cache.undergroundPropGroup.visible = isUnderground;
      cache.layerTerrainGroups[0].visible = !isUnderground;
      cache.layerTerrainGroups[1].visible = !isUnderground && (viewLayer >= 1 || xRayBuildings);
      cache.layerTerrainGroups[2].visible = !isUnderground && viewLayer === 2;

      if (isUnderground) {
        for (const tag of cache.undergroundWallTags) {
          tag.obj.visible = !tag.faces.some((f) => frontFaces[f]);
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
          bg.l1Group.visible = false;
          bg.l1CeilingCap.visible = false;
          bg.l2RoofGroup.visible = false;
        } else if (viewLayer === 0) {
          bg.l0Walls.visible = true;
          bg.l1Group.visible = false;
          bg.l1CeilingCap.visible = false;
          bg.l2RoofGroup.visible = false;

          const revealInterior = xRayBuildings || isInside || hasOpenDoor;
          bg.l0Interior.visible = revealInterior;
          bg.l0CeilingCap.visible = !revealInterior;

          if (revealInterior) {
            setTranslucent(bg.wallMat, false);
            setTranslucent(bg.capMat, false);
            for (const tag of bg.l0WallTags) {
              tag.obj.visible = !tag.faces.some((f) => frontFaces[f]);
            }
          } else {
            // Closed building: keep all walls + cap together, ghost-fade if occluding player in alley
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
          bg.l2RoofGroup.visible = false;
          bg.l0CeilingCap.visible = false;
          bg.l0Interior.visible = true;

          const revealL1 = xRayBuildings || isInside;
          bg.l1CeilingCap.visible = b.hasSecondFloor && !revealL1;

          const cutL0 = xRayBuildings || isInside;
          for (const tag of bg.l0WallTags) {
            tag.obj.visible = !cutL0 || !tag.faces.some((f) => frontFaces[f]);
          }
          const cutL1 = xRayBuildings || isInside || (nearBuilding && onCameraSide);
          for (const tag of bg.l1WallTags) {
            tag.obj.visible = !cutL1 || !tag.faces.some((f) => frontFaces[f]);
          }
        } else {
          bg.l0Walls.visible = true;
          setTranslucent(bg.wallMat, false);
          setTranslucent(bg.capMat, false);
          bg.l1Group.visible = true;
          bg.l2RoofGroup.visible = !xRayBuildings;
          bg.l0CeilingCap.visible = false;
          bg.l1CeilingCap.visible = false;
          bg.l0Interior.visible = xRayBuildings;
          for (const tag of bg.l0WallTags) {
            tag.obj.visible = !xRayBuildings || !tag.faces.some((f) => frontFaces[f]);
          }
          for (const tag of bg.l1WallTags) {
            tag.obj.visible = !xRayBuildings || !tag.faces.some((f) => frontFaces[f]);
          }
        }
      }
    };

    cutawayFnRef.current = applyCutawayAndDoors;
    applyCutawayAndDoors();

    // Rebuild Standees
    cache.standeeGroup.clear();
    cache.standeeHitTargets = [];

    const addStandee = (
      pos: GridCoord,
      tex: THREE.CanvasTexture,
      meta: { kind: "SELF_MASTER" | "SELF_SERVANT" | "ENEMY_SERVANT" | "CIVILIAN"; entityId: string | null },
    ) => {
      if ((pos.z === -1) !== (controlledPos.z === -1)) return;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 }),
      );
      sprite.scale.set(1.55, 1.55, 1);
      sprite.position.set(pos.x + 0.5, pos.z * FLOOR_H + 0.78, pos.y + 0.5);
      sprite.userData = { ...meta, pos };
      cache.standeeGroup.add(sprite);
      cache.standeeHitTargets.push(sprite);
    };

    const addMasterUnit = (u: MapUnitRenderInfo, isSelf: boolean) => {
      const app: CivilianAppearance = getCivilianAppearance(u.appearanceId ?? "civ_01");
      addStandee(
        u.pos,
        createStandeeTexture({
          topLabel: u.hideLabel ? undefined : u.label,
          topColor: isSelf ? "#fef08a" : u.highlightedMasterName ? "#f59e0b" : "#cbd5e1",
          bodyHex: u.bodyColor,
          ringHex: u.ringColor,
          jacketHex: app.coatColor,
          hairHex: app.hairColor,
          hatHex: app.hatStyle !== "none" ? app.trimColor : null,
          sprinted: u.sprintedLastTurn,
          hp: u.hp,
          hpMax: u.hpMax,
          shield: u.shield,
        }),
        { kind: isSelf ? "SELF_MASTER" : "CIVILIAN", entityId: null },
      );
    };

    addMasterUnit(activeUnit, true);
    for (const other of otherUnits) {
      addMasterUnit(other, false);
    }

    if (ownServant) {
      addStandee(
        ownServant.pos,
        createStandeeTexture({
          topLabel: `${ownServant.trueName} (Yours)`,
          topColor: "#67e8f9",
          bodyHex: SERVANT_CLASS_COLOR[ownServant.servantClass],
          ringHex: 0x38bdf8,
          badgeText: SERVANT_CLASS_SHORT[ownServant.servantClass],
          hp: ownServant.hp,
          hpMax: ownServant.hpMax,
          shield: ownServant.shield,
        }),
        { kind: "SELF_SERVANT", entityId: null },
      );
    }

    for (const civ of visibleCivilians) {
      const app = getCivilianAppearance(civ.appearanceId);
      addStandee(
        civ.pos,
        createStandeeTexture({
          topLabel: civ.highlightedMasterName
            ? civ.highlightedMasterName
            : civ.plagueRevealed
              ? "REVEALED (PLAGUE)"
              : civ.sensorDetected
                ? "MAGE DETECTED"
                : civ.sprintedLastTurn
                  ? "Sprinter"
                  : "NPC",
          topColor: civ.highlightedMasterName
            ? "#f59e0b"
            : civ.plagueRevealed
              ? "#4ade80"
              : civ.sensorDetected
                ? "#22d3ee"
                : civ.sprintedLastTurn
                  ? "#fbbf24"
                  : "#94a3b8",
          bodyHex: app.coatColor,
          ringHex: civ.highlightedMasterName
            ? 0xf59e0b
            : civ.plagueRevealed
              ? 0x4ade80
              : civ.sensorDetected
                ? 0x22d3ee
                : civ.sprintedLastTurn
                  ? 0xfbbf24
                  : 0x64748b,
          jacketHex: app.coatColor,
          hairHex: app.hairColor,
          hatHex: app.hatStyle !== "none" ? app.trimColor : null,
          sprinted: civ.sprintedLastTurn,
          hp: civ.hp,
          hpMax: civ.hpMax,
          shield: civ.shield,
        }),
        { kind: "CIVILIAN", entityId: civ.publicEntityId },
      );
    }

    for (const srv of visibleServants) {
      const visualState: ServantVisualState = srv.visualState;
      const color =
        visualState === "HIDDEN"
          ? 0x334155
          : srv.servantClass
            ? SERVANT_CLASS_COLOR[srv.servantClass]
            : 0x64748b;
      addStandee(
        srv.pos,
        createStandeeTexture({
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
          bodyHex: color,
          ringHex: srv.plagueRevealed
            ? 0x4ade80
            : srv.sensorDetected
              ? 0x22d3ee
              : visualState === "REVEALED"
                ? 0xfacc15
                : 0xef4444,
          badgeText: srv.servantClass ? SERVANT_CLASS_SHORT[srv.servantClass] : "?",
          hp: srv.hp,
          hpMax: srv.hpMax,
          shield: srv.shield,
        }),
        { kind: "ENEMY_SERVANT", entityId: srv.publicServantId },
      );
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
  }, [
    map,
    activeUnit,
    otherUnits,
    ownServant,
    visibleCivilians,
    visibleServants,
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
  ]);

  // 5) District & Leyline Debug Overlay (Hexagonal Borders) + Shop NPC Traffic Overlay
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    cache.districtOverlayGroup.clear();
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

  // 5b) Public Transit Routes Overlay (Subway L-1, Bus Loop, Ferry)
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const tg = cache.transitOverlayGroup;
    tg.clear();
    if (!showTransitRoutes || !map.transitRoutes || !map.transitStations) return;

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
  }, [map, showTransitRoutes]);

  // 6) XCOM-Style Clean Reachable Movement Perimeter, Paths, ZoC & Targeting Overlays
  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    const g = cache.overlayGroup;
    g.clear();

    const origin =
      activeControlActor === "SWARM" && ownSpySwarm
        ? ownSpySwarm.pos
        : activeControlActor === "SERVANT" && ownServant
          ? ownServant.pos
          : activeUnit.pos;

    // Active Control Halo
    if (wegoActive) {
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 24),
        new THREE.MeshBasicMaterial({
          color: activeControlActor === "SERVANT" && ownServant ? 0x22d3ee : 0xfacc15,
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

    // ZoC tiles
    for (const zt of zocTiles) {
      if (zt.z !== origin.z) continue;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, 0.92),
        new THREE.MeshBasicMaterial({
          color: 0xe11d48,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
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

    // Search Footprints (Nighttime LOS colored directional tracks per player)
    if (visibleFootprints.length > 0) {
      const fpByTile = new Map<string, VisibleFootprintMark[]>();
      for (const fp of visibleFootprints) {
        if (fp.pos.z !== origin.z) continue;
        const k = tileKey(fp.pos.x, fp.pos.y, fp.pos.z);
        const list = fpByTile.get(k) ?? [];
        list.push(fp);
        fpByTile.set(k, list);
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
          const colNum = Number.parseInt(fp.colorHex.replace("#", ""), 16) || 0x38bdf8;
          const grp = new THREE.Group();
          grp.position.set(cx, yPos, cz);
          grp.rotation.y = yaw;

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
    }

    // Bounded Fields (Own + Revealed >= 70%): 10-tile walkable perimeter, door seals & HP label
    for (const bf of visibleBoundedFields) {
      const b = map.buildings.find((bld) => bld.id === bf.buildingId);
      if (!b) continue;
      const accent = bf.isOwn ? 0x22d3ee : bf.breachedBySelf ? 0xfacc15 : 0xc084fc;
      const accentHex = bf.isOwn ? "#67e8f9" : bf.breachedBySelf ? "#fde047" : "#e9d5ff";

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

    // Tether Radius
    if (showTetherRadius && ownServant) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(tetherRange - 0.18, tetherRange, 48),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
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
                if (!isValidArtoriaLeapTarget(map, tOrigin, { x, y, z })) continue;
              } else {
                if (z !== tOrigin.z && !isTileWalkable(map, x, y, z)) continue;
                if (Math.hypot(x - tOrigin.x, y - tOrigin.y) > targetingPreview.range + 0.5) continue;
                const cand = { x, y, z };
                const inLos = hasLineOfSight(map, tOrigin, cand, blockedDoorsSet).visible;
                const onRevealedBase =
                  z === 0 && revealedEnemyBuildings.some((b) => isPosOnBuildingFootprint(b, cand));
                if (!inLos && !onRevealedBase) continue;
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
    hg.clear();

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

    if (!hoverTile) return;
    const { x, y } = hoverTile;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return;
    const hoverZ = hoverTile.z ?? targetingPreview?.targetLayer ?? interactionOrigin.z;

    if (targetingPreview) {
      const tOrigin = targetingPreview.actorPos;
      const blockedDoorsSet = new Set(sealedDoorTiles.map((d) => tileKey(d.x, d.y, d.z)));
      const revealedEnemyBuildings = visibleBoundedFields
        .filter((bf) => !bf.isOwn && bf.status === "ACTIVE")
        .map((bf) => map.buildings.find((bld) => bld.id === bf.buildingId))
        .filter((b): b is BuildingDefinition => Boolean(b));
      const hoverCoord: GridCoord = { x, y, z: hoverZ };
      const hoverInLos =
        hasLineOfSight(map, tOrigin, hoverCoord, blockedDoorsSet).visible ||
        (hoverZ === 0 && revealedEnemyBuildings.some((b) => isPosOnBuildingFootprint(b, hoverCoord)));
      const dist = Math.hypot(x - tOrigin.x, y - tOrigin.y);
      const valid =
        targetingPreview.targetLayer !== undefined
          ? isValidArtoriaLeapTarget(map, tOrigin, {
              x,
              y,
              z: targetingPreview.targetLayer,
            })
          : dist <= targetingPreview.range + 0.5 && hoverInLos;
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
              if (hasLineOfSight(map, tOrigin, splashCoord, blockedDoorsSet).visible) {
                tilesToMark.push({ x: x + ox, y: y + oy });
              }
            }
          }
        }
      }
      for (const pt of tilesToMark) {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.95),
          new THREE.MeshBasicMaterial({
            color: valid ? 0xfacc15 : 0xef4444,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
          }),
        );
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
    visibleBoundedFields,
  ]);

  // 8) Keyboard Movement (camera-yaw-aware WASD) + [ / ] Camera Rotation + [E] Stairs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (e.key === "[" || e.key === "]") {
        e.preventDefault();
        cameraCtrlRef.current.yaw += e.key === "[" ? -Math.PI / 8 : Math.PI / 8;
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
      const yaw = cameraCtrlRef.current.yaw;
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

    const rect = host.getBoundingClientRect();
    const ndc = new THREE.Vector2(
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
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -z * FLOOR_H);
      const pt = new THREE.Vector3();
      if (!raycasterRef.current.ray.intersectPlane(plane, pt)) return null;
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
        mode: e.shiftKey ? "ROTATE" : "PAN",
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
        (standeeHit.kind === "ENEMY_SERVANT" || standeeHit.kind === "CIVILIAN") &&
        standeeHit.pos
      ) {
        onCombatTargetClickRef.current(standeeHit.pos, standeeHit.entityId);
        return;
      }
      if (tile) {
        onCombatTargetClickRef.current(tile, null);
      }
      return;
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
      const panScale = c.distance * 0.0014;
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

    const { standeeHit, tile } = raycastWorld(e.clientX, e.clientY);
    if (
      targetingPreviewRef.current &&
      !targetingPreviewRef.current.isSelfClick &&
      standeeHit &&
      (standeeHit.kind === "ENEMY_SERVANT" || standeeHit.kind === "CIVILIAN") &&
      standeeHit.pos
    ) {
      setHoverTargetStandee({
        pos: standeeHit.pos,
        isServant: standeeHit.kind === "ENEMY_SERVANT",
      });
      setHoverTile(standeeHit.pos);
    } else {
      setHoverTargetStandee(null);
      setHoverTile(tile);
    }
    setHoverRevealedUnit(null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.mode) {
      dragRef.current.mode = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const c = cameraCtrlRef.current;
    const factor = e.deltaY > 0 ? 1.1 : 0.9;
    c.distance = Math.max(14, Math.min(82, c.distance * factor));
    syncCameraTransform();
  };

  const rotateBy = (deltaYaw: number) => {
    cameraCtrlRef.current.yaw += deltaYaw;
    syncCameraTransform();
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070b13]">
      <div
        ref={hostRef}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoverTile(null);
          setHoverTargetStandee(null);
        }}
        onWheel={handleWheel}
        className="h-full w-full cursor-crosshair select-none"
      />
      {/* Quick 3D Camera Rotation Pill */}
      <div className="pointer-events-auto fixed top-14 right-3 z-30 flex items-center gap-1 rounded-lg border border-sky-400/35 bg-[#0d1119]/90 px-2 py-1 text-[11px] font-bold text-sky-200 shadow-lg backdrop-blur">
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
      </div>
    </div>
  );
}
