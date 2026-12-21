import * as THREE from "three";
import type { MapProp, SectorMapData, TransitStationDefinition } from "@hgw/shared";

const FLOOR_H = 2.6;

export interface AnimatedInteractableMarker {
  ringMesh?: THREE.Mesh;
  ringBaseOpacity?: number;
  badgeSprite?: THREE.Sprite;
  badgeBaseY?: number;
  chevronMesh?: THREE.Mesh;
  chevronBaseY?: number;
  spinMesh?: THREE.Object3D;
  spinSpeed?: number;
  phaseOffset: number;
}

export type PropMatGetter = (
  key: string,
  color: number,
  opts?: {
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
  },
) => THREE.Material;

export interface LandmarkTextureCache {
  awningStriped: THREE.CanvasTexture;
  newspaperFront: THREE.CanvasTexture;
  newsSign: THREE.CanvasTexture;
  subwaySign: THREE.CanvasTexture;
  subwayExitSign: THREE.CanvasTexture;
  busSign: THREE.CanvasTexture;
  busRouteMap: THREE.CanvasTexture;
  ferrySign: THREE.CanvasTexture;
  getBadge: (
    cacheKey: string,
    title: string,
    subtitle: string,
    accentHex: string,
    bgRgba?: string,
  ) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvasTex(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createLandmarkTextureCache(): LandmarkTextureCache {
  const allTextures: THREE.CanvasTexture[] = [];
  const badgeCache = new Map<string, THREE.CanvasTexture>();

  const track = (tex: THREE.CanvasTexture): THREE.CanvasTexture => {
    allTextures.push(tex);
    return tex;
  };

  // Striped red/cream awning for Newsstand canopy
  const awningStriped = track(
    makeCanvasTex(256, 128, (ctx, w, h) => {
      const stripes = 8;
      const sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#b91c1c" : "#fef3c7";
        ctx.fillRect(i * sw, 0, sw + 1, h);
      }
      // Subtle scalloped bottom trim shadow
      ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
      ctx.fillRect(0, h - 18, w, 18);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(0, h - 6, w, 6);
    }),
  );

  // Miniature folded newspaper front page ("FUYUKI DAILY")
  const newspaperFront = track(
    makeCanvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = "#f5efe0";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      // Masthead
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(10, 10, w - 20, 20);
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 12px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FUYUKI DAILY", w / 2, 20);
      // Headline bars
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(10, 36, w - 20, 9);
      ctx.fillRect(10, 49, w - 44, 6);
      // Photo block
      ctx.fillStyle = "#475569";
      ctx.fillRect(10, 62, 50, 36);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(14, 66, 42, 20);
      // Text columns
      ctx.fillStyle = "#334155";
      for (let y = 62; y <= 112; y += 8) {
        if (y <= 98) {
          ctx.fillRect(66, y, 52, 4);
        } else {
          ctx.fillRect(10, y, w - 20, 4);
        }
      }
    }),
  );

  // Illuminated Newsstand roof signboard
  const newsSign = track(
    makeCanvasTex(256, 80, (ctx, w, h) => {
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 30px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("NEWS", w / 2, 31);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText("DAILY PRESS", w / 2, 58);
    }),
  );

  // Illuminated Metro totem sign ("M SUBWAY ↓")
  const subwaySign = track(
    makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = "#1e1b4b";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#818cf8";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      // Circle M emblem
      ctx.fillStyle = "#4f46e5";
      ctx.beginPath();
      ctx.arc(54, h / 2, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e0e7ff";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 46px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("M", 54, h / 2 + 2);
      // Text
      ctx.textAlign = "left";
      ctx.fillStyle = "#e0e7ff";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText("SUBWAY", 104, 48);
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 20px sans-serif";
      ctx.fillText("METRO  ↓", 106, 84);
    }),
  );

  // Underground exit-to-street header sign
  const subwayExitSign = track(
    makeCanvasTex(256, 80, (ctx, w, h) => {
      ctx.fillStyle = "#064e3b";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#ecfdf5";
      ctx.font = "bold 30px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("EXIT ↑ STREET", w / 2, h / 2 + 1);
    }),
  );

  // Bus Stop signpost head
  const busSign = track(
    makeCanvasTex(192, 192, (ctx, w, h) => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(w / 2, 74, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 46px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("BUS", w / 2, 76);
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText("STOP", w / 2, 162);
    }),
  );

  // Bus shelter illuminated route-map poster
  const busRouteMap = track(
    makeCanvasTex(256, 160, (ctx, w, h) => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("FUYUKI BUS LOOP", w / 2, 26);
      // Stylized circular route loop
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(w / 2, 92, 82, 40, 0, 0, Math.PI * 2);
      ctx.stroke();
      const stopAngles = [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4];
      for (const a of stopAngles) {
        const sx = w / 2 + Math.cos(a) * 82;
        const sy = 92 + Math.sin(a) * 40;
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("DAYTIME 06:00 - 18:00", w / 2, 145);
    }),
  );

  // Ferry dock illuminated pier sign
  const ferrySign = track(
    makeCanvasTex(256, 96, (ctx, w, h) => {
      ctx.fillStyle = "#083344";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#ecfeff";
      ctx.font = "bold 32px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FERRY PIER", w / 2, 38);
      ctx.fillStyle = "#67e8f9";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText("COASTAL TRANSIT", w / 2, 70);
    }),
  );

  const getBadge = (
    cacheKey: string,
    title: string,
    subtitle: string,
    accentHex: string,
    bgRgba = "rgba(9, 13, 22, 0.9)",
  ): THREE.CanvasTexture => {
    const existing = badgeCache.get(cacheKey);
    if (existing) return existing;
    const tex = track(
      makeCanvasTex(512, 128, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const padX = 24;
        const padY = 14;
        const pillW = w - padX * 2;
        const pillH = h - padY * 2;
        ctx.fillStyle = bgRgba;
        ctx.beginPath();
        ctx.roundRect(padX, padY, pillW, pillH, 22);
        ctx.fill();
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 34px sans-serif";
        ctx.fillText(title, w / 2, 48);
        ctx.fillStyle = accentHex;
        ctx.font = "bold 22px sans-serif";
        ctx.fillText(subtitle, w / 2, 86);
      }),
    );
    badgeCache.set(cacheKey, tex);
    return tex;
  };

  return {
    awningStriped,
    newspaperFront,
    newsSign,
    subwaySign,
    subwayExitSign,
    busSign,
    busRouteMap,
    ferrySign,
    getBadge,
    dispose: () => {
      for (const tex of allTextures) {
        tex.dispose();
      }
      badgeCache.clear();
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

interface IndicatorOpts {
  ringColorHex: number;
  ringInner?: number;
  ringOuter?: number;
  ringOpacity?: number;
  includeDisc?: boolean;
  discOpacity?: number;
  badgeKey: string;
  badgeTitle: string;
  badgeSubtitle: string;
  badgeAccentHex: string;
  badgeY: number;
  badgeScaleX?: number;
  badgeScaleY?: number;
  chevron?: {
    direction: "DOWN" | "UP";
    colorHex: number;
    y: number;
  };
  phaseSeed?: number;
}

function addInteractableIndicator(
  parent: THREE.Group,
  x: number,
  baseY: number,
  z: number,
  opts: IndicatorOpts,
  texCache: LandmarkTextureCache,
  animatedOut: AnimatedInteractableMarker[],
): void {
  const innerR = opts.ringInner ?? 0.56;
  const outerR = opts.ringOuter ?? 0.72;
  const baseOpacity = opts.ringOpacity ?? 0.82;

  if (opts.includeDisc !== false) {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(innerR, 28),
      new THREE.MeshBasicMaterial({
        color: opts.ringColorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: opts.discOpacity ?? 0.14,
        depthWrite: false,
      }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, baseY + 0.04, z);
    parent.add(disc);
  }

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(innerR, outerR, 32),
    new THREE.MeshBasicMaterial({
      color: opts.ringColorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.set(x, baseY + 0.048, z);
  parent.add(ringMesh);

  let chevronMesh: THREE.Mesh | undefined;
  let chevronBaseY: number | undefined;
  if (opts.chevron) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 0.36, 4),
      new THREE.MeshBasicMaterial({
        color: opts.chevron.colorHex,
        transparent: true,
        opacity: 0.92,
      }),
    );
    cone.rotation.x = opts.chevron.direction === "DOWN" ? Math.PI : 0;
    cone.rotation.y = Math.PI / 4;
    chevronBaseY = baseY + opts.chevron.y;
    cone.position.set(x, chevronBaseY, z);
    parent.add(cone);
    chevronMesh = cone;
  }

  const badgeTex = texCache.getBadge(
    opts.badgeKey,
    opts.badgeTitle,
    opts.badgeSubtitle,
    opts.badgeAccentHex,
  );
  const badgeSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthTest: false,
    }),
  );
  const badgeBaseY = baseY + opts.badgeY;
  badgeSprite.position.set(x, badgeBaseY, z);
  badgeSprite.scale.set(opts.badgeScaleX ?? 2.6, opts.badgeScaleY ?? 0.65, 1);
  badgeSprite.renderOrder = 10;
  parent.add(badgeSprite);

  animatedOut.push({
    ringMesh,
    ringBaseOpacity: baseOpacity,
    badgeSprite,
    badgeBaseY,
    chevronMesh,
    chevronBaseY,
    phaseOffset: opts.phaseSeed ?? (x * 0.73 + z * 0.41),
  });
}

