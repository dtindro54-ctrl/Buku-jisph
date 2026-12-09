import { useEffect } from 'react';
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
  jsonLdId?: string;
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

function upsertMetaTag(attr: 'name' | 'property', key: string, content?: string): void {
  const selector = `meta[${attr}="${key}"]`;
  const existing = Array.from(document.head.querySelectorAll<HTMLMetaElement>(selector));

  if (!content) {
    for (const el of existing) {
      el.remove();
    }
    return;
  }

  let primary = existing[0];
  if (!primary) {
    primary = document.createElement('meta');
    primary.setAttribute(attr, key);
    document.head.appendChild(primary);
  }
  primary.setAttribute('content', content);

  // Hapus duplikasi tag meta jika sebelumnya ada lebih dari satu di <head>
  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
}

const DEFAULT_OG_IMAGE = '/covers/og-home.svg';

function upsertCanonicalLink(href: string): void {
  const existing = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]')
  );
  let primary = existing[0];
  if (!primary) {
    primary = document.createElement('link');
    primary.setAttribute('rel', 'canonical');
    document.head.appendChild(primary);
  }
  primary.setAttribute('href', href);

  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
}

function upsertHreflangLink(hreflang: 'id' | 'en' | 'x-default', href: string): void {
  const selector = `link[rel="alternate"][hreflang="${hreflang}"]`;
  const existing = Array.from(document.head.querySelectorAll<HTMLLinkElement>(selector));
  let primary = existing[0];
  if (!primary) {
    primary = document.createElement('link');
    primary.setAttribute('rel', 'alternate');
    primary.setAttribute('hreflang', hreflang);
    document.head.appendChild(primary);
  }
  primary.setAttribute('href', href);

  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
}

function upsertJsonLdScript(
  targetId: 'book-jsonld' | 'page-jsonld',
  jsonPayload: string | null
): void {
  const otherId = targetId === 'book-jsonld' ? 'page-jsonld' : 'book-jsonld';
  const staleOther = document.getElementById(otherId);
  if (staleOther) {
    staleOther.remove();
  }

  const existing = Array.from(
    document.head.querySelectorAll<HTMLScriptElement>(`script[type="application/ld+json"]#${targetId}`)
  );

  if (!jsonPayload) {
    for (const el of existing) {
      el.remove();
    }
    return;
  }

  let scriptEl = existing[0];
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.type = 'application/ld+json';
    scriptEl.id = targetId;
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = jsonPayload;

  for (let i = 1; i < existing.length; i += 1) {
    existing[i].remove();
  }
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
  jsonLdId,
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
  const resolvedImage = resolveAbsoluteImageUrl(ogImage || DEFAULT_OG_IMAGE);
  const twitterCardType = resolvedImage ? 'summary_large_image' : 'summary';
  const serializedJsonLd = structuredData ? JSON.stringify(structuredData) : null;
  const resolvedJsonLdId: 'book-jsonld' | 'page-jsonld' =
    jsonLdId === 'book-jsonld' || ogType === 'book' ? 'book-jsonld' : 'page-jsonld';

  useEffect(() => {
    if (typeof document === 'undefined') return;

    document.documentElement.lang = lang === 'en' ? 'en' : 'id';
    document.title = resolvedTitle;

    // Update tag meta yang sudah ada di <head> tanpa membuat duplikasi
    upsertMetaTag('name', 'description', resolvedDescription);
    upsertMetaTag('name', 'robots', noIndex ? 'noindex, nofollow' : undefined);
    upsertCanonicalLink(canonicalUrl);
    upsertHreflangLink('id', `${canonicalUrl}?lang=id`);
    upsertHreflangLink('en', `${canonicalUrl}?lang=en`);
    upsertHreflangLink('x-default', canonicalUrl);

    // OpenGraph
    upsertMetaTag('property', 'og:locale', lang === 'en' ? 'en_US' : 'id_ID');
    upsertMetaTag('property', 'og:locale:alternate', lang === 'en' ? 'id_ID' : 'en_US');
    upsertMetaTag('property', 'og:site_name', brand);
    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:title', resolvedTitle);
    upsertMetaTag('property', 'og:description', resolvedDescription);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:image', resolvedImage);

    // Book & Product metadata
    upsertMetaTag('property', 'book:isbn', ogType === 'book' ? bookIsbn : undefined);
    upsertMetaTag('property', 'book:author', ogType === 'book' ? bookAuthor : undefined);
    upsertMetaTag(
      'property',
      'product:price:amount',
      ogType === 'product' && typeof productPriceIdr === 'number'
        ? String(productPriceIdr)
        : undefined
    );
    upsertMetaTag(
      'property',
      'product:price:currency',
      ogType === 'product' && typeof productPriceIdr === 'number' ? 'IDR' : undefined
    );

    // Twitter / X Card
    upsertMetaTag('name', 'twitter:card', twitterCardType);
    upsertMetaTag('name', 'twitter:title', resolvedTitle);
    upsertMetaTag('name', 'twitter:description', resolvedDescription);
    upsertMetaTag('name', 'twitter:image', resolvedImage);

    // Schema.org JSON-LD (<script type="application/ld+json" id="book-jsonld">)
    upsertJsonLdScript(resolvedJsonLdId, serializedJsonLd);
  }, [
    lang,
    resolvedTitle,
    resolvedDescription,
    noIndex,
    canonicalUrl,
    brand,
    ogType,
    resolvedImage,
    bookIsbn,
    bookAuthor,
    productPriceIdr,
    twitterCardType,
    resolvedJsonLdId,
    serializedJsonLd,
  ]);

  return null;
}
