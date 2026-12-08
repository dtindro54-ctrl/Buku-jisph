import React, { useState } from 'react';
import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
  onToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function PWAInstallButton({ variant = 'header', onToast }: PWAInstallButtonProps) {
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const { lang } = useLanguage();
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  const handleInstallClick = async () => {
    if (canPromptInstall) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        onToast?.(
          'success',
          lang === 'en'
            ? 'Bina Mandiri Press web app is being installed on your device.'
            : 'Aplikasi Bina Mandiri Press sedang dipasang di perangkat Anda.'
        );
      }
      return;
    }
    setGuideModalOpen(true);
  };

  if (isInstalled) {
    if (variant === 'header') {
      return null;
    }
    return (
      <div className="inline-flex items-center gap-2 h-11 px-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300 text-sm font-semibold">
        <Check className="w-4 h-4" />
        {lang === 'en' ? 'Installed on Device' : 'Sudah Terinstal di Perangkat'}
      </div>
    );
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          title={lang === 'en' ? 'Install Bina Mandiri Press App' : 'Instal Aplikasi Bina Mandiri Press'}
          className="inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-xl border border-blue-200/90 dark:border-blue-800/70 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">Install App</span>
          <span className="xl:hidden">App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 active:scale-[0.98] transition-all cursor-pointer shadow-sm shadow-blue-600/20"
        >
          <Smartphone className="w-4 h-4" />
          {canPromptInstall
            ? lang === 'en'
              ? 'Install App Now'
              : 'Instal Aplikasi Sekarang'
            : lang === 'en'
            ? 'Add to Home Screen Guide'
            : 'Cara Instal ke Layar Utama'}
        </button>
      )}

      {guideModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pwa-install-guide-title"
                  className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50"
                >
                  {lang === 'en' ? 'Install Bina Mandiri Press' : 'Instal Bina Mandiri Press'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'en'
                    ? 'Open the catalog and your digital library directly from your home screen or desktop.'
                    : 'Akses katalog buku dan pustaka digital lebih cepat langsung dari layar utama atau desktop.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideModalOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">01.</span>
                  <span>
                    {lang === 'en' ? (
                      <>Tap the <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Share</strong> icon in Safari.</>
                    ) : (
                      <>Ketuk ikon <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Bagikan (Share)</strong> di Safari.</>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">02.</span>
                  <span>
                    {lang === 'en'
                      ? 'Scroll down and choose Add to Home Screen.'
                      : 'Gulir ke bawah lalu pilih Tambahkan ke Layar Utama (Add to Home Screen).'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">03.</span>
                  <span>
                    {lang === 'en'
                      ? 'Tap Add in the top-right corner to finish.'
                      : 'Ketuk Tambah di sudut kanan atas untuk menyelesaikan instalasi.'}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">01.</span>
                  <span>
                    {lang === 'en'
                      ? 'Open binamandiri.my.id in Google Chrome, Microsoft Edge, or Brave.'
                      : 'Buka binamandiri.my.id di browser Google Chrome, Microsoft Edge, atau Brave.'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">02.</span>
                  <span>
                    {lang === 'en'
                      ? 'Click the Install App icon in the address bar (or open the browser menu on Android and tap Add to Home Screen).'
                      : 'Klik ikon Instal Aplikasi di bilah alamat (atau buka menu browser Android lalu pilih Tambahkan ke layar utama).'}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">03.</span>
                  <span>
                    {lang === 'en'
                      ? 'Confirm Install to run Bina Mandiri Press as a standalone app.'
                      : 'Konfirmasi Instal untuk menjalankan Bina Mandiri Press dalam mode aplikasi penuh.'}
                  </span>
                </li>
              </ol>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideModalOpen(false)}
                className="h-9 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                {lang === 'en' ? 'Got it' : 'Mengerti'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
