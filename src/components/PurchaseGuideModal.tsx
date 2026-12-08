import React, { useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Lock,
  LogIn,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';

interface PurchaseGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName?: string;
}

const STEPS = [
  {
    number: '01',
    title: 'Masuk dengan Akun Google & Pilih Produk',
    description:
      'Jelajahi katalog berkas digital. Pembelian dan riwayat unduhan terikat langsung pada akun Google terverifikasi Anda agar akses berkas hanya dapat dibuka oleh pemilik transaksi.',
    icon: LogIn,
  },
  {
    number: '02',
    title: 'Checkout & Penguncian Nominal Tagihan',
    description:
      'Isi nama lengkap dan nomor WhatsApp aktif. Server akan membaca ulang harga resmi dari database, menguncinya sebagai snapshot pesanan, dan menerbitkan kode pesanan unik (format PUD-...).',
    icon: CreditCard,
  },
  {
    number: '03',
    title: 'Transfer Manual & Unggah Bukti Pembayaran',
    description:
      'Lakukan transfer sesuai nominal tepat ke rekening bank resmi atau QRIS toko yang tertera di halaman pesanan. Unggah bukti pembayaran berformat JPG, PNG, WEBP, atau PDF (maksimal 5 MB).',
    icon: Upload,
  },
  {
    number: '04',
    title: 'Verifikasi Mutasi Dana oleh Administrator',
    description:
      'Status pesanan berubah menjadi Menunggu Verifikasi Admin. Administrator memeriksa mutasi dana masuk secara nyata terlebih dahulu. Bila bukti kurang jelas atau nominal belum sesuai, admin akan menolak beserta catatan perbaikan.',
    icon: ShieldCheck,
  },
  {
    number: '05',
    title: 'Unduh Berkas Melalui Tautan Sementara (2 Menit)',
    description:
      'Setelah pembayaran disetujui (status Approved), berkas otomatis tersedia di Pustaka Unduhan. Setiap klik Unduh menghasilkan tautan privat baru yang berlaku maksimal 2 menit dan tercatat pada log keamanan.',
    icon: Download,
  },
];

export function PurchaseGuideModal({
  isOpen,
  onClose,
  storeName = 'Pusat Unduhan Digital',
}: PurchaseGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header Modal */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
              <BookOpen className="w-4 h-4" />
              <span>{storeName}</span>
            </div>
            <h2 id="purchase-guide-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Panduan Pembelian & Verifikasi Manual
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ikuti 5 langkah berikut agar proses verifikasi pembayaran hingga pengunduhan berkas
              berjalan lancar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan pembelian"
            className="w-9 h-9 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Isi Langkah-langkah */}
        <div className="p-6 overflow-y-auto space-y-6">
          <ol className="space-y-5">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  className="flex items-start gap-4 pb-5 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                        {step.number}.
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {step.title}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Ringkasan Ketentuan Keamanan */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Ketentuan Penting Transaksi
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <span>
                  Tidak ada pengunduhan sebelum pembayaran diverifikasi dan disetujui oleh
                  administrator.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Tautan unduhan bersifat privat dan otomatis kedaluwarsa setelah 2 menit; Anda
                  selalu dapat membuat tautan baru dari Pustaka Unduhan kapan saja.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Apabila bukti pembayaran ditolak, periksa catatan admin di halaman detail pesanan
                  dan unggah ulang bukti transfer yang valid.
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer Modal */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/90 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Saya Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
