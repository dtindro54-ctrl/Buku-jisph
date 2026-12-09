import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getCopy } from '../data/translations';
import { api, ApiError } from '../service/api';
import type { StoreSettings } from '../types/marketplace';
import { EDITORIAL_EASE } from '../utils/motion';

interface FAQSectionProps {
  settings?: StoreSettings;
  onOpenGuide?: () => void;
}

interface StaticFaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
  followUpPrompt: string;
}

interface DynamicFaqResponse {
  question: string;
  answer: string;
  policyTopic: string;
  relatedQuestions: string[];
  storeName: string;
}

const QUICK_PROMPTS_ID = [
  'Bagaimana cara membeli buku edisi Amazon KDP vs eBook lokal?',
  'Bagaimana jika tautan unduhan 2 menit sudah kedaluwarsa?',
  'Bagaimana cara pembaca luar negeri memesan audiobook atau buku?',
];

const QUICK_PROMPTS_EN = [
  'How do I buy Amazon KDP titles vs direct digital editions?',
  'How can international readers order MP3 audiobooks in USD?',
  'What happens if a 2-minute private download link expires?',
];

export function FAQSection({ settings, onOpenGuide }: FAQSectionProps) {
  const { lang } = useLanguage();
  const copy = getCopy(lang);
  const storeName = settings?.storeName || 'Bina Mandiri Press';
  const quickPrompts = lang === 'en' ? QUICK_PROMPTS_EN : QUICK_PROMPTS_ID;

  const faqItems = useMemo<StaticFaqItem[]>(() => {
    const bankNames =
      settings?.bankAccounts && settings.bankAccounts.length > 0
        ? settings.bankAccounts.map((b) => b.bankName).join(', ')
        : lang === 'en'
        ? 'official bank accounts listed on the Checkout page'
        : 'rekening bank resmi yang tertera di halaman Checkout';

    if (lang === 'en') {
      return [
        {
          id: 'amazon-kdp',
          topic: 'Amazon KDP Select',
          question: 'Why are Five Working Days and The Honorary Teacher directed to Amazon.com?',
          answer:
            'Both English-language novels are enrolled in Amazon KDP distribution. To remain 100% compliant with Amazon KDP Select exclusivity rules, direct eBook file downloads are never offered outside Amazon.com—readers can purchase Paperback or Kindle editions directly on Amazon.',
          followUpPrompt: 'Which editions are available on Amazon.com vs Bina Mandiri Press?',
        },
        {
          id: 'worldwide-usd',
          topic: 'Global Orders (USD)',
          question: 'How do international readers purchase Indonesian books or MP3 audiobooks?',
          answer:
            'Switch the site to EN mode and click "Buy Worldwide via PayPal" on eligible Indonesian eBooks ($4.99 USD) or Studio MP3 Audiobooks ($6.99 USD), or order Indonesian print editions on Lulu.com. Include the book title in your PayPal note or email your receipt to support@binamandiri.my.id to receive your private download link within 24 hours.',
          followUpPrompt: 'What is the official support email for international orders?',
        },
        {
          id: 'local-idr',
          topic: 'Indonesian Checkout (IDR)',
          question: `How does manual IDR bank transfer / QRIS verification work at ${storeName}?`,
          answer: `Sign in with Google, create an order to lock your IDR total and unique order code, then transfer to ${bankNames}${settings?.qrisImage ? ' or official QRIS' : ''} and upload your receipt (JPG, PNG, WEBP, or PDF up to 5 MB). Once verified by an admin, your files unlock in My Library.`,
          followUpPrompt: 'How long is a private download link valid after approval?',
        },
        {
          id: 'download-expiry',
          topic: 'Private Downloads',
          question: 'Why do private download links expire in 2 minutes?',
          answer:
            'Each signed download link is tied exclusively to your verified Google account and expires after 120 seconds to prevent unauthorized link sharing. You can generate a fresh link anytime from My Library at no extra cost.',
          followUpPrompt: 'Can I re-download my purchased MP3 audiobook on another device?',
        },
        {
          id: 'publisher-identity',
          topic: 'Official Publisher & ORCID',
          question: 'How can I verify the publisher and author credentials?',
          answer:
            'Visit our Publisher & Author Profile page (/tentang) for Bina Mandiri Press details, Indro Dt. Karyanto’s verified ORCID record (0009-0006-2594-5336), secretariat address in Riau, Indonesia, and official ISBN catalog entries.',
          followUpPrompt: 'What are the ISBN numbers in the official Bina Mandiri Press catalog?',
        },
      ];
    }

    return [
      {
        id: 'amazon-kdp',
        topic: 'Eksklusivitas Amazon KDP',
        question: 'Mengapa buku Five Working Days & The Honorary Teacher diarahkan ke Amazon.com?',
        answer:
          'Kedua novel berbahasa Inggris tersebut diterbitkan melalui Amazon KDP. Agar 100% patuh terhadap ketentuan eksklusivitas KDP Select, file eBook tidak didistribusikan secara langsung di luar Amazon. Pembaca dapat langsung memilih edisi Paperback atau Kindle resmi di Amazon.com.',
        followUpPrompt: 'Judul mana saja yang dibeli di Amazon.com dan mana yang unduh langsung?',
      },
      {
        id: 'purchase-flow',
        topic: 'Pembayaran Lokal IDR & QRIS',
        question: `Bagaimana alur pembelian eBook lokal & Audiobook MP3 di ${storeName}?`,
        answer: `Masuk dengan akun Google, buat pesanan untuk mendapatkan kode unik beserta nominal IDR tetap, lalu transfer ke ${bankNames}${settings?.qrisImage ? ' atau QRIS resmi' : ''} dan unggah bukti bayar (JPG, PNG, WEBP, atau PDF maks. 5 MB). Setelah admin memverifikasi mutasi dana, berkas langsung terbuka di Pustaka Unduhan Anda.`,
        followUpPrompt: 'Bagaimana jika bukti pembayaran perlu diunggah ulang?',
      },
      {
        id: 'worldwide-usd',
        topic: 'Pembaca Global (USD & Lulu)',
        question: 'Apakah pembaca di luar Indonesia dapat membeli karya Bina Mandiri Press?',
        answer:
          'Ya. Alihkan bahasa ke mode EN di bilah navigasi untuk membayar dalam USD melalui tombol "Buy Worldwide via PayPal" ($4.99 eBook / $6.99 Audiobook) atau memesan edisi cetak di Lulu.com. Cantumkan judul buku di catatan PayPal atau kirim bukti pembayaran ke support@binamandiri.my.id untuk menerima tautan unduhan privat.',
        followUpPrompt: 'Apa alamat email resmi untuk pemesanan internasional?',
      },
      {
        id: 'download-expiry',
        topic: 'Keamanan Tautan Unduhan',
        question: 'Mengapa tautan unduhan privat hanya berlaku 2 menit dan bagaimana jika habis?',
        answer:
          'Setiap tautan unduhan terenkripsi dibuat khusus untuk akun Google pembeli dan kedaluwarsa otomatis dalam 120 detik untuk mencegah penyebaran tautan tanpa izin. Jika waktu habis, Anda dapat membuat tautan unduhan baru kapan saja dari menu Pustaka tanpa biaya tambahan.',
        followUpPrompt: 'Apakah saya bisa mengunduh ulang paket audiobook di perangkat lain?',
      },
      {
        id: 'publisher-identity',
        topic: 'Identitas Penerbit & ORCID',
        question: 'Bagaimana memverifikasi keaslian ISBN dan profil penulis?',
        answer:
          'Seluruh karya dalam katalog Bina Mandiri Press dilengkapi nomor ISBN/ASIN resmi serta profil penulis Indro Dt. Karyanto, S.H., M.Pd. yang terhubung langsung ke ORCID (0009-0006-2594-5336) pada halaman Profil Penerbit & Penulis.',
        followUpPrompt: 'Di mana saya dapat melihat alamat sekretariat dan kontak resmi penerbit?',
      },
    ];
  }, [lang, storeName, settings?.bankAccounts, settings?.qrisImage]);

  const [openId, setOpenId] = useState<string | null>('amazon-kdp');
  const [questionInput, setQuestionInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [lastSubmittedQuestion, setLastSubmittedQuestion] = useState('');
  const [aiResponse, setAiResponse] = useState<DynamicFaqResponse | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const submitQuestion = async (rawQuestion: string) => {
    const cleaned = rawQuestion.trim();
    if (cleaned.length < 4 || asking) return;

    setAsking(true);
    setAskError(null);
    setLastSubmittedQuestion(cleaned);
    setQuestionInput(cleaned);

    try {
      const result = await api.askStoreFaq(cleaned);
      setAiResponse({
        question: cleaned,
        answer: result.answer,
        policyTopic: result.policyTopic,
        relatedQuestions: result.relatedQuestions,
        storeName: result.storeName,
      });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : lang === 'en'
          ? 'Could not connect to the AI policy assistant. Please try again.'
          : 'Gagal terhubung ke layanan jawaban otomatis. Silakan coba beberapa saat lagi.';
      setAskError(message);
    } finally {
      setAsking(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(questionInput);
  };

  const handleAskFromAccordion = (promptText: string) => {
    inputRef.current?.focus();
    void submitQuestion(promptText);
  };

  return (
    <section
      id="faq-toko"
      aria-labelledby="faq-section-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4"
    >
      <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-12 sm:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Kolom Kiri: Heading Editorial + Tanya Otomatis */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
                {copy.faq.eyebrow} · {storeName}
              </p>
              <h2
                id="faq-section-heading"
                className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-tight"
              >
                {copy.faq.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {copy.faq.subtitle}
              </p>
            </div>

            {/* Modul Tanya Kebijakan Otomatis (Gemini) */}
            <div className="bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {copy.faq.aiBoxTitle}
                  </h3>
                </div>
                {aiResponse && (
                  <button
                    type="button"
                    onClick={() => {
                      setAiResponse(null);
                      setAskError(null);
                      setQuestionInput('');
                      inputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {lang === 'en' ? 'Clear' : 'Bersihkan'}
                  </button>
                )}
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-3">
                <label htmlFor="faq-ask-input" className="sr-only">
                  {copy.faq.aiBoxTitle}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    id="faq-ask-input"
                    type="text"
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    maxLength={400}
                    placeholder={copy.faq.aiPlaceholder}
                    disabled={asking}
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-slate-50/80 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111622] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={asking || questionInput.trim().length < 4}
                    className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs shadow-blue-600/20"
                  >
                    {asking ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {copy.faq.aiLoading}
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        {copy.faq.aiButton}
                      </>
                    )}
                  </button>
                </div>
              </form>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Quick questions' : 'Pertanyaan cepat'}
                </p>
                <div className="flex flex-col gap-1">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={asking}
                      onClick={() => void submitQuestion(prompt)}
                      className="group w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="truncate">{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              <div aria-live="polite">
                <AnimatePresence mode="wait">
                  {asking ? (
                    <motion.div
                      key="faq-answer-loading"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                      className="pt-4 border-t border-slate-100 dark:border-slate-800/90 space-y-2.5"
                      role="status"
                      aria-busy="true"
                    >
                      <div className="h-3 w-36 rounded bg-blue-100/80 dark:bg-blue-500/20 skeleton-shimmer" />
                      <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800/80 skeleton-shimmer" />
                      <div className="h-3.5 w-[88%] rounded bg-slate-100 dark:bg-slate-800/80 skeleton-shimmer" />
                    </motion.div>
                  ) : askError ? (
                    <motion.div
                      key="faq-answer-error"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                      role="alert"
                      className="pt-4 border-t border-slate-100 dark:border-slate-800/90 space-y-2.5"
                    >
                      <div className="flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">{askError}</p>
                      </div>
                      {lastSubmittedQuestion && (
                        <button
                          type="button"
                          onClick={() => void submitQuestion(lastSubmittedQuestion)}
                          className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {lang === 'en' ? 'Retry question' : 'Coba kirim ulang pertanyaan'}
                        </button>
                      )}
                    </motion.div>
                  ) : aiResponse ? (
                    <motion.div
                      key={aiResponse.question}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                      className="pt-4 border-t border-slate-100 dark:border-slate-800/90 space-y-3"
                    >
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-blue-700 dark:text-blue-400">
                          {aiResponse.policyTopic}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{aiResponse.storeName}</span>
                      </div>

                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {aiResponse.answer}
                      </p>

                      {aiResponse.relatedQuestions.length > 0 && (
                        <div className="pt-2 space-y-1.5">
                          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {lang === 'en' ? 'Follow-up questions' : 'Tanya lanjutan'}
                          </p>
                          <div className="flex flex-col gap-1">
                            {aiResponse.relatedQuestions.map((followUp) => (
                              <button
                                key={followUp}
                                type="button"
                                onClick={() => void submitQuestion(followUp)}
                                className="inline-flex items-center gap-1.5 text-left text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                <ArrowRight className="w-3 h-3 shrink-0" />
                                <span>{followUp}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>

            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {lang === 'en'
                  ? 'Read complete buying & verification guide'
                  : 'Lihat panduan lengkap pembelian & verifikasi'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Kolom Kanan: Daftar Akordeon FAQ */}
          <div className="lg:col-span-7">
            <div className="border-y border-slate-200/80 dark:border-slate-800/90 divide-y divide-slate-200/80 dark:divide-slate-800/90">
              {faqItems.map((item, idx) => {
                const isOpen = openId === item.id;
                const panelId = `faq-panel-${item.id}`;
                const triggerId = `faq-trigger-${item.id}`;

                return (
                  <div key={item.id} className="py-1">
                    <h3>
                      <button
                        id={triggerId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => setOpenId(isOpen ? null : item.id)}
                        className="w-full py-4 flex items-start justify-between gap-4 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
                      >
                        <div className="space-y-1 min-w-0">
                          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400 mr-2">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {item.topic}
                          </span>
                          <span className="block text-[15px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors leading-snug">
                            {item.question}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 mt-1.5 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-transform duration-200 shrink-0 ${
                            isOpen ? 'rotate-180 text-blue-600 dark:text-blue-400' : ''
                          }`}
                        />
                      </button>
                    </h3>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                          className="overflow-hidden"
                        >
                          <div className="pb-5 pr-6 space-y-3">
                            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                              {item.answer}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleAskFromAccordion(item.followUpPrompt)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              {lang === 'en'
                                ? 'Ask AI assistant for more details'
                                : 'Tanyakan detail lebih lanjut ke asisten penerbit'}
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
