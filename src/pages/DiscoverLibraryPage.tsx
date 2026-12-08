import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  PlusCircle,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useAuth } from '../context/AuthContext';
import { api } from '../service/api';
import {
  formatIDR,
  type Category,
  type DiscoveredResource,
  type DiscoverFilterType,
  type DiscoverLanguageFilter,
  type DiscoverSearchResponse,
} from '../types/marketplace';

interface DiscoverLibraryPageProps {
  categories: Category[];
  storeName?: string;
  initialQuery?: string;
  onBackCatalog: () => void;
  onCatalogMutated: () => void;
  onToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

const TOPIC_SUGGESTIONS: Array<{ label: string; query: string; lang: DiscoverLanguageFilter }> = [
  { label: 'Keuangan & UMKM', query: 'manajemen keuangan UMKM', lang: 'id' },
  { label: 'Manajemen & Bisnis', query: 'manajemen bisnis strategi', lang: 'id' },
  { label: 'Sejarah Indonesia', query: 'sejarah nusantara indonesia', lang: 'id' },
  { label: 'Hukum & Ekonomi', query: 'hukum ekonomi indonesia', lang: 'id' },
  { label: 'Pendidikan & Sains', query: 'metodologi penelitian pendidikan', lang: 'id' },
  { label: 'Pemrograman & AI', query: 'python machine learning handbook', lang: 'en' },
  { label: 'Kesehatan & Gizi', query: 'kesehatan masyarakat gizi', lang: 'id' },
  { label: 'Filsafat & Sastra', query: 'philosophy classic literature', lang: 'en' },
];

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function ResourceCard({
  item,
  isAdmin,
  onImport,
}: {
  item: DiscoveredResource;
  isAdmin: boolean;
  onImport: (item: DiscoveredResource) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const safeDirectUrl = isSafeHttpsUrl(item.directUrl) ? item.directUrl : undefined;
  const safeSourceUrl = isSafeHttpsUrl(item.sourceUrl) ? item.sourceUrl : undefined;
  const primaryHref = safeDirectUrl || safeSourceUrl;

  return (
    <article className="group bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_12px_28px_-14px_rgba(15,23,42,0.16)] dark:hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)]">
      {/* Sampul Buku / Pratinjau Dokumen */}
      <div className="relative aspect-[16/10] bg-slate-100 dark:bg-[#0D111A] overflow-hidden border-b border-slate-100 dark:border-slate-800/80">
        {item.coverUrl && isSafeHttpsUrl(item.coverUrl) && !imgError ? (
          <img
            src={item.coverUrl}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50/70 dark:from-[#0D111A] dark:via-[#121826] dark:to-[#172136] p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span>{item.format}</span>
              {item.year && <span className="tabular-nums">{item.year}</span>}
            </div>
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                {item.type === 'book' ? (
                  <BookOpen className="w-5 h-5" />
                ) : (
                  <FileText className="w-5 h-5" />
                )}
              </span>
              <p className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug">
                {item.title}
              </p>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {item.publisher || item.source}
            </p>
          </div>
        )}
      </div>

      {/* Informasi Buku / Dokumen */}
      <div className="p-5 flex-1 flex flex-col gap-3">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-blue-700 dark:text-blue-400">
            {item.type === 'book' ? 'Buku' : 'Dokumen'}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span>{item.source}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span className="font-mono uppercase text-[11px]">{item.format}</span>
          {item.year && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="font-mono tabular-nums text-[11px]">{item.year}</span>
            </>
          )}
        </div>

        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
          {item.title}
        </h3>

        <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
          Oleh: <span className="text-slate-800 dark:text-slate-200">{item.authors.join(', ')}</span>
          {item.language ? ` · ${item.language}` : ''}
        </p>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-3">
          {item.summary}
        </p>

        {item.subjects.length > 0 && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
            Topik: {item.subjects.join(' · ')}
          </p>
        )}

        {/* Aksi Buka / Unduh & Impor Admin */}
        <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
          <div className="flex items-center gap-2">
            {primaryHref ? (
              <a
                href={primaryHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.directLabel || 'Buka Sumber'}</span>
              </a>
            ) : null}

            {safeSourceUrl && safeSourceUrl !== primaryHref && (
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors whitespace-nowrap"
              >
                Detail
              </a>
            )}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onImport(item)}
              className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0D111A] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Tambahkan ke Katalog Toko
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function DiscoverLibraryPage({
  categories,
  storeName,
  initialQuery = '',
  onBackCatalog,
  onCatalogMutated,
  onToast,
}: DiscoverLibraryPageProps) {
  const { sessionUser } = useAuth();
  const [inputQuery, setInputQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [filterType, setFilterType] = useState<DiscoverFilterType>('all');
  const [langFilter, setLangFilter] = useState<DiscoverLanguageFilter>('all');

  const [data, setData] = useState<DiscoverSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal impor ke katalog (khusus Administrator)
  const [importTarget, setImportTarget] = useState<DiscoveredResource | null>(null);
  const [importName, setImportName] = useState('');
  const [importCategory, setImportCategory] = useState('Dokumen/PDF');
  const [importPrice, setImportPrice] = useState('49000');
  const [importFormat, setImportFormat] = useState('PDF');
  const [importDescription, setImportDescription] = useState('');
  const [importing, setImporting] = useState(false);

  const runSearch = useCallback(
    async (q: string, type: DiscoverFilterType, lang: DiscoverLanguageFilter) => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.discoverResources({ q, type, lang });
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal mencari buku dan dokumen dari pustaka terbuka.'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void runSearch(activeQuery, filterType, langFilter);
  }, [activeQuery, filterType, langFilter, runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(inputQuery.trim());
  };

  const handleTopicClick = (topic: { query: string; lang: DiscoverLanguageFilter }) => {
    setInputQuery(topic.query);
    setLangFilter(topic.lang);
    setActiveQuery(topic.query);
  };

  const openImportModal = (item: DiscoveredResource) => {
    setImportTarget(item);
    setImportName(item.title.slice(0, 155));
    const defaultCat =
      categories.find((c) => c.name.toLowerCase().includes('dokumen'))?.name ||
      categories[0]?.name ||
      'Dokumen/PDF';
    setImportCategory(defaultCat);
    setImportPrice('49000');
    setImportFormat(item.format.slice(0, 28) || 'PDF');
    const authorLine = item.authors.length > 0 ? `Penulis: ${item.authors.join(', ')}. ` : '';
    const yearLine = item.year ? `Tahun terbit: ${item.year}. ` : '';
    const sourceLine = `Referensi sumber terbuka: ${item.source} (${item.sourceUrl}).`;
    setImportDescription(`${authorLine}${yearLine}${item.summary}\n\n${sourceLine}`.slice(0, 3800));
  };

  const handleConfirmImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importTarget) return;
    const numericPrice = Math.max(1000, Math.round(Number(importPrice.replace(/\D/g, '')) || 0));
    if (importName.trim().length < 3) {
      onToast?.('error', 'Judul produk minimal 3 karakter.');
      return;
    }
    if (importDescription.trim().length < 10) {
      onToast?.('error', 'Deskripsi produk minimal 10 karakter.');
      return;
    }

    setImporting(true);
    try {
      const safeCover =
        importTarget.coverUrl &&
        isSafeHttpsUrl(importTarget.coverUrl) &&
        importTarget.coverUrl.length <= 1024
          ? importTarget.coverUrl
          : '';
      await api.createAdminProduct({
        name: importName.trim().slice(0, 160),
        description: importDescription.trim().slice(0, 4000),
        category: importCategory.trim().slice(0, 64),
        price: Math.min(numericPrice, 500_000_000),
        format: importFormat.trim().slice(0, 32) || 'PDF',
        thumbnailUrl: safeCover,
        active: true,
      });
      onCatalogMutated();
      setImportTarget(null);
      onToast?.(
        'success',
        `"${importName.trim()}" ditambahkan ke katalog. Unggah berkas privatnya di Dashboard Admin agar siap dibeli.`
      );
    } catch (err) {
      onToast?.(
        'error',
        err instanceof Error ? err.message : 'Gagal menambahkan produk ke katalog.'
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="pb-16">
      <SeoHead
        title={
          activeQuery
            ? `Cari Buku & Dokumen: "${activeQuery}"`
            : 'Pencari Buku & Dokumen Digital Terbuka'
        }
        description="Cari dan temukan buku digital, e-book EPUB, dokumen PDF, serta publikasi akses terbuka secara langsung dari Internet Archive, OpenAlex, dan Project Gutenberg."
        siteName={storeName}
        canonicalPath="/cari-pustaka"
      />

      {/* Tajuk Pencarian Buku & Dokumen */}
      <section className="bg-white dark:bg-[#0D111A] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 space-y-6">
          <button
            type="button"
            onClick={onBackCatalog}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Katalog Toko
          </button>

          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
              Pencarian Langsung · Internet Archive · OpenAlex · Project Gutenberg
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.15]">
              Cari Buku &amp; Dokumen Digital Secara Langsung
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Temukan buku referensi, e-book EPUB, jurnal, serta dokumen PDF akses terbuka secara
              langsung berdasarkan judul, penulis, atau topik.
            </p>
          </div>

          {/* Form Pencarian Utama */}
          <form onSubmit={handleSubmit} className="max-w-4xl space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder="Ketik judul buku, topik dokumen, atau nama penulis (mis. keuangan, python, sejarah)..."
                  aria-label="Kata kunci pencarian buku dan dokumen"
                  maxLength={120}
                  className="w-full h-12 pl-10 pr-10 rounded-xl bg-slate-50 dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#141A29] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                {inputQuery && (
                  <button
                    type="button"
                    aria-label="Hapus kata kunci"
                    onClick={() => {
                      setInputQuery('');
                      setActiveQuery('');
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-sm shadow-blue-600/20 whitespace-nowrap cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Carikan Sekarang
              </button>
            </div>

            {/* Topik Cepat */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                Topik populer:
              </span>
              {TOPIC_SUGGESTIONS.map((topic) => (
                <button
                  key={topic.label}
                  type="button"
                  onClick={() => handleTopicClick(topic)}
                  className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    activeQuery === topic.query
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'bg-white dark:bg-[#111622] border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {topic.label}
                </button>
              ))}
            </div>
          </form>
        </div>
      </section>

      {/* Filter Tipe & Bahasa + Hasil Pencarian */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800/80">
          {/* Tab Tipe Sumber */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800 self-start">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'books', label: 'Buku & E-Book' },
                { id: 'documents', label: 'Dokumen & PDF' },
              ] as Array<{ id: DiscoverFilterType; label: string }>
            ).map((tab) => {
              const active = filterType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`h-8 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Filter Bahasa + Ringkasan Jumlah */}
          <div className="flex items-center flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
            {data && !loading && (
              <span>
                Ditemukan{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {data.counts.total}
                </strong>{' '}
                hasil ({data.counts.books} buku · {data.counts.documents} dokumen)
              </span>
            )}

            <div className="relative inline-flex items-center">
              <Globe className="pointer-events-none absolute left-3 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              <select
                aria-label="Filter bahasa pustaka"
                value={langFilter}
                onChange={(e) => setLangFilter(e.target.value as DiscoverLanguageFilter)}
                className="h-9 pl-8 pr-7 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Bahasa</option>
                <option value="id">Bahasa Indonesia</option>
                <option value="en">Bahasa Inggris</option>
              </select>
            </div>
          </div>
        </div>

        {/* Status Loading / Error / Empty / Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800/70" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-40 bg-slate-100 dark:bg-slate-800/70 rounded" />
                  <div className="h-5 w-4/5 bg-slate-200 dark:bg-slate-700/70 rounded" />
                  <div className="h-4 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
                  <div className="h-9 w-full bg-slate-100 dark:bg-slate-800/70 rounded-xl mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-white dark:bg-[#111622] border border-rose-200 dark:border-rose-800/70 rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">{error}</p>
            <button
              type="button"
              onClick={() => void runSearch(activeQuery, filterType, langFilter)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Coba Lagi
            </button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl p-12 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Belum ditemukan buku atau dokumen yang cocok
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Coba gunakan kata kunci yang lebih umum atau ubah filter bahasa ke Semua Bahasa.
            </p>
            <button
              type="button"
              onClick={() => {
                setInputQuery('');
                setActiveQuery('');
                setFilterType('all');
                setLangFilter('all');
              }}
              className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Tampilkan Koleksi Rekomendasi
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {data.items.map((item) => (
              <ResourceCard
                key={item.id}
                item={item}
                isAdmin={Boolean(sessionUser?.isAdmin)}
                onImport={openImportModal}
              />
            ))}
          </div>
        )}
      </section>

      {/* Modal Tambah ke Katalog Toko (Khusus Administrator) */}
      {importTarget && sessionUser?.isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-modal-title"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="import-modal-title"
                  className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50"
                >
                  Tambahkan ke Katalog Toko
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Lengkapi harga IDR dan detail produk sebelum menyimpan ke Firestore.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setImportTarget(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmImport} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="import-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Judul Produk
                </label>
                <input
                  id="import-name"
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  value={importName}
                  onChange={(e) => setImportName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="import-category"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Kategori
                  </label>
                  <select
                    id="import-category"
                    value={importCategory}
                    onChange={(e) => setImportCategory(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="import-price"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Harga (IDR)
                  </label>
                  <input
                    id="import-price"
                    type="number"
                    required
                    min={1000}
                    max={500000000}
                    step={1000}
                    value={importPrice}
                    onChange={(e) => setImportPrice(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="import-format"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Format
                  </label>
                  <input
                    id="import-format"
                    type="text"
                    required
                    maxLength={32}
                    value={importFormat}
                    onChange={(e) => setImportFormat(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="import-desc"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Deskripsi
                </label>
                <textarea
                  id="import-desc"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={4000}
                  value={importDescription}
                  onChange={(e) => setImportDescription(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 leading-relaxed focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {formatIDR(Math.max(1000, Number(importPrice) || 0))}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportTarget(null)}
                    className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={importing}
                    className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {importing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Simpan ke Katalog
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
