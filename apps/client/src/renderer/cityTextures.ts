import * as THREE from "three";

export type BuildingFacadeStyleKey =
  | "BRICK"
  | "CONCRETE"
  | "COMMERCIAL_TILE"
  | "TIMBER"
  | "INDUSTRIAL";

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export interface CityTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltBumpMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBumpMap: THREE.CanvasTexture;
  parkMap: THREE.CanvasTexture;
  interiorFloorMap: THREE.CanvasTexture;
  facadeTextures: Record<BuildingFacadeStyleKey, FacadeTextureSet>;
  windowGlassMap: THREE.CanvasTexture;
  windowEmissiveMap: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(size = 512): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildAsphaltTextures(allTextures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = createRng(101);
  const { canvas: cCol, ctx: ctx } = createCanvas(size);
  const { canvas: cBmp, ctx: bCtx } = createCanvas(size);

  // Deep charcoal-slate base
  ctx.fillStyle = "#2a303b";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Subtle isotropic asphalt weathering patches (no directional bands)
  for (let i = 0; i < 14; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 28 + rng() * 52;
    const patch = ctx.createRadialGradient(px, py, 2, px, py, pr);
    patch.addColorStop(0, rng() > 0.5 ? "rgba(18, 22, 29, 0.14)" : "rgba(56, 64, 78, 0.1)");
    patch.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = patch;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Micro-grain aggregate speckle & pavement grit
  for (let i = 0; i < 16000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.6 + rng() * 1.5;
    const shade = rng();
    if (shade > 0.62) {
      const v = Math.floor(54 + rng() * 30);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
      bCtx.fillStyle = `rgb(${148 + Math.floor(rng() * 48)},${148 + Math.floor(rng() * 48)},${148 + Math.floor(rng() * 48)})`;
    } else if (shade < 0.3) {
      const v = Math.floor(22 + rng() * 14);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      bCtx.fillStyle = `rgb(${84 + Math.floor(rng() * 32)},${84 + Math.floor(rng() * 32)},${84 + Math.floor(rng() * 32)})`;
    } else {
      const v = Math.floor(38 + rng() * 14);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      bCtx.fillStyle = "#888888";
    }
    ctx.fillRect(x, y, r, r);
    bCtx.fillRect(x, y, r, r);
  }

  // Subtle hairline tar cracks
  ctx.strokeStyle = "rgba(12, 15, 20, 0.32)";
  bCtx.strokeStyle = "#585858";
  ctx.lineWidth = 1.1;
  bCtx.lineWidth = 1.2;
  for (let c = 0; c < 3; c++) {
    let cx = rng() * size;
    let cy = rng() * size;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (rng() - 0.5) * 32;
      cy += (rng() - 0.5) * 32;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  const map = finalizeTexture(cCol, true);
  const bumpMap = finalizeTexture(cBmp, false);
  allTextures.push(map, bumpMap);
  return { map, bumpMap };
}

function buildSidewalkTextures(allTextures: THREE.Texture[]): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = createRng(202);
  const { canvas: cCol, ctx } = createCanvas(size);
  const { canvas: cBmp, ctx: bCtx } = createCanvas(size);

  // Clean 2x2 concrete paving slabs (0.5m x 0.5m per 1m tile) with subtle expansion joints
  ctx.fillStyle = "#8c96a6";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#9c9c9c";
  bCtx.fillRect(0, 0, size, size);

  const slabSize = size / 2;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const sx = c * slabSize;
      const sy = r * slabSize;
      const delta = Math.floor((rng() - 0.5) * 10);
      const rCol = 140 + delta;
      const gCol = 150 + delta;
      const bCol = 166 + delta;
      ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      ctx.fillRect(sx + 2, sy + 2, slabSize - 4, slabSize - 4);

      // Gentle top-left bevel sheen
      ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
      ctx.fillRect(sx + 2, sy + 2, slabSize - 4, 2);
      ctx.fillRect(sx + 2, sy + 2, 2, slabSize - 4);

      const bumpVal = 160 + Math.floor((rng() - 0.5) * 12);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.fillRect(sx + 2, sy + 2, slabSize - 4, slabSize - 4);
    }
  }

  // Crisp subtle 2px hairline expansion joints at 0 and 256 on X & Y
  ctx.fillStyle = "rgba(42, 48, 58, 0.35)";
  ctx.fillRect(0, 0, size, 2);
  ctx.fillRect(0, slabSize - 1, size, 2);
  ctx.fillRect(0, 0, 2, size);
  ctx.fillRect(slabSize - 1, 0, 2, size);

  bCtx.fillStyle = "#6e6e6e";
  bCtx.fillRect(0, 0, size, 2);
  bCtx.fillRect(0, slabSize - 1, size, 2);
  bCtx.fillRect(0, 0, 2, size);
  bCtx.fillRect(slabSize - 1, 0, 2, size);

  // Fine low-contrast concrete stone aggregate speckle
  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? "rgba(240,245,252,0.05)" : "rgba(24,30,38,0.06)";
    ctx.fillRect(x, y, 1.5, 1.5);
    bCtx.fillStyle = light ? "rgba(210,210,210,0.08)" : "rgba(120,120,120,0.08)";
    bCtx.fillRect(x, y, 1.5, 1.5);
  }

  const map = finalizeTexture(cCol, true);
  const bumpMap = finalizeTexture(cBmp, false);
  allTextures.push(map, bumpMap);
  return { map, bumpMap };
}

