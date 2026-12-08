import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  Upload,
  XCircle,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { api } from '../service/api';
import {
  formatDateID,
  formatFileSize,
  formatIDR,
  getOrderStatusMeta,
  type Order,
  type StoreSettings,
} from '../types/marketplace';

interface OrderDetailPageProps {
  orderId: string;
  settings: StoreSettings;
  onBack: () => void;
  onGoLibrary: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function OrderDetailPage({
  orderId,
  settings,
  onBack,
  onGoLibrary,
  onToast,
}: OrderDetailPageProps) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingProductId, setDownloadingProductId] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getOrderDetail(orderId);
      setOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail pesanan.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void fetchOrder();
  }, [fetchOrder]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast('info', 'Disalin ke papan klip.');
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onToast('error', 'Gagal menyalin teks.');
    }
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !order) return;

    if (selectedFile.size > 5 * 1024 * 1024) {
      onToast('error', 'Ukuran bukti pembayaran maksimal 5 MB.');
      return;
    }

    setUploading(true);
    try {
      const res = await api.uploadPaymentProof(order.id, selectedFile);
      setOrder(res.order);
      setSelectedFile(null);
      onToast('success', res.message);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (productId: string) => {
    if (!order) return;
    setDownloadingProductId(productId);
    try {
      const res = await api.requestSignedDownload(order.id, productId);
      onToast(
        'success',
        `Tautan unduhan sementara dibuat (berlaku ${res.expiresInSeconds} detik).`
      );
      const anchor = document.createElement('a');
      anchor.href = res.downloadUrl;
      anchor.download = res.fileName;
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal meminta tautan unduhan.');
    } finally {
      setDownloadingProductId(null);
    }
  };

  const orderSeo = (
    <SeoHead
      title={order ? `Pesanan ${order.orderCode}` : 'Detail Pesanan'}
      description="Pantau status verifikasi pembayaran, unggah bukti transfer, dan unduh berkas digital pesanan Anda."
      siteName={settings.storeName}
      canonicalPath={`/pesanan/${encodeURIComponent(orderId)}`}
      noIndex
    />
  );

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 space-y-4 animate-pulse">
        {orderSeo}
        <div className="h-8 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        {orderSeo}
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Pesanan Tidak Dapat Diakses
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {error || 'Data pesanan tidak ditemukan.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
        >
          Kembali ke Daftar Pesanan
        </button>
      </div>
    );
  }

  const statusMeta = getOrderStatusMeta(order.status);
  const canUploadProof = order.status === 'pending_payment' || order.status === 'rejected';
  const cleanWa = (settings.contactWhatsApp || '').replace(/[^0-9]/g, '');
  const waHref = cleanWa
    ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(
        `Halo Admin ${settings.storeName}, saya ingin mengonfirmasi pesanan ${order.orderCode} senilai ${formatIDR(
          order.totalAmount
        )}.`
      )}`
    : '';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      {orderSeo}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Riwayat Pesanan
        </button>

        <button
          type="button"
          onClick={() => void fetchOrder()}
          className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          Segarkan Status
        </button>
      </div>

      {/* Header Status Pesanan */}
      <div className={`rounded-2xl border p-6 ${statusMeta.bgClass} ${statusMeta.borderClass}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Kode Pesanan:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {order.orderCode}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy('orderCode', order.orderCode)}
                className="text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'orderCode' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                Salin
              </button>
            </div>
            <h1 className={`text-xl font-bold flex items-center gap-2 ${statusMeta.textClass}`}>
              {order.status === 'approved' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : order.status === 'rejected' ? (
                <XCircle className="w-5 h-5" />
              ) : (
                <Clock className="w-5 h-5" />
              )}
              {statusMeta.label}
            </h1>
            <p className="text-sm text-slate-700 dark:text-slate-200">{statusMeta.description}</p>
          </div>

          <div className="sm:text-right">
            <p className="text-xs text-slate-600 dark:text-slate-300">Total Tagihan</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatIDR(order.totalAmount)}
            </p>
          </div>
        </div>

        {order.adminNote && (
          <div className="mt-4 pt-4 border-t border-black/10 dark:border-white/10 text-sm text-slate-800 dark:text-slate-200">
            <span className="font-semibold">Catatan Administrator:</span> {order.adminNote}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Kolom Kiri: Instruksi Pembayaran & Unggah Bukti / Akses Unduhan */}
        <div className="lg:col-span-7 space-y-6">
          {order.status === 'approved' ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Berkas Siap Diunduh
                </h2>
                <button
                  type="button"
                  onClick={onGoLibrary}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Buka Pustaka Unduhan
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Setiap klik menghasilkan tautan unduhan privat baru yang berlaku maksimal 2 menit dan tercatat pada log keamanan akun Anda.
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {order.items.map((item) => (
                  <div
                    key={item.productId}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        {item.format} · {formatFileSize(item.sizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={downloadingProductId === item.productId}
                      onClick={() => void handleDownload(item.productId)}
                      className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      {downloadingProductId === item.productId
                        ? 'Menyiapkan Tautan...'
                        : 'Unduh Berkas'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Instruksi Pembayaran Manual */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Instruksi Pembayaran Manual
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {settings.paymentInstructions}
                </p>

                {settings.bankAccounts.length > 0 ? (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Rekening Transfer Resmi
                    </h3>
                    {settings.bankAccounts.map((bank) => (
                      <div
                        key={bank.id}
                        className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {bank.bankName}
                          </p>
                          <p className="text-base font-mono font-semibold text-indigo-800 dark:text-indigo-400 mt-0.5">
                            {bank.accountNumber}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            a.n. {bank.accountName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy(bank.id, bank.accountNumber)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-center"
                        >
                          {copiedKey === bank.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Salin Nomor
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-4 text-xs text-amber-900 dark:text-amber-200">
                    Administrator belum menambahkan nomor rekening bank pada Pengaturan Toko.
                  </div>
                )}

                {settings.qrisImage && (
                  <div className="space-y-2 pt-2">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Pembayaran QRIS
                    </h3>
                    <div className="max-w-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3">
                      <img
                        src={settings.qrisImage}
                        alt="Kode QRIS Pembayaran"
                        referrerPolicy="no-referrer"
                        className="w-full h-auto rounded-lg"
                      />
                    </div>
                  </div>
                )}

                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Hubungi Admin via WhatsApp
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {/* Form Unggah Bukti Transfer */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Unggah Bukti Transfer
                </h2>

                {canUploadProof ? (
                  <form onSubmit={handleUploadProof} className="space-y-4">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Format yang diizinkan:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        JPG, PNG, WEBP, atau PDF
                      </strong>{' '}
                      dengan ukuran maksimal{' '}
                      <strong className="text-slate-900 dark:text-slate-100">5 MB</strong>. Pastikan
                      tanggal transfer, nominal, dan rekening tujuan terbaca jelas.
                    </p>

                    <label className="block border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-800/40">
                      <Upload className="w-7 h-7 text-blue-600 dark:text-blue-400 mx-auto mb-2" />
                      <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {selectedFile ? selectedFile.name : 'Pilih berkas bukti pembayaran'}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {selectedFile
                          ? formatFileSize(selectedFile.size)
                          : 'Klik untuk memilih file JPG, PNG, WEBP, atau PDF (maks. 5 MB)'}
                      </span>
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        className="sr-only"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={!selectedFile || uploading}
                      className="w-full h-11 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {uploading ? 'Mengunggah Bukti...' : 'Kirim Bukti Pembayaran'}
                    </button>
                  </form>
                ) : (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {order.status === 'awaiting_verification'
                      ? 'Bukti pembayaran Anda sudah terkirim dan sedang dalam antrean verifikasi administrator.'
                      : 'Unggah bukti pembayaran tidak tersedia untuk status pesanan ini.'}
                  </p>
                )}

                {order.paymentProofPreviewUrl && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Bukti yang Diunggah
                    </p>
                    <a
                      href={order.paymentProofPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      <FileText className="w-4 h-4" />
                      Lihat Bukti Pembayaran (Tautan Privat Sementara)
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Kolom Kanan: Rincian Item & Jejak Waktu */}
        <aside className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Rincian Transaksi
          </h2>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {order.items.map((item) => (
              <div key={item.productId} className="py-3 first:pt-0 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.category} · {item.format}
                  </p>
                </div>
                <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                  {formatIDR(item.price)}
                </span>
              </div>
            ))}
          </div>

          <dl className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Pembeli</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                {order.buyerName}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Email</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 text-right">
                {order.buyerEmail}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">WhatsApp / HP</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100 text-right">
                {order.buyerPhone}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Dibuat</dt>
              <dd className="font-mono text-slate-700 dark:text-slate-300 text-right">
                {formatDateID(order.createdAt)}
              </dd>
            </div>
            {order.submittedAt && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Bukti Diunggah</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300 text-right">
                  {formatDateID(order.submittedAt)}
                </dd>
              </div>
            )}
            {order.verifiedAt && (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Diverifikasi</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300 text-right">
                  {formatDateID(order.verifiedAt)}
                </dd>
              </div>
            )}
          </dl>
        </aside>
      </div>
    </div>
  );
}
