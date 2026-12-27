import { Check, Shield, UserRound, X, Zap } from 'lucide-react';
import { CHARACTER_SPECS, CharacterId } from '../game/types';

interface CharacterModalProps {
  current: CharacterId;
  onSelect: (id: CharacterId) => void;
  onClose: () => void;
}

export function CharacterModal({ current, onSelect, onClose }: CharacterModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#121218] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <UserRound className="h-5 w-5 text-[#F7B93E]" />
            <h2 className="font-display text-3xl font-black tracking-wide leading-none">
              Characters
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label="Close character picker"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-5">
          {CHARACTER_SPECS.map((c) => {
            const active = c.id === current;
            const speedPct = Math.round(c.speedBonus * 100);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelect(c.id);
                  onClose();
                }}
                className={`relative flex flex-col items-start rounded-xl border p-3.5 text-left transition-all active:scale-[0.98] cursor-pointer ${
                  active
                    ? 'border-white bg-white/12 shadow-[0_0_20px_rgba(255,255,255,0.12)]'
                    : 'border-white/12 bg-white/[0.04] hover:bg-white/[0.09]'
                }`}
              >
                {active && (
                  <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#121218]">
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                )}

                {/* Stylized avatar bust */}
                <div
                  className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 shadow-inner"
                  style={{ backgroundColor: c.jacketColor }}
                >
                  <div className="relative flex flex-col items-center">
                    <div
                      className="h-4 w-4 rounded-full border border-black/30"
                      style={{ backgroundColor: c.skinColor }}
                    >
                      <div
                        className="h-1.5 w-full rounded-t-full"
                        style={{ backgroundColor: c.hairColor }}
                      />
                    </div>
                    <div
                      className="mt-0.5 h-3.5 w-6 rounded-t-md"
                      style={{ backgroundColor: c.shirtColor }}
                    />
                  </div>
                </div>

                <div className="font-display text-xl font-black tracking-wide leading-none">
                  {c.name}
                </div>
                <div className="text-[11px] font-medium text-white/60 mt-0.5">
                  {c.role}
                </div>

                <div className="mt-3 flex w-full items-center justify-between text-[10px] font-mono-num text-white/75 border-t border-white/10 pt-2">
                  <span className="flex items-center gap-1">
                    <Zap className="h-3 w-3 text-[#FDE047]" />
                    {speedPct}%
                  </span>
                  <span className="flex items-center gap-1">
                    <Shield className="h-3 w-3 text-[#38BDF8]" />
                    +{c.armorBonus}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="border-t border-white/10 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-white text-xs font-black uppercase tracking-wider text-[#121218] hover:bg-white/90 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
