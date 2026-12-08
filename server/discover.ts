import { z } from 'zod';
import type {
  DiscoveredResource,
  DiscoverFilterType,
  DiscoverLanguageFilter,
  DiscoverSearchResponse,
} from '../src/types/marketplace.ts';

const USER_AGENT = 'PusatUnduhanDigital/1.0 (+https://pusatunduhan.local)';
const PROVIDER_TIMEOUT_MS = 7500;

export const discoverQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  type: z.enum(['all', 'books', 'documents']).optional().default('all'),
  lang: z.enum(['all', 'id', 'en']).optional().default('all'),
});

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
    return true;
  }
  return false;
}

function sanitizeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return undefined;

  try {
    const parsed = new URL(trimmed);
    if (isBlockedHost(parsed.hostname)) return undefined;
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'archive.org' ||
        parsed.hostname.endsWith('.archive.org') ||
        parsed.hostname === 'www.gutenberg.org' ||
        parsed.hostname === 'gutenberg.org' ||
        parsed.hostname === 'dx.doi.org' ||
        parsed.hostname === 'doi.org')
    ) {
      parsed.protocol = 'https:';
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function reconstructAbstract(invertedIndex: unknown, maxLen = 280): string {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const entries: Array<[number, string]> = [];
  for (const [word, positions] of Object.entries(invertedIndex as Record<string, unknown>)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === 'number' && Number.isFinite(pos) && pos >= 0 && pos < 120) {
        entries.push([pos, word]);
      }
    }
  }
  if (entries.length === 0) return '';
  entries.sort((a, b) => a[0] - b[0]);
  const text = cleanText(entries.map((e) => e[1]).join(' '), maxLen);
  return text.length >= maxLen ? `${text.replace(/\s+\S*$/, '')}…` : text;
}

function normalizeLanguageLabel(code: unknown): string | undefined {
  const val = Array.isArray(code) ? code[0] : code;
  if (typeof val !== 'string') return undefined;
  const lower = val.trim().toLowerCase();
  if (lower === 'id' || lower === 'ind' || lower === 'indonesian') return 'Indonesia';
  if (lower === 'en' || lower === 'eng' || lower === 'english') return 'Inggris';
  if (lower === 'ms' || lower === 'msa' || lower === 'malay') return 'Melayu';
  if (lower === 'ar' || lower === 'ara' || lower === 'arabic') return 'Arab';
  if (lower === 'de' || lower === 'ger' || lower === 'deu') return 'Jerman';
  if (lower === 'fr' || lower === 'fre' || lower === 'fra') return 'Prancis';
  if (lower === 'es' || lower === 'spa') return 'Spanyol';
  return lower.length <= 16 ? lower.toUpperCase() : undefined;
}

