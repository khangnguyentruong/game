import React, { useState } from 'react';
import { Copy, Globe, LogIn, Play, Plus, Users, X } from 'lucide-react';

export const MP_MAPS = [
  { id: 'arena', name: 'Arena' },
  { id: 'construction', name: 'Construction' },
  { id: 'crossroads', name: 'Crossroads' },
  { id: 'splash', name: 'Splash' },
  { id: 'dockyard', name: 'Dockyard' },
  { id: 'skyrise', name: 'Skyrise' },
  { id: 'neon_lab', name: 'Neon Lab' },
  { id: 'onyx', name: 'Onyx' },
  { id: 'boxing_ring', name: 'Boxing Ring' },
  { id: 'bone_graveyard', name: 'Bone Graveyard' },
];

interface MultiplayerPanelProps {
  open: boolean;
  onClose: () => void;
  room: { code: string; isHost: boolean; peers: number } | null;
  status: string;
  onCreate: (name: string) => void;
  onJoin: (name: string, code: string) => void;
  onStart: (mapId: string) => void;
  onLeave: () => void;
}

export const MultiplayerPanel: React.FC<MultiplayerPanelProps> = ({
  open,
  onClose,
  room,
  status,
  onCreate,
  onJoin,
  onStart,
  onLeave,
}) => {
  const [name, setName] = useState(() => localStorage.getItem('volt_name') || 'Player');
  const [code, setCode] = useState('');
  const [mapId, setMapId] = useState('arena');

  if (!open) return null;

  const saveName = (v: string) => {
    setName(v);
    try {
      localStorage.setItem('volt_name', v);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#14161a] border-2 border-white/15 p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-sky-400" />
            <h2 className="font-display text-xl font-extrabold text-white">Chơi Online (P2P)</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!room && (
          <>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-zinc-400">Tên của bạn</span>
              <input
                value={name}
                onChange={(e) => saveName(e.target.value.slice(0, 14))}
                className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/20 text-white font-bold outline-none focus:border-sky-400"
              />
            </label>

            <button
              onClick={() => onCreate(name)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-extrabold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tạo phòng mới (làm host)
            </button>

            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 5))}
                placeholder="MÃ PHÒNG (5 ký tự)"
                className="flex-1 px-3 py-2 rounded-lg bg-black/60 border border-white/20 text-white font-mono font-bold tracking-widest outline-none focus:border-emerald-400"
              />
              <button
                disabled={code.length < 5}
                onClick={() => onJoin(name, code)}
                className="flex items-center gap-1.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 font-extrabold cursor-pointer"
              >
                <LogIn className="w-4 h-4" /> Vào
              </button>
            </div>
          </>
        )}

        {room && (
          <>
            <div className="flex items-center justify-between p-3 rounded-xl bg-black/50 border border-white/10">
              <div>
                <div className="text-[10px] font-extrabold text-zinc-400 uppercase">Mã phòng</div>
                <div className="font-mono text-2xl font-extrabold tracking-[0.3em] text-white">{room.code}</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <button
                  onClick={() => navigator.clipboard?.writeText(room.code)}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
                <span className="flex items-center gap-1 text-xs font-bold text-emerald-300">
                  <Users className="w-3.5 h-3.5" /> {room.peers} người
                </span>
              </div>
            </div>

            {room.isHost ? (
              <div className="space-y-2">
                <div className="text-xs font-bold text-zinc-400">Chọn map và bắt đầu:</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MP_MAPS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setMapId(m.id)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-extrabold border-2 cursor-pointer ${
                        mapId === m.id ? 'bg-white text-zinc-950 border-white' : 'bg-[#1c1f26] text-zinc-300 border-white/10'
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => onStart(mapId)}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" /> BẮT ĐẦU TRẬN
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-black/40 text-xs font-bold text-zinc-300">
                Đang chờ chủ phòng chọn map và bắt đầu...
              </div>
            )}

            <button
              onClick={onLeave}
              className="w-full py-2 rounded-xl bg-[#1c1f26] hover:bg-red-600/80 text-zinc-200 text-xs font-extrabold cursor-pointer"
            >
              Rời phòng
            </button>
          </>
        )}

        {status && <div className="text-xs font-bold text-amber-300">{status}</div>}
        <p className="text-[10px] text-zinc-500">
          Kết nối trực tiếp giữa các trình duyệt (WebRTC/PeerJS). Host chuyển tiếp dữ liệu cho mọi người.
        </p>
      </div>
    </div>
  );
};
