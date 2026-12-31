import React, { useMemo, useState } from 'react';
import {
  ALL_WEAPONS,
  CosmeticsState,
  RARITY_STYLES,
  RIVALS_CHARMS,
  RIVALS_FINISHERS,
  RIVALS_WRAPS,
  WEAPONS_BY_ID,
  WeaponDef,
  WeaponRarity,
  WeaponSlot,
  getSkinsForWeapon,
} from '../data/weapons';
import { WeaponIllustration } from './WeaponIllustration';
import { WeaponPreview3D } from './WeaponPreview3D';
import { Check, Dices, KeyRound, X } from 'lucide-react';

interface ArmoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  loadout: Record<WeaponSlot, string>;
  cosmetics: CosmeticsState;
  keysEarned: number;
  onChangeLoadoutAndCosmetics: (
    nextLoadout: Record<WeaponSlot, string>,
    nextCosmetics: CosmeticsState
  ) => void;
}

const SLOT_TABS: { id: WeaponSlot | 'all'; label: string; count: number }[] = [
  { id: 'primary', label: 'PRIMARY', count: ALL_WEAPONS.filter((w) => w.slot === 'primary').length },
  { id: 'secondary', label: 'SECONDARY', count: ALL_WEAPONS.filter((w) => w.slot === 'secondary').length },
  { id: 'melee', label: 'MELEE', count: ALL_WEAPONS.filter((w) => w.slot === 'melee').length },
  { id: 'utility', label: 'UTILITY', count: ALL_WEAPONS.filter((w) => w.slot === 'utility').length },
  { id: 'all', label: 'ALL (53)', count: ALL_WEAPONS.length },
];

