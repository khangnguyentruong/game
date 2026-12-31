import { ALL_WEAPONS, WEAPONS_BY_ID, WeaponDef } from '../data/weapons';
import { getMapIdForLevel } from './ArenaMaps';
import { RobloxAvatarStyle } from './RobloxCharacter3D';

export type GameMode = 'campaign' | 'gungame' | 'range' | 'multiplayer' | 'bossrush' | 'tower';

export interface EnemySpawnSpec {
  name: string;
  weaponId: string;
  hp: number;
  speed: number;
  accuracy: number;
  fireIntervalMult: number;
  jumpChance: number;
  canDeflect?: boolean;
  hasBackShield?: boolean;
  isDummy?: boolean;
  isBoss?: boolean;
  bossKind?: 'combie' | 'skeleton' | 'juggernaut' | 'phantom' | 'void_warden';
  style: RobloxAvatarStyle;
}

export interface LevelPlan {
  level: number;
  title: string;
  subtitle: string;
  threatBadge: string;
  mapId: string;
  scoreMultiplier: number;
  maxConcurrent: number;
  enemies: EnemySpawnSpec[];
  isBossLevel: boolean;
}

const RIVAL_NAMES = [
  'NosniyFan',
  'Sensei_Duel',
  'KatanaTiming',
  'ScytheDash_RBX',
  'Archnemesis_1',
  'ExogunSweat',
  'SlideJumpPro',
  'SatchelFlyer',
  'KeyperGod',
  'FreezeShorty',
  'EnergyBounce',
  'KarambitFlick',
  'OnyxChampion',
  'PermafrostKing',
];

export function buildShootingRangePlan(): LevelPlan {
  return {
    level: 1,
    title: 'SHOOTING RANGE',
    subtitle: 'Test All 53 Weapons, Skins, Wraps, Finishers & Movement Tech!',
    threatBadge: 'FREE PRACTICE',
    mapId: 'arena',
    scoreMultiplier: 1.0,
    maxConcurrent: 4,
    isBossLevel: false,
    enemies: [
      {
        name: 'Target_Bot_Static',
        weaponId: 'handgun',
        hp: 150,
        speed: 0,
        accuracy: 0,
        fireIntervalMult: 999,
        jumpChance: 0,
        isDummy: true,
        style: {
          skinColor: '#fcd34d',
          torsoColor: '#ef4444',
          legsColor: '#1e293b',
          faceStyle: 'smirk',
        },
      },
      {
        name: 'Strafe_Bot',
        weaponId: 'assault_rifle',
        hp: 150,
        speed: 6.5,
        accuracy: 0,
        fireIntervalMult: 999,
        jumpChance: 0.25,
        isDummy: true,
        style: {
          skinColor: '#fcd34d',
          torsoColor: '#f97316',
          legsColor: '#1e293b',
          faceStyle: 'sweat',
        },
      },
      {
        name: 'Katana_Bot',
        weaponId: 'katana',
        hp: 150,
        speed: 4.5,
        accuracy: 0,
        fireIntervalMult: 999,
        jumpChance: 0.15,
        canDeflect: true,
        isDummy: true,
        style: {
          skinColor: '#fde68a',
          torsoColor: '#18181b',
          legsColor: '#090d16',
          hatColor: '#ef4444',
          faceStyle: 'sweat',
        },
      },
      {
        name: 'Shield_Bot',
        weaponId: 'assault_rifle',
        hp: 150,
        speed: 3.5,
        accuracy: 0,
        fireIntervalMult: 999,
        jumpChance: 0,
        hasBackShield: true,
        isDummy: true,
        style: {
          skinColor: '#fcd34d',
          torsoColor: '#2563eb',
          legsColor: '#0f172a',
          faceStyle: 'smirk',
        },
      },
    ],
  };
}

