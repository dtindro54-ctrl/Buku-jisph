import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLanguage } from '../context/LanguageContext';

const OFFICIAL_DOMAIN = 'https://binamandiri.my.id';
const DEFAULT_SITE_NAME = 'Bina Mandiri Press';
const DEFAULT_TITLE_ID = 'Bina Mandiri Press — Katalog Resmi Buku Ber-ISBN & Audiobook Digital';
const DEFAULT_TITLE_EN = 'Bina Mandiri Press — Official ISBN Book Catalog & Studio Audiobooks';
const DEFAULT_DESCRIPTION_ID =
  'Penerbit resmi buku ber-ISBN, novel sastra sosial berbahasa Indonesia & Inggris, serta paket audiobook MP3 studio karya Indro Dt. Karyanto di binamandiri.my.id.';
const DEFAULT_DESCRIPTION_EN =
  'Official independent publisher of ISBN literary fiction (English & Indonesian) and dual-voice MP3 audiobooks by Indro Dt. Karyanto at binamandiri.my.id.';

export interface SeoHeadProps {
  title?: string;
  fullTitle?: boolean;
  description?: string;
  siteName?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product' | 'book';
  ogImage?: string;
  bookIsbn?: string;
  bookAuthor?: string;
  productPriceIdr?: number;
  noIndex?: boolean;
  structuredData?: Record<string, unknown> | null;
}

export function normalizeSeoDescription(
  raw: string | undefined,
  fallback = DEFAULT_DESCRIPTION_ID,
  maxLength = 158
): string {
  if (!raw) return fallback;
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (!collapsed) return fallback;
  if (collapsed.length <= maxLength) return collapsed;

  const sliced = collapsed.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cleanCut = lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced;
  return `${cleanCut.replace(/[.,;:!?-]+$/, '')}…`;
}

function resolveCanonicalUrl(canonicalPath?: string): string {
  const pathPart =
    canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const normalizedPath = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  return `${OFFICIAL_DOMAIN}${normalizedPath}`;
}

function resolveAbsoluteImageUrl(urlOrPath?: string): string | undefined {
  if (!urlOrPath) return undefined;
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  const normalizedPath = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`;
  return `${OFFICIAL_DOMAIN}${normalizedPath}`;
}

export function SeoHead({
  title,
  fullTitle = false,
  description,
  siteName,
  canonicalPath,
  ogType = 'website',
  ogImage,
  bookIsbn,
  bookAuthor,
  productPriceIdr,
  noIndex = false,
  structuredData,
}: SeoHeadProps) {
  const { lang } = useLanguage();
  const rawBrand = (siteName || '').trim();
  const lower = rawBrand.toLowerCase();
  const brand =
    !rawBrand ||
    lower === 'indra' ||
    lower === 'indranewspaper' ||
    lower === 'pusat unduhan digital'
      ? DEFAULT_SITE_NAME
      : rawBrand;

  const defaultTitle = lang === 'en' ? DEFAULT_TITLE_EN : DEFAULT_TITLE_ID;
  const defaultDesc = lang === 'en' ? DEFAULT_DESCRIPTION_EN : DEFAULT_DESCRIPTION_ID;

  const resolvedTitle = title
    ? fullTitle
      ? title.trim()
      : `${title.trim()} — ${brand}`
    : defaultTitle;

  const resolvedDescription = normalizeSeoDescription(description, defaultDesc);
  const canonicalUrl = resolveCanonicalUrl(canonicalPath);
  const resolvedImage = resolveAbsoluteImageUrl(ogImage);
  const twitterCardType = resolvedImage ? 'summary_large_image' : 'summary';

  return (
    <Helmet prioritizeSeoTags>
      <html lang={lang === 'en' ? 'en' : 'id'} />
      <title>{resolvedTitle}</title>
      <meta name="description" content={resolvedDescription} />

      {noIndex && <meta name="robots" content="noindex, nofollow" />}
      <link rel="canonical" href={canonicalUrl} />

      {/* OpenGraph */}
      <meta property="og:locale" content={lang === 'en' ? 'en_US' : 'id_ID'} />
      <meta property="og:locale:alternate" content={lang === 'en' ? 'id_ID' : 'en_US'} />
      <meta property="og:site_name" content={brand} />
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={resolvedTitle} />
      <meta property="og:description" content={resolvedDescription} />
      <meta property="og:url" content={canonicalUrl} />
      {resolvedImage && <meta property="og:image" content={resolvedImage} />}
      {ogType === 'book' && bookIsbn && <meta property="book:isbn" content={bookIsbn} />}
      {ogType === 'book' && bookAuthor && <meta property="book:author" content={bookAuthor} />}
      {ogType === 'product' && typeof productPriceIdr === 'number' && (
        <meta property="product:price:amount" content={String(productPriceIdr)} />
      )}
      {ogType === 'product' && typeof productPriceIdr === 'number' && (
        <meta property="product:price:currency" content="IDR" />
      )}

      {/* Twitter / X Card */}
      <meta name="twitter:card" content={twitterCardType} />
      <meta name="twitter:title" content={resolvedTitle} />
      <meta name="twitter:description" content={resolvedDescription} />
      {resolvedImage && <meta name="twitter:image" content={resolvedImage} />}

      {/* Schema.org JSON-LD */}
      {structuredData && (
        <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      )}
    </Helmet>
  );
}
