import React, { useRef, useState } from 'react';
import { ArrowUp, Bomb, Crosshair, RotateCw, Swords, Wind } from 'lucide-react';

interface TouchControlsOverlayProps {
  visible: boolean;
  onMove: (nx: number, ny: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFireChange: (down: boolean) => void;
  onAltChange: (down: boolean) => void;
  onQuickMelee: () => void;
  onQuickUtility: () => void;
  onJump: () => void;
  onSlide: () => void;
  onReload: () => void;
  abilityHint: string;
}

export const TouchControlsOverlay: React.FC<TouchControlsOverlayProps> = ({
  visible,
  onMove,
  onLookDelta,
  onFireChange,
  onAltChange,
  onQuickMelee,
  onQuickUtility,
  onJump,
  onSlide,
  onReload,
  abilityHint,
}) => {
  const joyRef = useRef<HTMLDivElement>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const firePointerId = useRef<number | null>(null);
  const fireLast = useRef({ x: 0, y: 0 });
  const [firing, setFiring] = useState(false);
  const [altActive, setAltActive] = useState(false);

  if (!visible) return null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const handleJoyDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    joyPointerId.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx * 2.1, dy * 2.0);
  };

  const handleLookUp = (e: React.PointerEvent) => {
    if (lookPointerId.current === e.pointerId) {
      lookPointerId.current = null;
    }
  };

  const handleFireDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    firePointerId.current = e.pointerId;
    fireLast.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setFiring(true);
    onFireChange(true);
  };

  const handleFireMove = (e: React.PointerEvent) => {
    if (firePointerId.current !== e.pointerId) return;
    const dx = e.clientX - fireLast.current.x;
    const dy = e.clientY - fireLast.current.y;
    fireLast.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx * 1.8, dy * 1.7);
  };

  const handleFireUp = (e: React.PointerEvent) => {
    if (firePointerId.current !== e.pointerId) return;
    firePointerId.current = null;
    setFiring(false);
    onFireChange(false);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none game-touch-layer">
      {/* Right-half Touch Free-Look Zone */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="pointer-events-auto absolute top-16 right-0 bottom-28 w-[58%] game-touch-layer"
      />

      {/* Roblox Mobile Thumbstick (Clean White/Charcoal Ring) */}
      <div
        ref={joyRef}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="pointer-events-auto absolute bottom-24 left-5 sm:left-8 w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-black/45 border-2 border-white/35 flex items-center justify-center game-touch-layer"
      >
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="absolute w-14 h-14 rounded-full bg-white/85 border-2 border-black/40 shadow-md pointer-events-none"
        />
      </div>

      {/* Right Roblox RIVALS Mobile Action Cluster */}
      <div className="pointer-events-none absolute bottom-24 right-4 sm:right-7 w-60 h-52">
        {/* Primary FIRE Button */}
        <button
          type="button"
          onPointerDown={handleFireDown}
          onPointerMove={handleFireMove}
          onPointerUp={handleFireUp}
          onPointerCancel={handleFireUp}
          className={`pointer-events-auto absolute bottom-2 right-2 w-20 h-20 sm:w-22 sm:h-22 rounded-full border-2 flex flex-col items-center justify-center transition-transform game-touch-layer ${
            firing
              ? 'scale-95 bg-white text-zinc-950 border-white'
              : 'bg-black/65 border-white/60 text-white'
          }`}
        >
          <div className="w-6 h-6 rounded-full border-2 border-current flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-current" />
          </div>
          <span className="text-[10px] font-extrabold mt-0.5">SHOOT</span>
        </button>

        {/* AIM / WEAPON SKILL Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            setAltActive(true);
            onAltChange(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setAltActive(false);
            onAltChange(false);
          }}
          onPointerCancel={() => {
            setAltActive(false);
            onAltChange(false);
          }}
          className={`pointer-events-auto absolute bottom-3 right-26 w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center game-touch-layer ${
            altActive
              ? 'scale-95 bg-amber-400 border-white text-zinc-950'
              : 'bg-black/65 border-white/45 text-white'
          }`}
          title={abilityHint}
        >
          <Crosshair className="w-5 h-5" />
          <span className="text-[9px] font-extrabold uppercase">SKILL</span>
        </button>

        {/* JUMP Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          className="pointer-events-auto absolute top-0 right-2 w-14 h-14 rounded-full bg-black/65 active:scale-95 border-2 border-white/50 text-white flex flex-col items-center justify-center game-touch-layer"
        >
          <ArrowUp className="w-5 h-5" />
          <span className="text-[9px] font-extrabold">JUMP</span>
        </button>

        {/* SLIDE Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onSlide();
          }}
          className="pointer-events-auto absolute top-2 right-19 w-14 h-14 rounded-full bg-black/65 active:scale-95 border-2 border-white/45 text-white flex flex-col items-center justify-center game-touch-layer"
        >
          <Wind className="w-4 h-4" />
          <span className="text-[9px] font-extrabold">SLIDE</span>
        </button>

        {/* Quick Melee [F] Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onQuickMelee();
          }}
          className="pointer-events-auto absolute top-14 right-36 w-13 h-13 rounded-full bg-black/65 active:scale-95 border-2 border-rose-400/70 text-rose-200 flex flex-col items-center justify-center game-touch-layer"
        >
          <Swords className="w-4 h-4" />
          <span className="text-[8px] font-extrabold">MELEE</span>
        </button>

        {/* Quick Utility [G] Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onQuickUtility();
          }}
          className="pointer-events-auto absolute bottom-3 right-44 w-13 h-13 rounded-full bg-black/65 active:scale-95 border-2 border-sky-400/70 text-sky-200 flex flex-col items-center justify-center game-touch-layer"
        >
          <Bomb className="w-4 h-4" />
          <span className="text-[8px] font-extrabold">UTIL</span>
        </button>

        {/* Reload Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onReload();
          }}
          className="pointer-events-auto absolute top-0 right-36 w-11 h-11 rounded-full bg-black/65 active:scale-95 border border-white/35 text-zinc-200 flex flex-col items-center justify-center game-touch-layer"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span className="text-[8px] font-bold">RLD</span>
        </button>
      </div>
    </div>
  );
};
