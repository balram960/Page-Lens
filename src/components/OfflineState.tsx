import { WifiOff } from 'lucide-react';

export function OfflineState() {
  return (
    <div className="animate-fade-in flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-950/40 px-4 py-3">
      <WifiOff className="h-5 w-5 shrink-0 text-amber-300" />
      <div className="text-sm">
        <p className="font-medium text-amber-100">You are offline</p>
        <p className="text-amber-200/70">PageLens cannot fetch pages without a network connection. Reconnect to run audits.</p>
      </div>
    </div>
  );
}