/**
 * Upgraded 3D Newspaper Stand (kiosk booth, striped awning, warm window glow,
 * folded "FUYUKI DAILY" newspaper stacks, magazine pocket, and roof "NEWS" sign).
 */
export function buildNewsstand3D(
  parent: THREE.Group,
  px: number,
  py: number,
  pz: number,
  mat: PropMatGetter,
  texCache: LandmarkTextureCache,
  animatedOut: AnimatedInteractableMarker[],
): void {
  const g = new THREE.Group();
  g.position.set(px, py, pz);

  // Kiosk base cabinet + cream stone counter lip
  addBox(g, 0.96, 0.58, 0.72, 0, 0.29, -0.02, mat("newsCabinet", 0x1e293b));
  addBox(g, 1.04, 0.08, 0.80, 0, 0.61, 0.0, mat("newsCounter", 0xe7e5e4));

  // Back & side kiosk enclosure walls
  addBox(g, 0.94, 0.74, 0.10, 0, 1.02, -0.32, mat("newsBackWall", 0x334155));
  addBox(g, 0.10, 0.74, 0.64, -0.42, 1.02, -0.05, mat("newsSideWall", 0x334155));
  addBox(g, 0.10, 0.74, 0.64, 0.42, 1.02, -0.05, mat("newsSideWall", 0x334155));

  // Warm illuminated interior service window
  addBox(
    g,
    0.72,
    0.62,
    0.05,
    0,
    1.0,
    -0.25,
    mat("newsInteriorGlow", 0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.72 }),
    false,
  );

  // Two thin dark-iron corner posts supporting the awning
  addBox(g, 0.06, 0.72, 0.06, -0.44, 1.0, 0.34, mat("newsPost", 0x0f172a));
  addBox(g, 0.06, 0.72, 0.06, 0.44, 1.0, 0.34, mat("newsPost", 0x0f172a));

  // Slanted red & cream striped awning canopy
  const awningMat = new THREE.MeshStandardMaterial({
    map: texCache.awningStriped,
    roughness: 0.65,
    metalness: 0.05,
  });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 0.98), awningMat);
  awning.position.set(0, 1.42, 0.06);
  awning.rotation.x = 0.22;
  awning.castShadow = true;
  awning.receiveShadow = true;
  g.add(awning);

  // Front slanted newspaper rack + 4 miniature "FUYUKI DAILY" folded stacks
  const paperMat = new THREE.MeshStandardMaterial({
    map: texCache.newspaperFront,
    roughness: 0.85,
  });
  const rack = addBox(g, 0.92, 0.06, 0.26, 0, 0.56, 0.40, mat("newsRack", 0x78350f));
  rack.rotation.x = 0.55;
  for (let i = 0; i < 4; i++) {
    const pxStack = -0.32 + i * 0.215;
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.22), paperMat);
    stack.position.set(pxStack, 0.61, 0.41);
    stack.rotation.x = 0.55;
    g.add(stack);
  }

  // Colorful magazine spines on side rack
  const magColors = [0xef4444, 0x3b82f6, 0x10b981];
  for (let i = 0; i < magColors.length; i++) {
    addBox(g, 0.05, 0.24, 0.18, 0.51, 0.76, -0.14 + i * 0.20, mat(`mag_${i}`, magColors[i]), false);
  }

  // Tied newspaper bundle on the left side
  const bundle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.28), paperMat);
  bundle.position.set(-0.56, 0.11, 0.22);
  g.add(bundle);
  addBox(g, 0.26, 0.03, 0.04, -0.56, 0.13, 0.22, mat("bundleTwine", 0x92400e), false);

  // Illuminated "NEWS · DAILY PRESS" roof signboard
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: texCache.newsSign,
    emissive: 0xf59e0b,
    emissiveMap: texCache.newsSign,
    emissiveIntensity: 0.65,
    roughness: 0.45,
  });
  const signSideMat = mat("newsSignFrame", 0x1c1917);
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.30, 0.10), [
    signSideMat,
    signSideMat,
    signSideMat,
    signSideMat,
    signFaceMat,
    signFaceMat,
  ]);
  signMesh.position.set(0, 1.72, 0.04);
  signMesh.castShadow = true;
  g.add(signMesh);

  parent.add(g);

  addInteractableIndicator(
    parent,
    px,
    py,
    pz,
    {
      ringColorHex: 0xf59e0b,
      ringInner: 0.68,
      ringOuter: 0.84,
      ringOpacity: 0.82,
      discOpacity: 0.12,
      badgeKey: "newsstand_interact",
      badgeTitle: "NEWSSTAND",
      badgeSubtitle: "Press [E] to Read",
      badgeAccentHex: "#fbbf24",
      badgeY: 2.48,
      badgeScaleX: 2.45,
      badgeScaleY: 0.62,
    },
    texCache,
    animatedOut,
  );
}

