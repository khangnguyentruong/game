import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  RIVALS_CHARMS,
  WeaponDef,
  getResolvedWeaponAppearance,
} from '../data/weapons';
import { getWrapTexture } from './WrapTextures';

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  rx = 0,
  ry = 0,
  rz = 0
) {
  const minDim = Math.min(w, h, d);
  const bevel = Math.min(0.028, minDim * 0.2);
  const geo = bevel > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, bevel) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  rx = Math.PI / 2,
  ry = 0,
  rz = 0,
  seg = 10
) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function buildCharm3D(charmId: string): THREE.Group | null {
  const charm = RIVALS_CHARMS.find((ch) => ch.id === charmId);
  if (!charm || charm.id === 'none') return null;

  const pivot = new THREE.Group();
  pivot.name = 'charmPivot';

  const ringMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.8,
    roughness: 0.2,
  });
  const mainMat = new THREE.MeshStandardMaterial({
    color: charm.color,
    metalness: 0.55,
    roughness: 0.25,
    emissive: charm.id === 'subspace_star' ? charm.color : '#000000',
    emissiveIntensity: charm.id === 'subspace_star' ? 0.65 : 0,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: charm.accent,
    metalness: 0.4,
    roughness: 0.3,
  });

  // Small keyring loop + chain link
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), ringMat);
  pivot.add(ring);
  addCyl(pivot, 0.003, 0.003, 0.035, 0, -0.022, 0, ringMat, 0, 0, 0, 6);

  if (charm.id === 'mini_key') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 12), mainMat);
    bow.position.set(0, -0.05, 0);
    pivot.add(bow);
    addBox(pivot, 0.01, 0.055, 0.008, 0, -0.088, 0, mainMat);
    addBox(pivot, 0.022, 0.01, 0.008, 0.008, -0.095, 0, accMat);
    addBox(pivot, 0.018, 0.008, 0.008, 0.006, -0.11, 0, accMat);
  } else if (charm.id === 'ban_hammer') {
    addCyl(pivot, 0.005, 0.005, 0.075, 0, -0.07, 0, accMat, 0, 0, 0, 6);
    addBox(pivot, 0.055, 0.032, 0.032, 0, -0.1, 0, mainMat);
  } else if (charm.id === 'ez_tag') {
    addBox(pivot, 0.052, 0.034, 0.01, 0, -0.06, 0, mainMat);
    addBox(pivot, 0.038, 0.018, 0.013, 0, -0.06, 0, accMat);
  } else if (charm.id === 'subspace_star') {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), mainMat);
    star.position.set(0, -0.068, 0);
    pivot.add(star);
  } else if (charm.id === 'crown') {
    addCyl(pivot, 0.026, 0.022, 0.028, 0, -0.065, 0, mainMat, 0, 0, 0, 8);
    addBox(pivot, 0.01, 0.018, 0.01, -0.015, -0.048, 0, accMat);
    addBox(pivot, 0.01, 0.018, 0.01, 0.015, -0.048, 0, accMat);
  } else {
    addBox(pivot, 0.038, 0.042, 0.032, 0, -0.068, 0, mainMat);
    addBox(pivot, 0.026, 0.012, 0.035, 0, -0.062, 0, accMat);
  }

  return pivot;
}

export interface WeaponCosmeticOptions {
  namedSkinId?: string;
  wrapId?: string;
  charmId?: string;
  includeHands?: boolean;
  gunbladeBladeMode?: boolean;
}

