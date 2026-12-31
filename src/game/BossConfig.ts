import { RobloxAvatarStyle } from './RobloxCharacter3D';
import { EnemySpawnSpec } from './LevelConfig';

export interface BossProfile {
  id: 'combie' | 'skeleton' | 'juggernaut' | 'phantom' | 'void_warden';
  name: string;
  title: string;
  mapId: string;
  weaponId: string;
  baseHp: number;
  speed: number;
  accuracy: number;
  fireIntervalMult: number;
  jumpChance: number;
  canDeflect: boolean;
  hasBackShield: boolean;
  style: RobloxAvatarStyle;
  description: string;
}

export const BOSS_PROFILES: BossProfile[] = [
  {
    id: 'combie',
    name: 'THE COMBIE',
    title: 'BOXING CHAMPION',
    mapId: 'arena',
    weaponId: 'fists',
    baseHp: 650,
    speed: 10.6,
    accuracy: 0.85,
    fireIntervalMult: 0.78,
    jumpChance: 0.58,
    canDeflect: false,
    hasBackShield: false,
    style: {
      skinColor: '#f59e0b',
      torsoColor: '#b91c1c',
      legsColor: '#18181b',
      hatColor: '#facc15',
      isBoss: true,
      isEnemy: true,
      faceStyle: 'boss',
    },
    description: 'Boxing champ with relentless combo punches, dash uppercuts, and explosive shockwaves.',
  },
  {
    id: 'skeleton',
    name: 'SKELETON KING',
    title: 'BONE ARCHER & REAPER',
    mapId: 'crossroads',
    weaponId: 'bow',
    baseHp: 620,
    speed: 8.6,
    accuracy: 0.82,
    fireIntervalMult: 0.88,
    jumpChance: 0.46,
    canDeflect: false,
    hasBackShield: false,
    style: {
      skinColor: '#e7e5e4',
      torsoColor: '#1c1917',
      legsColor: '#44403c',
      hatColor: '#facc15',
      isBoss: true,
      isEnemy: true,
      faceStyle: 'boss',
    },
    description: 'Undead monarch firing charged bone arrows and summoning skeleton archers.',
  },
  {
    id: 'juggernaut',
    name: 'IRON JUGGERNAUT',
    title: 'ARMORED HEAVY',
    mapId: 'construction',
    weaponId: 'minigun',
    baseHp: 1150,
    speed: 6.8,
    accuracy: 0.7,
    fireIntervalMult: 1.0,
    jumpChance: 0.22,
    canDeflect: false,
    hasBackShield: true,
    style: {
      skinColor: '#94a3b8',
      torsoColor: '#334155',
      legsColor: '#1e293b',
      hatColor: '#f97316',
      isBoss: true,
      isEnemy: true,
      faceStyle: 'boss',
    },
    description: 'Walking fortress with back-plated shield, suppressive minigun, and seismic slam.',
  },
  {
    id: 'phantom',
    name: 'BLADE PHANTOM',
    title: 'KATANA ASSASSIN',
    mapId: 'skyrise',
    weaponId: 'katana',
    baseHp: 700,
    speed: 11.2,
    accuracy: 0.9,
    fireIntervalMult: 0.72,
    jumpChance: 0.7,
    canDeflect: true,
    hasBackShield: false,
    style: {
      skinColor: '#cbd5e1',
      torsoColor: '#4c1d95',
      legsColor: '#0f172a',
      hatColor: '#ef4444',
      isBoss: true,
      isEnemy: true,
      faceStyle: 'boss',
    },
    description: 'Hyper-fast phantom deflecting bullets while blinking across the arena.',
  },
  {
    id: 'void_warden',
    name: 'VOID WARDEN',
    title: 'ONYX OVERLORD',
    mapId: 'onyx',
    weaponId: 'distortion',
    baseHp: 1050,
    speed: 8.2,
    accuracy: 0.86,
    fireIntervalMult: 0.8,
    jumpChance: 0.48,
    canDeflect: false,
    hasBackShield: true,
    style: {
      skinColor: '#1e1b4b',
      torsoColor: '#6d28d9',
      legsColor: '#090d16',
      hatColor: '#e879f9',
      isBoss: true,
      isEnemy: true,
      faceStyle: 'boss',
    },
    description: 'Dark-matter overlord shooting pull-vortex orbs and summoning elite guards.',
  },
];

