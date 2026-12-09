import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  BookOpenText,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe2,
  Headphones,
  Heart,
  Info,
  Link2,
  Lock,
  Mail,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Volume2,
} from 'lucide-react';
import { BookCoverArtwork } from '../components/BookCoverArtwork';
import { ProductAiBriefCard } from '../components/ProductAiBriefCard';
import { ProductReviewsSection } from '../components/ProductReviewsSection';
import { ReadingModeOverlay } from '../components/ReadingModeOverlay';
import { SeoHead } from '../components/SeoHead';
import { useLanguage } from '../context/LanguageContext';
import { useWishlist } from '../context/WishlistContext';
import { getStaticProductByIdOrSlug } from '../data/catalog';
import { PUBLISHER_INFO } from '../data/translations';
import { api } from '../service/api';
import { EDITORIAL_EASE } from '../utils/motion';
import {
  formatDateID,
  formatFileSize,
  formatIDR,
  formatUSD,
  type Product,
  type ProductReviewStats,
} from '../types/marketplace';

interface ProductDetailPageProps {
  idOrSlug: string;
  initialProduct?: Product | null;
  storeName?: string;
  onBack: () => void;
  onBuy: (product: Product) => void;
  onOpenGuide: () => void;
  onOpenPublisher?: () => void;
  onToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ProductDetailPage({
  idOrSlug,
  initialProduct,
  storeName,
  onBack,
  onBuy,
  onOpenGuide,
  onOpenPublisher,
  onToast,
}: ProductDetailPageProps) {
  const { lang, setLang } = useLanguage();
  const brand = storeName || PUBLISHER_INFO.name;
  const resolvedInitial = initialProduct || getStaticProductByIdOrSlug(idOrSlug);
  const [product, setProduct] = useState<Product | null>(resolvedInitial);
  const [loading, setLoading] = useState(!resolvedInitial);
  const [error, setError] = useState<string | null>(null);
  const [reviewStats, setReviewStats] = useState<ProductReviewStats | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [showGlobalContact, setShowGlobalContact] = useState(false);
  const [excerptExpanded, setExcerptExpanded] = useState(false);
  const [readingModeOpen, setReadingModeOpen] = useState(false);
  const [autoStartReadingAudio, setAutoStartReadingAudio] = useState(false);
  const { isSaved, isPending, toggleWishlist } = useWishlist();

  const openReadingMode = (startAudio: boolean) => {
    setAutoStartReadingAudio(startAudio);
    setReadingModeOpen(true);
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const getShareUrl = () => {
    if (!product) return '';
    const slug = encodeURIComponent(product.slug || product.id);
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/book/${slug}`;
    }
    return `${PUBLISHER_INFO.domain}/book/${slug}`;
  };

  const copyText = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      return true;
    } catch {
      return false;
    }
  };

  const copyLinkToClipboard = async () => {
    const shareUrl = getShareUrl();
    if (!shareUrl) return;
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopiedLink(true);
      onToast?.(
        'success',
        lang === 'en' ? 'Book link copied to clipboard.' : 'Tautan buku berhasil disalin.'
      );
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      onToast?.(
        'error',
        lang === 'en' ? 'Could not copy link.' : 'Gagal menyalin tautan buku.'
      );
    }
  };

  const handleCopySupportEmail = async () => {
    const ok = await copyText(PUBLISHER_INFO.email);
    if (ok) {
      setCopiedEmail(true);
      onToast?.(
        'success',
        lang === 'en'
          ? `Email ${PUBLISHER_INFO.email} copied.`
          : `Email ${PUBLISHER_INFO.email} berhasil disalin.`
      );
      window.setTimeout(() => setCopiedEmail(false), 2200);
    }
  };

  const handleShareProduct = async () => {
    if (!product) return;
    const shareUrl = getShareUrl();
    const isAmazon = product.fulfillmentType === 'amazon_kdp';
    const priceText =
      isAmazon || (lang === 'en' && product.priceUsd)
        ? formatUSD(product.priceUsd || 9.99)
        : formatIDR(product.price);
    if (canNativeShare) {
      try {
        await navigator.share({
          title: product.name,
          text: `${product.name} (${priceText}) — ${brand}`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copyLinkToClipboard();
  };

  useEffect(() => {
    let active = true;
    const immediate = initialProduct || getStaticProductByIdOrSlug(idOrSlug);
    if (immediate) {
      setProduct(immediate);
      setLoading(false);
      setError(null);
    } else {
      setLoading(true);
      setError(null);
    }
    setShowGlobalContact(false);
    setExcerptExpanded(false);
    api
      .getProduct(idOrSlug)
      .then((res) => {
        if (active) {
          setProduct(res.product);
          setError(null);
        }
      })
      .catch((err) => {
        if (active && !immediate) {
          setError(
            err instanceof Error
              ? err.message
              : lang === 'en'
              ? 'Failed to load book details.'
              : 'Gagal memuat detail buku.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [idOrSlug, initialProduct, lang]);

  const productSeo = useMemo(() => {
    if (!product) return null;
    const slug = encodeURIComponent(product.slug || product.id);
    const canonicalPath = `/book/${slug}`;
    const canonicalUrl = `${PUBLISHER_INFO.domain}${canonicalPath}`;
    const ogImage =
      product.thumbnailUrl || `${PUBLISHER_INFO.domain}/covers/${product.slug}.svg`;
    const isAmazon = product.fulfillmentType === 'amazon_kdp';
    const synopsis =
      lang === 'en' && product.descriptionEn ? product.descriptionEn : product.description;
    const cleanSynopsis = synopsis.replace(/\s+/g, ' ').trim();
    const metaDescription =
      cleanSynopsis.length > 220 ? `${cleanSynopsis.slice(0, 217)}...` : cleanSynopsis;

    const offers = isAmazon
      ? {
          '@type': 'Offer',
          priceCurrency: 'USD',
          price: product.priceUsd || 9.99,
          availability: 'https://schema.org/InStock',
          url: product.amazonUrl || canonicalUrl,
          seller: {
            '@type': 'Organization',
            name: 'Amazon.com',
          },
        }
      : [
          {
            '@type': 'Offer',
            priceCurrency: 'IDR',
            price: product.price,
            availability: 'https://schema.org/InStock',
            url: canonicalUrl,
          },
          ...(product.priceUsd
            ? [
                {
                  '@type': 'Offer',
                  priceCurrency: 'USD',
                  price: product.priceUsd,
                  availability: 'https://schema.org/InStock',
                  url: product.globalBuyUrl || product.luluUrl || canonicalUrl,
                },
              ]
            : []),
        ];

    const structuredData: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: product.name,
      description: cleanSynopsis,
      url: canonicalUrl,
      image: ogImage,
      inLanguage: product.inLanguage || 'id',
      ...(product.isbn ? { isbn: product.isbn } : {}),
      ...(product.pageCount ? { numberOfPages: product.pageCount } : {}),
      bookFormat: isAmazon
        ? 'https://schema.org/Paperback'
        : product.category.toLowerCase().includes('audiobook')
        ? 'https://schema.org/AudiobookFormat'
        : 'https://schema.org/EBook',
      author: {
        '@type': 'Person',
        name: product.author || PUBLISHER_INFO.authorName,
        sameAs: PUBLISHER_INFO.orcidUrl,
      },
      publisher: {
        '@type': 'Organization',
        name: PUBLISHER_INFO.name,
        url: PUBLISHER_INFO.domain,
      },
      ...(reviewStats && reviewStats.totalCount > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: reviewStats.averageRating,
              reviewCount: reviewStats.totalCount,
              bestRating: 5,
              worstRating: 1,
            },
          }
        : {}),
      offers,
    };

    return {
      title: product.isbn ? `${product.name} (ISBN ${product.isbn})` : product.name,
      description: metaDescription,
      canonicalPath,
      ogImage,
      structuredData,
    };
  }, [product, reviewStats, lang]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <SeoHead
          title={productSeo?.title || (lang === 'en' ? 'Loading Book Details' : 'Memuat Detail Buku')}
          description={productSeo?.description}
          siteName={brand}
          canonicalPath={productSeo?.canonicalPath || `/book/${encodeURIComponent(idOrSlug)}`}
          ogType="book"
          ogImage={productSeo?.ogImage}
          structuredData={productSeo?.structuredData}
        />
        <div className="grid lg:grid-cols-12 gap-8 animate-pulse">
          <div className="lg:col-span-7 aspect-[4/3] rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-8 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-24 w-full bg-slate-100 dark:bg-slate-900 rounded-xl" />
            <div className="h-12 w-full bg-slate-200 dark:bg-slate-800 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <SeoHead
          title={lang === 'en' ? 'Title Not Found' : 'Buku Tidak Tersedia'}
          description={
            lang === 'en'
              ? 'The requested title is not available in the Bina Mandiri Press catalog.'
              : 'Judul yang Anda cari tidak ditemukan di katalog resmi Bina Mandiri Press.'
          }
          siteName={brand}
          canonicalPath={`/book/${encodeURIComponent(idOrSlug)}`}
          noIndex
        />
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'en' ? 'Title Not Found' : 'Buku Tidak Tersedia'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {error || (lang === 'en' ? 'Title not found in catalog.' : 'Judul tidak ditemukan di katalog.')}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {lang === 'en' ? 'Back to Catalog' : 'Kembali ke Katalog'}
        </button>
      </div>
    );
  }

  const isAmazonKdp = product.fulfillmentType === 'amazon_kdp';
  const isAudiobook =
    product.category.toLowerCase().includes('audiobook') ||
    product.format.toLowerCase().includes('mp3');
  const displaySynopsis =
    lang === 'en' && product.descriptionEn ? product.descriptionEn : product.description;
  const displayExcerpt =
    lang === 'en' && product.sampleExcerptEn ? product.sampleExcerptEn : product.sampleExcerpt;
  const amazonHref =
    product.amazonUrl ||
    (product.asin
      ? `https://www.amazon.com/dp/${encodeURIComponent(product.asin)}`
      : `https://www.amazon.com/s?k=${encodeURIComponent(product.isbn || product.name)}`);

  const amazonButtonLabel = product.kindlePriceUsd
    ? 'Buy on Amazon.com (Paperback & Kindle)'
    : 'Buy on Amazon.com (Paperback)';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 lg:pb-16 space-y-8">
      {productSeo && (
        <SeoHead
          title={productSeo.title}
          description={productSeo.description}
          siteName={brand}
          canonicalPath={productSeo.canonicalPath}
          ogType="book"
          ogImage={productSeo.ogImage}
          bookIsbn={product.isbn}
          bookAuthor={product.author || PUBLISHER_INFO.authorName}
          productPriceIdr={isAmazonKdp ? undefined : product.price}
          jsonLdId="book-jsonld"
          structuredData={productSeo.structuredData}
        />
      )}

      {/* Bar Atas: Kembali + Mode Membaca & Audio AI */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {lang === 'en' ? 'Back to Catalog' : 'Kembali ke Katalog'}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openReadingMode(false)}
            className="h-9 px-3.5 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-blue-700 dark:hover:text-blue-400 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <BookOpenText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            {lang === 'en' ? 'Reading Mode' : 'Mode Membaca'}
          </button>
          <button
            type="button"
            onClick={() => openReadingMode(true)}
            className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs"
          >
            <Headphones className="w-3.5 h-3.5" />
            {lang === 'en' ? 'AI Audio Reader' : 'Baca Audio AI'}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Kolom Kiri: Sampul, Sinopsis Dwibahasa, Cuplikan Gratis & Audio Sample */}
        <div className="lg:col-span-7 space-y-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.32, ease: EDITORIAL_EASE }}
            className="relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-[#111622] aspect-[4/3] shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <BookCoverArtwork product={product} variant="detail" />
          </motion.div>

          {/* Sinopsis Lengkap */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.06, ease: EDITORIAL_EASE }}
            className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-6 sm:p-8 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'en' ? 'Book Synopsis & Overview' : 'Sinopsis & Deskripsi Lengkap'}
              </h2>
              <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                {lang === 'en' ? 'EN' : 'ID'}
              </span>
            </div>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {displaySynopsis}
            </p>
          </motion.div>

          {/* Slot Cuplikan Gratis: Cuplikan Bab 1 atau Pemutar Sampel Audio */}
          {(displayExcerpt || isAudiobook || product.sampleAudioUrl) && (
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.08, ease: EDITORIAL_EASE }}
              className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-6 sm:p-8 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isAudiobook ? (
                    <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  ) : (
                    <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  )}
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {isAudiobook
                      ? lang === 'en'
                        ? 'Free Audio Sample & Tracklist'
                        : 'Cuplikan Audio & Daftar Track'
                      : lang === 'en'
                      ? 'Free Chapter 1 Excerpt'
                      : 'Cuplikan Gratis Bab 1'}
                  </h2>
                </div>
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {lang === 'en' ? 'Free Preview' : 'Pratinjau Gratis'}
                </span>
              </div>

              {/* Pemutar Sampel Audio MP3 (bila admin telah mengunggah file sampel) */}
              {product.sampleAudioUrl ? (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D111A] p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {lang === 'en'
                      ? 'Studio Audio Sample Player'
                      : 'Pemutar Sampel Audio Studio'}
                  </p>
                  <audio controls preload="metadata" className="w-full h-10">
                    <source src={product.sampleAudioUrl} />
                  </audio>
                </div>
              ) : isAudiobook ? (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D111A] p-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-md">
                    {lang === 'en'
                      ? 'Studio MP3 sample clip can be uploaded from the Admin Dashboard. Meanwhile, listen to an instant AI voice preview of the synopsis.'
                      : 'Klip sampel MP3 studio dapat diunggah lewat Dasbor Admin. Sementara itu, Anda dapat mendengar pratinjau suara melalui Baca Audio AI.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => openReadingMode(true)}
                    className="h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    {lang === 'en' ? 'Listen AI Preview' : 'Dengar Pratinjau AI'}
                  </button>
                </div>
              ) : null}

              {displayExcerpt && (
                <div className="space-y-3">
                  <div
                    className={`rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0D111A] p-5 font-display text-sm sm:text-[15px] text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line ${
                      !excerptExpanded ? 'line-clamp-6' : ''
                    }`}
                  >
                    {displayExcerpt}
                  </div>
                  <button
                    type="button"
                    onClick={() => setExcerptExpanded((v) => !v)}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {excerptExpanded
                      ? lang === 'en'
                        ? 'Show less'
                        : 'Ringkas cuplikan'
                      : lang === 'en'
                      ? 'Read full preview excerpt'
                      : 'Baca cuplikan selengkapnya'}
                  </button>
                </div>
              )}
            </motion.section>
          )}

          <ProductAiBriefCard product={product} />
        </div>

        {/* Kolom Kanan: Modul Pembelian & Bibliografi Resmi */}
        <motion.aside
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.08, ease: EDITORIAL_EASE }}
          className="lg:col-span-5 lg:sticky lg:top-24 bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-6 sm:p-7 space-y-6 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)] dark:shadow-[0_8px_32px_-12px_rgba(0,0,0,0.45)]"
        >
          <div className="space-y-2.5">
            <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-blue-700 dark:text-blue-400">
                {product.category}
              </span>
              {product.inLanguage && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono uppercase">{product.inLanguage}</span>
                </>
              )}
              {product.isbn && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">ISBN {product.isbn}</span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-snug">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>{lang === 'en' ? 'By' : 'Penulis:'}</span>
              {onOpenPublisher ? (
                <button
                  type="button"
                  onClick={onOpenPublisher}
                  className="font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 hover:underline cursor-pointer"
                >
                  {product.author || PUBLISHER_INFO.authorName}
                </button>
              ) : (
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {product.author || PUBLISHER_INFO.authorName}
                </span>
              )}
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <a
                href={PUBLISHER_INFO.orcidUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
              >
                ORCID
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {reviewStats && reviewStats.totalCount > 0 && (
              <a
                href="#ulasan-produk"
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors pt-0.5"
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {reviewStats.averageRating.toFixed(1)}
                </strong>
                <span className="text-slate-400 dark:text-slate-500">·</span>
                <span>
                  {reviewStats.totalCount} {lang === 'en' ? 'reader reviews' : 'ulasan pembaca'}
                </span>
              </a>
            )}
          </div>

          {/* Panel Harga Dwibahasa */}
          <div className="py-4 border-y border-slate-100 dark:border-slate-800/80 space-y-1.5">
            {isAmazonKdp ? (
              <>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {lang === 'en' ? 'Amazon.com List Price' : 'Harga Resmi Amazon.com'}
                  </span>
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
                    {formatUSD(product.priceUsd || 9.99)}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {product.kindlePriceUsd
                    ? `Paperback ${formatUSD(product.priceUsd || 12.99)} · Kindle eBook ${formatUSD(product.kindlePriceUsd)}`
                    : `Paperback Edition${product.asin ? ` · ASIN ${product.asin}` : ''}`}
                </p>
              </>
            ) : lang === 'en' ? (
              <>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    International Price (Est.)
                  </span>
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
                    {formatUSD(product.priceUsd || 4.99)}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  Indonesia local checkout: {formatIDR(product.price)}
                </p>
              </>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Harga Resmi (Lokal IDR)
                  </span>
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
                    {formatIDR(product.price)}
                  </span>
                </div>
                {product.priceUsd && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Global / USD: {formatUSD(product.priceUsd)}
                  </p>
                )}
              </>
            )}
          </div>

          {/* Spesifikasi Bibliografi & Format */}
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'en' ? 'Publisher' : 'Penerbit'}
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {PUBLISHER_INFO.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'en' ? 'Format' : 'Format'}
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100 font-mono text-xs mt-1">
                {product.format}
              </dd>
            </div>
            {product.isbn && (
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">ISBN</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 font-mono text-xs mt-1">
                  {product.isbn}
                </dd>
              </div>
            )}
            {product.asin && (
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Amazon ASIN</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 font-mono text-xs mt-1">
                  {product.asin}
                </dd>
              </div>
            )}
            {product.pageCount && (
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Length' : 'Jumlah Halaman'}
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {product.pageCount} {lang === 'en' ? 'pages' : 'hlm.'}
                  {product.trimSize ? ` (${product.trimSize})` : ''}
                </dd>
              </div>
            )}
            {product.durationLabel && (
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Audio Duration' : 'Durasi Audio'}
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {product.durationLabel}
                </dd>
              </div>
            )}
            {!isAmazonKdp && product.sizeBytes > 0 && (
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'File Size' : 'Ukuran Berkas'}
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                  {formatFileSize(product.sizeBytes)}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'en' ? 'Updated' : 'Pembaruan'}
              </dt>
              <dd className="font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                {formatDateID(product.updatedAt)}
              </dd>
            </div>
          </dl>

          {/* Jalur Pembelian Terpisah: Amazon KDP Select vs Direct Local/Global */}
          <div className="space-y-3">
            {isAmazonKdp ? (
              <>
                <a
                  href={amazonHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition-colors inline-flex items-center justify-center gap-2 shadow-sm shadow-amber-500/20"
                >
                  <span>{amazonButtonLabel}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
                <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/60 p-3.5 text-xs text-amber-950 dark:text-amber-200 leading-relaxed flex items-start gap-2">
                  <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    {lang === 'en'
                      ? 'Distributed exclusively via Amazon.com (KDP Select compliant). Direct eBook files are not sold or downloadable outside Amazon.'
                      : 'Buku ini didistribusikan resmi melalui Amazon.com (patuh eksklusivitas KDP Select). Unduhan file eBook langsung di luar Amazon tidak disediakan.'}
                  </span>
                </div>
              </>
            ) : lang === 'en' ? (
              <>
                {product.globalBuyUrl ? (
                  <>
                    <a
                      href={product.globalBuyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full h-12 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 shadow-sm shadow-blue-600/20"
                    >
                      <Globe2 className="w-4 h-4 shrink-0" />
                      <span>
                        {/paypal\.me|paypal\.com/i.test(product.globalBuyUrl)
                          ? `Buy Worldwide via PayPal — ${formatUSD(product.priceUsd || 4.99)}`
                          : `Buy Worldwide — ${formatUSD(product.priceUsd || 4.99)}`}
                      </span>
                      <ExternalLink className="w-4 h-4 shrink-0" />
                    </a>
                    {/paypal\.me|paypal\.com/i.test(product.globalBuyUrl) && (
                      <div className="rounded-xl border border-blue-200/80 dark:border-blue-800/70 bg-blue-50/60 dark:bg-blue-950/30 p-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-2">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          International PayPal Fulfillment ({PUBLISHER_INFO.name})
                        </p>
                        <p className="leading-relaxed">
                          Include the title in your PayPal payment note or email your receipt to{' '}
                          <a
                            href={`mailto:${PUBLISHER_INFO.email}?subject=${encodeURIComponent(`PayPal Order Receipt: ${product.name}`)}`}
                            className="font-semibold text-blue-700 dark:text-blue-400 underline underline-offset-2"
                          >
                            {PUBLISHER_INFO.email}
                          </a>{' '}
                          to receive your private digital download link within 24 hours.
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <a
                            href={`mailto:${PUBLISHER_INFO.email}?subject=${encodeURIComponent(`PayPal Order Receipt: ${product.name}`)}`}
                            className="h-8 px-3 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            Send Receipt
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopySupportEmail()}
                            className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedEmail ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedEmail ? 'Copied' : 'Copy Email'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowGlobalContact((v) => !v)}
                    className="w-full h-12 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 shadow-sm shadow-blue-600/20 cursor-pointer"
                  >
                    <Globe2 className="w-4 h-4 shrink-0" />
                    <span>Buy Worldwide — {formatUSD(product.priceUsd || 4.99)}</span>
                  </button>
                )}

                {showGlobalContact && !product.globalBuyUrl && (
                  <div className="rounded-xl border border-blue-200/80 dark:border-blue-800/70 bg-blue-50/60 dark:bg-blue-950/30 p-4 text-xs text-slate-700 dark:text-slate-200 space-y-2.5">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      International Order Desk ({PUBLISHER_INFO.name})
                    </p>
                    <p className="leading-relaxed">
                      Our international checkout link for this title is currently being finalized.
                      Email us with the book title and we will send an invoice &amp; verified
                      download link within 24 hours:
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <a
                        href={`mailto:${PUBLISHER_INFO.email}?subject=${encodeURIComponent(`Worldwide Order: ${product.name}`)}`}
                        className="h-8 px-3 rounded-lg bg-blue-600 text-white font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {PUBLISHER_INFO.email}
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopySupportEmail()}
                        className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedEmail ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedEmail ? 'Copied' : 'Copy Email'}
                      </button>
                    </div>
                  </div>
                )}

                {product.luluUrl && (
                  <a
                    href={product.luluUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0D111A] text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <span>Order Print Edition on Lulu.com</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setLang('id');
                    onBuy(product);
                  }}
                  className="w-full text-center text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer py-1"
                >
                  Paying from Indonesia? Checkout in IDR ({formatIDR(product.price)}) →
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onBuy(product)}
                  className="w-full h-12 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors inline-flex items-center justify-center gap-2 shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Beli Sekarang (Transfer / QRIS) — {formatIDR(product.price)}
                </button>

                {product.luluUrl && (
                  <a
                    href={product.luluUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0D111A] text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <span>Pesan Edisi Cetak di Lulu.com</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}
              </>
            )}

            {/* Simpan & Bagikan */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isPending(product.id)}
                aria-pressed={isSaved(product.id)}
                onClick={async () => {
                  try {
                    const outcome = await toggleWishlist(product);
                    if (outcome === 'added') {
                      onToast?.(
                        'success',
                        lang === 'en'
                          ? `"${product.name}" added to Wishlist.`
                          : `"${product.name}" disimpan ke Daftar Keinginan.`
                      );
                    } else if (outcome === 'removed') {
                      onToast?.(
                        'info',
                        lang === 'en'
                          ? `"${product.name}" removed from Wishlist.`
                          : `"${product.name}" dihapus dari Daftar Keinginan.`
                      );
                    }
                  } catch {
                    onToast?.(
                      'error',
                      lang === 'en'
                        ? 'Failed to update Wishlist.'
                        : 'Gagal memperbarui Daftar Keinginan.'
                    );
                  }
                }}
                className={`flex-1 h-11 px-3.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                  isSaved(product.id)
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-rose-950/60'
                    : 'bg-white dark:bg-[#0D111A] border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:text-rose-700 dark:hover:text-rose-400'
                }`}
              >
                <Heart
                  className={`w-4 h-4 shrink-0 ${
                    isSaved(product.id) ? 'fill-rose-500 text-rose-600 dark:text-rose-400' : ''
                  }`}
                />
                <span className="truncate">
                  {isSaved(product.id)
                    ? lang === 'en'
                      ? 'Saved'
                      : 'Tersimpan'
                    : lang === 'en'
                    ? 'Save'
                    : 'Simpan'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleShareProduct()}
                className={`h-11 px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 ${
                  copiedLink && !canNativeShare
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300'
                    : 'bg-white dark:bg-[#0D111A] border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:text-blue-700 dark:hover:text-blue-400'
                }`}
              >
                {copiedLink && !canNativeShare ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{lang === 'en' ? 'Copied' : 'Tersalin'}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>{lang === 'en' ? 'Share' : 'Bagikan'}</span>
                  </>
                )}
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => void copyLinkToClipboard()}
                  aria-label={lang === 'en' ? 'Copy book link' : 'Salin tautan buku'}
                  className={`w-11 h-11 rounded-xl border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    copiedLink
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300'
                      : 'bg-white dark:bg-[#0D111A] border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:text-blue-700 dark:hover:text-blue-400'
                  }`}
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>

          {/* Jaminan Keamanan & Kepatuhan */}
          {!isAmazonKdp && (
            <ul className="space-y-2.5 pt-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'Stored in private server storage — no permanent public download links.'
                    : 'Berkas disimpan di penyimpanan privat — tidak ada tautan publik permanen.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'Verified manual transfer (IDR) or worldwide order fulfillment by Bina Mandiri Press.'
                    : 'Akses unduhan dibuka segera setelah admin memverifikasi bukti transfer/QRIS Anda.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  {lang === 'en'
                    ? 'Order history and renewable 2-minute private links stay in your account library.'
                    : 'Riwayat transaksi & tautan unduhan privat (berlaku 2 menit/klik) tersimpan di akun Anda.'}
                </span>
              </li>
            </ul>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              {lang === 'en'
                ? 'View Purchase & Verification Guide'
                : 'Lihat Panduan Pembelian & Verifikasi Manual'}
            </button>
          </div>
        </motion.aside>
      </div>

      {/* Ulasan Bintang 1-5 & Testimoni Pembaca */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.14, ease: EDITORIAL_EASE }}
      >
        <ProductReviewsSection
          product={product}
          onStatsChange={setReviewStats}
          onToast={onToast}
        />
      </motion.div>

      {/* Bilah Pembelian Cepat Khusus Seluler */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0D111A]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAmazonKdp
                ? 'Amazon.com'
                : lang === 'en'
                ? 'Worldwide Price'
                : 'Harga Resmi'}
            </p>
            <p className="text-base font-bold text-slate-900 dark:text-slate-50 font-mono tabular-nums truncate">
              {isAmazonKdp || (lang === 'en' && product.priceUsd)
                ? formatUSD(product.priceUsd || 9.99)
                : formatIDR(product.price)}
            </p>
          </div>
          {isAmazonKdp ? (
            <a
              href={amazonHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 px-4 rounded-xl bg-amber-500 text-slate-950 text-xs sm:text-sm font-bold hover:bg-amber-400 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Buy on Amazon</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : lang === 'en' ? (
            product.globalBuyUrl ? (
              <a
                href={product.globalBuyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Globe2 className="w-4 h-4" />
                <span>Buy Worldwide</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowGlobalContact(true);
                  window.scrollTo({ top: 320, behavior: 'smooth' });
                }}
                className="h-11 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe2 className="w-4 h-4" />
                <span>Buy Worldwide</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => onBuy(product)}
              className="h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors inline-flex items-center gap-2 shadow-sm shadow-blue-600/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              Beli Sekarang
            </button>
          )}
        </div>
      </div>

      {/* Mode Membaca Fokus Penuh + Baca Otomatis Audio AI */}
      <ReadingModeOverlay
        isOpen={readingModeOpen}
        product={product}
        storeName={brand}
        autoStartAudio={autoStartReadingAudio}
        onClose={() => setReadingModeOpen(false)}
        onBuy={onBuy}
      />
    </div>
  );
}
