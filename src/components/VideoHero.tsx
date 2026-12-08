import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Film,
  Globe,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import heroAtelierImg from '../assets/images/hero_digital_atelier_1795784104704.jpg';
import { useLanguage } from '../context/LanguageContext';
import { getCopy } from '../data/translations';
import { formatIDR, formatUSD, type Product, type StoreSettings } from '../types/marketplace';
import { BookCoverArtwork } from './BookCoverArtwork';

interface VideoHeroProps {
  storeName?: string;
  settings?: StoreSettings;
  products: Product[];
  isAdmin?: boolean;
  onViewProduct: (product: Product) => void;
  onOpenDiscover: () => void;
  onOpenPublisher?: () => void;
  onOpenGuide: () => void;
  onOpenAdminVideoSettings?: () => void;
}

function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function VideoHero({
  storeName,
  settings,
  products,
  isAdmin = false,
  onViewProduct,
  onOpenDiscover,
  onOpenPublisher,
  onOpenGuide,
  onOpenAdminVideoSettings,
}: VideoHeroProps) {
  const { lang } = useLanguage();
  const copy = getCopy(lang);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const [heroImgError, setHeroImgError] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const promoVideoUrl = settings?.promoVideoUrl?.trim() || '';
  const hasActiveVideo = Boolean(settings?.promoVideoEnabled && promoVideoUrl && !videoError);

  useEffect(() => {
    setVideoError(false);
    setCurrentTime(0);
    setDuration(0);
  }, [promoVideoUrl]);

  useEffect(() => {
    const el = videoRef.current;
    if (!hasActiveVideo || !el) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      el.pause();
      setIsPlaying(false);
      return;
    }

    el.muted = true;
    setIsMuted(true);
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [hasActiveVideo, promoVideoUrl]);

  const featuredProduct = useMemo(() => {
    const linkedId = settings?.promoVideoProductId?.trim();
    if (!linkedId) return null;
    return products.find((p) => p.id === linkedId || p.slug === linkedId) || null;
  }, [products, settings?.promoVideoProductId]);

  const headline =
    hasActiveVideo && settings?.promoVideoTitle?.trim()
      ? settings.promoVideoTitle.trim()
      : `${copy.hero.titleLine1} ${copy.hero.titleLine2}`;

  const subtitle =
    hasActiveVideo && settings?.promoVideoSubtitle?.trim()
      ? settings.promoVideoSubtitle.trim()
      : copy.hero.subtitle;

  const ctaLabel =
    hasActiveVideo && settings?.promoVideoCtaLabel?.trim()
      ? settings.promoVideoCtaLabel.trim()
      : featuredProduct
      ? lang === 'en'
        ? 'View Featured Title'
        : 'Lihat Karya Unggulan'
      : copy.hero.ctaExplore;

  const posterUrl = settings?.promoVideoPosterUrl?.trim() || heroAtelierImg;
  const brand = storeName || 'Bina Mandiri Press';

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && el.paused) {
      void el.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (nextSeconds: number) => {
    const el = videoRef.current;
    if (!el || !Number.isFinite(nextSeconds)) return;
    el.currentTime = nextSeconds;
    setCurrentTime(nextSeconds);
  };

  const handleFullscreen = () => {
    const target = videoRef.current || frameRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    if (typeof target.requestFullscreen === 'function') {
      void target.requestFullscreen().catch(() => {});
    }
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <section
      aria-label={hasActiveVideo ? 'Featured Video Showcase' : 'Publisher Catalog Hero'}
      className="relative overflow-hidden bg-white dark:bg-[#0D111A] border-b border-slate-200/80 dark:border-slate-800/80"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 w-[560px] h-[560px] rounded-full bg-blue-500/[0.06] dark:bg-blue-500/[0.07] blur-3xl"
      />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-16">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Kolom Teks & Aksi Utama */}
          <div
            className={
              hasActiveVideo
                ? 'lg:col-span-5 flex flex-col justify-center space-y-6'
                : 'lg:col-span-6 flex flex-col justify-center space-y-6'
            }
          >
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
              {hasActiveVideo ? (
                <>
                  <Film className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'en' ? 'Featured Video' : 'Sorotan Video'} · {brand}
                  </span>
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{copy.hero.eyebrow}</span>
                </>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.12]">
              {headline}
            </h1>

            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              {subtitle}
            </p>

            {/* Kartu Mini Produk Unggulan Tertaut */}
            {hasActiveVideo && featuredProduct && (
              <button
                type="button"
                onClick={() => onViewProduct(featuredProduct)}
                className="group w-full text-left rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-[#111622] hover:border-blue-300 dark:hover:border-blue-700/80 p-3 flex items-center gap-3.5 transition-colors cursor-pointer"
              >
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-900 shrink-0">
                  <BookCoverArtwork product={featuredProduct} variant="compact" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                    {featuredProduct.isbn ? `ISBN ${featuredProduct.isbn}` : featuredProduct.format}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    {featuredProduct.name}
                  </p>
                  <p className="text-xs font-mono font-bold tabular-nums text-slate-700 dark:text-slate-200 mt-0.5">
                    {featuredProduct.fulfillmentType === 'amazon_kdp' || lang === 'en'
                      ? featuredProduct.priceUsd
                        ? formatUSD(featuredProduct.priceUsd)
                        : formatIDR(featuredProduct.price)
                      : formatIDR(featuredProduct.price)}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {hasActiveVideo && featuredProduct ? (
                <>
                  <button
                    type="button"
                    onClick={() => onViewProduct(featuredProduct)}
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors shadow-sm shadow-blue-600/20 whitespace-nowrap cursor-pointer"
                  >
                    {ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#katalog-produk"
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
                  >
                    {copy.hero.ctaExplore}
                  </a>
                </>
              ) : (
                <>
                  <a
                    href="#katalog-produk"
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors shadow-sm shadow-blue-600/20 whitespace-nowrap"
                  >
                    {ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={onOpenPublisher || onOpenDiscover}
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    {copy.hero.ctaPublisher}
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{copy.hero.statBooks}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>{copy.hero.statChannels}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>{copy.hero.statOrcid}</span>
            </div>
          </div>

          {/* Kolom Media: Pemutar Video Iklan atau Visual Editorial */}
          <div className={hasActiveVideo ? 'lg:col-span-7 flex flex-col justify-center' : 'lg:col-span-6'}>
            {hasActiveVideo ? (
              <div
                ref={frameRef}
                className="group relative w-full aspect-video rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-slate-950 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.45)] dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)]"
              >
                <video
                  ref={videoRef}
                  src={promoVideoUrl}
                  poster={posterUrl}
                  loop
                  muted={isMuted}
                  playsInline
                  preload="metadata"
                  onClick={togglePlay}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur)) setDuration(dur);
                  }}
                  onTimeUpdate={(e) => {
                    setCurrentTime(e.currentTarget.currentTime);
                  }}
                  onError={() => setVideoError(true)}
                  className="w-full h-full object-cover cursor-pointer"
                />

                {isMuted && (
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={lang === 'en' ? 'Unmute video' : 'Aktifkan suara video iklan'}
                    className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-950/75 hover:bg-slate-950/90 backdrop-blur-md border border-white/15 text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5 text-blue-400" />
                    <span>{lang === 'en' ? 'Unmute' : 'Aktifkan Suara'}</span>
                  </button>
                )}

                {!isPlaying && (
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={lang === 'en' ? 'Play video' : 'Putar video iklan'}
                    className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-blue-600/95 hover:bg-blue-500 text-white shadow-lg shadow-slate-950/50 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                  >
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </button>
                )}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent pt-10 pb-3.5 px-4 space-y-2">
                  <div className="relative flex items-center">
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.1}
                      value={duration > 0 ? currentTime : 0}
                      aria-label="Seek video"
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      style={{
                        background: `linear-gradient(to right, #3b82f6 ${progressPercent}%, rgba(255,255,255,0.25) ${progressPercent}%)`,
                      }}
                      className="w-full h-1 rounded-full appearance-none cursor-pointer accent-blue-500"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 text-white">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={isMuted ? 'Unmute' : 'Mute'}
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>

                      <span className="font-mono text-[11px] tabular-nums text-slate-200 pl-1">
                        {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {isAdmin && onOpenAdminVideoSettings && (
                        <button
                          type="button"
                          onClick={onOpenAdminVideoSettings}
                          className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-slate-100 transition-colors cursor-pointer"
                        >
                          {lang === 'en' ? 'Change Video' : 'Ganti Video'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleFullscreen}
                        aria-label="Fullscreen"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="relative h-full min-h-[260px] sm:min-h-[320px] rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-900 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.3)] dark:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.65)]">
                {!heroImgError ? (
                  <img
                    src={heroAtelierImg}
                    alt="Bina Mandiri Press digital reading desk and editorial publications"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-800 via-[#111622] to-slate-950" />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-blue-300">
                      https://binamandiri.my.id
                    </p>
                    <p className="text-xs sm:text-sm font-medium text-slate-100 mt-0.5">
                      {lang === 'en'
                        ? 'Amazon KDP Global Editions · Indonesian ISBN Books · Dual-Voice MP3 Audiobooks'
                        : 'Edisi Global Amazon KDP · Buku Ber-ISBN Indonesia · Audiobook MP3 Studio Dual-Voice'}
                    </p>
                  </div>
                  {isAdmin && onOpenAdminVideoSettings && (
                    <button
                      type="button"
                      onClick={onOpenAdminVideoSettings}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-xs font-semibold text-white transition-colors self-start sm:self-auto whitespace-nowrap cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-blue-300" />
                      {lang === 'en' ? 'Set Promo Video' : 'Pasang Video Iklan'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Strip 3 Jalur Distribusi & Pembelian */}
        <div className="mt-10 pt-8 border-t border-slate-200/80 dark:border-slate-800/80">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                  01
                </span>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'Indonesian Direct Orders (IDR)' : 'Pembelian Lokal (IDR & QRIS)'}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-7">
                {lang === 'en'
                  ? 'Manual bank transfer or QRIS verification for Indonesian digital editions and MP3 audiobooks with private download links.'
                  : 'Transfer bank atau QRIS dengan verifikasi manual admin dan tautan unduhan privat 2 menit di Pustaka Anda.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                  02
                </span>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'en' ? 'Amazon KDP Global Editions' : 'Edisi Global Amazon.com'}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-7">
                {lang === 'en'
                  ? 'English-language Paperback & Kindle editions fulfilled directly on Amazon.com in full KDP Select compliance.'
                  : 'Novel berbahasa Inggris (Paperback & Kindle) diarahkan langsung ke Amazon.com sesuai aturan KDP Select.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    03
                  </span>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'en' ? 'Verified ISBN & ORCID Author' : 'Katalog Ber-ISBN & ORCID'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'en' ? 'Buying guide →' : 'Panduan lengkap →'}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-7">
                {lang === 'en'
                  ? 'Published by Bina Mandiri Press with official ISBN metadata, free chapter previews, and ORCID author verification.'
                  : 'Diterbitkan resmi oleh Bina Mandiri Press lengkap dengan ISBN, cuplikan Bab 1 gratis, dan tautan ORCID penulis.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
