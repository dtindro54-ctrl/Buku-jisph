import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, FileText, Lock, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { SeoHead } from './SeoHead';
import { useLanguage } from '../context/LanguageContext';
import { PUBLISHER_INFO } from '../data/translations';
import { EDITORIAL_EASE } from '../utils/motion';

export type PolicyTabKey = 'privacy' | 'terms' | 'delivery';

interface LegalPoliciesModalProps {
  isOpen?: boolean;
  asPage?: boolean;
  initialTab?: PolicyTabKey;
  onClose?: () => void;
  onBack?: () => void;
}

export function LegalPoliciesModal({
  isOpen = false,
  asPage = false,
  initialTab = 'privacy',
  onClose,
  onBack,
}: LegalPoliciesModalProps) {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<PolicyTabKey>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!asPage && isOpen) {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose?.();
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
    return undefined;
  }, [asPage, isOpen, onClose]);

  const tabs: Array<{ key: PolicyTabKey; label: string; icon: React.ReactNode }> = [
    {
      key: 'privacy',
      label: lang === 'en' ? 'Privacy Policy' : 'Kebijakan Privasi',
      icon: <Lock className="w-3.5 h-3.5" />,
    },
    {
      key: 'terms',
      label: lang === 'en' ? 'Terms of Service' : 'Syarat & Ketentuan',
      icon: <FileText className="w-3.5 h-3.5" />,
    },
    {
      key: 'delivery',
      label:
        lang === 'en'
          ? 'Digital Delivery & Refund'
          : 'Pengiriman Digital & Pengembalian Dana',
      icon: <RefreshCw className="w-3.5 h-3.5" />,
    },
  ];

  const renderPolicyBody = () => {
    if (activeTab === 'privacy') {
      return lang === 'en' ? (
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Privacy Policy — Bina Mandiri Press
          </h3>
          <p>
            <strong>Bina Mandiri Press</strong> ({PUBLISHER_INFO.domain}) respects your privacy and
            collects only the minimum information required to process digital orders, verify manual
            payments, and provide secure access to your personal download library.
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Google Sign-In Data:</strong> When you sign in with Google, we store your
              name, email address, and profile identifier solely to bind your order history and
              private download tokens to your account.
            </li>
            <li>
              <strong>Payment Verification Proofs:</strong> Manual IDR transfer/QRIS receipts
              uploaded during Indonesian checkout are stored in private server storage accessible
              only to authorized Bina Mandiri Press administrators for order verification.
            </li>
            <li>
              <strong>External Retailers:</strong> Clicking outbound purchase links to Amazon.com,
              Lulu.com, Gumroad, or Payhip transitions you to those third-party platforms governed
              by their respective privacy policies.
            </li>
            <li>
              <strong>Data Removal Requests:</strong> You may request correction or deletion of your
              account records at any time by emailing{' '}
              <a
                href={`mailto:${PUBLISHER_INFO.email}`}
                className="text-blue-600 dark:text-blue-400 hover:underline font-mono"
              >
                {PUBLISHER_INFO.email}
              </a>
              .
            </li>
          </ul>
        </div>
      ) : (
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Kebijakan Privasi — Bina Mandiri Press
          </h3>
          <p>
            <strong>Bina Mandiri Press</strong> ({PUBLISHER_INFO.domain}) menghargai privasi setiap
            pembaca dan hanya mengumpulkan data minimal yang diperlukan untuk memproses pesanan,
            memverifikasi pembayaran manual, serta mengamankan akses pustaka unduhan Anda.
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Data Login Google:</strong> Nama, alamat email, dan identitas akun Google
              digunakan khusus untuk menautkan riwayat pesanan dan tautan unduhan privat ke akun
              Anda.
            </li>
            <li>
              <strong>Bukti Pembayaran Manual:</strong> Foto atau PDF bukti transfer IDR / QRIS
              disimpan di penyimpanan privat dan hanya dapat diakses oleh administrator resmi Bina
              Mandiri Press untuk keperluan verifikasi dana.
            </li>
            <li>
              <strong>Tautan Platform Eksternal:</strong> Pembelian melalui Amazon.com, Lulu.com,
              atau kanal internasional tunduk pada kebijakan privasi masing-masing penyedia.
            </li>
            <li>
              <strong>Permintaan Hapus Data:</strong> Anda dapat mengajukan koreksi atau penghapusan
              data akun kapan saja melalui email{' '}
              <a
                href={`mailto:${PUBLISHER_INFO.email}`}
                className="text-blue-600 dark:text-blue-400 hover:underline font-mono"
              >
                {PUBLISHER_INFO.email}
              </a>
              .
            </li>
          </ul>
        </div>
      );
    }

    if (activeTab === 'terms') {
      return lang === 'en' ? (
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Terms of Service — Bina Mandiri Press
          </h3>
          <p>
            By accessing <strong>{PUBLISHER_INFO.domain}</strong> or purchasing any literary work
            published by Bina Mandiri Press, you agree to the following terms:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Personal Non-Commercial License:</strong> All eBooks (PDF/EPUB) and MP3
              audiobooks purchased directly from Bina Mandiri Press are licensed strictly for
              personal, non-commercial reading and listening. Unauthorized redistribution, public
              re-uploading, or commercial resale is prohibited.
            </li>
            <li>
              <strong>Amazon KDP Select Exclusivity Compliance:</strong> Titles enrolled in Amazon
              KDP Select (such as <em>Five Working Days</em> and{' '}
              <em>The Honorary Teacher at the End of the Bridge</em>) are distributed exclusively via
              Amazon.com for Kindle/digital formats. Bina Mandiri Press does not host or distribute
              direct eBook downloads outside Amazon for KDP Select titles.
            </li>
            <li>
              <strong>Copyright &amp; Attribution:</strong> All literary works, cover designs, audio
              recordings, and bonus original soundtracks remain the intellectual property of{' '}
              {PUBLISHER_INFO.authorName} and Bina Mandiri Press.
            </li>
            <li>
              <strong>Official Secretariat:</strong> {PUBLISHER_INFO.address}.
            </li>
          </ul>
        </div>
      ) : (
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Syarat &amp; Ketentuan — Bina Mandiri Press
          </h3>
          <p>
            Dengan mengakses <strong>{PUBLISHER_INFO.domain}</strong> atau membeli karya terbitan
            Bina Mandiri Press, Anda menyetujui ketentuan berikut:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Lisensi Penggunaan Pribadi:</strong> Seluruh eBook dan paket Audiobook MP3
              yang dibeli langsung di Bina Mandiri Press dilisensikan khusus untuk penggunaan
              pribadi. Dilarang menyebarluaskan ulang, mengunggah ke situs publik, atau menjual
              kembali berkas tanpa izin tertulis penerbit.
            </li>
            <li>
              <strong>Kepatuhan Eksklusivitas Amazon KDP Select:</strong> Buku yang terdaftar pada
              Amazon KDP Select (termasuk <em>Five Working Days</em> dan{' '}
              <em>The Honorary Teacher at the End of the Bridge</em>) hanya dibeli melalui
              Amazon.com. Bina Mandiri Press tidak menyediakan unduhan eBook langsung di luar Amazon
              untuk judul-judul tersebut.
            </li>
            <li>
              <strong>Hak Cipta:</strong> Seluruh naskah buku, ilustrasi, rekaman suara narator, dan
              bonus lagu tema (OST) dilindungi hak cipta atas nama {PUBLISHER_INFO.authorName} dan
              Bina Mandiri Press.
            </li>
            <li>
              <strong>Sekretariat Penerbit:</strong> {PUBLISHER_INFO.address}.
            </li>
          </ul>
        </div>
      );
    }

    return lang === 'en' ? (
      <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Digital Delivery &amp; Refund Policy
        </h3>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Indonesian Direct Orders (IDR):</strong> After uploading a manual bank transfer
            or QRIS receipt, our admin verifies payment (typically within 1–12 business hours). Once
            approved, your files unlock permanently inside your account’s <em>Download Library</em>{' '}
            via time-limited private links (valid 2 minutes per click, renewable anytime).
          </li>
          <li>
            <strong>International Orders (USD):</strong> Worldwide orders placed via Amazon.com,
            Lulu.com, Gumroad, or Payhip are fulfilled and refunded under the respective marketplace’s
            buyer protection policy. Direct international inquiries via{' '}
            <span className="font-mono">{PUBLISHER_INFO.email}</span> receive verified delivery
            instructions within 24 hours.
          </li>
          <li>
            <strong>Refund Eligibility:</strong> Because digital eBooks and MP3 archives cannot be
            physically returned once accessed, refunds are granted if (a) a duplicate payment
            occurred, (b) the file is corrupted and cannot be replaced within 48 hours, or (c) the
            order is cancelled before approval and before any download link is generated.
          </li>
          <li>
            <strong>Support Contact:</strong> Send your order code to{' '}
            <a
              href={`mailto:${PUBLISHER_INFO.email}`}
              className="text-blue-600 dark:text-blue-400 hover:underline font-mono"
            >
              {PUBLISHER_INFO.email}
            </a>{' '}
            within 7 days of purchase for prompt assistance.
          </li>
        </ul>
      </div>
    ) : (
      <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Kebijakan Pengiriman Digital &amp; Pengembalian Dana
        </h3>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Pengiriman Produk Digital (IDR):</strong> Setelah Anda mengunggah bukti transfer
            bank atau QRIS, administrator Bina Mandiri Press memverifikasi dana masuk (umumnya 1–12
            jam kerja). Setelah disetujui, berkas terbuka di menu <em>Pustaka Unduhan</em> akun Anda
            melalui tautan privat sekali pakai (berlaku 2 menit per klik dan dapat dibuat ulang
            kapan saja).
          </li>
          <li>
            <strong>Pesanan Internasional (Amazon.com / Lulu.com / USD):</strong> Pengiriman cetak
            maupun Kindle serta pengembalian dana untuk pesanan di Amazon.com atau Lulu.com
            mengikuti kebijakan resmi platform tersebut.
          </li>
          <li>
            <strong>Ketentuan Pengembalian Dana (Refund):</strong> Karena produk digital tidak dapat
            dikembalikan setelah diunduh, pengembalian dana diberikan apabila terjadi: (a) transfer
            ganda, (b) berkas rusak dan tidak dapat diganti dalam 2×24 jam, atau (c) pembatalan
            pesanan sebelum status disetujui dan sebelum tautan unduhan digunakan.
          </li>
          <li>
            <strong>Layanan Bantuan:</strong> Sertakan kode pesanan Anda ke{' '}
            <a
              href={`mailto:${PUBLISHER_INFO.email}`}
              className="text-blue-600 dark:text-blue-400 hover:underline font-mono"
            >
              {PUBLISHER_INFO.email}
            </a>{' '}
            maksimal 7 hari sejak transaksi.
          </li>
        </ul>
      </div>
    );
  };

  const innerCard = (
    <div className="bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xl">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#0D111A]">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              {lang === 'en' ? 'Legal & Store Policies' : 'Kebijakan Resmi & Legalitas'}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {PUBLISHER_INFO.name} · binamandiri.my.id
            </p>
          </div>
        </div>
        {!asPage && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close policy dialog' : 'Tutup dialog kebijakan'}
            className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Tab Selector */}
      <div className="px-6 pt-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-blue-600 text-blue-700 dark:text-blue-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="p-6 sm:p-8 max-h-[65vh] overflow-y-auto">{renderPolicyBody()}</div>
    </div>
  );

  if (asPage) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20 space-y-6">
        <SeoHead
          title={
            lang === 'en'
              ? 'Privacy Policy, Terms & Digital Delivery — Bina Mandiri Press'
              : 'Kebijakan Privasi, Syarat & Pengiriman Digital — Bina Mandiri Press'
          }
          description={
            lang === 'en'
              ? 'Official Privacy Policy, Terms of Service, Amazon KDP Select compliance notice, and Digital Delivery & Refund Policy of Bina Mandiri Press.'
              : 'Kebijakan Privasi, Syarat & Ketentuan, kepatuhan Amazon KDP Select, serta Kebijakan Pengiriman Digital & Pengembalian Dana Bina Mandiri Press.'
          }
          siteName={PUBLISHER_INFO.name}
          canonicalPath="/kebijakan"
        />
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {lang === 'en' ? 'Back to Catalog' : 'Kembali ke Katalog'}
          </button>
        )}
        {innerCard}
      </div>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'en' ? 'Legal Policies' : 'Kebijakan Resmi'}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl"
          >
            {innerCard}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