function sanitizeArchiveQuery(query: string): string {
  // Hapus operator Lucene yang dapat merusak sintaks kueri Internet Archive
  return query.replace(/[:"()\[\]{}^~*?!\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchInternetArchive(
  query: string,
  lang: DiscoverLanguageFilter,
  limit: number
): Promise<DiscoveredResource[]> {
  const safeQ = sanitizeArchiveQuery(query);
  if (!safeQ) return [];

  const clauses = [`(${safeQ})`, 'mediatype:texts'];
  if (lang === 'id') {
    clauses.push('(language:ind OR language:Indonesian OR language:id)');
  } else if (lang === 'en') {
    clauses.push('(language:eng OR language:English OR language:en)');
  }

  const url = new URL('https://archive.org/advancedsearch.php');
  url.searchParams.set('q', clauses.join(' AND '));
  url.searchParams.set('rows', String(limit));
  url.searchParams.set('page', '1');
  url.searchParams.set('output', 'json');
  for (const field of [
    'identifier',
    'title',
    'creator',
    'year',
    'description',
    'subject',
    'language',
    'publisher',
    'format',
  ]) {
    url.searchParams.append('fl[]', field);
  }

  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Internet Archive HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    response?: {
      docs?: Array<Record<string, unknown>>;
    };
  };

  const docs = Array.isArray(json.response?.docs) ? json.response.docs : [];
  const items: DiscoveredResource[] = [];

  for (const doc of docs) {
    const identifier = typeof doc.identifier === 'string' ? doc.identifier.trim() : '';
    const title = cleanText(
      Array.isArray(doc.title) ? doc.title[0] : doc.title,
      180
    );
    if (!identifier || !title || !/^[a-zA-Z0-9._\-]+$/.test(identifier)) continue;

    const creatorsRaw = Array.isArray(doc.creator)
      ? doc.creator
      : typeof doc.creator === 'string'
      ? [doc.creator]
      : [];
    const authors = creatorsRaw
      .map((c) => cleanText(c, 80))
      .filter(Boolean)
      .slice(0, 3);

    const formatsRaw = Array.isArray(doc.format)
      ? doc.format.map((f) => String(f).toLowerCase())
      : typeof doc.format === 'string'
      ? [doc.format.toLowerCase()]
      : [];
    const hasPdf = formatsRaw.some((f) => f.includes('pdf'));
    const hasEpub = formatsRaw.some((f) => f.includes('epub'));
    const formatLabel = hasPdf && hasEpub ? 'PDF / EPUB' : hasPdf ? 'PDF' : hasEpub ? 'EPUB' : 'E-Book';

    const subjectsRaw = Array.isArray(doc.subject)
      ? doc.subject
      : typeof doc.subject === 'string'
      ? [doc.subject]
      : [];
    const subjects = subjectsRaw
      .map((s) => cleanText(s, 40))
      .filter(Boolean)
      .slice(0, 3);

    const descRaw = Array.isArray(doc.description) ? doc.description[0] : doc.description;
    const summary =
      cleanText(descRaw, 260) ||
      `Koleksi buku dan dokumen digital terbuka dari Internet Archive (${formatLabel}).`;

    const yearNum = Number(Array.isArray(doc.year) ? doc.year[0] : doc.year);
    const year = Number.isInteger(yearNum) && yearNum > 1400 && yearNum <= 2100 ? yearNum : undefined;

    const sourceUrl = `https://archive.org/details/${encodeURIComponent(identifier)}`;
    const coverUrl = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;

    items.push({
      id: `ia-${identifier}`,
      type: 'book',
      source: 'Internet Archive',
      title,
      authors: authors.length > 0 ? authors : ['Internet Archive Contributor'],
      year,
      language: normalizeLanguageLabel(doc.language),
      format: formatLabel,
      summary,
      subjects,
      publisher: cleanText(Array.isArray(doc.publisher) ? doc.publisher[0] : doc.publisher, 80) || undefined,
      coverUrl,
      directUrl: sourceUrl,
      directLabel: 'Baca & Unduh di Archive',
      sourceUrl,
      isFreeAccess: true,
    });
  }

  return items;
}

async function fetchGutendexBooks(
  query: string,
  lang: DiscoverLanguageFilter,
  limit: number
): Promise<DiscoveredResource[]> {
  const url = new URL('https://gutendex.com/books/');
  url.searchParams.set('search', query);
  if (lang === 'id') {
    url.searchParams.set('languages', 'id,ms');
  } else if (lang === 'en') {
    url.searchParams.set('languages', 'en');
  }

  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Gutendex HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    results?: Array<{
      id?: number;
      title?: string;
      authors?: Array<{ name?: string }>;
      subjects?: string[];
      bookshelves?: string[];
      languages?: string[];
      formats?: Record<string, string>;
      download_count?: number;
    }>;
  };

  const results = Array.isArray(json.results) ? json.results.slice(0, limit) : [];
  const items: DiscoveredResource[] = [];

  for (const book of results) {
    const idNum = Number(book.id);
    const title = cleanText(book.title, 180);
    if (!Number.isInteger(idNum) || !title) continue;

    const authors = Array.isArray(book.authors)
      ? book.authors.map((a) => cleanText(a?.name, 80)).filter(Boolean).slice(0, 3)
      : [];

    const formats = book.formats || {};
    const epubUrl =
      sanitizeHttpsUrl(formats['application/epub+zip']) ||
      sanitizeHttpsUrl(formats['application/x-mobipocket-ebook']);
    const htmlUrl =
      sanitizeHttpsUrl(formats['text/html']) ||
      sanitizeHttpsUrl(formats['text/html; charset=utf-8']) ||
      sanitizeHttpsUrl(formats['text/plain; charset=utf-8']);
    const coverUrl = sanitizeHttpsUrl(formats['image/jpeg']);
    const sourceUrl = `https://www.gutenberg.org/ebooks/${idNum}`;

    const subjects = [
      ...(Array.isArray(book.bookshelves) ? book.bookshelves : []),
      ...(Array.isArray(book.subjects) ? book.subjects : []),
    ]
      .map((s) => cleanText(s.replace(/^Browsing:\s*/i, ''), 42))
      .filter(Boolean)
      .slice(0, 3);

    const directUrl = epubUrl || htmlUrl || sourceUrl;
    const directLabel = epubUrl ? 'Unduh EPUB Gratis' : 'Baca E-Book Online';
    const format = epubUrl ? 'EPUB' : 'HTML / E-Book';

    items.push({
      id: `gutenberg-${idNum}`,
      type: 'book',
      source: 'Project Gutenberg',
      title,
      authors: authors.length > 0 ? authors : ['Domain Publik'],
      language: normalizeLanguageLabel(book.languages?.[0]),
      format,
      summary:
        subjects.length > 0
          ? `E-book domain publik resmi dari Project Gutenberg mencakup topik ${subjects.join(', ')}.`
          : 'E-book domain publik legal yang tersedia gratis dari koleksi Project Gutenberg.',
      subjects,
      publisher: 'Project Gutenberg',
      coverUrl,
      directUrl,
      directLabel,
      sourceUrl,
      isFreeAccess: true,
    });
  }

  return items;
}

