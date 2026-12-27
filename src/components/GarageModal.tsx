import { ArrowLeft, Check, Shield, Wrench, Zap } from 'lucide-react';
import { PAINT_SWATCHES } from '../game/storage';
import { SaveData } from '../game/types';

interface GarageModalProps {
  save: SaveData;
  onClose: () => void;
  onBuyUpgrade: (kind: 'engine' | 'armor' | 'weapon') => void;
  onSelectCar: (car: 'coupe' | 'cabrio' | 'muscle') => void;
  onSelectPaint: (hex: string) => void;
  onPlay: () => void;
}

const STARTER_CARS: Array<{ id: 'coupe' | 'cabrio' | 'muscle'; name: string; desc: string; cost: number }> = [
  { id: 'coupe', name: 'Veloce GT', desc: 'Top speed coupe', cost: 0 },
  { id: 'cabrio', name: 'Ocean Spyder', desc: 'Open-top agility', cost: 0 },
  { id: 'muscle', name: 'Solana V8', desc: 'Heavy drift torque', cost: 2500 },
];

const UPGRADE_COSTS = [1000, 2200, 4000];

export function GarageModal({ save, onClose, onBuyUpgrade, onSelectCar, onSelectPaint, onPlay }: GarageModalProps) {
  const upgrades = [
    { id: 'engine' as const, label: 'Engine Tune', desc: '+10% speed & launch', level: save.upgrades.engine, Icon: Zap },
    { id: 'armor' as const, label: 'Body Armor', desc: '+35 max armor & health', level: save.upgrades.armor, Icon: Shield },
    { id: 'weapon' as const, label: 'Sidearm Kit', desc: 'Faster fire & damage', level: save.upgrades.weapon, Icon: Wrench },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#17151C] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
              aria-label="Back to title"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="font-display text-3xl font-black tracking-wide leading-none">
                Ocean Garage
              </h2>
              <p className="text-xs text-white/60 mt-0.5">Customize your ride and street gear</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-white/50">Cash</div>
            <div className="font-mono-num text-xl font-bold text-[#4ADE80]">${save.cash.toLocaleString()}</div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Starter Ride */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-3">Starter Ride</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {STARTER_CARS.map((car) => {
                const owned = save.unlockedCars.includes(car.id);
                const active = save.starterCar === car.id;
                const affordable = save.cash >= car.cost;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => onSelectCar(car.id)}
                    disabled={!owned && !affordable}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#F7B93E] bg-[#F7B93E]/15'
                        : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                    } ${!owned && !affordable ? 'opacity-45 cursor-not-allowed' : ''}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-display text-xl font-bold tracking-wide">{car.name}</span>
                      {active && <Check className="h-4 w-4 text-[#F7B93E]" />}
                    </div>
                    <span className="text-xs text-white/60 mt-0.5">{car.desc}</span>
                    <span className="font-mono-num text-xs font-bold mt-2 text-amber-200">
                      {owned ? (active ? 'Equipped' : 'Owned') : `$${car.cost.toLocaleString()}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Paint Swatches */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-3">Paint Finish</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PAINT_SWATCHES.map((swatch) => {
                const active = save.starterPaint === swatch.hex;
                const canAfford = active || swatch.cost === 0 || save.cash >= swatch.cost;
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => onSelectPaint(swatch.hex)}
                    disabled={!canAfford}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all cursor-pointer ${
                      active ? 'border-[#F7B93E] bg-[#F7B93E]/12' : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                    } ${!canAfford ? 'opacity-45 cursor-not-allowed' : ''}`}
                  >
                    <span
                      className="h-7 w-7 shrink-0 rounded-full border border-white/25"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <div className="text-left min-w-0">
                      <div className="text-xs font-semibold truncate">{swatch.name}</div>
                      <div className="font-mono-num text-[11px] text-white/60">
                        {active ? 'Active' : swatch.cost === 0 ? 'Free' : `$${swatch.cost}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Permanent Upgrades */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-3">Upgrades</h3>
            <div className="space-y-2.5">
              {upgrades.map(({ id, label, desc, level, Icon }) => {
                const maxed = level >= 3;
                const cost = maxed ? 0 : UPGRADE_COSTS[level];
                const canBuy = !maxed && save.cash >= cost;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-amber-300">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{label}</div>
                        <div className="text-xs text-white/60 truncate">{desc}</div>
                        <div className="flex items-center gap-1 mt-1.5">
                          {[0, 1, 2].map((seg) => (
                            <span
                              key={seg}
                              className={`h-1.5 w-6 rounded-full ${seg < level ? 'bg-[#F7B93E]' : 'bg-white/15'}`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBuyUpgrade(id)}
                      disabled={!canBuy}
                      className={`min-h-[40px] rounded-lg px-4 text-xs font-bold font-mono-num whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        maxed
                          ? 'bg-white/10 text-white/50 cursor-default'
                          : canBuy
                            ? 'bg-[#F7B93E] text-[#141118] hover:bg-amber-300'
                            : 'bg-white/10 text-white/40 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? 'MAX' : `$${cost.toLocaleString()}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 px-5 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-white/15 px-5 text-sm font-semibold text-white/85 hover:bg-white/10 transition-colors cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            onClick={onPlay}
            className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#FF6B57] to-[#F59E0B] px-7 text-sm font-bold uppercase tracking-wider text-[#141118] hover:brightness-105 transition-transform active:scale-[0.98] cursor-pointer"
          >
            Roll Out
          </button>
        </div>
      </div>
    </div>
  );
}