/**
 * Upgraded 3D Subway Street Entrance (recessed stairwell pit with 5 concrete steps,
 * translucent blue glass canopy with steel ribs, chrome handrails, illuminated Metro
 * pylon sign, animated downward chevron, and pulsing floor ring + badge).
 */
export function buildSubwayEntrance3D(
  parent: THREE.Group,
  px: number,
  py: number,
  pz: number,
  mat: PropMatGetter,
  texCache: LandmarkTextureCache,
  animatedOut: AnimatedInteractableMarker[],
): void {
  const g = new THREE.Group();
  g.position.set(px, py, pz);

  // Dark recessed stairwell opening on the ground
  addBox(g, 0.98, 0.04, 1.24, 0, 0.02, 0, mat("subPitDark", 0x020617), false);

  // Subtle cyan/indigo glow rising from Layer -1 inside the opening
  addBox(
    g,
    0.84,
    0.03,
    0.42,
    0,
    0.035,
    -0.36,
    mat("subUnderGlow", 0x6366f1, {
      emissive: 0x4f46e5,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.72,
    }),
    false,
  );

  // 5 concrete stepping stair treads visually descending northward into Layer -1
  for (let i = 0; i < 5; i++) {
    const stepZ = 0.44 - i * 0.21;
    const stepH = 0.22 - i * 0.04;
    addBox(g, 0.82, Math.max(0.03, stepH), 0.19, 0, Math.max(0.015, stepH / 2), stepZ, mat("subStep", 0x64748b), false);
    // Thin yellow safety nosing on each step edge
    addBox(g, 0.82, 0.02, 0.03, 0, Math.max(0.03, stepH) + 0.005, stepZ + 0.08, mat("subTactile", 0xfacc15), false);
  }

  // Yellow tactile warning strip at top entrance threshold
  addBox(g, 1.04, 0.03, 0.14, 0, 0.025, 0.66, mat("subTactile", 0xfacc15), false);

  // Low concrete curb walls & chrome U-shaped guardrails on left/right sides
  const railMat = mat("subChrome", 0xcbd5e1);
  addBox(g, 0.10, 0.42, 1.24, -0.49, 0.21, 0, mat("subCurb", 0x334155));
  addBox(g, 0.10, 0.42, 1.24, 0.49, 0.21, 0, mat("subCurb", 0x334155));
  addBox(g, 0.06, 0.06, 1.22, -0.49, 0.86, 0, railMat);
  addBox(g, 0.06, 0.06, 1.22, 0.49, 0.86, 0, railMat);
  addBox(g, 0.06, 0.46, 0.06, -0.49, 0.63, 0.54, railMat);
  addBox(g, 0.06, 0.46, 0.06, 0.49, 0.63, 0.54, railMat);
  addBox(g, 0.06, 0.46, 0.06, -0.49, 0.63, -0.54, railMat);
  addBox(g, 0.06, 0.46, 0.06, 0.49, 0.63, -0.54, railMat);

  // Slanted translucent blue glass canopy + 3 dark-steel arch ribs
  const canopyMat = mat("subGlassCanopy", 0x38bdf8, {
    emissive: 0x3730a3,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.48,
  });
  const glassCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.38), canopyMat);
  glassCanopy.position.set(0, 1.62, -0.05);
  glassCanopy.rotation.x = -0.18;
  g.add(glassCanopy);

  for (const rz of [-0.52, 0, 0.48]) {
    addBox(g, 0.07, 1.22, 0.07, -0.52, 1.0, rz, mat("subSteel", 0x1e293b));
    addBox(g, 0.07, 1.22, 0.07, 0.52, 1.0, rz, mat("subSteel", 0x1e293b));
    addBox(g, 1.14, 0.08, 0.08, 0, 1.62 - rz * 0.18, rz, mat("subSteel", 0x334155));
  }

  // Glowing electric-indigo fascia stripe along front of canopy
  addBox(
    g,
    1.20,
    0.12,
    0.08,
    0,
    1.50,
    0.63,
    mat("subFasciaGlow", 0x818cf8, { emissive: 0x4f46e5, emissiveIntensity: 1.15 }),
    false,
  );

  // Tall illuminated Metro Pylon / Totem Sign beside the entrance
  addBox(g, 0.12, 2.28, 0.12, 0.68, 1.14, 0.50, mat("subPylonPole", 0x1e293b));
  const subSignFace = new THREE.MeshStandardMaterial({
    map: texCache.subwaySign,
    emissive: 0x818cf8,
    emissiveMap: texCache.subwaySign,
    emissiveIntensity: 0.72,
    roughness: 0.35,
  });
  const subSignFrame = mat("subSignSide", 0x1e1b4b);
  const totem = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.48, 0.14), [
    subSignFrame,
    subSignFrame,
    subSignFrame,
    subSignFrame,
    subSignFace,
    subSignFace,
  ]);
  totem.position.set(0.68, 2.34, 0.50);
  totem.castShadow = true;
  g.add(totem);

  parent.add(g);

  addInteractableIndicator(
    parent,
    px,
    py,
    pz,
    {
      ringColorHex: 0x818cf8,
      ringInner: 0.72,
      ringOuter: 0.90,
      ringOpacity: 0.88,
      discOpacity: 0.14,
      badgeKey: "subway_entrance_interact",
      badgeTitle: "SUBWAY ↓",
      badgeSubtitle: "Press [E] · Layer -1",
      badgeAccentHex: "#a5b4fc",
      badgeY: 3.12,
      badgeScaleX: 2.55,
      badgeScaleY: 0.64,
      chevron: {
        direction: "DOWN",
        colorHex: 0x38bdf8,
        y: 2.15,
      },
    },
    texCache,
    animatedOut,
  );
}

