import React, { useState } from 'react';
import { BOSS_PROFILES } from '../game/BossConfig';
import { ShieldAlert, Skull, Swords, X } from 'lucide-react';

interface BossTowerPanelProps {
  open: boolean;
  mode: 'bossrush' | 'tower' | null;
  selectedBossMap: string;
  onClose: () => void;
  onSelectBossMap: (mapId: string) => void;
  onStart: (mode: 'bossrush' | 'tower') => void;
}

const BOSS_MAP_OPTIONS = [
  { id: 'auto', name: 'Từng Boss một Map' },
  { id: 'boxing_ring', name: 'Boxing Ring' },
  { id: 'bone_graveyard', name: 'Bone Graveyard' },
  { id: 'construction', name: 'Construction' },
  { id: 'skyrise', name: 'Skyrise' },
  { id: 'onyx', name: 'Onyx' },
];

export const BossTowerPanel: React.FC<BossTowerPanelProps> = ({
  open,
  mode,
  selectedBossMap,
  onClose,
  onSelectBossMap,
  onStart,
}) => {
  const [tab, setTab] = useState<'bossrush' | 'tower'>(mode ?? 'bossrush');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto armory-scroll rounded-2xl bg-[#14161a] border-2 border-white/20 p-4 sm:p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-rivals text-2xl font-bold text-white">BOSSES & ZOMBIE TOWER</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/50">
          <button
            onClick={() => setTab('bossrush')}
            className={`py-2 rounded-lg font-extrabold text-xs sm:text-sm cursor-pointer ${
              tab === 'bossrush' ? 'bg-red-500 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            👑 5 BOSSES DUEL
          </button>
          <button
            onClick={() => setTab('tower')}
            className={`py-2 rounded-lg font-extrabold text-xs sm:text-sm cursor-pointer ${
              tab === 'tower' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            🧟 ZOMBIE TOWER
          </button>
        </div>

        {tab === 'bossrush' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BOSS_PROFILES.map((b, idx) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl bg-[#1c1f26] border border-red-500/35 flex items-start gap-2.5"
                >
                  <div className="w-9 h-9 shrink-0 rounded-lg bg-red-500/20 border border-red-400/40 flex items-center justify-center font-rivals font-bold text-red-300">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="font-rivals font-bold text-sm text-white">{b.name}</div>
                    <div className="text-[10px] font-extrabold text-amber-300 uppercase">{b.title}</div>
                    <p className="text-[10px] text-zinc-400 mt-0.5 leading-snug">{b.description}</p>
                  </div>
                </div>
              ))}
            </div>
            <div>
              <div className="text-[11px] font-extrabold text-zinc-400 mb-1.5">Arena để đấu Boss:</div>
              <div className="flex flex-wrap gap-1.5">
                {BOSS_MAP_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onSelectBossMap(m.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      selectedBossMap === m.id
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-[#1c1f26] text-zinc-300 border-white/15'
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => onStart('bossrush')}
              className="w-full py-3 rounded-xl bg-red-500 hover:bg-red-400 text-white font-rivals font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Swords className="w-5 h-5" /> ĐẤU 5 BOSS LIÊN TIẾP
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-100 space-y-1">
              <div className="flex items-center gap-1.5 font-rivals font-bold text-sm text-emerald-300">
                <Skull className="w-4 h-4" /> ZOMBIE TOWER • VÔ HẠN TẦNG
              </div>
              <p>
                Mỗi tầng có <b>18 → 80+ Zombie</b> (Shambler, Runner, Bone Archer, Plague Spitter, Riot Zombie, Skeleton Guard). Mọi tầng chẵn sẽ triệu hồi <b>BOSS riêng</b> (The Combie, Skeleton King, Iron Juggernaut, Blade Phantom, Void Warden).
              </p>
              <p className="text-amber-300">
                💡 Hạ 3 Zombie sẽ rơi Loot hồi <b>+40 HP</b> hoặc <b>Refill đạn</b> — nhặt ngay để sinh tồn và mở khóa Skin/Wrap mới!
              </p>
            </div>
            <button
              onClick={() => onStart('tower')}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-rivals font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldAlert className="w-5 h-5" /> VÀO ZOMBIE TOWER (TẦNG 1)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
