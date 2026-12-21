import * as THREE from "three";
import type { SectorMapData } from "@hgw/shared";

const FLOOR_H = 2.6;

export interface BuildingGroupRef {
  l2RoofGroup: THREE.Group;
}

/**
 * Adds crisp, unmistakable road markings & purely visual non-blocking city scenario polish:
 * - Instanced zebra crosswalk stripes & solid white stop bars at every intersection approach
 * - Dashed white lane centerlines down 2-tile and 3-tile wide streets
 * - Subtle curb edge accent stripes along street/sidewalk borders
 * - Low chrome pedestrian guardrails along straight sidewalk edges
 * - Japanese rooftop skyline details (water tanks, skylights, radio masts, HVAC)
 * Zero changes to walkability, collision, or Fog of Knowledge.
 */
export function buildCityScenarioDetails3D({
  map,
  streetPropGroup,
  buildingGroups,
  matCache,
  includeRooftopDetails = true,
}: {
  map: SectorMapData;
  streetPropGroup: THREE.Group;
  buildingGroups: Map<string, BuildingGroupRef>;
  matCache: Map<string, THREE.Material>;
  includeRooftopDetails?: boolean;
}): void {
  const getMat = (key: string, color: number, roughness = 0.72, metalness = 0.15) => {
    let m = matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      matCache.set(key, m);
    }
    return m;
  };

  const layer0 = map.layers[0];
  const w = map.width;
  const h = map.height;

  const isRoad = (x: number, y: number) => {
    const t = layer0[y]?.[x];
    return t === "STREET" || t === "BRIDGE";
  };
  const isStreet = (x: number, y: number) => layer0[y]?.[x] === "STREET";
  const isSidewalk = (x: number, y: number) => layer0[y]?.[x] === "SIDEWALK";

  // Measure contiguous road spans along X and Y axes for accurate lane & intersection detection
  const spanNS = (x: number, y: number) => {
    let top = 0;
    while (top < 6 && isRoad(x, y - top - 1)) top += 1;
    let bot = 0;
    while (bot < 6 && isRoad(x, y + bot + 1)) bot += 1;
    return { top, bot, total: top + bot + 1 };
  };
  const spanEW = (x: number, y: number) => {
    let left = 0;
    while (left < 6 && isRoad(x - left - 1, y)) left += 1;
    let right = 0;
    while (right < 6 && isRoad(x + right + 1, y)) right += 1;
    return { left, right, total: left + right + 1 };
  };

  // Precompute intersection mask so crosswalks & centerlines snap crisply around junctions
  const isIntersection = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!isRoad(x, y)) continue;
      const ns = spanNS(x, y);
      const ew = spanEW(x, y);
      if (ns.total >= 4 && ew.total >= 4) {
        isIntersection[y * w + x] = 1;
      }
    }
  }
  const hasInter = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && isIntersection[y * w + x] === 1;

  // Build blocked prop lookup so guardrails never clip into doors or props
  const propKeys = new Set<string>();
  if (map.props) {
    for (const p of map.props) {
      if (p.z === 0) propKeys.add(`${p.x},${p.y}`);
    }
  }
  for (const b of map.buildings) {
    for (const d of b.doors) {
      propKeys.add(`${d.x},${d.y}`);
      propKeys.add(`${d.x + 1},${d.y}`);
      propKeys.add(`${d.x - 1},${d.y}`);
      propKeys.add(`${d.x},${d.y + 1}`);
      propKeys.add(`${d.x},${d.y - 1}`);
    }
  }

  const crosswalkMatrices: THREE.Matrix4[] = [];
  const laneMatrices: THREE.Matrix4[] = [];
  const curbMatrices: THREE.Matrix4[] = [];
  const railMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const pushBar = (
    list: THREE.Matrix4[],
    cx: number,
    y: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    ry = 0,
  ) => {
    dummy.position.set(cx, y, cz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!isStreet(x, y)) continue;
      const idx = y * w + x;
      const ns = spanNS(x, y);
      const ew = spanEW(x, y);

      // Curb edge accent stripes wherever STREET meets SIDEWALK
      if (isSidewalk(x, y - 1)) pushBar(curbMatrices, x + 0.5, 0.022, y + 0.06, 0.96, 0.012, 0.08);
      if (isSidewalk(x, y + 1)) pushBar(curbMatrices, x + 0.5, 0.022, y + 0.94, 0.96, 0.012, 0.08);
      if (isSidewalk(x - 1, y)) pushBar(curbMatrices, x + 0.06, 0.022, y + 0.5, 0.08, 0.012, 0.96);
      if (isSidewalk(x + 1, y)) pushBar(curbMatrices, x + 0.94, 0.022, y + 0.5, 0.08, 0.012, 0.96);

      if (isIntersection[idx] === 1) continue;

      const isHorizontalRoad = ew.total > ns.total;
      const isVerticalRoad = ns.total > ew.total;

      const nearInterN = hasInter(x, y - 1);
      const nearInterS = hasInter(x, y + 1);
      const nearInterW = hasInter(x - 1, y);
      const nearInterE = hasInter(x + 1, y);
      const nearBridgeN = layer0[y - 1]?.[x] === "BRIDGE";
      const nearBridgeS = layer0[y + 1]?.[x] === "BRIDGE";

      // Crosswalk zebra stripes (3 crisp white bars per tile + solid stop bar)
      if (isVerticalRoad && (nearInterN || nearInterS || nearBridgeN || nearBridgeS)) {
        for (const off of [-0.28, 0, 0.28]) {
          pushBar(crosswalkMatrices, x + 0.5 + off, 0.025, y + 0.5, 0.16, 0.012, 0.72);
        }
        const stopZ = nearInterN || nearBridgeN ? y + 0.94 : y + 0.06;
        pushBar(crosswalkMatrices, x + 0.5, 0.025, stopZ, 0.94, 0.012, 0.09);
        continue;
      }
      if (isHorizontalRoad && (nearInterW || nearInterE)) {
        for (const off of [-0.28, 0, 0.28]) {
          pushBar(crosswalkMatrices, x + 0.5, 0.025, y + 0.5 + off, 0.72, 0.012, 0.16);
        }
        const stopX = nearInterW ? x + 0.94 : x + 0.06;
        pushBar(crosswalkMatrices, stopX, 0.025, y + 0.5, 0.09, 0.012, 0.94);
        continue;
      }

      // Dashed white lane centerlines down straight streets (2-tile seam or 3-tile center)
      if (isHorizontalRoad && x % 2 === 0) {
        if (ns.total === 2 && ns.top === 0) {
          pushBar(laneMatrices, x + 0.5, 0.024, y + 1.0, 0.62, 0.012, 0.09);
        } else if (ns.total === 3 && ns.top === 1) {
          pushBar(laneMatrices, x + 0.5, 0.024, y + 0.5, 0.62, 0.012, 0.09);
        }
      } else if (isVerticalRoad && y % 2 === 0) {
        if (ew.total === 2 && ew.left === 0) {
          pushBar(laneMatrices, x + 1.0, 0.024, y + 0.5, 0.09, 0.012, 0.62);
        } else if (ew.total === 3 && ew.left === 1) {
          pushBar(laneMatrices, x + 0.5, 0.024, y + 0.5, 0.09, 0.012, 0.62);
        }
      }
    }
  }

  // Pedestrian chrome sidewalk guardrails along straight non-door curbs (every 3rd tile)
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (!isSidewalk(x, y) || propKeys.has(`${x},${y}`)) continue;
      const stN = isStreet(x, y - 1);
      const stS = isStreet(x, y + 1);
      const stW = isStreet(x - 1, y);
      const stE = isStreet(x + 1, y);
      if (stS && !stE && !stW && x % 3 === 0 && !hasInter(x, y + 1) && !hasInter(x - 1, y + 1) && !hasInter(x + 1, y + 1)) {
        pushBar(railMatrices, x + 0.5, 0.30, y + 0.90, 0.78, 0.04, 0.04);
        pushBar(railMatrices, x + 0.16, 0.15, y + 0.90, 0.04, 0.30, 0.04);
        pushBar(railMatrices, x + 0.84, 0.15, y + 0.90, 0.04, 0.30, 0.04);
      } else if (stN && !stE && !stW && x % 3 === 1 && !hasInter(x, y - 1) && !hasInter(x - 1, y - 1) && !hasInter(x + 1, y - 1)) {
        pushBar(railMatrices, x + 0.5, 0.30, y + 0.10, 0.78, 0.04, 0.04);
        pushBar(railMatrices, x + 0.16, 0.15, y + 0.10, 0.04, 0.30, 0.04);
        pushBar(railMatrices, x + 0.84, 0.15, y + 0.10, 0.04, 0.30, 0.04);
      } else if (stE && !stN && !stS && y % 3 === 0 && !hasInter(x + 1, y) && !hasInter(x + 1, y - 1) && !hasInter(x + 1, y + 1)) {
        pushBar(railMatrices, x + 0.90, 0.30, y + 0.5, 0.04, 0.04, 0.78);
        pushBar(railMatrices, x + 0.90, 0.15, y + 0.16, 0.04, 0.30, 0.04);
        pushBar(railMatrices, x + 0.90, 0.15, y + 0.84, 0.04, 0.30, 0.04);
      } else if (stW && !stN && !stS && y % 3 === 1 && !hasInter(x - 1, y) && !hasInter(x - 1, y - 1) && !hasInter(x - 1, y + 1)) {
        pushBar(railMatrices, x + 0.10, 0.30, y + 0.5, 0.04, 0.04, 0.78);
        pushBar(railMatrices, x + 0.10, 0.15, y + 0.16, 0.04, 0.30, 0.04);
        pushBar(railMatrices, x + 0.10, 0.15, y + 0.84, 0.04, 0.30, 0.04);
      }
    }
  }

  const addInstancedBoxes = (matrices: THREE.Matrix4[], material: THREE.Material) => {
    if (matrices.length === 0) return;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, material, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    streetPropGroup.add(inst);
  };

  addInstancedBoxes(
    crosswalkMatrices,
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.90, depthWrite: false }),
  );
  addInstancedBoxes(
    laneMatrices,
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.82, depthWrite: false }),
  );
  addInstancedBoxes(
    curbMatrices,
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  addInstancedBoxes(
    railMatrices,
    getMat("guardrail_chrome", 0x94a3b8, 0.32, 0.78),
  );

  // 2) Japanese skyline rooftop details (attached to l2RoofGroup so they respect cutaway!)
  if (!includeRooftopDetails) return;
  const tankMat = getMat("roof_watertank", 0xcbd5e1, 0.55, 0.35);
  const legMat = getMat("roof_leg", 0x334155, 0.6, 0.5);
  const hvacMat = getMat("roof_hvac", 0x94a3b8, 0.68, 0.3);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.16,
    metalness: 0.2,
    transparent: true,
    opacity: 0.66,
  });
  const antennaMat = getMat("roof_antenna", 0x475569, 0.5, 0.7);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  for (const b of map.buildings) {
    if (b.width < 5 || b.height < 5) continue;
    const bg = buildingGroups.get(b.id);
    if (!bg) continue;
    const roofY = FLOOR_H * 2;
    const hBonus = Math.max(0, Math.min(2.2, b.visualHeightOffset ?? 0));
    const variant = (b.x * 3 + b.y * 7) % 4;
    const offX = b.x + b.width * 0.28;
    const offZ = b.y + b.height * 0.3;

    if (variant === 0) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.88, 12), tankMat);
      tank.position.set(offX, roofY + 0.78 + hBonus * 0.1, offZ);
      tank.castShadow = true;
      bg.l2RoofGroup.add(tank);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.34, 8), legMat);
      stand.position.set(offX, roofY + 0.17, offZ);
      bg.l2RoofGroup.add(stand);
    } else if (variant === 1) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.2, 1.05), legMat);
      frame.position.set(b.x + b.width / 2, roofY + 0.1, b.y + b.height / 2);
      bg.l2RoofGroup.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 0.84), glassMat);
      pane.position.set(b.x + b.width / 2, roofY + 0.2, b.y + b.height / 2);
      bg.l2RoofGroup.add(pane);
    } else if (variant === 2) {
      const unitA = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.65), hvacMat);
      unitA.position.set(offX, roofY + 0.21, offZ);
      unitA.castShadow = true;
      bg.l2RoofGroup.add(unitA);
      const unitB = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.32, 0.52), hvacMat);
      unitB.position.set(offX + 0.85, roofY + 0.16, offZ + 0.25);
      unitB.castShadow = true;
      bg.l2RoofGroup.add(unitB);
    } else {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.34), legMat);
      base.position.set(offX, roofY + 0.08, offZ);
      bg.l2RoofGroup.add(base);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.75, 6), antennaMat);
      mast.position.set(offX, roofY + 0.96, offZ);
      bg.l2RoofGroup.add(mast);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), beaconMat);
      tip.position.set(offX, roofY + 1.85, offZ);
      bg.l2RoofGroup.add(tip);
    }
  }
}
