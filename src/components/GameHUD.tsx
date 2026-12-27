import React, { useEffect, useRef } from 'react';
import {
  Ambulance,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crosshair,
  DoorOpen,
  Hand,
  Lock,
  Pause,
  Radio,
  Settings,
  Smartphone,
  Star,
  Store,
  UserRound,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { HudSnapshot, WEAPON_SPECS } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onBindMinimap: (el: HTMLCanvasElement | null) => void;
  onJoystick: (active: boolean, x: number, y: number) => void;
  onTouchButton: (name: 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'fire' | 'punch', pressed: boolean) => void;
  onContextAction: () => void;
  onStoreRob: () => void;
  onStoreExit: () => void;
  onJump: () => void;
  onSlide: () => void;
  onToggleCrouch: () => void;
  onOpenWeaponWheel: () => void;
  onOpenCharacters: () => void;
  onOpenPhone: () => void;
  onOpenFoodMenu: () => void;
  onHorn: () => void;
  onCycleRadio: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
}

export function GameHUD({
  hud,
  onBindMinimap,
  onJoystick,
  onTouchButton,
  onContextAction,
  onStoreRob,
  onStoreExit,
  onJump,
  onSlide,
  onToggleCrouch,
  onOpenWeaponWheel,
  onOpenCharacters,
  onOpenPhone,
  onOpenFoodMenu,
  onHorn,
  onCycleRadio,
  onToggleMute,
  onOpenSettings,
  onPause,
}: GameHUDProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    onBindMinimap(minimapRef.current);
    return () => onBindMinimap(null);
  }, [onBindMinimap, hud.insideStoreName]);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate(-50%, -50%)';
    }
    onJoystick(false, 0, 0);
  };

  const updateJoy = (cx: number, cy: number) => {
    const maxR = 42;
    const dx = cx - joyOrigin.current.x;
    const dy = cy - joyOrigin.current.y;
    const d = Math.hypot(dx, dy);
    const clampedD = Math.min(d, maxR);
    const ang = Math.atan2(dy, dx);
    const kx = d > 0 ? Math.cos(ang) * clampedD : 0;
    const ky = d > 0 ? Math.sin(ang) * clampedD : 0;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
    }
    onJoystick(true, kx / maxR, ky / maxR);
  };

  const bindBtn = (name: 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'fire' | 'punch') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onTouchButton(name, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onTouchButton(name, false);
    },
    onPointerCancel: () => onTouchButton(name, false),
  });

  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));
  const carHpPct =
    hud.vehicleMaxHealth > 0
      ? Math.max(0, Math.min(100, (hud.vehicleHealth / hud.vehicleMaxHealth) * 100))
      : 100;
  const activeWeapon = WEAPON_SPECS[hud.weapon];

  const doorActive = hud.nearStoreEnter || hud.canEnterVehicle || Boolean(hud.insideStoreName);
  const doorLabel = hud.insideStoreName
    ? 'Exit'
    : hud.nearStoreEnter
      ? 'Enter'
      : hud.canEnterVehicle
        ? hud.nearbyVehicleLocked
          ? 'Break'
          : 'Drive'
        : 'Door';

  const isTouchDevice =
    typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
  const usePcHud = hud.controlsMode === 'pc' || (hud.controlsMode === 'auto' && !isTouchDevice);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between overflow-hidden select-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2 safe-pad-top safe-pad-x">
        {/* Top-left: Minimap + HP/Armor bars + City/Time */}
        <div className="flex items-start gap-2.5">
          {!hud.insideStoreName && (
            <div className="relative h-[86px] w-[86px] sm:h-[108px] sm:w-[108px] shrink-0 rounded-full border border-white/25 bg-black/50 shadow-[0_6px_22px_rgba(0,0,0,0.55)]">
              <canvas ref={minimapRef} width={128} height={128} className="h-full w-full rounded-full" />
            </div>
          )}
          <div className="mt-1 w-[96px] sm:w-[126px] space-y-1.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/65 backdrop-blur-sm border border-white/15">
              <div
                className="h-full bg-gradient-to-r from-[#EF4444] to-[#FB7185] transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/65 backdrop-blur-sm border border-white/15">
              <div
                className="h-full bg-gradient-to-r from-[#0284C7] to-[#38BDF8] transition-[width] duration-150"
                style={{ width: `${armorPct}%` }}
              />
            </div>
            {hud.inVehicle && (
              <div className="pt-0.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-200 truncate drop-shadow">
                  {hud.vehicleName}
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                  <div
                    className={`h-full transition-[width] duration-150 ${carHpPct < 35 ? 'bg-red-500' : 'bg-[#F7B93E]'}`}
                    style={{ width: `${carHpPct}%` }}
                  />
                </div>
              </div>
            )}
            {hud.insideStoreName && (
              <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300 drop-shadow">
                {hud.insideStoreName}
              </div>
            )}
            {hud.ambulanceActive && (
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-rose-300 drop-shadow">
                <Ambulance className="h-3 w-3 animate-pulse" />
                <span>EMS Active</span>
              </div>
            )}
            {hud.friendCompanionName && (
              <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-300 drop-shadow">
                ★ {hud.friendCompanionName} With You
              </div>
            )}
            {hud.connected && (
              <div className="text-[10px] font-bold uppercase tracking-wide text-sky-300 drop-shadow">
                ● {hud.roomCode} ({hud.remotePlayerCount + 1})
              </div>
            )}
          </div>
        </div>

        {/* Top-center: Mission or City/District/Time indicator */}
        {hud.mission ? (
          <div className="hidden sm:flex flex-col items-center rounded-xl bg-black/60 px-4 py-2 text-center backdrop-blur-md border border-white/15">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <span>{hud.mission.title}</span>
              <span className="text-white/40">·</span>
              <span className="font-mono-num text-white">{hud.mission.timeLeft}s</span>
              <span className="text-white/40">·</span>
              <span className="font-mono-num text-[#4CD6C8]">{hud.mission.distance}m</span>
            </div>
            <div className="text-[11px] text-white/80 mt-0.5">
              {hud.mission.subtitle} ({hud.mission.progress}) · ${hud.mission.reward.toLocaleString()}
            </div>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2 rounded-xl bg-black/45 px-3.5 py-1.5 text-xs font-medium text-white/85 border border-white/10 backdrop-blur-md">
            <span className="font-bold text-white">{hud.cityName}</span>
            <span className="text-white/35">·</span>
            <span>{hud.district}</span>
            <span className="text-white/35">·</span>
            <span className="text-amber-300">{hud.timeLabel}</span>
          </div>
        )}

        {/* Top-right: Cash, Wanted Stars & compact icon toolbar */}
        <div className="flex flex-col items-end gap-1">
          <div className="font-mono-num text-lg sm:text-2xl font-bold leading-none text-[#4ADE80] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            ${hud.cash.toLocaleString()}
          </div>

          <div className="flex items-center gap-0.5" aria-label={`Wanted level ${hud.wanted} of 5`}>
            {[1, 2, 3, 4, 5].map((s) => {
              const active = s <= hud.wanted;
              const flashing = active && hud.wantedCooldown > 0;
              return (
                <Star
                  key={s}
                  className={`h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 drop-shadow ${
                    active ? 'fill-[#F7B93E] text-[#F7B93E]' : 'fill-black/40 text-white/25'
                  } ${flashing ? 'animate-flash-star' : ''}`}
                />
              );
            })}
          </div>

          {hud.wanted > 0 && hud.wantedCooldown > 0 && (
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 drop-shadow">
              Evading {Math.round(hud.wantedCooldown * 100)}%
            </div>
          )}

          {/* Compact tactile action icons on top bar */}
          <div className="pointer-events-auto mt-1 flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenPhone}
              className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-emerald-400/45 bg-black/60 text-emerald-300 backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
              aria-label="Open phone"
            >
              <Smartphone className="h-4 w-4" />
              {hud.connected && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenCharacters}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-white backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
              aria-label="Character picker"
            >
              <UserRound className="h-4 w-4 text-[#FDE047]" />
            </button>
            <button
              type="button"
              onClick={onCycleRadio}
              className="flex h-9 min-w-[36px] sm:h-10 sm:min-w-[40px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-black/55 px-2 text-[11px] font-bold text-white/95 backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
              aria-label="Radio"
            >
              <Radio className="h-3.5 w-3.5 text-[#4CD6C8]" />
              <span className="hidden md:inline">{hud.radioStation}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-white/95 backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
              aria-label={hud.muted ? 'Unmute' : 'Mute'}
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/20 bg-black/60 text-amber-200 backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onPause}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/15 bg-black/55 text-white/95 backdrop-blur-md active:scale-95 transition-transform cursor-pointer"
              aria-label="Pause"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Status Banners */}
      <div className="flex flex-col items-center gap-2 px-4 pointer-events-none">
        {hud.emsState !== 'none' && hud.emsState !== 'fade_black' && hud.emsState !== 'waking_up' && (
          <div className="rounded-xl border border-rose-400/70 bg-rose-950/85 px-4 py-2 text-center backdrop-blur-md">
            <div className="font-display text-xl sm:text-2xl font-black tracking-wider text-rose-100 leading-none">
              {hud.emsState === 'downed'
                ? 'YOU WERE HIT — CALLING 911 EMS'
                : hud.emsState === 'ambulance_arriving'
                  ? 'AMBULANCE ARRIVING...'
                  : hud.emsState === 'medic_stretcher'
                    ? 'PARAMEDIC COMING WITH STRETCHER'
                    : hud.emsState === 'loading'
                      ? 'LOADING INTO AMBULANCE...'
                      : 'HEADING TO CITY GENERAL HOSPITAL'}
            </div>
          </div>
        )}

        {(hud.arrestProgress > 0 || hud.isTackled) && hud.emsState === 'none' && (
          <div className="rounded-xl border border-red-400/70 bg-red-950/85 px-4 py-2 text-center backdrop-blur-md">
            <div className="font-display text-xl sm:text-2xl font-black tracking-wider text-red-100 leading-none">
              {hud.isTackled ? 'TACKLED! PUNCH TO BREAK FREE!' : 'BEING ARRESTED — PUNCH OR RUN!'}
            </div>
            <div className="mt-1.5 h-2 w-48 mx-auto overflow-hidden rounded-full bg-black/50">
              <div className="h-full bg-red-400" style={{ width: `${Math.round(hud.arrestProgress * 100)}%` }} />
            </div>
          </div>
        )}

        {hud.isHijacking && (
          <div className="rounded-xl border border-amber-300/40 bg-black/70 px-4 py-1.5 text-sm font-bold text-[#FDE047] backdrop-blur-md">
            {hud.hijackLabel}
          </div>
        )}

        {hud.mission && (
          <div className="sm:hidden rounded-xl bg-black/60 px-3.5 py-1.5 text-center backdrop-blur-md border border-white/10">
            <div className="text-xs font-semibold text-amber-200">
              {hud.mission.title} · <span className="font-mono-num text-white">{hud.mission.timeLeft}s</span> ·{' '}
              <span className="font-mono-num text-[#4CD6C8]">{hud.mission.distance}m</span>
            </div>
            <div className="text-[11px] text-white/80">
              {hud.mission.subtitle} ({hud.mission.progress})
            </div>
          </div>
        )}

        {hud.stuntBanner && (
          <div key={hud.stuntBanner.id} className="animate-toast-fade text-center drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
            <div className="font-display text-3xl font-black tracking-wide text-[#FDE047]">{hud.stuntBanner.text}</div>
            <div className="font-mono-num text-sm font-bold text-[#4ADE80]">+${hud.stuntBanner.bonus.toLocaleString()}</div>
          </div>
        )}

        {hud.toast && !hud.stuntBanner && hud.arrestProgress === 0 && !hud.isTackled && !hud.isHijacking && (
          <div
            key={hud.toast.id}
            className="animate-toast-fade font-display text-2xl sm:text-3xl font-black tracking-wide text-center drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)]"
            style={{ color: hud.toast.accent || '#FFFFFF' }}
          >
            {hud.toast.text}
          </div>
        )}
      </div>

      {/* Bottom Controls: Sleek PC Keycap Bar OR Ergonomic Mobile Thumb Controls */}
      {usePcHud ? (
        <div className="flex items-end justify-between gap-2 safe-pad-bottom safe-pad-x pb-3 px-4">
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white/85 backdrop-blur-md">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: activeWeapon.color }}
            />
            <span className="uppercase tracking-wider text-white">{activeWeapon.name}</span>
            {hud.inVehicle && (
              <>
                <span className="text-white/30">·</span>
                <span className="font-mono-num text-amber-300">
                  {hud.speedMph} {hud.vehicleIsBoat ? 'KTS' : 'MPH'}
                </span>
              </>
            )}
            {doorActive && (
              <>
                <span className="text-white/30">·</span>
                <span className="text-emerald-300 font-bold">
                  [E] {doorLabel} {hud.nearStoreName || hud.nearbyVehicleName}
                </span>
              </>
            )}
          </div>

          <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-white/12 bg-black/55 px-3 py-1.5 text-[10px] font-semibold text-white/80 backdrop-blur-md">
            {[
              ['WASD', 'Move'],
              ['LMB', 'Punch'],
              ['RMB', 'Fire'],
              ['E', doorLabel],
              ['F', 'Weapon'],
              ['Space', hud.inVehicle ? 'Drift' : 'Jump'],
              ['Shift', 'Slide'],
              ['C', 'Crouch'],
              ['H', 'Horn'],
              ['Tab', 'Phone'],
            ].map(([k, lbl]) => (
              <span key={k} className="flex items-center gap-1">
                <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-amber-200">
                  {k}
                </kbd>
                <span>{lbl}</span>
              </span>
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {hud.insideStoreName && hud.nearbyFoodStore && (
              <button
                type="button"
                onClick={onOpenFoodMenu}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-orange-300/80 bg-orange-500 px-3.5 text-xs font-black uppercase text-[#141118] cursor-pointer"
              >
                <Utensils className="h-4 w-4" />
                <span>Menu</span>
              </button>
            )}
            {hud.insideStoreName && !hud.nearbyFoodStore && !hud.storeRobbed && (
              <button
                type="button"
                onClick={onStoreRob}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-400 px-3.5 text-xs font-black uppercase text-[#141118] cursor-pointer"
              >
                <Store className="h-4 w-4" />
                <span>{hud.storeRobProgress > 0 ? `${Math.round(hud.storeRobProgress * 100)}%` : 'Rob'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
      <div className="flex items-end justify-between gap-2 safe-pad-bottom safe-pad-x pb-3 sm:pb-5">
        {/* Bottom-left: Joystick (On Foot / Store) OR Steer Pad (In Vehicle) */}
        <div className="pointer-events-auto flex items-end gap-2">
          {hud.inVehicle ? (
            <>
              <button
                type="button"
                {...bindBtn('left')}
                className="touch-control flex h-[68px] w-[72px] items-center justify-center rounded-2xl border border-white/25 bg-black/55 text-white backdrop-blur-md active:bg-white active:text-[#0A0A0D] transition-colors cursor-pointer shadow-lg"
                aria-label="Steer left"
              >
                <ArrowLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                {...bindBtn('right')}
                className="touch-control flex h-[68px] w-[72px] items-center justify-center rounded-2xl border border-white/25 bg-black/55 text-white backdrop-blur-md active:bg-white active:text-[#0A0A0D] transition-colors cursor-pointer shadow-lg"
                aria-label="Steer right"
              >
                <ArrowRight className="h-8 w-8" />
              </button>
            </>
          ) : (
            <div className="flex flex-col items-start gap-1.5">
              {hud.inWater && (
                <div className="rounded-md bg-sky-500/75 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                  Swimming
                </div>
              )}
              <div
                onPointerDown={handleJoyDown}
                onPointerMove={handleJoyMove}
                onPointerUp={handleJoyUp}
                onPointerCancel={handleJoyUp}
                className="touch-control relative h-[120px] w-[120px] sm:h-[128px] sm:w-[128px] rounded-full border-2 border-white/30 bg-black/45 backdrop-blur-md shadow-xl cursor-pointer"
                aria-label="Movement joystick"
              >
                <div className="pointer-events-none absolute inset-3 rounded-full border border-white/12" />
                <div
                  ref={joyKnobRef}
                  style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
                  className="pointer-events-none absolute h-[50px] w-[50px] rounded-full border border-white/70 bg-white/35 shadow-lg"
                />
              </div>
            </div>
          )}
        </div>

        {/* Bottom-right: Sleek Mobile GTA Control Cluster */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {hud.inVehicle ? (
            <>
              <div className="flex items-center gap-1.5">
                <div className="font-mono-num text-sm font-bold text-white drop-shadow mr-1">
                  {hud.speedMph}{' '}
                  <span className="text-[10px] font-semibold text-white/65">
                    {hud.vehicleIsBoat ? 'KTS' : 'MPH'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenWeaponWheel}
                  className="touch-control flex h-[46px] items-center justify-center rounded-xl border border-white/25 bg-black/55 px-2.5 text-[10px] font-black uppercase tracking-wide text-amber-200 backdrop-blur-md active:scale-95 cursor-pointer"
                  aria-label="Weapon wheel"
                >
                  {hud.weapon}
                </button>
                <button
                  type="button"
                  {...bindBtn('fire')}
                  className="touch-control flex h-[46px] w-[46px] items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md active:bg-[#FF5A4E] cursor-pointer"
                  aria-label="Fire"
                >
                  <Crosshair className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={onContextAction}
                  className="touch-control flex h-[46px] items-center justify-center gap-1 rounded-full border border-white/30 bg-white/15 px-3 text-[11px] font-black uppercase tracking-wide text-white backdrop-blur-md active:bg-white active:text-[#0A0A0D] cursor-pointer"
                  aria-label="Exit vehicle"
                >
                  <DoorOpen className="h-4 w-4" />
                  <span>Exit</span>
                </button>
              </div>
              <div className="flex items-end gap-2">
                {!hud.vehicleIsBoat && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      onHorn();
                    }}
                    className="touch-control flex h-[54px] px-3 items-center justify-center rounded-2xl border border-sky-300/45 bg-black/55 text-[11px] font-bold uppercase tracking-wider text-sky-200 backdrop-blur-md active:bg-sky-400 active:text-[#0F172A] cursor-pointer"
                  >
                    Horn
                  </button>
                )}
                {!hud.vehicleIsBoat && (
                  <button
                    type="button"
                    {...bindBtn('drift')}
                    className="touch-control flex h-[54px] px-3 items-center justify-center rounded-2xl border border-amber-300/45 bg-black/55 text-[11px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur-md active:bg-amber-400 active:text-[#141118] cursor-pointer"
                  >
                    Drift
                  </button>
                )}
                <button
                  type="button"
                  {...bindBtn('brake')}
                  className="touch-control flex h-[58px] w-[58px] items-center justify-center rounded-2xl border border-red-400/50 bg-red-950/65 text-[11px] font-bold uppercase tracking-wider text-red-200 backdrop-blur-md active:bg-red-500 active:text-white cursor-pointer"
                >
                  Rev
                </button>
                <button
                  type="button"
                  {...bindBtn('gas')}
                  className="touch-control flex h-[84px] w-[66px] items-center justify-center rounded-2xl border border-emerald-300/55 bg-emerald-950/70 text-xs font-bold uppercase tracking-wider text-emerald-200 backdrop-blur-md active:bg-emerald-400 active:text-[#0F172A] cursor-pointer"
                >
                  Gas
                </button>
              </div>
            </>
          ) : hud.insideStoreName ? (
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={onStoreExit}
                className="touch-control flex h-[58px] items-center justify-center gap-1.5 rounded-2xl border border-white/30 bg-black/60 px-4 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md active:scale-95 cursor-pointer"
              >
                <DoorOpen className="h-5 w-5" />
                <span>Exit</span>
              </button>
              <button
                type="button"
                onClick={onOpenWeaponWheel}
                className="touch-control flex h-[58px] items-center justify-center rounded-2xl border border-white/25 bg-black/55 px-3 text-[11px] font-black uppercase text-amber-200 backdrop-blur-md active:scale-95 cursor-pointer"
              >
                {hud.weapon}
              </button>
              {hud.nearbyFoodStore ? (
                <button
                  type="button"
                  onClick={onOpenFoodMenu}
                  className="touch-control flex h-[72px] items-center justify-center gap-2 rounded-2xl border border-orange-300/80 bg-gradient-to-br from-orange-400 to-amber-500 px-5 text-sm font-black uppercase tracking-wider text-[#141118] shadow-xl active:scale-95 cursor-pointer"
                >
                  <Utensils className="h-5 w-5" />
                  <span>Menu</span>
                </button>
              ) : (
                !hud.storeRobbed && (
                  <button
                    type="button"
                    onClick={onStoreRob}
                    className="touch-control flex h-[72px] items-center justify-center gap-2 rounded-2xl border border-amber-300/80 bg-gradient-to-br from-[#F7B93E] to-[#FF6B57] px-5 text-sm font-black uppercase tracking-wider text-[#141118] shadow-xl active:scale-95 cursor-pointer"
                  >
                    <Store className="h-5 w-5" />
                    <span>{hud.storeRobProgress > 0 ? `${Math.round(hud.storeRobProgress * 100)}%` : 'Rob'}</span>
                  </button>
                )
              )}
            </div>
          ) : (
            <div className="flex flex-col items-end gap-2">
              {/* Row 1: Weapon Wheel + Door Icon (always present & highlights when contextual) */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenWeaponWheel}
                  className="touch-control flex h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-black/60 px-3 text-[11px] font-black uppercase tracking-wider text-white backdrop-blur-md active:scale-95 cursor-pointer"
                  aria-label="Open weapon wheel"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: activeWeapon.color }}
                  />
                  <span>{hud.weapon}</span>
                </button>

                <button
                  type="button"
                  onClick={onContextAction}
                  className={`touch-control flex h-[46px] min-w-[68px] items-center justify-center gap-1.5 rounded-xl border px-3 text-[11px] font-black uppercase tracking-wider backdrop-blur-md active:scale-95 cursor-pointer transition-colors ${
                    hud.nearStoreEnter
                      ? 'border-emerald-300 bg-emerald-500/95 text-[#08120E] shadow-[0_0_18px_rgba(16,185,129,0.5)]'
                      : hud.canEnterVehicle
                        ? 'border-[#F7B93E] bg-[#F7B93E]/95 text-[#141118] shadow-[0_0_18px_rgba(247,185,62,0.45)]'
                        : 'border-white/25 bg-black/55 text-white/85'
                  }`}
                  aria-label={doorLabel}
                >
                  {hud.nearStoreEnter ? (
                    <Store className="h-4 w-4" />
                  ) : hud.canEnterVehicle && hud.nearbyVehicleLocked ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <DoorOpen className="h-4 w-4" />
                  )}
                  <span>{doorLabel}</span>
                </button>
              </div>

              {/* Row 2: Parkour Moves (Jump / Slide / Crouch) */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onToggleCrouch();
                  }}
                  className={`touch-control flex h-[46px] w-[52px] flex-col items-center justify-center rounded-xl border text-[9px] font-bold uppercase backdrop-blur-md active:scale-95 cursor-pointer ${
                    hud.crouching
                      ? 'border-sky-300 bg-sky-500/80 text-white'
                      : 'border-white/20 bg-black/50 text-white/85'
                  }`}
                  aria-label="Crouch"
                >
                  <ArrowDown className="h-4 w-4" />
                  <span>Crouch</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onSlide();
                  }}
                  className="touch-control flex h-[46px] w-[52px] flex-col items-center justify-center rounded-xl border border-white/20 bg-black/50 text-[9px] font-bold uppercase text-amber-200 backdrop-blur-md active:scale-95 active:bg-amber-400 active:text-[#141118] cursor-pointer"
                  aria-label="Slide"
                >
                  <Wind className="h-4 w-4" />
                  <span>Slide</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onJump();
                  }}
                  className="touch-control flex h-[46px] w-[52px] flex-col items-center justify-center rounded-xl border border-white/20 bg-black/50 text-[9px] font-bold uppercase text-emerald-200 backdrop-blur-md active:scale-95 active:bg-emerald-400 active:text-[#0F172A] cursor-pointer"
                  aria-label="Jump"
                >
                  <ArrowUp className="h-4 w-4" />
                  <span>Jump</span>
                </button>
              </div>

              {/* Row 3: Combat Cluster (Punch + Fire) */}
              <div className="flex items-end gap-2.5">
                <button
                  type="button"
                  {...bindBtn('punch')}
                  className="touch-control flex h-[56px] w-[56px] items-center justify-center rounded-full border-2 border-amber-300/80 bg-amber-500/85 text-[#141118] shadow-[0_6px_18px_rgba(245,158,11,0.38)] active:scale-92 transition-transform cursor-pointer"
                  aria-label="Punch"
                >
                  <Hand className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  {...bindBtn('fire')}
                  className="touch-control flex h-[74px] w-[74px] items-center justify-center rounded-full border-2 border-white/60 bg-[#FF5A4E]/90 text-white shadow-[0_8px_24px_rgba(255,90,78,0.45)] active:scale-92 transition-transform cursor-pointer"
                  aria-label="Fire weapon"
                >
                  <Crosshair className="h-8 w-8" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
