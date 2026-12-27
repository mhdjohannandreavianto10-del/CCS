import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center justify-center gap-1.5 font-bold uppercase tracking-wider transition-all cursor-pointer ${
          compact
            ? 'min-h-[36px] border border-emerald-400/50 bg-emerald-500/20 px-3 text-[10px] text-emerald-200 hover:bg-emerald-500/35'
            : 'min-h-[44px] w-full rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 text-xs text-emerald-200 hover:bg-emerald-500/30'
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center justify-center gap-1.5 font-bold uppercase tracking-wider transition-all cursor-pointer ${
            compact
              ? 'min-h-[36px] border border-white/25 bg-white/10 px-3 text-[10px] text-white hover:bg-white/20'
              : 'min-h-[44px] w-full rounded-xl border border-white/20 bg-white/10 px-4 text-xs text-white hover:bg-white/20'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>Add to Home</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#121218] p-5 text-white shadow-2xl">
              <h3 className="font-display text-2xl font-black tracking-wide">Install Thief Bavon</h3>
              <p className="mt-2 text-xs text-white/75 leading-relaxed">
                1. Tap <strong>Share</strong> in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[40px] w-full rounded-xl bg-white text-xs font-black uppercase tracking-wider text-[#0A0A0D] cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
