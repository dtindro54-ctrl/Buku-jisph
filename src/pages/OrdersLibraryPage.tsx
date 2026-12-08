import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Lock,
  LogIn,
  Package,
  RefreshCw,
  X,
} from 'lucide-react';
import { LibraryDownloadSummary } from '../components/LibraryDownloadSummary';
import { SeoHead } from '../components/SeoHead';
import { useAuth } from '../context/AuthContext';
import { api } from '../service/api';
import {
  formatDateID,
  formatFileSize,
  formatIDR,
  getOrderStatusMeta,
  type DownloadLog,
  type Order,
  type OrderItemSnapshot,
} from '../types/marketplace';
import {
  clearDeviceDownloads,
  formatTransferSpeed,
  loadDeviceDownloads,
  saveDeviceDownloads,
  streamDownloadToDevice,
  type ActiveDownloadState,
  type DeviceDownloadRecord,
} from '../utils/downloadTracker';
import { EDITORIAL_EASE } from '../utils/motion';

interface OrdersLibraryPageProps {
  initialTab: 'orders' | 'library';
  storeName?: string;
  onOpenOrder: (orderId: string) => void;
  onGoCatalog: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

interface LibraryEntry {
  key: string;
  order: Order;
  item: OrderItemSnapshot;
}

export function OrdersLibraryPage({
  initialTab,
  storeName,
  onOpenOrder,
  onGoCatalog,
  onToast,
}: OrdersLibraryPageProps) {
  const { sessionUser, loading: authLoading, loginWithGoogle } = useAuth();
  const [activeTab, setActiveTab] = useState<'orders' | 'library'>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [approvedOrders, setApprovedOrders] = useState<Order[]>([]);
  const [downloadLogs, setDownloadLogs] = useState<DownloadLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Pelacakan unduhan real-time per berkas & histori perangkat lokal
  const [deviceDownloads, setDeviceDownloads] = useState<Record<string, DeviceDownloadRecord>>({});
  const [activeDownloads, setActiveDownloads] = useState<Record<string, ActiveDownloadState>>({});
  const [batchState, setBatchState] = useState<{
    running: boolean;
    currentIndex: number;
    total: number;
  }>({ running: false, currentIndex: 0, total: 0 });

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const batchCancelledRef = useRef(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (sessionUser?.uid) {
      setDeviceDownloads(loadDeviceDownloads(sessionUser.uid));
    } else {
      setDeviceDownloads({});
    }
  }, [sessionUser?.uid]);