export function buildWeapon3D(
  weapon: WeaponDef,
  options: WeaponCosmeticOptions = {}
): THREE.Group {
  const {
    namedSkinId = 'default',
    wrapId = 'default',
    charmId = 'none',
    includeHands = false,
    gunbladeBladeMode = false,
  } = options;

  const root = new THREE.Group();
  const app = getResolvedWeaponAppearance(weapon, namedSkinId, wrapId);
  const wrapTex = getWrapTexture(app.wrap);

  const materialOverride = (mat: THREE.MeshStandardMaterial) => {
    if (app.meshVariant === 'ak47' || app.meshVariant === 'pencil_rpg') mat.roughness = 0.42;
    else if (app.meshVariant === 'keyper' || app.meshVariant === 'keythe' || app.meshVariant === 'sheriff') {
      mat.roughness = 0.16;
      mat.metalness = 0.88;
    } else if (app.meshVariant === 'pixel') {
      mat.roughness = 0.18;
      mat.metalness = 0.1;
    }
    return mat;
  };

  const bodyMat = materialOverride(new THREE.MeshStandardMaterial({
    color: wrapTex ? '#ffffff' : app.body,
    map: wrapTex ?? undefined,
    roughness: app.wrap.roughness,
    metalness: app.wrap.metalness,
    transparent: !!app.wrap.translucent,
    opacity: app.wrap.translucent ? 0.48 : 1.0,
  }));

  const trimMat = new THREE.MeshStandardMaterial({
    color: app.trim,
    roughness: Math.min(0.85, app.wrap.roughness + 0.12),
    metalness: Math.max(0.2, app.wrap.metalness * 0.7),
    transparent: !!app.wrap.translucent,
    opacity: app.wrap.translucent ? 0.62 : 1.0,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: app.accent,
    roughness: 0.28,
    metalness: 0.5,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: app.glow,
    emissive: app.glow,
    emissiveIntensity: 0.9,
    roughness: 0.18,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: app.accent,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.65,
  });

  const mv = app.meshVariant;

  const buildSingleUnit = (target: THREE.Group) => {
    // ================= CUSTOM NAMED 3D SKINS =================
    if (weapon.id === 'assault_rifle' && mv === 'ak47') {
      const woodMat = new THREE.MeshStandardMaterial({
        color: wrapId === 'default' ? '#92400e' : app.trim,
        roughness: 0.6,
      });
      addBox(target, 0.095, 0.12, 0.42, 0, 0.02, -0.02, bodyMat); // stamped steel receiver
      addBox(target, 0.075, 0.11, 0.28, 0, -0.03, 0.3, woodMat, 0.14, 0, 0); // wooden stock
      addBox(target, 0.085, 0.09, 0.26, 0, 0.02, -0.34, woodMat); // wooden handguard
      addCyl(target, 0.018, 0.018, 0.28, 0, 0.03, -0.58, bodyMat); // barrel
      addCyl(target, 0.014, 0.014, 0.2, 0, 0.07, -0.5, bodyMat); // gas tube
      addBox(target, 0.02, 0.06, 0.03, 0, 0.06, -0.68, bodyMat); // AK front sight post
      addBox(target, 0.068, 0.21, 0.095, 0, -0.13, -0.14, accentMat, 0.32, 0, 0); // banana mag
      addBox(target, 0.06, 0.15, 0.07, 0, -0.1, 0.09, woodMat, -0.22, 0, 0);
      return;
    }

    if (weapon.id === 'assault_rifle' && mv === 'aug') {
      addBox(target, 0.1, 0.145, 0.64, 0, 0.01, 0.05, bodyMat);
      addBox(target, 0.075, 0.065, 0.34, 0, 0.105, -0.02, trimMat); // AUG top optic housing
      addCyl(target, 0.025, 0.025, 0.24, 0, 0.135, -0.03, accentMat); // optic tube
      addBox(target, 0.022, 0.028, 0.07, 0, 0.135, -0.17, glowMat); // illuminated dot front
      addCyl(target, 0.019, 0.019, 0.34, 0, 0.02, -0.42, trimMat);
      addCyl(target, 0.025, 0.025, 0.06, 0, 0.02, -0.58, accentMat); // flash hider
      addBox(target, 0.048, 0.13, 0.052, 0, -0.085, -0.26, trimMat, 0.15, 0, 0); // foregrip
      addBox(target, 0.07, 0.19, 0.09, 0, -0.12, 0.25, accentMat, 0.12, 0, 0); // bullpup mag
      for (let i = 0; i < 4; i++) addBox(target, 0.102, 0.008, 0.015, 0, 0.045, -0.16 - i * 0.045, trimMat); // side vent ribs
      addBox(target, 0.06, 0.14, 0.07, 0, -0.09, -0.02, trimMat, -0.18, 0, 0);
      return;
    }

    if (weapon.id === 'assault_rifle' && mv === 'boneclaw') {
      // Haunted skeletal bone ribs around cursed rifle!
      addBox(target, 0.085, 0.115, 0.46, 0, 0.02, -0.02, bodyMat);
      addBox(target, 0.065, 0.1, 0.24, 0, -0.02, 0.28, trimMat, 0.12, 0, 0);
      addCyl(target, 0.02, 0.02, 0.26, 0, 0.03, -0.42, trimMat);
      for (let i = 0; i < 4; i++) {
        const zPos = -0.06 - i * 0.11;
        addBox(target, 0.16, 0.025, 0.036, 0, 0.1, zPos, bodyMat, 0, 0, i % 2 ? 0.35 : -0.35);
        addBox(target, 0.05, 0.08, 0.034, 0.088, 0.01, zPos, bodyMat, 0, 0, -0.4);
        addBox(target, 0.05, 0.08, 0.034, -0.088, 0.01, zPos, bodyMat, 0, 0, 0.4);
      }
      addCyl(target, 0.002, 0.035, 0.18, 0, 0.04, -0.62, glowMat, -Math.PI / 2, 0, 0, 4);
      addBox(target, 0.06, 0.18, 0.08, 0, -0.12, -0.14, accentMat, 0.24, 0, 0);
      return;
    }

    if (weapon.id === 'energy_rifle' && mv === 'apex') {
      // Angular black/red Apex Rifle with glowing orange plasma coil!
      addBox(target, 0.12, 0.15, 0.56, 0, 0.02, -0.06, bodyMat);
      addBox(target, 0.1, 0.075, 0.3, 0, 0.14, -0.02, trimMat, -0.18, 0, 0);
      addBox(target, 0.12, 0.045, 0.52, 0, 0.02, -0.18, glowMat);
      addBox(target, 0.145, 0.1, 0.12, 0, 0.04, -0.45, trimMat);
      addCyl(target, 0.038, 0.038, 0.06, 0, 0.04, -0.52, glowMat);
      for (let i = 0; i < 3; i++) addBox(target, 0.13, 0.018, 0.028, 0, 0.1, -0.16 - i * 0.08, accentMat);
      addBox(target, 0.07, 0.17, 0.09, 0, -0.12, -0.14, trimMat, 0.2, 0, 0);
      return;
    }

    if (weapon.id === 'gunblade' && mv === 'hyper') {
      // Sleek white-cyan sci-fi Hyper Gunblade!
      addBox(target, 0.09, 0.13, 0.38, 0, 0.02, 0.02, bodyMat);
      addCyl(target, 0.045, 0.045, 0.16, 0, 0.03, -0.04, glowMat);
      addBox(target, 0.024, 0.085, 0.72, 0, 0.09, -0.42, glassMat, -0.15, 0, 0);
      addBox(target, 0.026, 0.015, 0.7, 0, 0.13, -0.43, glowMat, -0.15, 0, 0);
      addBox(target, 0.055, 0.16, 0.065, 0, -0.09, 0.16, trimMat, -0.28, 0, 0);
      return;
    }

    if (weapon.id === 'katana' && mv === 'lightning') {
      // Zig-zag Electric Lightning Katana!
      addCyl(target, 0.022, 0.022, 0.26, 0, -0.06, 0.08, trimMat, 0.55, 0, 0);
      addBox(target, 0.08, 0.025, 0.08, 0, 0.04, -0.02, accentMat, 0.55, 0, 0);
      for (let i = 0; i < 5; i++) {
        const t = i / 5;
        addBox(
          target,
          0.018,
          0.05,
          0.19,
          i % 2 ? 0.018 : -0.018,
          0.1 + t * 0.38,
          -0.1 - t * 0.56,
          i % 2 ? bodyMat : glowMat,
          0.55,
          0,
          i % 2 ? 0.16 : -0.16
        );
      }
      return;
    }

    if (weapon.id === 'revolver' && mv === 'sheriff') {
      // Golden Sheriff six-shooter with engraved cylinder & star badge!
      addBox(target, 0.068, 0.082, 0.34, 0, 0.06, -0.14, bodyMat);
      addCyl(target, 0.058, 0.058, 0.13, 0, 0.04, 0.02, accentMat);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), glowMat);
      star.position.set(0.065, 0.055, 0.02);
      target.add(star);
      addBox(target, 0.064, 0.17, 0.078, 0, -0.075, 0.12, trimMat, -0.34, 0, 0);
      addBox(target, 0.018, 0.025, 0.12, 0, 0.115, -0.19, trimMat);
      return;
    }

    if (weapon.id === 'shotgun' && mv === 'balloon') {
      // Glossy inflated Balloon Shotgun!
      const balloonMat = new THREE.MeshStandardMaterial({
        color: app.body,
        roughness: 0.12,
        metalness: 0.15,
      });
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), balloonMat);
      b1.scale.set(0.8, 0.7, 2.4);
      b1.position.set(0, 0.05, -0.06);
      target.add(b1);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), accentMat);
      b2.scale.set(0.8, 0.6, 1.15);
      b2.position.set(0, -0.03, 0.25);
      target.add(b2);
      addCyl(target, 0.032, 0.032, 0.14, 0, 0.05, -0.33, trimMat);
      return;
    }

    if (weapon.id === 'knife' && mv === 'balisong') {
      // Spinning Butterfly Knife (Balisong) with split handles!
      addBox(target, 0.016, 0.035, 0.22, -0.034, -0.02, 0.12, trimMat, 0.25, 0, -0.18);
      addBox(target, 0.016, 0.035, 0.22, 0.034, -0.02, 0.12, trimMat, 0.25, 0, 0.18);
      addCyl(target, 0.016, 0.016, 0.1, 0, 0.045, 0.01, accentMat, 0, Math.PI / 2, 0);
      addBox(target, 0.038, 0.01, 0.34, 0, 0.16, -0.15, bodyMat, 0.3, 0, 0);
      addCyl(target, 0.002, 0.035, 0.18, 0, 0.27, -0.2, bodyMat, -Math.PI / 2 + 0.3, 0, 0, 4);
      return;
    }

    // Universal named skin mesh variants transform silhouette for ANY weapon!
    if (mv === 'pixel') {
      addBox(target, 0.15, 0.13, 0.44, 0, 0.03, -0.08, bodyMat);
      addBox(target, 0.05, 0.06, 0.32, 0, 0.04, -0.45, trimMat);
      addBox(target, 0.16, 0.12, 0.18, 0, -0.08, 0.2, accentMat);
      addBox(target, 0.06, 0.06, 0.08, 0, 0.12, -0.02, glowMat);
      return;
    }
    if (mv === 'key' && weapon.id !== 'sniper' && weapon.id !== 'scythe') {
      addBox(target, 0.08, 0.08, 0.48, 0, 0.03, -0.09, bodyMat);
      addBox(target, 0.05, 0.12, 0.06, 0, -0.12, -0.26, accentMat);
      addBox(target, 0.05, 0.09, 0.06, 0, -0.1, -0.36, accentMat);
      return;
    }

    if (mv === 'gothic') {
      // Dark iron gothic spikes & cross motif
      addBox(target, 0.045, 0.25, 0.04, 0, 0.16, -0.12, accentMat, 0, 0, 0);
      addBox(target, 0.18, 0.04, 0.04, 0, 0.21, -0.12, accentMat);
      addCyl(target, 0.002, 0.03, 0.12, 0, 0.3, -0.12, glowMat, 0, 0, 0, 4);
    }

    if (weapon.id === 'sniper' && mv === 'keyper') {
      // Giant Golden Key Sniper!
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 8, 18), bodyMat);
      bow.rotation.y = Math.PI / 2;
      bow.position.set(0, 0.02, 0.3);
      target.add(bow);
      addCyl(target, 0.032, 0.032, 1.05, 0, 0.03, -0.34, bodyMat);
      addBox(target, 0.04, 0.11, 0.08, 0, -0.05, -0.72, accentMat);
      addBox(target, 0.04, 0.08, 0.06, 0, -0.04, -0.83, accentMat);
      addCyl(target, 0.04, 0.04, 0.32, 0, 0.13, -0.08, trimMat);
      addCyl(target, 0.038, 0.038, 0.01, 0, 0.13, -0.245, glowMat);
      return;
    }

    if (weapon.id === 'rpg' && mv === 'pencil_rpg') {
      // Iconic Yellow #2 Pencil Launcher!
      const pinkEraser = new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.6 });
      const ferruleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.2 });
      const woodCone = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.65 });
      const graphiteMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4 });
      addCyl(target, 0.065, 0.065, 0.14, 0, 0.04, 0.36, pinkEraser, Math.PI / 2, 0, 0, 6);
      addCyl(target, 0.067, 0.067, 0.08, 0, 0.04, 0.25, ferruleMat, Math.PI / 2, 0, 0, 8);
      addCyl(target, 0.064, 0.064, 0.68, 0, 0.04, -0.13, bodyMat, Math.PI / 2, 0, 0, 6);
      addCyl(target, 0.02, 0.064, 0.18, 0, 0.04, -0.56, woodCone, -Math.PI / 2, 0, 0, 6);
      addCyl(target, 0.002, 0.02, 0.07, 0, 0.04, -0.68, graphiteMat, -Math.PI / 2, 0, 0, 6);
      addBox(target, 0.06, 0.15, 0.07, 0, -0.09, -0.08, trimMat, -0.15, 0, 0);
      return;
    }

    if (weapon.id === 'handgun' && mv === 'finger_gun') {
      // Iconic Roblox Hand Gun (Finger Gun + Diamond Ring)!
      const yellowMat = new THREE.MeshStandardMaterial({ color: '#fcd34d', roughness: 0.45 });
      addBox(target, 0.14, 0.14, 0.18, 0, 0.0, 0.02, yellowMat); // palm
      addBox(target, 0.055, 0.055, 0.24, 0.03, 0.04, -0.18, yellowMat); // pointing index finger
      addBox(target, 0.055, 0.12, 0.055, -0.03, 0.11, 0.02, yellowMat, -0.2, 0, 0); // raised thumb hammer
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 6, 12), glowMat);
      ring.position.set(0.03, 0.04, -0.09);
      target.add(ring);
      return;
    }

    if (weapon.id === 'exogun' && mv === 'wondergun') {
      // Retro Sci-Fi Raygun (Wondergun)!
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), bodyMat);
      dome.scale.set(0.85, 0.85, 1.55);
      dome.position.set(0, 0.06, -0.04);
      target.add(dome);
      addCyl(target, 0.022, 0.035, 0.24, 0, 0.06, -0.26, trimMat);
      addCyl(target, 0.065, 0.065, 0.015, 0, 0.06, -0.22, accentMat);
      addCyl(target, 0.05, 0.05, 0.015, 0, 0.06, -0.29, accentMat);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), glowMat);
      tip.position.set(0, 0.06, -0.39);
      target.add(tip);
      addBox(target, 0.03, 0.09, 0.14, 0, 0.15, -0.02, accentMat, 0.25, 0, 0); // raygun top fin
      addBox(target, 0.06, 0.16, 0.075, 0, -0.07, 0.05, trimMat, -0.26, 0, 0);
      return;
    }

    if (weapon.id === 'knife' && mv === 'karambit') {
      // Iconic Curved Karambit Claw + Finger Ring!
      const fingerRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.012, 8, 16), trimMat);
      fingerRing.rotation.y = Math.PI / 2;
      fingerRing.position.set(0, -0.07, 0.11);
      target.add(fingerRing);
      addBox(target, 0.032, 0.045, 0.14, 0, -0.01, 0.03, trimMat, 0.45, 0, 0);
      // Curved claw segments
      addBox(target, 0.016, 0.055, 0.16, 0, 0.08, -0.06, bodyMat, 0.7, 0, 0);
      addCyl(target, 0.002, 0.036, 0.18, 0, 0.16, -0.17, bodyMat, -Math.PI / 2 + 0.15, 0, 0, 4);
      addBox(target, 0.019, 0.012, 0.15, 0, 0.09, -0.07, glowMat, 0.7, 0, 0);
      return;
    }

    if (weapon.id === 'katana' && mv === 'saber') {
      // Glowing Plasma Laser Saber!
      addCyl(target, 0.026, 0.026, 0.26, 0, -0.06, 0.08, trimMat, 0.55, 0, 0);
      addCyl(target, 0.036, 0.036, 0.03, 0, 0.04, -0.01, accentMat, 0.55, 0, 0);
      // Inner white core + glowing outer plasma tube
      const coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      addCyl(target, 0.014, 0.012, 0.82, 0, 0.28, -0.35, coreMat, 0.55 + Math.PI / 2, 0, 0, 8);
      const auraMat = new THREE.MeshBasicMaterial({
        color: app.glow,
        transparent: true,
        opacity: 0.52,
      });
      addCyl(target, 0.03, 0.026, 0.84, 0, 0.28, -0.35, auraMat, 0.55 + Math.PI / 2, 0, 0, 10);
      return;
    }

    if (weapon.id === 'scythe' && mv === 'keythe') {
      // Legendary Golden Key Scythe!
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 8, 16), bodyMat);
      bow.position.set(0, -0.22, 0.18);
      target.add(bow);
      addCyl(target, 0.026, 0.026, 0.94, 0, 0.14, -0.12, bodyMat, 0.45, 0, 0);
      addBox(target, 0.035, 0.12, 0.52, -0.2, 0.48, -0.36, accentMat, 0.1, 0.55, 0.15);
      addBox(target, 0.04, 0.06, 0.14, -0.3, 0.38, -0.44, glowMat, 0.1, 0.55, 0.15);
      return;
    }

    if (weapon.id === 'medkit' && mv === 'briefcase') {
      addBox(target, 0.34, 0.24, 0.1, 0, 0.02, -0.06, bodyMat);
      addBox(target, 0.35, 0.025, 0.11, 0, 0.02, -0.06, trimMat);
      addBox(target, 0.04, 0.05, 0.115, -0.09, 0.04, -0.06, accentMat);
      addBox(target, 0.04, 0.05, 0.115, 0.09, 0.04, -0.06, accentMat);
      addBox(target, 0.12, 0.04, 0.03, 0, 0.16, -0.06, trimMat);
      return;
    }

    if (weapon.id === 'medkit' && mv === 'laptop') {
      addBox(target, 0.32, 0.02, 0.22, 0, -0.06, -0.06, bodyMat); // keyboard base
      addBox(target, 0.32, 0.21, 0.02, 0, 0.04, -0.16, bodyMat, -0.2, 0, 0); // open screen
      addBox(target, 0.28, 0.17, 0.022, 0, 0.04, -0.158, glowMat, -0.2, 0, 0); // glowing display
      return;
    }

    // ================= BASE 53 RIVALS WEAPON MODELS =================
    switch (weapon.id) {
      case 'assault_rifle': {
        addBox(target, 0.095, 0.125, 0.46, 0, 0.02, -0.05, bodyMat);
        addBox(target, 0.078, 0.11, 0.26, 0, -0.02, 0.28, trimMat);
        addBox(target, 0.072, 0.072, 0.34, 0, 0.03, -0.42, trimMat);
        addCyl(target, 0.02, 0.02, 0.22, 0, 0.03, -0.64, accentMat);
        addBox(target, 0.068, 0.19, 0.088, 0, -0.12, -0.14, accentMat, 0.22, 0, 0);
        addBox(target, 0.062, 0.15, 0.07, 0, -0.1, 0.08, trimMat, -0.2, 0, 0);
        addBox(target, 0.078, 0.062, 0.14, 0, 0.11, -0.04, trimMat);
        addBox(target, 0.048, 0.032, 0.02, 0, 0.11, -0.04, glowMat);
        break;
      }

      case 'sniper': {
        addBox(target, 0.09, 0.11, 0.48, 0, 0.01, -0.02, bodyMat);
        addBox(target, 0.08, 0.13, 0.32, 0, -0.02, 0.34, bodyMat);
        addCyl(target, 0.022, 0.026, 0.68, 0, 0.03, -0.56, trimMat);
        addBox(target, 0.058, 0.058, 0.1, 0, 0.03, -0.9, accentMat);
        addCyl(target, 0.04, 0.04, 0.36, 0, 0.13, -0.06, trimMat);
        addCyl(target, 0.05, 0.04, 0.08, 0, 0.13, -0.25, accentMat);
        addCyl(target, 0.038, 0.038, 0.01, 0, 0.13, -0.295, glowMat);
        addBox(target, 0.03, 0.05, 0.04, 0, 0.08, -0.14, trimMat);
        addBox(target, 0.03, 0.05, 0.04, 0, 0.08, 0.02, trimMat);
        addBox(target, 0.068, 0.12, 0.12, 0, -0.09, -0.08, trimMat);
        addBox(target, 0.06, 0.14, 0.07, 0, -0.09, 0.12, trimMat, -0.2, 0, 0);
        break;
      }

      case 'shotgun': {
        addBox(target, 0.098, 0.12, 0.38, 0, 0.02, 0.0, bodyMat);
        addBox(target, 0.078, 0.12, 0.3, 0, -0.04, 0.3, trimMat, 0.14, 0, 0);
        addCyl(target, 0.026, 0.026, 0.52, 0, 0.05, -0.44, bodyMat);
        addCyl(target, 0.024, 0.024, 0.46, 0, 0.0, -0.41, trimMat);
        addBox(target, 0.092, 0.082, 0.22, 0, -0.01, -0.36, trimMat);
        addBox(target, 0.02, 0.048, 0.038, 0.054, 0.03, -0.05, accentMat);
        addBox(target, 0.02, 0.048, 0.038, 0.054, 0.03, 0.02, accentMat);
        break;
      }

      case 'burst_rifle': {
        addBox(target, 0.098, 0.14, 0.62, 0, 0.01, 0.04, bodyMat);
        addBox(target, 0.068, 0.09, 0.38, 0, 0.12, -0.02, trimMat);
        addCyl(target, 0.02, 0.02, 0.24, 0, 0.02, -0.38, trimMat);
        addBox(target, 0.048, 0.048, 0.07, 0, 0.02, -0.5, accentMat);
        addBox(target, 0.068, 0.18, 0.09, 0, -0.12, 0.24, accentMat);
        addBox(target, 0.062, 0.14, 0.07, 0, -0.1, -0.02, trimMat, -0.18, 0, 0);
        break;
      }

      case 'wildcat': {
        // Authentic RIVALS Wildcat tactical SMG!
        addBox(target, 0.09, 0.13, 0.4, 0, 0.03, -0.04, bodyMat);
        addBox(target, 0.04, 0.04, 0.2, 0, 0.04, 0.24, trimMat); // collapsible wire stock
        addBox(target, 0.05, 0.1, 0.03, 0, 0.02, 0.34, trimMat);
        addCyl(target, 0.022, 0.022, 0.2, 0, 0.03, -0.32, trimMat);
        addCyl(target, 0.03, 0.03, 0.12, 0, 0.03, -0.44, accentMat); // compensator
        addBox(target, 0.06, 0.22, 0.07, 0, -0.12, -0.12, accentMat, 0.18, 0, 0);
        addBox(target, 0.06, 0.14, 0.07, 0, -0.08, 0.08, trimMat, -0.2, 0, 0);
        break;
      }

      case 'bow': {
        addBox(target, 0.055, 0.2, 0.07, 0, 0, -0.15, trimMat);
        addBox(target, 0.042, 0.36, 0.055, 0, 0.24, -0.06, bodyMat, -0.32, 0, 0);
        addBox(target, 0.042, 0.36, 0.055, 0, -0.24, -0.06, bodyMat, 0.32, 0, 0);
        addCyl(target, 0.005, 0.005, 0.78, 0, 0, 0.04, accentMat, 0, 0, 0);
        addCyl(target, 0.011, 0.011, 0.62, 0, 0.02, -0.22, accentMat);
        addCyl(target, 0.002, 0.032, 0.1, 0, 0.02, -0.56, glowMat, -Math.PI / 2, 0, 0, 4);
        break;
      }

      case 'crossbow': {
        addBox(target, 0.088, 0.1, 0.58, 0, 0.01, -0.04, bodyMat);
        addBox(target, 0.068, 0.12, 0.24, 0, -0.03, 0.3, trimMat);
        addBox(target, 0.56, 0.038, 0.068, 0, 0.03, -0.32, accentMat);
        addCyl(target, 0.028, 0.028, 0.2, 0, 0.1, -0.04, trimMat);
        addCyl(target, 0.013, 0.013, 0.38, 0, 0.06, -0.28, glowMat);
        break;
      }

      case 'rpg': {
        addCyl(target, 0.052, 0.052, 0.85, 0, 0.04, -0.05, bodyMat);
        addCyl(target, 0.072, 0.052, 0.14, 0, 0.04, 0.4, trimMat);
        addCyl(target, 0.01, 0.092, 0.22, 0, 0.04, -0.64, accentMat, -Math.PI / 2, 0, 0, 8);
        addCyl(target, 0.092, 0.048, 0.12, 0, 0.04, -0.48, accentMat, -Math.PI / 2, 0, 0, 8);
        addBox(target, 0.058, 0.15, 0.068, 0, -0.09, -0.08, trimMat, -0.15, 0, 0);
        addBox(target, 0.058, 0.13, 0.068, 0, -0.08, -0.28, trimMat);
        break;
      }

      case 'gunblade': {
        const sub = new THREE.Group();
        addBox(sub, 0.078, 0.11, 0.34, 0, 0.02, 0.04, trimMat);
        addCyl(sub, 0.044, 0.044, 0.12, 0, 0.02, -0.02, accentMat);
        addBox(sub, 0.062, 0.16, 0.078, 0, -0.09, 0.16, trimMat, -0.28, 0, 0);
        addBox(sub, 0.026, 0.14, 0.62, 0, 0.01, -0.42, bodyMat);
        addBox(sub, 0.03, 0.03, 0.6, 0, 0.07, -0.41, glowMat);
        if (gunbladeBladeMode) {
          // Raised diagonal sword-stance when Gunblade transforms to Blade Mode!
          sub.rotation.set(0.52, 0.18, -0.25);
          sub.position.set(-0.04, 0.08, 0.06);
        }
        target.add(sub);
        break;
      }

      case 'energy_rifle': {
        addBox(target, 0.105, 0.135, 0.58, 0, 0.02, -0.06, bodyMat);
        addBox(target, 0.078, 0.12, 0.24, 0, -0.01, 0.28, trimMat);
        addBox(target, 0.115, 0.042, 0.48, 0, 0.03, -0.16, glowMat);
        addBox(target, 0.088, 0.088, 0.18, 0, 0.02, -0.44, glowMat);
        addBox(target, 0.078, 0.068, 0.2, 0, 0.12, -0.04, trimMat);
        addBox(target, 0.068, 0.16, 0.088, 0, -0.11, -0.1, accentMat, 0.2, 0, 0);
        break;
      }

      case 'grenade_launcher': {
        addBox(target, 0.088, 0.11, 0.26, 0, 0.01, 0.16, trimMat);
        addCyl(target, 0.125, 0.125, 0.24, 0, 0.01, -0.06, bodyMat, Math.PI / 2, 0, 0, 8);
        addCyl(target, 0.13, 0.13, 0.04, 0, 0.01, -0.06, accentMat, Math.PI / 2, 0, 0, 8);
        addCyl(target, 0.052, 0.052, 0.36, 0, 0.04, -0.34, bodyMat);
        addCyl(target, 0.06, 0.06, 0.06, 0, 0.04, -0.51, accentMat);
        addBox(target, 0.062, 0.15, 0.068, 0, -0.1, 0.12, trimMat, -0.2, 0, 0);
        break;
      }

      case 'minigun': {
        addBox(target, 0.18, 0.2, 0.34, 0, -0.02, 0.08, bodyMat);
        addBox(target, 0.16, 0.16, 0.2, 0, -0.18, 0.06, accentMat);
        addBox(target, 0.14, 0.03, 0.18, 0, 0.13, 0.04, trimMat);
        const barrelSpinner = new THREE.Group();
        barrelSpinner.name = 'minigunBarrels';
        barrelSpinner.position.set(0, -0.01, -0.36);
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          addCyl(
            barrelSpinner,
            0.014,
            0.014,
            0.56,
            Math.cos(ang) * 0.052,
            Math.sin(ang) * 0.052,
            0,
            trimMat
          );
        }
        addCyl(barrelSpinner, 0.078, 0.078, 0.04, 0, 0, 0.02, bodyMat);
        addCyl(barrelSpinner, 0.08, 0.08, 0.05, 0, 0, -0.22, accentMat);
        target.add(barrelSpinner);
        break;
      }

      case 'paintball_gun': {
        addBox(target, 0.088, 0.11, 0.42, 0, 0.01, -0.04, bodyMat);
        addCyl(target, 0.026, 0.026, 0.32, 0, 0.02, -0.38, accentMat);
        const hopper = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), accentMat);
        hopper.scale.set(0.85, 0.75, 1.25);
        hopper.position.set(0, 0.16, -0.04);
        target.add(hopper);
        addCyl(target, 0.046, 0.046, 0.26, 0, -0.09, 0.22, trimMat);
        addBox(target, 0.058, 0.15, 0.068, 0, -0.09, 0.02, bodyMat);
        break;
      }

      case 'flamethrower': {
        addBox(target, 0.105, 0.12, 0.48, 0, 0.0, -0.08, trimMat);
        addCyl(target, 0.062, 0.062, 0.28, -0.05, -0.02, 0.22, bodyMat, 0, 0, 0);
        addCyl(target, 0.062, 0.062, 0.28, 0.05, -0.02, 0.22, accentMat, 0, 0, 0);
        addCyl(target, 0.044, 0.044, 0.2, 0, 0.01, -0.4, bodyMat);
        addCyl(target, 0.01, 0.038, 0.12, 0, 0.01, -0.56, glowMat, -Math.PI / 2, 0, 0, 6);
        break;
      }

      case 'permafrost': {
        addBox(target, 0.098, 0.13, 0.62, 0, 0.01, -0.08, bodyMat);
        addBox(target, 0.078, 0.11, 0.24, 0, -0.02, 0.28, trimMat);
        addBox(target, 0.108, 0.038, 0.56, 0, 0.02, -0.18, glowMat);
        for (let i = 0; i < 4; i++) {
          addCyl(
            target,
            0.003,
            0.036,
            0.14,
            0,
            0.12,
            0.04 - i * 0.13,
            glowMat,
            -0.35,
            0,
            0,
            4
          );
        }
        addCyl(target, 0.004, 0.042, 0.22, 0, 0.01, -0.5, glowMat, -Math.PI / 2, 0, 0, 5);
        break;
      }

      case 'distortion': {
        addBox(target, 0.115, 0.15, 0.44, 0, 0.01, 0.04, bodyMat);
        addBox(target, 0.078, 0.12, 0.2, 0, -0.02, 0.3, trimMat);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), glowMat);
        core.position.set(0, 0.02, -0.34);
        target.add(core);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.015, 8, 18), accentMat);
        ring.position.set(0, 0.02, -0.34);
        ring.rotation.x = Math.PI / 3;
        target.add(ring);
        break;
      }

      case 'scepter': {
        addCyl(target, 0.025, 0.021, 0.78, 0, 0, -0.08, bodyMat);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), glowMat);
        orb.position.set(0, 0.02, -0.52);
        target.add(orb);
        addBox(target, 0.14, 0.038, 0.038, 0, 0.02, -0.44, trimMat);
        break;
      }

      case 'handgun': {
        addBox(target, 0.072, 0.088, 0.32, 0, 0.05, -0.06, bodyMat);
        addBox(target, 0.066, 0.038, 0.3, 0, 0.0, -0.05, trimMat);
        addBox(target, 0.062, 0.16, 0.078, 0, -0.08, 0.05, trimMat, -0.22, 0, 0);
        addBox(target, 0.028, 0.02, 0.028, 0, 0.1, -0.19, accentMat);
        break;
      }

      case 'exogun': {
        addBox(target, 0.088, 0.108, 0.38, 0, 0.05, -0.08, bodyMat);
        addBox(target, 0.096, 0.032, 0.32, 0, 0.05, -0.1, glowMat);
        addBox(target, 0.048, 0.068, 0.18, 0, 0.12, -0.04, trimMat, 0.2, 0, 0);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), glowMat);
        tip.position.set(0, 0.05, -0.29);
        target.add(tip);
        addBox(target, 0.062, 0.16, 0.078, 0, -0.08, 0.06, trimMat, -0.24, 0, 0);
        break;
      }

      case 'revolver': {
        addBox(target, 0.058, 0.072, 0.32, 0, 0.06, -0.14, bodyMat);
        addCyl(target, 0.052, 0.052, 0.11, 0, 0.04, 0.02, accentMat);
        addBox(target, 0.058, 0.16, 0.078, 0, -0.07, 0.12, trimMat, -0.32, 0, 0);
        break;
      }

      case 'uzi': {
        addBox(target, 0.082, 0.118, 0.32, 0, 0.05, -0.04, bodyMat);
        addCyl(target, 0.02, 0.02, 0.12, 0, 0.05, -0.24, trimMat);
        addBox(target, 0.062, 0.24, 0.072, 0, -0.1, -0.02, trimMat);
        addBox(target, 0.065, 0.08, 0.075, 0, -0.19, -0.02, accentMat);
        break;
      }

      case 'shorty': {
        addCyl(target, 0.028, 0.028, 0.36, -0.026, 0.05, -0.12, bodyMat);
        addCyl(target, 0.028, 0.028, 0.36, 0.026, 0.05, -0.12, bodyMat);
        addBox(target, 0.088, 0.068, 0.18, 0, 0.01, -0.08, accentMat);
        addBox(target, 0.068, 0.15, 0.12, 0, -0.06, 0.1, trimMat, -0.4, 0, 0);
        break;
      }

      case 'spray': {
        addBox(target, 0.078, 0.098, 0.34, 0, 0.05, -0.06, bodyMat);
        addBox(target, 0.052, 0.15, 0.058, 0, -0.07, -0.14, accentMat);
        addBox(target, 0.062, 0.15, 0.072, 0, -0.07, 0.06, trimMat, -0.2, 0, 0);
        break;
      }

      case 'daggers': {
        addCyl(target, 0.02, 0.02, 0.14, 0, 0.0, 0.08, trimMat);
        addBox(target, 0.095, 0.024, 0.028, 0, 0.0, 0.01, accentMat);
        addCyl(target, 0.003, 0.034, 0.28, 0, 0.0, -0.14, bodyMat, -Math.PI / 2, 0, 0, 4);
        break;
      }

      case 'flare_gun': {
        addBox(target, 0.082, 0.108, 0.26, 0, 0.05, -0.05, bodyMat);
        addCyl(target, 0.05, 0.044, 0.14, 0, 0.05, -0.2, accentMat);
        addBox(target, 0.062, 0.16, 0.078, 0, -0.07, 0.06, trimMat, -0.28, 0, 0);
        break;
      }

      case 'energy_pistols': {
        addBox(target, 0.072, 0.098, 0.32, 0, 0.04, -0.06, bodyMat);
        addBox(target, 0.08, 0.03, 0.28, 0, 0.05, -0.08, glowMat);
        addBox(target, 0.058, 0.15, 0.068, 0, -0.07, 0.05, trimMat, -0.22, 0, 0);
        break;
      }

      case 'slingshot': {
        addCyl(target, 0.024, 0.024, 0.2, 0, -0.08, 0, bodyMat, 0, 0, 0);
        addCyl(target, 0.02, 0.02, 0.18, -0.06, 0.06, 0, bodyMat, 0, 0, 0.45);
        addCyl(target, 0.02, 0.02, 0.18, 0.06, 0.06, 0, bodyMat, 0, 0, -0.45);
        addBox(target, 0.2, 0.018, 0.018, 0, 0.12, 0.04, trimMat);
        const marble = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), accentMat);
        marble.position.set(0, 0.12, 0.05);
        target.add(marble);
        break;
      }

      case 'warper': {
        addBox(target, 0.082, 0.108, 0.34, 0, 0.04, -0.06, bodyMat);
        const rift = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), glowMat);
        rift.position.set(0, 0.06, -0.26);
        target.add(rift);
        addBox(target, 0.062, 0.16, 0.078, 0, -0.08, 0.06, trimMat, -0.24, 0, 0);
        break;
      }

      case 'glass_cannon': {
        addBox(target, 0.125, 0.145, 0.42, 0, 0.05, -0.08, glassMat);
        addBox(target, 0.068, 0.068, 0.38, 0, 0.05, -0.1, glowMat);
        addBox(target, 0.068, 0.16, 0.078, 0, -0.08, 0.06, trimMat, -0.22, 0, 0);
        break;
      }

      case 'fists': {
        addBox(target, 0.145, 0.145, 0.18, 0, 0.0, -0.06, bodyMat);
        addBox(target, 0.15, 0.15, 0.05, 0, 0.0, 0.02, accentMat);
        break;
      }

      case 'katana': {
        addCyl(target, 0.023, 0.023, 0.26, 0, -0.06, 0.08, trimMat, 0.55, 0, 0);
        addCyl(target, 0.062, 0.062, 0.02, 0, 0.04, -0.02, accentMat, 0.55, 0, 0);
        addBox(target, 0.017, 0.052, 0.78, 0, 0.26, -0.34, bodyMat, 0.55, 0, 0);
        addBox(target, 0.02, 0.013, 0.76, 0, 0.28, -0.35, glowMat, 0.55, 0, 0);
        break;
      }

      case 'scythe': {
        addCyl(target, 0.023, 0.023, 0.92, 0, 0.12, -0.12, bodyMat, 0.45, 0, 0);
        addBox(target, 0.024, 0.098, 0.48, -0.18, 0.46, -0.36, trimMat, 0.1, 0.55, 0.15);
        addBox(target, 0.028, 0.028, 0.48, -0.18, 0.42, -0.37, glowMat, 0.1, 0.55, 0.15);
        break;
      }

      case 'knife':
      case 'glast_shard': {
        addCyl(target, 0.02, 0.02, 0.16, 0, -0.03, 0.06, trimMat, 0.4, 0, 0);
        addBox(target, 0.088, 0.024, 0.028, 0, 0.02, 0.0, accentMat, 0.4, 0, 0);
        addCyl(
          target,
          0.003,
          0.036,
          0.32,
          0,
          0.12,
          -0.12,
          weapon.id === 'glast_shard' ? glowMat : bodyMat,
          -Math.PI / 2 + 0.4,
          0,
          0,
          4
        );
        break;
      }

      case 'chainsaw': {
        addBox(target, 0.175, 0.175, 0.28, 0, 0.0, 0.06, bodyMat);
        addBox(target, 0.195, 0.028, 0.14, 0, 0.12, 0.04, trimMat);
        addBox(target, 0.034, 0.108, 0.54, 0, 0.0, -0.32, accentMat);
        addBox(target, 0.04, 0.122, 0.56, 0, 0.0, -0.32, trimMat);
        break;
      }

      case 'riot_shield': {
        addBox(target, 0.54, 0.72, 0.045, 0, 0.06, -0.18, bodyMat);
        addBox(target, 0.42, 0.2, 0.055, 0, 0.22, -0.18, glassMat);
        addBox(target, 0.46, 0.04, 0.055, 0, -0.06, -0.18, accentMat);
        break;
      }

      case 'battle_axe': {
        addCyl(target, 0.024, 0.024, 0.78, 0, 0.1, -0.08, trimMat, 0.42, 0, 0);
        addBox(target, 0.36, 0.2, 0.034, 0, 0.34, -0.22, bodyMat, 0.42, 0, 0);
        addBox(target, 0.38, 0.038, 0.038, 0, 0.34, -0.22, accentMat, 0.42, 0, 0);
        break;
      }

      case 'trowel': {
        addCyl(target, 0.023, 0.023, 0.16, 0, -0.02, 0.08, trimMat, 0.3, 0, 0);
        addBox(target, 0.14, 0.02, 0.26, 0, 0.04, -0.14, bodyMat, 0.15, 0, 0);
        addBox(target, 0.14, 0.07, 0.09, 0.12, 0.12, -0.18, accentMat);
        break;
      }

      case 'spear': {
        addCyl(target, 0.021, 0.021, 1.05, 0, 0.08, -0.22, trimMat, 0.25, 0, 0);
        addCyl(target, 0.003, 0.052, 0.26, 0, 0.22, -0.78, glowMat, -Math.PI / 2 + 0.25, 0, 0, 4);
        break;
      }

      case 'maul': {
        addCyl(target, 0.027, 0.027, 0.84, 0, 0.1, -0.1, trimMat, 0.42, 0, 0);
        addBox(target, 0.34, 0.2, 0.2, 0, 0.38, -0.24, bodyMat, 0.42, 0, 0);
        addBox(target, 0.36, 0.12, 0.12, 0, 0.38, -0.24, accentMat, 0.42, 0, 0);
        break;
      }

      case 'grenade': {
        const gBody = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), bodyMat);
        gBody.scale.set(0.9, 1.15, 0.9);
        target.add(gBody);
        addCyl(target, 0.038, 0.038, 0.06, 0, 0.13, 0, trimMat, 0, 0, 0);
        addBox(target, 0.02, 0.14, 0.038, 0.07, 0.06, 0, accentMat);
        break;
      }

      case 'medkit': {
        addBox(target, 0.3, 0.22, 0.12, 0, 0.02, -0.06, bodyMat);
        addBox(target, 0.05, 0.13, 0.13, 0, 0.02, -0.06, trimMat);
        addBox(target, 0.13, 0.05, 0.13, 0, 0.02, -0.06, trimMat);
        addBox(target, 0.12, 0.04, 0.04, 0, 0.15, -0.06, trimMat);
        break;
      }

      case 'subspace_tripmine': {
        const cage = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.24, 0.24),
          new THREE.MeshStandardMaterial({ color: app.body, wireframe: true })
        );
        cage.position.set(0, 0.04, -0.08);
        target.add(cage);
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), glowMat);
        star.position.set(0, 0.04, -0.08);
        target.add(star);
        break;
      }

      case 'freeze_ray': {
        addBox(target, 0.088, 0.108, 0.32, 0, 0.04, -0.06, bodyMat);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), glowMat);
        bulb.position.set(0, 0.11, -0.06);
        target.add(bulb);
        addCyl(target, 0.052, 0.052, 0.02, 0, 0.04, -0.25, accentMat);
        addCyl(target, 0.038, 0.038, 0.02, 0, 0.04, -0.31, glowMat);
        addBox(target, 0.058, 0.14, 0.068, 0, -0.07, 0.04, bodyMat, -0.2, 0, 0);
        break;
      }

      case 'molotov': {
        addCyl(target, 0.072, 0.072, 0.22, 0, -0.02, -0.04, bodyMat, 0, 0, 0);
        addCyl(target, 0.028, 0.048, 0.1, 0, 0.13, -0.04, bodyMat, 0, 0, 0);
        addCyl(target, 0.01, 0.038, 0.1, 0, 0.22, -0.04, glowMat, 0, 0, 0.2, 5);
        break;
      }

      case 'flashbang':
      case 'smoke_grenade': {
        addCyl(target, 0.072, 0.072, 0.24, 0, 0.02, -0.04, bodyMat, 0, 0, 0);
        addCyl(target, 0.075, 0.075, 0.05, 0, 0.05, -0.04, accentMat, 0, 0, 0);
        addCyl(target, 0.038, 0.038, 0.05, 0, 0.16, -0.04, trimMat, 0, 0, 0);
        break;
      }

      case 'satchel': {
        addBox(target, 0.24, 0.18, 0.1, 0, 0.02, -0.06, bodyMat);
        addBox(target, 0.04, 0.19, 0.11, -0.06, 0.02, -0.06, trimMat);
        addBox(target, 0.04, 0.19, 0.11, 0.06, 0.02, -0.06, trimMat);
        addCyl(target, 0.026, 0.026, 0.03, 0, 0.02, -0.11, glowMat);
        break;
      }

      case 'holodome': {
        addCyl(target, 0.14, 0.16, 0.05, 0, -0.04, -0.06, trimMat, 0, 0, 0);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          glassMat
        );
        dome.position.set(0, -0.02, -0.06);
        target.add(dome);
        break;
      }

      case 'war_horn': {
        addCyl(target, 0.088, 0.024, 0.36, 0, 0.04, -0.1, bodyMat, -Math.PI / 2 + 0.3, 0, 0);
        addCyl(target, 0.098, 0.082, 0.05, 0, 0.09, -0.26, accentMat, -Math.PI / 2 + 0.3, 0, 0);
        break;
      }

      case 'jump_pad': {
        addCyl(target, 0.18, 0.22, 0.06, 0, -0.02, -0.06, trimMat, 0, 0, 0, 8);
        addCyl(target, 0.14, 0.14, 0.03, 0, 0.02, -0.06, glowMat, 0, 0, 0, 8);
        break;
      }

      case 'warpstone': {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.125, 0), glowMat);
        gem.position.set(0, 0.04, -0.06);
        target.add(gem);
        break;
      }

      case 'grappler': {
        addBox(target, 0.088, 0.108, 0.34, 0, 0.04, -0.06, bodyMat);
        addCyl(target, 0.02, 0.02, 0.18, 0, 0.04, -0.28, trimMat);
        addBox(target, 0.22, 0.028, 0.048, 0, 0.04, -0.36, accentMat);
        addBox(target, 0.028, 0.22, 0.048, 0, 0.04, -0.36, accentMat);
        addBox(target, 0.062, 0.15, 0.072, 0, -0.07, 0.05, trimMat, -0.22, 0, 0);
        break;
      }
    }

    // Shared tactile detail kit: adds authentic machined gun parts to every base weapon
    if (weapon.slot === 'primary' || weapon.slot === 'secondary') {
      // Machined top Picatinny rail ridges
      for (let i = 0; i < 5; i++) {
        addBox(target, 0.045, 0.014, 0.018, 0, 0.095, -0.18 + i * 0.055, trimMat);
      }
      // Side ejection port + charging handle
      addBox(target, 0.008, 0.038, 0.085, 0.056, 0.04, -0.04, trimMat);
      addBox(target, 0.02, 0.018, 0.032, 0.064, 0.045, 0.01, accentMat);
      // Trigger guard frame
      addBox(target, 0.018, 0.014, 0.11, 0, -0.08, 0.02, trimMat);
      addBox(target, 0.018, 0.075, 0.014, 0, -0.045, -0.03, trimMat);
      // Holo sight frame + tinted cyan glass lens
      if (weapon.id !== 'minigun' && weapon.id !== 'rpg' && weapon.id !== 'handgun') {
        addBox(target, 0.062, 0.052, 0.075, 0, 0.13, 0.04, trimMat);
        addBox(target, 0.052, 0.036, 0.015, 0, 0.132, -0.002, glassMat);
      }
      // Charm mounting lug on left side of receiver
      addCyl(target, 0.012, 0.012, 0.026, -0.058, 0.02, -0.08, trimMat, 0, 0, Math.PI / 2, 6);
    } else if (weapon.slot === 'melee') {
      // Tang pins / grip wrap rails
      addBox(target, 0.045, 0.016, 0.048, 0, -0.04, 0.075, accentMat);
      addBox(target, 0.018, 0.05, 0.02, 0, 0.048, 0.045, glowMat);
    }
  };

  // Attach swinging 3D Weapon Charm on the side visible to the first-person camera!
  const attachCharm = (holder: THREE.Group) => {
    const charmGroup = buildCharm3D(charmId);
    if (!charmGroup) return;
    charmGroup.position.set(-0.058, 0.02, -0.08);
    holder.add(charmGroup);
  };

  // Authentic Roblox R6 blocky yellow hand + clean dark tactical cuff
  const skinHandMat = new THREE.MeshStandardMaterial({
    color: '#fcd34d',
    roughness: 0.48,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.65,
  });

  if (weapon.dualWield && includeHands) {
    const rightGroup = new THREE.Group();
    buildSingleUnit(rightGroup);
    attachCharm(rightGroup);
    addBox(rightGroup, 0.115, 0.115, 0.16, 0, -0.09, 0.14, skinHandMat);
    addBox(rightGroup, 0.125, 0.125, 0.24, 0, -0.14, 0.31, sleeveMat, 0.2, 0, 0);
    rightGroup.position.set(0.02, 0, 0);
    root.add(rightGroup);

    const leftGroup = new THREE.Group();
    buildSingleUnit(leftGroup);
    addBox(leftGroup, 0.115, 0.115, 0.16, 0, -0.09, 0.14, skinHandMat);
    addBox(leftGroup, 0.125, 0.125, 0.24, 0, -0.14, 0.31, sleeveMat, 0.2, 0, 0);
    leftGroup.position.set(-0.56, 0, 0);
    leftGroup.name = 'leftDualWeapon';
    root.add(leftGroup);
  } else {
    buildSingleUnit(root);
    attachCharm(root);
    if (includeHands && !(weapon.id === 'handgun' && mv === 'finger_gun')) {
      addBox(root, 0.115, 0.115, 0.16, 0, -0.09, 0.14, skinHandMat);
      addBox(root, 0.125, 0.125, 0.26, 0.02, -0.14, 0.32, sleeveMat, 0.2, 0, 0);
    }
  }

  return root;
}
