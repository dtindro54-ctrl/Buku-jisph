import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BookMarked,
  Check,
  Loader2,
  Send,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api, ApiError } from '../service/api';
import type { Product } from '../types/marketplace';
import { EDITORIAL_EASE } from '../utils/motion';

interface ProductAiBriefCardProps {
  product: Product;
}

interface SummaryState {
  targetAudience: string;
  keyHighlights: string[];
  formatGuidance: string;
  usageTip: string;
}

interface QuestionAnswerState {
  question: string;
  answer: string;
  followUpQuestions: string[];
}

export function ProductAiBriefCard({ product }: ProductAiBriefCardProps) {
  const { lang } = useLanguage();
  const [summary, setSummary] = useState<SummaryState | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [questionInput, setQuestionInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [qaResult, setQaResult] = useState<QuestionAnswerState | null>(null);

  useEffect(() => {
    setSummary(null);
    setSummaryError(null);
    setQaResult(null);
    setQaError(null);
    setQuestionInput('');
  }, [product.id, lang]);

  const productKey = product.slug || product.id;

  const handleGenerateSummary = async () => {
    if (loadingSummary) return;
    setLoadingSummary(true);
    setSummaryError(null);
    try {
      const res = await api.getProductAiInsights(productKey);
      if (res.mode === 'summary') {
        setSummary({
          targetAudience: res.targetAudience,
          keyHighlights: res.keyHighlights,
          formatGuidance: res.formatGuidance,
          usageTip: res.usageTip,
        });
      }
    } catch (err) {
      setSummaryError(
        err instanceof ApiError
          ? err.message
          : lang === 'en'
          ? 'Could not generate a summary right now. Please try again.'
          : 'Gagal membuat ringkasan produk. Silakan coba lagi.'
      );
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleAskQuestion = async (rawQuestion: string) => {
    const cleaned = rawQuestion.trim();
    if (cleaned.length < 3 || asking) return;

    setAsking(true);
    setQaError(null);
    setQuestionInput(cleaned);
    try {
      const res = await api.getProductAiInsights(productKey, cleaned);
      if (res.mode === 'question') {
        setQaResult({
          question: res.question,
          answer: res.answer,
          followUpQuestions: res.followUpQuestions,
        });
      }
    } catch (err) {
      setQaError(
        err instanceof ApiError
          ? err.message
          : lang === 'en'
          ? 'Could not process your question about this title.'
          : 'Gagal memproses pertanyaan tentang produk ini.'
      );
    } finally {
      setAsking(false);
    }
  };

  const quickQuestions =
    lang === 'en'
      ? [
          product.fulfillmentType === 'amazon_kdp'
            ? 'How do I order the Paperback or Kindle edition on Amazon.com?'
            : 'How can international readers order this edition in USD?',
          `What devices or apps can open ${product.format}?`,
        ]
      : [
          product.fulfillmentType === 'amazon_kdp'
            ? 'Bagaimana cara membeli edisi Paperback atau Kindle di Amazon.com?'
            : 'Apakah karya ini cocok untuk pembaca baru?',
          `Aplikasi apa yang dibutuhkan untuk membuka format ${product.format}?`,
        ];

  return (
    <section
      aria-labelledby="product-ai-brief-heading"
      className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-6 sm:p-7 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2
              id="product-ai-brief-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {lang === 'en' ? 'AI Edition Brief & Q&A' : 'Ringkasan & Tanya Karya (AI)'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'en'
              ? 'Get a quick reader overview or ask about format, ISBN, and worldwide purchasing options.'
              : 'Dapatkan ikhtisar cepat atau tanyakan kecocokan format, ISBN, dan jalur pembelian sebelum memesan.'}
          </p>
        </div>

        {!summary && (
          <button
            type="button"
            disabled={loadingSummary}
            onClick={() => void handleGenerateSummary()}
            className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {loadingSummary ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {lang === 'en' ? 'Summarizing' : 'Menyusun Ringkasan'}
              </>
            ) : lang === 'en' ? (
              'Summarize Edition'
            ) : (
              'Ringkas Manfaat Karya'
            )}
          </button>
        )}
      </div>

      {/* Hasil Ringkasan Eksekutif AI */}
      <AnimatePresence mode="wait">
        {loadingSummary ? (
          <motion.div
            key="product-summary-loading"
            role="status"
            aria-busy="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-2.5 pt-1"
          >
            <span className="sr-only">
              {lang === 'en' ? 'Preparing edition summary...' : 'Menyusun ringkasan manfaat karya...'}
            </span>
            <div className="h-3.5 w-3/4 rounded bg-slate-100 dark:bg-slate-800 skeleton-shimmer" />
            <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800 skeleton-shimmer" />
            <div className="h-3.5 w-5/6 rounded bg-slate-100 dark:bg-slate-800 skeleton-shimmer" />
          </motion.div>
        ) : summaryError ? (
          <motion.div
            key="product-summary-error"
            role="alert"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/60 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{summaryError}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleGenerateSummary()}
              className="font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              {lang === 'en' ? 'Retry' : 'Coba lagi'}
            </button>
          </motion.div>
        ) : summary ? (
          <motion.div
            key="product-summary-ready"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="space-y-4 pt-1"
          >
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                {lang === 'en' ? 'Ideal Readers' : 'Cocok Untuk'}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {summary.targetAudience}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'en' ? 'Key Highlights' : 'Poin Utama'}
              </p>
              <ul className="space-y-1.5">
                {summary.keyHighlights.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                  >
                    <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-slate-700 dark:text-slate-200">
                  {lang === 'en' ? 'Format Compatibility' : 'Kompatibilitas Format'}
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {summary.formatGuidance}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-700 dark:text-slate-200">
                  {lang === 'en' ? 'Reader Tip' : 'Tips Penggunaan'}
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  {summary.usageTip}
                </p>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Tanya Spesifik tentang Produk Ini */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAskQuestion(questionInput);
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="product-ai-question-input" className="sr-only">
            {lang === 'en' ? 'Ask a question about this edition' : 'Tanyakan sesuatu tentang karya ini'}
          </label>
          <input
            id="product-ai-question-input"
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            maxLength={300}
            disabled={asking}
            placeholder={
              lang === 'en'
                ? 'Ask about format, pricing, or worldwide availability...'
                : 'Tanyakan kecocokan atau detail edisi ini...'
            }
            className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-slate-50/80 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111622] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={asking || questionInput.trim().length < 3}
            className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {asking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {lang === 'en' ? 'Ask' : 'Tanya'}
          </button>
        </form>

        {!qaResult && !asking && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
            {quickQuestions.map((q, idx) => (
              <React.Fragment key={q}>
                {idx > 0 && (
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void handleAskQuestion(q)}
                  className="text-left text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {q}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}

        <AnimatePresence mode="wait">
          {asking ? (
            <motion.div
              key="product-qa-loading"
              role="status"
              aria-busy="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-2 pt-1"
            >
              <span className="sr-only">
                {lang === 'en' ? 'Answering your question...' : 'Menjawab pertanyaan Anda...'}
              </span>
              <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800 skeleton-shimmer" />
              <div className="h-3.5 w-4/5 rounded bg-slate-100 dark:bg-slate-800 skeleton-shimmer" />
            </motion.div>
          ) : qaError ? (
            <motion.p
              key="product-qa-error"
              role="alert"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-xs text-rose-700 dark:text-rose-400"
            >
              {qaError}
            </motion.p>
          ) : qaResult ? (
            <motion.div
              key={qaResult.question}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
              className="space-y-2.5 pt-1"
            >
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {qaResult.answer}
              </p>
              {qaResult.followUpQuestions.length > 0 && (
                <div className="flex flex-col gap-1">
                  {qaResult.followUpQuestions.map((fq) => (
                    <button
                      key={fq}
                      type="button"
                      onClick={() => void handleAskQuestion(fq)}
                      className="inline-flex items-center gap-1.5 text-left text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <ArrowRight className="w-3 h-3 shrink-0" />
                      <span>{fq}</span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}
