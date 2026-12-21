import * as THREE from "three";
import type { BuildingDefinition, VisibleBoundedField } from "@hgw/shared";
import type { AnimatedInteractableMarker, PropMatGetter } from "./transitAndKioskModels.js";
import type { PropTexturePack } from "./propTextures.js";

const FLOOR_H = 2.6;

/**
 * Adds subtle non-blocking interior storytelling to vacant BASE_EMPTY buildings
 * so players feel they are entering an unoccupied safehouse/workshop/apartment.
 * STRICTLY inside l0Interior — zero exterior tells to preserve Fog of Knowledge.
 */
export function buildVacantBaseInterior3D({
  building,
  l0Interior,
  propTex,
  mat,
}: {
  building: BuildingDefinition;
  l0Interior: THREE.Group;
  propTex: PropTexturePack;
  mat: PropMatGetter;
}): void {
  const cx = building.x + building.width / 2;
  const cz = building.y + building.height / 2;
  const style = building.facadeStyle ?? "CONCRETE";

  // Subtle floor cloth / muted worn rug in the center of the interior
  const isWorkshop = style === "CONCRETE" || style === "COMMERCIAL_TILE";
  const planeW = Math.max(1.4, Math.min(2.8, building.width - 2.8));
  const planeD = Math.max(1.4, Math.min(2.4, building.height - 2.8));

  const floorDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(planeW, planeD),
    new THREE.MeshStandardMaterial({
      color: isWorkshop ? 0x94a3b8 : 0x7c6f64,
      map: isWorkshop ? propTex.carvedStone : propTex.fabricWeave,
      roughness: 0.94,
      transparent: true,
      opacity: isWorkshop ? 0.42 : 0.62,
      depthWrite: false,
    }),
  );
  floorDecal.rotation.x = -Math.PI / 2;
  floorDecal.position.set(cx, 0.025, cz);
  l0Interior.add(floorDecal);

  // Subtle faint chalk / blueprint floor markings hinting at base potential (only visible once inside)
  const chalkRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: isWorkshop ? 0xbae6fd : 0xfef3c7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  chalkRing.rotation.x = -Math.PI / 2;
  chalkRing.position.set(cx, 0.032, cz);
  l0Interior.add(chalkRing);

  // Small non-blocking folded tarp / crate accent tucked near the back-left interior corner
  const cornerX = building.x + 1.35;
  const cornerZ = building.y + 1.35;
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.32, 0.42),
    mat("baseCornerBox", isWorkshop ? 0x475569 : 0x78350f),
  );
  box.position.set(cornerX, 0.16, cornerZ);
  l0Interior.add(box);
}

/**
 * Adds progressive Lv.1–Lv.4 arcane Bounded Field visuals strictly for fields
 * already filtered by the server in `visibleBoundedFields` (own or >= 70% analyzed).
 */
export function buildBoundedFieldTierVisuals3D({
  group,
  building,
  field,
  accent,
  propTex,
  animatedOut,
}: {
  group: THREE.Group;
  building: BuildingDefinition;
  field: VisibleBoundedField;
  accent: number;
  propTex: PropTexturePack;
  animatedOut: AnimatedInteractableMarker[];
}): void {
  const cx = building.x + building.width / 2;
  const cz = building.y + building.height / 2;
  const level = Math.max(1, Math.min(4, field.level));
  const sigilRadius = Math.max(1.3, Math.min(building.width, building.height) * 0.42);

  // Lv.1+: Primary glowing arcane floor circle
  const sigil1 = new THREE.Mesh(
    new THREE.PlaneGeometry(sigilRadius * 2, sigilRadius * 2),
    new THREE.MeshBasicMaterial({
      color: accent,
      map: propTex.arcaneSigil,
      transparent: true,
      opacity: 0.42 + level * 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sigil1.rotation.x = -Math.PI / 2;
  sigil1.position.set(cx, 0.055, cz);
  group.add(sigil1);
  animatedOut.push({
    spinMesh: sigil1,
    spinSpeed: 0.28 + level * 0.08,
    phaseOffset: cx * 0.17,
  });

  // Lv.2+: Counter-rotating inner sigil + vertical shimmering doorway barrier planes
  if (level >= 2) {
    const sigil2 = new THREE.Mesh(
      new THREE.PlaneGeometry(sigilRadius * 1.35, sigilRadius * 1.35),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: propTex.arcaneSigil,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    sigil2.rotation.x = -Math.PI / 2;
    sigil2.position.set(cx, 0.068, cz);
    group.add(sigil2);
    animatedOut.push({
      spinMesh: sigil2,
      spinSpeed: -0.45,
      phaseOffset: cz * 0.23,
    });

    for (const d of building.doors) {
      const isNS = d.y === building.y || d.y === building.y + building.height - 1;
      const veil = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, 2.15),
        new THREE.MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: level >= 4 ? 0.36 : 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      veil.position.set(d.x + 0.5, 1.08, d.y + 0.5);
      if (!isNS) veil.rotation.y = Math.PI / 2;
      group.add(veil);
    }
  }

  // Lv.3+: Four non-blocking interior corner crystal rune pylons
  if (level >= 3) {
    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: accent,
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.5,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const corners = [
      [building.x + 1.15, building.y + 1.15],
      [building.x + building.width - 1.15, building.y + 1.15],
      [building.x + 1.15, building.y + building.height - 1.15],
      [building.x + building.width - 1.15, building.y + building.height - 1.15],
    ];
    for (let i = 0; i < corners.length; i++) {
      const [px, pz] = corners[i];
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.38, 6), pylonMat);
      obelisk.position.set(px, 0.69, pz);
      group.add(obelisk);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.88 }),
      );
      crystal.position.set(px, 1.56, pz);
      group.add(crystal);

      if (level >= 4) {
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.20, 0.28, 16), haloMat);
        halo.rotation.x = -Math.PI / 2;
        halo.position.set(px, 1.56, pz);
        group.add(halo);
        animatedOut.push({
          spinMesh: crystal,
          spinSpeed: 1.8,
          phaseOffset: i * 1.1,
        });
      }
    }
  }

  // Lv.4: Subtle roof parapet arcane ward trim around the top edge
  if (level >= 4) {
    const wardMat = new THREE.LineBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.82,
    });
    const y = FLOOR_H * 2 + 0.36;
    const pts = [
      new THREE.Vector3(building.x, y, building.y),
      new THREE.Vector3(building.x + building.width, y, building.y),
      new THREE.Vector3(building.x + building.width, y, building.y + building.height),
      new THREE.Vector3(building.x, y, building.y + building.height),
    ];
    const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), wardMat);
    group.add(loop);
  }
}
