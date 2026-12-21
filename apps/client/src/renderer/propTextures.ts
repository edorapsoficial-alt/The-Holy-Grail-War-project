import * as THREE from "three";

export interface PropTexturePack {
  woodGrain: THREE.CanvasTexture;
  fabricWeave: THREE.CanvasTexture;
  brushedSteel: THREE.CanvasTexture;
  corrugatedMetal: THREE.CanvasTexture;
  carvedStone: THREE.CanvasTexture;
  rugPattern: THREE.CanvasTexture;
  arcaneSigil: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeatX?: number; repeatY?: number },
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (opts?.repeatX || opts?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  return tex;
}

/**
 * Cached procedural PBR CanvasTexture library shared by upgraded 3D props,
 * hotels, vacant base interiors, and Bounded Field arcane visuals.
 */
export function createPropTexturePack(): PropTexturePack {
  const woodGrain = makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#8a5a36";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      const tone = 120 + Math.sin(y * 0.31) * 18 + Math.cos(y * 0.13) * 10;
      ctx.fillStyle = `rgba(${Math.round(tone * 0.95)}, ${Math.round(tone * 0.62)}, ${Math.round(tone * 0.35)}, 0.35)`;
      ctx.fillRect(0, y, w, 2);
    }
    ctx.strokeStyle = "rgba(52, 30, 14, 0.35)";
    ctx.lineWidth = 2;
    for (let y = 32; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });

  const fabricWeave = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(15, 23, 42, 0.08)";
      for (let y = 0; y < h; y += 8) {
        for (let x = 0; x < w; x += 8) {
          if (((x + y) / 8) % 2 === 0) {
            ctx.fillRect(x, y, 4, 8);
          } else {
            ctx.fillRect(x, y, 8, 4);
          }
        }
      }
    },
    { repeatX: 2, repeatY: 2 },
  );

  const brushedSteel = makeCanvasTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#94a3b8");
    grad.addColorStop(0.5, "#cbd5e1");
    grad.addColorStop(1, "#64748b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let y = 0; y < h; y += 2) {
      ctx.fillRect(0, y, w, 1);
    }
  });

  const corrugatedMetal = makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#64748b";
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 12) {
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(x, 0, 5, h);
      ctx.fillStyle = "rgba(15,23,42,0.28)";
      ctx.fillRect(x + 6, 0, 5, h);
    }
  });

  const carvedStone = makeCanvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const rx = (i * 37) % w;
      const ry = (i * 53) % h;
      const dark = i % 2 === 0;
      ctx.fillStyle = dark ? "rgba(30,41,59,0.14)" : "rgba(241,245,249,0.14)";
      ctx.fillRect(rx, ry, 4, 3);
    }
    ctx.strokeStyle = "rgba(30,41,59,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  });

  const rugPattern = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#6b1f2e";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.strokeStyle = "rgba(254, 243, 199, 0.55)";
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    // Center medallion diamond
    ctx.fillStyle = "rgba(212, 175, 55, 0.25)";
    ctx.beginPath();
    ctx.moveTo(w / 2, 56);
    ctx.lineTo(w - 56, h / 2);
    ctx.lineTo(w / 2, h - 56);
    ctx.lineTo(56, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  const arcaneSigil = makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = "#ffffff";
    // Outer double circle
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 200, 0, Math.PI * 2);
    ctx.stroke();

    // Inner rune ring ticks
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r0 = 200;
      const r1 = i % 2 === 0 ? 224 : 214;
      ctx.lineWidth = i % 2 === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // Two rotated equilateral triangles (hexagram)
    for (const rot of [0, Math.PI / 3]) {
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = rot - Math.PI / 2 + (i * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * 188;
        const py = cy + Math.sin(a) * 188;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Inner sanctuary ring & center glyph
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  });

  return {
    woodGrain,
    fabricWeave,
    brushedSteel,
    corrugatedMetal,
    carvedStone,
    rugPattern,
    arcaneSigil,
    dispose: () => {
      woodGrain.dispose();
      fabricWeave.dispose();
      brushedSteel.dispose();
      corrugatedMetal.dispose();
      carvedStone.dispose();
      rugPattern.dispose();
      arcaneSigil.dispose();
    },
  };
}
