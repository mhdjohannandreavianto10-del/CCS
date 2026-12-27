import { Utensils, X } from 'lucide-react';
import { FOOD_MENU } from '../game/types';

interface FoodMenuModalProps {
  cash: number;
  companionName: string | null;
  onOrder: (itemId: string) => void;
  onClose: () => void;
}

export function FoodMenuModal({ cash, companionName, onOrder, onClose }: FoodMenuModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-orange-400/35 bg-[#171210] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-orange-500/15 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Utensils className="h-5 w-5 text-orange-400" />
            <div>
              <h2 className="font-display text-2xl font-black leading-none">Bavon Burger &amp; Grill</h2>
              <p className="text-[11px] text-amber-200/80">
                {companionName ? `Eating together with ${companionName}` : 'Fresh off the grill · Restore HP'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-2">
          {FOOD_MENU.map((item) => {
            const affordable = cash >= item.price;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!affordable}
                onClick={() => onOrder(item.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                  affordable
                    ? 'border-white/12 bg-white/[0.05] hover:border-orange-400 hover:bg-orange-500/12'
                    : 'border-white/5 bg-white/[0.02] opacity-45 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">{item.name}</div>
                  <div className="text-[11px] text-white/60">{item.desc} · <span className="text-emerald-300">+{item.heal} HP</span></div>
                </div>
                <span className="font-mono-num text-sm font-black text-amber-300">${item.price}</span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-white/10 px-4 py-3 flex items-center justify-between text-xs">
          <span className="font-mono-num text-[#4ADE80] font-bold">Cash ${cash.toLocaleString()}</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 px-4 py-1.5 font-bold hover:bg-white/20 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
