import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-500/15 dark:bg-amber-950/70 border-b border-amber-300/70 dark:border-amber-800/70 px-4 py-2 text-center"
    >
      <p className="inline-flex items-center justify-center gap-2 text-xs font-medium text-amber-900 dark:text-amber-200">
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>
          Anda sedang luring (offline). Halaman yang tersimpan tetap dapat dilihat, namun transaksi
          dan pencarian memerlukan koneksi internet.
        </span>
      </p>
    </div>
  );
}
