import React from 'react';
import { motion } from 'motion/react';
import { EDITORIAL_EASE } from '../utils/motion';

interface CardPattern {
  categoryWidth: string;
  formatWidth: string;
  sizeWidth: string;
  titleLine1Width: string;
  titleLine2Width: string;
  descLine2Width: string;
  priceWidth: string;
}

const CARD_PATTERNS: CardPattern[] = [
  {
    categoryWidth: 'w-16',
    formatWidth: 'w-8',
    sizeWidth: 'w-11',
    titleLine1Width: 'w-[88%]',
    titleLine2Width: 'w-[58%]',
    descLine2Width: 'w-[78%]',
    priceWidth: 'w-24',
  },
  {
    categoryWidth: 'w-20',
    formatWidth: 'w-9',
    sizeWidth: 'w-10',
    titleLine1Width: 'w-[92%]',
    titleLine2Width: 'w-[46%]',
    descLine2Width: 'w-[84%]',
    priceWidth: 'w-20',
  },
  {
    categoryWidth: 'w-14',
    formatWidth: 'w-8',
    sizeWidth: 'w-12',
    titleLine1Width: 'w-[82%]',
    titleLine2Width: 'w-[64%]',
    descLine2Width: 'w-[72%]',
    priceWidth: 'w-28',
  },
  {
    categoryWidth: 'w-[72px]',
    formatWidth: 'w-9',
    sizeWidth: 'w-11',
    titleLine1Width: 'w-[90%]',
    titleLine2Width: 'w-[52%]',
    descLine2Width: 'w-[80%]',
    priceWidth: 'w-24',
  },
  {
    categoryWidth: 'w-16',
    formatWidth: 'w-10',
    sizeWidth: 'w-10',
    titleLine1Width: 'w-[85%]',
    titleLine2Width: 'w-[60%]',
    descLine2Width: 'w-[76%]',
    priceWidth: 'w-20',
  },
  {
    categoryWidth: 'w-[76px]',
    formatWidth: 'w-8',
    sizeWidth: 'w-12',
    titleLine1Width: 'w-[94%]',
    titleLine2Width: 'w-[48%]',
    descLine2Width: 'w-[82%]',
    priceWidth: 'w-24',
  },
];

interface ProductCardSkeletonProps {
  index: number;
}

