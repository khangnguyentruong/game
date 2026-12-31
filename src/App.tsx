import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_WEAPONS,
  CosmeticsState,
  DEFAULT_COSMETICS,
  DEFAULT_LOADOUT,
  WEAPONS_BY_ID,
  WeaponSlot,
} from './data/weapons';
import {
  ArenaEngine,
  DamagePopupEvent,
  HudSnapshot,
  StyleBannerEvent,
} from './game/ArenaEngine';
import { soundEngine } from './game/SoundEngine';
import { MultiplayerSession, NetMsg, makeRoomCode } from './game/Multiplayer';
import { MultiplayerPanel } from './components/MultiplayerPanel';
import { BossTowerPanel } from './components/BossTowerPanel';
import { WeaponIllustration } from './components/WeaponIllustration';
import { ArmoryModal } from './components/ArmoryModal';
import { TouchControlsOverlay } from './components/TouchControlsOverlay';
import {
  ChevronRight,
  Crosshair,
  Eye,
  KeyRound,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface HitmarkerVisual {
  key: number;
  headshot: boolean;
  eliminated: boolean;
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ArenaEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const [loadout, setLoadout] = useState<Record<WeaponSlot, string>>(() => {
    try {
      const saved = localStorage.getItem('rivals_100_loadout_v2');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { ...DEFAULT_LOADOUT };
  });

  const [cosmetics, setCosmetics] = useState<CosmeticsState>(() => {
    try {
      const saved = localStorage.getItem('rivals_100_cosmetics_v2');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      perWeaponSkin: { ...DEFAULT_COSMETICS.perWeaponSkin },
      wrapId: DEFAULT_COSMETICS.wrapId,
      charmId: DEFAULT_COSMETICS.charmId,
      finisherId: DEFAULT_COSMETICS.finisherId,
    };
  });

  const [armoryOpen, setArmoryOpen] = useState(false);

  // ================= MULTIPLAYER (P2P) =================
  const [bossPanelOpen, setBossPanelOpen] = useState(false);
  const [selectedBossMap, setSelectedBossMap] = useState('auto');

  const [mpOpen, setMpOpen] = useState(false);
  const [mpStatus, setMpStatus] = useState('');
  const [mpRoom, setMpRoom] = useState<{ code: string; isHost: boolean; peers: number } | null>(null);
  const mpRef = useRef<MultiplayerSession | null>(null);

  const handleNetMessage = (m: NetMsg) => {
    if (m.t === 'start') {
      if (mpRef.current && !mpRef.current.isHost) {
        setMpOpen(false);
        engineRef.current?.startMultiplayer(mpRef.current, m.map);
      }
      return;
    }
    engineRef.current?.handleNet(m);
  };

  const mpConnect = async (name: string, code: string, isHost: boolean) => {
    mpRef.current?.close();
    const s = new MultiplayerSession({ name: name || 'Player', isHost, roomCode: code });
    s.onMessage = handleNetMessage;
    s.onPeers = (n) => setMpRoom((r) => (r ? { ...r, peers: n } : r));
    s.onError = (e) => setMpStatus(`Lỗi mạng: ${e}`);
    setMpStatus('Đang kết nối...');
    try {
      await s.open();
      if (!isHost) await s.join();
      mpRef.current = s;
      setMpRoom({ code, isHost, peers: 1 });
      setMpStatus(isHost ? 'Đã tạo phòng! Gửi mã cho bạn bè.' : 'Đã vào phòng. Chờ chủ phòng bắt đầu.');
    } catch {
      s.close();
      setMpStatus('Không vào được phòng. Kiểm tra lại mã.');
    }
  };

  const mpStart = (mapId: string) => {
    const s = mpRef.current;
    if (!s) return;
    s.send({ t: 'start', map: mapId });
    setMpOpen(false);
    engineRef.current?.startMultiplayer(s, mapId);
  };

  const mpLeave = () => {
    mpRef.current?.close();
    mpRef.current = null;
    setMpRoom(null);
    setMpStatus('');
    engineRef.current?.returnToLobby();
  };
  const [controlsHelpOpen, setControlsHelpOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  const [touchUiEnabled, setTouchUiEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia?.('(pointer: coarse)').matches
    );
  });

  const [autoAimEnabled, setAutoAimEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  const [hitmarker, setHitmarker] = useState<HitmarkerVisual | null>(null);
  const [popups, setPopups] = useState<DamagePopupEvent[]>([]);
  const [banner, setBanner] = useState<StyleBannerEvent | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    const engine = new ArenaEngine(mountRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onHitmarker: (headshot, eliminated) => {
        setHitmarker({ key: Date.now() + Math.random(), headshot, eliminated });
      },
      onDamagePopup: (popup) => {
        setPopups((prev) => [...prev.slice(-16), popup]);
        setTimeout(() => {
          setPopups((prev) => prev.filter((p) => p.id !== popup.id));
        }, 720);
      },
      onBanner: (b) => {
        setBanner(b);
      },
    });

    engine.setLoadoutAndCosmetics(loadout, cosmetics);
    engine.autoFireAssist = autoAimEnabled;
    engine.returnToLobby();
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.autoFireAssist = autoAimEnabled;
    }
  }, [autoAimEnabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyN' && engineRef.current) {
        setTimeout(() => {
          if (engineRef.current) {
            setLoadout(engineRef.current.getLoadout());
          }
        }, 0);
      }
      if (e.code === 'KeyB' || e.code === 'Tab') {
        e.preventDefault();
        setArmoryOpen((prev) => {
          const next = !prev;
          if (engineRef.current) {
            if (next && engineRef.current.status === 'playing') {
              engineRef.current.setPaused(true);
            } else if (!next && engineRef.current.status === 'paused') {
              engineRef.current.setPaused(false);
            }
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLoadoutAndCosmeticsChange = useCallback(
    (nextLoadout: Record<WeaponSlot, string>, nextCosmetics: CosmeticsState) => {
      setLoadout(nextLoadout);
      setCosmetics(nextCosmetics);
      try {
        localStorage.setItem('rivals_100_loadout_v2', JSON.stringify(nextLoadout));
        localStorage.setItem('rivals_100_cosmetics_v2', JSON.stringify(nextCosmetics));
      } catch {
        // ignore
      }
      engineRef.current?.setLoadoutAndCosmetics(nextLoadout, nextCosmetics);
    },
    []
  );

  const openArmory = () => {
    if (engineRef.current?.status === 'playing') {
      engineRef.current.setPaused(true);
    }
    setArmoryOpen(true);
  };

  const closeArmory = () => {
    setArmoryOpen(false);
    if (engineRef.current?.status === 'paused') {
      engineRef.current.setPaused(false);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
  };

  const toggleTouchControls = () => {
    setTouchUiEnabled((prev) => {
      const next = !prev;
      if (next) {
        engineRef.current?.exitPointerLock();
        setAutoAimEnabled(true);
      }
      return next;
    });
  };

  const handleQuickCycleWeapon = () => {
    if (!engineRef.current) return;
    const nextLoadout = engineRef.current.cycleWeaponInActiveSlot();
    setLoadout(nextLoadout);
    try {
      localStorage.setItem('rivals_100_loadout_v2', JSON.stringify(nextLoadout));
    } catch {
      // ignore
    }
  };

  const activeWeapon = hud?.activeWeapon ?? ALL_WEAPONS[0];
  const activeSlotState = hud?.slotStates[hud.activeSlot];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#111317] select-none">
      {/* 3D Roblox RIVALS Daylight Arena Viewport */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Crisp Damage Vignette */}
      {hud && hud.damageFlash > 0.01 && (
        <div
          style={{ opacity: hud.damageFlash * 0.5 }}
          className="pointer-events-none fixed inset-0 z-10 bg-radial from-transparent via-red-600/15 to-red-600/75"
        />
      )}

      {/* Katana Deflect Border Flash */}
      {hud?.deflectActive && (
        <div className="pointer-events-none fixed inset-0 z-10 border-4 border-red-500/85 shadow-[inset_0_0_45px_rgba(239,68,68,0.4)]" />
      )}

      {/* War Horn Speed Rush Border */}
      {hud?.warHornActive && (
        <div className="pointer-events-none fixed inset-0 z-10 border-2 border-amber-400/75" />
      )}

      {/* Authentic RIVALS Sniper / Crossbow Scope Reticle with Red Center Dot */}
      {hud?.status === 'playing' && hud.isScopedSniper && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative w-[84vmin] h-[84vmin] rounded-full border-4 border-black shadow-[0_0_0_9999px_rgba(8,10,14,0.94)]">
            <div className="absolute inset-x-0 top-1/2 h-[1.5px] bg-black/90" />
            <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-black/90" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]" />
          </div>
        </div>
      )}

      {/* Overhead Rival Health Bars & Status Tags */}
      {hud?.status === 'playing' &&
        hud.enemyTags.map((tag) => {
          const pct = Math.max(0, Math.min(100, (tag.hp / tag.maxHp) * 100));
          return (
            <div
              key={tag.id}
              style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
              className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-full flex flex-col items-center"
            >
              <div className="px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-extrabold text-white whitespace-nowrap rivals-stroke-sm">
                {tag.name}{' '}
                <span className="text-zinc-300 font-semibold">[{tag.weaponName}]</span>
                {tag.frozen && <span className="ml-1 text-sky-300">❄ FROZEN</span>}
                {tag.stunned && <span className="ml-1 text-yellow-300">⚡ BLIND</span>}
              </div>
              <div className="w-20 h-2 mt-0.5 rounded-sm bg-black/85 border border-black overflow-hidden">
                <div
                  style={{ width: `${pct}%` }}
                  className="h-full bg-[#ff2a3a] transition-all duration-75"
                />
              </div>
            </div>
          );
        })}

      {/* Authentic RIVALS Floating Damage Numbers (White Body / Yellow-Red Critical!) */}
      {popups.map((p) => (
        <div
          key={p.id}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className={`pointer-events-none fixed z-20 font-rivals font-bold animate-damage rivals-stroke ${
            p.headshot
              ? 'text-2xl sm:text-3xl text-[#fde047]'
              : 'text-lg sm:text-xl text-white'
          }`}
        >
          {p.amount > 0 ? p.amount : ''}
          {p.tag && (
            <span className="ml-1 text-xs uppercase px-1.5 py-0.5 rounded bg-[#ff2a3a] text-white font-display font-extrabold">
              {p.tag}
            </span>
          )}
        </div>
      ))}

      {/* ================= IN-MATCH ROBLOX RIVALS HUD ================= */}
      {hud && hud.status !== 'lobby' && (
        <>
          {/* Top-Left Compact Roblox-Style Utility Bar */}
          <div className="fixed top-2.5 left-2.5 sm:left-4 z-30 flex flex-wrap items-center gap-1.5">
            <button
              onClick={openArmory}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/75 hover:bg-black/90 border border-white/20 text-white text-xs font-extrabold transition cursor-pointer"
              title="Open Weapons & Skins [B]"
            >
              <Swords className="w-3.5 h-3.5 text-amber-400" />
              <span>Weapons [B]</span>
            </button>

            <button
              onClick={() => engineRef.current?.triggerInspect()}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/75 hover:bg-black/90 border border-white/20 text-white text-xs font-extrabold transition cursor-pointer"
              title="Inspect Weapon & Charm [T]"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>[T]</span>
            </button>

            <button
              onClick={() => engineRef.current?.toggleThirdPerson()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/75 hover:bg-black/90 border border-white/20 text-white text-xs font-extrabold transition cursor-pointer"
              title="Switch 1P / 3P Camera [V]"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{hud.thirdPerson ? '3P' : '1P'}</span>
            </button>

            <button
              onClick={toggleTouchControls}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold transition cursor-pointer ${
                touchUiEnabled
                  ? 'bg-emerald-500 border-white text-zinc-950'
                  : 'bg-black/75 border-white/20 text-zinc-200 hover:bg-black/90'
              }`}
              title="Toggle Mobile Touch Controls"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Touch</span>
            </button>

            <button
              onClick={() => setAutoAimEnabled((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold transition cursor-pointer ${
                autoAimEnabled
                  ? 'bg-amber-400 border-white text-zinc-950'
                  : 'bg-black/75 border-white/20 text-zinc-200 hover:bg-black/90'
              }`}
              title="Toggle RIVALS Dynamic Auto-Shoot / Aim Assist"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">AutoShoot</span>
            </button>

            <button
              onClick={toggleMute}
              className="p-1.5 rounded-lg bg-black/75 hover:bg-black/90 border border-white/20 text-white cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={() => engineRef.current?.setPaused(hud.status === 'playing')}
              className="p-1.5 rounded-lg bg-black/75 hover:bg-black/90 border border-white/20 text-white cursor-pointer"
              title="Pause [ESC]"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Top-Center Authentic RIVALS Blue-vs-Red Duel Scoreboard */}
          <div className="pointer-events-none fixed top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
            <div className="flex items-stretch rounded-xl overflow-hidden border-2 border-white/20 shadow-xl bg-[#14161a]/95">
              {/* Blue Team (YOU + Score) */}
              <div className="flex items-center gap-2.5 px-3 sm:px-4 py-1.5 bg-[#1d4ed8]">
                <div className="text-left">
                  <div className="text-[9px] uppercase font-extrabold text-blue-100 leading-none">
                    SCORE ({hud.scoreMultiplier}x)
                  </div>
                  <div className="font-rivals text-base sm:text-xl font-bold text-white leading-tight rivals-stroke-sm">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Center Round / Level & Clock */}
              <div className="flex flex-col items-center justify-center px-3.5 sm:px-5 py-1 bg-[#14161a] text-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 leading-none">
                  {hud.mode === 'range'
                    ? 'RANGE'
                    : hud.mode === 'tower'
                    ? `TOWER F${hud.towerFloor}`
                    : hud.mode === 'bossrush'
                    ? `BOSS #${hud.level}`
                    : hud.mode === 'gungame'
                    ? `TIER ${hud.gunGameIndex + 1}/${hud.gunGameTotal}`
                    : `LVL ${hud.level} • ${hud.mapName}`}
                </div>
                <div className="font-mono-num text-sm sm:text-base font-extrabold text-white leading-tight mt-0.5">
                  {formatClock(hud.matchSeconds)}
                </div>
              </div>

              {/* Red Team (Rivals Remaining Pips) */}
              <div className="flex items-center gap-2 px-3 sm:px-4 py-1.5 bg-[#dc2626]">
                <div className="text-right">
                  <div className="text-[9px] uppercase font-extrabold text-red-100 leading-none">
                    {hud.mode === 'range'
                      ? 'BOTS'
                      : hud.mode === 'tower'
                      ? 'ZOMBIES LEFT'
                      : 'RIVALS LEFT'}
                  </div>
                  <div className="font-rivals text-base sm:text-xl font-bold text-white leading-tight rivals-stroke-sm">
                    {hud.mode === 'range'
                      ? '∞'
                      : hud.mode === 'tower'
                      ? hud.towerZombiesLeft
                      : Math.max(0, hud.levelTotalEnemies - hud.levelKills)}
                  </div>
                </div>
              </div>
            </div>

            {/* Streak Badge */}
            {hud.combo >= 2 && (
              <div className="mt-1 px-2.5 py-0.5 rounded-md bg-amber-400 text-zinc-950 font-extrabold text-[11px] shadow">
                🔥 {hud.combo}x ELIM STREAK
              </div>
            )}
          </div>

          {/* Top-Right Authentic RIVALS Live Killfeed + Keys */}
          <div className="pointer-events-none fixed top-2.5 right-3 sm:right-4 z-20 flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-2 bg-black/75 border border-white/15 px-2.5 py-1 rounded-lg text-xs font-extrabold">
              <span className="text-zinc-400">BEST:</span>
              <span className="font-mono-num text-amber-300">
                {hud.highScore.toLocaleString()}
              </span>
              <span className="text-zinc-600">|</span>
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono-num text-white">{hud.keysEarned}</span>
            </div>

            {hud.killfeed.map((kf) => (
              <div
                key={kf.id}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] font-bold"
              >
                <span className="text-blue-400 font-extrabold">{kf.killer}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 text-[10px]">
                  {kf.weaponName}
                </span>
                {kf.headshot && (
                  <span className="text-amber-300 text-[10px] font-extrabold">HS</span>
                )}
                {kf.tag && (
                  <span className="text-rose-400 text-[10px] font-extrabold">{kf.tag}</span>
                )}
                <span className="text-red-400 font-extrabold">{kf.victim}</span>
              </div>
            ))}
          </div>

          {/* Boss Bar on Onyx Boss Levels */}
          {hud.bossInfo && hud.status === 'playing' && (
            <div className="pointer-events-none fixed top-18 left-1/2 -translate-x-1/2 z-20 w-72 sm:w-96 bg-black/85 border-2 border-red-500 rounded-xl px-3 py-1.5 shadow-xl">
              <div className="flex items-center justify-between text-xs font-extrabold text-white mb-1 rivals-stroke-sm">
                <span>👑 {hud.bossInfo.name} <span className="text-amber-300 text-[10px]">• {hud.bossInfo.title}</span></span>
                <span className="font-mono-num">
                  {hud.bossInfo.hp} / {hud.bossInfo.maxHp}
                </span>
              </div>
              <div className="w-full h-3 rounded-sm bg-zinc-900 overflow-hidden">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (hud.bossInfo.hp / hud.bossInfo.maxHp) * 100)
                    )}%`,
                  }}
                  className="h-full bg-[#ff2a3a] transition-all duration-100"
                />
              </div>
            </div>
          )}

          {/* Pointer Lock Hint (Desktop Only) */}
          {hud.status === 'playing' && !hud.pointerLocked && !touchUiEnabled && (
            <button
              onClick={() => engineRef.current?.requestPointerLock()}
              className="fixed top-17 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-lg bg-black/80 hover:bg-black border border-white/30 text-[11px] font-bold text-white cursor-pointer"
            >
              Click Arena to Lock Mouse Aim • Shift+Space = Slide-Jump • F = Melee • G = Utility
            </button>
          )}

          {/* Center Static RIVALS Crosshair + Bow Charge Bar + Hitmarker */}
          {hud.status === 'playing' && !hud.isScopedSniper && (
            <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
              {activeWeapon.pellets > 2 ? (
                <div className="w-10 h-10 rounded-full border-2 border-white shadow-[0_0_2px_#000] flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 border border-black" />
                </div>
              ) : (
                <div className="relative w-7 h-7 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#4ade80] ring-1 ring-black" />
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-2 bg-white ring-1 ring-black/70" />
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[2px] h-2 bg-white ring-1 ring-black/70" />
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-2 h-[2px] bg-white ring-1 ring-black/70" />
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-[2px] bg-white ring-1 ring-black/70" />
                </div>
              )}

              {/* Bow Draw Power Charge Bar */}
              {activeWeapon.behavior === 'bow_charge' && hud.bowCharge > 0.02 && (
                <div className="mt-2 w-16 h-2 rounded-full bg-black/80 border border-white/40 overflow-hidden">
                  <div
                    style={{ width: `${hud.bowCharge * 100}%` }}
                    className={`h-full ${
                      hud.bowCharge > 0.85 ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                </div>
              )}

              {/* Grenade Cook & Live Fuse Warning */}
              {hud.grenadeCook > 0 && (
                <div className="mt-2 flex flex-col items-center gap-0.5">
                  <div className="px-2 py-0.5 rounded bg-orange-500/90 text-[10px] font-extrabold text-zinc-950">
                    COOKED • THẢ ĐỂ NÉM!
                  </div>
                  <div className="w-20 h-2 rounded-full bg-black/80 border border-white/40 overflow-hidden">
                    <div
                      style={{ width: `${hud.grenadeCook * 100}%` }}
                      className="h-full bg-orange-400"
                    />
                  </div>
                </div>
              )}
              {hud.grenadeFuse !== null && (
                <div className="mt-2 px-2.5 py-0.5 rounded bg-red-600/95 border border-yellow-300 text-xs font-extrabold text-white animate-pulse">
                  💣 {hud.grenadeFuse.toFixed(1)}s — SHIFT + SPACE NÉ NỔ!
                </div>
              )}

              {/* Gunblade Active Mode Pill */}
              {activeWeapon.behavior === 'gunblade_hybrid' && (
                <div className="mt-2 px-2 py-0.5 rounded bg-black/75 text-[9px] font-extrabold uppercase tracking-wider text-white border border-white/20">
                  {hud.gunbladeMode === 'blade' ? '⚔ BLADE MODE (+15 CRIT)' : '🔫 GUN MODE (45 DMG)'}
                </div>
              )}

              {/* Satchel Remote Detonate Prompt */}
              {hud.activeSatchels > 0 && (
                <div className="mt-2 px-2 py-0.5 rounded bg-red-600/90 text-[10px] font-extrabold text-white border border-white/40 animate-pulse">
                  [RMB] DETONATE SATCHEL ({hud.activeSatchels})
                </div>
              )}

              {/* RIVALS Hitmarker X */}
              {hitmarker && (
                <svg
                  key={hitmarker.key}
                  viewBox="0 0 36 36"
                  className={`absolute top-3.5 left-1/2 w-9 h-9 animate-hitmarker drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                    hitmarker.eliminated
                      ? 'text-[#ff2a3a]'
                      : hitmarker.headshot
                      ? 'text-[#fde047]'
                      : 'text-white'
                  }`}
                >
                  <line x1="6" y1="6" x2="14" y2="14" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <line x1="30" y1="6" x2="22" y2="14" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <line x1="6" y1="30" x2="14" y2="22" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                  <line x1="30" y1="30" x2="22" y2="22" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                </svg>
              )}
            </div>
          )}

          {/* Bottom-Center RIVALS Elimination Banner */}
          {banner && hud.status === 'playing' && (
            <div
              key={banner.id}
              className="pointer-events-none fixed bottom-26 left-1/2 z-20 flex flex-col items-center animate-elim"
            >
              <div className="px-4 py-1 rounded-lg bg-black/85 border-2 border-white/25 font-rivals font-bold text-sm sm:text-base text-white rivals-stroke-sm">
                ☠ {banner.text}
              </div>
              {banner.subtext && (
                <div className="text-xs font-extrabold text-amber-300 rivals-stroke-sm mt-0.5">
                  {banner.subtext}
                </div>
              )}
            </div>
          )}

          {/* Touch Controls Overlay */}
          <TouchControlsOverlay
            visible={touchUiEnabled && hud.status === 'playing'}
            onMove={(nx, ny) => engineRef.current?.setTouchMove(nx, ny)}
            onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
            onFireChange={(down) => engineRef.current?.setTouchFire(down)}
            onAltChange={(down) => engineRef.current?.setTouchAlt(down)}
            onQuickMelee={() => engineRef.current?.triggerQuickMelee()}
            onQuickUtility={() => engineRef.current?.triggerQuickUtility()}
            onJump={() => engineRef.current?.triggerJump()}
            onSlide={() => engineRef.current?.triggerSlide()}
            onReload={() => engineRef.current?.triggerReload()}
            abilityHint={activeWeapon.abilityLabel}
          />

          {/* ================= BOTTOM ROBLOX RIVALS HUD: LEFT HP BAR + RIGHT 4-SLOT HOTBAR ================= */}
          <div className="pointer-events-none fixed bottom-2.5 inset-x-3 sm:inset-x-5 z-30 flex flex-col sm:flex-row items-center sm:items-end justify-between gap-2">
            {/* Bottom-Left: Iconic RIVALS Health Bar with Delayed White Damage Trail */}
            <div className="w-full sm:w-72 flex flex-col gap-1">
              <div className="flex items-end justify-between px-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-rivals text-2xl sm:text-3xl font-bold text-white leading-none rivals-stroke">
                    {hud.hp}
                  </span>
                  <span className="font-display text-xs font-extrabold text-zinc-300 rivals-stroke-sm">
                    / {hud.maxHp} HP
                  </span>
                </div>
                {hud.movementTag ? (
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-zinc-950 font-rivals text-xs font-bold shadow">
                    {hud.movementTag}
                  </span>
                ) : hud.shield > 0 ? (
                  <span className="flex items-center gap-1 font-mono-num text-xs font-extrabold text-sky-300 rivals-stroke-sm">
                    <Shield className="w-3.5 h-3.5" />+{hud.shield}
                  </span>
                ) : null}
              </div>

              <div className="relative w-full h-4 sm:h-5 rounded-md bg-black/85 border-2 border-white/80 overflow-hidden shadow-lg">
                {/* Delayed White Damage Trail */}
                <div
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.trailHp / hud.maxHp) * 100))}%`,
                  }}
                  className="absolute inset-y-0 left-0 bg-white transition-all duration-150"
                />
                {/* Live Green / Red HP Fill */}
                <div
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%`,
                  }}
                  className={`relative h-full transition-all duration-75 ${
                    hud.hp <= 40 ? 'bg-[#ff2a3a]' : 'bg-[#22c55e]'
                  }`}
                />
              </div>
            </div>

            {/* Bottom-Right: Equipped Ammo Display + Square 4-Slot RIVALS Hotbar */}
            <div className="pointer-events-auto flex flex-col items-center sm:items-end gap-1.5">
              {/* Equipped Weapon Ammo + Next Weapon Cycle */}
              <div className="flex items-center gap-2.5 px-3 py-1 rounded-lg bg-black/80 border border-white/20">
                <span className="font-display font-extrabold text-xs sm:text-sm text-white">
                  {activeWeapon.name}
                </span>
                <span className="font-mono-num text-sm sm:text-base font-extrabold text-amber-300">
                  {activeSlotState?.reloading
                    ? 'RELOAD...'
                    : activeWeapon.magSize === -1
                    ? '∞'
                    : activeWeapon.magSize > 0
                    ? `${activeSlotState?.ammo ?? 0}/${activeWeapon.magSize}`
                    : 'MELEE'}
                </span>
                {hud.mode !== 'gungame' && (
                  <button
                    type="button"
                    onClick={handleQuickCycleWeapon}
                    className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[10px] font-extrabold text-white cursor-pointer"
                    title="Cycle Weapon in Slot [N]"
                  >
                    ⟳ [N]
                  </button>
                )}
              </div>

              {/* 4 Square RIVALS Weapon Tiles */}
              {hud.mode !== 'gungame' ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {(['primary', 'secondary', 'melee', 'utility'] as WeaponSlot[]).map(
                    (slot, index) => {
                      const st = hud.slotStates[slot];
                      const isSelected = hud.activeSlot === slot;
                      const wSkin = cosmetics.perWeaponSkin[st.weapon.id] ?? 'default';
                      const quickKey =
                        slot === 'melee' ? '3/F' : slot === 'utility' ? '4/G' : String(index + 1);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            engineRef.current?.selectSlot(slot);
                          }}
                          className={`relative w-18 sm:w-22 h-16 sm:h-18 p-1.5 rounded-xl border-2 flex flex-col justify-between transition cursor-pointer overflow-hidden ${
                            isSelected
                              ? 'bg-[#222630]/95 border-white scale-105 shadow-lg'
                              : 'bg-black/75 border-white/20 opacity-85 hover:opacity-100'
                          }`}
                        >
                          {st.reloading && (
                            <div
                              style={{ width: `${st.reloadProgress * 100}%` }}
                              className="absolute bottom-0 left-0 h-1 bg-amber-400"
                            />
                          )}
                          <div className="flex items-center justify-between w-full text-[9px] font-extrabold">
                            <span className="px-1 rounded bg-white/15 text-white">
                              {quickKey}
                            </span>
                            <span className="font-mono-num text-zinc-200">
                              {st.magSize === -1 ? '∞' : st.magSize > 0 ? st.ammo : ''}
                            </span>
                          </div>
                          <div className="w-full h-8 flex items-center justify-center">
                            <WeaponIllustration
                              weapon={st.weapon}
                              namedSkinId={wSkin}
                              wrapId={cosmetics.wrapId}
                            />
                          </div>
                          <div className="text-[9px] sm:text-[10px] font-extrabold text-white truncate w-full text-center">
                            {st.weapon.name}
                          </div>
                        </button>
                      );
                    }
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-3 px-4 py-1.5 rounded-xl bg-black/85 border-2 border-white">
                  <div className="w-16 h-9">
                    <WeaponIllustration
                      weapon={activeWeapon}
                      namedSkinId={cosmetics.perWeaponSkin[activeWeapon.id] ?? 'default'}
                      wrapId={cosmetics.wrapId}
                    />
                  </div>
                  <div className="text-left">
                    <div className="text-[10px] uppercase font-extrabold text-amber-300">
                      GUN GAME {hud.gunGameIndex + 1}/{hud.gunGameTotal}
                    </div>
                    <div className="font-extrabold text-sm text-white">
                      {activeWeapon.name}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ================= AUTHENTIC ROBLOX RIVALS LOBBY / DUEL PAD OVERLAY ================= */}
      {(!hud || hud.status === 'lobby') && (
        <div className="fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-6 pointer-events-none">
          {/* Top Bar: Clean Roblox Topbar Buttons + Center RIVALS Title + Right Keys/Best */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2">
              <button
                onClick={openArmory}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl rivals-panel hover:border-white text-xs sm:text-sm font-extrabold text-white transition cursor-pointer"
              >
                <Swords className="w-4 h-4 text-amber-400" />
                <span>Weapons & Skins (53)</span>
              </button>

              <button
                onClick={() => setControlsHelpOpen((v) => !v)}
                className="px-3 py-2 rounded-xl rivals-panel hover:border-white text-xs sm:text-sm font-extrabold text-zinc-200 transition cursor-pointer"
              >
                Controls
              </button>

              <button
                onClick={toggleTouchControls}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                  touchUiEnabled
                    ? 'bg-emerald-500 border-white text-zinc-950'
                    : 'rivals-panel text-zinc-200 hover:border-white'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Touch: {touchUiEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {/* Iconic Bold RIVALS Logo */}
            <div className="flex flex-col items-center">
              <div className="px-5 py-1.5 rounded-2xl bg-[#14161a]/90 border-2 border-white/20 shadow-xl">
                <h1 className="font-rivals text-3xl sm:text-4xl font-bold tracking-wider text-white rivals-stroke">
                  VOLT DUEL
                </h1>
              </div>
            </div>

            {/* Right Currencies & Best Score */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl rivals-panel text-xs sm:text-sm font-extrabold text-amber-300">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>{hud?.keysEarned ?? 250}</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl rivals-panel text-xs sm:text-sm font-extrabold text-white">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>{(hud?.highScore ?? 0).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Optional Controls Popup Card */}
          {controlsHelpOpen && (
            <div className="pointer-events-auto mx-auto max-w-xl w-full p-4 rounded-2xl rivals-panel text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-rivals text-base font-bold text-white">
                  VOLT DUEL CONTROLS & MOVEMENT
                </span>
                <button
                  onClick={() => setControlsHelpOpen(false)}
                  className="px-2 py-0.5 rounded bg-white text-zinc-950 font-extrabold cursor-pointer"
                >
                  OK
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-zinc-200">
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 space-y-1">
                  <div className="font-extrabold text-amber-300">PC / Keyboard</div>
                  <div><b>WASD</b> Smooth Strafe + Auto-Sprint</div>
                  <div><b>Shift/C + Space</b> Slide-Jump / Bunny-Hop</div>
                  <div><b>Shift into wall</b> Wall Slide • <b>Ramp</b> Glide</div>
                  <div><b>Grenade LMB</b> Hold to Cook • <b>RMB</b> Quick 0.5s</div>
                  <div><b>Fists/Bow/Daggers</b> Swap mid-air Triple Jump</div>
                  <div><b>F</b> Quick Melee • <b>G</b> Quick Utility • <b>B</b> Locker</div>
                </div>
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 space-y-1">
                  <div className="font-extrabold text-emerald-300">Mobile / Touch</div>
                  <div><b>Left Stick</b> 360° Sprint</div>
                  <div><b>Right Drag</b> Aim Camera</div>
                  <div><b>SHOOT / SKILL / MELEE / UTIL</b> Buttons</div>
                  <div><b>SLIDE → JUMP</b> Slide-Jump Hop!</div>
                  <div><b>AutoShoot</b> Toggleable in top-left bar</div>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Duel Queue Pads + Equipped 4-Slot Loadout Bar (Authentic RIVALS Lobby Bottom UI!) */}
          <div className="pointer-events-auto max-w-3xl w-full mx-auto flex flex-col items-center gap-3">
            {/* Duel Queue Pad Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full">
              <button
                onClick={() => setBossPanelOpen(true)}
                className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#dc2626] hover:bg-[#ef4444] border-2 border-white text-white font-rivals font-bold text-lg shadow-xl transition transform hover:scale-[1.02] cursor-pointer"
              >
                <span>👑 BOSSES & TOWER</span>
              </button>

              <button
                onClick={() => setMpOpen(true)}
                className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#0ea5e9] hover:bg-[#38bdf8] border-2 border-white text-zinc-950 font-rivals font-bold text-lg shadow-xl transition transform hover:scale-[1.02] cursor-pointer"
              >
                <span>CHƠI ONLINE</span>
              </button>

              <button
                onClick={() => engineRef.current?.startNewGame('campaign', 1)}
                className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#22c55e] hover:bg-[#4ade80] border-2 border-white text-zinc-950 font-rivals font-bold text-lg shadow-xl transition transform hover:scale-[1.02] cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>PLAY DUELS (LVL 1→∞)</span>
              </button>

              <button
                onClick={() => engineRef.current?.startNewGame('gungame', 1)}
                className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#3b82f6] hover:bg-[#60a5fa] border-2 border-white/80 text-white font-rivals font-bold text-base sm:text-lg shadow-xl transition transform hover:scale-[1.02] cursor-pointer"
              >
                <Swords className="w-5 h-5" />
                <span>GUN GAME (22 GUNS)</span>
              </button>

              <button
                onClick={() => engineRef.current?.startNewGame('range', 1)}
                className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#f59e0b] hover:bg-[#fbbf24] border-2 border-white/80 text-zinc-950 font-rivals font-bold text-base sm:text-lg shadow-xl transition transform hover:scale-[1.02] cursor-pointer"
              >
                <Target className="w-5 h-5" />
                <span>SHOOTING RANGE</span>
              </button>
            </div>

            {/* Bottom 4-Slot Loadout Bar (Click any slot to customize Weapon, Skin, Wrap, Charm & Finisher!) */}
            <div className="w-full p-2.5 rounded-2xl rivals-panel">
              <div className="flex items-center justify-between px-1 mb-1.5 text-[11px] font-extrabold text-zinc-300">
                <span>EQUIPPED LOADOUT — CLICK ANY SLOT TO CHANGE WEAPON, SKIN, WRAP & CHARM</span>
                <span className="hidden sm:inline text-amber-300">
                  SHIFT+SPACE = SLIDE-JUMP • F = QUICK MELEE • G = QUICK UTIL
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['primary', 'secondary', 'melee', 'utility'] as WeaponSlot[]).map(
                  (slot, idx) => {
                    const w = WEAPONS_BY_ID[loadout[slot]] ?? ALL_WEAPONS[0];
                    const wSkin = cosmetics.perWeaponSkin[w.id] ?? 'default';
                    return (
                      <button
                        key={slot}
                        onClick={openArmory}
                        className="group p-2 rounded-xl bg-[#1c1f26] hover:bg-[#262a34] border-2 border-white/15 hover:border-white text-left transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-[10px] font-extrabold text-zinc-400">
                          <span className="uppercase">[{idx + 1}] {slot}</span>
                        </div>
                        <div className="h-11 sm:h-13 my-0.5 group-hover:scale-105 transition-transform">
                          <WeaponIllustration
                            weapon={w}
                            namedSkinId={wSkin}
                            wrapId={cosmetics.wrapId}
                          />
                        </div>
                        <div className="font-display font-extrabold text-xs sm:text-sm text-white truncate">
                          {w.name}
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= ROUND / LEVEL VICTORY MODAL ================= */}
      {hud?.status === 'level_clear' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#14161a] border-2 border-emerald-400 p-6 text-center shadow-2xl space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-extrabold">
              <Trophy className="w-4 h-4" /> ROUND WON!
            </div>

            <h2 className="font-rivals text-3xl sm:text-4xl font-bold text-white rivals-stroke">
              {hud.mode === 'tower'
                ? `FLOOR ${hud.level} CLEARED!`
                : hud.mode === 'bossrush'
                ? `BOSS #${hud.level} DEFEATED!`
                : `LEVEL ${hud.level} CLEARED`}
            </h2>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-[#1c1f26] border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase font-extrabold">Score</div>
                <div className="font-mono-num text-lg font-extrabold text-amber-300">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1c1f26] border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase font-extrabold">Elims</div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  {hud.kills}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1c1f26] border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase font-extrabold">Crits</div>
                <div className="font-mono-num text-lg font-extrabold text-amber-300">
                  {hud.headshots}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={openArmory}
                className="flex-1 py-3 px-4 rounded-xl bg-[#222630] hover:bg-[#2c313d] border border-white/20 font-extrabold text-xs sm:text-sm text-white cursor-pointer"
              >
                CHANGE LOADOUT
              </button>
              <button
                onClick={() => engineRef.current?.startLevel(hud.level + 1)}
                className="flex-1 py-3 px-4 rounded-xl bg-[#22c55e] hover:bg-[#4ade80] font-rivals font-bold text-base text-zinc-950 flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>ROUND {hud.level + 1}</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PAUSE MODAL ================= */}
      {hud?.status === 'paused' && !armoryOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#14161a] border-2 border-white/20 p-6 text-center space-y-3 shadow-2xl">
            <h2 className="font-rivals text-2xl font-bold text-white">PAUSED</h2>
            <p className="text-xs font-bold text-zinc-400">
              {hud.mapName} • Score: {hud.score.toLocaleString()}
            </p>
            <div className="space-y-2 pt-1">
              <button
                onClick={() => engineRef.current?.setPaused(false)}
                className="w-full py-3 rounded-xl bg-[#22c55e] hover:bg-[#4ade80] text-zinc-950 font-rivals font-bold text-base cursor-pointer"
              >
                RESUME
              </button>
              <button
                onClick={openArmory}
                className="w-full py-2.5 rounded-xl bg-[#222630] hover:bg-[#2c313d] border border-white/15 text-white font-extrabold text-xs cursor-pointer"
              >
                WEAPONS & SKINS (53)
              </button>
              <button
                onClick={() => engineRef.current?.returnToLobby()}
                className="w-full py-2.5 rounded-xl bg-[#1c1f26] hover:bg-red-600/80 text-zinc-200 hover:text-white font-extrabold text-xs cursor-pointer"
              >
                LEAVE TO LOBBY
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= DEFEAT / RETRY MODAL ================= */}
      {hud?.status === 'game_over' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#14161a] border-2 border-[#ff2a3a] p-6 text-center shadow-2xl space-y-4">
            <div className="inline-block px-3 py-1 rounded-lg bg-[#ff2a3a] text-white text-xs font-extrabold">
              DEFEAT • ROUND {hud.level}
            </div>
            <h2 className="font-rivals text-3xl font-bold text-white rivals-stroke">
              ELIMINATED!
            </h2>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-[#1c1f26] border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase font-extrabold">Score</div>
                <div className="font-mono-num text-lg font-extrabold text-amber-300">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1c1f26] border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase font-extrabold">Best</div>
                <div className="font-mono-num text-lg font-extrabold text-emerald-400">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1c1f26] border border-white/10">
                <div className="text-[10px] text-zinc-400 uppercase font-extrabold">Round</div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  {hud.level}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={openArmory}
                className="flex-1 py-3 px-3 rounded-xl bg-[#222630] hover:bg-[#2c313d] border border-white/20 font-extrabold text-xs text-white cursor-pointer"
              >
                COUNTER-PICK GUNS
              </button>
              <button
                onClick={() => engineRef.current?.retryCurrentLevel()}
                className="flex-1 py-3 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 font-rivals font-bold text-sm text-zinc-950 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>REMATCH ROUND {hud.level}</span>
              </button>
            </div>

            <button
              onClick={() => engineRef.current?.returnToLobby()}
              className="w-full py-2 rounded-xl bg-[#1c1f26] hover:bg-[#262a34] text-zinc-300 text-xs font-extrabold cursor-pointer"
            >
              Return to Lobby
            </button>
          </div>
        </div>
      )}

      <BossTowerPanel
        open={bossPanelOpen}
        mode={null}
        selectedBossMap={selectedBossMap}
        onSelectBossMap={setSelectedBossMap}
        onClose={() => setBossPanelOpen(false)}
        onStart={(mode) => {
          setBossPanelOpen(false);
          if (mode === 'bossrush') {
            engineRef.current?.setBossRushMap(selectedBossMap);
          }
          engineRef.current?.startNewGame(mode, 1);
        }}
      />

      <MultiplayerPanel
        open={mpOpen}
        onClose={() => setMpOpen(false)}
        room={mpRoom}
        status={mpStatus}
        onCreate={(name) => mpConnect(name, makeRoomCode(), true)}
        onJoin={(name, code) => mpConnect(name, code, false)}
        onStart={mpStart}
        onLeave={mpLeave}
      />

      {/* ================= WEAPONS, SKINS, WRAPS, CHARMS & FINISHERS LOCKER ================= */}
      <ArmoryModal
        isOpen={armoryOpen}
        onClose={closeArmory}
        loadout={loadout}
        cosmetics={cosmetics}
        keysEarned={hud?.keysEarned ?? 250}
        onChangeLoadoutAndCosmetics={handleLoadoutAndCosmeticsChange}
      />
    </div>
  );
}