function buildParkTexture(allTextures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 512;
  const rng = createRng(303);
  const { canvas, ctx } = createCanvas(size);

  ctx.fillStyle = "#1f4e35";
  ctx.fillRect(0, 0, size, size);

  // Dappled moss & soil patches
  for (let i = 0; i < 45; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 24 + rng() * 54;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const isMoss = rng() > 0.45;
    grad.addColorStop(0, isMoss ? "rgba(52, 118, 68, 0.34)" : "rgba(22, 58, 38, 0.36)");
    grad.addColorStop(1, "rgba(31, 78, 53, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Organic grass blades
  for (let i = 0; i < 9000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 4 + rng() * 7;
    const lean = (rng() - 0.5) * 5;
    const g = 88 + Math.floor(rng() * 68);
    const r = 24 + Math.floor(rng() * 34);
    const b = 36 + Math.floor(rng() * 28);
    ctx.strokeStyle = `rgba(${r},${g},${b},0.65)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();
  }

  // Subtle pebbles & tiny clover flecks
  for (let i = 0; i < 320; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 1 + rng() * 1.8;
    ctx.fillStyle = rng() > 0.25 ? "rgba(134, 239, 172, 0.22)" : "rgba(148, 163, 184, 0.32)";
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = finalizeTexture(canvas, true);
  allTextures.push(map);
  return map;
}

function buildInteriorFloorTexture(allTextures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 512;
  const rng = createRng(404);
  const { canvas, ctx } = createCanvas(size);

  // Warm polished terrazzo / hardwood plank grid
  ctx.fillStyle = "#5c4432";
  ctx.fillRect(0, 0, size, size);

  const plankRows = 16;
  const plankCols = 4;
  const pw = size / plankCols;
  const ph = size / plankRows;

  for (let r = 0; r < plankRows; r++) {
    const offset = (r % 2) * (pw * 0.5);
    for (let c = -1; c <= plankCols; c++) {
      const x = c * pw + offset;
      const y = r * ph;
      const warm = Math.floor(rng() * 20);
      ctx.fillStyle = `rgb(${112 + warm},${82 + Math.floor(warm * 0.75)},${56 + Math.floor(warm * 0.5)})`;
      ctx.fillRect(x + 1, y + 1, pw - 2, ph - 2);

      // Fine wood grain lines
      ctx.fillStyle = "rgba(48, 30, 16, 0.16)";
      for (let g = 0; g < 3; g++) {
        const gy = y + 4 + rng() * (ph - 8);
        ctx.fillRect(x + 2, gy, pw - 4, 1);
      }

      // Subtle polished sheen
      ctx.fillStyle = "rgba(255, 236, 209, 0.06)";
      ctx.fillRect(x + 1, y + 1, pw - 2, 2);
    }
  }

  // Subtle terrazzo mineral flecks for rich interior sheen
  for (let i = 0; i < 800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? "rgba(255, 240, 220, 0.07)" : "rgba(38, 24, 14, 0.08)";
    ctx.fillRect(x, y, 2, 1.5);
  }

  const map = finalizeTexture(canvas, true);
  allTextures.push(map);
  return map;
}

function buildBrickFacade(allTextures: THREE.Texture[]): FacadeTextureSet {
  const size = 512;
  const rng = createRng(501);
  const { canvas: cCol, ctx } = createCanvas(size);
  const { canvas: cBmp, ctx: bCtx } = createCanvas(size);

  ctx.fillStyle = "#948b83";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#363636";
  bCtx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const bw = size / cols;
  const bh = size / rows;
  const mortar = 3;

  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + shift;
      const y = r * bh;
      const v = rng();
      const cr = Math.floor(124 + v * 46);
      const cg = Math.floor(58 + v * 26);
      const cb = Math.floor(46 + v * 18);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, bw - mortar, bh - mortar);

      ctx.fillStyle = "rgba(255, 224, 200, 0.09)";
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, bw - mortar, 2);

      const bv = 175 + Math.floor(rng() * 55);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + mortar * 0.5, y + mortar * 0.5, bw - mortar, bh - mortar);
    }
  }

  // Subtle weathering grime streaks
  for (let i = 0; i < 24; i++) {
    const wx = rng() * size;
    const wh = 40 + rng() * 140;
    const grad = ctx.createLinearGradient(wx, 0, wx, wh);
    grad.addColorStop(0, "rgba(20, 16, 14, 0.16)");
    grad.addColorStop(1, "rgba(20, 16, 14, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(wx, 0, 6 + rng() * 12, wh);
  }

  const map = finalizeTexture(cCol, true);
  const bumpMap = finalizeTexture(cBmp, false);
  allTextures.push(map, bumpMap);
  return { map, bumpMap };
}

function buildConcreteFacade(allTextures: THREE.Texture[]): FacadeTextureSet {
  const size = 512;
  const rng = createRng(502);
  const { canvas: cCol, ctx } = createCanvas(size);
  const { canvas: cBmp, ctx: bCtx } = createCanvas(size);

  ctx.fillStyle = "#8a929c";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#969696";
  bCtx.fillRect(0, 0, size, size);

  const panels = 4;
  const pw = size / panels;
  const ph = size / panels;

  for (let r = 0; r < panels; r++) {
    for (let c = 0; c < panels; c++) {
      const x = c * pw;
      const y = r * ph;
      const shade = 128 + Math.floor(rng() * 20);
      ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
      ctx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      const bVal = 170 + Math.floor(rng() * 20);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);

      // Architectural form-tie holes
      const tieOffsets = [
        [18, 18],
        [pw - 18, 18],
        [18, ph - 18],
        [pw - 18, ph - 18],
      ];
      for (const [ox, oy] of tieOffsets) {
        ctx.fillStyle = "rgba(42, 48, 56, 0.6)";
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 3, 0, Math.PI * 2);
        ctx.fill();

        bCtx.fillStyle = "#3a3a3a";
        bCtx.beginPath();
        bCtx.arc(x + ox, y + oy, 3.2, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  // Expansion joint lines
  ctx.strokeStyle = "rgba(42, 48, 56, 0.65)";
  ctx.lineWidth = 3;
  bCtx.strokeStyle = "#404040";
  bCtx.lineWidth = 3;
  for (let i = 0; i <= panels; i++) {
    const pos = i * pw;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(pos, 0);
    bCtx.lineTo(pos, size);
    bCtx.moveTo(0, pos);
    bCtx.lineTo(size, pos);
    bCtx.stroke();
  }

  // Fine aggregate speckle & rain weathering
  for (let i = 0; i < 4000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(20,25,30,0.07)";
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const map = finalizeTexture(cCol, true);
  const bumpMap = finalizeTexture(cBmp, false);
  allTextures.push(map, bumpMap);
  return { map, bumpMap };
}

function buildCommercialTileFacade(allTextures: THREE.Texture[]): FacadeTextureSet {
  const size = 512;
  const rng = createRng(503);
  const { canvas: cCol, ctx } = createCanvas(size);
  const { canvas: cBmp, ctx: bCtx } = createCanvas(size);

  // Crisp Japanese ceramic tile grid
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#404040";
  bCtx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 16;
  const tw = size / cols;
  const th = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * tw;
      const y = r * th;
      const base = 158 + Math.floor(rng() * 24);
      ctx.fillStyle = `rgb(${base - 6},${base},${base + 12})`;
      ctx.fillRect(x + 1.5, y + 1.5, tw - 3, th - 3);

      // Subtle glazed highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(x + 1.5, y + 1.5, tw - 3, 2);

      const bv = 190 + Math.floor(rng() * 35);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 1.5, y + 1.5, tw - 3, th - 3);
    }
  }

  const map = finalizeTexture(cCol, true);
  const bumpMap = finalizeTexture(cBmp, false);
  allTextures.push(map, bumpMap);
  return { map, bumpMap };
}

function buildTimberFacade(allTextures: THREE.Texture[]): FacadeTextureSet {
  const size = 512;
  const rng = createRng(504);
  const { canvas: cCol, ctx } = createCanvas(size);
  const { canvas: cBmp, ctx: bCtx } = createCanvas(size);

  // Warm cedar clapboard & plaster
  ctx.fillStyle = "#5c3d28";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#707070";
  bCtx.fillRect(0, 0, size, size);

  const slats = 16;
  const sh = size / slats;
  for (let s = 0; s < slats; s++) {
    const y = s * sh;
    const tone = Math.floor(rng() * 22);
    ctx.fillStyle = `rgb(${112 + tone},${74 + Math.floor(tone * 0.7)},${46 + Math.floor(tone * 0.5)})`;
    ctx.fillRect(0, y + 1, size, sh - 3);

    // Clapboard shadow under edge
    ctx.fillStyle = "rgba(24, 14, 8, 0.48)";
    ctx.fillRect(0, y + sh - 3, size, 3);

    // Wood grain streaks
    ctx.fillStyle = "rgba(38, 22, 12, 0.2)";
    for (let g = 0; g < 4; g++) {
      ctx.fillRect(0, y + 4 + rng() * (sh - 9), size, 1);
    }

    const grad = bCtx.createLinearGradient(0, y, 0, y + sh);
    grad.addColorStop(0, "#d8d8d8");
    grad.addColorStop(0.85, "#a0a0a0");
    grad.addColorStop(1, "#3a3a3a");
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, y, size, sh);
  }

  // Vertical Japanese timber battens
  for (const bx of [0, 128, 256, 384]) {
    ctx.fillStyle = "#422a1b";
    ctx.fillRect(bx, 0, 8, size);
    bCtx.fillStyle = "#ececec";
    bCtx.fillRect(bx, 0, 8, size);
  }

  const map = finalizeTexture(cCol, true);
  const bumpMap = finalizeTexture(cBmp, false);
  allTextures.push(map, bumpMap);
  return { map, bumpMap };
}

function buildIndustrialFacade(allTextures: THREE.Texture[]): FacadeTextureSet {
  const size = 512;
  const rng = createRng(505);
  const { canvas: cCol, ctx } = createCanvas(size);
  const { canvas: cBmp, ctx: bCtx } = createCanvas(size);

  ctx.fillStyle = "#525b66";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Corrugated steel vertical ribs
  const ribs = 32;
  const rw = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * rw;
    const cGrad = ctx.createLinearGradient(x, 0, x + rw, 0);
    cGrad.addColorStop(0, "#3f4752");
    cGrad.addColorStop(0.45, "#6b7584");
    cGrad.addColorStop(0.55, "#778291");
    cGrad.addColorStop(1, "#3b424c");
    ctx.fillStyle = cGrad;
    ctx.fillRect(x, 0, rw, size);

    const bGrad = bCtx.createLinearGradient(x, 0, x + rw, 0);
    bGrad.addColorStop(0, "#404040");
    bGrad.addColorStop(0.5, "#f0f0f0");
    bGrad.addColorStop(1, "#404040");
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, rw, size);
  }

  // Horizontal panel seams + rivets + subtle rust weathering
  for (const py of [128, 256, 384]) {
    ctx.fillStyle = "rgba(24, 28, 34, 0.7)";
    ctx.fillRect(0, py - 2, size, 4);
    bCtx.fillStyle = "#282828";
    bCtx.fillRect(0, py - 2, size, 4);

    for (let rx = 8; rx < size; rx += 16) {
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.arc(rx, py - 6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 18; i++) {
    const rx = rng() * size;
    const ry = rng() * size;
    const grad = ctx.createRadialGradient(rx, ry, 1, rx, ry, 18 + rng() * 24);
    grad.addColorStop(0, "rgba(154, 68, 28, 0.25)");
    grad.addColorStop(1, "rgba(154, 68, 28, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(rx - 40, ry - 40, 80, 80);
  }

  const map = finalizeTexture(cCol, true);
  const bumpMap = finalizeTexture(cBmp, false);
  allTextures.push(map, bumpMap);
  return { map, bumpMap };
}

function buildWindowTextures(allTextures: THREE.Texture[]): {
  windowGlassMap: THREE.CanvasTexture;
  windowEmissiveMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = createRng(606);
  const { canvas: cGlass, ctx } = createCanvas(size);
  const { canvas: cEmissive, ctx: eCtx } = createCanvas(size);

  // Dark anodized aluminum frame base
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 0, size, size);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 4;
  const cellW = size / cols;
  const cellH = size / rows;
  const framePad = 10;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + framePad;
      const y = r * cellH + framePad;
      const w = cellW - framePad * 2;
      const h = cellH - framePad * 2;

      // Glass gradient
      const glassGrad = ctx.createLinearGradient(x, y, x + w, y + h);
      glassGrad.addColorStop(0, "#1c334d");
      glassGrad.addColorStop(0.5, "#112236");
      glassGrad.addColorStop(1, "#0a1524");
      ctx.fillStyle = glassGrad;
      ctx.fillRect(x, y, w, h);

      // Subtle sky reflection slash
      ctx.fillStyle = "rgba(148, 197, 255, 0.14)";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.15, y);
      ctx.lineTo(x + w * 0.42, y);
      ctx.lineTo(x + w * 0.1, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();

      // Subtle blinds / curtains in upper portion
      const blindDepth = h * (0.25 + rng() * 0.35);
      ctx.fillStyle = "rgba(203, 213, 225, 0.16)";
      ctx.fillRect(x, y, w, blindDepth);
      for (let by = y + 6; by < y + blindDepth; by += 7) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
        ctx.fillRect(x, by, w, 1.5);
      }

      // Inner vertical & horizontal mullion
      ctx.fillStyle = "#263447";
      ctx.fillRect(x + w * 0.5 - 2, y, 4, h);
      ctx.fillRect(x, y + h * 0.55 - 2, w, 4);

      // Night emissive glow (~65% lit rooms, warm amber vs cool office/TV)
      const litRoll = rng();
      if (litRoll < 0.65) {
        const isWarm = litRoll < 0.46;
        const glowColor = isWarm
          ? rng() > 0.5
            ? "#ffd27d"
            : "#ffb86c"
          : "#bae6fd";
        eCtx.fillStyle = glowColor;
        eCtx.fillRect(x + 2, y + 2, w - 4, h - 4);

        // Blind slats attenuate emissive slightly at top
        eCtx.fillStyle = "rgba(0, 0, 0, 0.38)";
        eCtx.fillRect(x + 2, y + 2, w - 4, blindDepth * 0.8);

        // Keep inner mullions unlit
        eCtx.fillStyle = "#000000";
        eCtx.fillRect(x + w * 0.5 - 2, y, 4, h);
        eCtx.fillRect(x, y + h * 0.55 - 2, w, 4);
      }
    }
  }

  const windowGlassMap = finalizeTexture(cGlass, true);
  const windowEmissiveMap = finalizeTexture(cEmissive, true);
  allTextures.push(windowGlassMap, windowEmissiveMap);
  return { windowGlassMap, windowEmissiveMap };
}

function buildRoofTexture(allTextures: THREE.Texture[]): THREE.CanvasTexture {
  const size = 512;
  const rng = createRng(707);
  const { canvas, ctx } = createCanvas(size);

  // Tar-and-gravel architectural roofing membrane
  ctx.fillStyle = "#2c333d";
  ctx.fillRect(0, 0, size, size);

  // Gravel speckle
  for (let i = 0; i < 11000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = Math.floor(36 + rng() * 38);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }

  // Subtle drainage/weathering patches
  for (let i = 0; i < 10; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 24 + rng() * 48;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, "rgba(14, 18, 24, 0.28)");
    grad.addColorStop(1, "rgba(14, 18, 24, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const roofMap = finalizeTexture(canvas, true);
  allTextures.push(roofMap);
  return roofMap;
}

export function createCityTexturePack(): CityTexturePack {
  const allTextures: THREE.Texture[] = [];

  const { map: asphaltMap, bumpMap: asphaltBumpMap } = buildAsphaltTextures(allTextures);
  const { map: sidewalkMap, bumpMap: sidewalkBumpMap } = buildSidewalkTextures(allTextures);
  const parkMap = buildParkTexture(allTextures);
  const interiorFloorMap = buildInteriorFloorTexture(allTextures);

  const facadeTextures: Record<BuildingFacadeStyleKey, FacadeTextureSet> = {
    BRICK: buildBrickFacade(allTextures),
    CONCRETE: buildConcreteFacade(allTextures),
    COMMERCIAL_TILE: buildCommercialTileFacade(allTextures),
    TIMBER: buildTimberFacade(allTextures),
    INDUSTRIAL: buildIndustrialFacade(allTextures),
  };

  const { windowGlassMap, windowEmissiveMap } = buildWindowTextures(allTextures);
  const roofMap = buildRoofTexture(allTextures);

  return {
    asphaltMap,
    asphaltBumpMap,
    sidewalkMap,
    sidewalkBumpMap,
    parkMap,
    interiorFloorMap,
    facadeTextures,
    windowGlassMap,
    windowEmissiveMap,
    roofMap,
    dispose: () => {
      for (const tex of allTextures) {
        tex.dispose();
      }
    },
  };
}
