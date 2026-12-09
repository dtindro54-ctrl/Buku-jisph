import React from 'react';
import { ArrowUpRight, ExternalLink, Globe, Heart, ShoppingBag, Star } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useWishlist } from '../context/WishlistContext';
import { getQuickRatingSummary } from '../data/sampleReviews';
import { getCopy } from '../data/translations';
import { formatIDR, formatUSD, type Product } from '../types/marketplace';
import { BookCoverArtwork } from './BookCoverArtwork';

interface ProductCardProps {
  product: Product;
  matchReason?: string;
  onViewDetail: (product: Product) => void;
  onBuy: (product: Product) => void;
  onToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ProductCard({
  product,
  matchReason,
  onViewDetail,
  onBuy,
  onToast,
}: ProductCardProps) {
  const { lang } = useLanguage();
  const copy = getCopy(lang);
  const { isSaved, isPending, toggleWishlist } = useWishlist();

  const saved = isSaved(product.id);
  const pending = isPending(product.id);
  const ratingSummary = getQuickRatingSummary(product);
  const isKdp = product.fulfillmentType === 'amazon_kdp';

  const localizedDescription =
    lang === 'en' && product.descriptionEn ? product.descriptionEn : product.description;

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const outcome = await toggleWishlist(product);
      if (outcome === 'added') {
        onToast?.(
          'success',
          lang === 'en'
            ? `"${product.name}" saved to your wishlist.`
            : `"${product.name}" disimpan ke Daftar Keinginan.`
        );
      } else if (outcome === 'removed') {
        onToast?.(
          'info',
          lang === 'en'
            ? `"${product.name}" removed from your wishlist.`
            : `"${product.name}" dihapus dari Daftar Keinginan.`
        );
      } else if (outcome === 'already_saved') {
        onToast?.(
          'info',
          lang === 'en'
            ? `"${product.name}" is already in your wishlist.`
            : `"${product.name}" sudah ada di Daftar Keinginan Anda.`
        );
      }
    } catch {
      onToast?.(
        'error',
        lang === 'en'
          ? 'Could not update wishlist. Please try again.'
          : 'Gagal memperbarui Daftar Keinginan. Silakan coba lagi.'
      );
    }
  };

  return (
    <article className="group bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 overflow-hidden flex flex-col transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-blue-500/40 dark:hover:border-blue-400/40 hover:shadow-xl hover:shadow-slate-950/[0.06] dark:hover:shadow-black/40">
      {/* Area Cover 4:3 */}
      <div className="relative w-full aspect-[4/3] bg-slate-900 overflow-hidden">
        <button
          type="button"
          onClick={() => onViewDetail(product)}
          className="block w-full h-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
        >
          <div className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]">
            <BookCoverArtwork product={product} variant="card" />
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end justify-end p-3.5">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-white/95">
              {copy.catalog.viewDetail}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => void handleToggleWishlist(e)}
          disabled={pending}
          aria-pressed={saved}
          aria-label={saved ? copy.detail.wishlistSaved : copy.detail.wishlistAdd}
          title={saved ? copy.detail.wishlistSaved : copy.detail.wishlistAdd}
          className={`absolute top-3 right-3 w-9 h-9 rounded-xl border flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60 ${
            saved
              ? 'bg-white/95 dark:bg-[#0B0F18]/90 backdrop-blur-md border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 shadow-sm'
              : 'bg-white/85 dark:bg-[#0B0F18]/75 backdrop-blur-md border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#111622] hover:text-rose-600 dark:hover:text-rose-400 shadow-xs'
          }`}
        >
          <Heart
            className={`w-4 h-4 transition-transform duration-150 ${
              saved ? 'fill-rose-500 text-rose-600 dark:text-rose-400 scale-105' : ''
            }`}
          />
        </button>
      </div>

      {/* Konten Kartu */}
      <div className="p-5 flex-1 flex flex-col">
        {/* Metadata Unboxed */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span
            className={`font-semibold ${
              isKdp ? 'text-amber-700 dark:text-amber-400' : 'text-blue-700 dark:text-blue-400'
            }`}
          >
            {isKdp ? copy.catalog.kdpBadge : product.category}
          </span>
          {product.isbn && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] tabular-nums">
                ISBN {product.isbn}
              </span>
            </>
          )}
          {!product.isbn && product.durationLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px]">{product.durationLabel}</span>
            </>
          )}
        </div>

        <h3 className="text-[16px] font-semibold text-slate-900 dark:text-slate-50 leading-snug line-clamp-2 mb-1.5">
          <button
            type="button"
            onClick={() => onViewDetail(product)}
            className="text-left hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            {product.name}
          </button>
        </h3>

        {product.author && (
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            {product.author}
          </p>
        )}

        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 mb-4 flex-1">
          {localizedDescription}
        </p>

        {ratingSummary && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-3.5">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {ratingSummary.averageRating.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {ratingSummary.totalCount} {lang === 'en' ? 'review' : 'ulasan'}
            </span>
          </div>
        )}

        {matchReason && (
          <p className="text-xs text-blue-700 dark:text-blue-300/90 leading-relaxed mb-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
            <span className="font-semibold">{lang === 'en' ? 'Relevance: ' : 'Relevansi: '}</span>
            {matchReason}
          </p>
        )}

        {/* Harga & Aksi Berdasarkan Jalur Pembelian (KDP vs Lokal IDR vs Global USD) */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800/90 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            {isKdp ? (
              <>
                <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                  Amazon.com
                </p>
                <p className="text-[14px] font-bold text-slate-950 dark:text-slate-50 font-mono tabular-nums">
                  {product.priceUsd ? formatUSD(product.priceUsd) : 'USD'}
                  {product.kindlePriceUsd ? (
                    <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 ml-1">
                      / {formatUSD(product.kindlePriceUsd)} Kindle
                    </span>
                  ) : null}
                </p>
              </>
            ) : lang === 'en' ? (
              <>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {product.globalBuyUrl && /paypal\.me|paypal\.com/i.test(product.globalBuyUrl)
                    ? 'Worldwide (PayPal USD)'
                    : 'Worldwide (USD)'}
                </p>
                <p className="text-[15px] font-bold text-slate-950 dark:text-slate-50 font-mono tabular-nums">
                  {product.priceUsd ? formatUSD(product.priceUsd) : formatIDR(product.price)}
                </p>
              </>
            ) : (
              <>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Harga Lokal
                </p>
                <p className="text-[15px] font-bold text-slate-950 dark:text-slate-50 font-mono tabular-nums">
                  {formatIDR(product.price)}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onViewDetail(product)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'Details' : 'Detail'}
            </button>

            {isKdp ? (
              <a
                href={product.amazonUrl || 'https://www.amazon.com/'}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 shadow-xs"
              >
                <span>Amazon.com</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : lang === 'en' ? (
              <button
                type="button"
                onClick={() => onViewDetail(product)}
                className="h-9 px-3 rounded-xl bg-blue-600 text-white hover:bg-blue-500 text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs shadow-blue-600/20"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{copy.catalog.buyWorldwideCta}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onBuy(product)}
                className="h-9 px-3.5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 active:scale-[0.98] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs shadow-blue-600/20"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Beli</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
