import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BotMessageSquare,
  Loader2,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { BookCoverArtwork } from './BookCoverArtwork';
import { useLanguage } from '../context/LanguageContext';
import { api, ApiError } from '../service/api';
import { formatIDR, formatUSD, type Product } from '../types/marketplace';
import { EDITORIAL_EASE } from '../utils/motion';

interface AIAssistantWidgetProps {
  storeName?: string;
  onOpenProduct: (product: Product) => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedProducts?: Product[];
  suggestedPrompts?: string[];
}

const STARTER_PROMPTS_ID = [
  'Rekomendasikan novel atau audiobook terbaik Bina Mandiri Press',
  'Bagaimana cara membeli buku versi Amazon KDP vs eBook lokal?',
  'Apa isi bonus OST pada paket Audiobook Langkah Kaki Terhenti?',
];

const STARTER_PROMPTS_EN = [
  'Recommend English novels available on Amazon.com',
  'How do international readers purchase MP3 audiobooks?',
  'Tell me about the author Indro Dt. Karyanto & ORCID verification',
];

export function AIAssistantWidget({ storeName, onOpenProduct }: AIAssistantWidgetProps) {
  const { lang } = useLanguage();
  const brand = storeName || 'Bina Mandiri Press';
  const starterPrompts = lang === 'en' ? STARTER_PROMPTS_EN : STARTER_PROMPTS_ID;
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 140);
    }
  }, [open]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending, error]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (cleaned.length < 2 || sending) return;

    const userTurn: ChatTurn = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: cleaned,
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userTurn]);
    setInput('');
    setSending(true);
    setError(null);
    setLastFailedMessage(null);

    try {
      const res = await api.chatWithAiAssistant({
        message: cleaned,
        history: historyPayload,
      });

      const assistantTurn: ChatTurn = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        recommendedProducts: res.recommendedProducts,
        suggestedPrompts: res.suggestedPrompts,
      };
      setMessages((prev) => [...prev, assistantTurn]);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Gagal terhubung ke Asisten AI. Silakan coba lagi.';
      setError(msg);
      setLastFailedMessage(cleaned);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([]);
    setError(null);
    setLastFailedMessage(null);
    setInput('');
    inputRef.current?.focus();
  };

  const handleProductClick = (product: Product) => {
    onOpenProduct(product);
    setOpen(false);
  };

  return (
    <>
      {/* Tombol Mengambang Asisten AI */}
      <div className="fixed bottom-5 right-5 z-40">
        <AnimatePresence mode="wait" initial={false}>
          {!open && (
            <motion.button
              key="ai-widget-trigger"
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Buka Asisten Belanja AI"
              initial={{ opacity: 0, scale: 0.92, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 8 }}
              transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
              className="h-12 px-4 rounded-2xl bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-slate-950/20 dark:shadow-blue-950/40 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              <BotMessageSquare className="w-4 h-4 shrink-0" />
              <span>{lang === 'en' ? 'AI Assistant' : 'Asisten AI'}</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Panel Percakapan Asisten Belanja AI */}
      <AnimatePresence>
        {open && (
          <motion.section
            key="ai-widget-panel"
            role="dialog"
            aria-label={lang === 'en' ? `${brand} AI Assistant` : `Asisten Belanja AI ${brand}`}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="fixed bottom-5 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[400px] max-h-[min(600px,calc(100vh-5.5rem))] bg-white dark:bg-[#111622] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl shadow-slate-950/15 dark:shadow-black/60 flex flex-col overflow-hidden"
          >
            {/* Header Panel */}
            <header className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800/90 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#0D111A]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <BotMessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {lang === 'en' ? 'Editorial AI Assistant' : 'Asisten Belanja AI'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {lang === 'en'
                      ? `Catalog & policy guide · ${brand}`
                      : `Konsultan katalog & kebijakan ${brand}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    title={lang === 'en' ? 'Start new chat' : 'Mulai percakapan baru'}
                    aria-label={lang === 'en' ? 'Start new chat' : 'Mulai percakapan baru'}
                    className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title={lang === 'en' ? 'Close assistant' : 'Tutup asisten'}
                  aria-label={lang === 'en' ? 'Close AI Assistant' : 'Tutup Asisten AI'}
                  className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Isi Percakapan */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'en'
                        ? 'Hello — looking for a book or audiobook?'
                        : 'Halo, ada buku atau audiobook yang sedang Anda cari?'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {lang === 'en'
                        ? `Ask about ISBN editions, Amazon.com KDP books, worldwide orders, or MP3 audiobooks published by ${brand}.`
                        : `Ceritakan tema bacaan atau tanyakan cara pembelian edisi Amazon KDP, eBook lokal IDR, maupun Audiobook MP3 resmi ${brand}.`}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {lang === 'en' ? 'Suggested questions' : 'Mulai dengan contoh pertanyaan'}
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {starterPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendMessage(prompt)}
                          className="group w-full text-left flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50/90 dark:bg-[#0D111A] border border-slate-200/70 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 hover:border-blue-400/70 dark:hover:border-blue-500/50 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        >
                          <span className="leading-snug">{prompt}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((turn) => (
                  <div
                    key={turn.id}
                    className={`flex flex-col gap-2 ${
                      turn.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                        turn.role === 'user'
                          ? 'bg-blue-600 text-white rounded-br-md'
                          : 'bg-slate-100/90 dark:bg-[#161D2C] text-slate-800 dark:text-slate-100 rounded-bl-md'
                      }`}
                    >
                      {turn.text}
                    </div>

                    {/* Kartu Rekomendasi Produk dari Katalog Asli */}
                    {turn.recommendedProducts && turn.recommendedProducts.length > 0 && (
                      <div className="w-full space-y-2 pt-0.5">
                        {turn.recommendedProducts.map((prod) => {
                          const isAmazon = prod.fulfillmentType === 'amazon_kdp';
                          const priceLabel =
                            isAmazon || (lang === 'en' && prod.priceUsd)
                              ? formatUSD(prod.priceUsd || 9.99)
                              : formatIDR(prod.price);
                          return (
                            <button
                              key={prod.id}
                              type="button"
                              onClick={() => handleProductClick(prod)}
                              className="group w-full text-left flex items-center gap-3 p-2.5 rounded-xl bg-white dark:bg-[#0D111A] border border-slate-200/80 dark:border-slate-800 hover:border-blue-500/50 dark:hover:border-blue-400/50 transition-colors cursor-pointer"
                            >
                              <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                                <BookCoverArtwork product={prod} variant="compact" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                                  {prod.name}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                                  <span className="font-mono uppercase truncate max-w-[110px]">
                                    {isAmazon ? 'Amazon KDP' : prod.format}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                    {priceLabel}
                                  </span>
                                </p>
                              </div>
                              <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Saran Pertanyaan Lanjutan */}
                    {turn.suggestedPrompts && turn.suggestedPrompts.length > 0 && !sending && (
                      <div className="flex flex-col gap-1 pt-0.5 w-full">
                        {turn.suggestedPrompts.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => void sendMessage(suggestion)}
                            className="inline-flex items-center gap-1.5 text-left text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            <ArrowRight className="w-3 h-3 shrink-0" />
                            <span>{suggestion}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}

              {sending && (
                <div
                  role="status"
                  aria-busy="true"
                  className="max-w-[82%] rounded-2xl rounded-bl-md bg-slate-100/90 dark:bg-[#161D2C] px-3.5 py-3 space-y-2"
                >
                  <span className="sr-only">Asisten AI sedang mengetik jawaban...</span>
                  <div className="h-3 w-44 rounded bg-slate-200 dark:bg-slate-700/70 skeleton-shimmer" />
                  <div className="h-3 w-32 rounded bg-slate-200/80 dark:bg-slate-700/50 skeleton-shimmer" />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300 space-y-1.5"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">{error}</p>
                  </div>
                  {lastFailedMessage && (
                    <button
                      type="button"
                      onClick={() => void sendMessage(lastFailedMessage)}
                      className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Coba kirim ulang
                    </button>
                  )}
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Form Kirim Pesan */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-slate-100 dark:border-slate-800/90 bg-white dark:bg-[#111622] flex items-center gap-2"
            >
              <label htmlFor="ai-assistant-input" className="sr-only">
                Tulis pertanyaan untuk Asisten AI
              </label>
              <input
                ref={inputRef}
                id="ai-assistant-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={500}
                disabled={sending}
                placeholder={
                  lang === 'en'
                    ? 'Ask about books, Amazon KDP, or audiobooks...'
                    : 'Tanya rekomendasi buku, ISBN, atau cara beli...'
                }
                className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-slate-50/90 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111622] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending || input.trim().length < 2}
                aria-label="Kirim pesan"
                className="w-10 h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-500 transition-colors flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
