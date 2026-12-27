import { Crosshair, Flame, Hand, Shield, X, Zap } from 'lucide-react';
import { WEAPON_SPECS, WeaponId } from '../game/types';

interface WeaponWheelProps {
  current: WeaponId;
  onSelect: (weapon: WeaponId) => void;
  onClose: () => void;
}

const SLOTS: Array<{ id: WeaponId; angleDeg: number; Icon: typeof Hand; hint: string }> = [
  { id: 'fists', angleDeg: -90, Icon: Hand, hint: 'Melee KO' },
  { id: 'pistol', angleDeg: -18, Icon: Crosshair, hint: 'Semi-auto' },
  { id: 'smg', angleDeg: 54, Icon: Zap, hint: 'Rapid fire' },
  { id: 'shotgun', angleDeg: 126, Icon: Flame, hint: '5-pellet blast' },
  { id: 'rifle', angleDeg: 198, Icon: Shield, hint: 'Long range' },
];

export function WeaponWheel({ current, onSelect, onClose }: WeaponWheelProps) {
  const active = WEAPON_SPECS[current];
  const radius = 104;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-md p-4 select-none"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col items-center gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center">
          <div className="font-display text-3xl font-black tracking-wide text-white drop-shadow">
            Weapon Wheel
          </div>
          <div className="text-xs font-medium text-white/65 mt-0.5">
            Tap a slot to equip
          </div>
        </div>

        {/* Radial ring */}
        <div className="relative h-[288px] w-[288px] sm:h-[312px] sm:w-[312px]">
          {/* Outer guide rings */}
          <div className="absolute inset-0 rounded-full border border-white/15 bg-black/55 shadow-[0_18px_50px_rgba(0,0,0,0.65)]" />
          <div className="absolute inset-8 rounded-full border border-dashed border-white/12" />

          {/* Center readout */}
          <div className="absolute left-1/2 top-1/2 flex h-[116px] w-[116px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-white/20 bg-[#14131A]/95 p-2 text-center shadow-inner">
            <div className="font-display text-lg font-black leading-tight text-white">
              {active.name}
            </div>
            <div className="mt-1 font-mono-num text-[11px] font-bold text-[#F7B93E]">
              DMG {active.damage * active.pellets}
            </div>
            <div className="font-mono-num text-[10px] text-white/55">
              RNG {active.range}
            </div>
          </div>

          {/* Radial weapon slots */}
          {SLOTS.map(({ id, angleDeg, Icon, hint }) => {
            const spec = WEAPON_SPECS[id];
            const rad = (angleDeg * Math.PI) / 180;
            const x = Math.cos(rad) * radius;
            const y = Math.sin(rad) * radius;
            const isSelected = id === current;

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelect(id);
                  onClose();
                }}
                style={{
                  left: `calc(50% + ${x}px)`,
                  top: `calc(50% + ${y}px)`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute flex h-[78px] w-[78px] flex-col items-center justify-center rounded-full border-2 transition-all active:scale-95 cursor-pointer ${
                  isSelected
                    ? 'border-[#F7B93E] bg-[#F7B93E]/25 text-white shadow-[0_0_24px_rgba(247,185,62,0.45)] scale-105'
                    : 'border-white/20 bg-[#1C1B24]/90 text-white/80 hover:border-white/50 hover:bg-[#262532]'
                }`}
              >
                <Icon
                  className="h-5 w-5"
                  style={{ color: isSelected ? spec.color : undefined }}
                />
                <span className="mt-1 text-[10px] font-bold uppercase tracking-wide leading-none">
                  {id}
                </span>
                <span className="text-[9px] text-white/50 leading-tight mt-0.5">
                  {hint}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/20 bg-black/60 px-6 text-xs font-bold uppercase tracking-wider text-white/90 hover:bg-white/15 cursor-pointer"
        >
          <X className="h-4 w-4" />
          Close
        </button>
      </div>
    </div>
  );
}
