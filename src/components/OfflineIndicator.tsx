import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-1/2 z-[65] -translate-x-1/2 flex items-center gap-2 rounded-full bg-amber-500 px-3.5 py-1 text-[11px] font-bold text-[#0A0A0D] shadow-lg">
      <span className="h-2 w-2 rounded-full bg-[#0A0A0D] animate-pulse" />
      <span>Offline — Playing Local Mode</span>
    </div>
  );
}
