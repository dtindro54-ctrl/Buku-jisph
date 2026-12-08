import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Download, HardDriveDownload, Loader2, RotateCcw, X } from 'lucide-react';
import { formatFileSize } from '../types/marketplace';
import { formatTransferSpeed } from '../utils/downloadTracker';
import { EDITORIAL_EASE } from '../utils/motion';

interface LibraryDownloadSummaryProps {
  totalFiles: number;
  completedOnDeviceCount: number;
  activeCount: number;
  overallProgressPercent: number;
  savedBytes: number;
  totalBytes: number;
  combinedSpeedBytesPerSec: number;
  batchRunning: boolean;
  batchCurrentIndex: number;
  batchTotal: number;
  onDownloadAllRemaining: () => void;
  onCancelBatch: () => void;
  onResetDeviceHistory: () => void;
}

export function LibraryDownloadSummary({
  totalFiles,
  completedOnDeviceCount,
  activeCount,
  overallProgressPercent,
  savedBytes,
  totalBytes,
  combinedSpeedBytesPerSec,
  batchRunning,
  batchCurrentIndex,
  batchTotal,
  onDownloadAllRemaining,
  onCancelBatch,
  onResetDeviceHistory,
}: LibraryDownloadSummaryProps) {
  const remainingCount = Math.max(0, totalFiles - completedOnDeviceCount);
  const allCompleted = totalFiles > 0 && remainingCount === 0 && activeCount === 0;
  const clampedPercent = Math.min(100, Math.max(0, Math.round(overallProgressPercent)));

  return (
    <section
      aria-label="Pelacakan progres unduhan pustaka"
      className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <HardDriveDownload className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              Progres Unduhan ke Perangkat
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {batchRunning ? (
              <span>
                Mengunduh antrean berkas{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {batchCurrentIndex} dari {batchTotal}
                </strong>{' '}
                secara langsung ke perangkat Anda...
              </span>
            ) : allCompleted ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Seluruh {totalFiles} berkas pustaka berhasil diunduh ke perangkat ini.
              </span>
            ) : (
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {completedOnDeviceCount} dari {totalFiles}
                </strong>{' '}
                berkas pustaka berhasil diunduh ke perangkat ini
                {activeCount > 0 ? ` · ${activeCount} sedang diunduh` : ''}.
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {batchRunning ? (
            <button
              type="button"
              onClick={onCancelBatch}
              className="h-9 px-3.5 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Hentikan Antrean
            </button>
          ) : remainingCount > 0 ? (
            <button
              type="button"
              disabled={activeCount > 0}
              onClick={onDownloadAllRemaining}
              className="h-9 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500 transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shadow-xs shadow-blue-600/20"
            >
              {activeCount > 0 ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Mengunduh...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Unduh Semua ({remainingCount})
                </>
              )}
            </button>
          ) : null}

          {completedOnDeviceCount > 0 && !batchRunning && activeCount === 0 && (
            <button
              type="button"
              onClick={onResetDeviceHistory}
              title="Atur ulang catatan progres unduhan di perangkat ini"
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Progres
            </button>
          )}
        </div>
      </div>

      {/* Bilah Progres Utama Real-Time */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            Kelengkapan unduhan perangkat
          </span>
          <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
            {clampedPercent}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Progres keseluruhan unduhan berkas pustaka ke perangkat"
          aria-valuenow={clampedPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800/90 overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ width: `${clampedPercent}%` }}
            transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
            className={`h-full rounded-full transition-colors ${
              allCompleted
                ? 'bg-emerald-500 dark:bg-emerald-400'
                : 'bg-blue-600 dark:bg-blue-500'
            }`}
          />
        </div>
      </div>

      {/* Ringkasan Metrik Numerik Tabular */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
        <div>
          <p className="text-slate-500 dark:text-slate-400">Tersimpan di Perangkat</p>
          <p className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
            {completedOnDeviceCount} / {totalFiles} berkas
          </p>
        </div>

        <div>
          <p className="text-slate-500 dark:text-slate-400">Status Transfer Real-Time</p>
          <p className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
            {activeCount > 0 ? (
              <span className="text-blue-700 dark:text-blue-400">
                {activeCount} aktif · {formatTransferSpeed(combinedSpeedBytesPerSec)}
              </span>
            ) : remainingCount === 0 ? (
              <span className="text-emerald-700 dark:text-emerald-400">Lengkap</span>
            ) : (
              `${remainingCount} belum diunduh`
            )}
          </p>
        </div>

        <div>
          <p className="text-slate-500 dark:text-slate-400">Volume Data Terunduh</p>
          <p className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-slate-100">
            {formatFileSize(savedBytes)}{' '}
            <span className="font-normal text-slate-400 dark:text-slate-500">
              / {formatFileSize(totalBytes)}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
