import React, { useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Globe2,
  Lock,
  LogIn,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface PurchaseGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName?: string;
}

const STEPS_ID = [
  {
    number: '01',
    title: 'Pilih Jalur Pembelian: Global (Amazon/Lulu/USD) atau Lokal (IDR)',
    description:
      'Novel berbahasa Inggris (KDP Select) dibeli langsung melalui Amazon.com (Paperback & Kindle). Untuk eBook Indonesia ber-ISBN & Audiobook MP3, pembaca global dapat memilih jalur Worldwide USD / Lulu.com, sementara pembaca Indonesia dapat melanjutkan checkout transfer/QRIS manual.',
    icon: Globe2,
  },
  {
    number: '02',
    title: 'Masuk dengan Akun Google (Khusus Unduhan Langsung)',
    description:
      'Pembelian unduhan langsung dan riwayat pustaka terikat pada akun Google terverifikasi Anda agar akses berkas hanya dapat dibuka oleh pemilik transaksi.',
    icon: LogIn,
  },
  {
    number: '03',
    title: 'Checkout & Penguncian Nominal Tagihan IDR',
    description:
      'Isi nama lengkap dan nomor WhatsApp aktif. Sistem mengunci harga resmi sebagai snapshot pesanan dan menerbitkan kode pesanan unik.',
    icon: CreditCard,
  },
  {
    number: '04',
    title: 'Transfer Manual / QRIS & Verifikasi Administrator',
    description:
      'Lakukan transfer sesuai nominal tepat ke rekening bank resmi atau QRIS penerbit lalu unggah bukti bayar (JPG, PNG, WEBP, atau PDF maks. 5 MB). Administrator memeriksa mutasi dana nyata sebelum menyetujui akses.',
    icon: Upload,
  },
  {
    number: '05',
    title: 'Unduh Berkas Melalui Tautan Privat Sementara (2 Menit)',
    description:
      'Setelah status disetujui (Approved), berkas otomatis terbuka di Pustaka Unduhan. Setiap klik Unduh menghasilkan tautan privat baru yang berlaku 2 menit dan tercatat pada log keamanan.',
    icon: Download,
  },
];

const STEPS_EN = [
  {
    number: '01',
    title: 'Choose Your Channel: Amazon.com KDP, Lulu.com, or Direct Digital',
    description:
      'English ISBN novels enrolled in Amazon KDP Select are purchased directly on Amazon.com (Paperback & Kindle). Indonesian print editions are available on Lulu.com, while Indonesian eBooks & Studio MP3 Audiobooks support Worldwide USD or local IDR checkout.',
    icon: Globe2,
  },
  {
    number: '02',
    title: 'Worldwide USD Orders via PayPal (International Readers)',
    description:
      'In EN mode, click "Buy Worldwide via PayPal" on eligible Indonesian eBooks ($4.99 USD) or Studio MP3 Audiobooks ($6.99 USD). Include the title in your PayPal note or forward your receipt to support@binamandiri.my.id to receive your private download link within 24 hours.',
    icon: ShieldCheck,
  },
  {
    number: '03',
    title: 'Sign In with Google (Indonesian Direct Downloads)',
    description:
      'For local IDR digital orders, sign in with your verified Google account so your purchase history and private library remain locked exclusively to your account.',
    icon: LogIn,
  },
  {
    number: '04',
    title: 'Manual Bank Transfer / QRIS & Admin Verification (IDR)',
    description:
      'Transfer the exact IDR total to the official bank account or QRIS shown at checkout and upload your receipt (JPG, PNG, WEBP, or PDF up to 5 MB). An administrator verifies actual incoming funds before approving.',
    icon: Upload,
  },
  {
    number: '05',
    title: 'Download via Private 2-Minute Signed Links',
    description:
      'Once approved, your files unlock inside My Library. Every download generates a fresh private link valid for 120 seconds, and you can re-generate links anytime at no extra cost.',
    icon: Download,
  },
];

export function PurchaseGuideModal({
  isOpen,
  onClose,
  storeName = 'Bina Mandiri Press',
}: PurchaseGuideModalProps) {
  const { lang } = useLanguage();
  const steps = lang === 'en' ? STEPS_EN : STEPS_ID;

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
            <h2
              id="purchase-guide-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {lang === 'en'
                ? 'Global & Local Purchasing Guide'
                : 'Panduan Pembelian Global & Verifikasi Manual'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'en'
                ? 'How international and Indonesian readers order ISBN books, Amazon KDP editions, and studio MP3 audiobooks.'
                : 'Panduan resmi pemesanan edisi Amazon.com, Lulu.com, serta alur verifikasi transfer manual IDR hingga pengunduhan berkas.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close purchasing guide' : 'Tutup panduan pembelian'}
            className="w-9 h-9 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Isi Langkah-langkah */}
        <div className="p-6 overflow-y-auto space-y-6">
          <ol className="space-y-5">
            {steps.map((step) => {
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
              {lang === 'en' ? 'Important Publishing & Security Terms' : 'Ketentuan Penting Transaksi'}
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'Amazon KDP Select titles are fulfilled exclusively on Amazon.com with zero direct eBook downloads outside Amazon.'
                    : 'Buku terdaftar Amazon KDP Select hanya dipenuhi melalui Amazon.com tanpa unduhan eBook langsung di luar Amazon.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'Direct digital download links are private and expire after 2 minutes; you may generate a new link from My Library anytime.'
                    : 'Tautan unduhan bersifat privat dan otomatis kedaluwarsa setelah 2 menit; Anda selalu dapat membuat tautan baru dari Pustaka Unduhan kapan saja.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'Need assistance with worldwide USD or local IDR orders? Contact support@binamandiri.my.id.'
                    : 'Butuh bantuan pemesanan global USD atau unggah ulang bukti transfer IDR? Hubungi support@binamandiri.my.id.'}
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
            {lang === 'en' ? 'Got It' : 'Saya Mengerti'}
          </button>
        </div>
      </div>
    </div>
  );
}
