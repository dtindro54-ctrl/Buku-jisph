import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenText,
  Check,
  ExternalLink,
  Headphones,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShoppingBag,
  Volume2,
} from 'lucide-react';
import { api, ApiError } from '../service/api';
import {
  formatDateID,
  formatFileSize,
  formatIDR,
  formatUSD,
  type Product,
} from '../types/marketplace';
import { EDITORIAL_EASE } from '../utils/motion';

type ReaderTheme = 'light' | 'sepia' | 'dark';
type ReaderFont = 'serif' | 'sans';
type TtsVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Zephyr';

interface ReadingModeOverlayProps {
  isOpen: boolean;
  product: Product;
  storeName?: string;
  autoStartAudio?: boolean;
  onClose: () => void;
  onBuy: (product: Product) => void;
}

interface AiBriefState {
  targetAudience: string;
  keyHighlights: string[];
  formatGuidance: string;
  usageTip: string;
}

const VOICE_OPTIONS: Array<{ id: TtsVoiceName; label: string }> = [
  { id: 'Kore', label: 'Kore · Jernih' },
  { id: 'Puck', label: 'Puck · Hangat' },
  { id: 'Charon', label: 'Charon · Tenang' },
  { id: 'Zephyr', label: 'Zephyr · Ringan' },
];

const SPEED_OPTIONS = [0.85, 1, 1.25, 1.5];

const THEME_STYLES: Record<
  ReaderTheme,
  {
    canvas: string;
    topBar: string;
    dock: string;
    heading: string;
    body: string;
    muted: string;
    border: string;
    activeSegment: string;
    controlSurface: string;
  }