type InspectorSubTab = 'overview' | 'skins' | 'wraps' | 'charms' | 'finishers';

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  isOpen,
  onClose,
  loadout,
  cosmetics,
  keysEarned,
  onChangeLoadoutAndCosmetics,
}) => {
  const [selectedTab, setSelectedTab] = useState<WeaponSlot | 'all'>('primary');
  const [rarityFilter, setRarityFilter] = useState<WeaponRarity | 'all'>('all');
  const [inspectedId, setInspectedId] = useState<string>(loadout.primary);
  const [subTab, setSubTab] = useState<InspectorSubTab>('skins');

  const filteredWeapons = useMemo(() => {
    return ALL_WEAPONS.filter((w) => {
      if (selectedTab !== 'all' && w.slot !== selectedTab) return false;
      if (rarityFilter !== 'all' && w.rarity !== rarityFilter) return false;
      return true;
    });
  }, [selectedTab, rarityFilter]);

  if (!isOpen) return null;

  const inspectedWeapon: WeaponDef = WEAPONS_BY_ID[inspectedId] ?? ALL_WEAPONS[0];
  const rarityStyle = RARITY_STYLES[inspectedWeapon.rarity];
  const isEquipped = loadout[inspectedWeapon.slot] === inspectedWeapon.id;
  const availableSkins = getSkinsForWeapon(inspectedWeapon);
  const activeSkinId = cosmetics.perWeaponSkin[inspectedWeapon.id] ?? 'default';

  const handleSelectWeapon = (w: WeaponDef) => {
    setInspectedId(w.id);
    onChangeLoadoutAndCosmetics({ ...loadout, [w.slot]: w.id }, cosmetics);
  };

  const handleSelectNamedSkin = (skinId: string) => {
    const nextCosmetics: CosmeticsState = {
      ...cosmetics,
      perWeaponSkin: {
        ...cosmetics.perWeaponSkin,
        [inspectedWeapon.id]: skinId,
      },
    };
    onChangeLoadoutAndCosmetics(loadout, nextCosmetics);
  };

  const handleRandomizeAll = () => {
    const pickSlot = (slot: WeaponSlot) => {
      const pool = ALL_WEAPONS.filter((w) => w.slot === slot);
      return pool[Math.floor(Math.random() * pool.length)].id;
    };
    const nextLoadout: Record<WeaponSlot, string> = {
      primary: pickSlot('primary'),
      secondary: pickSlot('secondary'),
      melee: pickSlot('melee'),
      utility: pickSlot('utility'),
    };
    const nextWrap = RIVALS_WRAPS[Math.floor(Math.random() * RIVALS_WRAPS.length)].id;
    const nextCharm = RIVALS_CHARMS[Math.floor(Math.random() * RIVALS_CHARMS.length)].id;
    const nextFinisher =
      RIVALS_FINISHERS[Math.floor(Math.random() * RIVALS_FINISHERS.length)].id;

    const nextSkins = { ...cosmetics.perWeaponSkin };
    (['primary', 'secondary', 'melee', 'utility'] as WeaponSlot[]).forEach((s) => {
      const w = WEAPONS_BY_ID[nextLoadout[s]];
      if (w) {
        const sks = getSkinsForWeapon(w);
        nextSkins[w.id] = sks[Math.floor(Math.random() * sks.length)].id;
      }
    });

    setInspectedId(nextLoadout[selectedTab === 'all' ? 'primary' : selectedTab]);
    onChangeLoadoutAndCosmetics(nextLoadout, {
      perWeaponSkin: nextSkins,
      wrapId: nextWrap,
      charmId: nextCharm,
      finisherId: nextFinisher,
    });
  };

  const handleTabClick = (tab: WeaponSlot | 'all') => {
    setSelectedTab(tab);
    if (tab !== 'all') {
      setInspectedId(loadout[tab]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
      <div className="relative flex flex-col w-full max-w-6xl h-[94vh] sm:h-[90vh] rounded-2xl bg-[#14161a] border-2 border-white/15 shadow-2xl overflow-hidden">
        {/* Authentic Roblox RIVALS Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#0e1013] border-b border-white/10">
          <div className="flex items-center gap-3">
            <h2 className="font-rivals text-xl sm:text-2xl font-bold tracking-wide text-white rivals-stroke">
              WEAPONS
            </h2>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1e2128] border border-amber-400/40 text-amber-300 text-xs font-extrabold">
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>{keysEarned} KEYS</span>
            </div>
            <span className="hidden sm:inline px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold">
              ALL 53 WEAPONS & SKINS UNLOCKED
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRandomizeAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2d323d] border border-white/20 text-white text-xs font-bold transition cursor-pointer"
            >
              <Dices className="w-4 h-4 text-amber-400" />
              <span>Randomize</span>
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs sm:text-sm font-extrabold transition cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>CLOSE</span>
            </button>
          </div>
        </div>

        {/* Equipped 4-Slot Loadout Row */}
        <div className="grid grid-cols-4 gap-2 px-3 sm:px-4 py-2.5 bg-[#101216] border-b border-white/10">
          {(['primary', 'secondary', 'melee', 'utility'] as WeaponSlot[]).map((slot, idx) => {
            const w = WEAPONS_BY_ID[loadout[slot]] ?? ALL_WEAPONS[0];
            const wSkin = cosmetics.perWeaponSkin[w.id] ?? 'default';
            const active = selectedTab === slot;
            return (
              <button
                key={slot}
                onClick={() => handleTabClick(slot)}
                className={`flex items-center gap-2 p-1.5 sm:p-2 rounded-xl border-2 text-left transition cursor-pointer ${
                  active
                    ? 'bg-[#222630] border-white'
                    : 'bg-[#171a20] border-white/10 hover:border-white/35'
                }`}
              >
                <div className="w-12 sm:w-16 h-8 sm:h-10 shrink-0">
                  <WeaponIllustration
                    weapon={w}
                    namedSkinId={wSkin}
                    wrapId={cosmetics.wrapId}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] uppercase font-extrabold text-zinc-400">
                    [{idx + 1}] {slot}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-white truncate">{w.name}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Slot Tabs & Rarity Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#14161a] border-b border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {SLOT_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => handleTabClick(t.id)}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  selectedTab === t.id
                    ? 'bg-white text-zinc-950'
                    : 'bg-[#20242c] text-zinc-300 hover:bg-[#2a2f3a]'
                }`}
              >
                {t.label} <span className="opacity-65">({t.count})</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            {(['all', 'starter', 'standard', 'prime', 'contraband'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRarityFilter(r)}
                className={`px-2.5 py-1 rounded-md text-[11px] uppercase font-extrabold transition cursor-pointer ${
                  rarityFilter === r
                    ? 'bg-amber-400 text-zinc-950'
                    : 'bg-[#20242c] text-zinc-400 hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Main Content: Left Weapon Grid + Right RIVALS Cosmetics & Stats Inspector */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Grid */}
          <div className="lg:col-span-7 p-3 sm:p-4 overflow-y-auto armory-scroll">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {filteredWeapons.map((w) => {
                const st = RARITY_STYLES[w.rarity];
                const equipped = loadout[w.slot] === w.id;
                const selected = inspectedWeapon.id === w.id;
                const wSkin = cosmetics.perWeaponSkin[w.id] ?? 'default';
                return (
                  <button
                    key={w.id}
                    onClick={() => handleSelectWeapon(w)}
                    className={`group relative flex flex-col justify-between p-2.5 rounded-xl ${st.bg} border-2 text-left transition cursor-pointer ${
                      selected
                        ? 'border-white scale-[1.01]'
                        : equipped
                        ? 'border-emerald-400'
                        : `${st.border} hover:border-white/60`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${st.badgeBg}`}
                      >
                        {st.label}
                      </span>
                      {equipped && (
                        <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500 text-zinc-950 text-[9px] font-extrabold">
                          <Check className="w-2.5 h-2.5 stroke-[3]" /> ON
                        </span>
                      )}
                    </div>

                    <div className="w-full h-15 my-1 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <WeaponIllustration
                        weapon={w}
                        namedSkinId={wSkin}
                        wrapId={cosmetics.wrapId}
                      />
                    </div>

                    <div>
                      <div className="font-display font-extrabold text-sm text-white leading-tight truncate">
                        {w.name}
                      </div>
                      <div className="flex items-center justify-between mt-0.5 text-[10px] text-zinc-300 font-semibold">
                        <span>DMG {Math.round(w.damage * w.pellets)}</span>
                        <span className="text-zinc-400">
                          {w.magSize === -1 ? '∞ AMMO' : w.keyBadge.split(' ')[0]}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Inspector: 3D Turntable + [Skins | Wraps | Charms | Finishers | Overview] */}
          <div className="lg:col-span-5 flex flex-col justify-between p-3 sm:p-4 bg-[#101216] border-t lg:border-t-0 lg:border-l border-white/10 overflow-y-auto armory-scroll">
            <div className="space-y-3">
              {/* Weapon Title */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${rarityStyle.badgeBg}`}
                    >
                      {rarityStyle.label}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-400">
                      {inspectedWeapon.keyBadge}
                    </span>
                  </div>
                  <h3 className="font-rivals text-2xl font-bold text-white mt-0.5 rivals-stroke-sm">
                    {inspectedWeapon.name}
                  </h3>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                    isEquipped
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {isEquipped ? 'EQUIPPED' : inspectedWeapon.slot.toUpperCase()}
                </span>
              </div>

              {/* 3D Interactive Preview (Shows Named Skin + Wrap + Swinging Charm!) */}
              <div className="relative">
                <WeaponPreview3D
                  weapon={inspectedWeapon}
                  namedSkinId={activeSkinId}
                  wrapId={cosmetics.wrapId}
                  charmId={cosmetics.charmId}
                />
                <div className="pointer-events-none absolute bottom-2 right-2.5 px-2 py-0.5 rounded bg-black/75 text-[10px] font-bold text-zinc-200 border border-white/15">
                  DRAG TO ROTATE 3D
                </div>
              </div>

              {/* Authentic RIVALS Customization Sub-Tabs */}
              <div className="grid grid-cols-5 gap-1 bg-[#181b21] p-1 rounded-xl border border-white/10">
                {(
                  [
                    ['skins', 'SKINS'],
                    ['wraps', 'WRAPS'],
                    ['charms', 'CHARMS'],
                    ['finishers', 'FINISHER'],
                    ['overview', 'STATS'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setSubTab(id)}
                    className={`py-1.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition cursor-pointer ${
                      subTab === id
                        ? 'bg-white text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* SUB-TAB 1: VISUAL 3D SKIN SELECTOR */}
              {subTab === 'skins' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400">
                    <span>3D Skin Variants for <span className="text-white">{inspectedWeapon.name}</span>:</span>
                    <span className="text-emerald-300">{availableSkins.length} Skins</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto armory-scroll pr-1">
                    {availableSkins.map((sk) => {
                      const active = activeSkinId === sk.id;
                      return (
                        <button
                          key={sk.id}
                          onClick={() => handleSelectNamedSkin(sk.id)}
                          className={`flex items-center gap-2 p-2 rounded-xl border-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#232832] border-emerald-400 text-white'
                              : 'bg-[#181b21] border-white/10 text-zinc-300 hover:border-white/40'
                          }`}
                        >
                          <div className="w-16 h-10 shrink-0 flex items-center justify-center rounded-lg bg-black/45">
                            <WeaponIllustration
                              weapon={inspectedWeapon}
                              namedSkinId={sk.id}
                              wrapId="default"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] font-extrabold truncate">{sk.name}</span>
                              {active && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                            </div>
                            <div className="text-[9px] text-amber-300 font-bold truncate">
                              {sk.rarity} • {sk.source}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUB-TAB 2: PROCEDURAL WRAPS */}
              {subTab === 'wraps' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-zinc-400">
                    Universal Wrap Texture (Applies to Equipped Loadout):
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {RIVALS_WRAPS.map((wr) => {
                      const active = cosmetics.wrapId === wr.id;
                      return (
                        <button
                          key={wr.id}
                          onClick={() =>
                            onChangeLoadoutAndCosmetics(loadout, {
                              ...cosmetics,
                              wrapId: wr.id,
                            })
                          }
                          className={`flex items-center gap-2.5 p-2 rounded-xl border-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#232832] border-emerald-400 text-white'
                              : 'bg-[#181b21] border-white/10 text-zinc-300 hover:border-white/35'
                          }`}
                        >
                          <span
                            style={{
                              background: `linear-gradient(135deg, ${wr.primaryHex}, ${wr.secondaryHex}, ${wr.accentHex})`,
                            }}
                            className="w-7 h-7 rounded-lg border border-white/30 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate">{wr.name}</div>
                            <div className="text-[9px] text-zinc-400 truncate">{wr.source}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUB-TAB 3: 3D CHARMS */}
              {subTab === 'charms' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-zinc-400">
                    3D Weapon Charm (Swings with Movement & `[T]` Inspect):
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {RIVALS_CHARMS.map((ch) => {
                      const active = cosmetics.charmId === ch.id;
                      return (
                        <button
                          key={ch.id}
                          onClick={() =>
                            onChangeLoadoutAndCosmetics(loadout, {
                              ...cosmetics,
                              charmId: ch.id,
                            })
                          }
                          className={`flex items-center gap-2.5 p-2 rounded-xl border-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#232832] border-emerald-400 text-white'
                              : 'bg-[#181b21] border-white/10 text-zinc-300 hover:border-white/35'
                          }`}
                        >
                          <span
                            style={{ backgroundColor: ch.color, borderColor: ch.accent }}
                            className="w-6 h-6 rounded-full border-2 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate">{ch.name}</div>
                            <div className="text-[9px] text-zinc-400 truncate">{ch.source}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUB-TAB 4: KILL FINISHERS */}
              {subTab === 'finishers' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-zinc-400">
                    Elimination Finisher (Plays 3D Effect on Every Kill!):
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {RIVALS_FINISHERS.map((fn) => {
                      const active = cosmetics.finisherId === fn.id;
                      return (
                        <button
                          key={fn.id}
                          onClick={() =>
                            onChangeLoadoutAndCosmetics(loadout, {
                              ...cosmetics,
                              finisherId: fn.id,
                            })
                          }
                          className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#232832] border-emerald-400 text-white'
                              : 'bg-[#181b21] border-white/10 text-zinc-300 hover:border-white/35'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold">{fn.name}</span>
                            <span className="text-[10px] font-bold text-amber-300">
                              {fn.source}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-0.5">
                            {fn.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SUB-TAB 5: STATS & WEAPON MECHANICS OVERVIEW */}
              {subTab === 'overview' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-zinc-200 leading-relaxed bg-[#181b21] p-2.5 rounded-xl border border-white/10">
                    {inspectedWeapon.tagline}
                  </p>
                  <div className="px-3 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-xs font-bold text-amber-200">
                    Skill / Passive: {inspectedWeapon.abilityLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#181b21] border border-white/10">
                      <div className="text-[10px] text-zinc-400 uppercase font-bold">
                        Body / Crit Headshot
                      </div>
                      <div className="font-mono-num font-extrabold text-white mt-0.5">
                        {inspectedWeapon.damage}
                        {inspectedWeapon.pellets > 1 ? `×${inspectedWeapon.pellets}` : ''} /{' '}
                        <span className="text-amber-300">
                          {Math.round(
                            inspectedWeapon.damage *
                              inspectedWeapon.pellets *
                              inspectedWeapon.headshotMult
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#181b21] border border-white/10">
                      <div className="text-[10px] text-zinc-400 uppercase font-bold">
                        Fire Rate / Ammo
                      </div>
                      <div className="font-mono-num font-extrabold text-white mt-0.5">
                        {inspectedWeapon.fireRate}/s •{' '}
                        {inspectedWeapon.magSize === -1
                          ? '∞ Infinite'
                          : inspectedWeapon.magSize === 0
                          ? 'Melee'
                          : `${inspectedWeapon.magSize} Mag`}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={onClose}
              className="mt-4 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 font-rivals font-bold text-base text-zinc-950 cursor-pointer"
            >
              EQUIP & PLAY
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
