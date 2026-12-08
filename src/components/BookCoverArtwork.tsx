import React, { useState } from 'react';
import { BookOpen, Headphones } from 'lucide-react';
import type { Product } from '../types/marketplace';

interface BookCoverArtworkProps {
  product: Product;
  variant?: 'card' | 'detail' | 'compact';
  className?: string;
}

interface CoverPalette {
  bg: string;
  spine: string;
  accent: string;
  tag: string;
  isAudio?: boolean;
}

function getCoverPalette(product: Product): CoverPalette {
  const key = product.coverStyle || product.id;
  switch (key) {
    case 'five-working-days':
      return {
        bg: 'from-[#0D1628] via-[#13223D] to-[#0B1220]',
        spine: 'bg-amber-400/80',
        accent: 'text-amber-300',
        tag: 'AMAZON KDP · ENGLISH NOVEL',
      };
    case 'honorary-teacher':
      return {
        bg: 'from-[#0C1A24] via-[#132E3C] to-[#09131C]',
        spine: 'bg-sky-400/80',
        accent: 'text-sky-300',
        tag: 'AMAZON KDP · PAPERBACK',
      };
    case 'langkah-kaki':
      return {
        bg: 'from-[#181226] via-[#261B38] to-[#110D1C]',
        spine: 'bg-amber-300/85',
        accent: 'text-amber-200',
        tag: 'EDISI LENGKAP + QR ORCID',
      };
    case 'hubungan-pernikahan':
      return {
        bg: 'from-[#1C121D] via-[#2E1929] to-[#120C14]',
        spine: 'bg-rose-300/80',
        accent: 'text-rose-200',
        tag: 'EDISI LENGKAP + QR ORCID',
      };
    case 'audiobook-langkah-kaki':
      return {
        bg: 'from-[#0B1E22] via-[#103038] to-[#081317]',
        spine: 'bg-emerald-400/85',
        accent: 'text-emerald-300',
        tag: 'AUDIOBOOK MP3 · + OST POP MELAYU',
        isAudio: true,
      };
    case 'audiobook-hubungan-pernikahan':
      return {
        bg: 'from-[#11152A] via-[#1C2345] to-[#0B0E1D]',
        spine: 'bg-blue-400/85',
        accent: 'text-blue-300',
        tag: 'AUDIOBOOK MP3 · DUAL-VOICE',
        isAudio: true,
      };
    default:
      return {
        bg: 'from-[#0F172A] via-[#172554] to-[#090D16]',
        spine: 'bg-blue-400/80',
        accent: 'text-blue-300',
        tag: product.category.toUpperCase(),
        isAudio: product.category.toLowerCase().includes('audio'),
      };
  }
}

export function BookCoverArtwork({
  product,
  variant = 'card',
  className = '',
}: BookCoverArtworkProps) {
  const [imgError, setImgError] = useState(false);

  if (product.thumbnailUrl && !imgError) {
    return (
      <img
        src={product.thumbnailUrl}
        alt={product.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  const palette = getCoverPalette(product);
  const isCompact = variant === 'compact';
  const isDetail = variant === 'detail';
  const authorLine = product.author || 'Indro Dt. Karyanto, S.H., M.Pd.';

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${palette.bg} text-slate-100 select-none flex flex-col justify-between ${
        isCompact ? 'p-3' : isDetail ? 'p-6 sm:p-8' : 'p-5'
      } ${className}`}
    >
      {/* Editorial Left Spine & Subtle Paper Grid */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 ${isCompact ? 'w-1' : 'w-1.5'} ${palette.spine}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/[0.04] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent"
      />

      {/* Top Imprint Row */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className={`font-mono uppercase tracking-[0.14em] ${palette.accent} ${
            isCompact ? 'text-[8px]' : 'text-[10px]'
          } font-semibold truncate`}
        >
          {palette.tag}
        </span>
        <span className="shrink-0 text-white/60">
          {palette.isAudio ? (
            <Headphones className={isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          ) : (
            <BookOpen className={isCompact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          )}
        </span>
      </div>

      {/* Center Editorial Typography */}
      <div className="relative z-10 my-auto py-2 space-y-2">
        {palette.isAudio && !isCompact && (
          <div className="flex items-end gap-1 h-4 mb-2 opacity-75" aria-hidden="true">
            {[45, 80, 55, 100, 65, 90, 40, 75, 95, 50, 70, 35].map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}%` }}
                className={`w-1 rounded-full ${palette.spine}`}
              />
            ))}
          </div>
        )}
        <p
          className={`font-display font-semibold tracking-tight text-white leading-snug ${
            isCompact
              ? 'text-xs line-clamp-3'
              : isDetail
              ? 'text-xl sm:text-2xl leading-tight'
              : 'text-[15px] sm:text-base line-clamp-3'
          }`}
        >
          {product.name}
        </p>
        {!isCompact && (
          <p className="text-xs text-slate-300/90 font-medium truncate">
            {authorLine}
          </p>
        )}
      </div>

      {/* Bottom Bibliographic Bar */}
      <div className="relative z-10 pt-2.5 border-t border-white/15 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-300/90">
        <span className="truncate font-semibold tracking-wider text-white/85">
          BINA MANDIRI PRESS
        </span>
        {!isCompact && (
          <span className="shrink-0 tabular-nums text-slate-300">
            {product.isbn
              ? `ISBN ${product.isbn}`
              : product.durationLabel || product.format}
          </span>
        )}
      </div>
    </div>
  );
}