/**
 * Builds the Layer -1 Subway Train, metallic tracks, yellow tactile safety line,
 * glowing boarding zone badge, and underground Exit-to-Street portal.
 */
export function buildSubwayStationTrain3D(
  parent: THREE.Group,
  station: TransitStationDefinition,
  map: SectorMapData,
  mat: PropMatGetter,
  texCache: LandmarkTextureCache,
  animatedOut: AnimatedInteractableMarker[],
): void {
  const baseY = -FLOOR_H;
  const cx = station.pos.x + 0.5;
  const stZ = station.pos.y + 0.5;

  // Locate the exact RAIL_TRACK rows dynamically south of station.pos
  const underGrid = map.undergroundLayer;
  let trackStartY = station.pos.y + 2;
  let trackEndY = trackStartY + 1;
  if (underGrid) {
    let found = false;
    for (let dy = 1; dy <= 4; dy++) {
      const ty = station.pos.y + dy;
      if (underGrid[ty]?.[station.pos.x] === "RAIL_TRACK") {
        if (!found) {
          trackStartY = ty;
          found = true;
        }
        trackEndY = ty;
      }
    }
  }
  const trackCenterZ = (trackStartY + trackEndY) / 2 + 0.5;
  const platformEdgeZ = trackStartY + 0.06;

  // Metallic rail ties & twin steel rails spanning the station bay
  const tieMat = mat("railTie", 0x3f2e21);
  const railMat = mat("railSteel", 0x94a3b8);
  for (let rx = -3.8; rx <= 3.8; rx += 0.55) {
    addBox(parent, 0.14, 0.06, 1.5, cx + rx, baseY - 0.12, trackCenterZ, tieMat, false);
  }
  addBox(parent, 8.6, 0.08, 0.09, cx, baseY - 0.06, trackCenterZ - 0.44, railMat, false);
  addBox(parent, 8.6, 0.08, 0.09, cx, baseY - 0.06, trackCenterZ + 0.44, railMat, false);

  // Yellow tactile safety line along the platform edge facing the train
  addBox(parent, 7.6, 0.03, 0.16, cx, baseY + 0.01, platformEdgeZ, mat("platTactile", 0xfacc15), false);

  // Stylized Commuter Subway Train Car parked along the tracks
  const trainGroup = new THREE.Group();
  trainGroup.position.set(cx, baseY + 0.06, trackCenterZ);

  const carLen = 6.6;
  const carH = 1.48;
  const carD = 1.32;

  // Undercarriage / bogies
  addBox(trainGroup, carLen - 0.3, 0.22, carD - 0.16, 0, 0.11, 0, mat("trainBogie", 0x0f172a));
  // Main silver-white metallic body
  addBox(trainGroup, carLen, carH, carD, 0, 0.92, 0, mat("trainBody", 0xe2e8f0));
  // Roof fairing + 2 AC pods
  addBox(trainGroup, carLen - 0.12, 0.14, carD - 0.12, 0, 1.72, 0, mat("trainRoof", 0x94a3b8));
  addBox(trainGroup, 1.15, 0.16, 0.72, -1.6, 1.84, 0, mat("trainAc", 0xcbd5e1));
  addBox(trainGroup, 1.15, 0.16, 0.72, 1.6, 1.84, 0, mat("trainAc", 0xcbd5e1));

  // Electric-indigo & cyan racing stripes on both sides
  const indigoStripeMat = mat("trainIndigo", 0x4f46e5, { emissive: 0x3730a3, emissiveIntensity: 0.35 });
  const cyanStripeMat = mat("trainCyan", 0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.4 });
  addBox(trainGroup, carLen + 0.02, 0.22, carD + 0.03, 0, 0.62, 0, indigoStripeMat, false);
  addBox(trainGroup, carLen + 0.03, 0.07, carD + 0.04, 0, 0.77, 0, cyanStripeMat, false);

  // Front & rear sloped cab noses with windshields, headlights & tail lights
  const glassMat = mat("trainGlass", 0x0f172a);
  const headlightMat = mat("trainHeadlight", 0xfef9c3, { emissive: 0xfef08a, emissiveIntensity: 2.0 });
  const tailLightMat = mat("trainTailLight", 0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.8 });

  for (const dir of [-1, 1]) {
    const endX = dir * (carLen / 2 + 0.12);
    addBox(trainGroup, 0.28, 1.32, carD - 0.08, endX, 0.86, 0, mat("trainNose", 0x334155));
    addBox(trainGroup, 0.08, 0.56, carD - 0.26, endX + dir * 0.13, 1.16, 0, glassMat, false);
    addBox(trainGroup, 0.08, 0.16, 0.20, endX + dir * 0.14, 0.46, -0.34, dir > 0 ? headlightMat : tailLightMat, false);
    addBox(trainGroup, 0.08, 0.16, 0.20, endX + dir * 0.14, 0.46, 0.34, dir > 0 ? headlightMat : tailLightMat, false);
  }

  // Warm illuminated passenger windows & 2 open sliding boarding door bays facing platform (-Z)
  const winGlowMat = mat("trainWinGlow", 0xfef3c7, { emissive: 0xfde68a, emissiveIntensity: 0.9 });
  const openDoorGlowMat = mat("trainDoorGlow", 0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 1.1 });

  for (const wx of [-2.55, -0.55, 0.55, 2.55]) {
    addBox(trainGroup, 0.82, 0.46, carD + 0.04, wx, 1.16, 0, winGlowMat, false);
  }
  for (const dx of [-1.55, 1.55]) {
    // Open sliding boarding door frame & glowing threshold facing platform
    addBox(trainGroup, 0.78, 1.18, 0.08, dx, 0.82, -carD / 2 - 0.02, openDoorGlowMat, false);
    addBox(trainGroup, 0.84, 0.10, 0.26, dx, 0.24, -carD / 2 - 0.12, mat("trainStep", 0x38bdf8), false);
    // Floor chevrons pointing from platform toward open door
    const chevron = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.34, 3),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 }),
    );
    chevron.rotation.x = Math.PI / 2;
    chevron.position.set(dx, 0.04, -carD / 2 - 0.52);
    trainGroup.add(chevron);
  }

  parent.add(trainGroup);

  // Pulsing boarding ring & badge on the Subway platform tile
  addInteractableIndicator(
    parent,
    cx,
    baseY,
    stZ,
    {
      ringColorHex: 0x818cf8,
      ringInner: 0.65,
      ringOuter: 0.84,
      ringOpacity: 0.88,
      discOpacity: 0.16,
      badgeKey: `subway_train_${station.id}`,
      badgeTitle: "SUBWAY TRAIN · BOARD",
      badgeSubtitle: `${station.name} (Daytime)`,
      badgeAccentHex: "#a5b4fc",
      badgeY: 2.85,
      badgeScaleX: 3.6,
      badgeScaleY: 0.86,
      phaseSeed: cx * 0.31,
    },
    texCache,
    animatedOut,
  );

  // Underground Exit-to-Street portal right on surfaceEntrancePos (Layer -1)
  if (station.surfaceEntrancePos) {
    const ex = station.surfaceEntrancePos.x + 0.5;
    const ez = station.surfaceEntrancePos.y + 0.5;
    const exitGroup = new THREE.Group();
    exitGroup.position.set(ex, baseY, ez);

    // Ascending steps back to street
    for (let i = 0; i < 4; i++) {
      addBox(exitGroup, 0.78, 0.16 + i * 0.14, 0.22, 0, (0.16 + i * 0.14) / 2, -0.3 + i * 0.2, mat("exitStep", 0x64748b), false);
    }

    // Illuminated emerald "EXIT ↑ STREET" overhead arch frame
    addBox(exitGroup, 0.08, 1.85, 0.08, -0.52, 0.92, 0.0, mat("exitPole", 0x065f46));
    addBox(exitGroup, 0.08, 1.85, 0.08, 0.52, 0.92, 0.0, mat("exitPole", 0x065f46));
    const exitFaceMat = new THREE.MeshStandardMaterial({
      map: texCache.subwayExitSign,
      emissive: 0x34d399,
      emissiveMap: texCache.subwayExitSign,
      emissiveIntensity: 0.78,
      roughness: 0.35,
    });
    const exitSideMat = mat("exitFrame", 0x064e3b);
    const exitSign = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.38, 0.12), [
      exitSideMat,
      exitSideMat,
      exitSideMat,
      exitSideMat,
      exitFaceMat,
      exitFaceMat,
    ]);
    exitSign.position.set(0, 1.98, 0.0);
    exitGroup.add(exitSign);

    parent.add(exitGroup);

    addInteractableIndicator(
      parent,
      ex,
      baseY,
      ez,
      {
        ringColorHex: 0x34d399,
        ringInner: 0.52,
        ringOuter: 0.68,
        ringOpacity: 0.85,
        discOpacity: 0.14,
        badgeKey: `subway_exit_${station.id}`,
        badgeTitle: "EXIT ↑ STREET",
        badgeSubtitle: "Press [E] · Layer 0",
        badgeAccentHex: "#6ee7b7",
        badgeY: 2.55,
        badgeScaleX: 2.45,
        badgeScaleY: 0.62,
        chevron: {
          direction: "UP",
          colorHex: 0x34d399,
          y: 1.48,
        },
        phaseSeed: ex * 0.53 + ez * 0.27,
      },
      texCache,
      animatedOut,
    );
  }
}

