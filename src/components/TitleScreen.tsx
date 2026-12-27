import { useState } from 'react';
import { ChevronDown, Play } from 'lucide-react';
import { CITY_THEMES } from '../game/map';
import { CHARACTER_SPECS, CityId, HudSnapshot, PlayMode } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  hud: HudSnapshot;
  onPlay: (mode: PlayMode, cityId: CityId) => void;
  onSelectCity: (cityId: CityId) => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenCharacters: () => void;
}

const HERO_IMG = './src/assets/images/sunline_hero_cover_1798372509823.jpg';

const CITY_GRADIENTS: Record<CityId, string> = {
  vice: 'from-[#FF5A4E]/45 via-[#2B1420]/30 to-[#0B0B10]/95',
  singapore: 'from-[#0D9488]/45 via-[#0F172A]/35 to-[#060910]/95',
  newyork: 'from-[#FACC15]/35 via-[#111827]/45 to-[#07080D]/95',
  america: 'from-[#F59E0B]/40 via-[#2C1A10]/35 to-[#0A0807]/95',
};

const CITY_ORDER: CityId[] = ['vice', 'singapore', 'newyork', 'america'];

export function TitleScreen({
  hud,
  onPlay,
  onSelectCity,
  onOpenGarage,
  onOpenSettings,
  onOpenCharacters,
}: TitleScreenProps) {
  const [selectedMode, setSelectedMode] = useState<PlayMode>('freeroam');
  const [cityMenuOpen, setCityMenuOpen] = useState(false);

  const city = CITY_THEMES[hud.cityId];
  const character = CHARACTER_SPECS.find((c) => c.id === hud.characterId) || CHARACTER_SPECS[0];

  const isSandbox = selectedMode === 'freeroam';

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#0A0A0D] text-white select-none">
      {/* Full-bleed atmospheric backdrop */}
      <div className="absolute inset-0">
        <img
          src={HERO_IMG}
          alt="Thief Bavon coastal city skyline"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-75 animate-ken-burns"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div className={`absolute inset-0 bg-gradient-to-b ${CITY_GRADIENTS[hud.cityId]}`} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0D]/92 via-[#0A0A0D]/45 to-[#0A0A0D]/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0D] via-transparent to-[#0A0A0D]/80" />
      </div>

      {/* Top GTA-style horizontal launcher nav bar */}
      <header className="relative z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0A0A0D]/75 px-4 py-2.5 sm:px-7 backdrop-blur-md">
        <nav className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setSelectedMode('freeroam')}
            className={`px-3 py-1.5 text-[11px] sm:text-xs font-black uppercase tracking-wider transition-colors cursor-pointer ${
              isSandbox
                ? 'bg-white text-[#0A0A0D]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            PLAY
          </button>
          <button
            type="button"
            onClick={() => setCityMenuOpen((v) => !v)}
            className="px-3 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            CITIES
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            SETTINGS
          </button>
        </nav>

        <div className="flex items-center gap-3 sm:gap-5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/65">
          <button
            type="button"
            onClick={onOpenCharacters}
            className="hover:text-white transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-white/40"
              style={{ backgroundColor: character.jacketColor }}
            />
            <span>{character.name}</span>
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="hover:text-white transition-colors cursor-pointer hidden sm:inline"
          >
            GARAGE
          </button>
          <PWAInstallButton compact />
          <span className="font-mono-num text-[#4ADE80]">${hud.cash.toLocaleString()}</span>
        </div>
      </header>

      {/* Center spotlight mode hero */}
      <main className="relative z-10 flex flex-1 flex-col justify-center px-5 sm:px-8 max-w-2xl">
        <div className="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300/90">
          <span>THIEF BAVON</span>
          <span aria-hidden="true" className="text-white/35">·</span>
          <span>{city.name}</span>
        </div>

        <h1 className="font-display text-[clamp(3.2rem,9vw,6.2rem)] font-black uppercase leading-[0.88] tracking-tight text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
          {isSandbox ? 'SANDBOX' : 'STORY MODE'}
        </h1>

        <p className="mt-2.5 max-w-md text-xs sm:text-sm font-medium text-white/80 leading-relaxed drop-shadow">
          {isSandbox
            ? `Free roam ${city.name} with every weapon unlocked. Rob stores, hijack cars, and survive soft-body crashes.`
            : `Run high-speed contracts, drops, and takedowns across ${city.name}. ${city.tagline}`}
        </p>

        {/* White PLAY button + City selector dropdown matching screenshot */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onPlay(selectedMode, hud.cityId)}
            className="flex min-h-[46px] items-center justify-center gap-2 bg-white px-7 text-xs sm:text-sm font-black uppercase tracking-wider text-[#0A0A0D] shadow-[0_8px_28px_rgba(255,255,255,0.2)] transition-transform active:scale-[0.97] hover:bg-neutral-200 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            PLAY
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setCityMenuOpen((v) => !v)}
              className="flex min-h-[46px] items-center justify-between gap-3 border border-white/35 bg-black/55 px-4 text-xs sm:text-sm font-bold uppercase tracking-wider text-white backdrop-blur-md hover:bg-white/15 cursor-pointer min-w-[138px]"
            >
              <span>{city.name}</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${cityMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {cityMenuOpen && (
              <div className="absolute left-0 top-[52px] z-30 w-52 border border-white/20 bg-[#101015]/95 shadow-2xl backdrop-blur-md">
                {CITY_ORDER.map((cid) => {
                  const item = CITY_THEMES[cid];
                  const active = cid === hud.cityId;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => {
                        onSelectCity(cid);
                        setCityMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                        active ? 'bg-white text-[#0A0A0D]' : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <span>{item.name}</span>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.accent }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 text-[11px] font-medium text-white/60">
          ✓ Welcome To Thief Bavon · {hud.graphicsQuality.toUpperCase()} Graphics · Soft-Body {hud.softBodyCrash ? 'ON' : 'OFF'}
        </div>
      </main>

      {/* Bottom horizontal rectangular thumbnail strip matching screenshot */}
      <footer className="relative z-10 px-4 pb-4 sm:px-7 sm:pb-6">
        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {/* STORY MODE card */}
          <button
            type="button"
            onClick={() => setSelectedMode('missions')}
            className={`group relative h-[76px] sm:h-[92px] min-w-[138px] sm:min-w-[168px] shrink-0 overflow-hidden text-left transition-all cursor-pointer ${
              selectedMode === 'missions'
                ? 'ring-2 ring-white brightness-110'
                : 'ring-1 ring-white/20 opacity-80 hover:opacity-100'
            }`}
          >
            <img
              src={HERO_IMG}
              alt="Story Mode"
              className="absolute inset-0 h-full w-full object-cover object-left transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-orange-950/35 to-transparent" />
            <div className="relative z-10 flex h-full items-end p-2.5">
              <span className="font-display text-sm sm:text-base font-black uppercase tracking-wide leading-none">
                STORY MODE
              </span>
            </div>
          </button>

          {/* SANDBOX card */}
          <button
            type="button"
            onClick={() => setSelectedMode('freeroam')}
            className={`group relative h-[76px] sm:h-[92px] min-w-[138px] sm:min-w-[168px] shrink-0 overflow-hidden text-left transition-all cursor-pointer ${
              selectedMode === 'freeroam'
                ? 'ring-2 ring-white brightness-110'
                : 'ring-1 ring-white/20 opacity-80 hover:opacity-100'
            }`}
          >
            <img
              src={HERO_IMG}
              alt="Sandbox Free Roam"
              className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-sky-950/30 to-transparent" />
            <div className="relative z-10 flex h-full items-end p-2.5">
              <span className="font-display text-sm sm:text-base font-black uppercase tracking-wide leading-none">
                SANDBOX
              </span>
            </div>
          </button>

          {/* City map thumbnail cards */}
          {CITY_ORDER.map((cid) => {
            const c = CITY_THEMES[cid];
            const active = cid === hud.cityId;
            return (
              <button
                key={cid}
                type="button"
                onClick={() => onSelectCity(cid)}
                className={`group relative h-[76px] sm:h-[92px] min-w-[132px] sm:min-w-[158px] shrink-0 overflow-hidden text-left transition-all cursor-pointer ${
                  active
                    ? 'ring-2 ring-white brightness-110'
                    : 'ring-1 ring-white/20 opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={HERO_IMG}
                  alt={c.name}
                  className="absolute inset-0 h-full w-full object-cover object-right transition-transform duration-300 group-hover:scale-105"
                />
                <div className={`absolute inset-0 bg-gradient-to-t ${CITY_GRADIENTS[cid]}`} />
                <div className="relative z-10 flex h-full flex-col justify-between p-2.5">
                  <span
                    className="h-1.5 w-6"
                    style={{ backgroundColor: c.accent }}
                  />
                  <span className="font-display text-sm sm:text-base font-black uppercase tracking-wide leading-none">
                    {c.name}
                  </span>
                </div>
              </button>
            );
          })}

          {/* GARAGE card */}
          <button
            type="button"
            onClick={onOpenGarage}
            className="group relative h-[76px] sm:h-[92px] min-w-[132px] sm:min-w-[158px] shrink-0 overflow-hidden text-left ring-1 ring-white/20 opacity-80 hover:opacity-100 transition-all cursor-pointer"
          >
            <img
              src={HERO_IMG}
              alt="Garage"
              className="absolute inset-0 h-full w-full object-cover object-bottom transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-fuchsia-950/35 to-transparent" />
            <div className="relative z-10 flex h-full items-end p-2.5">
              <span className="font-display text-sm sm:text-base font-black uppercase tracking-wide leading-none">
                GARAGE
              </span>
            </div>
          </button>
        </div>
      </footer>
    </div>
  );
}
