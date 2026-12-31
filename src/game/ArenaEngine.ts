import * as THREE from 'three';
import {
  ALL_WEAPONS,
  CosmeticsState,
  DEFAULT_COSMETICS,
  WEAPONS_BY_ID,
  WeaponDef,
  WeaponSlot,
} from '../data/weapons';
import {
  BuiltArenaMap,
  buildArenaMap,
  createRobloxStudTexture,
} from './ArenaMaps';
import {
  EnemySpawnSpec,
  GUN_GAME_LADDER,
  GameMode,
  LevelPlan,
  buildLevelPlan,
  buildShootingRangePlan,
} from './LevelConfig';
import {
  BuiltRobloxAvatar,
  buildRobloxAvatar,
  setAvatarWeapon,
} from './RobloxCharacter3D';
import { soundEngine } from './SoundEngine';
import { buildWeapon3D } from './WeaponModel3D';
import { MultiplayerSession, NetMsg } from './Multiplayer';
import { BOSS_PROFILES, makeBossSpawnSpec, makeZombieSpec } from './BossConfig';

function forwardFromInput(forward: number, right: number, yaw: number): { x: number; z: number } {
  return {
    x: -Math.sin(yaw) * forward + Math.cos(yaw) * right,
    z: -Math.cos(yaw) * forward - Math.sin(yaw) * right,
  };
}

export interface RemotePlayer {
  root: THREE.Group;
  avatar: BuiltRobloxAvatar;
  tx: number;
  ty: number;
  tz: number;
  tyaw: number;
  name: string;
  w: string;
  skin: string;
  wrap: string;
  moving: boolean;
  hp: number;
  lastSeen: number;
}

export interface EnemyHudTag {
  id: number;
  name: string;
  weaponName: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  isBoss: boolean;
  frozen: boolean;
  stunned: boolean;
}

export interface DamagePopupEvent {
  id: number;
  amount: number;
  headshot: boolean;
  x: number;
  y: number;
  tag?: string;
}

export interface StyleBannerEvent {
  id: number;
  text: string;
  subtext?: string;
  weaponId?: string;
}

export interface KillfeedItem {
  id: number;
  killer: string;
  victim: string;
  weaponName: string;
  headshot: boolean;
  tag?: string;
}

export interface HudSnapshot {
  status: 'lobby' | 'playing' | 'paused' | 'level_clear' | 'game_over';
  mode: GameMode;
  level: number;
  levelTitle: string;
  levelSubtitle: string;
  threatBadge: string;
  mapName: string;
  matchSeconds: number;
  scoreMultiplier: number;
  score: number;
  highScore: number;
  keysEarned: number;
  combo: number;
  kills: number;
  levelKills: number;
  levelTotalEnemies: number;
  headshots: number;
  hp: number;
  trailHp: number;
  maxHp: number;
  shield: number;
  activeSlot: WeaponSlot;
  activeWeapon: WeaponDef;
  slotStates: Record<
    WeaponSlot,
    {
      weapon: WeaponDef;
      ammo: number;
      magSize: number;
      reloading: boolean;
      reloadProgress: number;
    }
  >;
  bowCharge: number; // 0..1 when drawing Bow
  grenadeCook: number; // 0..1 when holding Grenade
  grenadeFuse: number | null; // live countdown of thrown grenade
  movementTag: string;
  gunbladeMode: 'gun' | 'blade';
  activeSatchels: number;
  isAds: boolean;
  isScopedSniper: boolean;
  deflectActive: boolean;
  warHornActive: boolean;
  blindAlpha: number;
  damageFlash: number;
  thirdPerson: boolean;
  pointerLocked: boolean;
  gunGameIndex: number;
  gunGameTotal: number;
  bossInfo: { name: string; title: string; hp: number; maxHp: number } | null;
  towerFloor: number;
  towerZombiesLeft: number;
  towerPhase: string;
  enemyTags: EnemyHudTag[];
  killfeed: KillfeedItem[];
}

interface ActiveEnemy {
  id: number;
  spec: EnemySpawnSpec;
  weapon: WeaponDef;
  avatar: BuiltRobloxAvatar;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  grounded: boolean;
  fireCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  bossSkillTimer: number;
  slideTimer: number;
  slideDir: number;
  frozenTimer: number;
  stunTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  chillTimer: number;
  deflectTimer: number;
  animTime: number;
  sniperLaser?: THREE.Line;
}

interface FlyingProjectile {
  id: number;
  mesh: THREE.Object3D;
  fromPlayer: boolean;
  weapon: WeaponDef;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  bouncesLeft: number;
  isMine?: boolean;
  isSatchel?: boolean;
  isGrenade?: boolean;
  fuse?: number;
  maxFuse?: number;
  isThrownSpear?: boolean;
  stuck?: boolean;
  armed?: boolean;
  damageOverride?: number;
}

interface TowerLoot {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  kind: 'heal' | 'ammo';
  life: number;
}

interface ActiveZone {
  kind: 'fire' | 'smoke' | 'holodome';
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  tickTimer: number;
  mesh: THREE.Object3D;
}

interface VisualEffect {
  mesh: THREE.Object3D;
  life: number;
  maxLife: number;
  expandRate?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  gravity?: number;
  tipOver?: boolean;
}

export interface ArenaCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onHitmarker: (headshot: boolean, eliminated: boolean) => void;
  onDamagePopup: (popup: DamagePopupEvent) => void;
  onBanner: (banner: StyleBannerEvent) => void;
}

const BASE_FOV = 98; // Authentic Roblox RIVALS wide competitive FOV!

export class ArenaEngine {
  private container: HTMLElement;
  private callbacks: ArenaCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private viewmodelGroup: THREE.Group;
  private currentViewWeaponMesh: THREE.Group | null = null;
  private playerAvatar: BuiltRobloxAvatar;

  private currentMap: BuiltArenaMap | null = null;
  private levelPlan: LevelPlan = buildLevelPlan(1);

  public status: HudSnapshot['status'] = 'lobby';
  public mode: GameMode = 'campaign';
  public thirdPerson = false;
  public autoFireAssist = false;
  public sensitivity = 1.0;

  private loadoutIds: Record<WeaponSlot, string> = {
    primary: 'assault_rifle',
    secondary: 'exogun',
    melee: 'katana',
    utility: 'satchel',
  };
  private cosmetics: CosmeticsState = {
    perWeaponSkin: { ...DEFAULT_COSMETICS.perWeaponSkin },
    wrapId: DEFAULT_COSMETICS.wrapId,
    charmId: DEFAULT_COSMETICS.charmId,
    finisherId: DEFAULT_COSMETICS.finisherId,
  };

  private activeSlot: WeaponSlot = 'primary';
  private gunGameIndex = 0;

  private slotRuntime: Record<
    WeaponSlot,
    { ammo: number; reloading: boolean; reloadTimer: number }
  > = {
    primary: { ammo: 25, reloading: false, reloadTimer: 0 },
    secondary: { ammo: 8, reloading: false, reloadTimer: 0 },
    melee: { ammo: 0, reloading: false, reloadTimer: 0 },
    utility: { ammo: 3, reloading: false, reloadTimer: 0 },
  };

  // Player Physics & Authentic RIVALS Tech State
  private px = 0;
  private py = 0.1;
  private pz = 24;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private yaw = 0;
  private pitch = 0;
  private lastYaw = 0;
  private grounded = true;
  private slideTimer = 0;
  private slideDuration = 0.46;
  private slideElapsed = 0;
  private slideCooldown = 0;
  private slideDirX = 0;
  private slideDirZ = 0;
  private strafeSmoothX = 0;
  private strafeSmoothZ = 0;
  private currentEyeH = 2.15;
  private bunnyWindow = 0;
  private landingMomentum = 0;
  private doubleJumpWeaponsUsed = new Set<string>();
  private airJumpsUsed = 0;
  private onRamp = false;
  private movementTag = '';
  private movementTagTimer = 0;
  private vmSwayX = 0;
  private vmSwayY = 0;
  private grenadeCooking = false;
  private grenadeCookTime = 0;
  private activeGrenadeId: number | null = null;

  private hp = 150;
  private trailHp = 150;
  private maxHp = 150;
  private shield = 0;
  private playerBurnTimer = 0;

  private fireCooldown = 0;
  private burstRemaining = 0;
  private burstTimer = 0;
  private altCooldown = 0;
  private deflectTimer = 0;
  private warHornTimer = 0;
  private inspectTimer = 0;
  private bowDrawing = false;
  private bowCharge = 0;
  private gunbladeMode: 'gun' | 'blade' = 'gun';
  private chainsawRevving = false;
  private shieldBlocking = false;
  private minigunSpinning = false;
  private grappleTarget: THREE.Vector3 | null = null;
  private grappleLine: THREE.Line | null = null;

  private recoilKick = 0;
  private meleeSwingAnim = 0;
  private walkBobTime = 0;
  private charmSwingAngle = 0;
  private damageFlash = 0;
  private blindAlpha = 0;
  private dualAlternate = false;

  // Score & Match Progression
  private level = 1;
  private score = 0;
  private highScore = 0;
  private keysEarned = 0;
  private combo = 0;
  private comboTimer = 0;
  private totalKills = 0;
  private levelKills = 0;
  private headshots = 0;
  private levelStartTime = 0;
  private killfeed: KillfeedItem[] = [];

  // Entities
  private enemies: ActiveEnemy[] = [];
  private spawnQueue: EnemySpawnSpec[] = [];
  private spawnTimer = 0;
  private projectiles: FlyingProjectile[] = [];
  private zones: ActiveZone[] = [];
  private towerLoot: TowerLoot[] = [];
  private vfx: VisualEffect[] = [];

  private towerFloor = 1;
  private towerQueue: EnemySpawnSpec[] = [];
  private towerBossSpawned = false;
  private bossRushMapId = 'boxing_ring';
  private nextId = 1;
  private animFrameId = 0;
  private clock = new THREE.Clock();
  private hudSyncAccum = 0;
  private lobbyOrbitAngle = 0;

  // Input State
  private keysDown = new Set<string>();
  private mouseFireDown = false;
  private mouseAltDown = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFireDown = false;
  private touchAltDown = false;
  private pointerLocked = false;
  private fallbackDragLook = false;
  private lastClientX = 0;
  private lastClientY = 0;

  // Multiplayer & juice state
  private mp: MultiplayerSession | null = null;
  private remotes = new Map<string, RemotePlayer>();
  private mpDead = false;
  private mpKills = 0;
  private myName = 'Player';
  private netAccum = 0;
  private shake = 0;