function ProductCardSkeleton({ index }: ProductCardSkeletonProps) {
  const pattern = CARD_PATTERNS[index % CARD_PATTERNS.length];
  const shimmerStyle = {
    '--shimmer-delay': `${index * 95}ms`,
  } as React.CSSProperties;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.045, 0.24),
        ease: EDITORIAL_EASE,
      }}
      style={shimmerStyle}
      className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 overflow-hidden flex flex-col shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
    >
      {/* Area Media 4:3 — selaras dengan rasio kartu produk asli */}
      <div className="relative w-full aspect-[4/3] bg-slate-100/95 dark:bg-[#151C2B] skeleton-shimmer">
        {/* Aksen komposisi editorial halus di dalam bingkai gambar */}
        <div className="absolute inset-x-6 bottom-5 flex items-end justify-between opacity-45 dark:opacity-35">
          <div className="space-y-1.5">
            <div className="h-2 w-12 rounded-full bg-slate-300/70 dark:bg-slate-600/50" />
            <div className="h-2.5 w-24 rounded-full bg-slate-300/80 dark:bg-slate-600/60" />
          </div>
          <div className="h-6 w-6 rounded-lg bg-slate-300/60 dark:bg-slate-600/45" />
        </div>

        {/* Slot tombol Daftar Keinginan di kanan atas */}
        <div className="absolute top-3 right-3 w-10 h-10 rounded-xl bg-white/80 dark:bg-[#0B0F18]/75 border border-slate-200/70 dark:border-white/10" />
      </div>

      {/* Konten Kartu — urutan bidang identik dengan ProductCard */}
      <div className="p-5 flex-1 flex flex-col">
        {/* Baris metadata unboxed (Kategori · Format · Ukuran) */}
        <div className="flex items-center gap-2 mb-2.5">
          <div
            className={`h-3 ${pattern.categoryWidth} rounded-md bg-blue-100/80 dark:bg-blue-500/15 skeleton-shimmer`}
          />
          <span className="text-[10px] leading-none text-slate-300 dark:text-slate-700 select-none">
            ·
          </span>
          <div
            className={`h-3 ${pattern.formatWidth} rounded-md bg-slate-200/75 dark:bg-slate-800 skeleton-shimmer`}
          />
          <span className="text-[10px] leading-none text-slate-300 dark:text-slate-700 select-none">
            ·
          </span>
          <div
            className={`h-3 ${pattern.sizeWidth} rounded-md bg-slate-200/75 dark:bg-slate-800 skeleton-shimmer`}
          />
        </div>

        {/* Judul Produk 2 baris */}
        <div className="space-y-2 mb-3">
          <div
            className={`h-[18px] ${pattern.titleLine1Width} rounded-md bg-slate-200/90 dark:bg-slate-700/75 skeleton-shimmer`}
          />
          <div
            className={`h-[18px] ${pattern.titleLine2Width} rounded-md bg-slate-200/75 dark:bg-slate-700/55 skeleton-shimmer`}
          />
        </div>

        {/* Deskripsi 2 baris */}
        <div className="space-y-2 mb-4 flex-1">
          <div className="h-3.5 w-full rounded-md bg-slate-100 dark:bg-slate-800/85 skeleton-shimmer" />
          <div
            className={`h-3.5 ${pattern.descLine2Width} rounded-md bg-slate-100 dark:bg-slate-800/85 skeleton-shimmer`}
          />
        </div>

        {/* Ringkasan Rating & Ulasan */}
        <div className="flex items-center gap-2 mb-4">
          <div className="w-3.5 h-3.5 rounded-sm bg-amber-200/70 dark:bg-amber-500/20 skeleton-shimmer shrink-0" />
          <div className="h-3 w-7 rounded-md bg-slate-200/80 dark:bg-slate-700/65 skeleton-shimmer" />
          <span className="text-[10px] leading-none text-slate-300 dark:text-slate-700 select-none">
            ·
          </span>
          <div className="h-3 w-16 rounded-md bg-slate-100 dark:bg-slate-800/85 skeleton-shimmer" />
        </div>

        {/* Footer Harga & Tombol Aksi */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800/90 flex items-center justify-between gap-2.5">
          <div className="space-y-1.5">
            <div className="h-2.5 w-9 rounded bg-slate-100 dark:bg-slate-800/85 skeleton-shimmer" />
            <div
              className={`h-[18px] ${pattern.priceWidth} rounded-md bg-slate-200/90 dark:bg-slate-700/75 skeleton-shimmer`}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="h-9 w-[62px] rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/40 skeleton-shimmer" />
            <div className="h-9 w-[72px] rounded-xl bg-blue-600/15 dark:bg-blue-500/20 skeleton-shimmer" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

interface CatalogSkeletonGridProps {
  count?: number;
}

export function CatalogSkeletonGrid({ count = 6 }: CatalogSkeletonGridProps) {
  return (
    <motion.div
      key="catalog-skeleton-grid"
      role="status"
      aria-busy="true"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6"
    >
      <span className="sr-only">Memuat koleksi produk digital...</span>
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} index={idx} />
      ))}
    </motion.div>
  );
}

export function CatalogSidebarCategorySkeleton() {
  const widths = ['w-24', 'w-28', 'w-20', 'w-32', 'w-24'];
  return (
    <div className="flex flex-col gap-1.5" aria-hidden="true">
      {widths.map((widthClass, idx) => (
        <div
          key={idx}
          style={{ '--shimmer-delay': `${idx * 70}ms` } as React.CSSProperties}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl"
        >
          <div
            className={`h-3.5 ${widthClass} rounded-md bg-slate-100 dark:bg-slate-800/80 skeleton-shimmer`}
          />
          <div className="h-3 w-5 rounded bg-slate-100 dark:bg-slate-800/70 skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}