export function buildLevelPlan(level: number): LevelPlan {
  const mapId = getMapIdForLevel(level);
  const isBossLevel = level % 5 === 0;
  const scoreMultiplier = Number((1 + (level - 1) * 0.25).toFixed(2));

  if (level === 1) {
    return {
      level: 1,
      title: 'ROUND 1 • ARENA 1v2',
      subtitle: 'Mirrored Arena Duel — Test Slide-Jumps & Headshots!',
      threatBadge: 'BEGINNER • 1.0x',
      mapId: 'arena',
      scoreMultiplier,
      maxConcurrent: 2,
      isBossLevel: false,
      enemies: [
        {
          name: 'Starter_Rival',
          weaponId: 'handgun',
          hp: 100,
          speed: 5.8,
          accuracy: 0.42,
          fireIntervalMult: 1.85,
          jumpChance: 0.15,
          style: {
            skinColor: '#fcd34d',
            torsoColor: '#ef4444',
            legsColor: '#1e293b',
            faceStyle: 'smirk',
          },
        },
        {
          name: 'Arena_Challenger',
          weaponId: 'assault_rifle',
          hp: 115,
          speed: 6.4,
          accuracy: 0.48,
          fireIntervalMult: 1.75,
          jumpChance: 0.22,
          style: {
            skinColor: '#fde68a',
            torsoColor: '#dc2626',
            legsColor: '#0f172a',
            hatColor: '#18181b',
            faceStyle: 'smirk',
          },
        },
      ],
    };
  }

  if (level === 2) {
    return {
      level: 2,
      title: 'ROUND 2 • CONSTRUCTION',
      subtitle: 'Watch for Crane Snipers, Shotgun Rushers & Explosive Barrels!',
      threatBadge: 'STANDARD • 1.25x',
      mapId: 'construction',
      scoreMultiplier,
      maxConcurrent: 3,
      isBossLevel: false,
      enemies: [
        {
          name: 'Pump_Rusher',
          weaponId: 'shotgun',
          hp: 125,
          speed: 7.4,
          accuracy: 0.54,
          fireIntervalMult: 1.5,
          jumpChance: 0.3,
          style: {
            skinColor: '#fcd34d',
            torsoColor: '#ea580c',
            legsColor: '#18181b',
            hatColor: '#18181b',
            faceStyle: 'smirk',
          },
        },
        {
          name: 'Crane_Marksman',
          weaponId: 'sniper',
          hp: 115,
          speed: 6.2,
          accuracy: 0.62,
          fireIntervalMult: 1.7,
          jumpChance: 0.18,
          style: {
            skinColor: '#fcd34d',
            torsoColor: '#dc2626',
            legsColor: '#0f172a',
            hatColor: '#ef4444',
            faceStyle: 'sweat',
          },
        },
        {
          name: 'Sheriff_44',
          weaponId: 'revolver',
          hp: 120,
          speed: 7.0,
          accuracy: 0.58,
          fireIntervalMult: 1.45,
          jumpChance: 0.26,
          style: {
            skinColor: '#fcd34d',
            torsoColor: '#b45309',
            legsColor: '#27272a',
            hatColor: '#78350f',
            faceStyle: 'smirk',
          },
        },
      ],
    };
  }

  if (level === 3) {
    return {
      level: 3,
      title: 'ROUND 3 • CROSSROADS',
      subtitle: 'Katana Deflectors, Pipe Launchers & Wildcat Sprayers!',
      threatBadge: 'GOLD RANK • 1.5x',
      mapId: 'crossroads',
      scoreMultiplier,
      maxConcurrent: 3,
      isBossLevel: false,
      enemies: [
        {
          name: 'Katana_Reflect',
          weaponId: 'katana',
          hp: 135,
          speed: 9.2,
          accuracy: 0.7,
          fireIntervalMult: 1.1,
          jumpChance: 0.42,
          canDeflect: true,
          style: {
            skinColor: '#fde68a',
            torsoColor: '#18181b',
            legsColor: '#090d16',
            hatColor: '#ef4444',
            faceStyle: 'sweat',
          },
        },
        {
          name: 'Pipe_Demoman',
          weaponId: 'grenade_launcher',
          hp: 140,
          speed: 7.2,
          accuracy: 0.58,
          fireIntervalMult: 1.45,
          jumpChance: 0.3,
          hasBackShield: true,
          style: {
            skinColor: '#fdba74',
            torsoColor: '#ca8a04',
            legsColor: '#292524',
            hatColor: '#facc15',
            faceStyle: 'smirk',
          },
        },
        {
          name: 'Wildcat_Runner',
          weaponId: 'wildcat',
          hp: 130,
          speed: 8.4,
          accuracy: 0.56,
          fireIntervalMult: 1.35,
          jumpChance: 0.36,
          style: {
            skinColor: '#fcd34d',
            torsoColor: '#dc2626',
            legsColor: '#1e293b',
            faceStyle: 'sweat',
          },
        },
        {
          name: 'Burst_Demon',
          weaponId: 'burst_rifle',
          hp: 130,
          speed: 7.5,
          accuracy: 0.6,
          fireIntervalMult: 1.4,
          jumpChance: 0.32,
          style: {
            skinColor: '#fcd34d',
            torsoColor: '#991b1b',
            legsColor: '#090d16',
            faceStyle: 'sweat',
          },
        },
      ],
    };
  }

  if (level === 4) {
    return {
      level: 4,
      title: 'ROUND 4 • SPLASH SWEATS',
      subtitle: 'Prime Loadout Rivals: Exogun, Energy Bounce & Scythe!',
      threatBadge: 'DIAMOND • 1.75x',
      mapId: 'splash',
      scoreMultiplier,
      maxConcurrent: 4,
      isBossLevel: false,
      enemies: [
        {
          name: 'Exogun_Prime',
          weaponId: 'exogun',
          hp: 150,
          speed: 8.5,
          accuracy: 0.68,
          fireIntervalMult: 1.25,
          jumpChance: 0.45,
          hasBackShield: true,
          style: {
            skinColor: '#fef08a',
            torsoColor: '#f59e0b',
            legsColor: '#0f172a',
            hatColor: '#fbbf24',
            faceStyle: 'sweat',
          },
        },
        {
          name: 'Chainsaw_Revver',
          weaponId: 'chainsaw',
          hp: 155,
          speed: 9.8,
          accuracy: 0.75,
          fireIntervalMult: 1.0,
          jumpChance: 0.38,
          style: {
            skinColor: '#fcd34d',
            torsoColor: '#dc2626',
            legsColor: '#18181b',
            hatColor: '#eab308',
            faceStyle: 'boss',
          },
        },
        {
          name: 'Apex_Ricochet',
          weaponId: 'energy_rifle',
          hp: 145,
          speed: 8.1,
          accuracy: 0.66,
          fireIntervalMult: 1.25,
          jumpChance: 0.4,
          style: {
            skinColor: '#e0f2fe',
            torsoColor: '#0284c7',
            legsColor: '#0f172a',
            hatColor: '#22d3ee',
            faceStyle: 'sweat',
          },
        },
        {
          name: 'Keythe_Movement',
          weaponId: 'scythe',
          hp: 145,
          speed: 9.7,
          accuracy: 0.72,
          fireIntervalMult: 1.05,
          jumpChance: 0.52,
          style: {
            skinColor: '#e2e8f0',
            torsoColor: '#b91c1c',
            legsColor: '#090d16',
            hatColor: '#f59e0b',
            faceStyle: 'sweat',
          },
        },
      ],
    };
  }

  if (isBossLevel) {
    const bossTier = Math.floor(level / 5);
    const bossWeapons = ['minigun', 'distortion', 'permafrost', 'rpg', 'scepter'];
    const bossWeaponId = bossWeapons[(bossTier - 1) % bossWeapons.length];
    const bossHp = 450 + bossTier * 140;
    const guardCount = Math.min(4, 1 + bossTier);

    const guardPool = [
      'exogun',
      'energy_pistols',
      'katana',
      'permafrost',
      'flamethrower',
      'warper',
      'maul',
    ];
    const enemies: EnemySpawnSpec[] = [
      {
        name: bossTier === 1 ? 'ARCHNEMESIS BOSS' : `ARCHNEMESIS #${bossTier}`,
        weaponId: bossWeaponId,
        hp: bossHp,
        speed: 7.5 + Math.min(2.2, bossTier * 0.3),
        accuracy: Math.min(0.86, 0.68 + bossTier * 0.04),
        fireIntervalMult: Math.max(0.85, 1.15 - bossTier * 0.06),
        jumpChance: 0.35,
        hasBackShield: true,
        isBoss: true,
        style: {
          skinColor: '#fde047',
          torsoColor: '#dc2626',
          legsColor: '#090d16',
          hatColor: '#facc15',
          isBoss: true,
          faceStyle: 'boss',
        },
      },
    ];

    for (let g = 0; g < guardCount; g++) {
      const wId = guardPool[(level + g) % guardPool.length];
      const isMelee = WEAPONS_BY_ID[wId]?.slot === 'melee';
      enemies.push({
        name: `Nemesis_Duo_${g + 1}`,
        weaponId: wId,
        hp: 145 + level * 12,
        speed: (isMelee ? 9.6 : 8.2) + Math.min(2.0, level * 0.12),
        accuracy: Math.min(0.85, 0.62 + level * 0.02),
        fireIntervalMult: Math.max(0.85, 1.25 - level * 0.03),
        jumpChance: 0.45,
        canDeflect: wId === 'katana',
        style: {
          skinColor: '#e2e8f0',
          torsoColor: '#991b1b',
          legsColor: '#0f172a',
          hatColor: '#facc15',
          faceStyle: 'sweat',
        },
      });
    }

    return {
      level,
      title: `ROUND ${level} • ONYX BOSS`,
      subtitle: `Defeat ${enemies[0].name} & ${guardCount} Ranked Guards!`,
      threatBadge: `ARCHNEMESIS • ${scoreMultiplier}x`,
      mapId: 'onyx',
      scoreMultiplier,
      maxConcurrent: 4,
      isBossLevel: true,
      enemies,
    };
  }

  const count = Math.min(12, 3 + Math.floor(level * 0.85));
  const combatWeapons = ALL_WEAPONS.filter(
    (w) =>
      w.slot !== 'utility' &&
      w.id !== 'riot_shield' &&
      (level >= 6 || w.rarity !== 'contraband')
  );

  const enemies: EnemySpawnSpec[] = [];
  for (let i = 0; i < count; i++) {
    const w: WeaponDef = combatWeapons[(level * 3 + i * 5) % combatWeapons.length];
    const isMelee = w.slot === 'melee';
    enemies.push({
      name: RIVAL_NAMES[(level * 2 + i) % RIVAL_NAMES.length],
      weaponId: w.id,
      hp: Math.round(120 + level * 16),
      speed: (isMelee ? 9.6 : 7.9) + Math.min(2.6, level * 0.16),
      accuracy: Math.min(0.9, 0.58 + level * 0.028),
      fireIntervalMult: Math.max(0.76, 1.32 - level * 0.045),
      jumpChance: Math.min(0.68, 0.32 + level * 0.03),
      canDeflect: w.id === 'katana',
      hasBackShield: i % 4 === 0,
      style: {
        skinColor: '#fcd34d',
        torsoColor: '#dc2626',
        legsColor: '#0f172a',
        hatColor: w.colors.accent,
        faceStyle: level >= 7 ? 'sweat' : 'smirk',
      },
    });
  }

  const threatLabel = level >= 11 ? 'ARCHNEMESIS' : level >= 8 ? 'ONYX RANK' : 'DIAMOND';

  return {
    level,
    title: `ROUND ${level} • ${mapId.toUpperCase()}`,
    subtitle: `Eliminate ${count} Ranked Rivals!`,
    threatBadge: `${threatLabel} • ${scoreMultiplier}x`,
    mapId,
    scoreMultiplier,
    maxConcurrent: Math.min(5, 3 + Math.floor(level / 4)),
    isBossLevel: false,
    enemies,
  };
}

export const GUN_GAME_LADDER: string[] = [
  'assault_rifle',
  'shotgun',
  'exogun',
  'katana',
  'sniper',
  'energy_rifle',
  'revolver',
  'scythe',
  'gunblade',
  'energy_pistols',
  'grenade_launcher',
  'chainsaw',
  'permafrost',
  'daggers',
  'minigun',
  'warper',
  'flamethrower',
  'maul',
  'distortion',
  'rpg',
  'glass_cannon',
  'glast_shard',
];