  constructor(container: HTMLElement, callbacks: ArenaCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    try {
      this.highScore = Number(localStorage.getItem('rivals_100_highscore') || '0');
      this.keysEarned = Number(localStorage.getItem('rivals_100_keys') || '250');
    } catch {
      this.highScore = 0;
      this.keysEarned = 250;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.0035);

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, width / height, 0.08, 320);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Bright Crisp Roblox Daylight Lighting!
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.25);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.85);
    this.sunLight.position.set(28, 48, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 120;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    this.viewmodelGroup = new THREE.Group();
    this.camera.add(this.viewmodelGroup);

    this.playerAvatar = buildRobloxAvatar(
      {
        skinColor: '#fcd34d',
        torsoColor: '#2563eb',
        legsColor: '#18181b',
        hatColor: '#18181b',
        isEnemy: false,
        faceStyle: 'sweat',
      },
      this.getActiveWeapon(),
      this.cosmetics.wrapId,
      this.getSkinForWeapon(this.getActiveWeapon().id)
    );
    this.playerAvatar.root.visible = false;
    this.scene.add(this.playerAvatar.root);

    this.loadArenaMap('arena');
    this.resetSlotAmmo();
    this.rebuildViewmodel();
    this.bindEvents();
    this.emitHud();

    this.loop = this.loop.bind(this);
    this.animFrameId = requestAnimationFrame(this.loop);
  }

  private getSkinForWeapon(weaponId: string): string {
    return this.cosmetics.perWeaponSkin[weaponId] ?? 'default';
  }

  private getWeaponForSlot(slot: WeaponSlot): WeaponDef {
    if (this.mode === 'gungame') {
      const wId = GUN_GAME_LADDER[this.gunGameIndex % GUN_GAME_LADDER.length];
      return WEAPONS_BY_ID[wId] ?? ALL_WEAPONS[0];
    }
    return WEAPONS_BY_ID[this.loadoutIds[slot]] ?? ALL_WEAPONS[0];
  }

  public getActiveWeapon(): WeaponDef {
    return this.getWeaponForSlot(this.activeSlot);
  }

  public setBossRushMap(mapId: string) {
    this.bossRushMapId = mapId;
  }

  public setLoadoutAndCosmetics(
    loadout: Record<WeaponSlot, string>,
    cosmetics: CosmeticsState
  ) {
    this.loadoutIds = { ...loadout };
    this.cosmetics = {
      perWeaponSkin: { ...cosmetics.perWeaponSkin },
      wrapId: cosmetics.wrapId,
      charmId: cosmetics.charmId,
      finisherId: cosmetics.finisherId,
    };
    this.resetSlotAmmo();
    this.rebuildViewmodel();
    this.syncPlayerAvatarEquipment();
    this.emitHud();
  }

  private syncPlayerAvatarEquipment() {
    const activeW = this.getActiveWeapon();
    setAvatarWeapon(
      this.playerAvatar,
      activeW,
      this.cosmetics.wrapId,
      this.getSkinForWeapon(activeW.id)
    );
    // Show Riot Shield on back when equipped in melee slot while holding another weapon!
    this.playerAvatar.backShieldMesh.visible =
      this.loadoutIds.melee === 'riot_shield' && this.activeSlot !== 'melee';
  }

  public getLoadout() {
    return { ...this.loadoutIds };
  }

  private resetSlotAmmo() {
    (['primary', 'secondary', 'melee', 'utility'] as WeaponSlot[]).forEach((slot) => {
      const w = this.getWeaponForSlot(slot);
      this.slotRuntime[slot] = {
        ammo: w.magSize > 0 ? w.magSize : 0,
        reloading: false,
        reloadTimer: 0,
      };
    });
    this.gunbladeMode = 'gun';
    this.bowDrawing = false;
    this.bowCharge = 0;
  }

  private rebuildViewmodel() {
    while (this.viewmodelGroup.children.length > 0) {
      this.viewmodelGroup.remove(this.viewmodelGroup.children[0]);
    }
    const weapon = this.getActiveWeapon();
    const mesh = buildWeapon3D(weapon, {
      namedSkinId: this.getSkinForWeapon(weapon.id),
      wrapId: this.cosmetics.wrapId,
      charmId: this.cosmetics.charmId,
      includeHands: true,
      gunbladeBladeMode: weapon.id === 'gunblade' && this.gunbladeMode === 'blade',
    });
    mesh.position.set(0.27, -0.23, -0.44);
    this.viewmodelGroup.add(mesh);
    this.currentViewWeaponMesh = mesh;
    this.viewmodelGroup.visible = !this.thirdPerson && this.status === 'playing';
  }

  private loadArenaMap(mapId: string) {
    if (this.currentMap) {
      this.scene.remove(this.currentMap.group);
    }
    this.clearDynamicEntities();
    const built = buildArenaMap(mapId);
    this.currentMap = built;
    this.scene.add(built.group);
    this.scene.background = new THREE.Color(built.skyColor);
    this.scene.fog = new THREE.FogExp2(built.fogColor, built.fogDensity);
    this.sunLight.intensity = built.sunIntensity;
    this.hemiLight.color.setHex(built.hemiSkyColor);
    this.hemiLight.groundColor.setHex(built.hemiGroundColor);

    this.px = built.playerSpawn.x;
    this.py = built.playerSpawn.y;
    this.pz = built.playerSpawn.z;
    this.yaw = built.playerSpawn.yaw;
    this.lastYaw = this.yaw;
    this.pitch = 0;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
  }

  private clearDynamicEntities() {
    for (const e of this.enemies) {
      this.scene.remove(e.avatar.root);
      if (e.sniperLaser) this.scene.remove(e.sniperLaser);
    }
    this.enemies = [];
    this.spawnQueue = [];

    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];

    for (const z of this.zones) {
      this.scene.remove(z.mesh);
    }
    this.zones = [];

    for (const loot of this.towerLoot) {
      this.scene.remove(loot.mesh);
    }
    this.towerLoot = [];

    for (const v of this.vfx) {
      this.scene.remove(v.mesh);
    }
    this.vfx = [];

    if (this.grappleLine) {
      this.scene.remove(this.grappleLine);
      this.grappleLine = null;
    }
    this.grappleTarget = null;
  }

  public startNewGame(mode: GameMode, startLevel = 1) {
    this.mode = mode;
    this.level = startLevel;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.totalKills = 0;
    this.headshots = 0;
    this.gunGameIndex = 0;
    this.killfeed = [];
    this.startLevel(this.level);
  }

  private getBossRushMap(id: string): string {
    const found = BOSS_PROFILES.find((b) => b.id === id);
    return found?.mapId ?? 'boxing_ring';
  }

  public startLevel(levelNum: number) {
    this.level = levelNum;
    if (this.mode === 'bossrush') {
      const profile = BOSS_PROFILES[(levelNum - 1) % BOSS_PROFILES.length];
      const tier = Math.floor((levelNum - 1) / BOSS_PROFILES.length) + 1;
      const boss = makeBossSpawnSpec(profile, tier);
      const addCount = Math.min(3, 1 + Math.floor(levelNum / 2));
      const escorts: EnemySpawnSpec[] = [];
      for (let i = 0; i < addCount; i++) {
        escorts.push({
          name: i % 2 === 0 ? 'Boss Guard' : 'Elite Mercenary',
          weaponId: profile.id === 'skeleton' ? 'bow' : i % 2 === 0 ? 'assault_rifle' : 'shotgun',
          hp: 100 + levelNum * 20,
          speed: 7.5 + levelNum * 0.3,
          accuracy: Math.min(0.78, 0.55 + levelNum * 0.03),
          fireIntervalMult: Math.max(0.85, 1.3 - levelNum * 0.03),
          jumpChance: 0.35,
          style: {
            skinColor: profile.id === 'skeleton' ? '#e7e5e4' : '#fcd34d',
            torsoColor: profile.id === 'skeleton' ? '#44403c' : '#dc2626',
            legsColor: '#18181b',
            hatColor: '#ef4444',
            isEnemy: true,
            faceStyle: profile.id === 'skeleton' ? 'boss' : 'smirk',
          },
        });
      }
      this.levelPlan = {
        level: levelNum,
        title: `BOSS ${levelNum} • ${boss.name}`,
        subtitle: `${profile.title} • ${profile.description}`,
        threatBadge: `BOSS RUSH • ${profile.title}`,
        mapId: this.getBossRushMap(this.bossRushMapId),
        scoreMultiplier: 2.0 + (levelNum - 1) * 0.35,
        maxConcurrent: 4,
        enemies: [boss, ...escorts],
        isBossLevel: true,
      };
    } else if (this.mode === 'tower') {
      this.towerFloor = levelNum;
      this.towerBossSpawned = false;
      const towerMaps = ['crossroads', 'construction', 'bone_graveyard', 'onyx', 'skyrise'];
      const floorMap = towerMaps[(levelNum - 1) % towerMaps.length];
      const isBossFloor = levelNum % 2 === 0;
      const bossProfile = BOSS_PROFILES[(Math.floor(levelNum / 2) - 1) % BOSS_PROFILES.length];
      const zombieCount = 12 + levelNum * 6;
      this.towerQueue = [];
      for (let i = 0; i < zombieCount; i++) {
        this.towerQueue.push(makeZombieSpec(levelNum, i));
      }
      this.levelPlan = {
        level: levelNum,
        title: `ZOMBIE TOWER • FLOOR ${levelNum}`,
        subtitle: isBossFloor
          ? `Clear ${zombieCount} Zombies + Defeat ${bossProfile.name}!`
          : `Survive ${zombieCount} Zombies! Loot Drops Enable Upgrades!`,
        threatBadge: isBossFloor ? `BOSS FLOOR • ${zombieCount} ZOMBIES` : `WAVE • ${zombieCount} ZOMBIES`,
        mapId: floorMap,
        scoreMultiplier: 1.4 + (levelNum - 1) * 0.3,
        maxConcurrent: Math.min(18, 10 + levelNum * 2),
        enemies: isBossFloor ? [makeBossSpawnSpec(bossProfile, Math.ceil(levelNum / 2))] : [],
        isBossLevel: isBossFloor,
      };
    } else {
      this.levelPlan =
        this.mode === 'range' ? buildShootingRangePlan() : buildLevelPlan(levelNum);
    }
    this.loadArenaMap(this.levelPlan.mapId);

    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.shield = 0;
    this.playerBurnTimer = 0;
    this.activeSlot = 'primary';
    this.resetSlotAmmo();
    this.rebuildViewmodel();
    this.syncPlayerAvatarEquipment();

    this.levelKills = 0;
    this.levelStartTime = performance.now();
    this.spawnQueue = [...this.levelPlan.enemies];
    this.spawnTimer = 0.2;

    this.status = 'playing';
    this.viewmodelGroup.visible = !this.thirdPerson;
    this.playerAvatar.root.visible = this.thirdPerson;

    this.callbacks.onBanner({
      id: this.nextId++,
      text: this.levelPlan.title,
      subtext: this.levelPlan.subtitle,
    });
    this.emitHud();
  }

  public retryCurrentLevel() {
    this.score = Math.floor(this.score * 0.9);
    this.startLevel(this.level);
  }

  public setPaused(paused: boolean) {
    if (paused && this.status === 'playing') {
      this.status = 'paused';
      this.exitPointerLock();
      this.emitHud();
    } else if (!paused && this.status === 'paused') {
      this.status = 'playing';
      this.emitHud();
    }
  }

  public returnToLobby() {
    if (this.mp) {
      this.mp.close();
      this.mp = null;
      this.clearRemotes();
      this.mode = 'campaign';
    }
    this.status = 'lobby';
    this.exitPointerLock();
    this.clearDynamicEntities();
    this.loadArenaMap('arena');
    this.viewmodelGroup.visible = false;
    this.playerAvatar.root.visible = true;
    this.playerAvatar.root.position.set(0, 2.6, 0);
    this.playerAvatar.root.rotation.y = Math.PI;
    this.syncPlayerAvatarEquipment();
    this.emitHud();
  }

  public toggleThirdPerson() {
    this.thirdPerson = !this.thirdPerson;
    this.viewmodelGroup.visible = !this.thirdPerson && this.status === 'playing';
    this.playerAvatar.root.visible = this.thirdPerson || this.status === 'lobby';
    this.emitHud();
  }

  public requestPointerLock() {
    if (this.status !== 'playing') return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Ignore on touch devices
    }
  }

  public exitPointerLock() {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  // ================= AUTHENTIC RIVALS CONTROLS API =================
  public selectSlot(slot: WeaponSlot) {
    if (this.mode === 'gungame') return;
    if (this.activeSlot === slot) return;
    const prevWeapon = this.getActiveWeapon();
    this.activeSlot = slot;
    if (prevWeapon.id === 'grenade') {
      this.grenadeCooking = false;
      this.grenadeCookTime = 0;
    }
    const nextWeapon = this.getActiveWeapon();
    // Triple/Quadruple Jump: swapping to a NEW passive-double-jump weapon midair grants another air jump!
    if (
      !this.grounded &&
      nextWeapon.passiveDoubleJump &&
      !this.doubleJumpWeaponsUsed.has(nextWeapon.id) &&
      this.airJumpsUsed < 3
    ) {
      this.movementTag = `${nextWeapon.name.toUpperCase()} SWAP JUMP READY!`;
      this.movementTagTimer = 1.0;
    }
    this.fireCooldown = 0.09;
    this.burstRemaining = 0;
    this.bowCharge = 0;
    this.chainsawRevving = false;
    this.shieldBlocking = false;
    this.minigunSpinning = false;
    this.rebuildViewmodel();
    this.syncPlayerAvatarEquipment();
    this.emitHud();
  }

  public cycleWeaponInActiveSlot(): Record<WeaponSlot, string> {
    if (this.mode === 'gungame') return { ...this.loadoutIds };
    const pool = ALL_WEAPONS.filter((w) => w.slot === this.activeSlot);
    const curIdx = pool.findIndex((w) => w.id === this.loadoutIds[this.activeSlot]);
    const nextW = pool[(curIdx + 1) % pool.length];
    this.loadoutIds[this.activeSlot] = nextW.id;
    this.slotRuntime[this.activeSlot] = {
      ammo: nextW.magSize > 0 ? nextW.magSize : 0,
      reloading: false,
      reloadTimer: 0,
    };
    this.gunbladeMode = 'gun';
    this.rebuildViewmodel();
    this.syncPlayerAvatarEquipment();
    soundEngine.playUtility('reload');
    this.callbacks.onBanner({
      id: this.nextId++,
      text: `${nextW.name}`,
      subtext: nextW.abilityLabel,
      weaponId: nextW.id,
    });
    this.emitHud();
    return { ...this.loadoutIds };
  }

  public triggerInspect() {
    if (this.status !== 'playing') return;
    this.inspectTimer = 1.05;
    this.charmSwingAngle += 1.4;
  }

  /**
   * Authentic RIVALS Quick Melee [F]: Swaps to Melee & immediately uses Melee Ability / Dash!
   */
  public triggerQuickMelee() {
    if (this.status !== 'playing' || this.mode === 'gungame') return;
    this.selectSlot('melee');
    const meleeW = this.getWeaponForSlot('melee');
    if (meleeW.altAbility !== 'none') {
      this.tryAltAction();
    } else {
      this.tryPrimaryAction();
    }
  }

  /**
   * Authentic RIVALS Quick Utility [G]: Equips & throws Utility (or detonates Satchels if empty)!
   */
  public triggerQuickUtility() {
    if (this.status !== 'playing' || this.mode === 'gungame') return;
    this.selectSlot('utility');
    const utilW = this.getWeaponForSlot('utility');
    const st = this.slotRuntime.utility;
    if (utilW.id === 'satchel' && st.ammo <= 0 && this.countActiveSatchels() > 0) {
      this.detonatePlayerSatchels();
      return;
    }
    this.tryPrimaryAction();
  }

  /**
   * Authentic RIVALS Jump + Slide-Jump Momentum Tech + Bow/Fists Double Jump!
   */
  public triggerJump() {
    if (this.status !== 'playing') return;
    const weapon = this.getActiveWeapon();
    const baseSpd = 11.4 * weapon.moveSpeedMult;

    // SLIDE-JUMP CANCEL: instant responsive launch with controlled momentum
    if (this.slideTimer > 0 && this.grounded && this.slideElapsed >= 0.05) {
      this.slideTimer = 0;
      const curSpeed = Math.hypot(this.pvx, this.pvz);
      const adsBonus = this.isAdsActive() ? 1.05 : 1.0;
      const boosted = Math.min(18.0, Math.max(curSpeed * 1.12, baseSpd * 1.38 * adsBonus));
      const dirX = curSpeed > 1 ? this.pvx / curSpeed : this.slideDirX;
      const dirZ = curSpeed > 1 ? this.pvz / curSpeed : this.slideDirZ;
      this.pvx = dirX * boosted;
      this.pvz = dirZ * boosted;
      this.pvy = 12.4;
      this.grounded = false;
      this.airJumpsUsed = 0;
      this.doubleJumpWeaponsUsed.clear();
      if (weapon.passiveDoubleJump) this.doubleJumpWeaponsUsed.add(weapon.id);
      this.movementTag = this.isAdsActive() ? 'ADS SLIDE-JUMP ⚡' : 'SLIDE-JUMP ⚡';
      this.movementTagTimer = 1.1;
      soundEngine.playSlide();
      return;
    }

    // BUNNY-HOP / STRAFE-JUMP: Jump right on landing while keeping speed (+7% per hop up to cap)!
    if (this.grounded) {
      const curSpeed = Math.hypot(this.pvx, this.pvz);
      const canBunny = this.bunnyWindow > 0 || curSpeed > baseSpd * 1.12;
      if (canBunny && curSpeed > 3) {
        const hopSpeed = Math.min(19.5, Math.max(curSpeed, this.landingMomentum) * 1.05);
        const dirX = this.pvx / curSpeed;
        const dirZ = this.pvz / curSpeed;
        this.pvx = dirX * hopSpeed;
        this.pvz = dirZ * hopSpeed;
        this.movementTag = 'BUNNY HOP +7%';
        this.movementTagTimer = 0.95;
      } else {
        this.movementTag = 'JUMP';
        this.movementTagTimer = 0.45;
      }
      this.pvy = 12.4;
      this.grounded = false;
      this.airJumpsUsed = 0;
      this.doubleJumpWeaponsUsed.clear();
      this.bunnyWindow = 0;
      if (weapon.passiveDoubleJump) this.doubleJumpWeaponsUsed.add(weapon.id);
      return;
    }

    // Air Jump (Double / Triple / Quadruple Jump via Fists/Bow/Daggers swapping!)
    if (weapon.passiveDoubleJump && this.airJumpsUsed < 3 && !this.doubleJumpWeaponsUsed.has(weapon.id)) {
      this.doubleJumpWeaponsUsed.add(weapon.id);
      this.airJumpsUsed++;
      this.pvy = 11.8;
      this.movementTag =
        this.airJumpsUsed >= 3 ? 'QUADRUPLE JUMP!!' : this.airJumpsUsed === 2 ? 'TRIPLE JUMP!' : 'DOUBLE JUMP';
      this.movementTagTimer = 1.0;
      soundEngine.playUtility('bounce');
    }
  }

  public triggerSlide() {
    if (this.status !== 'playing') return;

    // Slide Cancel: pressing slide again mid-slide pops up while keeping horizontal burst!
    if (this.slideTimer > 0) {
      this.slideTimer = 0;
      this.slideCooldown = 0.18;
      this.movementTag = 'SLIDE CANCEL';
      this.movementTagTimer = 0.7;
      return;
    }

    if (!this.grounded || this.slideCooldown > 0) return;
    const weapon = this.getActiveWeapon();
    const baseSpd = 11.4 * weapon.moveSpeedMult;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const curSpeed = Math.hypot(this.pvx, this.pvz);
    const wishX = forwardFromInput(this.strafeSmoothZ, this.strafeSmoothX, this.yaw).x;
    const wishZ = forwardFromInput(this.strafeSmoothZ, this.strafeSmoothX, this.yaw).z;

    if (curSpeed > 1.6) {
      this.slideDirX = this.pvx / curSpeed;
      this.slideDirZ = this.pvz / curSpeed;
    } else {
      const hasInput = Math.abs(this.strafeSmoothZ) + Math.abs(this.strafeSmoothX) > 0.1;
      this.slideDirX = hasInput ? wishX : fx;
      this.slideDirZ = hasInput ? wishZ : fz;
    }

    const burst = Math.min(16.6, Math.max(curSpeed * 1.1, baseSpd * 1.3));
    this.pvx = this.slideDirX * burst;
    this.pvz = this.slideDirZ * burst;
    this.slideDuration = this.onRamp ? 0.56 : 0.46;
    this.slideTimer = this.slideDuration;
    this.slideElapsed = 0;
    this.slideCooldown = 0.16;
    this.bunnyWindow = 0;
    this.movementTag = this.onRamp ? 'RAMP GLIDE 🛹' : 'SLIDING 🛹';
    this.movementTagTimer = 0.7;
    soundEngine.playSlide();
  }

  public triggerReload() {
    if (this.status !== 'playing') return;
    const st = this.slotRuntime[this.activeSlot];
    const w = this.getActiveWeapon();
    if (w.magSize <= 0 || st.reloading || st.ammo >= w.magSize) return;
    st.reloading = true;
    st.reloadTimer = w.reloadTime;
    soundEngine.playUtility('reload');
    this.emitHud();
  }

  public setTouchMove(nx: number, ny: number) {
    this.touchMoveX = Math.max(-1, Math.min(1, nx));
    this.touchMoveY = Math.max(-1, Math.min(1, ny));
  }

  public addLookDelta(dx: number, dy: number) {
    if (this.status !== 'playing') return;
    const zoomScale =
      this.isAdsActive() && this.getActiveWeapon().zoomFov <= 40 ? 0.42 : 1.0;
    this.yaw -= dx * 0.0025 * this.sensitivity * zoomScale;
    this.pitch = Math.max(
      -1.45,
      Math.min(1.45, this.pitch - dy * 0.0023 * this.sensitivity * zoomScale)
    );
    // Impulse weapon viewmodel sway spring
    this.vmSwayX = Math.max(-0.055, Math.min(0.055, this.vmSwayX - dx * 0.00055));
    this.vmSwayY = Math.max(-0.04, Math.min(0.04, this.vmSwayY + dy * 0.00045));
  }

  public setTouchFire(down: boolean) {
    this.touchFireDown = down;
    if (this.status !== 'playing') return;
    if (down) {
      this.handlePrimaryPress();
    } else {
      this.handlePrimaryRelease();
    }
  }

  public setTouchAlt(down: boolean) {
    this.touchAltDown = down;
    if (down && this.status === 'playing') {
      this.tryAltAction();
    } else if (!down) {
      this.chainsawRevving = false;
      this.shieldBlocking = false;
      this.minigunSpinning = false;
    }
  }

  private isAdsActive(): boolean {
    const w = this.getActiveWeapon();
    return (
      (this.mouseAltDown || this.touchAltDown) &&
      (w.altAbility === 'ads' ||
        w.altAbility === 'scope' ||
        w.altAbility === 'bow_zoom')
    );
  }

  private bindEvents() {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.status === 'playing') this.setPaused(true);
        else if (this.status === 'paused') this.setPaused(false);
        return;
      }

      this.keysDown.add(e.code);

      if (this.status === 'level_clear' && e.code === 'Enter') {
        this.startLevel(this.level + 1);
        return;
      }

      if (this.status !== 'playing') return;

      if (e.code === 'Digit1') this.selectSlot('primary');
      else if (e.code === 'Digit2') this.selectSlot('secondary');
      else if (e.code === 'Digit3') this.selectSlot('melee');
      else if (e.code === 'Digit4') this.selectSlot('utility');
      else if (e.code === 'KeyQ') {
        // RIVALS Pro Bind: Q quick-toggles Primary <-> Secondary!
        this.selectSlot(this.activeSlot === 'primary' ? 'secondary' : 'primary');
      } else if (e.code === 'KeyF') {
        // Authentic RIVALS Quick Melee!
        this.triggerQuickMelee();
      } else if (e.code === 'KeyG') {
        // Authentic RIVALS Quick Utility!
        this.triggerQuickUtility();
      } else if (e.code === 'KeyT') {
        // Authentic RIVALS Weapon Inspect!
        this.triggerInspect();
      } else if (e.code === 'KeyN') {
        this.cycleWeaponInActiveSlot();
      } else if (e.code === 'Space') {
        e.preventDefault();
        this.triggerJump();
      } else if (
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyC' ||
        e.code === 'ControlLeft'
      ) {
        this.triggerSlide();
      } else if (e.code === 'KeyR') {
        this.triggerReload();
      } else if (e.code === 'KeyV') {
        this.toggleThirdPerson();
      } else if (e.code === 'Enter') {
        this.handlePrimaryPress();
      } else if (e.code === 'KeyE') {
        this.mouseAltDown = true;
        this.tryAltAction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keysDown.delete(e.code);
      if (e.code === 'Enter') {
        this.handlePrimaryRelease();
      }
      if (e.code === 'KeyE') {
        this.mouseAltDown = false;
        this.chainsawRevving = false;
        this.shieldBlocking = false;
        this.minigunSpinning = false;
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (this.status !== 'playing') return;
      if (e.target === this.renderer.domElement) {
        this.lastClientX = e.clientX;
        this.lastClientY = e.clientY;
        this.fallbackDragLook = true;
        if (!this.pointerLocked) {
          this.requestPointerLock();
        }
      }
      if (e.target !== this.renderer.domElement && !this.pointerLocked) return;

      if (e.button === 0) {
        this.mouseFireDown = true;
        this.handlePrimaryPress();
      } else if (e.button === 2) {
        this.mouseAltDown = true;
        this.tryAltAction();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      this.fallbackDragLook = false;
      if (e.button === 0) {
        this.mouseFireDown = false;
        this.handlePrimaryRelease();
      }
      if (e.button === 2) {
        this.mouseAltDown = false;
        this.chainsawRevving = false;
        this.shieldBlocking = false;
        this.minigunSpinning = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.status !== 'playing') return;
      if (this.pointerLocked) {
        this.addLookDelta(e.movementX, e.movementY);
      } else if (this.fallbackDragLook) {
        const dx = e.clientX - this.lastClientX;
        const dy = e.clientY - this.lastClientY;
        this.lastClientX = e.clientX;
        this.lastClientY = e.clientY;
        this.addLookDelta(dx * 1.65, dy * 1.65);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (this.status !== 'playing' || this.mode === 'gungame') return;
      const slots: WeaponSlot[] = ['primary', 'secondary', 'melee', 'utility'];
      const idx = slots.indexOf(this.activeSlot);
      const next = slots[(idx + (e.deltaY > 0 ? 1 : 3)) % 4];
      this.selectSlot(next);
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      if (!this.pointerLocked) {
        this.mouseFireDown = false;
        this.mouseAltDown = false;
      }
      this.emitHud();
    };

    const onContextMenu = (e: MouseEvent) => {
      if (e.target === this.renderer.domElement) e.preventDefault();
    };

    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('resize', onResize);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('resize', onResize);
    };
  }

  private cleanupListeners: () => void = () => {};

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    this.cleanupListeners();
    this.exitPointerLock();
    this.renderer.dispose();
  }

  // ================= BOW DRAW & PRIMARY / ALT SKILLS =================
  private handlePrimaryPress() {
    const w = this.getActiveWeapon();
    this.inspectTimer = 0;
    // GRENADE COOK: Hold LMB to cook with visible fuse ring, release to throw!
    if (w.id === 'grenade') {
      const st = this.slotRuntime[this.activeSlot];
      if (!st.reloading && st.ammo > 0) {
        this.grenadeCooking = true;
        this.grenadeCookTime = 0;
        this.movementTag = 'GRENADE COOKED — SLIDE-JUMP!';
        this.movementTagTimer = 1.2;
      } else if (st.ammo <= 0) {
        this.triggerReload();
      }
      return;
    }
    if (w.behavior === 'bow_charge') {
      const st = this.slotRuntime[this.activeSlot];
      if (!st.reloading && st.ammo > 0 && this.fireCooldown <= 0) {
        this.bowDrawing = true;
        this.bowCharge = 0.1;
      } else if (st.ammo <= 0) {
        this.triggerReload();
      }
      return;
    }
    this.tryPrimaryAction();
  }

  private handlePrimaryRelease() {
    const w = this.getActiveWeapon();
    if (w.behavior === 'bow_charge' && this.bowDrawing) {
      this.bowDrawing = false;
      this.releaseChargedBow(w, this.bowCharge);
      this.bowCharge = 0;
    }
    if (w.id === 'grenade' && this.grenadeCooking) {
      this.releaseCookedGrenade(w, Math.min(2.8, this.grenadeCookTime));
    }
  }

  private releaseCookedGrenade(w: WeaponDef, cookedSeconds: number) {
    this.grenadeCooking = false;
    this.grenadeCookTime = 0;
    if (this.status !== 'playing' || this.activeSlot !== 'utility' || w.id !== 'grenade') return;
    const st = this.slotRuntime[this.activeSlot];
    if (st.reloading || st.ammo <= 0) return;
    st.ammo--;
    if (st.ammo <= 0) {
      st.reloading = true;
      st.reloadTimer = w.reloadTime;
    }

    // Quick tap throws snappy 1.05s fuse; held cook subtracts cook time; min 0.36s so player can SLIDE-JUMP away!
    const fuse = cookedSeconds < 0.18 ? 1.05 : Math.max(0.36, 2.85 - cookedSeconds);
    const origin = this.getEyePosition().addScaledVector(this.getAimDirection(0), 0.55);
    const dir = this.getAimDirection(0.01);
    const proj = this.spawnProjectile(w, origin, dir, 21, 23, true);
    if (proj) {
      proj.isGrenade = true;
      proj.fuse = fuse;
      proj.maxFuse = fuse;
      this.activeGrenadeId = proj.id;
      this.movementTag = `GRENADE LIVE • ${fuse.toFixed(1)}s`;
      this.movementTagTimer = 1.1;
    }
    soundEngine.playShot('throw');
    this.fireCooldown = 0.25;
    this.emitHud();
  }

  private releaseChargedBow(w: WeaponDef, charge: number) {
    const st = this.slotRuntime[this.activeSlot];
    if (st.ammo <= 0) return;
    st.ammo--;
    if (st.ammo <= 0) {
      st.reloading = true;
      st.reloadTimer = w.reloadTime;
    }

    this.fireCooldown = 0.28;
    const scaledDmg = Math.round(40 + charge * 60); // 40 quick -> 100 full draw!
    const speed = 38 + charge * 44;
    const gravity = Math.max(1.2, 8.5 - charge * 7.2);

    soundEngine.playShot('throw');
    this.recoilKick = 0.08;
    const eye = this.getEyePosition();
    const dir = this.getAimDirection(0.003 * (1 - charge));
    this.spawnProjectile(w, eye, dir, speed, gravity, true, scaledDmg);
    this.emitHud();
  }

  private getEyePosition(): THREE.Vector3 {
    const eyeH = this.slideTimer > 0 ? 1.15 : 2.15;
    return new THREE.Vector3(this.px, this.py + eyeH, this.pz);
  }

  private getAimDirection(spreadRad = 0): THREE.Vector3 {
    const dir = new THREE.Vector3(0, 0, -1);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    dir.applyEuler(euler);
    if (spreadRad > 0) {
      dir.x += (Math.random() - 0.5) * spreadRad * 2;
      dir.y += (Math.random() - 0.5) * spreadRad * 2;
      dir.z += (Math.random() - 0.5) * spreadRad * 2;
      dir.normalize();
    }
    return dir;
  }

  private countActiveSatchels(): number {
    return this.projectiles.filter((p) => p.fromPlayer && p.isSatchel).length;
  }

  public detonatePlayerSatchels() {
    let detonated = 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.fromPlayer && p.isSatchel) {
        // Stuck satchels deal 50 Critical damage; mid-air deal 25 + 150% Mobility Jump!
        const dmg = p.stuck ? 50 : 25;
        this.explodeAt(
          p.x,
          p.y,
          p.z,
          7.6,
          dmg,
          0xef4444,
          true,
          true,
          false,
          false,
          1.45 // 145% Satchel-Jump impulse!
        );
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        detonated++;
      }
    }
    if (detonated > 0) {
      this.emitHud();
    }
  }

  private tryAltAction() {
    if (this.status !== 'playing') return;
    const w = this.getActiveWeapon();
    this.inspectTimer = 0;

    // RMB on Grenade = 0.48s instant-boost grenade (or instant-release held grenade!)
    if (w.id === 'grenade') {
      if (this.grenadeCooking) {
        this.grenadeCookTime = 2.4; // drop right away with ~0.45s fuse
        this.releaseCookedGrenade(w, 2.4);
      } else {
        this.releaseCookedGrenade(w, 2.35);
      }
      return;
    }

    // Satchel RMB Remote Detonation!
    if (w.altAbility === 'satchel_detonate' || this.countActiveSatchels() > 0 && w.id === 'satchel') {
      this.detonatePlayerSatchels();
      return;
    }

    if (w.altAbility === 'minigun_spin') {
      this.minigunSpinning = true;
      return;
    }

    if (w.altAbility === 'airblast' && this.altCooldown <= 0) {
      // Flamethrower RMB Airblast pushes enemies & deflects enemy projectiles!
      this.altCooldown = 1.4;
      soundEngine.playSlide();
      const eye = this.getEyePosition();
      const look = this.getAimDirection(0);
      this.spawnShockwaveRing(
        eye.x + look.x * 2.5,
        eye.y + look.y * 2.5,
        eye.z + look.z * 2.5,
        3.8,
        0xbae6fd
      );
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - this.px, e.z - this.pz);
        if (d < 8.0) {
          e.vx += look.x * 20;
          e.vz += look.z * 20;
          e.vy = 9.0;
        }
      }
      for (const p of this.projectiles) {
        if (!p.fromPlayer && Math.hypot(p.x - this.px, p.z - this.pz) < 7.0) {
          p.fromPlayer = true;
          p.vx = look.x * 38;
          p.vy = look.y * 38;
          p.vz = look.z * 38;
        }
      }
      return;
    }

    if (w.altAbility === 'permafrost_beam' && this.altCooldown <= 0) {
      // Permafrost RMB: Dumps remaining magazine to fire a solid Freeze Ray!
      const st = this.slotRuntime[this.activeSlot];
      if (!st.reloading && st.ammo >= 4) {
        const spent = st.ammo;
        st.ammo = 0;
        st.reloading = true;
        st.reloadTimer = w.reloadTime;
        this.altCooldown = 2.5;

        const eye = this.getEyePosition();
        const dir = this.getAimDirection(0);
        const hit = this.raycastWorldAndEnemies(eye, dir, w.range);
        this.spawnTracer(eye.clone().add(new THREE.Vector3(0, -0.1, 0)), hit.point, 0x38bdf8, 0.08);
        this.spawnShockwaveRing(hit.point.x, hit.point.y, hit.point.z, 4.8, 0x7dd3fc);
        soundEngine.playShot('laser');

        const freezeSecs = 1.0 + (spent / w.magSize) * 2.6;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - hit.point.x, e.z - hit.point.z) <= 5.0 || hit.enemy?.id === e.id) {
            e.frozenTimer = freezeSecs;
            this.damageEnemy(e, 24, false, 'PERMA-FROZEN!');
          }
        }
        this.emitHud();
      }
      return;
    }

    if (w.altAbility === 'vortex_pull' && this.altCooldown <= 0) {
      this.altCooldown = 2.8;
      const eye = this.getEyePosition();
      const dir = this.getAimDirection(0);
      const hit = this.raycastWorldAndEnemies(eye, dir, 75);
      this.explodeAt(
        hit.point.x,
        hit.point.y + 0.6,
        hit.point.z,
        8.5,
        35,
        0xc026d3,
        true,
        false,
        true
      );
      return;
    }

    if (w.altAbility === 'double_jump') {
      if (this.altCooldown <= 0) {
        this.altCooldown = 1.4;
        this.pvy = Math.max(this.pvy, 11.2);
        this.grounded = false;
        this.performMeleeStrike(w, 1.35, 5.2);
      }
      return;
    }

    if (w.altAbility === 'katana_deflect' && this.altCooldown <= 0) {
      this.deflectTimer = 1.35;
      this.altCooldown = 2.4;
      soundEngine.playDeflect();
      return;
    }

    if (w.altAbility === 'scythe_dash' && this.altCooldown <= 0) {
      this.altCooldown = 2.1;
      const dir = this.getAimDirection(0);
      this.pvx = dir.x * 24.5;
      this.pvy = Math.max(8.0, dir.y * 22.5 + 4.5);
      this.pvz = dir.z * 24.5;
      this.grounded = false;
      this.meleeSwingAnim = 1.0;
      soundEngine.playShot('melee');
      this.performMeleeStrike(w, 1.15, 6.5);
      return;
    }

    if (w.altAbility === 'backstab_lunge' && this.altCooldown <= 0) {
      this.altCooldown = 1.9;
      const dir = this.getAimDirection(0);
      this.pvx = dir.x * 19.5;
      this.pvz = dir.z * 19.5;
      this.meleeSwingAnim = 1.0;
      soundEngine.playShot('melee');
      this.performMeleeStrike(w, 1.25, 5.8);
      return;
    }

    if (w.altAbility === 'chainsaw_rev') {
      this.chainsawRevving = true;
      return;
    }

    if (w.altAbility === 'shield_block') {
      this.shieldBlocking = true;
      if (this.altCooldown <= 0) {
        this.altCooldown = 1.0;
        this.meleeSwingAnim = 0.8;
        this.performMeleeStrike(w, 1.0, 5.5, 18);
      }
      return;
    }

    if (w.altAbility === 'axe_spin' && this.altCooldown <= 0) {
      this.altCooldown = 2.1;
      this.meleeSwingAnim = 1.4;
      const dir = this.getAimDirection(0);
      this.pvx += dir.x * 11;
      this.pvz += dir.z * 11;
      soundEngine.playShot('melee');
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= 6.8 && Math.abs(e.y - this.py) < 3.5) {
          this.damageEnemy(e, w.damage + 30, false, 'SPIN CLEAVE!');
          const nx = (e.x - this.px) / Math.max(0.1, dist);
          const nz = (e.z - this.pz) / Math.max(0.1, dist);
          e.vx += nx * 15;
          e.vz += nz * 15;
          e.vy = 6.5;
        }
      }
      this.spawnShockwaveRing(this.px, this.py + 1.0, this.pz, 6.0, 0xef4444);
      return;
    }

    if (w.altAbility === 'trowel_wall' && this.altCooldown <= 0 && this.currentMap) {
      // Builds a climbable 3-tier stepped Roblox Stud Brick Wall!
      this.altCooldown = 3.0;
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const wx = this.px + fx * 3.6;
      const wz = this.pz + fz * 3.6;
      const wy = Math.max(0, this.py);

      const snapZ = Math.abs(fz) >= Math.abs(fx);
      const tex = createRobloxStudTexture('#dc2626', 4, 2, false);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
      const wallGroup = new THREE.Group();

      // 3 stacked brick rows
      for (let r = 0; r < 3; r++) {
        const rowMesh = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.95, 0.95), mat);
        rowMesh.position.y = r * 0.95 + 0.475;
        rowMesh.castShadow = true;
        wallGroup.add(rowMesh);
      }
      wallGroup.position.set(wx, wy, wz);
      if (!snapZ) wallGroup.rotation.y = Math.PI / 2;
      this.currentMap.group.add(wallGroup);

      const wSpanX = snapZ ? 4.8 : 0.95;
      const wSpanZ = snapZ ? 0.95 : 4.8;
      this.currentMap.colliders.push({
        minX: wx - wSpanX / 2,
        maxX: wx + wSpanX / 2,
        minY: wy,
        maxY: wy + 2.85,
        minZ: wz - wSpanZ / 2,
        maxZ: wz + wSpanZ / 2,
        isTemporary: true,
        expiresAt: performance.now() + 14000,
        mesh: wallGroup,
      });
      soundEngine.playUtility('reload');
      return;
    }

    if (w.altAbility === 'spear_throw' && this.altCooldown <= 0) {
      this.altCooldown = 2.0;
      this.meleeSwingAnim = 1.0;
      soundEngine.playShot('throw');
      const eye = this.getEyePosition();
      const dir = this.getAimDirection(0.002);
      this.spawnProjectile(w, eye, dir, 52, 2.2, true, 75, true);
      return;
    }

    if (w.altAbility === 'maul_slam' && this.altCooldown <= 0) {
      this.altCooldown = 2.6;
      this.meleeSwingAnim = 1.3;
      soundEngine.playExplosion(false);
      this.spawnShockwaveRing(this.px, this.py + 0.25, this.pz, 7.8, 0xf59e0b);
      for (const e of [...this.enemies]) {
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (dist <= 8.0) {
          this.damageEnemy(e, 50, false, 'MAUL SLAM!');
          const nx = (e.x - this.px) / Math.max(0.1, dist);
          const nz = (e.z - this.pz) / Math.max(0.1, dist);
          e.vx += nx * 24;
          e.vz += nz * 24;
          e.vy = 11.5;
        }
      }
      return;
    }

    if (w.altAbility === 'gunblade_dash' && this.altCooldown <= 0) {
      this.altCooldown = 2.0;
      const dir = this.getAimDirection(0);
      this.pvx = dir.x * 22;
      this.pvy = Math.max(6.5, dir.y * 18 + 3.5);
      this.pvz = dir.z * 22;
      this.grounded = false;
      this.meleeSwingAnim = 1.0;
      soundEngine.playShot('melee');
      this.performGunbladeSlash(w);
      return;
    }

    if (w.altAbility === 'fan_hammer' && this.fireCooldown <= 0) {
      const st = this.slotRuntime[this.activeSlot];
      if (!st.reloading && st.ammo > 0) {
        this.burstRemaining = st.ammo;
        this.burstTimer = 0.01;
      }
      return;
    }

    if (w.altAbility === 'warp_blink' && this.altCooldown <= 0 && this.currentMap) {
      this.altCooldown = 2.8;
      const dir = this.getAimDirection(0);
      const limit = this.currentMap.bounds - 2;
      this.px = Math.max(-limit, Math.min(limit, this.px + dir.x * 12));
      this.pz = Math.max(-limit, Math.min(limit, this.pz + dir.z * 12));
      this.py = Math.max(0.1, this.py + Math.max(0, dir.y * 7));
      this.spawnShockwaveRing(this.px, this.py + 1, this.pz, 3.2, 0x2dd4bf);
      soundEngine.playShot('laser');
      return;
    }

    if (w.altAbility === 'quick_heal') {
      const st = this.slotRuntime[this.activeSlot];
      if (!st.reloading && st.ammo > 0) {
        st.ammo--;
        this.hp = Math.min(this.maxHp, this.hp + 30);
        this.playerBurnTimer = 0;
        soundEngine.playUtility('heal');
        this.fireCooldown = 0.35;
        if (st.ammo <= 0) this.triggerReload();
        this.emitHud();
      }
    }
  }

  private tryPrimaryAction() {
    if (this.status !== 'playing' || this.fireCooldown > 0 || this.mpDead) return;

    const w = this.getActiveWeapon();
    const st = this.slotRuntime[this.activeSlot];

    // Gunblade in Blade Mode doesn't require ammo to swing!
    const isGunbladeSlash = w.behavior === 'gunblade_hybrid' && this.gunbladeMode === 'blade';

    if (w.magSize > 0 && !isGunbladeSlash) {
      if (st.reloading) return;
      if (st.ammo <= 0) {
        this.triggerReload();
        return;
      }
    }

    const rateMult = this.warHornTimer > 0 ? 1.25 : 1.0;
    this.fireCooldown = 1 / (w.fireRate * rateMult);

    if (w.burstCount && w.burstCount > 1 && !isGunbladeSlash) {
      this.burstRemaining = w.burstCount - 1;
      this.burstTimer = 0.062;
    }

    this.executeSingleFire(w);
  }

  private executeSingleFire(w: WeaponDef) {
    const st = this.slotRuntime[this.activeSlot];

    // Authentic Gunblade Dual-Mode Hybrid Logic!
    if (w.behavior === 'gunblade_hybrid') {
      if (this.gunbladeMode === 'gun') {
        if (st.ammo <= 0) {
          this.gunbladeMode = 'blade';
          this.rebuildViewmodel();
        } else {
          st.ammo--;
          soundEngine.playShot('rifle');
          this.recoilKick = 0.1;
          const eye = this.getEyePosition();
          const dir = this.getAimDirection(w.spread);
          const res = this.raycastWorldAndEnemies(eye, dir, w.range);
          this.spawnTracer(eye.clone().add(new THREE.Vector3(0.2, -0.14, 0)), res.point, 0xf87171);
          if (res.barrel) this.damageBarrel(res.barrel, 50);
          if (res.satchel) this.detonatePlayerSatchels();
          if (res.enemy) {
            const dmg = res.headshot ? 55 : 45;
            this.damageEnemy(res.enemy, dmg, res.headshot, undefined, w);
          }
          // Transform into Blade Mode!
          this.gunbladeMode = 'blade';
          this.rebuildViewmodel();
          if (st.ammo <= 0) {
            st.reloading = true;
            st.reloadTimer = w.reloadTime;
          }
          this.emitHud();
          return;
        }
      }

      // Blade Mode Slash!
      this.performGunbladeSlash(w);
      this.gunbladeMode = 'gun';
      this.rebuildViewmodel();
      this.emitHud();
      return;
    }

    if (w.magSize > 0) {
      if (st.ammo <= 0) return;
      st.ammo--;
      if (st.ammo <= 0) {
        st.reloading = true;
        st.reloadTimer = w.reloadTime;
      }
    }

    this.recoilKick = Math.min(
      0.22,
      this.recoilKick +
        (w.id === 'sniper' || w.id === 'glass_cannon'
          ? 0.18
          : w.fireRate > 15
          ? 0.025
          : 0.068)
    );

    // Wildcat realistic upward camera recoil climb!
    if (w.cameraRecoil) {
      this.pitch = Math.min(1.42, this.pitch + w.cameraRecoil);
    }

    this.dualAlternate = !this.dualAlternate;

    if (w.behavior === 'melee') {
      this.meleeSwingAnim = 1.0;
      soundEngine.playShot('melee');
      this.performMeleeStrike(w, 1.0, w.range);
      this.emitHud();
      return;
    }

    if (w.behavior === 'util_medkit') {
      this.hp = Math.min(this.maxHp, this.hp + 70);
      this.playerBurnTimer = 0;
      soundEngine.playUtility('heal');
      this.spawnShockwaveRing(this.px, this.py + 1.0, this.pz, 3.0, 0x4ade80);
      this.emitHud();
      return;
    }

    if (w.behavior === 'util_horn') {
      this.warHornTimer = 7.5;
      soundEngine.playUtility('horn');
      this.spawnShockwaveRing(this.px, this.py + 1.2, this.pz, 5.2, 0xfacc15);
      this.emitHud();
      return;
    }

    if (w.behavior === 'util_jumppad' && this.currentMap) {
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const jx = this.px + fx * 2.8;
      const jz = this.pz + fz * 2.8;
      const padMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.5, 0.28, 14),
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#38bdf8',
          emissiveIntensity: 0.85,
        })
      );
      padMesh.position.set(jx, Math.max(0.14, this.py + 0.14), jz);
      this.currentMap.group.add(padMesh);
      this.currentMap.bouncePads.push({
        x: jx,
        y: Math.max(0, this.py),
        z: jz,
        radius: 1.85,
        boostY: 20.5,
        mesh: padMesh,
      });
      this.pvy = 17.5;
      this.grounded = false;
      soundEngine.playUtility('bounce');
      this.emitHud();
      return;
    }

    if (w.behavior === 'util_holodome') {
      const domeMesh = new THREE.Mesh(
        new THREE.SphereGeometry(4.6, 18, 12),
        new THREE.MeshStandardMaterial({
          color: '#22d3ee',
          emissive: '#06b6d4',
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
        })
      );
      domeMesh.position.set(this.px, this.py + 1.2, this.pz);
      this.scene.add(domeMesh);
      this.zones.push({
        kind: 'holodome',
        x: this.px,
        y: this.py,
        z: this.pz,
        radius: 4.6,
        life: 8.0,
        tickTimer: 0,
        mesh: domeMesh,
      });
      soundEngine.playUtility('heal');
      this.emitHud();
      return;
    }

    if (w.behavior === 'util_grappler') {
      const eye = this.getEyePosition();
      const dir = this.getAimDirection(0);
      const hitPoint = this.raycastWorldAndEnemies(eye, dir, w.range);
      this.grappleTarget = hitPoint.point.clone();
      if (hitPoint.enemy) {
        this.damageEnemy(hitPoint.enemy, w.damage, false, 'HOOKED!', w);
      }
      soundEngine.playShot('throw');
      this.emitHud();
      return;
    }

    // Play gunshot audio
    if (w.id === 'sniper' || w.id === 'glass_cannon') soundEngine.playShot('sniper');
    else if (w.pellets > 2) soundEngine.playShot('shotgun');
    else if (
      w.behavior === 'ricochet_beam' ||
      w.behavior === 'exosplash' ||
      w.behavior === 'cryo' ||
      w.behavior === 'vortex' ||
      w.behavior === 'warpbolt'
    ) {
      soundEngine.playShot('laser');
    } else if (w.behavior === 'rocket' || w.behavior === 'grenade_arc') {
      soundEngine.playShot('rocket');
    } else if (w.behavior === 'flame') {
      soundEngine.playShot('flame');
    } else if (w.behavior === 'util_satchel') {
      soundEngine.playBeep();
    } else if (w.slot === 'utility' || w.behavior === 'dagger') {
      soundEngine.playShot('throw');
    } else {
      soundEngine.playShot('rifle');
    }

    const adsMult = this.isAdsActive() ? 0.3 : 1.0;
    const eye = this.getEyePosition();
    const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const muzzleOrigin = eye
      .clone()
      .addScaledVector(
        rightVec,
        w.dualWield ? (this.dualAlternate ? 0.22 : -0.22) : 0.22
      )
      .add(new THREE.Vector3(0, -0.14, 0));

    // ================= ENERGY RIFLE / PISTOLS WALL-RICOCHET LASER =================
    if (w.behavior === 'ricochet_beam') {
      const dir = this.getAimDirection(w.spread * adsMult);
      this.fireRicochetBeam(w, eye, muzzleOrigin, dir, w.ricochetBounces ?? 2);
      this.emitHud();
      return;
    }

    // ================= HITSCAN & GLASS CANNON SHOCKWAVE =================
    if (w.behavior === 'hitscan' || w.behavior === 'shockwave') {
      for (let p = 0; p < w.pellets; p++) {
        const dir = this.getAimDirection(w.spread * adsMult);
        const res = this.raycastWorldAndEnemies(eye, dir, w.range);
        const tracerColor =
          w.behavior === 'shockwave'
            ? 0xf472b6
            : w.id === 'sniper' || w.id === 'crossbow'
            ? 0x38bdf8
            : 0xfde047;
        this.spawnTracer(p === 0 ? muzzleOrigin : eye, res.point, tracerColor);
        this.netShot(p === 0 ? muzzleOrigin : eye, res.point, tracerColor);

        if (res.barrel) this.damageBarrel(res.barrel, w.damage * 2);
        if (res.satchel) this.detonatePlayerSatchels();

        if (res.remote) {
          this.hitRemote(res.remote, Math.round(w.damage * (res.headshot ? w.headshotMult : 1)), res.headshot, w.name);
        }
        if (res.enemy) {
          let dmg = Math.round(w.damage * (res.headshot ? w.headshotMult : 1));
          let tag: string | undefined;
          // Freeze Ray + Shorty / Sniper Shatter Combo!
          if (res.enemy.frozenTimer > 0 && (w.id === 'shorty' || w.id === 'sniper')) {
            dmg = Math.round(dmg * 1.35);
            res.enemy.frozenTimer = 0;
            tag = 'SHATTER!';
          }
          this.damageEnemy(res.enemy, dmg, res.headshot, tag, w, dir);
        }

        if (w.behavior === 'shockwave') {
          this.explodeAt(
            res.point.x,
            res.point.y,
            res.point.z,
            w.splashRadius ?? 4.5,
            45,
            0xe879f9,
            true,
            false
          );
          // Glass Cannon massive backward recoil jump!
          this.pvx -= dir.x * 13;
          this.pvy = Math.max(this.pvy, -dir.y * 12 + 5);
          this.pvz -= dir.z * 13;
          this.grounded = false;
        }
      }
      this.emitHud();
      return;
    }

    // ================= PROJECTILE WEAPONS & UTILITIES =================
    for (let p = 0; p < w.pellets; p++) {
      const dir = this.getAimDirection(w.spread * adsMult);
      let speed = 58;
      let gravity = 0;
      if (w.behavior === 'rocket') speed = 40;
      else if (w.behavior === 'grenade_arc') {
        speed = 30;
        gravity = 16.5;
      } else if (w.behavior === 'dagger') {
        speed = 56;
        gravity = 4.2;
      } else if (w.behavior === 'paintball' || w.behavior === 'slingshot_pellet') {
        speed = 48;
        gravity = 5.5;
      } else if (w.behavior === 'flame') {
        speed = 27;
        gravity = -1.2;
      } else if (w.slot === 'utility') {
        speed = w.behavior === 'util_freeze' ? 44 : 26;
        gravity = w.behavior === 'util_freeze' ? 2.0 : 17.0;
      }
      this.spawnProjectile(w, muzzleOrigin, dir, speed, gravity, true);
    }

    this.emitHud();
  }

  /**
   * Authentic Energy Rifle / Energy Pistols Wall-Bounce Laser Physics!
   */
  private fireRicochetBeam(
    w: WeaponDef,
    eyeOrigin: THREE.Vector3,
    visualStart: THREE.Vector3,
    initialDir: THREE.Vector3,
    maxBounces: number
  ) {
    let curOrigin = eyeOrigin.clone();
    let curVisStart = visualStart.clone();
    let curDir = initialDir.clone().normalize();
    let remainingRange = w.range;
    const beamHex = new THREE.Color(w.colors.glow ?? '#22d3ee').getHex();
    const hitIds = new Set<number>();

    for (let bounce = 0; bounce <= maxBounces; bounce++) {
      const res = this.raycastWorldAndEnemies(curOrigin, curDir, remainingRange);
      this.spawnTracer(
        curVisStart,
        res.point,
        bounce > 0 ? 0xfacc15 : beamHex,
        w.id === 'energy_pistols' ? 0.022 : 0.036
      );

      this.netShot(curVisStart, res.point, 0x22d3ee);
      if (res.remote) {
        this.hitRemote(res.remote, Math.round(w.damage * (res.headshot ? w.headshotMult : 1) * (bounce > 0 ? 2.2 : 1)), res.headshot, w.name);
        break;
      }
      if (res.barrel) {
        this.damageBarrel(res.barrel, 35);
        break;
      }
      if (res.satchel) {
        this.detonatePlayerSatchels();
        break;
      }

      if (res.enemy && !hitIds.has(res.enemy.id)) {
        hitIds.add(res.enemy.id);
        // Bounced Energy Rifle shots deal extra Ricochet Critical damage & bypass frontal shields!
        const bounceMult = bounce > 0 && w.id === 'energy_rifle' ? 2.2 : 1.0;
        const dmg = Math.max(
          2,
          Math.round(w.damage * (res.headshot ? w.headshotMult : 1) * bounceMult)
        );
        this.damageEnemy(
          res.enemy,
          dmg,
          res.headshot || bounce > 0,
          bounce > 0 ? 'RICOCHET!' : undefined,
          w,
          curDir,
          bounce > 0
        );
        if (w.id === 'energy_pistols') break;
      }

      remainingRange -= res.dist;
      if (remainingRange <= 2 || !res.normal || bounce === maxBounces) break;

      // Reflect vector R = D - 2(D·N)N
      const dot = curDir.dot(res.normal);
      curDir.sub(res.normal.clone().multiplyScalar(2 * dot)).normalize();
      curOrigin = res.point.clone().addScaledVector(curDir, 0.08);
      curVisStart = curOrigin.clone();

      if (w.id === 'energy_rifle') {
        soundEngine.playRicochet();
      }
    }
  }

  private performGunbladeSlash(w: WeaponDef) {
    this.meleeSwingAnim = 1.0;
    soundEngine.playShot('melee');
    const st = this.slotRuntime[this.activeSlot];
    const eye = this.getEyePosition();
    const look = this.getAimDirection(0);

    for (const e of [...this.enemies]) {
      const ex = e.x - eye.x;
      const ey = e.y + 1.4 * e.avatar.scale - eye.y;
      const ez = e.z - eye.z;
      const dist = Math.hypot(ex, ey, ez);
      if (dist > 8.0) continue; // Authentic Gunblade 8-stud extended melee reach!
      const toEnemy = new THREE.Vector3(ex, ey, ez).normalize();
      if (toEnemy.dot(look) < 0.38 && dist > 2.4) continue;

      this.damageEnemy(e, 35, false, undefined, w, look);
      // If Gunblade still has ammo and enemy survived the slash, fire automatic +15 Crit bullet!
      if (e.hp > 0 && st.ammo > 0) {
        st.ammo--;
        soundEngine.playShot('rifle');
        this.damageEnemy(e, 15, true, 'GUNBLADE +15!', w, look);
        if (st.ammo <= 0) {
          st.reloading = true;
          st.reloadTimer = w.reloadTime;
        }
      }
    }
  }

  private performMeleeStrike(w: WeaponDef, mult = 1.0, reach = 5.2, extraKnockback = 7.5) {
    const eye = this.getEyePosition();
    const look = this.getAimDirection(0);

    for (const e of [...this.enemies]) {
      const ex = e.x - eye.x;
      const ey = e.y + 1.4 * e.avatar.scale - eye.y;
      const ez = e.z - eye.z;
      const dist = Math.hypot(ex, ey, ez);
      if (dist > reach + 0.8 * e.avatar.scale) continue;

      const toEnemy = new THREE.Vector3(ex, ey, ez).normalize();
      if (toEnemy.dot(look) < 0.4 && dist > 2.2) continue;

      const enemyForward = new THREE.Vector3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
      const playerFlatLook = new THREE.Vector3(look.x, 0, look.z).normalize();
      const isBehind = enemyForward.dot(playerFlatLook) > 0.42;
      const isKnifeType = w.id === 'knife' || w.id === 'glast_shard';

      // Knife Backstab OR Knife on Frozen Rival = Instant 160+ Elimination!
      let dmg = Math.round(w.damage * mult);
      let tag: string | undefined;
      if (isKnifeType && (isBehind || e.frozenTimer > 0)) {
        dmg = 165;
        tag = e.frozenTimer > 0 ? 'FROZEN SHATTER!' : 'BACKSTAB!';
        e.frozenTimer = 0;
      }

      this.damageEnemy(e, dmg, !!tag, tag, w, look, true);
      e.vx += playerFlatLook.x * extraKnockback;
      e.vz += playerFlatLook.z * extraKnockback;
      e.vy = Math.max(e.vy, 4.2);
    }

    if (this.currentMap) {
      for (const b of this.currentMap.barrels) {
        if (!b.exploded && Math.hypot(b.x - this.px, b.z - this.pz) < reach) {
          this.damageBarrel(b, 60);
        }
      }
    }
  }

  private spawnProjectile(
    w: WeaponDef,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    gravity: number,
    fromPlayer: boolean,
    damageOverride?: number,
    isThrownSpear = false
  ): FlyingProjectile | null {
    const color = w.colors.glow ?? w.colors.accent;
    let mesh: THREE.Object3D;

    if (w.behavior === 'util_subspace') {
      mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: '#f472b6',
          emissive: '#ec4899',
          emissiveIntensity: 1.2,
          transparent: true,
          opacity: 0.95,
        })
      );
    } else if (w.behavior === 'util_satchel') {
      const sGroup = new THREE.Group();
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.16, 0.26),
        new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.6 })
      );
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ef4444' })
      );
      led.position.y = 0.09;
      sGroup.add(pack, led);
      mesh = sGroup;
    } else if (isThrownSpear) {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#38bdf8', emissiveIntensity: 0.4 })
      );
      mesh.rotation.x = Math.PI / 2;
      const wrapper = new THREE.Group();
      wrapper.add(mesh);
      wrapper.lookAt(origin.clone().add(dir));
      mesh = wrapper;
    } else if (w.behavior === 'flame') {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 6, 6),
        new THREE.MeshBasicMaterial({
          color: Math.random() > 0.4 ? '#f97316' : '#facc15',
          transparent: true,
          opacity: 0.85,
        })
      );
    } else if (w.behavior === 'bow_charge' || w.behavior === 'arrow' || w.behavior === 'dagger') {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.07, 0.68),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 })
      );
      mesh.lookAt(origin.clone().add(dir));
    } else {
      const radius =
        w.behavior === 'vortex' || w.behavior === 'rocket' || w.slot === 'utility'
          ? 0.23
          : 0.14;
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 8, 8),
        new THREE.MeshBasicMaterial({ color: fromPlayer ? color : '#ff2436' })
      );
    }

    mesh.position.copy(origin);
    this.scene.add(mesh);

    const bounces =
      w.behavior === 'slingshot_pellet'
        ? 2
        : w.behavior === 'grenade_arc' ||
          w.behavior === 'util_frag' ||
          w.behavior === 'util_flash' ||
          w.behavior === 'util_smoke'
        ? 2
        : 0;

    this.projectiles.push({
      id: this.nextId++,
      mesh,
      fromPlayer,
      weapon: w,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx: dir.x * speed,
      vy: dir.y * speed + (gravity > 10 ? 3.8 : 0),
      vz: dir.z * speed,
      gravity,
      life:
        w.behavior === 'flame'
          ? 0.62
          : w.behavior === 'util_frag'
          ? 3.0
          : w.behavior === 'util_satchel'
          ? 35.0
          : w.behavior === 'util_subspace'
          ? 18.0
          : 3.4,
      bouncesLeft: bounces,
      isMine: w.behavior === 'util_subspace',
      isSatchel: w.behavior === 'util_satchel',
      isThrownSpear,
      stuck: false,
      armed: false,
      damageOverride,
    });
    return this.projectiles[this.projectiles.length - 1];
  }

  private spawnTracer(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorHex: number,
    thickness = 0.028
  ) {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const geo = new THREE.CylinderGeometry(thickness * 1.9, thickness * 1.9, dist, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
    });
    mat.blending = THREE.AdditiveBlending;
    mat.depthWrite = false;
    const beam = new THREE.Mesh(geo, mat);
    beam.position.copy(mid);
    beam.lookAt(end);
    this.scene.add(beam);
    this.vfx.push({ mesh: beam, life: 0.11, maxLife: 0.11 });
    this.spawnSparks(end, colorHex, 5, 5);
    this.spawnMuzzleFlash(start, colorHex);
  }

  // ================= VFX: SPARKS, MUZZLE FLASH, REAL EXPLOSIONS =================
  private spawnSparks(pos: THREE.Vector3, colorHex: number, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const s = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.07, 0.07),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      s.position.copy(pos);
      this.scene.add(s);
      this.vfx.push({
        mesh: s,
        life: 0.22 + Math.random() * 0.25,
        maxLife: 0.45,
        vx: (Math.random() - 0.5) * speed,
        vy: Math.random() * speed * 0.9,
        vz: (Math.random() - 0.5) * speed,
        gravity: 18,
      });
    }
  }

  private spawnMuzzleFlash(pos: THREE.Vector3, colorHex: number) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    m.position.copy(pos);
    this.scene.add(m);
    this.vfx.push({ mesh: m, life: 0.06, maxLife: 0.06, expandRate: 6 });
  }

  private spawnExplosionFX(x: number, y: number, z: number, radius: number, colorHex: number) {
    const c = new THREE.Vector3(x, y, z);
    const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };

    // 1) White-hot core flash
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.95, ...additive })
    );
    flash.position.copy(c);
    flash.scale.setScalar(radius * 0.25);
    this.scene.add(flash);
    this.vfx.push({ mesh: flash, life: 0.16, maxLife: 0.16, expandRate: radius * 4 });

    // 2) Fireball chunks that billow outward and fade
    const palette = [0xfff7ae, 0xfacc15, 0xf97316, 0xdc2626, colorHex];
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(1, 10, 8),
        new THREE.MeshBasicMaterial({ color: palette[i % palette.length], opacity: 0.85, transparent: true, depthWrite: false })
      );
      b.position.copy(c).add(
        new THREE.Vector3(
          (Math.random() - 0.5) * radius * 0.6,
          Math.random() * radius * 0.5,
          (Math.random() - 0.5) * radius * 0.6
        )
      );
      b.scale.setScalar(radius * 0.2 * (0.6 + Math.random() * 0.6));
      this.scene.add(b);
      this.vfx.push({
        mesh: b,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        expandRate: radius * 1.6,
        vx: (Math.random() - 0.5) * radius * 2.2,
        vy: 1 + Math.random() * radius * 1.2,
        vz: (Math.random() - 0.5) * radius * 2.2,
        gravity: 4,
      });
    }

    // 3) Ground shock ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 40),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, opacity: 0.85, ...additive })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.12, z);
    ring.scale.setScalar(radius * 0.3);
    this.scene.add(ring);
    this.vfx.push({ mesh: ring, life: 0.55, maxLife: 0.55, expandRate: radius * 2.4 });

    // 4) Rising smoke
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(1, 8, 6),
        new THREE.MeshBasicMaterial({ color: '#4b5563', opacity: 0.5, transparent: true, depthWrite: false })
      );
      s.position.copy(c).add(
        new THREE.Vector3((Math.random() - 0.5) * radius * 0.8, Math.random() * radius * 0.4, (Math.random() - 0.5) * radius * 0.8)
      );
      s.scale.setScalar(radius * 0.35);
      this.scene.add(s);
      this.vfx.push({
        mesh: s,
        life: 1.4 + Math.random() * 0.6,
        maxLife: 2.0,
        expandRate: radius * 0.7,
        vx: (Math.random() - 0.5) * 2,
        vy: 1.5 + Math.random() * 2,
        vz: (Math.random() - 0.5) * 2,
        gravity: -0.8,
      });
    }

    // 5) Debris chunks
    for (let i = 0; i < 14; i++) {
      const d = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.2, 0.2),
        new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? '#facc15' : '#3f3f46', roughness: 0.6 })
      );
      d.position.copy(c);
      this.scene.add(d);
      this.vfx.push({
        mesh: d,
        life: 0.9 + Math.random() * 0.5,
        maxLife: 1.4,
        vx: (Math.random() - 0.5) * radius * 2.6,
        vy: 3 + Math.random() * radius * 0.9,
        vz: (Math.random() - 0.5) * radius * 2.6,
        gravity: 24,
      });
    }

    // 6) Hot sparks
    this.spawnSparks(c, 0xfde68a, 16, radius * 2.4);
  }

  // ================= MULTIPLAYER (P2P, host-relayed) =================
  public startMultiplayer(session: MultiplayerSession, mapId: string) {
    this.mp = session;
    this.myName = session.name;
    this.mode = 'multiplayer';
    this.levelPlan = {
      level: 1,
      title: 'FREE FOR ALL',
      subtitle: 'Online deathmatch',
      threatBadge: 'ONLINE',
      mapId,
      scoreMultiplier: 1,
      maxConcurrent: 0,
      isBossLevel: false,
      enemies: [],
    };
    this.clearRemotes();
    this.score = 0;
    this.totalKills = 0;
    this.mpKills = 0;
    this.killfeed = [];
    this.combo = 0;
    this.spawnQueue = [];
    this.enemies = [];
    this.loadArenaMap(mapId);
    this.respawnAtRandomSpawn();
    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.shield = 0;
    this.activeSlot = 'primary';
    this.resetSlotAmmo();
    this.rebuildViewmodel();
    this.syncPlayerAvatarEquipment();
    this.mpDead = false;
    this.levelStartTime = performance.now();
    this.netAccum = 0;
    this.status = 'playing';
    this.viewmodelGroup.visible = !this.thirdPerson;
    this.playerAvatar.root.visible = this.thirdPerson;
    this.callbacks.onBanner({
      id: this.nextId++,
      text: 'MATCH START',
      subtext: `${this.currentMap?.name ?? mapId} • Online`,
    });
    this.emitHud();
  }

  private clearRemotes() {
    for (const r of this.remotes.values()) this.scene.remove(r.root);
    this.remotes.clear();
  }

  private respawnAtRandomSpawn() {
    if (!this.currentMap) return;
    const sp = this.currentMap.enemySpawns[Math.floor(Math.random() * this.currentMap.enemySpawns.length)];
    this.px = sp.x;
    this.py = sp.y;
    this.pz = sp.z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
  }

  private mpBroadcast(m: Record<string, any>) {
    this.mp?.send(m);
  }

  private netShot(a: THREE.Vector3, b: THREE.Vector3, c: number) {
    if (!this.mp) return;
    this.mp.send({ t: 'shot', o: [a.x, a.y, a.z], p: [b.x, b.y, b.z], c });
  }

  private hitRemote(id: string, dmg: number, headshot: boolean, weaponName: string) {
    if (!this.mp) return;
    const r = this.remotes.get(id);
    if (!r) return;
    this.mp.send({ t: 'hit', to: id, dmg, hs: headshot, by: this.mp.myId, wn: weaponName });
    soundEngine.playHitmarker(headshot);
    this.callbacks.onHitmarker(headshot, r.hp - dmg <= 0);
    const screen = this.projectToScreenPercent(
      new THREE.Vector3(r.root.position.x, r.root.position.y + 2.3, r.root.position.z)
    );
    if (screen.visible) {
      this.callbacks.onDamagePopup({
        id: this.nextId++,
        amount: dmg,
        headshot,
        x: screen.x,
        y: screen.y,
      });
    }
    this.addScore(headshot ? 30 : 12);
  }

  private takeMpDamage(dmg: number, byId: string, wn: string) {
    if (this.status !== 'playing' || this.mpDead) return;
    let rem = dmg;
    if (this.shield > 0) {
      const a = Math.min(this.shield, rem);
      this.shield -= a;
      rem -= a;
    }
    this.hp = Math.max(0, this.hp - rem);
    this.damageFlash = Math.min(1, this.damageFlash + 0.5);
    this.shake = Math.max(this.shake, 0.35);
    if (this.hp <= 0) this.mpDie(byId, wn);
    this.emitHud();
  }

  private mpDie(byId: string, wn: string) {
    this.mpDead = true;
    const killerName = this.remotes.get(byId)?.name ?? 'Unknown';
    this.mp?.send({ t: 'kill', victim: this.myName, killer: byId, kname: killerName, wn });
    this.killfeed = [
      { id: this.nextId++, killer: killerName, victim: this.myName, weaponName: wn, headshot: false },
      ...this.killfeed.slice(0, 4),
    ];
    this.callbacks.onBanner({ id: this.nextId++, text: `ELIMINATED BY ${killerName}`, subtext: 'Respawning…' });
    setTimeout(() => {
      if (this.mp && this.status === 'playing') {
        this.hp = this.maxHp;
        this.trailHp = this.maxHp;
        this.mpDead = false;
        this.respawnAtRandomSpawn();
        this.emitHud();
      }
    }, 2500);
  }

  public handleNet(m: NetMsg) {
    const from = m.f;
    if (!from || from === this.mp?.myId) return;

    if (m.t === 'state') {
      let r = this.remotes.get(from);
      if (!r) {
        r = this.createRemote(from, m.name ?? 'Player', m.w, m.skin, m.wrap);
      }
      r.tx = m.x;
      r.ty = m.y;
      r.tz = m.z;
      r.tyaw = m.yaw;
      r.moving = !!m.moving;
      r.hp = m.hp ?? r.hp;
      r.name = m.name ?? r.name;
      if (r.w !== m.w || r.skin !== m.skin || r.wrap !== m.wrap) {
        r.w = m.w;
        r.skin = m.skin;
        r.wrap = m.wrap;
        setAvatarWeapon(r.avatar, WEAPONS_BY_ID[m.w] ?? ALL_WEAPONS[0], m.wrap, m.skin);
      }
      r.lastSeen = performance.now();
    } else if (m.t === 'shot') {
      const a = new THREE.Vector3(m.o[0], m.o[1], m.o[2]);
      const b = new THREE.Vector3(m.p[0], m.p[1], m.p[2]);
      this.spawnTracer(a, b, m.c, 0.03);
    } else if (m.t === 'boom') {
      const p = m.p as number[];
      this.spawnExplosionFX(p[0], p[1], p[2], m.r, m.c);
      soundEngine.playExplosion(false);
    } else if (m.t === 'hit') {
      if (m.to === this.mp?.myId) this.takeMpDamage(m.dmg, m.by, m.wn);
    } else if (m.t === 'kill') {
      this.killfeed = [
        { id: this.nextId++, killer: m.kname, victim: m.victim, weaponName: m.wn, headshot: false },
        ...this.killfeed.slice(0, 4),
      ];
      if (m.killer === this.mp?.myId) {
        this.mpKills++;
        this.totalKills++;
        this.addScore(250);
        this.callbacks.onBanner({ id: this.nextId++, text: `ELIMINATED ${m.victim}`, subtext: `KILLS: ${this.mpKills}` });
      }
      this.emitHud();
    } else if (m.t === 'bye') {
      const r = this.remotes.get(from);
      if (r) {
        this.scene.remove(r.root);
        this.remotes.delete(from);
      }
    }
  }

  private createRemote(id: string, name: string, wId?: string, skin?: string, wrap?: string): RemotePlayer {
    const w = WEAPONS_BY_ID[wId ?? ''] ?? ALL_WEAPONS[0];
    const palette = ['#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#be185d', '#65a30d', '#ea580c'];
    let h = 0;
    for (let i = 0; i < id.length; i++) h += id.charCodeAt(i);
    const avatar = buildRobloxAvatar(
      {
        skinColor: '#fcd34d',
        torsoColor: palette[h % palette.length],
        legsColor: '#18181b',
        hatColor: '#e5e7eb',
        isEnemy: true,
        faceStyle: 'smirk',
      },
      w,
      wrap ?? 'default',
      skin ?? 'default'
    );
    this.scene.add(avatar.root);
    const r: RemotePlayer = {
      root: avatar.root,
      avatar,
      tx: 0,
      ty: 0,
      tz: 0,
      tyaw: 0,
      name,
      w: w.id,
      skin: skin ?? 'default',
      wrap: wrap ?? 'default',
      moving: false,
      hp: 150,
      lastSeen: performance.now(),
    };
    this.remotes.set(id, r);
    return r;
  }

  private updateRemotes(dt: number) {
    const now = performance.now();
    for (const [id, r] of this.remotes) {
      if (now - r.lastSeen > 8000) {
        this.scene.remove(r.root);
        this.remotes.delete(id);
        continue;
      }
      const k = Math.min(1, dt * 14);
      r.root.position.x += (r.tx - r.root.position.x) * k;
      r.root.position.y += (r.ty - r.root.position.y) * k;
      r.root.position.z += (r.tz - r.root.position.z) * k;
      let dy = r.tyaw - r.root.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      r.root.rotation.y += dy * k;
      if (r.moving) {
        const sw = Math.sin(now * 0.012) * 0.7;
        r.avatar.leftLegPivot.rotation.x = sw;
        r.avatar.rightLegPivot.rotation.x = -sw;
      } else {
        r.avatar.leftLegPivot.rotation.x = 0;
        r.avatar.rightLegPivot.rotation.x = 0;
      }
    }
  }

  private mpTick(dt: number) {
    if (!this.mp || this.status !== 'playing') return;
    this.netAccum += dt;
    if (this.netAccum < 0.05) return;
    this.netAccum = 0;
    const w = this.getActiveWeapon();
    this.mp.send({
      t: 'state',
      x: this.px,
      y: this.py,
      z: this.pz,
      yaw: this.yaw,
      moving: this.grounded && Math.hypot(this.pvx, this.pvz) > 1.5,
      w: w.id,
      skin: this.getSkinForWeapon(w.id),
      wrap: this.cosmetics.wrapId,
      hp: this.hp,
      name: this.myName,
    });
  }

  private spawnShockwaveRing(x: number, y: number, z: number, maxRadius: number, colorHex: number) {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 14, 10),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.58,
      })
    );
    sphere.position.set(x, y, z);
    this.scene.add(sphere);
    this.vfx.push({
      mesh: sphere,
      life: 0.26,
      maxLife: 0.26,
      expandRate: maxRadius * 4.5,
    });
  }

  // ================= AUTHENTIC RIVALS 3D KILL FINISHERS =================
  private spawnFinisherEffect(enemy: ActiveEnemy) {
    const fin = this.cosmetics.finisherId;
    const x = enemy.x;
    const y = enemy.y;
    const z = enemy.z;

    if (fin === 'midas_touch') {
      // Gleaming solid 24K Gold Statue of the Rival that tips over!
      const goldStatue = buildRobloxAvatar(
        {
          skinColor: '#fbbf24',
          torsoColor: '#f59e0b',
          legsColor: '#d97706',
          hatColor: '#fef08a',
          isEnemy: false,
          isBoss: enemy.spec.isBoss,
        },
        enemy.weapon,
        'aurum'
      );
      goldStatue.root.position.set(x, y, z);
      goldStatue.root.rotation.y = enemy.yaw;
      this.scene.add(goldStatue.root);
      this.vfx.push({
        mesh: goldStatue.root,
        life: 3.2,
        maxLife: 3.2,
        tipOver: true,
      });
      this.spawnShockwaveRing(x, y + 1.2, z, 3.5, 0xfacc15);
      return;
    }

    if (fin === 'orbital_strike') {
      // Sky-to-ground cyan orbital laser beam!
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 45, 14),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.85,
        })
      );
      beam.position.set(x, y + 22.5, z);
      this.scene.add(beam);
      this.vfx.push({ mesh: beam, life: 0.75, maxLife: 0.75 });
      this.spawnShockwaveRing(x, y + 0.5, z, 6.5, 0x38bdf8);
      return;
    }

    if (fin === 'low_gravity') {
      // Zero-G Rival floats helplessly into the sky!
      const floatAvatar = buildRobloxAvatar(
        { ...enemy.spec.style, isEnemy: false },
        enemy.weapon
      );
      floatAvatar.root.position.set(x, y, z);
      floatAvatar.root.rotation.y = enemy.yaw;
      this.scene.add(floatAvatar.root);
      this.vfx.push({
        mesh: floatAvatar.root,
        life: 2.2,
        maxLife: 2.2,
        vx: 0,
        vy: 8.5,
        vz: 0,
        gravity: -2.0,
      });
      return;
    }

    if (fin === 'pixel_coins') {
      // Shower of 8-bit golden arcade coins!
      for (let i = 0; i < 16; i++) {
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.07, 8),
          new THREE.MeshStandardMaterial({
            color: '#facc15',
            emissive: '#ca8a04',
            emissiveIntensity: 0.5,
            metalness: 0.8,
            roughness: 0.2,
          })
        );
        coin.position.set(x, y + 1.2, z);
        this.scene.add(coin);
        this.vfx.push({
          mesh: coin,
          life: 1.3,
          maxLife: 1.3,
          vx: (Math.random() - 0.5) * 14,
          vy: 6 + Math.random() * 10,
          vz: (Math.random() - 0.5) * 14,
          gravity: 25,
        });
      }
      return;
    }

    if (fin === 'subspace') {
      this.spawnShockwaveRing(x, y + 1.2, z, 6.0, 0xec4899);
      for (let i = 0; i < 10; i++) {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.26, 0),
          new THREE.MeshBasicMaterial({ color: '#f472b6' })
        );
        star.position.set(x, y + 1.2, z);
        this.scene.add(star);
        this.vfx.push({
          mesh: star,
          life: 0.9,
          maxLife: 0.9,
          vx: (Math.random() - 0.5) * 16,
          vy: 4 + Math.random() * 10,
          vz: (Math.random() - 0.5) * 16,
          gravity: 22,
        });
      }
      return;
    }

    // Default: Classic Roblox OOF Limb Shatter!
    const partColors = [
      enemy.spec.style.skinColor,
      enemy.spec.style.torsoColor,
      enemy.spec.style.legsColor,
      enemy.spec.style.legsColor,
      enemy.spec.style.skinColor,
      enemy.spec.style.skinColor,
    ];
    for (let i = 0; i < partColors.length; i++) {
      const limb = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.72, 0.46),
        new THREE.MeshStandardMaterial({ color: partColors[i], roughness: 0.5 })
      );
      limb.position.set(x, y + 1.1, z);
      this.scene.add(limb);
      this.vfx.push({
        mesh: limb,
        life: 1.1,
        maxLife: 1.1,
        vx: (Math.random() - 0.5) * 13,
        vy: 5 + Math.random() * 8,
        vz: (Math.random() - 0.5) * 13,
        gravity: 26,
      });
    }
  }

  // ================= RAYCASTING WITH SURFACE NORMALS =================
  private raycastWorldAndEnemies(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number
  ): {
    point: THREE.Vector3;
    dist: number;
    normal: THREE.Vector3 | null;
    enemy: ActiveEnemy | null;
    headshot: boolean;
    barrel: BuiltArenaMap['barrels'][number] | null;
    satchel: FlyingProjectile | null;
    remote: string | null;
  } {
    let bestDist = maxDist;
    let bestNormal: THREE.Vector3 | null = null;
    let hitEnemy: ActiveEnemy | null = null;
    let isHeadshot = false;
    let hitBarrel: BuiltArenaMap['barrels'][number] | null = null;
    let hitSatchel: FlyingProjectile | null = null;
    let hitRemote: string | null = null;

    const ray = new THREE.Ray(origin, dir);
    const tmpBox = new THREE.Box3();
    const tmpHit = new THREE.Vector3();

    if (this.currentMap) {
      for (const c of this.currentMap.colliders) {
        tmpBox.min.set(c.minX, c.minY, c.minZ);
        tmpBox.max.set(c.maxX, c.maxY, c.maxZ);
        if (ray.intersectBox(tmpBox, tmpHit)) {
          const d = origin.distanceTo(tmpHit);
          if (d < bestDist && d > 0.02) {
            bestDist = d;
            // Compute outward face normal of hit AABB face for crisp Ricochet reflections!
            const eps = 0.04;
            if (Math.abs(tmpHit.x - c.minX) < eps) bestNormal = new THREE.Vector3(-1, 0, 0);
            else if (Math.abs(tmpHit.x - c.maxX) < eps) bestNormal = new THREE.Vector3(1, 0, 0);
            else if (Math.abs(tmpHit.y - c.maxY) < eps) bestNormal = new THREE.Vector3(0, 1, 0);
            else if (Math.abs(tmpHit.y - c.minY) < eps) bestNormal = new THREE.Vector3(0, -1, 0);
            else if (Math.abs(tmpHit.z - c.minZ) < eps) bestNormal = new THREE.Vector3(0, 0, -1);
            else bestNormal = new THREE.Vector3(0, 0, 1);
          }
        }
      }

      if (dir.y < -0.001 && origin.y > 0) {
        const tFloor = -origin.y / dir.y;
        if (tFloor > 0.02 && tFloor < bestDist) {
          bestDist = tFloor;
          bestNormal = new THREE.Vector3(0, 1, 0);
        }
      }

      for (const b of this.currentMap.barrels) {
        if (b.exploded) continue;
        tmpBox.min.set(b.x - 0.75, b.y, b.z - 0.75);
        tmpBox.max.set(b.x + 0.75, b.y + 1.75, b.z + 0.75);
        if (ray.intersectBox(tmpBox, tmpHit)) {
          const d = origin.distanceTo(tmpHit);
          if (d < bestDist) {
            bestDist = d;
            hitBarrel = b;
            hitEnemy = null;
            bestNormal = null;
          }
        }
      }
    }

    // Shootable live Grenades (Grenade Snipe / instant mid-air explosive boost!)
    for (const p of this.projectiles) {
      if (p.fromPlayer && p.isGrenade && p.fuse !== undefined && p.fuse > 0.06) {
        const hitRadius = 0.62;
        tmpBox.min.set(p.x - hitRadius, p.y - hitRadius, p.z - hitRadius);
        tmpBox.max.set(p.x + hitRadius, p.y + hitRadius, p.z + hitRadius);
        if (ray.intersectBox(tmpBox, tmpHit)) {
          const d = origin.distanceTo(tmpHit);
          if (d < bestDist && d > 0.55) {
            bestDist = d;
            p.fuse = 0;
          }
        }
      }
    }

    // Shootable stuck Satchels!
    for (const p of this.projectiles) {
      if (p.isSatchel && p.fromPlayer) {
        tmpBox.min.set(p.x - 0.35, p.y - 0.35, p.z - 0.35);
        tmpBox.max.set(p.x + 0.35, p.y + 0.35, p.z + 0.35);
        if (ray.intersectBox(tmpBox, tmpHit)) {
          const d = origin.distanceTo(tmpHit);
          if (d < bestDist && d > 0.4) {
            bestDist = d;
            hitSatchel = p;
            hitEnemy = null;
            hitBarrel = null;
          }
        }
      }
    }

    // Check Rivals (Head then Body)
    for (const e of this.enemies) {
      const s = e.avatar.scale;
      tmpBox.min.set(e.x - 0.44 * s, e.y + 1.88 * s, e.z - 0.44 * s);
      tmpBox.max.set(e.x + 0.44 * s, e.y + 2.68 * s, e.z + 0.44 * s);
      if (ray.intersectBox(tmpBox, tmpHit)) {
        const d = origin.distanceTo(tmpHit);
        if (d < bestDist) {
          bestDist = d;
          hitEnemy = e;
          isHeadshot = true;
          hitBarrel = null;
          hitSatchel = null;
          continue;
        }
      }

      tmpBox.min.set(e.x - 0.68 * s, e.y, e.z - 0.68 * s);
      tmpBox.max.set(e.x + 0.68 * s, e.y + 1.92 * s, e.z + 0.68 * s);
      if (ray.intersectBox(tmpBox, tmpHit)) {
        const d = origin.distanceTo(tmpHit);
        if (d < bestDist) {
          bestDist = d;
          hitEnemy = e;
          isHeadshot = false;
          hitBarrel = null;
          hitSatchel = null;
        }
      }
    }

    // Other online players (multiplayer hitboxes)
    for (const [rid, r] of this.remotes) {
      const rx = r.root.position.x;
      const ry = r.root.position.y;
      const rz = r.root.position.z;
      tmpBox.min.set(rx - 0.44, ry + 1.88, rz - 0.44);
      tmpBox.max.set(rx + 0.44, ry + 2.68, rz + 0.44);
      if (ray.intersectBox(tmpBox, tmpHit)) {
        const d = origin.distanceTo(tmpHit);
        if (d < bestDist) {
          bestDist = d;
          hitRemote = rid;
          hitEnemy = null;
          isHeadshot = true;
          hitBarrel = null;
          hitSatchel = null;
          continue;
        }
      }
      tmpBox.min.set(rx - 0.68, ry, rz - 0.68);
      tmpBox.max.set(rx + 0.68, ry + 1.92, rz + 0.68);
      if (ray.intersectBox(tmpBox, tmpHit)) {
        const d = origin.distanceTo(tmpHit);
        if (d < bestDist) {
          bestDist = d;
          hitRemote = rid;
          hitEnemy = null;
          isHeadshot = false;
          hitBarrel = null;
          hitSatchel = null;
        }
      }
    }

    return {
      point: origin.clone().addScaledVector(dir, bestDist),
      dist: bestDist,
      normal: bestNormal,
      enemy: hitEnemy,
      headshot: isHeadshot,
      barrel: hitBarrel,
      satchel: hitSatchel,
      remote: hitRemote,
    };
  }

  private damageBarrel(barrel: BuiltArenaMap['barrels'][number], dmg: number) {
    if (barrel.exploded) return;
    barrel.hp -= dmg;
    if (barrel.hp <= 0) {
      barrel.exploded = true;
      barrel.mesh.visible = false;
      this.explodeAt(barrel.x, barrel.y + 0.8, barrel.z, 8.0, 125, 0xf97316, true, true);
      this.addScore(150);
    }
  }

  private explodeAt(
    x: number,
    y: number,
    z: number,
    radius: number,
    maxDamage: number,
    colorHex: number,
    fromPlayer: boolean,
    canBlastJump = true,
    vortexPull = false,
    subspace = false,
    knockbackMult = 1.0
  ) {
    soundEngine.playExplosion(subspace);
    this.spawnExplosionFX(x, y, z, radius, colorHex);
    if (fromPlayer) this.mpBroadcast({ t: 'boom', p: [x, y, z], r: radius, c: colorHex });

    if (fromPlayer) {
      for (const [rid, r] of this.remotes) {
        const rd = Math.hypot(r.root.position.x - x, r.root.position.y + 1.1 - y, r.root.position.z - z);
        if (rd <= radius) {
          this.hitRemote(rid, Math.round(maxDamage * Math.max(0.4, 1 - rd / (radius * 1.15))), false, 'BLAST');
        }
      }
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - x, e.y + 1.1 - y, e.z - z);
        if (d <= radius) {
          const falloff = Math.max(0.4, 1 - d / (radius * 1.15));
          this.damageEnemy(e, Math.round(maxDamage * falloff), false);
          const dirSign = vortexPull ? -1 : 1;
          const nx = ((e.x - x) / Math.max(0.2, d)) * dirSign;
          const nz = ((e.z - z) / Math.max(0.2, d)) * dirSign;
          e.vx += nx * 15 * falloff * knockbackMult;
          e.vz += nz * 15 * falloff * knockbackMult;
          e.vy = Math.max(e.vy, vortexPull ? 4.0 : 9.5 * falloff * knockbackMult);
        }
      }
    }

    // Authentic RIVALS Zero-Self-Damage Explosive Blast Jumps (Nade / RPG / Satchel)!
    const pd = Math.hypot(this.px - x, this.py + 1.0 - y, this.pz - z);
    this.shake = Math.max(this.shake, Math.max(0, 1 - pd / (radius * 2.6)));
    if (pd <= radius + 1.5) {
      if (fromPlayer && canBlastJump) {
        const boost = Math.max(0.48, 1 - pd / (radius + 2.0)) * knockbackMult;
        const nx = (this.px - x) / Math.max(0.25, pd);
        const nz = (this.pz - z) / Math.max(0.25, pd);
        this.pvx += nx * 13.0 * boost;
        this.pvz += nz * 13.0 * boost;
        this.pvy = Math.max(this.pvy, 19.0 * boost);
        this.grounded = false;
        this.movementTag = 'EXPLOSIVE BOOST 🚀';
        this.movementTagTimer = 1.25;
        // Zero self-damage in RIVALS!
      } else if (!fromPlayer) {
        const falloff = Math.max(0.3, 1 - pd / radius);
        this.applyDamageToPlayer(Math.round(maxDamage * 0.42 * falloff));
      }
    }
  }

  private projectToScreenPercent(worldPos: THREE.Vector3): {
    x: number;
    y: number;
    visible: boolean;
  } {
    const v = worldPos.clone().project(this.camera);
    if (v.z > 1) return { x: 50, y: 50, visible: false };
    return {
      x: (v.x * 0.5 + 0.5) * 100,
      y: (-v.y * 0.5 + 0.5) * 100,
      visible: v.x >= -1.1 && v.x <= 1.1 && v.y >= -1.1 && v.y <= 1.1,
    };
  }

  private damageEnemy(
    enemy: ActiveEnemy,
    amount: number,
    headshot: boolean,
    specialTag?: string,
    sourceWeapon?: WeaponDef,
    shotDir?: THREE.Vector3,
    bypassShield = false
  ) {
    if (enemy.hp <= 0) return;

    const w = sourceWeapon ?? this.getActiveWeapon();
    const ignores = !!w.ignoresShieldAndDeflect || bypassShield || w.behavior === 'melee';

    // Enemy Katana Deflect!
    if (enemy.deflectTimer > 0 && !ignores) {
      soundEngine.playDeflect();
      const proj = this.projectToScreenPercent(new THREE.Vector3(enemy.x, enemy.y + 2.3, enemy.z));
      if (proj.visible) {
        this.callbacks.onDamagePopup({
          id: this.nextId++,
          amount: 0,
          headshot: false,
          x: proj.x,
          y: proj.y,
          tag: 'DEFLECTED!',
        });
      }
      // Reflect small chip back at player!
      this.applyDamageToPlayer(Math.min(25, Math.round(amount * 0.45)), enemy);
      return;
    }

    // Enemy Holstered Back Riot Shield protection!
    if (enemy.spec.hasBackShield && shotDir && !ignores) {
      const enemyForward = new THREE.Vector3(-Math.sin(enemy.yaw), 0, -Math.cos(enemy.yaw));
      const flatShot = new THREE.Vector3(shotDir.x, 0, shotDir.z).normalize();
      if (enemyForward.dot(flatShot) > 0.42) {
        amount = Math.round(amount * 0.35);
        specialTag = 'SHIELDED';
      }
    }

    const finalDmg = Math.max(1, amount);
    enemy.hp = Math.max(0, enemy.hp - finalDmg);
    const eliminated = enemy.hp <= 0;

    soundEngine.playHitmarker(headshot);
    this.callbacks.onHitmarker(headshot, eliminated);

    const screen = this.projectToScreenPercent(
      new THREE.Vector3(enemy.x, enemy.y + 2.25 * enemy.avatar.scale, enemy.z)
    );
    if (screen.visible) {
      this.callbacks.onDamagePopup({
        id: this.nextId++,
        amount: finalDmg,
        headshot,
        x: screen.x + (Math.random() - 0.5) * 2.8,
        y: screen.y,
        tag: specialTag,
      });
    }

    this.addScore(headshot ? 30 : 12);

    if (eliminated) {
      this.handleEnemyEliminated(enemy, headshot, specialTag, w);
    }
  }

  private handleEnemyEliminated(
    enemy: ActiveEnemy,
    headshot: boolean,
    specialTag?: string,
    usedWeapon?: WeaponDef
  ) {
    soundEngine.playElimination();
    this.spawnFinisherEffect(enemy);

    this.scene.remove(enemy.avatar.root);
    if (enemy.sniperLaser) this.scene.remove(enemy.sniperLaser);
    this.enemies = this.enemies.filter((e) => e.id !== enemy.id);

    // Zombie Tower Loot Drops: every 3rd zombie drops a glowing Health/Ammo orb!
    if (this.mode === 'tower' && !enemy.spec.isBoss && this.levelKills % 3 === 0) {
      const isHeal = this.hp < this.maxHp * 0.72;
      const lootColor = isHeal ? 0x22c55e : 0x38bdf8;
      const lootMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({
          color: lootColor,
          emissive: lootColor,
          emissiveIntensity: 1.2,
        })
      );
      lootMesh.position.set(enemy.x, enemy.y + 0.7, enemy.z);
      this.scene.add(lootMesh);
      this.towerLoot.push({
        mesh: lootMesh,
        x: enemy.x,
        y: enemy.y + 0.7,
        z: enemy.z,
        kind: isHeal ? 'heal' : 'ammo',
        life: 18,
      });
    }

    this.totalKills++;
    this.levelKills++;
    if (headshot) this.headshots++;

    this.combo++;
    this.comboTimer = 5.5;
    this.hp = Math.min(this.maxHp, this.hp + 20);

    const wName = (usedWeapon ?? this.getActiveWeapon()).name;
    this.killfeed = [
      {
        id: this.nextId++,
        killer: 'YOU',
        victim: enemy.spec.name,
        weaponName: wName,
        headshot,
        tag: specialTag,
      },
      ...this.killfeed.slice(0, 4),
    ];

    const baseKillPts = enemy.spec.isBoss ? 1000 : 200;
    const bonusPts =
      (headshot ? 100 : 0) +
      (!this.grounded ? 100 : 0) +
      (this.combo >= 2 ? (this.combo - 1) * 75 : 0);

    this.addScore(baseKillPts + bonusPts);
    this.awardKeys(enemy.spec.isBoss ? 30 : 5);

    this.callbacks.onBanner({
      id: this.nextId++,
      text: `ELIMINATED ${enemy.spec.name}`,
      subtext:
        (specialTag ? `${specialTag} • ` : headshot ? 'HEADSHOT • ' : '') +
        `+${Math.round((baseKillPts + bonusPts) * this.levelPlan.scoreMultiplier)} SCORE`,
      weaponId: (usedWeapon ?? this.getActiveWeapon()).id,
    });

    // Shooting Range endless respawn!
    if (this.mode === 'range') {
      setTimeout(() => {
        if (this.status === 'playing' && this.mode === 'range') {
          this.spawnQueue.push({ ...enemy.spec });
        }
      }, 1200);
      this.emitHud();
      return;
    }

    // Gun Game weapon advance!
    if (this.mode === 'gungame') {
      this.gunGameIndex++;
      if (this.gunGameIndex >= GUN_GAME_LADDER.length) {
        this.gunGameIndex = 0;
        this.completeCurrentLevel();
        return;
      }
      this.resetSlotAmmo();
      this.rebuildViewmodel();
      this.syncPlayerAvatarEquipment();
    }

    if (this.mode === 'tower') {
      if (this.enemies.length <= 3 && !this.towerBossSpawned) {
        this.spawnQueue.push(...this.towerQueue.splice(0, 12));
        if (this.towerQueue.length === 0) {
          this.towerBossSpawned = true;
          for (const b of this.levelPlan.enemies) this.spawnQueue.push(b);
        }
      }
      if (this.enemies.length === 0 && this.spawnQueue.length === 0 && this.towerQueue.length === 0) {
        this.completeCurrentLevel();
      }
    } else if (
      (this.mode === 'campaign' || this.mode === 'bossrush') &&
      this.enemies.length === 0 &&
      this.spawnQueue.length === 0
    ) {
      this.completeCurrentLevel();
    } else if (
      this.mode === 'gungame' &&
      this.enemies.length === 0 &&
      this.spawnQueue.length === 0
    ) {
      const extraPlan = buildLevelPlan(this.level + 1);
      this.spawnQueue.push(...extraPlan.enemies);
    }

    this.emitHud();
  }

  private completeCurrentLevel() {
    const elapsedSec = (performance.now() - this.levelStartTime) / 1000;
    const speedBonus = Math.max(100, Math.round(Math.max(0, 75 - elapsedSec) * 15));
    const hpBonus = Math.round(this.hp * 3);
    this.addScore(speedBonus + hpBonus);
    this.awardKeys(20 + this.level * 5);

    soundEngine.playUtility('level_up');
    this.status = 'level_clear';
    this.exitPointerLock();
    this.viewmodelGroup.visible = false;
    this.emitHud();
  }

  private addScore(rawPoints: number) {
    const gained = Math.round(rawPoints * this.levelPlan.scoreMultiplier);
    this.score += gained;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem('rivals_100_highscore', String(this.highScore));
      } catch {
        // ignore
      }
    }
  }

  private awardKeys(k: number) {
    this.keysEarned += k;
    try {
      localStorage.setItem('rivals_100_keys', String(this.keysEarned));
    } catch {
      // ignore
    }
  }

  private applyDamageToPlayer(rawDmg: number, attacker?: ActiveEnemy) {
    if (this.status !== 'playing' || rawDmg <= 0) return;

    // Katana Deflect reflects enemy bullets & beams right back!
    if (this.deflectTimer > 0 && attacker && !attacker.weapon.ignoresShieldAndDeflect) {
      soundEngine.playDeflect();
      const eye = this.getEyePosition();
      const targetPos = new THREE.Vector3(attacker.x, attacker.y + 1.6, attacker.z);
      this.spawnTracer(eye, targetPos, 0xef4444, 0.045);
      this.damageEnemy(attacker, Math.max(45, rawDmg * 2), true, 'KATANA REFLECT!');
      return;
    }

    // Holodome absorption
    for (const z of this.zones) {
      if (z.kind === 'holodome' && Math.hypot(this.px - z.x, this.pz - z.z) <= z.radius + 0.5) {
        rawDmg = Math.round(rawDmg * 0.3);
        break;
      }
    }

    // Riot Shield Frontal Immunity / Holstered Back Protection!
    const attackerIgnores = attacker?.weapon.ignoresShieldAndDeflect ?? false;
    if (!attackerIgnores) {
      if (this.getActiveWeapon().id === 'riot_shield') {
        rawDmg = Math.round(rawDmg * (this.shieldBlocking ? 0.05 : 0.35));
      } else if (this.loadoutIds.melee === 'riot_shield' && attacker) {
        // Check if shot came from behind player!
        const playerForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const toAttacker = new THREE.Vector3(
          attacker.x - this.px,
          0,
          attacker.z - this.pz
        ).normalize();
        if (playerForward.dot(toAttacker) < -0.25) {
          rawDmg = Math.round(rawDmg * 0.25);
        }
      }
    }

    let rem = rawDmg;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, rem);
      this.shield -= absorbed;
      rem -= absorbed;
    }

    this.hp = Math.max(0, this.hp - rem);
    this.damageFlash = Math.min(1, this.damageFlash + 0.5);

    if (this.hp <= 0) {
      this.status = 'game_over';
      this.exitPointerLock();
      this.viewmodelGroup.visible = false;
    }
    this.emitHud();
  }

  // ================= MAIN FRAME LOOP =================
  private loop() {
    this.animFrameId = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.status === 'lobby') {
      this.lobbyOrbitAngle += dt * 0.24;
      this.camera.fov = 65;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        Math.sin(this.lobbyOrbitAngle) * 14,
        6.2,
        Math.cos(this.lobbyOrbitAngle) * 14
      );
      this.camera.lookAt(0, 3.3, 0);
      this.playerAvatar.root.rotation.y = this.lobbyOrbitAngle + Math.PI * 0.15;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.status === 'playing') {
      this.updatePlayer(dt);
      this.updateSpawnerAndEnemies(dt);
      this.updateProjectiles(dt);
      this.updateZonesAndTemporaryWalls(dt);
      this.updateTowerLoot(dt);
      this.updateVfx(dt);
      this.updateRemotes(dt);
      this.mpTick(dt);
      this.updateCameraAndViewmodel(dt);

      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.05) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  private updatePlayer(dt: number) {
    const keyTurnSpeed = 2.3 * this.sensitivity;
    if (this.keysDown.has('ArrowLeft')) this.yaw += keyTurnSpeed * dt;
    if (this.keysDown.has('ArrowRight')) this.yaw -= keyTurnSpeed * dt;
    if (this.keysDown.has('ArrowUp'))
      this.pitch = Math.min(1.42, this.pitch + keyTurnSpeed * 0.75 * dt);
    if (this.keysDown.has('ArrowDown'))
      this.pitch = Math.max(-1.42, this.pitch - keyTurnSpeed * 0.75 * dt);

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.altCooldown > 0) this.altCooldown -= dt;
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.deflectTimer > 0) this.deflectTimer -= dt;
    if (this.warHornTimer > 0) this.warHornTimer -= dt;
    if (this.inspectTimer > 0) this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    if (this.playerBurnTimer > 0) this.playerBurnTimer = Math.max(0, this.playerBurnTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    if (this.blindAlpha > 0) this.blindAlpha = Math.max(0, this.blindAlpha - dt * 0.9);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Smooth white delayed HP trail bar (like authentic RIVALS HP bar!)
    if (this.trailHp > this.hp) {
      this.trailHp = Math.max(this.hp, this.trailHp - dt * 65);
    } else {
      this.trailHp = this.hp;
    }

    // Bow Draw & Grenade Cook charge accumulation
    const activeW = this.getActiveWeapon();
    if (this.grenadeCooking && activeW.id === 'grenade') {
      this.grenadeCookTime = Math.min(2.85, this.grenadeCookTime + dt);
    } else if (activeW.id !== 'grenade') {
      this.grenadeCooking = false;
      this.grenadeCookTime = 0;
    }
    if (this.bowDrawing && activeW.behavior === 'bow_charge') {
      this.bowCharge = Math.min(1, this.bowCharge + dt / 0.48);
    } else if (activeW.behavior !== 'bow_charge') {
      this.bowDrawing = false;
      this.bowCharge = 0;
    }
    if (this.movementTagTimer > 0) {
      this.movementTagTimer -= dt;
      if (this.movementTagTimer <= 0) this.movementTag = '';
    }
    if (this.bunnyWindow > 0) this.bunnyWindow = Math.max(0, this.bunnyWindow - dt);

    // Burst fire queue
    if (this.burstRemaining > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstRemaining--;
        this.burstTimer = activeW.id === 'revolver' ? 0.095 : 0.062;
        this.executeSingleFire(activeW);
      }
    }

    // Reloading
    (['primary', 'secondary', 'melee', 'utility'] as WeaponSlot[]).forEach((slot) => {
      const st = this.slotRuntime[slot];
      const w = this.getWeaponForSlot(slot);
      if (st.reloading && w.magSize > 0) {
        st.reloadTimer -= dt;
        if (st.reloadTimer <= 0) {
          st.reloading = false;
          st.ammo = w.magSize;
        }
      }
    });

    if (this.autoFireAssist && this.enemies.length > 0) {
      this.updateAimAssist(dt);
    }

    const wantsFire =
      this.mouseFireDown ||
      this.touchFireDown ||
      this.keysDown.has('Enter') ||
      (this.chainsawRevving && activeW.id === 'chainsaw');
    if (
      wantsFire &&
      (activeW.auto || this.chainsawRevving) &&
      activeW.behavior !== 'bow_charge' &&
      this.fireCooldown <= 0
    ) {
      this.tryPrimaryAction();
    }

    // Instant keyboard input (zero latency!), only touch joystick relies on smooth analog values.
    let kbRight = 0;
    let kbForward = 0;
    if (this.keysDown.has('KeyD')) kbRight += 1;
    if (this.keysDown.has('KeyA')) kbRight -= 1;
    if (this.keysDown.has('KeyW')) kbForward += 1;
    if (this.keysDown.has('KeyS')) kbForward -= 1;
    const kbLen = Math.hypot(kbRight, kbForward);
    if (kbLen > 1) {
      kbRight /= kbLen;
      kbForward /= kbLen;
    }
    const hasKeyboardInput = kbLen > 0.01;
    const targetRight = hasKeyboardInput ? kbRight : this.touchMoveX;
    const targetForward = hasKeyboardInput ? kbForward : -this.touchMoveY;
    if (hasKeyboardInput) {
      // PC keys respond on the exact frame pressed!
      this.strafeSmoothX = kbRight;
      this.strafeSmoothZ = kbForward;
    } else {
      this.strafeSmoothX += (targetRight - this.strafeSmoothX) * Math.min(1, dt * 16);
      this.strafeSmoothZ += (targetForward - this.strafeSmoothZ) * Math.min(1, dt * 16);
    }

    const inputLen = Math.min(1, Math.hypot(targetRight, targetForward));

    let speedMult = activeW.moveSpeedMult;
    if (this.warHornTimer > 0) speedMult *= 1.25;
    if (this.chainsawRevving && activeW.id === 'chainsaw') speedMult *= 1.8;
    if (this.grenadeCooking) speedMult *= 0.82;
    const adsSliding = this.isAdsActive() && this.slideTimer > 0;
    if ((this.isAdsActive() || this.bowDrawing) && !adsSliding) speedMult *= 0.82;

    // Crisp arena movement: 11.4 base, snappy start/stop, controlled slide jump
    const baseSpeed = 11.4 * speedMult;
    const wishDir = forwardFromInput(targetForward, targetRight, this.yaw);
    const wishVx = wishDir.x * baseSpeed;
    const wishVz = wishDir.z * baseSpeed;

    if (this.grappleTarget) {
      const gx = this.grappleTarget.x - this.px;
      const gy = this.grappleTarget.y - (this.py + 1.2);
      const gz = this.grappleTarget.z - this.pz;
      const gd = Math.hypot(gx, gy, gz);
      if (gd < 2.6) {
        this.grappleTarget = null;
        this.pvy = Math.max(this.pvy, 9.0);
      } else {
        this.pvx = (gx / gd) * 29;
        this.pvy = (gy / gd) * 27;
        this.pvz = (gz / gd) * 29;
        this.grounded = false;
      }
      this.updateGrappleVisual();
    } else if (this.grappleLine) {
      this.scene.remove(this.grappleLine);
      this.grappleLine = null;
    }

    // Check if standing on elevated platform/ramp
    this.onRamp = this.grounded && this.py > 0.2;

    if (!this.grappleTarget) {
      if (this.slideTimer > 0) {
        this.slideElapsed += dt;
        this.slideTimer -= dt;
        const progress = Math.min(1, this.slideElapsed / this.slideDuration);
        // Controlled burst decay; ends back at base speed so it never feels like ice-skating
        const decayRate = this.onRamp ? 0.62 : 1.55;
        const speedNow = Math.max(
          baseSpeed,
          Math.min(16.6, baseSpeed * 1.3) * Math.exp(-decayRate * progress)
        );
        // Allow ~22 deg steering during slide for smooth corner drifts
        let dirX = this.slideDirX;
        let dirZ = this.slideDirZ;
        if (inputLen > 0.15) {
          const steerAmount = 0.18 * dt * 12;
          dirX += (wishDir.x - dirX) * Math.min(0.22, steerAmount);
          dirZ += (wishDir.z - dirZ) * Math.min(0.22, steerAmount);
          const dl = Math.hypot(dirX, dirZ) || 1;
          dirX /= dl;
          dirZ /= dl;
          this.slideDirX = dirX;
          this.slideDirZ = dirZ;
        }
        if (this.onRamp && this.movementTag !== 'WALL SLIDE 🛹') {
          this.movementTag = 'RAMP GLIDE 🛹';
        }
        this.pvx = dirX * speedNow;
        this.pvz = dirZ * speedNow;
      } else if (this.grounded) {
        // Instant feel on PC: high ground acceleration & strong stopping friction (not slippery!)
        const rate = inputLen > 0.05 ? 38.0 : 27.0;
        this.pvx += (wishVx - this.pvx) * Math.min(1, rate * dt);
        this.pvz += (wishVz - this.pvz) * Math.min(1, rate * dt);
        if (inputLen < 0.05 && Math.hypot(this.pvx, this.pvz) < 0.35) {
          this.pvx = 0;
          this.pvz = 0;
        }
      } else {
        // Responsive air-strafe: turn cleanly while preserving slide-jump speed
        const curSpeed = Math.hypot(this.pvx, this.pvz);
        if (curSpeed > baseSpeed * 1.06 && inputLen > 0.08) {
          const curDirX = this.pvx / curSpeed;
          const curDirZ = this.pvz / curSpeed;
          const cross = curDirX * wishDir.z - curDirZ * wishDir.x;
          const steerAngle = Math.max(-2.8, Math.min(2.8, cross * 4.2)) * dt;
          const c = Math.cos(steerAngle);
          const s = Math.sin(steerAngle);
          const nx = curDirX * c - curDirZ * s;
          const nz = curDirX * s + curDirZ * c;
          const targetSpd = Math.min(18.0, curSpeed);
          this.pvx = nx * targetSpd;
          this.pvz = nz * targetSpd;
        } else {
          const airRate = inputLen > 0.08 ? 9.0 : 3.2;
          this.pvx += (wishVx - this.pvx) * Math.min(1, airRate * dt);
          this.pvz += (wishVz - this.pvz) * Math.min(1, airRate * dt);
        }
      }
      if (!this.grounded) {
        this.pvy -= 39.5 * dt; // Crisp gravity so hops don't feel floaty
      }
    }

    const prevGrounded = this.grounded;
    const resolved = this.moveBodyWithCollisions(
      this.px,
      this.py,
      this.pz,
      this.pvx,
      this.pvy,
      this.pvz,
      0.58,
      2.35,
      dt
    );
    this.px = resolved.x;
    this.py = resolved.y;
    this.pz = resolved.z;
    this.pvx = resolved.vx;
    this.pvy = resolved.vy;
    this.pvz = resolved.vz;
    this.grounded = resolved.grounded;

    // Landing: open Bunny-Hop timing window & auto-chain slide when holding crouch!
    if (!prevGrounded && this.grounded) {
      this.airJumpsUsed = 0;
      this.doubleJumpWeaponsUsed.clear();
      const landedSpeed = Math.hypot(this.pvx, this.pvz);
      this.landingMomentum = landedSpeed;
      this.bunnyWindow = landedSpeed > baseSpeed * 1.05 ? 0.3 : 0.14;
      if (
        landedSpeed > baseSpeed * 1.05 &&
        ((this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') || this.keysDown.has('KeyC')) ||
          Math.abs(this.touchMoveY) + Math.abs(this.touchMoveX) > 0.3)
      ) {
        this.triggerSlide();
      }
    }

    const flatSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.grounded && flatSpeed > 1.2 && this.slideTimer <= 0) {
      this.walkBobTime += dt * flatSpeed * 0.92;
    }

    if (this.currentMap) {
      for (const pad of this.currentMap.bouncePads) {
        const d = Math.hypot(this.px - pad.x, this.pz - pad.z);
        if (d <= pad.radius && Math.abs(this.py - pad.y) <= 1.2 && this.pvy <= 4) {
          this.pvy = pad.boostY;
          this.grounded = false;
          this.airJumpsUsed = 0;
          this.movementTag = 'TRAMPOLINE LAUNCH!';
          this.movementTagTimer = 0.9;
          soundEngine.playUtility('bounce');
        }
      }
    }
  }

  private updateAimAssist(dt: number) {
    const eye = this.getEyePosition();
    const look = this.getAimDirection(0);
    let bestEnemy: ActiveEnemy | null = null;
    let bestDot = 0.94;

    for (const e of this.enemies) {
      const target = new THREE.Vector3(e.x, e.y + 1.85 * e.avatar.scale, e.z);
      const toE = target.clone().sub(eye);
      const dist = toE.length();
      if (dist > this.getActiveWeapon().range) continue;
      toE.normalize();
      const dot = look.dot(toE);
      if (dot > bestDot) {
        const check = this.raycastWorldAndEnemies(eye, toE, dist + 1);
        if (check.enemy && check.enemy.id === e.id) {
          bestDot = dot;
          bestEnemy = e;
        }
      }
    }

    if (bestEnemy) {
      const target = new THREE.Vector3(
        bestEnemy.x,
        bestEnemy.y + 1.95 * bestEnemy.avatar.scale,
        bestEnemy.z
      );
      const dx = target.x - eye.x;
      const dy = target.y - eye.y;
      const dz = target.z - eye.z;
      const desiredYaw = Math.atan2(-dx, -dz);
      const desiredPitch = Math.atan2(dy, Math.hypot(dx, dz));

      let dYaw = desiredYaw - this.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;

      this.yaw += dYaw * Math.min(1, dt * 6.5);
      this.pitch += (desiredPitch - this.pitch) * Math.min(1, dt * 6.5);

      if (
        bestDot > 0.988 &&
        this.fireCooldown <= 0 &&
        this.getActiveWeapon().behavior !== 'bow_charge'
      ) {
        this.tryPrimaryAction();
      }
    }
  }

  private updateGrappleVisual() {
    if (!this.grappleTarget) return;
    if (!this.grappleLine) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      this.grappleLine = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: 0xf97316, linewidth: 2 })
      );
      this.scene.add(this.grappleLine);
    }
    const start = new THREE.Vector3(this.px, this.py + 1.5, this.pz);
    this.grappleLine.geometry.setFromPoints([start, this.grappleTarget]);
  }

  private moveBodyWithCollisions(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    radius: number,
    height: number,
    dt: number
  ) {
    let nx = x + vx * dt;
    let ny = y + vy * dt;
    let nz = z + vz * dt;
    let grounded = false;

    if (!this.currentMap) {
      if (ny <= 0) {
        ny = 0;
        vy = 0;
        grounded = true;
      }
      return { x: nx, y: ny, z: nz, vx, vy, vz, grounded };
    }

    const limit = this.currentMap.bounds - radius - 0.8;
    nx = Math.max(-limit, Math.min(limit, nx));
    nz = Math.max(-limit, Math.min(limit, nz));

    if (ny <= 0) {
      ny = 0;
      if (vy < 0) vy = 0;
      grounded = true;
    }

    const stepHeight = 0.72;

    for (const c of this.currentMap.colliders) {
      if (
        nx + radius > c.minX &&
        nx - radius < c.maxX &&
        nz + radius > c.minZ &&
        nz - radius < c.maxZ
      ) {
        if (y >= c.maxY - stepHeight && ny <= c.maxY + 0.05 && vy <= 4.5) {
          ny = c.maxY;
          if (vy < 0) vy = 0;
          grounded = true;
          continue;
        }

        if (y + height <= c.minY + 0.15 && ny + height > c.minY) {
          ny = c.minY - height;
          if (vy > 0) vy = 0;
          continue;
        }

        if (ny + height > c.minY + 0.05 && ny < c.maxY - 0.05) {
          const penLeft = nx + radius - c.minX;
          const penRight = c.maxX - (nx - radius);
          const penFront = nz + radius - c.minZ;
          const penBack = c.maxZ - (nz - radius);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);

          // Wall-slide: oblique slide into wall redirects velocity along tangent with ~96% speed!
          const preserveSlide = this.slideTimer > 0 && Math.hypot(vx, vz) > 8;
          if (minPen === penLeft) {
            nx = c.minX - radius;
            if (preserveSlide && vz !== 0 && Math.abs(vx) < Math.abs(vz) * 1.4) {
              vz *= 0.96;
              this.slideDirX = 0;
              this.slideDirZ = Math.sign(vz);
              this.slideTimer += 0.07;
              this.movementTag = 'WALL SLIDE 🛹';
              this.movementTagTimer = 0.7;
            } else if (vx > 0) vx = 0;
          } else if (minPen === penRight) {
            nx = c.maxX + radius;
            if (preserveSlide && vz !== 0 && Math.abs(vx) < Math.abs(vz) * 1.4) {
              vz *= 0.96;
              this.slideDirX = 0;
              this.slideDirZ = Math.sign(vz);
              this.slideTimer += 0.07;
              this.movementTag = 'WALL SLIDE 🛹';
              this.movementTagTimer = 0.7;
            } else if (vx < 0) vx = 0;
          } else if (minPen === penFront) {
            nz = c.minZ - radius;
            if (preserveSlide && vx !== 0 && Math.abs(vz) < Math.abs(vx) * 1.4) {
              vx *= 0.96;
              this.slideDirZ = 0;
              this.slideDirX = Math.sign(vx);
              this.slideTimer += 0.07;
              this.movementTag = 'WALL SLIDE 🛹';
              this.movementTagTimer = 0.7;
            } else if (vz > 0) vz = 0;
          } else {
            nz = c.maxZ + radius;
            if (preserveSlide && vx !== 0 && Math.abs(vz) < Math.abs(vx) * 1.4) {
              vx *= 0.96;
              this.slideDirZ = 0;
              this.slideDirX = Math.sign(vx);
              this.slideTimer += 0.07;
              this.movementTag = 'WALL SLIDE 🛹';
              this.movementTagTimer = 0.7;
            } else if (vz < 0) vz = 0;
          }
        }
      }
    }

    return { x: nx, y: ny, z: nz, vx, vy, vz, grounded };
  }

  // ================= RIVAL AI & SNIPER GLINT =================
  private updateSpawnerAndEnemies(dt: number) {
    if (
      this.spawnQueue.length > 0 &&
      this.enemies.length < this.levelPlan.maxConcurrent &&
      this.currentMap
    ) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 0.9;
        const spec = this.spawnQueue.shift()!;
        this.spawnEnemy(spec);
      }
    }

    for (const e of [...this.enemies]) {
      if (e.frozenTimer > 0) {
        e.frozenTimer -= dt;
        e.avatar.iceCube.visible = e.frozenTimer > 0;
      } else {
        e.avatar.iceCube.visible = false;
      }

      if (e.stunTimer > 0) e.stunTimer -= dt;
      if (e.chillTimer > 0) e.chillTimer -= dt;
      if (e.deflectTimer > 0) {
        e.deflectTimer -= dt;
        e.avatar.deflectRing.visible = e.deflectTimer > 0;
        e.avatar.deflectRing.rotation.z += dt * 12;
      } else {
        e.avatar.deflectRing.visible = false;
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTickTimer -= dt;
        e.avatar.burnGlow.visible = true;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.45;
          this.damageEnemy(e, 9, false, 'BURN');
          if (e.hp <= 0) continue;
        }
      } else {
        e.avatar.burnGlow.visible = false;
      }

      e.vy -= 29.0 * dt;

      if (e.frozenTimer <= 0 && e.stunTimer <= 0) {
        const dx = this.px - e.x;
        const dz = this.pz - e.z;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        e.yaw = Math.atan2(-dx, -dz);

        const isMelee = e.weapon.slot === 'melee';
        const idealRange = isMelee
          ? 2.4
          : e.weapon.id === 'sniper'
          ? 24
          : e.weapon.pellets > 2
          ? 9
          : 16;

        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          // Snappy unpredictable RIVALS bot strafes (0.35–0.85s direction flips)
          e.strafeTimer = 0.35 + Math.random() * 0.5;
          e.strafeDir = Math.random() > 0.5 ? 1 : -1;
          if (e.grounded && Math.random() < Math.max(0.32, e.spec.jumpChance)) {
            e.vy = 11.6;
            e.grounded = false;
          }
          // Combat bots occasionally slide sideways to dodge shots!
          if (e.grounded && !e.spec.isDummy && e.spec.speed > 0 && Math.random() < 0.26) {
            e.slideTimer = 0.42;
          }
          if (e.spec.canDeflect && Math.random() < 0.4 && e.deflectTimer <= 0) {
            e.deflectTimer = 1.15;
          }
        }

        const chillMult = e.chillTimer > 0 ? 0.5 : 1.0;
        const slideMult = e.slideTimer > 0 ? 1.45 : 1.0;
        if (e.slideTimer > 0) e.slideTimer -= dt;
        const moveSpd = e.spec.speed * chillMult * slideMult;

        let forwardFactor = 0;
        if (!e.spec.isDummy) {
          if (dist > idealRange + 2.5) forwardFactor = 1;
          else if (!isMelee && dist < idealRange - 4) forwardFactor = -0.65;
        }

        const nx = dx / dist;
        const nz = dz / dist;
        const sx = -nz * e.strafeDir;
        const sz = nx * e.strafeDir;

        if (e.spec.speed > 0) {
          const targetVx = (nx * forwardFactor + sx * (isMelee ? 0.45 : 0.95)) * moveSpd;
          const targetVz = (nz * forwardFactor + sz * (isMelee ? 0.45 : 0.95)) * moveSpd;
          e.vx += (targetVx - e.vx) * Math.min(1, 9.0 * dt);
          e.vz += (targetVz - e.vz) * Math.min(1, 9.0 * dt);
        } else {
          e.vx *= 0.8;
          e.vz *= 0.8;
        }

        let inSmoke = false;
        for (const z of this.zones) {
          if (
            z.kind === 'smoke' &&
            (Math.hypot(this.px - z.x, this.pz - z.z) < z.radius ||
              Math.hypot(e.x - z.x, e.z - z.z) < z.radius)
          ) {
            inSmoke = true;
            break;
          }
        }

        // Unique Boss Signature Skills!
        if (e.spec.isBoss && e.frozenTimer <= 0) {
          e.bossSkillTimer -= dt;
          if (e.bossSkillTimer <= 0) {
            this.executeBossSkill(e);
            e.bossSkillTimer =
              e.spec.bossKind === 'combie'
                ? 3.1
                : e.spec.bossKind === 'phantom'
                ? 2.5
                : e.spec.bossKind === 'skeleton'
                ? 3.4
                : 4.2;
          }
        }

        if (!e.spec.isDummy) {
          e.fireCooldown -= dt;
          if (!inSmoke && e.fireCooldown <= 0 && dist <= e.weapon.range + 4) {
            if (isMelee) {
              if (dist <= e.weapon.range + 1.2) {
                e.fireCooldown = 0.85 * e.spec.fireIntervalMult;
                this.applyDamageToPlayer(Math.round(e.weapon.damage * 0.48), e);
                soundEngine.playShot('melee');
              }
            } else {
              const eEye = new THREE.Vector3(e.x, e.y + 1.9 * e.avatar.scale, e.z);
              const pTarget = new THREE.Vector3(this.px, this.py + 1.5, this.pz);
              const toP = pTarget.clone().sub(eEye);
              const pDist = toP.length();
              toP.normalize();
              const los = this.raycastWorldAndEnemies(eEye, toP, pDist);
              if (los.dist >= pDist - 1.2) {
                const baseCd = Math.max(0.26, 1 / Math.min(4.8, e.weapon.fireRate));
                e.fireCooldown = baseCd * e.spec.fireIntervalMult;
                this.enemyShootAtPlayer(e, eEye, toP);
              } else {
                e.fireCooldown = 0.35;
              }
            }
          }
        }

        // Authentic RIVALS Sniper Scope Glint + Laser!
        if (e.weapon.id === 'sniper' && !e.spec.isDummy) {
          e.avatar.sniperGlint.visible = true;
          e.avatar.sniperGlint.rotation.z += dt * 6;
          if (!e.sniperLaser) {
            const lGeo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(),
              new THREE.Vector3(),
            ]);
            e.sniperLaser = new THREE.Line(
              lGeo,
              new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.5 })
            );
            this.scene.add(e.sniperLaser);
          }
          e.sniperLaser.geometry.setFromPoints([
            new THREE.Vector3(e.x, e.y + 1.9, e.z),
            new THREE.Vector3(this.px, this.py + 1.4, this.pz),
          ]);
        }
      } else {
        e.vx *= 0.84;
        e.vz *= 0.84;
        e.avatar.sniperGlint.visible = false;
      }

      const res = this.moveBodyWithCollisions(
        e.x,
        e.y,
        e.z,
        e.vx,
        e.vy,
        e.vz,
        0.62 * e.avatar.scale,
        2.4 * e.avatar.scale,
        dt
      );
      e.x = res.x;
      e.y = res.y;
      e.z = res.z;
      e.vx = res.vx;
      e.vy = res.vy;
      e.vz = res.vz;
      e.grounded = res.grounded;

      e.avatar.root.position.set(e.x, e.y, e.z);
      e.avatar.root.rotation.y = e.yaw;
      const moveMag = Math.hypot(e.vx, e.vz);
      if (e.slideTimer > 0) {
        e.avatar.root.scale.y = e.avatar.scale * 0.72;
        e.avatar.root.rotation.z = e.strafeDir * 0.18;
      } else {
        e.avatar.root.scale.y = e.avatar.scale;
        e.avatar.root.rotation.z = 0;
      }
      if (moveMag > 0.8 && e.frozenTimer <= 0) {
        e.animTime += dt * moveMag * 1.1;
        const swing = Math.sin(e.animTime) * 0.62;
        e.avatar.leftLegPivot.rotation.x = swing;
        e.avatar.rightLegPivot.rotation.x = -swing;
        e.avatar.leftArmPivot.rotation.x = -swing * 0.7;
      } else {
        e.avatar.leftLegPivot.rotation.x = 0;
        e.avatar.rightLegPivot.rotation.x = 0;
        e.avatar.leftArmPivot.rotation.x = 0;
      }
    }
  }

  private executeBossSkill(e: ActiveEnemy) {
    const dx = this.px - e.x;
    const dz = this.pz - e.z;
    const dist = Math.max(0.1, Math.hypot(dx, dz));
    const nx = dx / dist;
    const nz = dz / dist;

    if (e.spec.bossKind === 'combie') {
      // Boxing Champ: Dash uppercut lunge + ground shockwave!
      e.vx = nx * 23;
      e.vz = nz * 23;
      e.vy = Math.max(e.vy, 7.5);
      this.spawnShockwaveRing(e.x, e.y + 0.6, e.z, 7.5, 0xfacc15);
      if (dist < 8.5) {
        this.applyDamageToPlayer(24, e);
        this.pvx += nx * 12;
        this.pvz += nz * 12;
        this.pvy = Math.max(this.pvy, 7.5);
      }
      this.callbacks.onBanner({
        id: this.nextId++,
        text: 'THE COMBIE • DASH UPPERCUT!',
        subtext: 'Dodge the punch with Slide-Jump!',
      });
    } else if (e.spec.bossKind === 'skeleton') {
      // Skeleton King: 7-arrow bone fan!
      const baseYaw = Math.atan2(-dx, -dz);
      for (let i = -3; i <= 3; i++) {
        const yaw = baseYaw + i * 0.14;
        const dir = new THREE.Vector3(-Math.sin(yaw), 0.18, -Math.cos(yaw)).normalize();
        this.spawnProjectile(
          { ...e.weapon, damage: 24, colors: { ...e.weapon.colors, glow: '#e7e5e4' } },
          new THREE.Vector3(e.x, e.y + 2.0, e.z),
          dir,
          34,
          5.0,
          false
        );
      }
      // Summon skeleton archer if fewer than 3 enemies
      if (this.enemies.length < 3) {
        this.spawnQueue.push(makeZombieSpec(Math.max(2, this.level), 2));
      }
      this.callbacks.onBanner({
        id: this.nextId++,
        text: 'SKELETON KING • BONE VOLLEY!',
      });
    } else if (e.spec.bossKind === 'juggernaut') {
      // Juggernaut: Ground slam AoE knockback + shield bash!
      this.spawnExplosionFX(e.x, e.y + 0.4, e.z, 8.0, 0xf97316);
      soundEngine.playExplosion(false);
      if (dist <= 9.0) {
        this.applyDamageToPlayer(28, e);
        this.pvx += nx * 18;
        this.pvz += nz * 18;
        this.pvy = Math.max(this.pvy, 11);
      }
      this.callbacks.onBanner({
        id: this.nextId++,
        text: 'JUGGERNAUT • SEISMIC SLAM!',
      });
    } else if (e.spec.bossKind === 'phantom') {
      // Blade Phantom: blink behind player + Katana slash!
      const behindX = this.px + Math.sin(this.yaw) * 3.2;
      const behindZ = this.pz + Math.cos(this.yaw) * 3.2;
      const limit = (this.currentMap?.bounds ?? 34) - 2;
      e.x = Math.max(-limit, Math.min(limit, behindX));
      e.z = Math.max(-limit, Math.min(limit, behindZ));
      e.avatar.root.position.set(e.x, e.y, e.z);
      this.spawnShockwaveRing(e.x, e.y + 1.2, e.z, 3.0, 0xa855f7);
      if (dist < 7) {
        this.applyDamageToPlayer(20, e);
      }
      this.callbacks.onBanner({
        id: this.nextId++,
        text: 'BLADE PHANTOM • SHADOW BLINK!',
      });
    } else if (e.spec.bossKind === 'void_warden') {
      // Void Warden: pulls player inward + launches dark vortex orb!
      this.pvx -= nx * 15;
      this.pvz -= nz * 15;
      const dir = this.getAimDirection(0);
      this.spawnProjectile(
        { ...e.weapon, behavior: 'vortex', damage: 50, splashRadius: 6.5 },
        new THREE.Vector3(e.x, e.y + 2.0, e.z),
        dir,
        32,
        0,
        false
      );
      this.spawnShockwaveRing(e.x, e.y + 1.0, e.z, 7.0, 0xc026d3);
      this.callbacks.onBanner({
        id: this.nextId++,
        text: 'VOID WARDEN • GRAVITY PULL!',
      });
    }
  }

  private spawnEnemy(spec: EnemySpawnSpec) {
    if (!this.currentMap) return;
    const spawns = this.currentMap.enemySpawns;
    let bestSpawn = spawns[0];
    let bestD = -1;
    for (const sp of spawns) {
      const d = Math.hypot(sp.x - this.px, sp.z - this.pz) + Math.random() * 6;
      if (d > bestD) {
        bestD = d;
        bestSpawn = sp;
      }
    }

    const weapon = WEAPONS_BY_ID[spec.weaponId] ?? ALL_WEAPONS[0];
    const avatar = buildRobloxAvatar(
      { ...spec.style, isEnemy: true },
      weapon,
      spec.isBoss ? 'aurum' : 'default'
    );
    avatar.backShieldMesh.visible = !!spec.hasBackShield;

    const sx = bestSpawn.x + (Math.random() - 0.5) * 3;
    const sz = bestSpawn.z + (Math.random() - 0.5) * 3;
    avatar.root.position.set(sx, bestSpawn.y, sz);
    this.scene.add(avatar.root);

    this.enemies.push({
      id: this.nextId++,
      spec,
      weapon,
      avatar,
      x: sx,
      y: bestSpawn.y,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hp: spec.hp,
      maxHp: spec.hp,
      grounded: true,
      fireCooldown: 0.9 + Math.random() * 0.6,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 0.4 + Math.random() * 0.5,
      bossSkillTimer: 2.0 + Math.random() * 1.2,
      slideTimer: 0,
      slideDir: Math.random() > 0.5 ? 1 : -1,
      frozenTimer: 0,
      stunTimer: 0,
      burnTimer: 0,
      burnTickTimer: 0,
      chillTimer: 0,
      deflectTimer: 0,
      animTime: Math.random() * 5,
    });
  }

  private enemyShootAtPlayer(e: ActiveEnemy, origin: THREE.Vector3, dirToPlayer: THREE.Vector3) {
    const inaccuracy = (1 - e.spec.accuracy) * 0.16;
    const shotDir = dirToPlayer.clone();
    shotDir.x += (Math.random() - 0.5) * inaccuracy * 2;
    shotDir.y += (Math.random() - 0.5) * inaccuracy * 1.4;
    shotDir.z += (Math.random() - 0.5) * inaccuracy * 2;
    shotDir.normalize();

    if (
      e.weapon.behavior === 'rocket' ||
      e.weapon.behavior === 'grenade_arc' ||
      e.weapon.behavior === 'vortex'
    ) {
      this.spawnProjectile(
        e.weapon,
        origin,
        shotDir,
        28,
        e.weapon.behavior === 'grenade_arc' ? 14 : 0,
        false
      );
      return;
    }

    const endPt = origin.clone().addScaledVector(shotDir, 45);
    this.spawnTracer(origin, endPt, e.weapon.id === 'energy_rifle' ? 0x22d3ee : 0xff2436);

    const ray = new THREE.Ray(origin, shotDir);
    const pBox = new THREE.Box3(
      new THREE.Vector3(this.px - 0.55, this.py, this.pz - 0.55),
      new THREE.Vector3(
        this.px + 0.55,
        this.py + (this.slideTimer > 0 ? 1.25 : 2.2),
        this.pz + 0.55
      )
    );
    const hitVec = new THREE.Vector3();
    if (ray.intersectBox(pBox, hitVec)) {
      const scaledDmg = Math.max(
        5,
        Math.round(e.weapon.damage * (e.weapon.pellets > 1 ? 1.5 : 0.44))
      );
      this.applyDamageToPlayer(scaledDmg, e);
    }
  }

  // ================= PROJECTILES (SUBSPACE CLOAK, STICKY SATCHELS, WALL SPEARS) =================
  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.isGrenade && p.fuse !== undefined) {
        p.fuse -= dt;
        if (p.id === this.activeGrenadeId) {
          this.movementTag = `GRENADE LIVE • ${Math.max(0, p.fuse).toFixed(1)}s`;
          this.movementTagTimer = 0.2;
        }
        const pulse = 1 + Math.sin(performance.now() * (0.025 + 1.4 / Math.max(0.2, p.fuse))) * 0.22;
        p.mesh.scale.setScalar(pulse);
        if (p.fuse <= 0) {
          if (p.id === this.activeGrenadeId) {
            this.activeGrenadeId = null;
            this.movementTag = 'GRENADE BOOST 🚀';
            this.movementTagTimer = 1.2;
          }
          this.detonateProjectile(p);
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      } else if (p.life <= 0) {
        if (!p.isThrownSpear) this.detonateProjectile(p);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Stuck Satchel waits for RMB remote detonation or gunfire!
      if (p.isSatchel && p.stuck) {
        continue;
      }

      // Armed Subspace Tripmine turns 88% INVISIBLE just like RIVALS!
      if (p.isMine && p.armed) {
        p.mesh.rotation.y += dt * 4.5;
        const mat = (p.mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat && mat.opacity > 0.14) {
          mat.opacity = Math.max(0.14, mat.opacity - dt * 1.4);
        }
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.z - p.z) < 3.5 && Math.abs(e.y - p.y) < 3.0) {
            this.detonateProjectile(p);
            this.scene.remove(p.mesh);
            this.projectiles.splice(i, 1);
            break;
          }
        }
        continue;
      }

      p.vy -= p.gravity * dt;
      const nx = p.x + p.vx * dt;
      const ny = p.y + p.vy * dt;
      const nz = p.z + p.vz * dt;

      let hitTarget = false;
      if (p.fromPlayer) {
        for (const e of this.enemies) {
          const s = e.avatar.scale;
          if (
            Math.abs(nx - e.x) < 0.78 * s &&
            Math.abs(nz - e.z) < 0.78 * s &&
            ny >= e.y &&
            ny <= e.y + 2.65 * s
          ) {
            if (p.isSatchel) {
              // Satchel sticks onto Riot Shield / Rival!
              p.x = nx;
              p.y = ny;
              p.z = nz;
              p.stuck = true;
              p.mesh.position.set(p.x, p.y, p.z);
              break;
            }
            if (p.isGrenade) {
              // Instant direct-hit boom on a Rival!
              p.fuse = 0;
              p.x = nx;
              p.y = ny;
              p.z = nz;
            }
            const isHead = ny >= e.y + 1.88 * s;
            const baseD = p.damageOverride ?? p.weapon.damage;
            const dmg = Math.round(baseD * (isHead ? p.weapon.headshotMult : 1));
            this.damageEnemy(e, dmg, isHead, undefined, p.weapon);

            if (p.weapon.behavior === 'cryo') e.chillTimer = 3.0;
            if (p.weapon.behavior === 'flame' || p.weapon.behavior === 'flare') e.burnTimer = 3.2;

            if (!p.isGrenade) this.detonateProjectile(p);
            hitTarget = !!p.isGrenade;
            break;
          }
        }
      } else {
        if (
          Math.abs(nx - this.px) < 0.7 &&
          Math.abs(nz - this.pz) < 0.7 &&
          ny >= this.py &&
          ny <= this.py + 2.3
        ) {
          this.detonateProjectile(p);
          hitTarget = true;
        }
      }

      if (hitTarget) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Check floor or map collider impact
      let hitSurface: boolean = ny <= 0.14;
      let hitWallX = false;
      let hitWallZ = false;

      if (!hitSurface && this.currentMap) {
        const bLim = this.currentMap.bounds - 0.9;
        if (Math.abs(nx) >= bLim) {
          hitSurface = true;
          hitWallX = true;
        } else if (Math.abs(nz) >= bLim) {
          hitSurface = true;
          hitWallZ = true;
        } else {
          for (const c of this.currentMap.colliders) {
            if (
              nx > c.minX &&
              nx < c.maxX &&
              ny > c.minY &&
              ny < c.maxY &&
              nz > c.minZ &&
              nz < c.maxZ
            ) {
              hitSurface = true;
              if (p.x <= c.minX || p.x >= c.maxX) hitWallX = true;
              else if (p.z <= c.minZ || p.z >= c.maxZ) hitWallZ = true;
              break;
            }
          }
        }
      }

      if (hitSurface) {
        // Satchel sticks onto any solid wall or floor!
        if (p.isSatchel) {
          p.x = nx;
          p.y = Math.max(0.16, ny);
          p.z = nz;
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.stuck = true;
          p.mesh.position.set(p.x, p.y, p.z);
          this.emitHud();
          continue;
        }

        // Thrown Spear sticks into wall as a climbable step platform!
        if (p.isThrownSpear && this.currentMap) {
          const spearMesh = p.mesh.clone();
          spearMesh.position.set(p.x, Math.max(0.4, p.y), p.z);
          this.currentMap.group.add(spearMesh);
          this.currentMap.colliders.push({
            minX: p.x - 0.9,
            maxX: p.x + 0.9,
            minY: Math.max(0, p.y - 0.2),
            maxY: Math.max(0.5, p.y + 0.25),
            minZ: p.z - 0.9,
            maxZ: p.z + 0.9,
            isTemporary: true,
            expiresAt: performance.now() + 9000,
            mesh: spearMesh,
          });
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }

        if (p.isMine) {
          p.y = Math.max(0.24, ny);
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          p.armed = true;
          p.mesh.position.set(p.x, p.y, p.z);
          soundEngine.playBeep();
          continue;
        }

        if (p.bouncesLeft > 0) {
          p.bouncesLeft--;
          // Snappy RIVALS grenade: first bounce sets quick 0.28s fuse so timing a slide-jump is effortless!
          if (p.isGrenade && p.fuse !== undefined) {
            p.fuse = Math.min(p.fuse, 0.28);
          }
          if (hitWallX) p.vx = -p.vx * 0.78;
          else if (hitWallZ) p.vz = -p.vz * 0.78;
          else {
            p.y = Math.max(0.16, p.y);
            p.vy = Math.abs(p.vy) * 0.62;
            p.vx *= 0.78;
            p.vz *= 0.78;
          }
          continue;
        }

        this.detonateProjectile(p);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      p.x = nx;
      p.y = ny;
      p.z = nz;
      p.mesh.position.set(p.x, p.y, p.z);
    }
  }

  private detonateProjectile(p: FlyingProjectile) {
    const b = p.weapon.behavior;
    if (b === 'rocket' || b === 'grenade_arc' || b === 'util_frag') {
      this.explodeAt(
        p.x,
        p.y,
        p.z,
        p.weapon.splashRadius ?? 6.5,
        p.weapon.damage,
        0xf97316,
        p.fromPlayer,
        true
      );
    } else if (b === 'util_subspace') {
      this.explodeAt(
        p.x,
        p.y,
        p.z,
        7.8,
        149,
        0xec4899,
        p.fromPlayer,
        true,
        false,
        true,
        1.45
      );
    } else if (b === 'exosplash' || b === 'orb') {
      this.explodeAt(
        p.x,
        p.y,
        p.z,
        p.weapon.splashRadius ?? 3.6,
        Math.round(p.weapon.damage * 0.7),
        0x38bdf8,
        p.fromPlayer,
        false
      );
    } else if (b === 'vortex') {
      this.explodeAt(p.x, p.y, p.z, 6.5, p.weapon.damage, 0xd946ef, p.fromPlayer, false, true);
    } else if (b === 'util_freeze') {
      this.spawnShockwaveRing(p.x, p.y + 0.4, p.z, 5.8, 0x38bdf8);
      soundEngine.playExplosion(false);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.z - p.z) <= 5.8) {
          e.frozenTimer = 3.5;
          this.damageEnemy(e, 10, false, 'FROZEN!', p.weapon);
        }
      }
    } else if (b === 'util_molotov' || b === 'flare') {
      soundEngine.playExplosion(false);
      const rad = b === 'flare' ? 4.2 : 5.4;
      const pool = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, 0.18, 18),
        new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.55 })
      );
      pool.position.set(p.x, Math.max(0.1, p.y), p.z);
      this.scene.add(pool);
      this.zones.push({
        kind: 'fire',
        x: p.x,
        y: Math.max(0, p.y),
        z: p.z,
        radius: rad,
        life: 6.5,
        tickTimer: 0.1,
        mesh: pool,
      });
    } else if (b === 'util_flash') {
      this.spawnShockwaveRing(p.x, p.y + 0.5, p.z, 9.0, 0xffffff);
      soundEngine.playExplosion(false);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.z - p.z) <= 9.0) {
          e.stunTimer = 3.6;
          this.damageEnemy(e, 15, false, 'BLINDED!', p.weapon);
        }
      }
    } else if (b === 'util_smoke') {
      // Authentic RIVALS Smoke Grenade extinguishes overlapping Fire Pools & Burn!
      for (let zi = this.zones.length - 1; zi >= 0; zi--) {
        const fz = this.zones[zi];
        if (fz.kind === 'fire' && Math.hypot(fz.x - p.x, fz.z - p.z) <= fz.radius + 6.5) {
          this.scene.remove(fz.mesh);
          this.zones.splice(zi, 1);
        }
      }
      this.playerBurnTimer = 0;

      const cloud = new THREE.Mesh(
        new THREE.SphereGeometry(6.2, 14, 12),
        new THREE.MeshStandardMaterial({
          color: '#cbd5e1',
          transparent: true,
          opacity: 0.58,
          roughness: 1,
        })
      );
      cloud.position.set(p.x, p.y + 2.2, p.z);
      this.scene.add(cloud);
      this.zones.push({
        kind: 'smoke',
        x: p.x,
        y: p.y,
        z: p.z,
        radius: 6.2,
        life: 8.5,
        tickTimer: 0,
        mesh: cloud,
      });
    } else if (b === 'util_warpstone' && this.currentMap) {
      const limit = this.currentMap.bounds - 2;
      this.px = Math.max(-limit, Math.min(limit, p.x));
      this.py = Math.max(0.1, p.y + 0.2);
      this.pz = Math.max(-limit, Math.min(limit, p.z));
      this.pvy = 4.0;
      this.spawnShockwaveRing(this.px, this.py + 1.0, this.pz, 4.0, 0xc084fc);
      soundEngine.playShot('laser');
    }
  }

  private updateZonesAndTemporaryWalls(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.scene.remove(z.mesh);
        this.zones.splice(i, 1);
        continue;
      }
      if (z.kind === 'fire') {
        z.tickTimer -= dt;
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.4;
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - z.x, e.z - z.z) <= z.radius) {
              e.burnTimer = 1.5;
              this.damageEnemy(e, 14, false);
            }
          }
        }
      }
    }

    if (this.currentMap) {
      const now = performance.now();
      for (let i = this.currentMap.colliders.length - 1; i >= 0; i--) {
        const c = this.currentMap.colliders[i];
        if (c.isTemporary && c.expiresAt && now >= c.expiresAt) {
          if (c.mesh) this.currentMap.group.remove(c.mesh);
          this.currentMap.colliders.splice(i, 1);
        }
      }
    }
  }

  private updateTowerLoot(dt: number) {
    for (let i = this.towerLoot.length - 1; i >= 0; i--) {
      const loot = this.towerLoot[i];
      loot.life -= dt;
      loot.mesh.rotation.y += dt * 3.2;
      loot.mesh.position.y = loot.y + Math.sin(performance.now() * 0.005) * 0.16;
      if (Math.hypot(this.px - loot.x, this.pz - loot.z) < 2.1 && Math.abs(this.py - (loot.y - 0.7)) < 2.5) {
        if (loot.kind === 'heal') {
          this.hp = Math.min(this.maxHp, this.hp + 40);
        } else {
          (['primary', 'secondary', 'utility'] as WeaponSlot[]).forEach((slot) => {
            const m = this.getWeaponForSlot(slot).magSize;
            if (m > 0) {
              this.slotRuntime[slot].ammo = m;
              this.slotRuntime[slot].reloading = false;
            }
          });
        }
        soundEngine.playUtility('heal');
        this.scene.remove(loot.mesh);
        this.towerLoot.splice(i, 1);
        this.callbacks.onBanner({
          id: this.nextId++,
          text: loot.kind === 'heal' ? '+40 HP ZOMBIE LOOT!' : 'AMMO REFILL LOOT!',
        });
        this.emitHud();
        continue;
      }
      if (loot.life <= 0) {
        this.scene.remove(loot.mesh);
        this.towerLoot.splice(i, 1);
      }
    }
  }

  private updateVfx(dt: number) {
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      v.life -= dt;
      if (v.life <= 0) {
        this.scene.remove(v.mesh);
        this.vfx.splice(i, 1);
        continue;
      }
      if (v.tipOver) {
        v.mesh.rotation.x = Math.min(Math.PI / 2, v.mesh.rotation.x + dt * 1.8);
      }
      if (v.expandRate) {
        v.mesh.scale.addScalar(v.expandRate * dt);
        const mat = (v.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (mat && 'opacity' in mat) {
          mat.opacity = Math.max(0, (v.life / v.maxLife) * 0.58);
        }
      }
      if (v.vx !== undefined && v.vy !== undefined && v.vz !== undefined) {
        v.vy -= (v.gravity ?? 26) * dt;
        v.mesh.position.x += v.vx * dt;
        v.mesh.position.y = Math.max(0.14, v.mesh.position.y + v.vy * dt);
        v.mesh.position.z += v.vz * dt;
        v.mesh.rotation.x += dt * 5.5;
        v.mesh.rotation.z += dt * 4.5;
      }
    }
  }

  private updateCameraAndViewmodel(dt: number) {
    const w = this.getActiveWeapon();
    const targetFov = this.isAdsActive()
      ? w.zoomFov
      : this.slideTimer > 0
      ? BASE_FOV + 8
      : BASE_FOV;
    // Speed-based FOV kick gives a real sense of velocity
    const spdKick = Math.min(3.5, Math.hypot(this.pvx, this.pvz) * 0.08) * (this.grounded ? 1 : 0.4);
    this.camera.fov += (targetFov + spdKick - this.camera.fov) * Math.min(1, dt * 15);
    this.camera.updateProjectionMatrix();

    // Smooth eye height transition (no jarring 1-stud instant snap on slide!)
    const targetEyeH = this.slideTimer > 0 ? 1.22 : 2.15;
    this.currentEyeH += (targetEyeH - this.currentEyeH) * Math.min(1, dt * 18);
    const eye = new THREE.Vector3(this.px, this.py + this.currentEyeH, this.pz);

    if (this.thirdPerson) {
      this.playerAvatar.root.visible = true;
      this.playerAvatar.root.position.set(this.px, this.py, this.pz);
      this.playerAvatar.root.rotation.y = this.yaw;
      const spd = Math.hypot(this.pvx, this.pvz);
      const sw = spd > 1 ? Math.sin(this.walkBobTime) * 0.6 : 0;
      this.playerAvatar.leftLegPivot.rotation.x = sw;
      this.playerAvatar.rightLegPivot.rotation.x = -sw;
      this.playerAvatar.deflectRing.visible = this.deflectTimer > 0;

      const lookDir = this.getAimDirection(0);
      const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const camTarget = eye
        .clone()
        .addScaledVector(lookDir, -4.6)
        .addScaledVector(rightVec, 0.85)
        .add(new THREE.Vector3(0, 0.65, 0));
      camTarget.y = Math.max(0.8, camTarget.y);
      this.camera.position.copy(camTarget);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.viewmodelGroup.visible = false;
      return;
    }

    this.playerAvatar.root.visible = false;
    this.camera.position.copy(eye);
    // Head bob while running on the ground
    if (this.grounded) {
      this.camera.position.y -=
        Math.abs(Math.sin(this.walkBobTime)) * 0.045 * Math.min(1, Math.hypot(this.pvx, this.pvz) / 9);
    }
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    // Explosion / damage screen shake (decays smoothly)
    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.camera.rotation.z = (this.slideTimer > 0 ? -0.05 : 0) + (Math.random() - 0.5) * this.shake * 0.08;
    this.camera.rotation.x += (Math.random() - 0.5) * this.shake * 0.05;

    const isFullScope = this.isAdsActive() && w.altAbility === 'scope';
    this.viewmodelGroup.visible = !isFullScope;

    if (this.currentViewWeaponMesh) {
      this.recoilKick = Math.max(0, this.recoilKick - dt * 1.25);
      this.meleeSwingAnim = Math.max(0, this.meleeSwingAnim - dt * 4.6);

      // Smooth spring mouse-look sway
      this.vmSwayX *= Math.exp(-12 * dt);
      this.vmSwayY *= Math.exp(-12 * dt);

      // Spin Minigun barrels when firing or holding RMB!
      if (w.id === 'minigun' && (this.minigunSpinning || this.mouseFireDown || this.touchFireDown)) {
        const barrels = this.currentViewWeaponMesh.getObjectByName('minigunBarrels');
        if (barrels) barrels.rotation.z += dt * 26;
      }

      // Swing 3D Weapon Charm physically based on yaw turn speed, jump velocity, and inspect!
      const yawVel = (this.yaw - this.lastYaw) / Math.max(0.001, dt);
      this.lastYaw = this.yaw;
      this.charmSwingAngle += (-yawVel * 0.08 - this.charmSwingAngle * 9.0) * dt;
      const charm = this.currentViewWeaponMesh.getObjectByName('charmPivot');
      if (charm) {
        charm.rotation.z =
          Math.max(-0.85, Math.min(0.85, this.charmSwingAngle)) +
          Math.sin(this.walkBobTime) * 0.14;
        charm.rotation.x = Math.max(-0.5, Math.min(0.5, -this.pvy * 0.03)) + this.recoilKick * 2.2;
      }

      const flatSpeed = Math.hypot(this.pvx, this.pvz);
      const runFactor = Math.min(1.1, flatSpeed / 12.0);
      const bobX = Math.cos(this.walkBobTime * 0.5) * 0.015 * runFactor;
      const bobY = Math.abs(Math.sin(this.walkBobTime)) * -0.019 * runFactor;
      const adsX = this.isAdsActive() ? 0.0 : 0.27;
      const adsY = this.isAdsActive() ? -0.17 : -0.23;
      const bowPullBack = this.bowDrawing ? this.bowCharge * 0.09 : 0;
      const adsZ = this.isAdsActive() ? -0.36 : -0.44;
      const slideDip = this.slideTimer > 0 ? -0.075 : 0;
      const sprintTilt = flatSpeed > 13.5 && this.grounded ? -0.14 : 0;
      const swayScale = this.isAdsActive() ? 0.35 : 1.0;

      const st = this.slotRuntime[this.activeSlot];
      const reloadDip = st.reloading ? -0.18 : 0;

      this.currentViewWeaponMesh.position.set(
        adsX + bobX + this.vmSwayX * swayScale,
        adsY + bobY + reloadDip + slideDip + this.vmSwayY * swayScale,
        adsZ + this.recoilKick * 0.65 + bowPullBack + sprintTilt * 0.15
      );

      if (this.deflectTimer > 0) {
        this.currentViewWeaponMesh.rotation.set(0.3, 0.5, performance.now() * 0.028);
      } else if (this.inspectTimer > 0) {
        const p = 1 - this.inspectTimer / 1.05;
        this.currentViewWeaponMesh.rotation.set(
          Math.sin(p * Math.PI) * 0.45,
          Math.sin(p * Math.PI * 2) * 0.85,
          Math.sin(p * Math.PI) * 0.55
        );
      } else if (this.meleeSwingAnim > 0) {
        const s = Math.sin(this.meleeSwingAnim * Math.PI);
        this.currentViewWeaponMesh.rotation.set(-s * 0.95, s * 0.65, -s * 0.45);
      } else if (st.reloading) {
        this.currentViewWeaponMesh.rotation.set(-0.55, 0.25, 0.25);
      } else {
        const slideRoll = this.slideTimer > 0 ? -0.36 : 0;
        this.currentViewWeaponMesh.rotation.set(
          this.recoilKick * 1.35 + sprintTilt + this.vmSwayY * 1.2,
          this.vmSwayX * 1.5,
          slideRoll
        );
      }
    }
  }

  private emitHud() {
    const slotStates = {} as HudSnapshot['slotStates'];
    (['primary', 'secondary', 'melee', 'utility'] as WeaponSlot[]).forEach((slot) => {
      const w = this.getWeaponForSlot(slot);
      const rt = this.slotRuntime[slot];
      slotStates[slot] = {
        weapon: w,
        ammo: rt.ammo,
        magSize: w.magSize,
        reloading: rt.reloading,
        reloadProgress:
          rt.reloading && w.reloadTime > 0
            ? Math.max(0, Math.min(1, 1 - rt.reloadTimer / w.reloadTime))
            : 0,
      };
    });

    const enemyTags: EnemyHudTag[] = [];
    let bossInfo: HudSnapshot['bossInfo'] = null;

    for (const e of this.enemies) {
      if (e.spec.isBoss) {
        const title = BOSS_PROFILES.find((b) => b.id === e.spec.bossKind)?.title ?? 'BOSS';
        bossInfo = { name: e.spec.name, title, hp: e.hp, maxHp: e.maxHp };
      }
      const proj = this.projectToScreenPercent(
        new THREE.Vector3(e.x, e.y + 2.85 * e.avatar.scale, e.z)
      );
      if (proj.visible) {
        enemyTags.push({
          id: e.id,
          name: e.spec.name,
          weaponName: e.weapon.name,
          hp: e.hp,
          maxHp: e.maxHp,
          x: proj.x,
          y: proj.y,
          isBoss: !!e.spec.isBoss,
          frozen: e.frozenTimer > 0,
          stunned: e.stunTimer > 0,
        });
      }
    }

    for (const [, r] of this.remotes) {
      const proj = this.projectToScreenPercent(
        new THREE.Vector3(r.root.position.x, r.root.position.y + 2.7, r.root.position.z)
      );
      if (proj.visible) {
        enemyTags.push({
          id: r.name.split('').reduce((a, c) => a + c.charCodeAt(0), 0),
          name: r.name,
          weaponName: WEAPONS_BY_ID[r.w]?.name ?? '',
          hp: r.hp,
          maxHp: this.maxHp,
          x: proj.x,
          y: proj.y,
          isBoss: false,
          frozen: false,
          stunned: false,
        });
      }
    }

    const activeW = this.getActiveWeapon();
    const matchSeconds =
      this.status === 'playing'
        ? Math.floor((performance.now() - this.levelStartTime) / 1000)
        : 0;

    const liveGrenade = this.projectiles.find((p) => p.id === this.activeGrenadeId && p.isGrenade);

    this.callbacks.onHudUpdate({
      status: this.status,
      mode: this.mode,
      level: this.level,
      levelTitle: this.levelPlan.title,
      levelSubtitle: this.levelPlan.subtitle,
      threatBadge: this.levelPlan.threatBadge,
      mapName: this.currentMap?.name ?? 'Arena',
      matchSeconds,
      scoreMultiplier: this.levelPlan.scoreMultiplier,
      score: this.score,
      highScore: this.highScore,
      keysEarned: this.keysEarned,
      combo: this.combo,
      kills: this.totalKills,
      levelKills: this.levelKills,
      levelTotalEnemies: this.levelPlan.enemies.length,
      headshots: this.headshots,
      hp: this.hp,
      trailHp: Math.round(this.trailHp),
      maxHp: this.maxHp,
      shield: this.shield,
      activeSlot: this.activeSlot,
      activeWeapon: activeW,
      slotStates,
      bowCharge: this.bowDrawing ? this.bowCharge : 0,
      grenadeCook: this.grenadeCooking ? Math.min(1, this.grenadeCookTime / 2.85) : 0,
      grenadeFuse: liveGrenade && liveGrenade.fuse !== undefined ? liveGrenade.fuse : null,
      movementTag: this.movementTag,
      gunbladeMode: this.gunbladeMode,
      activeSatchels: this.countActiveSatchels(),
      isAds: this.isAdsActive(),
      isScopedSniper: this.isAdsActive() && activeW.altAbility === 'scope',
      deflectActive: this.deflectTimer > 0,
      warHornActive: this.warHornTimer > 0,
      blindAlpha: this.blindAlpha,
      damageFlash: this.damageFlash,
      thirdPerson: this.thirdPerson,
      pointerLocked: this.pointerLocked,
      gunGameIndex: this.gunGameIndex,
      gunGameTotal: GUN_GAME_LADDER.length,
      bossInfo,
      towerFloor: this.towerFloor,
      towerZombiesLeft: this.mode === 'tower' ? this.enemies.length + this.spawnQueue.length + this.towerQueue.length : 0,
      towerPhase: this.mode === 'tower'
        ? this.towerBossSpawned
          ? 'BOSS WAVE'
          : `WAVE ${this.level}`
        : '',
      enemyTags,
      killfeed: this.killfeed,
    });
  }
}
