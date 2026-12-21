import * as THREE from "three";
import type { SectorMapData } from "@hgw/shared";

/**
 * Computes a normalized distance-to-shore texture (0 at coastline/bridge pillar, 1 at >= 5 tiles offshore)
 * using a fast multi-source BFS over Layer 0 so shoreline foam and shallow turquoise gradients
 * wrap organically around Fuyuki's islands, riverbanks, piers, and bridges.
 */
export function createCoastDistanceTexture(map: SectorMapData): THREE.DataTexture {
  const w = map.width;
  const h = map.height;
  const layer0 = map.layers[0];
  const dist = new Uint8Array(w * h);
  dist.fill(255);

  const queueX = new Int16Array(w * h);
  const queueY = new Int16Array(w * h);
  let head = 0;
  let tail = 0;

  for (let y = 0; y < h; y++) {
    const row = layer0[y];
    for (let x = 0; x < w; x++) {
      if (row[x] !== "WATER") {
        dist[y * w + x] = 0;
        queueX[tail] = x;
        queueY[tail] = y;
        tail += 1;
      }
    }
  }

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const maxSteps = 6;

  while (head < tail) {
    const cx = queueX[head];
    const cy = queueY[head];
    head += 1;
    const cd = dist[cy * w + cx];
    if (cd >= maxSteps) continue;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const idx = ny * w + nx;
      if (dist[idx] > cd + 1) {
        dist[idx] = cd + 1;
        queueX[tail] = nx;
        queueY[tail] = ny;
        tail += 1;
      }
    }
  }

  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const norm = Math.min(255, Math.round((Math.min(maxSteps, dist[i]) / maxSteps) * 255));
    const o = i * 4;
    rgba[o] = norm;
    rgba[o + 1] = norm;
    rgba[o + 2] = norm;
    rgba[o + 3] = 255;
  }

  const tex = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Stylized ocean & river shader featuring:
 * - Animated vertex wave displacement
 * - Shallow-to-deep bathymetry gradient from coast distance texture
 * - Dual-layer animated Voronoi/cellular caustics
 * - Analytical wave normal perturbation + Fresnel sky sheen + sun/moon specular glints
 * - Lapping animated shoreline & bridge-pillar white foam rings
 */
export function createStylizedWaterMaterial(
  coastTex: THREE.DataTexture,
  mapWidth: number,
  mapHeight: number,
  quality: 0 | 1 | 2 = 2,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x0b3a60) },
      uShallowColor: { value: new THREE.Color(0x1ca3c8) },
      uSpecularColor: { value: new THREE.Color(0xf8fdff) },
      uFoamColor: { value: new THREE.Color(0xeef8ff) },
      uCoastTex: { value: coastTex },
      uMapSize: { value: new THREE.Vector2(mapWidth, mapHeight) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uQuality: { value: quality },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float swell =
          sin(wp.x * 0.24 + uTime * 1.15) * 0.022 +
          cos(wp.z * 0.29 - uTime * 0.92 + sin(wp.x * 0.14)) * 0.016;
        wp.y += swell;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSpecularColor;
      uniform vec3 uFoamColor;
      uniform sampler2D uCoastTex;
      uniform vec2 uMapSize;
      uniform vec3 uSunDir;
      uniform float uQuality;
      varying vec3 vWorldPos;

      vec2 hash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453123);
      }

      float voronoi(vec2 x, float t) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            o = 0.5 + 0.42 * sin(t + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            md = min(md, d);
          }
        }
        return sqrt(md);
      }

      float waveHeight(vec2 p, float t) {
        float w1 = sin(p.x * 0.72 + t * 1.35 + cos(p.y * 0.44 + t * 0.8));
        float w2 = cos(p.y * 0.95 - t * 1.05 + sin(p.x * 0.58 - t * 0.65));
        float w3 = sin((p.x + p.y) * 1.42 + t * 1.85) * 0.42;
        float w4 = cos((p.x - p.y) * 2.1 - t * 1.4) * 0.25;
        return (w1 + w2 + w3 + w4) * 0.25;
      }

      void main() {
        vec2 mapUv = vWorldPos.xz / uMapSize;
        float inBounds =
          step(0.0, mapUv.x) * step(mapUv.x, 1.0) *
          step(0.0, mapUv.y) * step(mapUv.y, 1.0);
        float coastDist = mix(1.0, texture2D(uCoastTex, clamp(mapUv, 0.0, 1.0)).r, inBounds);

        // Analytical wave normal perturbation
        vec2 p = vWorldPos.xz * 0.55;
        float eps = 0.14;
        float hC = waveHeight(p, uTime);
        float hX = waveHeight(p + vec2(eps, 0.0), uTime);
        float hZ = waveHeight(p + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((hC - hX) * 1.45, 1.0, (hC - hZ) * 1.45));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(uSunDir + V);

        // Bathymetry shallow-to-deep color gradient
        float depthT = smoothstep(0.02, 0.62, coastDist);
        vec3 baseWater = mix(uShallowColor, uDeepColor, depthT);

        // Quality-tiered animated Voronoi caustics (Low: skip, Med: 1 layer, High: 2 layers)
        if (uQuality >= 0.5) {
          float c1 = voronoi(vWorldPos.xz * 0.42 + vec2(uTime * 0.12, uTime * 0.07), uTime * 0.85);
          float caustic = 0.0;
          if (uQuality >= 1.5) {
            float c2 = voronoi(vWorldPos.xz * 0.62 - vec2(uTime * 0.09, -uTime * 0.11), uTime * 0.65);
            caustic = pow(clamp(c1 * c2 * 1.65, 0.0, 1.0), 2.4);
          } else {
            caustic = pow(clamp(c1 * 1.15, 0.0, 1.0), 2.6);
          }
          baseWater += uSpecularColor * caustic * mix(0.45, 0.14, depthT);
        }

        // Crest brightening for liquid volume
        baseWater += uShallowColor * smoothstep(0.18, 0.65, hC) * 0.18;

        // Fresnel sky sheen
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        baseWater = mix(baseWater, mix(uShallowColor, uSpecularColor, 0.55), fresnel * 0.42);

        // Sun / moon directional specular sparkle
        float specSharp = pow(max(dot(N, H), 0.0), 56.0);
        float specBroad = pow(max(dot(N, H), 0.0), 14.0);
        baseWater += uSpecularColor * (specSharp * 0.95 + specBroad * 0.22);

        // Lapping animated shoreline & bridge-pillar white foam rings
        float shoreBand = 1.0 - smoothstep(0.0, 0.27, coastDist);
        float lapWave = sin(coastDist * 30.0 - uTime * 3.1 + hC * 3.4);
        float foamEdge = smoothstep(0.42, 0.78, lapWave) * shoreBand;
        float solidRim = 1.0 - smoothstep(0.0, 0.09, coastDist);
        float foamNoise = 0.5;
        if (uQuality >= 1.5 && shoreBand > 0.01) {
          foamNoise = smoothstep(0.32, 0.68, voronoi(vWorldPos.xz * 1.25, uTime * 1.2));
        }
        float foam = clamp(solidRim * 0.82 + foamEdge * (0.52 + 0.35 * foamNoise), 0.0, 0.92);

        vec3 finalCol = mix(baseWater, uFoamColor, foam);
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}
