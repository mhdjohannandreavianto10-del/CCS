import { CarFront, Gamepad2, Globe, Keyboard, MessageSquare, Monitor, Smartphone, SunMedium, Volume2, VolumeX, X } from 'lucide-react';
import { CITY_THEMES } from '../game/map';
import { CityId, ControlsMode, GraphicsQuality, OrientationMode, PlayMode, TimeMode } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  graphicsQuality: GraphicsQuality;
  softBodyCrash: boolean;
  voicesEnabled: boolean;
  muted: boolean;
  timeMode: TimeMode;
  playMode: PlayMode;
  cityId: CityId;
  orientationMode: OrientationMode;
  controlsMode: ControlsMode;
  onSetGraphics: (q: GraphicsQuality) => void;
  onToggleSoftBodyCrash: () => void;
  onToggleVoices: () => void;
  onToggleMute: () => void;
  onCycleTimeMode: () => void;
  onSetPlayMode: (pm: PlayMode) => void;
  onSetCity: (cityId: CityId) => void;
  onSetOrientation: (mode: OrientationMode) => void;
  onSetControls: (mode: ControlsMode) => void;
  onClose: () => void;
}

const GFX_OPTIONS: Array<{ id: GraphicsQuality; label: string; desc: string }> = [
  { id: 'low', label: 'Low (Pixel)', desc: 'Retro pixel resolution, fastest FPS' },
  { id: 'middle', label: 'Middle', desc: 'Almost pixel, richer shading & props' },
  { id: 'ultra', label: 'Ultra (HD)', desc: 'Smooth graphics, full props & shadows' },
];

const CITY_IDS: CityId[] = ['vice', 'singapore', 'newyork', 'america'];