/**
 * Finds the best adjacent STREET tile next to a Bus Stop so the shelter faces the road
 * and the stylized city bus parks neatly along the curb without intersecting buildings.
 */
function findAdjacentStreetDir(
  map: SectorMapData | undefined,
  x: number,
  y: number,
): { dx: number; dy: number } | null {
  if (!map) return null;
  const layer0 = map.layers[0];
  const dirs = [
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
  ];
  for (const d of dirs) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    const tile = layer0[ny]?.[nx];
    if (tile === "STREET") {
      return d;
    }
  }
  return null;
}

/**
 * Upgraded 3D Bus Stop (glass transit shelter with route-map lightbox, bench, amber roof trim,
 * classic circular "BUS STOP" signpost, painted amber boarding pad, stylized City Bus parked
 * on the adjacent street lane with headlights & open doors, and pulsing floor ring + badge).
 */
export function buildBusStop3D(
  parent: THREE.Group,
  prop: MapProp,
  map: SectorMapData | undefined,
  mat: PropMatGetter,
  texCache: LandmarkTextureCache,
  animatedOut: AnimatedInteractableMarker[],
): void {
  const px = prop.x + 0.5;
  const py = prop.z * FLOOR_H;
  const pz = prop.y + 0.5;
  const streetDir = findAdjacentStreetDir(map, prop.x, prop.y);
  const facingYaw = streetDir ? Math.atan2(streetDir.dx, streetDir.dy) : 0;

  // Shelter group oriented so +Z faces the street
  const shelter = new THREE.Group();
  shelter.position.set(px, py, pz);
  shelter.rotation.y = facingYaw;

  // Painted amber bus boarding pad on the stop tile
  addBox(shelter, 1.04, 0.03, 1.04, 0, 0.015, 0, mat("busPad", 0x92400e, { transparent: true, opacity: 0.42 }), false);

  // Dark steel shelter columns
  addBox(shelter, 0.08, 1.82, 0.08, -0.52, 0.91, -0.34, mat("busSteel", 0x1e293b));
  addBox(shelter, 0.08, 1.82, 0.08, 0.52, 0.91, -0.34, mat("busSteel", 0x1e293b));
  addBox(shelter, 0.08, 1.72, 0.08, -0.52, 0.86, 0.14, mat("busSteel", 0x334155));
  addBox(shelter, 0.08, 1.72, 0.08, 0.52, 0.86, 0.14, mat("busSteel", 0x334155));

  // Smoked-glass back panel + illuminated route-map lightbox poster
  addBox(
    shelter,
    0.98,
    1.38,
    0.05,
    0,
    0.88,
    -0.34,
    mat("busGlass", 0x93c5fd, { transparent: true, opacity: 0.36 }),
    false,
  );
  const routeMapMat = new THREE.MeshStandardMaterial({
    map: texCache.busRouteMap,
    emissive: 0xf59e0b,
    emissiveMap: texCache.busRouteMap,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const mapPoster = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.50, 0.07), routeMapMat);
  mapPoster.position.set(0, 1.04, -0.31);
  shelter.add(mapPoster);

  // Wooden bench seat inside the shelter
  addBox(shelter, 0.86, 0.08, 0.28, 0, 0.36, -0.14, mat("busBenchWood", 0xb45309));
  addBox(shelter, 0.06, 0.34, 0.22, -0.34, 0.17, -0.14, mat("busSteel", 0x334155));
  addBox(shelter, 0.06, 0.34, 0.22, 0.34, 0.17, -0.14, mat("busSteel", 0x334155));

  // Slanted canopy roof with glowing amber trim strip
  const roof = addBox(
    shelter,
    1.28,
    0.10,
    0.72,
    0,
    1.84,
    -0.08,
    mat("busRoof", 0x1e293b),
  );
  roof.rotation.x = 0.14;
  addBox(
    shelter,
    1.30,
    0.10,
    0.08,
    0,
    1.78,
    0.26,
    mat("busTrimGlow", 0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.95 }),
    false,
  );

  // Tall classic "BUS STOP" signpost beside the shelter
  addBox(shelter, 0.08, 2.20, 0.08, 0.72, 1.10, 0.16, mat("busPole", 0x475569));
  const busSignFace = new THREE.MeshStandardMaterial({
    map: texCache.busSign,
    emissive: 0xf59e0b,
    emissiveMap: texCache.busSign,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const busSignSide = mat("busSignSide", 0x1e293b);
  const headSign = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.08), [
    busSignSide,
    busSignSide,
    busSignSide,
    busSignSide,
    busSignFace,
    busSignFace,
  ]);
  headSign.position.set(0.72, 2.26, 0.16);
  headSign.castShadow = true;
  shelter.add(headSign);

  // Stylized 3D City Bus parked along the adjacent street curb when a STREET tile is present
  if (streetDir) {
    const bus = new THREE.Group();
    bus.position.set(0, 0, 1.05);

    const busLen = 2.15;
    const busH = 1.02;
    const busD = 0.90;

    // 4 dark wheels
    const wheelMat = mat("busWheel", 0x0f172a);
    for (const wx of [-0.66, 0.66]) {
      for (const wz of [-busD / 2 + 0.06, busD / 2 - 0.06]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.18, wz);
        bus.add(wheel);
      }
    }

    // Two-tone amber & cream livery body
    addBox(bus, busLen, 0.48, busD, 0, 0.44, 0, mat("busAmberBody", 0xf59e0b));
    addBox(bus, busLen - 0.04, 0.54, busD - 0.04, 0, 0.94, 0, mat("busCreamTop", 0xfef3c7));
    addBox(bus, busLen - 0.14, 0.08, busD - 0.12, 0, 1.24, 0, mat("busRoofCap", 0xd97706));

    // Side windows (soft glowing interior)
    const busWinMat = mat("busWinGlow", 0xbae6fd, { emissive: 0x38bdf8, emissiveIntensity: 0.42 });
    addBox(bus, busLen - 0.28, 0.34, busD + 0.02, 0, 0.96, 0, busWinMat, false);

    // Open curb-side passenger door facing the shelter (-Z)
    addBox(
      bus,
      0.34,
      0.78,
      0.06,
      0.42,
      0.62,
      -busD / 2 - 0.02,
      mat("busDoorGlow", 0xfef08a, { emissive: 0xfbbf24, emissiveIntensity: 0.8 }),
      false,
    );

    // Front wraparound windshield + amber LED route header + headlights (+X)
    addBox(bus, 0.08, 0.42, busD - 0.14, busLen / 2 + 0.01, 0.92, 0, mat("busWindshield", 0x0f172a), false);
    addBox(
      bus,
      0.08,
      0.12,
      0.48,
      busLen / 2 + 0.02,
      1.18,
      0,
      mat("busLed", 0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
      false,
    );
    const hlMat = mat("busHeadlight", 0xfef9c3, { emissive: 0xfef08a, emissiveIntensity: 1.9 });
    addBox(bus, 0.06, 0.12, 0.16, busLen / 2 + 0.02, 0.36, -0.28, hlMat, false);
    addBox(bus, 0.06, 0.12, 0.16, busLen / 2 + 0.02, 0.36, 0.28, hlMat, false);

    // Red rear taillights (-X)
    const tlMat = mat("busTaillight", 0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.7 });
    addBox(bus, 0.06, 0.12, 0.16, -busLen / 2 - 0.02, 0.38, -0.28, tlMat, false);
    addBox(bus, 0.06, 0.12, 0.16, -busLen / 2 - 0.02, 0.38, 0.28, tlMat, false);

    shelter.add(bus);
  }

  parent.add(shelter);

  addInteractableIndicator(
    parent,
    px,
    py,
    pz,
    {
      ringColorHex: 0xf59e0b,
      ringInner: 0.72,
      ringOuter: 0.90,
      ringOpacity: 0.86,
      discOpacity: 0.14,
      badgeKey: "bus_stop_interact",
      badgeTitle: "BUS STOP · BOARD",
      badgeSubtitle: "Daytime Transit (06–18)",
      badgeAccentHex: "#fbbf24",
      badgeY: 2.86,
      badgeScaleX: 2.85,
      badgeScaleY: 0.70,
    },
    texCache,
    animatedOut,
  );
}

