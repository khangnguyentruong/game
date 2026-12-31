import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WeaponDef } from '../data/weapons';
import { buildWeapon3D } from './WeaponModel3D';

export interface RobloxAvatarStyle {
  skinColor: string;
  torsoColor: string;
  legsColor: string;
  hatColor?: string;
  isBoss?: boolean;
  isEnemy?: boolean;
  faceStyle?: 'smirk' | 'sweat' | 'boss';
}

export interface BuiltRobloxAvatar {
  root: THREE.Group;
  head: THREE.Mesh;
  torso: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  weaponMount: THREE.Group;
  backShieldMesh: THREE.Group;
  sniperGlint: THREE.Mesh;
  iceCube: THREE.Mesh;
  deflectRing: THREE.Mesh;
  burnGlow: THREE.Mesh;
  scale: number;
}

const faceTextureCache = new Map<string, THREE.CanvasTexture>();

function createFaceTexture(skinHex: string, style: 'smirk' | 'sweat' | 'boss'): THREE.CanvasTexture {
  const key = `${skinHex}_${style}`;
  const cached = faceTextureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 128, 128);

  if (style === 'boss') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(26, 44, 28, 12);
    ctx.fillRect(74, 44, 28, 12);
    ctx.fillStyle = '#fff';
    ctx.fillRect(38, 46, 8, 6);
    ctx.fillRect(82, 46, 8, 6);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(22, 34);
    ctx.lineTo(54, 42);
    ctx.moveTo(106, 34);
    ctx.lineTo(74, 42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 84, 20, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    // Eyes with white glints
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(44, 52, 7, 0, Math.PI * 2);
    ctx.arc(84, 52, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(46, 50, 2.2, 0, Math.PI * 2);
    ctx.arc(86, 50, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(32, 39);
    ctx.lineTo(54, 41);
    ctx.moveTo(96, 39);
    ctx.lineTo(74, 41);
    ctx.stroke();
    if (style === 'sweat') {
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(24, 44, 80, 16);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(28, 47, 30, 6);
      ctx.fillRect(70, 47, 30, 6);
    }
    // Classic Roblox smiling face (open cheerful grin)
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(64, 78, 19, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 93, 8, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  faceTextureCache.set(key, tex);
  return tex;
}

const enemyOutlineMat = new THREE.MeshBasicMaterial({ color: '#ff2436', side: THREE.BackSide });

function part(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  r: number,
  mat: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number,
  outline: boolean
): THREE.Mesh {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  if (outline) {
    const o = new THREE.Mesh(new RoundedBoxGeometry(w + 0.07, h + 0.07, d + 0.07, 4, r + 0.02), enemyOutlineMat);
    o.position.set(x, y, z);
    parent.add(o);
  }
  return m;
}

/** Blocky but smoothly bevelled humanoid rig with hands gripping the weapon. */
export function buildRobloxAvatar(
  style: RobloxAvatarStyle,
  initialWeapon: WeaponDef,
  wrapId = 'default',
  namedSkinId = 'default'
): BuiltRobloxAvatar {
  const scale = style.isBoss ? 1.4 : 1.0;
  const root = new THREE.Group();
  root.scale.setScalar(scale);
  const outline = style.isEnemy ?? true;

  const skin = new THREE.MeshStandardMaterial({ color: style.skinColor, roughness: 0.42 });
  const shirt = new THREE.MeshStandardMaterial({ color: style.torsoColor, roughness: 0.5 });
  const pants = new THREE.MeshStandardMaterial({ color: style.legsColor, roughness: 0.6 });
  const shoe = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.7 });
  const belt = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 });
  const hair = new THREE.MeshStandardMaterial({ color: style.hatColor ?? '#1f2937', roughness: 0.55 });

  // Legs (pivot at hip)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.22, 0.92, 0);
  root.add(leftLegPivot);
  part(leftLegPivot, 0.4, 0.82, 0.42, 0.1, pants, 0, -0.41, 0, outline);
  part(leftLegPivot, 0.44, 0.17, 0.52, 0.07, shoe, 0, -0.86, 0.04, outline);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.22, 0.92, 0);
  root.add(rightLegPivot);
  part(rightLegPivot, 0.4, 0.82, 0.42, 0.1, pants, 0, -0.41, 0, outline);
  part(rightLegPivot, 0.44, 0.17, 0.52, 0.07, shoe, 0, -0.86, 0.04, outline);

  // Torso + belt + tactical backpack (silhouette immediately reads as Roblox RIVALS player!)
  const torso = part(root, 0.92, 0.9, 0.5, 0.13, shirt, 0, 1.42, 0, outline);
  part(root, 0.96, 0.13, 0.54, 0.05, belt, 0, 0.98, 0, false);
  part(root, 0.5, 0.12, 0.04, 0.02, skin, 0, 1.72, -0.27, false);
  const backpack = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.6 });
  part(root, 0.58, 0.64, 0.22, 0.08, backpack, 0, 1.45, 0.34, outline);
  part(root, 0.34, 0.1, 0.05, 0.02, new THREE.MeshStandardMaterial({ color: style.hatColor ?? '#38bdf8', emissive: style.hatColor ?? '#38bdf8', emissiveIntensity: 0.3 }), 0, 1.62, 0.46, false);

  // Head with face texture on the front (-Z) face
  const faceMat = new THREE.MeshStandardMaterial({
    map: createFaceTexture(style.skinColor, style.faceStyle ?? 'smirk'),
    roughness: 0.45,
  });
  const headMats = [skin, skin, skin, skin, skin, faceMat];
  const head = part(root, 0.6, 0.6, 0.6, 0.12, headMats, 0, 2.2, 0, outline);
  part(root, 0.64, 0.2, 0.64, 0.08, hair, 0, 2.55, 0.02, outline);
  if (style.isBoss) {
    for (let i = -1; i <= 1; i++) {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.3, 4),
        new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.6 })
      );
      spike.position.set(i * 0.22, 2.8, 0);
      root.add(spike);
    }
  }

  // Arms (pivot at shoulder)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.66, 1.84, 0);
  root.add(leftArmPivot);
  part(leftArmPivot, 0.36, 0.56, 0.38, 0.1, shirt, 0, -0.28, 0, outline);
  part(leftArmPivot, 0.34, 0.3, 0.34, 0.1, skin, 0, -0.7, 0, outline);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.66, 1.84, 0);
  root.add(rightArmPivot);
  part(rightArmPivot, 0.36, 0.56, 0.38, 0.1, shirt, 0, -0.28, 0, outline);
  part(rightArmPivot, 0.34, 0.3, 0.34, 0.1, skin, 0, -0.7, 0, outline);

  // Weapon held in right hand, aimed forward; left hand supports the foregrip
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.78, -0.22);
  weaponMount.rotation.x = -Math.PI / 2;
  rightArmPivot.add(weaponMount);
  const wModel = buildWeapon3D(initialWeapon, { namedSkinId, wrapId, includeHands: false });
  wModel.scale.setScalar(1.35);
  weaponMount.add(wModel);
  rightArmPivot.rotation.x = Math.PI / 2.15;
  leftArmPivot.rotation.x = Math.PI / 2.4;
  leftArmPivot.rotation.z = 0.22;

  // Back-mounted riot shield
  const backShieldMesh = new THREE.Group();
  const bsBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.68, 0.92, 0.06, 3, 0.04),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.4 })
  );
  const bsWin = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.24, 0.07),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65 })
  );
  bsWin.position.y = 0.2;
  backShieldMesh.add(bsBody, bsWin);
  backShieldMesh.position.set(0, 1.44, 0.3);
  backShieldMesh.visible = false;
  root.add(backShieldMesh);

  // Sniper glint
  const sniperGlint = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: '#ffffff' })
  );
  sniperGlint.position.set(0.55, 2.1, -0.95);
  sniperGlint.visible = false;
  root.add(sniperGlint);

  const iceCube = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.85, 1.45),
    new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.58,
      roughness: 0.08,
    })
  );
  iceCube.position.set(0, 1.42, 0);
  iceCube.visible = false;
  root.add(iceCube);

  const deflectRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.06, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#f87171', emissiveIntensity: 1.0 })
  );
  deflectRing.position.set(0, 1.45, -0.55);
  deflectRing.visible = false;
  root.add(deflectRing);

  const burnGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.95, 1.2, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  burnGlow.position.set(0, 0.9, 0);
  burnGlow.visible = false;
  root.add(burnGlow);

  return {
    root,
    head,
    torso,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMount,
    backShieldMesh,
    sniperGlint,
    iceCube,
    deflectRing,
    burnGlow,
    scale,
  };
}

export function setAvatarWeapon(
  avatar: BuiltRobloxAvatar,
  weapon: WeaponDef,
  wrapId = 'default',
  namedSkinId = 'default'
) {
  while (avatar.weaponMount.children.length > 0) {
    avatar.weaponMount.remove(avatar.weaponMount.children[0]);
  }
  const wModel = buildWeapon3D(weapon, { namedSkinId, wrapId, includeHands: false });
  wModel.scale.setScalar(1.35);
  avatar.weaponMount.add(wModel);
}