export function makeBossSpawnSpec(profile: BossProfile, tier = 1): EnemySpawnSpec {
  const scale = 1 + (tier - 1) * 0.38;
  return {
    name: tier > 1 ? `${profile.name} MK.${tier}` : profile.name,
    weaponId: profile.weaponId,
    hp: Math.round(profile.baseHp * scale),
    speed: profile.speed + Math.min(3, (tier - 1) * 0.35),
    accuracy: Math.min(0.93, profile.accuracy + (tier - 1) * 0.03),
    fireIntervalMult: Math.max(0.55, profile.fireIntervalMult - (tier - 1) * 0.05),
    jumpChance: profile.jumpChance,
    canDeflect: profile.canDeflect,
    hasBackShield: profile.hasBackShield,
    isBoss: true,
    bossKind: profile.id,
    style: profile.style,
  };
}

export function makeZombieSpec(floor: number, variant: number): EnemySpawnSpec {
  const hpScale = 1 + (floor - 1) * 0.18;
  const speedScale = Math.min(5.2, 5.4 + floor * 0.35);

  const variants: Array<{
    name: string;
    weaponId: string;
    hp: number;
    speedMult: number;
    style: RobloxAvatarStyle;
    canDeflect?: boolean;
  }> = [
    {
      name: 'Shambler Zombie',
      weaponId: 'fists',
      hp: 85,
      speedMult: 0.95,
      style: {
        skinColor: '#84cc16',
        torsoColor: '#166534',
        legsColor: '#1c1917',
        hatColor: '#4d7c0f',
        faceStyle: 'boss',
      },
    },
    {
      name: 'Runner Zombie',
      weaponId: 'knife',
      hp: 70,
      speedMult: 1.36,
      style: {
        skinColor: '#a3e635',
        torsoColor: '#991b1b',
        legsColor: '#18181b',
        hatColor: '#ef4444',
        faceStyle: 'boss',
      },
    },
    {
      name: 'Bone Archer',
      weaponId: 'bow',
      hp: 65,
      speedMult: 0.85,
      style: {
        skinColor: '#e7e5e4',
        torsoColor: '#292524',
        legsColor: '#1c1917',
        hatColor: '#a8a29e',
        faceStyle: 'boss',
      },
    },
    {
      name: 'Plague Spitter',
      weaponId: 'flare_gun',
      hp: 80,
      speedMult: 0.9,
      style: {
        skinColor: '#4ade80',
        torsoColor: '#065f46',
        legsColor: '#0f172a',
        hatColor: '#a3e635',
        faceStyle: 'sweat',
      },
    },
    {
      name: 'Riot Zombie',
      weaponId: 'assault_rifle',
      hp: 120,
      speedMult: 0.8,
      style: {
        skinColor: '#65a30d',
        torsoColor: '#334155',
        legsColor: '#0f172a',
        hatColor: '#38bdf8',
        faceStyle: 'boss',
      },
    },
    {
      name: 'Skeleton Guard',
      weaponId: 'katana',
      hp: 90,
      speedMult: 1.12,
      canDeflect: true,
      style: {
        skinColor: '#f5f5f4',
        torsoColor: '#44403c',
        legsColor: '#292524',
        hatColor: '#dc2626',
        faceStyle: 'boss',
      },
    },
  ];

  const v = variants[variant % variants.length];
  return {
    name: v.name,
    weaponId: v.weaponId,
    hp: Math.round(v.hp * hpScale),
    speed: Number((speedScale * v.speedMult).toFixed(1)),
    accuracy: Math.min(0.82, 0.48 + floor * 0.03),
    fireIntervalMult: Math.max(0.78, 1.45 - floor * 0.04),
    jumpChance: v.weaponId === 'fists' ? 0.22 : 0.16,
    canDeflect: v.canDeflect,
    hasBackShield: v.weaponId === 'assault_rifle' && floor > 2,
    style: {
      ...v.style,
      isEnemy: true,
    },
  };
}