> = {
  light: {
    canvas: 'bg-[#FFFFFF] text-slate-900',
    topBar: 'bg-white/92 border-slate-200/80 text-slate-900',
    dock: 'bg-white/95 border-slate-200/90 text-slate-900 shadow-xl shadow-slate-950/10',
    heading: 'text-slate-950',
    body: 'text-slate-700',
    muted: 'text-slate-500',
    border: 'border-slate-200/80',
    activeSegment: 'bg-blue-50/90 text-slate-950 rounded-xl px-4 py-2.5 -mx-4 transition-colors',
    controlSurface: 'bg-slate-100/90 text-slate-700',
  },
  sepia: {
    canvas: 'bg-[#FAF4E8] text-[#2D241B]',
    topBar: 'bg-[#FAF4E8]/94 border-[#E6DAC4] text-[#2D241B]',
    dock: 'bg-[#FFFBF2]/96 border-[#E3D5BC] text-[#2D241B] shadow-xl shadow-[#3E2F1B]/10',
    heading: 'text-[#1F1710]',
    body: 'text-[#3D3124]',
    muted: 'text-[#73624D]',
    border: 'border-[#E6DAC4]',
    activeSegment: 'bg-[#F0E4CE]/85 text-[#1F1710] rounded-xl px-4 py-2.5 -mx-4 transition-colors',
    controlSurface: 'bg-[#EFE5D1] text-[#4A3B2B]',
  },
  dark: {
    canvas: 'bg-[#0C1017] text-slate-100',
    topBar: 'bg-[#0C1017]/94 border-slate-800/90 text-slate-100',
    dock: 'bg-[#121826]/96 border-slate-800 text-slate-100 shadow-2xl shadow-black/60',
    heading: 'text-slate-50',
    body: 'text-slate-300',
    muted: 'text-slate-400',
    border: 'border-slate-800/90',
    activeSegment: 'bg-blue-950/55 text-slate-50 rounded-xl px-4 py-2.5 -mx-4 transition-colors',
    controlSurface: 'bg-slate-800/80 text-slate-200',
  },
};

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function ReadingModeOverlay({
  isOpen,
  product,
  storeName,
  autoStartAudio = false,
  onClose,
  onBuy,
}: ReadingModeOverlayProps) {
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'sepia';
  });
  const [fontSize, setFontSize] = useState<number>(18);
  const [readerFont, setReaderFont] = useState<ReaderFont>('serif');
  const [scrollProgress, setScrollProgress] = useState(0);

  // Pratinjau Ikhtisar AI opsional di Mode Membaca
  const [aiBrief, setAiBrief] = useState<AiBriefState | null>(null);
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  // Audio AI State (Gemini 3.8 Flash Lite TTS)
  const [voiceName, setVoiceName] = useState<TtsVoiceName>('Kore');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [autoFollowScroll, setAutoFollowScroll] = useState<boolean>(true);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioCacheSignature, setAudioCacheSignature] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const segmentRefs = useRef<Array<HTMLElement | null>>([]);
  const autoStartTriggeredRef = useRef(false);

  const productKey = product.slug || product.id;
  const styles = THEME_STYLES[readerTheme];

  const readingParagraphs = useMemo(() => {
    const raw = product.description
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (raw.length > 1) return raw;
    // Split long single paragraph into natural editorial chunks (every ~2 sentences) for comfortable reading & audio follow-along
    const sentences = product.description
      .trim()
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean);
    if (sentences.length <= 2) return [product.description.trim()];
    const chunks: string[] = [];
    for (let i = 0; i < sentences.length; i += 2) {
      chunks.push(sentences.slice(i, i + 2).join(' '));
    }
    return chunks;
  }, [product.description]);

  const extraBriefNotes = useMemo(() => {
    if (!aiBrief) return '';
    return [
      aiBrief.targetAudience,
      ...aiBrief.keyHighlights,
      aiBrief.formatGuidance,
      aiBrief.usageTip,
    ]
      .filter(Boolean)
      .join(' ');
  }, [aiBrief]);

  const currentSignature = `${product.id}|${voiceName}|${extraBriefNotes.length}`;

  // Hitung indeks paragraf yang sedang dibacakan secara proporsional dengan progres audio
  const totalFollowSegments = readingParagraphs.length + (aiBrief ? 1 : 0);
  const activeSegmentIndex = useMemo(() => {
    if (!isPlaying || duration <= 0 || totalFollowSegments === 0) return -1;
    const ratio = Math.min(0.999, Math.max(0, currentTime / duration));
    return Math.min(totalFollowSegments - 1, Math.floor(ratio * totalFollowSegments));
  }, [isPlaying, duration, currentTime, totalFollowSegments]);

  useEffect(() => {
    if (activeSegmentIndex < 0 || !autoFollowScroll) return;
    const node = segmentRefs.current[activeSegmentIndex];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeSegmentIndex, autoFollowScroll]);

  // Kunci gulir body latar belakang & dengarkan tombol Escape saat Mode Membaca aktif
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  // Bersihkan audio & object URL saat produk berubah atau Mode Membaca ditutup
  const releaseAudio = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      releaseAudio();
      autoStartTriggeredRef.current = false;
    }
  }, [isOpen, releaseAudio]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  // Reset saat produk berganti
  useEffect(() => {
    releaseAudio();
    setAiBrief(null);
    setBriefError(null);
    setAudioError(null);
    setAudioCacheSignature('');
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  // Sinkronisasi kecepatan putar
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioUrl]);

  const startOrToggleAudio = useCallback(
    async (overrideVoice?: TtsVoiceName) => {
      const targetVoice = overrideVoice || voiceName;
      const targetSignature = `${product.id}|${targetVoice}|${extraBriefNotes.length}`;

      // Jika audio dengan suara & isi yang sama sudah siap, cukup jeda / lanjutkan
      if (!overrideVoice && audioUrl && audioCacheSignature === targetSignature && audioRef.current) {
        if (audioRef.current.paused) {
          try {
            audioRef.current.playbackRate = playbackRate;
            await audioRef.current.play();
            setIsPlaying(true);
          } catch {
            setAudioError('Browser menahan pemutaran otomatis. Klik tombol Putar sekali lagi.');
          }
        } else {
          audioRef.current.pause();
          setIsPlaying(false);
        }
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setAudioLoading(true);
      setAudioError(null);
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setIsPlaying(false);

      try {
        const wavBlob = await api.fetchProductReadingAudio(productKey, {
          voiceName: targetVoice,
          extraNotes: extraBriefNotes || undefined,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        const nextUrl = URL.createObjectURL(wavBlob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        setAudioCacheSignature(targetSignature);
        setCurrentTime(0);

        // Tunggu elemen <audio> memasang src baru lalu putar otomatis
        window.setTimeout(async () => {
          if (!audioRef.current || controller.signal.aborted) return;
          audioRef.current.playbackRate = playbackRate;
          try {
            await audioRef.current.play();
            setIsPlaying(true);
          } catch {
            setAudioError('Audio AI siap. Klik tombol Putar untuk memulai narasi.');
          }
        }, 60);
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Gagal membuat narasi audio AI. Silakan coba beberapa saat lagi.';
        setAudioError(msg);
      } finally {
        if (!controller.signal.aborted) {
          setAudioLoading(false);
        }
      }
    },
    [
      voiceName,
      product.id,
      productKey,
      extraBriefNotes,
      audioUrl,
      audioCacheSignature,
      playbackRate,
    ]
  );

  // Jika pengguna membuka Mode Membaca langsung melalui tombol "Baca Audio AI"
  useEffect(() => {
    if (isOpen && autoStartAudio && !autoStartTriggeredRef.current) {
      autoStartTriggeredRef.current = true;
      void startOrToggleAudio();
    }
  }, [isOpen, autoStartAudio, startOrToggleAudio]);

  const handleVoiceChange = (nextVoice: TtsVoiceName) => {
    setVoiceName(nextVoice);
    if (isPlaying || audioUrl) {
      void startOrToggleAudio(nextVoice);
    }
  };

  const handleLoadAiBrief = async () => {
    if (loadingBrief || aiBrief) return;
    setLoadingBrief(true);
    setBriefError(null);
    try {
      const res = await api.getProductAiInsights(productKey);
      if (res.mode === 'summary') {
        setAiBrief({
          targetAudience: res.targetAudience,
          keyHighlights: res.keyHighlights,
          formatGuidance: res.formatGuidance,
          usageTip: res.usageTip,
        });
      }
    } catch (err) {
      setBriefError(
        err instanceof ApiError
          ? err.message
          : 'Gagal memuat ikhtisar bacaan AI.'
      );
    } finally {
      setLoadingBrief(false);
    }
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollProgress(100);
      return;
    }
    setScrollProgress(Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100)));
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextSec = Number(e.target.value);
    setCurrentTime(nextSec);
    if (audioRef.current && Number.isFinite(nextSec)) {
      audioRef.current.currentTime = nextSec;
    }
  };

  const handleRestartAudio = async () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    if (audioRef.current.paused) {
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        // Biarkan pengguna menekan Putar
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="reading-mode-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Mode Membaca: ${product.name}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
          className={`fixed inset-0 z-50 flex flex-col ${styles.canvas} transition-colors duration-200`}
        >
          {/* Elemen audio HTML5 tersembunyi untuk pemutaran WAV Gemini TTS */}
          <audio
            ref={audioRef}
            src={audioUrl || undefined}
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration || 0);
              e.currentTarget.playbackRate = playbackRate;
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              setCurrentTime(duration);
            }}
            onError={() => {
              setIsPlaying(false);
              setAudioError('Pemutaran audio terhenti. Coba putar ulang narasi AI.');
            }}
          />

          {/* Bilah Atas Minimalis Tanpa Gangguan */}
          <header
            className={`sticky top-0 z-20 backdrop-blur-md border-b ${styles.topBar} transition-colors`}
          >
            {/* Indikator Progres Baca */}
            <div className="h-[2px] w-full bg-transparent overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-150"
                style={{ width: `${scrollProgress}%` }}
              />
            </div>

            <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
                <span aria-hidden="true" className={`hidden sm:inline ${styles.muted}`}>
                  ·
                </span>
                <p className={`hidden sm:block text-xs font-medium truncate ${styles.muted}`}>
                  {product.name}
                </p>
              </div>

              {/* Kontrol Tipografi & Tema Kertas */}
              <div className="flex items-center gap-2 shrink-0">
                {/* Pilihan Tema Kertas */}
                <div
                  role="group"
                  aria-label="Tema kertas baca"
                  className={`inline-flex items-center p-0.5 rounded-lg ${styles.controlSurface}`}
                >
                  {(
                    [
                      { id: 'light', label: 'Terang' },
                      { id: 'sepia', label: 'Sepia' },
                      { id: 'dark', label: 'Gelap' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={readerTheme === opt.id}
                      onClick={() => setReaderTheme(opt.id)}
                      className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        readerTheme === opt.id
                          ? 'bg-blue-600 text-white font-semibold'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Pilihan Gaya Huruf */}
                <button
                  type="button"
                  onClick={() => setReaderFont((prev) => (prev === 'serif' ? 'sans' : 'serif'))}
                  title="Ganti gaya huruf Serif / Sans"
                  className={`hidden sm:inline-flex items-center justify-center h-8 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${styles.controlSurface}`}
                >
                  {readerFont === 'serif' ? 'Serif' : 'Sans'}
                </button>

                {/* Ukuran Huruf */}
                <div
                  className={`inline-flex items-center rounded-lg p-0.5 ${styles.controlSurface}`}
                  role="group"
                  aria-label="Ukuran teks bacaan"
                >
                  <button
                    type="button"
                    onClick={() => setFontSize((s) => Math.max(15, s - 2))}
                    disabled={fontSize <= 15}
                    aria-label="Perkecil ukuran huruf"
                    className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1.5 text-[11px] font-mono tabular-nums font-semibold">
                    {fontSize}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFontSize((s) => Math.min(24, s + 2))}
                    disabled={fontSize >= 24}
                    aria-label="Perbesar ukuran huruf"
                    className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </header>

          {/* Kanvas Baca Fokus Tunggal */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto px-4 sm:px-6 pt-10 pb-40"
          >
            <article className="max-w-[680px] mx-auto space-y-8">
              {/* Header Editorial Dokumen */}
              <div className={`space-y-4 pb-6 border-b ${styles.border}`}>
                <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${styles.muted}`}>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    Mode Membaca
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{product.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono uppercase">{product.format}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatFileSize(product.sizeBytes)}</span>
                </div>

                <h1
                  className={`font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.2] ${styles.heading}`}
                >
                  {product.name}
                </h1>

                <div className={`flex flex-wrap items-center justify-between gap-3 text-xs ${styles.muted}`}>
                  <span>
                    Diterbitkan oleh {storeName || 'Bina Mandiri Press'} · Diperbarui{' '}
                    {formatDateID(product.updatedAt)}
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    {product.fulfillmentType === 'amazon_kdp'
                      ? formatUSD(product.priceUsd || 9.99)
                      : formatIDR(product.price)}
                  </span>
                </div>
              </div>

              {/* Gambar Sampul Editorial Bersih */}
              {product.thumbnailUrl && (
                <figure className={`rounded-2xl overflow-hidden border ${styles.border}`}>
                  <img
                    src={product.thumbnailUrl}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[340px] object-cover"
                  />
                </figure>
              )}

              {/* Paragraf Bacaan Utama (Sinkron dengan Audio AI) */}
              <div
                className={`space-y-5 leading-[1.85] ${
                  readerFont === 'serif' ? 'font-display' : 'font-sans'
                } ${styles.body}`}
                style={{ fontSize: `${fontSize}px` }}
              >
                {readingParagraphs.map((paragraph, idx) => {
                  const isHighlighted = activeSegmentIndex === idx;
                  return (
                    <p
                      key={idx}
                      ref={(el) => {
                        segmentRefs.current[idx] = el;
                      }}
                      className={isHighlighted ? styles.activeSegment : 'transition-colors'}
                    >
                      {paragraph}
                    </p>
                  );
                })}
              </div>

              {/* Bagian Ikhtisar Bacaan AI Opsional */}
              <div
                ref={(el) => {
                  segmentRefs.current[readingParagraphs.length] = el;
                }}
                className={`pt-6 border-t ${styles.border} space-y-4 ${
                  activeSegmentIndex === readingParagraphs.length ? styles.activeSegment : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BookOpenText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <h2 className={`text-sm font-semibold ${styles.heading}`}>
                      Ikhtisar Mendalam &amp; Catatan Bacaan (AI)
                    </h2>
                  </div>

                  {!aiBrief && (
                    <button
                      type="button"
                      disabled={loadingBrief}
                      onClick={() => void handleLoadAiBrief()}
                      className="h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {loadingBrief ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Menyusun...
                        </>
                      ) : (
                        'Muat Ikhtisar AI'
                      )}
                    </button>
                  )}
                </div>

                {briefError && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                    {briefError}
                  </p>
                )}

                {aiBrief ? (
                  <div
                    className={`space-y-4 leading-[1.8] ${
                      readerFont === 'serif' ? 'font-display' : 'font-sans'
                    } ${styles.body}`}
                    style={{ fontSize: `${Math.max(15, fontSize - 1)}px` }}
                  >
                    <p>
                      <strong className={`font-sans text-xs uppercase tracking-wide block mb-1 ${styles.muted}`}>
                        Cocok Untuk Pembaca
                      </strong>
                      {aiBrief.targetAudience}
                    </p>

                    <div className="space-y-2">
                      <strong className={`font-sans text-xs uppercase tracking-wide block ${styles.muted}`}>
                        Poin Penting
                      </strong>
                      <ul className="space-y-2">
                        {aiBrief.keyHighlights.map((point) => (
                          <li key={point} className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1.5" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <p>
                      <strong className={`font-sans text-xs uppercase tracking-wide block mb-1 ${styles.muted}`}>
                        Panduan Format &amp; Penggunaan
                      </strong>
                      {aiBrief.formatGuidance} {aiBrief.usageTip}
                    </p>
                  </div>
                ) : (
                  <p className={`text-xs leading-relaxed ${styles.muted}`}>
                    Muat ikhtisar AI untuk menambahkan poin penting, profil pembaca ideal, serta
                    tips pemanfaatan berkas yang juga dapat dibacakan oleh Audio AI.
                  </p>
                )}
              </div>

              {/* Aksi Ringkas di Akhir Bacaan */}
              <div className={`pt-6 border-t ${styles.border} flex flex-wrap items-center justify-between gap-3`}>
                <button
                  type="button"
                  onClick={onClose}
                  className={`text-xs font-semibold hover:underline cursor-pointer ${styles.muted}`}
                >
                  ← Kembali ke halaman detail produk
                </button>
                {product.fulfillmentType === 'amazon_kdp' ? (
                  <a
                    href={
                      product.amazonUrl ||
                      (product.asin
                        ? `https://www.amazon.com/dp/${encodeURIComponent(product.asin)}`
                        : `https://www.amazon.com/s?k=${encodeURIComponent(product.isbn || product.name)}`)
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-5 rounded-xl bg-amber-500 text-slate-950 text-xs sm:text-sm font-bold hover:bg-amber-400 transition-colors inline-flex items-center gap-2 whitespace-nowrap shadow-xs"
                  >
                    <span>Buy on Amazon.com</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : !product.isDemo ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBuy(product);
                    }}
                    className="h-10 px-5 rounded-xl bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-blue-500 transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-xs shadow-blue-600/20"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Beli Berkas Lengkap — {formatIDR(product.price)}
                  </button>
                ) : null}
              </div>
            </article>
          </div>

          {/* Bilah Pemutar Baca Otomatis Audio AI (Tersemat di Bawah) */}
          <div className="fixed bottom-4 inset-x-0 z-30 px-3 sm:px-6 pointer-events-none">
            <div
              className={`pointer-events-auto max-w-2xl mx-auto rounded-2xl border backdrop-blur-xl px-4 py-3 space-y-2.5 ${styles.dock}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Kiri: Tombol Putar/Jeda + Status */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    disabled={audioLoading}
                    onClick={() => void startOrToggleAudio()}
                    aria-label={isPlaying ? 'Jeda baca otomatis audio AI' : 'Mulai baca otomatis audio AI'}
                    className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-blue-500 transition-colors cursor-pointer disabled:opacity-65 whitespace-nowrap shrink-0 shadow-xs shadow-blue-600/20"
                  >
                    {audioLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menyiapkan Audio...</span>
                      </>
                    ) : isPlaying ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Jeda Audio</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>{audioUrl ? 'Lanjutkan' : 'Baca Otomatis Audio AI'}</span>
                      </>
                    )}
                  </button>

                  {audioUrl && (
                    <button
                      type="button"
                      onClick={() => void handleRestartAudio()}
                      title="Ulangi dari awal"
                      aria-label="Ulangi narasi dari awal"
                      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors ${styles.controlSurface}`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {audioUrl && audioCacheSignature !== currentSignature && !audioLoading && (
                    <button
                      type="button"
                      onClick={() => void startOrToggleAudio(voiceName)}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Perbarui audio + ikhtisar
                    </button>
                  )}
                </div>

                {/* Kanan: Pemilih Suara, Kecepatan & Ikuti Gulir */}
                <div className="flex items-center flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px]">
                    <Headphones className={`w-3.5 h-3.5 ${styles.muted}`} />
                    <span className="sr-only">Pilih suara narator AI</span>
                    <select
                      aria-label="Pilih suara narator AI"
                      value={voiceName}
                      disabled={audioLoading}
                      onChange={(e) => handleVoiceChange(e.target.value as TtsVoiceName)}
                      className={`h-8 pl-2 pr-6 rounded-lg text-[11px] font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${styles.controlSurface}`}
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id} className="text-slate-900 bg-white">
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      const idx = SPEED_OPTIONS.indexOf(playbackRate);
                      setPlaybackRate(SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]);
                    }}
                    title="Ubah kecepatan baca audio"
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-mono tabular-nums font-semibold cursor-pointer whitespace-nowrap ${styles.controlSurface}`}
                  >
                    {playbackRate}x
                  </button>

                  <button
                    type="button"
                    aria-pressed={autoFollowScroll}
                    onClick={() => setAutoFollowScroll((v) => !v)}
                    title="Sorot dan ikuti paragraf otomatis saat audio diputar"
                    className={`hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                      autoFollowScroll
                        ? 'bg-blue-600/15 text-blue-700 dark:text-blue-300 font-semibold'
                        : styles.controlSurface
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Ikuti Teks
                  </button>
                </div>
              </div>

              {/* Timeline Progres Audio */}
              {(audioUrl || duration > 0) && (
                <div className="flex items-center gap-3">
                  <span className={`text-[11px] font-mono tabular-nums w-9 ${styles.muted}`}>
                    {formatAudioTime(currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={duration || 1}
                    step={0.1}
                    value={Math.min(currentTime, duration || 1)}
                    onChange={handleSeek}
                    aria-label="Posisi pemutaran audio AI"
                    className="flex-1 h-1.5 rounded-lg appearance-none bg-slate-300/80 dark:bg-slate-700 accent-blue-600 cursor-pointer"
                  />
                  <span className={`text-[11px] font-mono tabular-nums w-9 text-right ${styles.muted}`}>
                    {formatAudioTime(duration)}
                  </span>
                </div>
              )}

              {/* Pesan Error Audio AI */}
              {audioError && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 text-xs text-rose-600 dark:text-rose-400"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{audioError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void startOrToggleAudio(voiceName)}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Coba lagi
                  </button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
