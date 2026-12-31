import * as THREE from 'three';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isTemporary?: boolean;
  expiresAt?: number;
  mesh?: THREE.Object3D;
}

export interface BouncePadZone {
  x: number;
  y: number;
  z: number;
  radius: number;
  boostY: number;
  mesh?: THREE.Object3D;
}

export interface ExplosiveBarrel {
  id: number;
  x: number;
  y: number;
  z: number;
  hp: number;
  exploded: boolean;
  mesh: THREE.Group;
}

export interface BuiltArenaMap {
  id: string;
  name: string;
  subtitle: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  bounds: number;
  group: THREE.Group;
  colliders: ColliderBox[];
  bouncePads: BouncePadZone[];
  barrels: ExplosiveBarrel[];
  playerSpawn: { x: number; y: number; z: number; yaw: number };
  enemySpawns: { x: number; y: number; z: number }[];
}

const studTextureCache = new Map<string, THREE.CanvasTexture>();

export function createRobloxStudTexture(
  baseHex: string,
  repeatX = 4,
  repeatY = 4,
  smoothPlastic = false
): THREE.CanvasTexture {
  const key = `${baseHex}_${repeatX}_${repeatY}_${smoothPlastic ? 'sp' : 'st'}`;
  const cached = studTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  if (smoothPlastic) {
    // Modern Roblox RIVALS SmoothPlastic architectural grid bevel!
    ctx.strokeStyle = 'rgba(0,0,0,0.07)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(2, 2, 60, 60);
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,0.11)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);

    ctx.beginPath();
    ctx.arc(32, 34, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(32, 31, 14, 0, Math.PI * 2);
    ctx.fillStyle = baseHex;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(32, 31, 14, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  studTextureCache.set(key, tex);
  return tex;
}

export const MAP_ROTATION = ['arena', 'construction', 'crossroads', 'splash', 'onyx'] as const;

export function getMapIdForLevel(level: number): string {
  if (level % 5 === 0) return 'onyx';
  const nonBoss = ['arena', 'construction', 'crossroads', 'splash', 'dockyard', 'skyrise', 'neon_lab'];
  return nonBoss[(level - 1) % nonBoss.length];
}

export function buildArenaMap(mapId: string): BuiltArenaMap {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const bouncePads: BouncePadZone[] = [];
  const barrels: ExplosiveBarrel[] = [];
  let nextBarrelId = 1;

  const useSmooth = mapId === 'arena' || mapId === 'splash' || mapId === 'onyx';

  const addBlock = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    colorHex: string,
    collide = true,
    emissiveHex?: string
  ) => {
    const tex = createRobloxStudTexture(
      colorHex,
      Math.max(1, Math.round(w / 2)),
      Math.max(1, Math.round(d / 2)),
      useSmooth
    );
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: useSmooth ? 0.48 : 0.62,
      metalness: 0.06,
      ...(emissiveHex
        ? { emissive: new THREE.Color(emissiveHex), emissiveIntensity: 0.55 }
        : {}),
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);

    if (collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y,
        maxY: y + h,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        mesh,
      });
    }
    return mesh;
  };

  const addStairRamp = (
    x: number,
    z: number,
    width: number,
    length: number,
    height: number,
    dir: 'north' | 'south' | 'east' | 'west',
    colorHex: string
  ) => {
    const steps = Math.max(7, Math.ceil(height / 0.38));
    for (let i = 0; i < steps; i++) {
      const frac = (i + 1) / steps;
      const stepH = height * frac;
      if (dir === 'north' || dir === 'south') {
        const segLen = length / steps;
        const sz =
          dir === 'north'
            ? z + length / 2 - segLen * (i + 0.5)
            : z - length / 2 + segLen * (i + 0.5);
        addBlock(width, stepH, segLen + 0.05, x, 0, sz, colorHex, true);
      } else {
        const segLen = length / steps;
        const sx =
          dir === 'west'
            ? x + length / 2 - segLen * (i + 0.5)
            : x - length / 2 + segLen * (i + 0.5);
        addBlock(segLen + 0.05, stepH, width, sx, 0, z, colorHex, true);
      }
    }
  };

  const addBouncePad = (x: number, y: number, z: number, boostY = 19.0, color = '#38bdf8') => {
    const padGroup = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.7, 0.25, 16),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
    );
    base.position.y = 0.125;
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.3, 16),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.65,
      })
    );
    glow.position.y = 0.16;
    padGroup.add(base, glow);
    padGroup.position.set(x, y, z);
    group.add(padGroup);
    bouncePads.push({ x, y, z, radius: 1.85, boostY, mesh: padGroup });
  };

  const addBarrel = (x: number, y: number, z: number) => {
    const bGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.65, 12),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 })
    );
    body.position.y = 0.825;
    body.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.67, 0.67, 0.32, 12),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    stripe.position.y = 0.825;
    bGroup.add(body, stripe);
    bGroup.position.set(x, y, z);
    group.add(bGroup);
    barrels.push({
      id: nextBarrelId++,
      x,
      y,
      z,
      hp: 45,
      exploded: false,
      mesh: bGroup,
    });
  };

  // Distant clean Roblox cloud puffs in the sky so the horizon feels alive!
  const addRobloxClouds = (cloudColor = '#ffffff') => {
    const cloudMat = new THREE.MeshBasicMaterial({
      color: cloudColor,
      transparent: true,
      opacity: 0.82,
    });
    const positions = [
      [-45, 34, -55, 18, 4, 10],
      [38, 38, -48, 22, 4.5, 12],
      [-52, 36, 25, 16, 4, 11],
      [50, 35, 32, 20, 4, 10],
    ];
    for (const [cx, cy, cz, cw, ch, cd] of positions) {
      const cMesh = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), cloudMat);
      cMesh.position.set(cx, cy, cz);
      group.add(cMesh);
    }
  };

  const bounds = 34;

  const buildPerimeter = (floorHex: string, wallHex: string, trimHex: string) => {
    addBlock(bounds * 2, 1, bounds * 2, 0, -1, 0, floorHex, true);
    addBlock(bounds * 2 + 2, 8.0, 1.6, 0, 0, -bounds, wallHex, true);
    addBlock(bounds * 2 + 2, 8.0, 1.6, 0, 0, bounds, wallHex, true);
    addBlock(1.6, 8.0, bounds * 2 + 2, -bounds, 0, 0, wallHex, true);
    addBlock(1.6, 8.0, bounds * 2 + 2, bounds, 0, 0, wallHex, true);
    addBlock(bounds * 2, 0.45, 0.5, 0, 8.0, -bounds + 0.6, trimHex, false);
    addBlock(bounds * 2, 0.45, 0.5, 0, 8.0, bounds - 0.6, trimHex, false);
    addBlock(0.5, 0.45, bounds * 2, -bounds + 0.6, 8.0, 0, trimHex, false);
    addBlock(0.5, 0.45, bounds * 2, bounds - 0.6, 8.0, 0, trimHex, false);
  };

  if (mapId === 'boxing_ring') {
    buildPerimeter('#1e293b', '#f8fafc', '#ef4444');
    // Raised ring canvas with red/blue corner posts & ropes
    addBlock(26, 0.5, 26, 0, 0, 0, '#f8fafc', true);
    addStairRamp(0, 15.5, 6, 6, 0.5, 'north', '#94a3b8');
    addStairRamp(0, -15.5, 6, 6, 0.5, 'south', '#94a3b8');
    for (const [cx, cz, color] of [
      [-12, -12, '#ef4444'],
      [12, -12, '#2563eb'],
      [-12, 12, '#eab308'],
      [12, 12, '#22c55e'],
    ] as const) {
      addBlock(0.6, 3.2, 0.6, cx, 0.5, cz, color, true);
    }
    addBlock(8, 1.1, 1.2, 0, 0.5, 11.5, '#334155', true);
    addBlock(8, 1.1, 1.2, 0, 0.5, -11.5, '#334155', true);
    addBouncePad(-22, 0, 0, 16.5, '#facc15');
    addBouncePad(22, 0, 0, 16.5, '#facc15');
    addRobloxClouds();
    return {
      id: 'boxing_ring',
      name: 'Boxing Ring',
      subtitle: 'THE COMBIE Arena • Elevated Canvas & Corner Posts',
      skyColor: 0x87ceeb,
      fogColor: 0xdbeafe,
      fogDensity: 0.004,
      sunIntensity: 1.85,
      hemiSkyColor: 0xffffff,
      hemiGroundColor: 0x64748b,
      bounds,
      group,
      colliders,
      bouncePads,
      barrels,
      playerSpawn: { x: 0, y: 0.1, z: 24, yaw: 0 },
      enemySpawns: [
        { x: 0, y: 0.6, z: -4 },
        { x: -16, y: 0.1, z: -15 },
        { x: 16, y: 0.1, z: -15 },
        { x: 0, y: 0.1, z: -23 },
      ],
    };
  }

  if (mapId === 'bone_graveyard') {
    buildPerimeter('#292524', '#57534e', '#e7e5e4');
    // Tombstones & bone stone arches
    addBlock(13, 2.1, 13, 0, 0, 0, '#78716c', true);
    addStairRamp(0, 9.5, 5, 6, 2.1, 'north', '#a8a29e');
    addStairRamp(0, -9.5, 5, 6, 2.1, 'south', '#a8a29e');
    for (const [gx, gz] of [
      [-13, -13],
      [13, -13],
      [-13, 13],
      [13, 13],
      [-18, 0],
      [18, 0],
    ]) {
      addBlock(2.2, 3.4, 0.9, gx, 0, gz, '#d6d3d1', true);
      addBlock(1.7, 0.5, 1.1, gx, 3.4, gz, '#e7e5e4', false);
    }
    addBlock(9, 3.0, 1.8, -14, 0, 0, '#57534e', true);
    addBlock(9, 3.0, 1.8, 14, 0, 0, '#57534e', true);
    addBouncePad(-22, 0, -12, 18.5, '#f5f5f4');
    addBouncePad(22, 0, 12, 18.5, '#f5f5f4');
    addBarrel(-7, 0, 7);
    addBarrel(7, 0, -7);
    return {
      id: 'bone_graveyard',
      name: 'Bone Graveyard',
      subtitle: 'SKELETON KING Realm • Tombstones & Crypt',
      skyColor: 0x334155,
      fogColor: 0x475569,
      fogDensity: 0.006,
      sunIntensity: 1.35,
      hemiSkyColor: 0xe2e8f0,
      hemiGroundColor: 0x44403c,
      bounds,
      group,
      colliders,
      bouncePads,
      barrels,
      playerSpawn: { x: 0, y: 0.1, z: 25, yaw: 0 },
      enemySpawns: [
        { x: 0, y: 2.2, z: 0 },
        { x: -15, y: 0.1, z: -20 },
        { x: 15, y: 0.1, z: -20 },
        { x: 0, y: 0.1, z: -25 },
      ],
    };
  }

  if (mapId === 'dockyard' || mapId === 'skyrise' || mapId === 'neon_lab') {
    const finish = (m: {
      id: string;
      name: string;
      subtitle: string;
      sky: number;
      fog: number;
      fd: number;
      sun: number;
      hs: number;
      hg: number;
      spawn: { x: number; y: number; z: number; yaw: number };
      spawns: { x: number; y: number; z: number }[];
    }): BuiltArenaMap => ({
      id: m.id,
      name: m.name,
      subtitle: m.subtitle,
      skyColor: m.sky,
      fogColor: m.fog,
      fogDensity: m.fd,
      sunIntensity: m.sun,
      hemiSkyColor: m.hs,
      hemiGroundColor: m.hg,
      bounds,
      group,
      colliders,
      bouncePads,
      barrels,
      playerSpawn: m.spawn,
      enemySpawns: m.spawns,
    });

    if (mapId === 'dockyard') {
      buildPerimeter('#334155', '#64748b', '#f59e0b');
      const cols = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed'];
      addBlock(6, 3, 2.6, -10, 0, -6, cols[0], true);
      addBlock(6, 3, 2.6, -10, 3, -6, cols[1], true);
      addBlock(6, 3, 2.6, 10, 0, 6, cols[2], true);
      addBlock(6, 3, 2.6, 12, 0, -10, cols[3], true);
      addBlock(2.6, 3, 6, -14, 0, 10, cols[4], true);
      addBlock(2.6, 3, 6, 14, 0, -14, cols[0], true);
      addBlock(9, 1.2, 9, 0, 0, 0, '#94a3b8', true);
      addStairRamp(0, 7.5, 5, 6, 1.2, 'north', '#cbd5e1');
      addStairRamp(0, -7.5, 5, 6, 1.2, 'south', '#cbd5e1');
      addStairRamp(-12, 0, 5, 8, 3, 'east', '#cbd5e1');
      addStairRamp(12, 0, 5, 8, 3, 'west', '#cbd5e1');
      addBouncePad(-24, 0, -24, 19, '#f59e0b');
      addBouncePad(24, 0, 24, 19, '#f59e0b');
      addBarrel(-4, 0, 10);
      addBarrel(4, 0, -10);
      return finish({
        id: 'dockyard',
        name: 'Dockyard',
        subtitle: 'Container yard • Ramps & bounce pads',
        sky: 0x7dd3fc,
        fog: 0xbae6fd,
        fd: 0.004,
        sun: 1.8,
        hs: 0xffffff,
        hg: 0x64748b,
        spawn: { x: 0, y: 0.1, z: 26, yaw: 0 },
        spawns: [
          { x: 0, y: 0.1, z: -26 },
          { x: -22, y: 0.1, z: -14 },
          { x: 22, y: 0.1, z: 14 },
          { x: 0, y: 1.3, z: 0 },
        ],
      });
    }

    if (mapId === 'skyrise') {
      buildPerimeter('#e2e8f0', '#0ea5e9', '#38bdf8');
      addBlock(14, 4, 14, 0, 0, 0, '#cbd5e1', true);
      addStairRamp(0, 11, 5, 7, 4, 'north', '#e2e8f0');
      addStairRamp(0, -11, 5, 7, 4, 'south', '#e2e8f0');
      addStairRamp(-11, 0, 5, 7, 4, 'east', '#e2e8f0');
      addStairRamp(11, 0, 5, 7, 4, 'west', '#e2e8f0');
      for (const [cx, cz] of [
        [-20, -20],
        [20, -20],
        [-20, 20],
        [20, 20],
      ]) {
        addBlock(6, 4, 6, cx, 0, cz, '#7dd3fc', true);
      }
      addStairRamp(-20, -14, 6, 6, 4, 'north', '#e2e8f0');
      addStairRamp(20, -14, 6, 6, 4, 'north', '#e2e8f0');
      addStairRamp(-20, 14, 6, 6, 4, 'south', '#e2e8f0');
      addStairRamp(20, 14, 6, 6, 4, 'south', '#e2e8f0');
      addBlock(34, 0.8, 4, 0, 4, 0, '#38bdf8', true);
      addBouncePad(-12, 0, 12, 19, '#38bdf8');
      addBouncePad(12, 0, -12, 19, '#38bdf8');
      addBarrel(-6, 0, 6);
      addBarrel(6, 0, -6);
      return finish({
        id: 'skyrise',
        name: 'Skyrise',
        subtitle: 'Sky bridge • Four corner towers',
        sky: 0xbae6fd,
        fog: 0xe0f2fe,
        fd: 0.0035,
        sun: 1.9,
        hs: 0xffffff,
        hg: 0x7dd3fc,
        spawn: { x: 0, y: 0.1, z: 26, yaw: 0 },
        spawns: [
          { x: 0, y: 0.1, z: -26 },
          { x: -20, y: 0.1, z: 0 },
          { x: 20, y: 0.1, z: 0 },
          { x: 0, y: 4.1, z: 0 },
        ],
      });
    }

    // neon_lab
    buildPerimeter('#0f172a', '#1e1b4b', '#22d3ee');
    for (let gx = -24; gx <= 24; gx += 12) {
      addBlock(1.2, 0.1, 68, gx, 0, 0, '#0f172a', false, '#22d3ee');
    }
    addBlock(10, 2, 10, 0, 0, 0, '#312e81', true, '#6366f1');
    addStairRamp(0, 8.5, 4, 6, 2, 'north', '#4338ca');
    addStairRamp(0, -8.5, 4, 6, 2, 'south', '#4338ca');
    for (const [px, pz] of [
      [-16, -16],
      [16, 16],
      [-16, 16],
      [16, -16],
    ]) {
      addBlock(3.5, 5, 3.5, px, 0, pz, '#1e293b', true, '#a855f7');
    }
    addBlock(20, 2.4, 2.2, -14, 0, 0, '#1e1b4b', true, '#22d3ee');
    addBlock(20, 2.4, 2.2, 14, 0, 0, '#1e1b4b', true, '#22d3ee');
    addBouncePad(-26, 0, 0, 19, '#22d3ee');
    addBouncePad(26, 0, 0, 19, '#22d3ee');
    addBarrel(0, 0, -20);
    return finish({
      id: 'neon_lab',
      name: 'Neon Lab',
      subtitle: 'Dark lab • Glowing lanes & pillars',
      sky: 0x020617,
      fog: 0x0f172a,
      fd: 0.007,
      sun: 1.1,
      hs: 0x93c5fd,
      hg: 0x1e1b4b,
      spawn: { x: 0, y: 0.1, z: 26, yaw: 0 },
      spawns: [
        { x: 0, y: 0.1, z: -26 },
        { x: -20, y: 0.1, z: -22 },
        { x: 20, y: 0.1, z: -22 },
        { x: -24, y: 0.1, z: 0 },
      ],
    });
  }

  if (mapId === 'crossroads') {
    addRobloxClouds();
    buildPerimeter('#4d7c0f', '#e7e5e4', '#eab308');
    addBlock(14, 2.5, 14, 0, 0, 0, '#a8a29e', true);
    addStairRamp(0, 10.5, 5, 7, 2.5, 'north', '#d6d3d1');
    addStairRamp(0, -10.5, 5, 7, 2.5, 'south', '#d6d3d1');
    addBlock(2.4, 4.2, 2.4, -5.2, 2.5, -5.2, '#78716c', true);
    addBlock(2.4, 4.2, 2.4, 5.2, 2.5, -5.2, '#78716c', true);
    addBlock(2.4, 4.2, 2.4, -5.2, 2.5, 5.2, '#78716c', true);
    addBlock(2.4, 4.2, 2.4, 5.2, 2.5, 5.2, '#78716c', true);

    addBlock(9, 3.2, 2.2, -16, 0, -14, '#dc2626', true);
    addBlock(2.2, 3.2, 9, -19.5, 0, -10.5, '#dc2626', true);
    addBlock(9, 3.2, 2.2, 16, 0, 14, '#2563eb', true);
    addBlock(2.2, 3.2, 9, 19.5, 0, 10.5, '#2563eb', true);

    addBlock(7, 2.8, 2.2, 16, 0, -14, '#ca8a04', true);
    addBlock(7, 2.8, 2.2, -16, 0, 14, '#ca8a04', true);

    addBouncePad(-15, 0, 0, 19.5, '#facc15');
    addBouncePad(15, 0, 0, 19.5, '#facc15');
    addBarrel(-6, 0, 15);
    addBarrel(6, 0, -15);

    return {
      id: 'crossroads',
      name: 'Crossroads',
      subtitle: 'Classic Roblox Castle & Trampolines',
      skyColor: 0x7dd3fc,
      fogColor: 0xbae6fd,
      fogDensity: 0.0045,
      sunIntensity: 1.75,
      hemiSkyColor: 0xffffff,
      hemiGroundColor: 0x4d7c0f,
      bounds,
      group,
      colliders,
      bouncePads,
      barrels,
      playerSpawn: { x: 0, y: 0.1, z: 25, yaw: 0 },
      enemySpawns: [
        { x: 0, y: 0.1, z: -25 },
        { x: -15, y: 0.1, z: -20 },
        { x: 15, y: 0.1, z: -20 },
        { x: 0, y: 2.6, z: -4 },
      ],
    };
  }

  if (mapId === 'construction') {
    addRobloxClouds('#fef3c7');
    buildPerimeter('#a8a29e', '#d97706', '#facc15');
    // Opposing 2nd-story L-scaffolds + wooden plank ramps
    addBlock(12, 3.2, 10, -15, 0, 15, '#b45309', true);
    addStairRamp(-6, 15, 4.5, 6.5, 3.2, 'west', '#d97706');
    addBlock(12, 3.2, 10, 15, 0, -15, '#b45309', true);
    addStairRamp(6, -15, 4.5, 6.5, 3.2, 'east', '#d97706');

    addBlock(8, 2.4, 2.4, 12, 0, 12, '#eab308', true);
    addBlock(8, 2.4, 2.4, -12, 0, -12, '#eab308', true);
    addBlock(3.2, 4.5, 3.2, -9, 0, 0, '#57534e', true);
    addBlock(3.2, 4.5, 3.2, 9, 0, 0, '#57534e', true);

    // Yellow Tower Crane + Dangling Red Shipping Crate!
    addBlock(2.4, 19, 2.4, -24, 0, -24, '#facc15', true);
    addBlock(28, 1.5, 1.8, -11, 18.0, -11, '#facc15', false);
    addBlock(0.22, 10.0, 0.22, 0, 8.2, 0, '#334155', false);
    addBlock(5.6, 4.2, 5.6, 0, 4.0, 0, '#dc2626', true);

    addBouncePad(0, 0, 18, 19.0, '#f59e0b');
    addBouncePad(0, 0, -18, 19.0, '#f59e0b');

    addBarrel(-3.5, 0, 4.5);
    addBarrel(3.5, 0, -4.5);
    addBarrel(13, 0, 8);
    addBarrel(-13, 0, -8);

    return {
      id: 'construction',
      name: 'Construction',
      subtitle: 'Tower Crane, Dangling Red Crate & Explosive Barrels',
      skyColor: 0x93c5fd,
      fogColor: 0xdbeafe,
      fogDensity: 0.0045,
      sunIntensity: 1.8,
      hemiSkyColor: 0xfef9c3,
      hemiGroundColor: 0x78716c,
      bounds,
      group,
      colliders,
      bouncePads,
      barrels,
      playerSpawn: { x: -15, y: 3.3, z: 16, yaw: -0.45 },
      enemySpawns: [
        { x: 15, y: 3.3, z: -16 },
        { x: -14, y: 0.1, z: -18 },
        { x: 14, y: 0.1, z: 16 },
        { x: 0, y: 0.1, z: -24 },
      ],
    };
  }

  if (mapId === 'splash') {
    // Authentic RIVALS "Splash" Map — Bright Inflatable Waterpark Battleground!
    addRobloxClouds();
    // Outer turquoise ocean ring + inflatable white/red/blue floating arena!
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color: '#06b6d4', roughness: 0.2, metalness: 0.1 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.35;
    group.add(ocean);

    buildPerimeter('#f8fafc', '#ef4444', '#3b82f6');
    // Colored inflatable floor stripes
    addBlock(16, 0.12, bounds * 2 - 2, 0, 0, 0, '#e0f2fe', false);

    // Mirrored inflatable blue & yellow wipeout ramps + barriers
    addBlock(10, 2.8, 8, -14, 0, 0, '#3b82f6', true);
    addStairRamp(-14, 7.5, 5, 7, 2.8, 'north', '#facc15');
    addStairRamp(-14, -7.5, 5, 7, 2.8, 'south', '#facc15');

    addBlock(10, 2.8, 8, 14, 0, 0, '#ef4444', true);
    addStairRamp(14, 7.5, 5, 7, 2.8, 'north', '#facc15');
    addStairRamp(14, -7.5, 5, 7, 2.8, 'south', '#facc15');

    // Spawn inflatable arches
    addBlock(11, 3.2, 2.2, 0, 0, 17, '#3b82f6', true);
    addBlock(11, 3.2, 2.2, 0, 0, -17, '#ef4444', true);

    // Iconic Center Splash Trampoline!
    addBlock(7.5, 0.8, 7.5, 0, 0, 0, '#facc15', true);
    addBouncePad(0, 0.8, 0, 22.0, '#22d3ee');

    return {
      id: 'splash',
      name: 'Splash',
      subtitle: 'Floating Inflatable Waterpark & Center Trampoline',
      skyColor: 0x38bdf8,
      fogColor: 0xbae6fd,
      fogDensity: 0.0038,
      sunIntensity: 1.9,
      hemiSkyColor: 0xffffff,
      hemiGroundColor: 0x38bdf8,
      bounds,
      group,
      colliders,
      bouncePads,
      barrels,
      playerSpawn: { x: 0, y: 0.1, z: 25, yaw: 0 },
      enemySpawns: [
        { x: 0, y: 0.1, z: -25 },
        { x: -14, y: 2.9, z: 0 },
        { x: 14, y: 2.9, z: 0 },
        { x: 0, y: 0.1, z: -12 },
      ],
    };
  }

  if (mapId === 'onyx') {
    buildPerimeter('#1e293b', '#0f172a', '#ef4444');
    addBlock(16, 2.6, 16, 0, 0, 0, '#334155', true);
    addBlock(16.3, 0.3, 16.3, 0, 2.4, 0, '#ef4444', false, '#ef4444');
    addStairRamp(0, 11.5, 6, 7, 2.6, 'north', '#475569');
    addStairRamp(0, -11.5, 6, 7, 2.6, 'south', '#475569');
    addStairRamp(-11.5, 0, 6, 7, 2.6, 'east', '#475569');
    addStairRamp(11.5, 0, 6, 7, 2.6, 'west', '#475569');

    const obCoords = [
      [-18, -18],
      [18, -18],
      [-18, 18],
      [18, 18],
    ];
    for (const [ox, oz] of obCoords) {
      addBlock(4.0, 6.5, 4.0, ox, 0, oz, '#0f172a', true);
      addBlock(1.0, 7.0, 4.2, ox, 0, oz, '#f97316', false, '#ef4444');
    }

    addBouncePad(-20, 0, 0, 21, '#ef4444');
    addBouncePad(20, 0, 0, 21, '#ef4444');
    addBarrel(-6, 2.6, -6);
    addBarrel(6, 2.6, 6);

    return {
      id: 'onyx',
      name: 'Onyx',
      subtitle: 'Boss Arena • Obsidian & Magma Trim',
      skyColor: 0x1e293b,
      fogColor: 0x334155,
      fogDensity: 0.006,
      sunIntensity: 1.65,
      hemiSkyColor: 0xe2e8f0,
      hemiGroundColor: 0x1e293b,
      bounds,
      group,
      colliders,
      bouncePads,
      barrels,
      playerSpawn: { x: 0, y: 0.1, z: 26, yaw: 0 },
      enemySpawns: [
        { x: 0, y: 2.7, z: 0 },
        { x: -14, y: 0.1, z: -22 },
        { x: 14, y: 0.1, z: -22 },
        { x: 0, y: 0.1, z: -26 },
      ],
    };
  }

  // ================= DEFAULT: ICONIC BRIGHT DAYLIGHT ROBLOX RIVALS "ARENA" =================
  addRobloxClouds();
  buildPerimeter('#cbd5e1', '#f8fafc', '#f97316');

  // Center tactical grey court stripe
  addBlock(22, 0.06, 36, 0, 0, 0, '#94a3b8', false);

  // Signature Central Bridge + Mirrored Side Ramps!
  addBlock(18, 2.6, 8.5, 0, 0, 0, '#f1f5f9', true);
  addBlock(18.15, 0.35, 8.65, 0, 2.35, 0, '#f97316', false);
  addStairRamp(-12.5, 0, 5.2, 7.2, 2.6, 'east', '#e2e8f0');
  addStairRamp(12.5, 0, 5.2, 7.2, 2.6, 'west', '#e2e8f0');

  // Center bridge head-glitch cover walls
  addBlock(4.8, 1.45, 1.2, 0, 2.6, -3.0, '#475569', true);
  addBlock(4.8, 1.45, 1.2, 0, 2.6, 3.0, '#475569', true);

  // Mirrored Spawn Walls & Angled Corner Pillars (Authentic Arena Duel Geometry!)
  addBlock(10.5, 3.2, 2.0, 0, 0, 18, '#f8fafc', true);
  addBlock(10.5, 0.45, 2.1, 0, 2.8, 18, '#3b82f6', false); // Blue spawn accent
  addBlock(10.5, 3.2, 2.0, 0, 0, -18, '#f8fafc', true);
  addBlock(10.5, 0.45, 2.1, 0, 2.8, -18, '#ef4444', false); // Red spawn accent

  addBlock(3.6, 4.4, 3.6, -14, 0, 13, '#e2e8f0', true);
  addBlock(3.6, 4.4, 3.6, 14, 0, 13, '#e2e8f0', true);
  addBlock(3.6, 4.4, 3.6, -14, 0, -13, '#e2e8f0', true);
  addBlock(3.6, 4.4, 3.6, 14, 0, -13, '#e2e8f0', true);

  addBouncePad(-22, 0, 0, 18.5, '#f97316');
  addBouncePad(22, 0, 0, 18.5, '#f97316');
  addBarrel(-8, 0, -9);
  addBarrel(8, 0, 9);

  return {
    id: 'arena',
    name: 'Arena',
    subtitle: 'Official Mirrored 1v1 / Team Duel Map',
    skyColor: 0x87ceeb,
    fogColor: 0xdbeafe,
    fogDensity: 0.0035,
    sunIntensity: 1.85,
    hemiSkyColor: 0xffffff,
    hemiGroundColor: 0x94a3b8,
    bounds,
    group,
    colliders,
    bouncePads,
    barrels,
    playerSpawn: { x: 0, y: 0.1, z: 25, yaw: 0 },
    enemySpawns: [
      { x: 0, y: 0.1, z: -25 },
      { x: -16, y: 0.1, z: -22 },
      { x: 16, y: 0.1, z: -22 },
      { x: 0, y: 2.7, z: 0 },
    ],
  };
}