export function SettingsModal({
  graphicsQuality,
  softBodyCrash,
  voicesEnabled,
  muted,
  timeMode,
  playMode,
  cityId,
  orientationMode,
  controlsMode,
  onSetGraphics,
  onToggleSoftBodyCrash,
  onToggleVoices,
  onToggleMute,
  onCycleTimeMode,
  onSetPlayMode,
  onSetCity,
  onSetOrientation,
  onSetControls,
  onClose,
}: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121218] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Monitor className="h-5 w-5 text-[#F7B93E]" />
            <h2 className="font-display text-3xl font-black tracking-wide leading-none">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* City Map Picker */}
          <section>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/60 mb-2.5">
              <Globe className="h-3.5 w-3.5" />
              <span>City Map</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CITY_IDS.map((cid) => {
                const c = CITY_THEMES[cid];
                const active = cid === cityId;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onSetCity(cid)}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 text-xs font-bold uppercase tracking-wide transition-all cursor-pointer ${
                      active
                        ? 'border-white bg-white text-[#121218]'
                        : 'border-white/12 bg-white/[0.04] text-white/80 hover:bg-white/[0.09]'
                    }`}
                  >
                    <span>{c.name}</span>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.accent }} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Graphics Quality */}
          <section>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-2.5">Graphics Quality</div>
            <div className="space-y-2">
              {GFX_OPTIONS.map((opt) => {
                const active = graphicsQuality === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetGraphics(opt.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#F7B93E] bg-[#F7B93E]/15 text-white'
                        : 'border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{opt.label}</div>
                      <div className="text-[11px] text-white/60">{opt.desc}</div>
                    </div>
                    <span
                      className={`h-3.5 w-3.5 rounded-full border-2 ${
                        active ? 'border-[#F7B93E] bg-[#F7B93E]' : 'border-white/30'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Soft-Body Crash Deformation Toggle */}
          <section>
            <button
              type="button"
              onClick={onToggleSoftBodyCrash}
              className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-all cursor-pointer ${
                softBodyCrash
                  ? 'border-[#4CD6C8]/60 bg-[#4CD6C8]/12 text-white'
                  : 'border-white/12 bg-white/[0.04] text-white/75'
              }`}
            >
              <div className="flex items-center gap-3">
                <CarFront className={`h-5 w-5 ${softBodyCrash ? 'text-[#4CD6C8]' : 'text-white/45'}`} />
                <div>
                  <div className="text-sm font-bold">Soft-Body Car Crashes</div>
                  <div className="text-[11px] text-white/60">
                    4-corner vehicle crumple &amp; deformation on impact
                  </div>
                </div>
              </div>
              <span
                className={`rounded-md px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${
                  softBodyCrash ? 'bg-[#4CD6C8] text-[#0A0A0D]' : 'bg-white/10 text-white/55'
                }`}
              >
                {softBodyCrash ? 'ON' : 'OFF'}
              </span>
            </button>
          </section>

          {/* Screen Orientation (Landscape / Portrait / Auto) */}
          <section>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
              <Smartphone className="h-3.5 w-3.5" />
              <span>Screen Orientation</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'landscape', 'portrait'] as OrientationMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSetOrientation(mode)}
                  className={`min-h-[42px] rounded-xl border text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    orientationMode === mode
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </section>

          {/* Controls Layout (Auto / Mobile Touch / PC Keys) */}
          <section>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
              <Keyboard className="h-3.5 w-3.5" />
              <span>Controls Mode</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'auto' as ControlsMode, label: 'Auto' },
                { id: 'touch' as ControlsMode, label: 'Touch' },
                { id: 'pc' as ControlsMode, label: 'PC Keys' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetControls(opt.id)}
                  className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl border text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    controlsMode === opt.id
                      ? 'border-[#4CD6C8] bg-[#4CD6C8]/20 text-[#4CD6C8]'
                      : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
                  }`}
                >
                  {opt.id === 'touch' && <Gamepad2 className="h-3.5 w-3.5" />}
                  {opt.id === 'pc' && <Keyboard className="h-3.5 w-3.5" />}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
            <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-[11px] text-white/70 leading-relaxed">
              <strong className="text-white">PC Controls:</strong> WASD Walk/Drive · Left Click Punch · Right Click Fire (Aim Mouse) · E Car/Door · F Weapon · Q Wheel · Space Jump/Drift · Shift Slide · C Crouch · H Horn · Tab Phone
            </div>
          </section>

          {/* Game Mode */}
          <section>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">Game Mode</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSetPlayMode('freeroam')}
                className={`min-h-[44px] rounded-xl border text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  playMode === 'freeroam'
                    ? 'border-[#4CD6C8] bg-[#4CD6C8]/20 text-[#4CD6C8]'
                    : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
                }`}
              >
                Sandbox
              </button>
              <button
                type="button"
                onClick={() => onSetPlayMode('missions')}
                className={`min-h-[44px] rounded-xl border text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  playMode === 'missions'
                    ? 'border-[#F7B93E] bg-[#F7B93E]/20 text-[#F7B93E]'
                    : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
                }`}
              >
                Story Mode
              </button>
            </div>
          </section>

          {/* Audio / SFX / Day-Night */}
          <section className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onToggleVoices}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-semibold cursor-pointer ${
                voicesEnabled
                  ? 'border-[#4CD6C8]/50 bg-[#4CD6C8]/15 text-[#4CD6C8]'
                  : 'border-white/10 bg-white/[0.04] text-white/60'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              <span>NPC SFX {voicesEnabled ? 'On' : 'Off'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-semibold cursor-pointer ${
                !muted
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-white/[0.04] text-white/60'
              }`}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? 'Muted' : 'Sound On'}</span>
            </button>
            <button
              type="button"
              onClick={onCycleTimeMode}
              className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/[0.04] px-2 text-[11px] font-semibold text-amber-200 hover:bg-white/[0.08] cursor-pointer"
            >
              <SunMedium className="h-4 w-4" />
              <span>{timeMode.charAt(0) + timeMode.slice(1).toLowerCase()}</span>
            </button>
          </section>
        </div>

        <div className="border-t border-white/10 px-5 py-3.5 space-y-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl bg-white text-xs font-black uppercase tracking-wider text-[#121218] hover:bg-neutral-200 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
