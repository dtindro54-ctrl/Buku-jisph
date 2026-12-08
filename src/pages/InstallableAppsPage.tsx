import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SeoHead } from '../components/SeoHead';
import {
  INSTALLABLE_APPS,
  INSTALLABLE_APP_CATEGORIES,
  INSTALLABLE_PLATFORMS,
} from '../data/installableApps';
import type { InstallablePlatform } from '../types/marketplace';
import { EDITORIAL_EASE, SPRING_INDICATOR } from '../utils/motion';

interface InstallableAppsPageProps {
  storeName: string;
  onBackCatalog: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function InstallableAppsPage({
  storeName,
  onBackCatalog,
  onToast,
}: InstallableAppsPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('Semua Platform');
  const [query, setQuery] = useState('');

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSTALLABLE_APPS.filter((app) => {
      const matchCat = selectedCategory === 'Semua' || app.category === selectedCategory;
      const matchPlatform =
        selectedPlatform === 'Semua Platform' ||
        app.platforms.includes(selectedPlatform as InstallablePlatform);
      const matchQuery =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.tagline.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        app.developer.toLowerCase().includes(q);
      return matchCat && matchPlatform && matchQuery;
    });
  }, [selectedCategory, selectedPlatform, query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-20 space-y-10">
      <SeoHead
        title="Aplikasi Siap Instal"
        description={`Instal aplikasi web ${storeName} ke perangkat Anda dan unduh koleksi aplikasi desktop, Android, serta utilitas resmi pilihan yang aman dan gratis.`}
        siteName={storeName}
        canonicalPath="/aplikasi"
      />

      {/* Breadcrumb kembali */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackCatalog}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Katalog
        </button>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {INSTALLABLE_APPS.length} Aplikasi Terverifikasi + PWA
        </span>
      </div>

      {/* Hero Editorial + Kartu Instalasi PWA Situs Ini */}
      <section className="rounded-3xl bg-white dark:bg-[#111622] border border-slate-200/90 dark:border-slate-800/90 p-6 sm:p-10 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
              Pusat Instalasi Aplikasi
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950 dark:text-slate-50 leading-tight">
              Instal Aplikasi Web &amp; Perangkat Lunak Pilihan dari Situs Ini
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Pasang <strong>{storeName || 'Pusat Unduhan Digital'}</strong> langsung ke layar
              utama ponsel atau desktop Anda sebagai aplikasi mandiri (PWA), dan jelajahi direktori
              aplikasi pendamping resmi untuk membuka dokumen PDF, arsip ZIP, media, hingga desain
              grafis.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <PWAInstallButton variant="card" onToast={onToast} />
              <a
                href="#direktori-aplikasi"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D111A] text-slate-800 dark:text-slate-200 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Laptop className="w-4 h-4" />
                Lihat Direktori Aplikasi
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-slate-50 dark:bg-[#0B0F18] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Download className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                  {storeName || 'Pusat Unduhan Digital'} App
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Progressive Web App · Android · iOS · Windows · macOS
                </p>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Tampil layar penuh seperti aplikasi asli tanpa bilah alamat browser yang sempit.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <WifiOff className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Halaman inti tersimpan dalam cache lokal sehingga memuat sangat cepat bahkan saat
                  sinyal lemah.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Pembaruan katalog, fitur baru, dan peningkatan keamanan otomatis tanpa instal ulang.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Direktori Aplikasi Resmi Siap Unduh & Instal */}
      <section id="direktori-aplikasi" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800/80 pb-5">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-[26px] font-semibold text-slate-950 dark:text-slate-50">
              Direktori Aplikasi Pendamping Resmi
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Rekomendasi perangkat lunak legal, gratis, dan tepercaya untuk membantu Anda membuka,
              menyunting, dan mengelola seluruh berkas digital yang Anda unduh.
            </p>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari aplikasi, misal PDF, ZIP, video..."
              aria-label="Cari aplikasi siap instal"
              className="w-full h-10 pl-10 pr-9 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian aplikasi"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Baris Filter Kategori & Platform */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Kategori aplikasi">
            {INSTALLABLE_APP_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`relative h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'bg-white dark:bg-[#111622] text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="apps-category-pill"
                      transition={SPRING_INDICATOR}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-slate-950 dark:bg-blue-600"
                    />
                  )}
                  <span className="relative z-10">{category}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="platform-filter-select"
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Platform:
            </label>
            <select
              id="platform-filter-select"
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="h-9 px-3 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              {INSTALLABLE_PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {platform}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid Kartu Aplikasi */}
        {filteredApps.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tidak ada aplikasi yang cocok dengan filter saat ini.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Coba ubah kata kunci pencarian, kategori, atau sistem operasi yang dipilih.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Semua');
                setSelectedPlatform('Semua Platform');
                setQuery('');
              }}
              className="inline-flex items-center h-9 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${selectedCategory}|${selectedPlatform}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
            >
              {filteredApps.map((app, index) => (
                <motion.article
                  key={app.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.26,
                    delay: Math.min(index * 0.035, 0.22),
                    ease: EDITORIAL_EASE,
                  }}
                  className="flex flex-col rounded-2xl bg-white dark:bg-[#111622] border border-slate-200/90 dark:border-slate-800/90 p-5 sm:p-6 hover:border-blue-300 dark:hover:border-blue-700/70 transition-colors"
                >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {app.category}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-slate-50 mt-1">
                      {app.name}
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 text-right shrink-0">
                    {app.developer}
                  </span>
                </div>

                <p className="text-xs font-medium text-slate-700 dark:text-slate-200 mt-2.5 leading-relaxed">
                  {app.tagline}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {app.description}
                </p>

                {/* Keunggulan singkat */}
                <ul className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {app.highlights.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {/* Metadata Platform & Lisensi */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Platform:
                    </span>{' '}
                    <span className="font-mono">{app.platforms.join(' · ')}</span>
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Lisensi:
                    </span>{' '}
                    {app.license}
                  </p>
                </div>

                {/* Tombol Aksi Unduh & Situs Resmi */}
                <div className="mt-5 pt-2 flex items-center gap-2.5">
                  <a
                    href={app.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh &amp; Instal
                  </a>
                  <a
                    href={app.officialSite}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Buka situs resmi ${app.name}`}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                  >
                    <span>Resmi</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                </motion.article>
              ))}
            </motion.div>
          </AnimatePresence>
        )}

        {/* Catatan Keamanan Tautan Resmi */}
        <div className="rounded-2xl bg-slate-100/80 dark:bg-[#0D111A] border border-slate-200/80 dark:border-slate-800/80 p-4 sm:p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Tautan Unduhan Resmi &amp; Terverifikasi HTTPS
            </p>
            <p className="mt-0.5">
              Seluruh tombol unduh di halaman ini mengarah langsung ke portal rilis resmi pengembang
              asli tanpa repackaging atau iklan pihak ketiga, sehingga Anda selalu menerima versi
              terbaru yang aman.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