async function fetchOpenAlexWorks(
  query: string,
  kind: 'book' | 'document',
  lang: DiscoverLanguageFilter,
  limit: number
): Promise<DiscoveredResource[]> {
  const url = new URL('https://api.openalex.org/works');
  url.searchParams.set('search', query);

  const filters = ['is_oa:true'];
  if (kind === 'book') {
    filters.push('type:book|monograph|edited-book');
  } else {
    filters.push('type:article|report|preprint|book-chapter');
  }
  if (lang === 'id') {
    filters.push('language:id');
  } else if (lang === 'en') {
    filters.push('language:en');
  }

  url.searchParams.set('filter', filters.join(','));
  url.searchParams.set('per-page', String(limit));
  url.searchParams.set(
    'select',
    'id,doi,display_name,publication_year,language,type,cited_by_count,open_access,primary_location,authorships,abstract_inverted_index,topics'
  );

  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`OpenAlex HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    results?: Array<{
      id?: string;
      doi?: string;
      display_name?: string;
      publication_year?: number;
      language?: string;
      type?: string;
      cited_by_count?: number;
      open_access?: { oa_url?: string; is_oa?: boolean };
      primary_location?: {
        pdf_url?: string;
        landing_page_url?: string;
        source?: { display_name?: string };
      };
      authorships?: Array<{ author?: { display_name?: string } }>;
      abstract_inverted_index?: Record<string, number[]>;
      topics?: Array<{ display_name?: string }>;
    }>;
  };

  const results = Array.isArray(json.results) ? json.results : [];
  const items: DiscoveredResource[] = [];

  for (const work of results) {
    const title = cleanText(work.display_name, 180);
    if (!title) continue;

    const rawId = typeof work.id === 'string' ? work.id.split('/').pop() || '' : '';
    const safeId = rawId.replace(/[^a-zA-Z0-9_\-]/g, '') || String(items.length + 1);

    const authors = Array.isArray(work.authorships)
      ? work.authorships
          .map((a) => cleanText(a?.author?.display_name, 80))
          .filter(Boolean)
          .slice(0, 3)
      : [];

    const pdfUrl = sanitizeHttpsUrl(work.primary_location?.pdf_url);
    const oaUrl = sanitizeHttpsUrl(work.open_access?.oa_url);
    const landingUrl = sanitizeHttpsUrl(work.primary_location?.landing_page_url);
    const doiUrl = sanitizeHttpsUrl(work.doi);
    const openAlexUrl = sanitizeHttpsUrl(work.id);

    const directUrl = pdfUrl || oaUrl || landingUrl || doiUrl;
    const sourceUrl = landingUrl || doiUrl || oaUrl || openAlexUrl;
    if (!sourceUrl) continue;

    const subjects = Array.isArray(work.topics)
      ? work.topics.map((t) => cleanText(t?.display_name, 40)).filter(Boolean).slice(0, 3)
      : [];

    const publisher = cleanText(work.primary_location?.source?.display_name, 90) || undefined;
    const abstractText = reconstructAbstract(work.abstract_inverted_index);
    const summary =
      abstractText ||
      (publisher
        ? `${kind === 'book' ? 'Buku digital' : 'Dokumen & artikel'} akses terbuka yang diterbitkan melalui ${publisher}.`
        : `${kind === 'book' ? 'Buku referensi' : 'Dokumen ilmiah'} akses terbuka tersedia untuk dibaca dan diunduh.`);

    const isPdf = Boolean(pdfUrl || (oaUrl && oaUrl.toLowerCase().includes('.pdf')));
    const format = isPdf ? 'PDF' : kind === 'book' ? 'E-Book OA' : 'Dokumen OA';

    items.push({
      id: `oa-${safeId}`,
      type: kind,
      source: 'OpenAlex',
      title,
      authors: authors.length > 0 ? authors : ['Penulis Akademik'],
      year:
        typeof work.publication_year === 'number' &&
        work.publication_year > 1800 &&
        work.publication_year <= 2100
          ? work.publication_year
          : undefined,
      language: normalizeLanguageLabel(work.language),
      format,
      summary,
      subjects,
      publisher,
      directUrl,
      directLabel: isPdf ? 'Unduh / Buka PDF' : 'Buka Dokumen',
      sourceUrl,
      isFreeAccess: true,
      citationCount:
        typeof work.cited_by_count === 'number' && work.cited_by_count > 0
          ? work.cited_by_count
          : undefined,
    });
  }

  return items;
}

export async function searchBooksAndDocuments(params: {
  q: string;
  type: DiscoverFilterType;
  lang: DiscoverLanguageFilter;
}): Promise<DiscoverSearchResponse> {
  const effectiveQuery = params.q.trim() || 'manajemen bisnis pendidikan indonesia';
  const sourcesQueried: string[] = [];
  const warnings: string[] = [];

  const tasks: Array<{ label: string; promise: Promise<DiscoveredResource[]> }> = [];

  if (params.type === 'all' || params.type === 'books') {
    sourcesQueried.push('Internet Archive', 'OpenAlex', 'Project Gutenberg');
    tasks.push({
      label: 'Internet Archive',
      promise: fetchInternetArchive(effectiveQuery, params.lang, params.type === 'books' ? 10 : 6),
    });
    tasks.push({
      label: 'OpenAlex Buku',
      promise: fetchOpenAlexWorks(effectiveQuery, 'book', params.lang, params.type === 'books' ? 8 : 5),
    });
    tasks.push({
      label: 'Project Gutenberg',
      promise: fetchGutendexBooks(effectiveQuery, params.lang, params.type === 'books' ? 8 : 4),
    });
  }

  if (params.type === 'all' || params.type === 'documents') {
    if (!sourcesQueried.includes('OpenAlex')) {
      sourcesQueried.push('OpenAlex');
    }
    tasks.push({
      label: 'OpenAlex Dokumen',
      promise: fetchOpenAlexWorks(
        effectiveQuery,
        'document',
        params.lang,
        params.type === 'documents' ? 16 : 9
      ),
    });
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.promise));
  const rawBuckets: DiscoveredResource[][] = [];

  settled.forEach((result, idx) => {
    if (result.status === 'fulfilled') {
      rawBuckets.push(result.value);
    } else {
      warnings.push(`Sumber ${tasks[idx].label} sedang lambat merespons.`);
    }
  });

  // Gabungkan secara bergantian (round-robin) agar buku & dokumen tampil seimbang dan tanpa duplikat judul
  const seenTitles = new Set<string>();
  const merged: DiscoveredResource[] = [];
  const maxLen = rawBuckets.reduce((max, b) => Math.max(max, b.length), 0);

  for (let i = 0; i < maxLen; i += 1) {
    for (const bucket of rawBuckets) {
      const item = bucket[i];
      if (!item) continue;
      const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, '');
      if (!normTitle || seenTitles.has(normTitle)) continue;
      seenTitles.add(normTitle);
      merged.push(item);
    }
  }

  const booksCount = merged.filter((m) => m.type === 'book').length;
  const documentsCount = merged.filter((m) => m.type === 'document').length;

  return {
    query: effectiveQuery,
    type: params.type,
    lang: params.lang,
    items: merged,
    counts: {
      total: merged.length,
      books: booksCount,
      documents: documentsCount,
    },
    sourcesQueried: Array.from(new Set(sourcesQueried)),
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}