  useEffect(() => {
    return () => {
      batchCancelledRef.current = true;
      for (const controller of abortControllersRef.current.values()) {
        controller.abort();
      }
      abortControllersRef.current.clear();
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!sessionUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [ordersRes, libRes] = await Promise.all([api.getMyOrders(), api.getLibrary()]);
      setOrders(ordersRes.orders);
      setApprovedOrders(libRes.approvedOrders);
      setDownloadLogs(libRes.downloadLogs);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat riwayat akun.');
    } finally {
      setLoading(false);
    }
  }, [sessionUser, onToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const libraryEntries = useMemo<LibraryEntry[]>(() => {
    return approvedOrders.flatMap((order) =>
      order.items.map((item) => ({
        key: `${order.id}:${item.productId}`,
        order,
        item,
      }))
    );
  }, [approvedOrders]);

  const serverLoggedKeys = useMemo(() => {
    const set = new Set<string>();
    for (const log of downloadLogs) {
      set.add(`${log.orderId}:${log.productId}`);
    }
    return set;
  }, [downloadLogs]);

  const progressMetrics = useMemo(() => {
    const totalFiles = libraryEntries.length;
    let completedOnDeviceCount = 0;
    let activeCount = 0;
    let savedBytes = 0;
    let totalBytes = 0;
    let combinedSpeedBytesPerSec = 0;
    let totalFraction = 0;

    for (const entry of libraryEntries) {
      const itemSize = Math.max(0, entry.item.sizeBytes || 0);
      totalBytes += itemSize;

      const deviceRec = deviceDownloads[entry.key];
      const active = activeDownloads[entry.key];
      const isInFlight = active && (active.phase === 'preparing' || active.phase === 'downloading');

      if (isInFlight) {
        activeCount += 1;
        combinedSpeedBytesPerSec += active.speedBytesPerSec || 0;
        const fraction =
          active.phase === 'preparing' ? 0.05 : Math.min(0.99, Math.max(0, active.percent / 100));
        totalFraction += deviceRec ? 1 : fraction;
        if (deviceRec) {
          completedOnDeviceCount += 1;
          savedBytes += deviceRec.sizeBytes || itemSize;
        } else {
          savedBytes += Math.min(itemSize || active.totalBytes, active.receivedBytes);
        }
      } else if (deviceRec) {
        completedOnDeviceCount += 1;
        totalFraction += 1;
        savedBytes += deviceRec.sizeBytes || itemSize;
      }
    }

    const overallProgressPercent =
      totalFiles > 0 ? Math.min(100, (totalFraction / totalFiles) * 100) : 0;

    return {
      totalFiles,
      completedOnDeviceCount,
      activeCount,
      overallProgressPercent,
      savedBytes,
      totalBytes,
      combinedSpeedBytesPerSec,
    };
  }, [libraryEntries, deviceDownloads, activeDownloads]);

  const markDownloadedOnDevice = useCallback(
    (entry: LibraryEntry, fileName: string, finalBytes: number) => {
      if (!sessionUser?.uid) return;
      setDeviceDownloads((prev) => {
        const existing = prev[entry.key];
        const next: Record<string, DeviceDownloadRecord> = {
          ...prev,
          [entry.key]: {
            key: entry.key,
            orderId: entry.order.id,
            productId: entry.item.productId,
            fileName,
            sizeBytes: finalBytes || entry.item.sizeBytes,
            completedAt: new Date().toISOString(),
            downloadCount: (existing?.downloadCount || 0) + 1,
          },
        };
        saveDeviceDownloads(sessionUser.uid, next);
        return next;
      });
    },
    [sessionUser?.uid]
  );

  const handleCancelSingleDownload = (key: string) => {
    const controller = abortControllersRef.current.get(key);
    if (controller) {
      controller.abort();
      abortControllersRef.current.delete(key);
    }
    setActiveDownloads((prev) => ({
      ...prev,
      [key]: {
        phase: 'cancelled',
        percent: 0,
        receivedBytes: 0,
        totalBytes: prev[key]?.totalBytes || 0,
        speedBytesPerSec: 0,
      },
    }));
  };

  const handleDownloadEntry = useCallback(
    async (entry: LibraryEntry, silentToast = false): Promise<boolean> => {
      const { key, order, item } = entry;
      const existingActive = activeDownloads[key];
      if (
        existingActive &&
        (existingActive.phase === 'preparing' || existingActive.phase === 'downloading')
      ) {
        return false;
      }

      const controller = new AbortController();
      abortControllersRef.current.set(key, controller);

      setActiveDownloads((prev) => ({
        ...prev,
        [key]: {
          phase: 'preparing',
          percent: 0,
          receivedBytes: 0,
          totalBytes: item.sizeBytes || 0,
          speedBytesPerSec: 0,
        },
      }));

      try {
        const signed = await api.requestSignedDownload(order.id, item.productId);
        if (controller.signal.aborted) return false;

        setActiveDownloads((prev) => ({
          ...prev,
          [key]: {
            phase: 'downloading',
            percent: 2,
            receivedBytes: 0,
            totalBytes: item.sizeBytes || 0,
            speedBytesPerSec: 0,
          },
        }));

        const { finalBytes } = await streamDownloadToDevice({
          downloadUrl: signed.downloadUrl,
          fileName: signed.fileName,
          expectedSizeBytes: item.sizeBytes,
          signal: controller.signal,
          onProgress: ({ percent, receivedBytes, totalBytes, speedBytesPerSec }) => {
            setActiveDownloads((prev) => ({
              ...prev,
              [key]: {
                phase: 'downloading',
                percent,
                receivedBytes,
                totalBytes,
                speedBytesPerSec,
              },
            }));
          },
        });

        setActiveDownloads((prev) => ({
          ...prev,
          [key]: {
            phase: 'completed',
            percent: 100,
            receivedBytes: finalBytes || item.sizeBytes,
            totalBytes: finalBytes || item.sizeBytes,
            speedBytesPerSec: 0,
          },
        }));

        markDownloadedOnDevice(entry, signed.fileName, finalBytes);
        if (!silentToast) {
          onToast('success', `"${item.name}" berhasil diunduh ke perangkat Anda.`);
        }

        // Perbarui log unduhan di latar belakang tanpa memicu loading penuh
        api
          .getLibrary()
          .then((libRes) => {
            setDownloadLogs(libRes.downloadLogs);
          })
          .catch(() => {
            // Abaikan error penyegaran latar belakang
          });

        return true;
      } catch (err) {
        if (controller.signal.aborted) {
          if (!silentToast) {
            onToast('info', `Unduhan "${item.name}" dibatalkan.`);
          }
          return false;
        }
        const message = err instanceof Error ? err.message : 'Gagal mengunduh berkas.';
        setActiveDownloads((prev) => ({
          ...prev,
          [key]: {
            phase: 'error',
            percent: 0,
            receivedBytes: 0,
            totalBytes: item.sizeBytes || 0,
            speedBytesPerSec: 0,
            error: message,
          },
        }));
        if (!silentToast) {
          onToast('error', message);
        }
        return false;
      } finally {
        abortControllersRef.current.delete(key);
      }
    },
    [activeDownloads, markDownloadedOnDevice, onToast]
  );

  const handleDownloadAllRemaining = async () => {
    const queue = libraryEntries.filter((entry) => !deviceDownloads[entry.key]);
    if (queue.length === 0) return;

    batchCancelledRef.current = false;
    setBatchState({ running: true, currentIndex: 1, total: queue.length });

    let successCount = 0;
    for (let i = 0; i < queue.length; i++) {
      if (batchCancelledRef.current) break;
      setBatchState({ running: true, currentIndex: i + 1, total: queue.length });
      const ok = await handleDownloadEntry(queue[i], true);
      if (ok) successCount += 1;
    }

    setBatchState({ running: false, currentIndex: 0, total: 0 });
    if (batchCancelledRef.current) {
      onToast(
        'info',
        `Antrean unduhan dihentikan (${successCount} berkas berhasil tersimpan ke perangkat).`
      );
    } else if (successCount > 0) {
      onToast(
        'success',
        `${successCount} dari ${queue.length} berkas berhasil diunduh ke perangkat Anda.`
      );
    }
  };

  const handleCancelBatch = () => {
    batchCancelledRef.current = true;
    for (const controller of abortControllersRef.current.values()) {
      controller.abort();
    }
    abortControllersRef.current.clear();
  };

  const handleResetDeviceHistory = () => {
    if (!sessionUser?.uid) return;
    clearDeviceDownloads(sessionUser.uid);
    setDeviceDownloads({});
    setActiveDownloads({});
    onToast('info', 'Catatan progres unduhan di perangkat ini telah diatur ulang.');
  };

  const pageSeo = (
    <SeoHead
      title={activeTab === 'orders' ? 'Riwayat Pembelian' : 'Pustaka Unduhan'}
      description={
        activeTab === 'orders'
          ? 'Pantau status verifikasi pembayaran dan riwayat pesanan berkas digital Anda.'
          : 'Akses dan unduh kembali berkas digital yang telah disetujui secara aman dengan pelacakan progres real-time.'
      }
      siteName={storeName}
      canonicalPath={activeTab === 'orders' ? '/pesanan' : '/pustaka'}
      noIndex
    />
  );

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        {pageSeo}
        <div className="h-48 rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-800 skeleton-shimmer" />
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        {pageSeo}
        <div className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Masuk untuk Melihat Pesanan &amp; Pustaka
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Riwayat pembelian dan berkas digital yang sudah disetujui hanya dapat diakses oleh
            pemilik akun.
          </p>
          <button
            type="button"
            onClick={() => void loginWithGoogle().catch((e) => onToast('error', e.message))}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Masuk dengan Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      {pageSeo}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            {activeTab === 'orders' ? 'Riwayat Pembelian' : 'Pustaka Unduhan'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Akun:{' '}
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {sessionUser.email}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Riwayat Pesanan ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'library'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Pustaka Unduhan ({libraryEntries.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Segarkan data"
            className="h-10 w-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-800 skeleton-shimmer"
            />
          ))}
        </div>
      ) : activeTab === 'orders' ? (
        orders.length === 0 ? (
          <div className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Belum Ada Pesanan
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Mulai jelajahi katalog berkas digital untuk melakukan pembelian pertama Anda.
            </p>
            <button
              type="button"
              onClick={onGoCatalog}
              className="h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
            >
              Lihat Katalog
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const meta = getOrderStatusMeta(order.status);
              return (
                <div
                  key={order.id}
                  className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {order.orderCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatDateID(order.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {order.items.map((i) => i.name).join(', ')}
                    </h3>
                    {order.adminNote && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Catatan admin: {order.adminNote}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                    <div className="md:text-right">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Total</p>
                      <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatIDR(order.totalAmount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order.id)}
                      className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                    >
                      {order.status === 'pending_payment' || order.status === 'rejected'
                        ? 'Bayar / Unggah Bukti'
                        : 'Lihat Detail'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-6">
          {libraryEntries.length === 0 ? (
            <div className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
              <Download className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Pustaka Unduhan Masih Kosong
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Berkas digital akan otomatis muncul di sini setelah pembayaran Anda diverifikasi dan
                disetujui oleh administrator.
              </p>
            </div>
          ) : (
            <>
              {/* Panel Pelacakan Progres Unduhan Keseluruhan Real-Time */}
              <LibraryDownloadSummary
                totalFiles={progressMetrics.totalFiles}
                completedOnDeviceCount={progressMetrics.completedOnDeviceCount}
                activeCount={progressMetrics.activeCount}
                overallProgressPercent={progressMetrics.overallProgressPercent}
                savedBytes={progressMetrics.savedBytes}
                totalBytes={progressMetrics.totalBytes}
                combinedSpeedBytesPerSec={progressMetrics.combinedSpeedBytesPerSec}
                batchRunning={batchState.running}
                batchCurrentIndex={batchState.currentIndex}
                batchTotal={batchState.total}
                onDownloadAllRemaining={() => void handleDownloadAllRemaining()}
                onCancelBatch={handleCancelBatch}
                onResetDeviceHistory={handleResetDeviceHistory}
              />

              {/* Daftar Berkas Pustaka dengan Progress Bar Real-Time per File */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {libraryEntries.map((entry) => {
                  const { key, order, item } = entry;
                  const transfer = activeDownloads[key];
                  const deviceRecord = deviceDownloads[key];
                  const loggedOnAccount = serverLoggedKeys.has(key);

                  const isPreparing = transfer?.phase === 'preparing';
                  const isDownloading = transfer?.phase === 'downloading';
                  const isBusy = isPreparing || isDownloading;
                  const hasError = transfer?.phase === 'error';

                  return (
                    <div
                      key={key}
                      className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-blue-700 dark:text-blue-400">
                            {item.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono uppercase">{item.format}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatFileSize(item.sizeBytes)}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {item.name}
                        </h3>

                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          Pesanan {order.orderCode} · Disetujui {formatDateID(order.verifiedAt)}
                        </p>

                        {/* Status Tersimpan di Perangkat (Unboxed) */}
                        <div className="pt-1 text-xs">
                          {deviceRecord ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              Tersimpan di perangkat ({formatDateID(deviceRecord.completedAt)})
                            </span>
                          ) : loggedOnAccount ? (
                            <span className="text-slate-500 dark:text-slate-400">
                              Pernah diunduh di perangkat lain · Belum tersimpan di perangkat ini
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">
                              Belum diunduh ke perangkat ini
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Bilah Progres Real-Time per Berkas */}
                      {(isBusy || transfer?.phase === 'completed' || hasError) && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                          {hasError ? (
                            <div
                              role="alert"
                              className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-400"
                            >
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                              <span className="leading-relaxed">{transfer.error}</span>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                                  {isPreparing
                                    ? 'Menyiapkan tautan privat aman...'
                                    : isDownloading
                                    ? `Mengunduh · ${formatFileSize(transfer.receivedBytes)} / ${formatFileSize(
                                        transfer.totalBytes || item.sizeBytes
                                      )}`
                                    : 'Unduhan selesai ke perangkat'}
                                </span>
                                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                                  {isPreparing
                                    ? '...'
                                    : isDownloading
                                    ? `${transfer.percent}% · ${formatTransferSpeed(
                                        transfer.speedBytesPerSec
                                      )}`
                                    : '100%'}
                                </span>
                              </div>

                              <div
                                role="progressbar"
                                aria-label={`Progres unduhan ${item.name}`}
                                aria-valuenow={isPreparing ? 15 : transfer.percent}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                              >
                                {isPreparing ? (
                                  <div className="h-full w-full bg-blue-500/35 skeleton-shimmer" />
                                ) : (
                                  <motion.div
                                    initial={false}
                                    animate={{ width: `${transfer.percent}%` }}
                                    transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
                                    className={`h-full rounded-full ${
                                      transfer.phase === 'completed'
                                        ? 'bg-emerald-500 dark:bg-emerald-400'
                                        : 'bg-blue-600 dark:bg-blue-500'
                                    }`}
                                  />
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                          Tautan berlaku maks. 2 menit
                        </span>

                        <div className="flex items-center gap-2 shrink-0">
                          {isBusy ? (
                            <button
                              type="button"
                              onClick={() => handleCancelSingleDownload(key)}
                              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer whitespace-nowrap"
                            >
                              <X className="w-3.5 h-3.5" />
                              Batal
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={batchState.running}
                              onClick={() => void handleDownloadEntry(entry)}
                              className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-55 ${
                                deviceRecord
                                  ? 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D111A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                                  : 'bg-blue-600 text-white hover:bg-blue-500 shadow-xs shadow-blue-600/20'
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              {hasError
                                ? 'Coba Lagi'
                                : deviceRecord
                                ? 'Unduh Ulang'
                                : 'Unduh'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Riwayat Log Unduhan Pelanggan */}
          {downloadLogs.length > 0 && (
            <div className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Riwayat Aktivitas Unduhan
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Waktu Unduh</th>
                      <th className="py-2.5 pr-4 font-semibold">ID Pesanan</th>
                      <th className="py-2.5 font-semibold">ID Produk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-slate-700 dark:text-slate-300">
                    {downloadLogs.slice(0, 15).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 pr-4">{formatDateID(log.downloadedAt)}</td>
                        <td className="py-2.5 pr-4">{log.orderId}</td>
                        <td className="py-2.5">{log.productId}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