/**
 * Upgraded 3D Ferry Pier Sign (bollard, life preserver ring, illuminated cyan pier arch sign,
 * pulsing cyan ground ring, and floating "FERRY DOCK · BOARD" badge).
 */
export function buildFerryDock3D(
  parent: THREE.Group,
  px: number,
  py: number,
  pz: number,
  mat: PropMatGetter,
  texCache: LandmarkTextureCache,
  animatedOut: AnimatedInteractableMarker[],
): void {
  const g = new THREE.Group();
  g.position.set(px, py, pz);

  // Pier posts + illuminated "FERRY PIER" overhead sign
  addBox(g, 0.10, 1.95, 0.10, -0.46, 0.975, 0, mat("ferryPost", 0x334155));
  addBox(g, 0.10, 1.95, 0.10, 0.46, 0.975, 0, mat("ferryPost", 0x334155));
  const ferryFaceMat = new THREE.MeshStandardMaterial({
    map: texCache.ferrySign,
    emissive: 0x22d3ee,
    emissiveMap: texCache.ferrySign,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const ferrySideMat = mat("ferrySide", 0x083344);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.44, 0.12), [
    ferrySideMat,
    ferrySideMat,
    ferrySideMat,
    ferrySideMat,
    ferryFaceMat,
    ferryFaceMat,
  ]);
  sign.position.set(0, 1.92, 0);
  sign.castShadow = true;
  g.add(sign);

  // Mooring bollard beside the post
  const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.46, 10), mat("ferryBollard", 0x475569));
  bollard.position.set(-0.62, 0.23, 0.24);
  g.add(bollard);

  // Red-and-white life preserver ring mounted on the right post
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.06, 8, 16), mat("lifeRing", 0xef4444));
  ring.position.set(0.46, 1.04, 0.12);
  g.add(ring);

  parent.add(g);

  addInteractableIndicator(
    parent,
    px,
    py,
    pz,
    {
      ringColorHex: 0x22d3ee,
      ringInner: 0.68,
      ringOuter: 0.86,
      ringOpacity: 0.84,
      discOpacity: 0.14,
      badgeKey: "ferry_dock_interact",
      badgeTitle: "FERRY DOCK · BOARD",
      badgeSubtitle: "Daytime Transit (06–18)",
      badgeAccentHex: "#67e8f9",
      badgeY: 2.75,
      badgeScaleX: 2.85,
      badgeScaleY: 0.70,
    },
    texCache,
    animatedOut,
  );
}
