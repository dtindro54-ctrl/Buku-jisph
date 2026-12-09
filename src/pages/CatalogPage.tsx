import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  FolderSearch,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CatalogSidebarCategorySkeleton,
  CatalogSkeletonGrid,
} from '../components/CatalogSkeleton';
import { FAQSection } from '../components/FAQSection';
import { ProductCard } from '../components/ProductCard';
import { SearchBarWithHistory } from '../components/SearchBarWithHistory';
import { SeoHead } from '../components/SeoHead';
import { VideoHero } from '../components/VideoHero';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api, ApiError } from '../service/api';
import {
  formatIDR,
  type Category,
  type Product,
  type StoreSettings,
} from '../types/marketplace';
import { EDITORIAL_EASE, SPRING_INDICATOR } from '../utils/motion';

type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
type SearchMode = 'keyword' | 'ai';

interface AiSearchMatch {
  productId: string;
  relevanceScore: number;
  reason: string;
}

interface AiSearchResponseState {
  query: string;
  intentSummary: string;
  suggestedCategory: string;
  detectedTopics: string[];
  matches: AiSearchMatch[];
}

const AI_SEARCH_EXAMPLES_ID = [
  'novel bahasa Inggris tentang birokrasi dan kejujuran',
  'kisah guru honorer di tepi jembatan desa',
  'audiobook MP3 lengkap dengan bonus lagu Pop Melayu',
];

const AI_SEARCH_EXAMPLES_EN = [
  'English novel about bureaucracy, patience, and honesty',
  'story of an honorary teacher in a riverside village',
  'dual-voice MP3 audiobook with Malay soundtrack',
];

interface CatalogPageProps {
  products: Product[];
  categories: Category[];
  totalLiveProducts: number;
  loading: boolean;
  error: string | null;
  searchQuery: string;
  selectedCategory: string;
  storeName?: string;
  storeSettings?: StoreSettings;
  onSearchChange: (q: string) => void;
  onCategoryChange: (category: string) => void;
  onViewDetail: (product: Product) => void;
  onBuy: (product: Product) => void;
  onOpenDiscover: () => void;
  onOpenPublisher?: () => void;
  onOpenGuide: () => void;
  onOpenAdminVideoSettings?: () => void;
  onRetry: () => void;
  onToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

interface PricePreset {
  id: string;
  labelId: string;
  labelEn: string;
  min: number | null;
  max: number | null;
}

const PRICE_PRESETS: PricePreset[] = [
  { id: 'all', labelId: 'Semua Harga', labelEn: 'All Prices', min: null, max: null },
  { id: 'under-60k', labelId: 'Di bawah Rp 60.000', labelEn: 'Under Rp 60,000', min: null, max: 60000 },
  { id: '60k-100k', labelId: 'Rp 60.000 – Rp 100.000', labelEn: 'Rp 60,000 – Rp 100,000', min: 60000, max: 100000 },
  { id: 'over-100k', labelId: 'Di atas Rp 100.000', labelEn: 'Above Rp 100,000', min: 100000, max: null },
];

function sanitizeDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return String(Math.min(Number(digits), 500_000_000));
}

export function CatalogPage({
  products,
  categories,
  totalLiveProducts,
  loading,
  error,
  searchQuery,
  selectedCategory,
  storeName,
  storeSettings,
  onSearchChange,
  onCategoryChange,
  onViewDetail,
  onBuy,
  onOpenDiscover,
  onOpenPublisher,
  onOpenGuide,
  onOpenAdminVideoSettings,
  onRetry,
  onToast,
}: CatalogPageProps) {
  const { sessionUser } = useAuth();
  const { lang } = useLanguage();
  const aiExamples = lang === 'en' ? AI_SEARCH_EXAMPLES_EN : AI_SEARCH_EXAMPLES_ID;
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'all' | 'en' | 'id'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // State Pencarian Cerdas AI (Natural Language)
  const [searchMode, setSearchMode] = useState<SearchMode>('keyword');
  const [aiSearching, setAiSearching] = useState(false);
  const [aiSearchError, setAiSearchError] = useState<string | null>(null);
  const [aiSearchResult, setAiSearchResult] = useState<AiSearchResponseState | null>(null);
  const aiRequestSeqRef = useRef(0);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setAiSearchResult(null);
      setAiSearchError(null);
    }
  }, [searchQuery]);

  const runAiSearch = async (rawQuery: string) => {
    const cleaned = rawQuery.trim();
    if (cleaned.length < 3) {
      setAiSearchError(
        lang === 'en'
          ? 'Please enter at least 3 characters so AI can understand your search.'
          : 'Tuliskan minimal 3 karakter agar AI dapat memahami maksud pencarian Anda.'
      );
      return;
    }

    const requestId = ++aiRequestSeqRef.current;
    setSearchMode('ai');
    setAiSearching(true);
    setAiSearchError(null);
    onSearchChange(cleaned);

    try {
      const response = await api.aiSearchCatalog(cleaned);
      if (requestId !== aiRequestSeqRef.current) return;
      setAiSearchResult(response);
    } catch (err) {
      if (requestId !== aiRequestSeqRef.current) return;
      const msg =
        err instanceof ApiError
          ? err.message
          : lang === 'en'
          ? 'Could not run AI search. Please try again.'
          : 'Gagal menjalankan pencarian cerdas. Silakan coba lagi.';
      setAiSearchError(msg);
      setAiSearchResult(null);
    } finally {
      if (requestId === aiRequestSeqRef.current) {
        setAiSearching(false);
      }
    }
  };

  const clearAiSearch = () => {
    aiRequestSeqRef.current += 1;
    setAiSearching(false);
    setAiSearchError(null);
    setAiSearchResult(null);
  };

  const handleSwitchSearchMode = (nextMode: SearchMode) => {
    setSearchMode(nextMode);
    setAiSearchError(null);
    if (nextMode === 'keyword') {
      clearAiSearch();
    } else if (searchQuery.trim().length >= 3 && !aiSearchResult) {
      void runAiSearch(searchQuery);
    }
  };

  const aiMatchMap = useMemo(() => {
    if (searchMode !== 'ai' || !aiSearchResult) return null;
    const map = new Map<string, AiSearchMatch>();
    for (const match of aiSearchResult.matches) {
      map.set(match.productId, match);
    }
    return map;
  }, [searchMode, aiSearchResult]);

  const catalogPriceCeiling = useMemo(() => {
    const highest = products.reduce((max, p) => Math.max(max, p.price || 0), 0);
    if (highest <= 0) return 500000;
    return Math.max(500000, Math.ceil(highest / 50000) * 50000);
  }, [products]);

  const sliderStep = catalogPriceCeiling > 2000000 ? 50000 : 10000;

  const parsedMinPrice = minPriceInput === '' ? null : Number(minPriceInput);
  const parsedMaxPrice = maxPriceInput === '' ? null : Number(maxPriceInput);
  const isPriceRangeInvalid =
    parsedMinPrice !== null && parsedMaxPrice !== null && parsedMinPrice > parsedMaxPrice;

  const hasPriceFilter = parsedMinPrice !== null || parsedMaxPrice !== null;
  const hasAnyFilter =
    selectedCategory !== 'Semua' ||
    languageFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    hasPriceFilter ||
    Boolean(aiSearchResult);

  const activeFilterCount =
    (selectedCategory !== 'Semua' ? 1 : 0) +
    (languageFilter !== 'all' ? 1 : 0) +
    (hasPriceFilter ? 1 : 0);

  const categoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name);
    return ['Semua', ...names];
  }, [categories]);

  const matchesSearchAndPrice = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (item: Product) => {
      if (languageFilter !== 'all') {
        const itemLang = (item.inLanguage || 'id').toLowerCase().startsWith('en') ? 'en' : 'id';
        if (itemLang !== languageFilter) return false;
      }
      if (aiMatchMap) {
        if (!aiMatchMap.has(item.id)) return false;
      } else if (searchMode === 'keyword') {
        const matchSearch =
          !q ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.descriptionEn || '').toLowerCase().includes(q) ||
          (item.author || '').toLowerCase().includes(q) ||
          (item.isbn || '').toLowerCase().includes(q) ||
          (item.asin || '').toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.format.toLowerCase().includes(q);
        if (!matchSearch) return false;
      }
      if (isPriceRangeInvalid) return false;
      if (parsedMinPrice !== null && item.price < parsedMinPrice) return false;
      if (parsedMaxPrice !== null && item.price > parsedMaxPrice) return false;
      return true;
    };
  }, [
    languageFilter,
    searchQuery,
    searchMode,
    aiMatchMap,
    parsedMinPrice,
    parsedMaxPrice,
    isPriceRangeInvalid,
  ]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: 0 };
    for (const item of products) {
      if (!matchesSearchAndPrice(item)) continue;
      counts.Semua += 1;
      const key = item.category.toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products, matchesSearchAndPrice]);

  const filteredProducts = useMemo(() => {
    const matched = products.filter((item) => {
      const matchCategory =
        selectedCategory === 'Semua' ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();
      return matchCategory && matchesSearchAndPrice(item);
    });

    if (sortBy === 'price_asc') {
      return [...matched].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price_desc') {
      return [...matched].sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'name_asc') {
      return [...matched].sort((a, b) => a.name.localeCompare(b.name, 'id-ID'));
    }
    if (aiMatchMap) {
      return [...matched].sort((a, b) => {
        const scoreA = aiMatchMap.get(a.id)?.relevanceScore ?? 0;
        const scoreB = aiMatchMap.get(b.id)?.relevanceScore ?? 0;
        return scoreB - scoreA;
      });
    }
    return matched;
  }, [products, selectedCategory, matchesSearchAndPrice, sortBy, aiMatchMap]);

  const activePresetId = useMemo(() => {
    const match = PRICE_PRESETS.find(
      (preset) => preset.min === parsedMinPrice && preset.max === parsedMaxPrice
    );
    return match?.id ?? null;
  }, [parsedMinPrice, parsedMaxPrice]);

  const sliderMinValue =
    parsedMinPrice === null ? 0 : Math.min(parsedMinPrice, catalogPriceCeiling);
  const sliderMaxValue =
    parsedMaxPrice === null ? catalogPriceCeiling : Math.min(parsedMaxPrice, catalogPriceCeiling);

  const applyPreset = (preset: PricePreset) => {
    setMinPriceInput(preset.min === null ? '' : String(preset.min));
    setMaxPriceInput(preset.max === null ? '' : String(preset.max));
  };

  const resetPriceFilter = () => {
    setMinPriceInput('');
    setMaxPriceInput('');
  };

  const resetAllFilters = () => {
    onSearchChange('');
    onCategoryChange('Semua');
    setLanguageFilter('all');
    resetPriceFilter();
    clearAiSearch();
  };

  const activePriceSummary = useMemo(() => {
    if (!hasPriceFilter) return null;
    if (isPriceRangeInvalid) {
      return lang === 'en' ? 'Invalid price range' : 'Rentang harga tidak valid';
    }
    if (parsedMinPrice !== null && parsedMaxPrice !== null) {
      return `${formatIDR(parsedMinPrice)} – ${formatIDR(parsedMaxPrice)}`;
    }
    if (parsedMinPrice !== null) {
      return `${lang === 'en' ? 'From' : 'Mulai'} ${formatIDR(parsedMinPrice)}`;
    }
    if (parsedMaxPrice !== null) {
      return `${lang === 'en' ? 'Up to' : 'Hingga'} ${formatIDR(parsedMaxPrice)}`;
    }
    return null;
  }, [hasPriceFilter, isPriceRangeInvalid, parsedMinPrice, parsedMaxPrice, lang]);

  const renderSidebar = (scope: 'desktop' | 'mobile') => (
    <div className="bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl p-5 space-y-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'en' ? 'Catalog Filters' : 'Filter Katalog'}
          </h2>
        </div>
        {hasAnyFilter && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}
      </div>

      {/* Daftar Kategori */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {lang === 'en' ? 'Categories' : 'Kategori'}
        </h3>
        {loading && categories.length === 0 ? (
          <CatalogSidebarCategorySkeleton />
        ) : (
          <div
            className="flex flex-col gap-1"
            role="tablist"
            aria-orientation="vertical"
            aria-label={lang === 'en' ? 'Product category filter' : 'Filter kategori produk'}
          >
            {categoryOptions.map((cat) => {
              const active = selectedCategory === cat;
              const count =
                cat === 'Semua' ? categoryCounts.Semua || 0 : categoryCounts[cat.toLowerCase()] || 0;
              const displayCat = cat === 'Semua' && lang === 'en' ? 'All Titles' : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onCategoryChange(cat)}
                  className={`relative w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                    active
                      ? 'text-white font-semibold'
                      : 'text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`catalog-category-pill-${scope}`}
                      transition={SPRING_INDICATOR}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-blue-600 shadow-xs"
                    />
                  )}
                  <span className="relative z-10 truncate">{displayCat}</span>
                  <span
                    className={`relative z-10 font-mono text-[11px] tabular-nums shrink-0 ${
                      active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter Bahasa Edisi (Global & Indonesia) */}
      <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {lang === 'en' ? 'Edition Language' : 'Bahasa Edisi'}
        </h3>
        <div
          className="grid grid-cols-3 gap-1.5"
          role="group"
          aria-label={lang === 'en' ? 'Filter by edition language' : 'Filter bahasa edisi'}
        >
          {(
            [
              { id: 'all', labelId: 'Semua', labelEn: 'All' },
              { id: 'en', labelId: 'English', labelEn: 'English' },
              { id: 'id', labelId: 'Indonesia', labelEn: 'Indonesian' },
            ] as const
          ).map((opt) => {
            const active = languageFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setLanguageFilter(opt.id)}
                className={`h-8 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-[#0D111A] border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'en' ? opt.labelEn : opt.labelId}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Rentang Harga */}
      <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'en' ? 'Price Range (IDR)' : 'Rentang Harga (IDR)'}
          </h3>
          {hasPriceFilter && (
            <button
              type="button"
              onClick={resetPriceFilter}
              className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
            >
              {lang === 'en' ? 'Clear' : 'Hapus'}
            </button>
          )}
        </div>

        {/* Preset Kisaran Harga */}
        <div
          className="flex flex-col gap-1.5"
          role="group"
          aria-label={lang === 'en' ? 'Price range presets' : 'Preset rentang harga'}
        >
          {PRICE_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(preset)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 font-semibold'
                    : 'border border-transparent text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'en' ? preset.labelEn : preset.labelId}
              </button>
            );
          })}
        </div>

        {/* Input Nominal Kustom Min & Maks */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="space-y-1">
            <label
              htmlFor="catalog-price-min"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              {lang === 'en' ? 'Minimum' : 'Minimum'}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400 dark:text-slate-500">
                Rp
              </span>
              <input
                id="catalog-price-min"
                type="text"
                inputMode="numeric"
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(sanitizeDigits(e.target.value))}
                placeholder="0"
                aria-label={lang === 'en' ? 'Minimum price in IDR' : 'Harga minimum dalam Rupiah'}
                className="w-full h-9 pl-8 pr-2 rounded-lg bg-slate-50/80 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700/80 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111622] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="catalog-price-max"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              {lang === 'en' ? 'Maximum' : 'Maksimum'}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400 dark:text-slate-500">
                Rp
              </span>
              <input
                id="catalog-price-max"
                type="text"
                inputMode="numeric"
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(sanitizeDigits(e.target.value))}
                placeholder={String(catalogPriceCeiling)}
                aria-label={lang === 'en' ? 'Maximum price in IDR' : 'Harga maksimum dalam Rupiah'}
                className="w-full h-9 pl-8 pr-2 rounded-lg bg-slate-50/80 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700/80 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111622] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>
        </div>

        {/* Slider Cepat Min & Maks */}
        <div className="space-y-3 pt-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{lang === 'en' ? 'Lower Limit' : 'Batas Bawah'}</span>
              <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                {formatIDR(sliderMinValue)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={catalogPriceCeiling}
              step={sliderStep}
              value={sliderMinValue}
              aria-label={lang === 'en' ? 'Minimum price slider' : 'Geser batas harga minimum'}
              onChange={(e) => {
                const nextMin = Number(e.target.value);
                setMinPriceInput(nextMin === 0 ? '' : String(nextMin));
                if (parsedMaxPrice !== null && nextMin > parsedMaxPrice) {
                  setMaxPriceInput(String(nextMin));
                }
              }}
              className="w-full h-1.5 rounded-lg appearance-none bg-slate-200 dark:bg-slate-700 accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{lang === 'en' ? 'Upper Limit' : 'Batas Atas'}</span>
              <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                {formatIDR(sliderMaxValue)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={catalogPriceCeiling}
              step={sliderStep}
              value={sliderMaxValue}
              aria-label={lang === 'en' ? 'Maximum price slider' : 'Geser batas harga maksimum'}
              onChange={(e) => {
                const nextMax = Number(e.target.value);
                setMaxPriceInput(nextMax >= catalogPriceCeiling ? '' : String(nextMax));
                if (parsedMinPrice !== null && nextMax < parsedMinPrice) {
                  setMinPriceInput(nextMax === 0 ? '' : String(nextMax));
                }
              }}
              className="w-full h-1.5 rounded-lg appearance-none bg-slate-200 dark:bg-slate-700 accent-blue-600 cursor-pointer"
            />
          </div>
        </div>

        {isPriceRangeInvalid && (
          <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
            {lang === 'en'
              ? 'Minimum price cannot exceed maximum price.'
              : 'Harga minimum tidak boleh melebihi harga maksimum.'}
          </p>
        )}
      </div>
    </div>
  );

  const catalogSeoTitle = useMemo(() => {
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery && selectedCategory !== 'Semua') {
      return `Cari "${trimmedQuery}" di ${selectedCategory}`;
    }
    if (trimmedQuery) {
      return `Hasil Pencarian "${trimmedQuery}"`;
    }
    if (selectedCategory !== 'Semua') {
      return `Katalog ${selectedCategory}`;
    }
    return undefined;
  }, [searchQuery, selectedCategory]);

  const catalogSeoDescription = useMemo(() => {
    const brand = storeName || 'Bina Mandiri Press';
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      return lang === 'en'
        ? `Search results for "${trimmedQuery}" in the official ${brand} catalog (ISBN novels, eBooks, and MP3 audiobooks).`
        : `Temukan buku ber-ISBN dan produk digital untuk pencarian "${trimmedQuery}" di katalog resmi ${brand}.`;
    }
    if (selectedCategory !== 'Semua') {
      return lang === 'en'
        ? `Explore official ${selectedCategory} titles from ${brand} — ISBN books on Amazon.com, Indonesian eBooks, and studio MP3 audiobooks.`
        : `Jelajahi koleksi resmi kategori ${selectedCategory} dari ${brand} — buku ber-ISBN, eBook lengkap, dan audiobook MP3 studio.`;
    }
    return lang === 'en'
      ? 'Official catalog of Bina Mandiri Press (binamandiri.my.id): English ISBN novels on Amazon.com, Indonesian eBooks with ORCID QR verification, and studio dual-voice MP3 audiobooks.'
      : 'Katalog resmi Bina Mandiri Press (binamandiri.my.id): novel bahasa Inggris di Amazon.com, eBook Indonesia ber-ISBN + QR ORCID, dan paket Audiobook MP3 studio.';
  }, [searchQuery, selectedCategory, storeName, lang]);

  const catalogStructuredData = useMemo(() => {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: storeName || 'Bina Mandiri Press',
      url: 'https://binamandiri.my.id',
      inLanguage: ['id-ID', 'en-US'],
      description: catalogSeoDescription,
    };
  }, [storeName, catalogSeoDescription]);

  return (
    <div className="space-y-12 pb-16">
      <SeoHead
        title={catalogSeoTitle}
        description={catalogSeoDescription}
        siteName={storeName || 'Bina Mandiri Press'}
        canonicalPath="/"
        structuredData={catalogStructuredData}
      />
      {/* Bagian VideoHero — Video Iklan Produk Unggulan & Promo Toko */}
      <VideoHero
        storeName={storeName || 'Bina Mandiri Press'}
        settings={storeSettings}
        products={products}
        isAdmin={Boolean(sessionUser?.isAdmin)}
        onViewProduct={onViewDetail}
        onOpenDiscover={onOpenDiscover}
        onOpenPublisher={onOpenPublisher}
        onOpenGuide={onOpenGuide}
        onOpenAdminVideoSettings={onOpenAdminVideoSettings}
      />

      {/* Katalog dengan Sidebar Kategori & Rentang Harga */}
      <section id="katalog-produk" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-8 items-start">
          {/* Sidebar Desktop */}
          <aside className="hidden lg:block lg:sticky lg:top-24" aria-label="Sidebar filter katalog">
            {renderSidebar('desktop')}
          </aside>

          {/* Kolom Utama Katalog */}
          <div className="min-w-0 space-y-6">
            {/* Toolbar Pencarian + Mode AI + Urutkan + Tombol Filter Seluler */}
            <div className="space-y-3">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((v) => !v)}
                    aria-expanded={mobileFiltersOpen}
                    className="lg:hidden inline-flex items-center gap-2 h-10 px-3.5 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Filter</span>
                    {activeFilterCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-blue-700 dark:text-blue-400">
                        ({activeFilterCount})
                      </span>
                    )}
                  </button>

                  <SearchBarWithHistory
                    value={searchQuery}
                    onChange={(val) => {
                      onSearchChange(val);
                      if (searchMode === 'ai' && aiSearchError) {
                        setAiSearchError(null);
                      }
                    }}
                    onSubmitQuery={(submitted) => {
                      if (searchMode === 'ai' && submitted.trim().length >= 3) {
                        void runAiSearch(submitted);
                      }
                    }}
                    placeholder={
                      searchMode === 'ai'
                        ? lang === 'en'
                          ? 'Describe the book topic, genre, or audiobook you need...'
                          : 'Jelaskan topik buku, novel, atau audiobook yang Anda butuhkan...'
                        : lang === 'en'
                        ? 'Filter by title, ISBN, author, or format...'
                        : 'Saring judul, ISBN, penulis, atau format...'
                    }
                    ariaLabel={
                      searchMode === 'ai'
                        ? lang === 'en'
                          ? 'Natural language AI search'
                          : 'Pencarian cerdas berbasis bahasa alami'
                        : lang === 'en'
                        ? 'Filter catalog titles'
                        : 'Saring produk katalog'
                    }
                    containerClassName="relative flex-1 min-w-0"
                    inputClassName={`w-full h-10 pl-10 pr-9 rounded-xl bg-white dark:bg-[#111622] border text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors ${
                      searchMode === 'ai'
                        ? 'border-blue-300 dark:border-blue-700/80 focus:border-blue-500 focus:ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-700/80 focus:border-blue-500 focus:ring-blue-500/20'
                    }`}
                  />

                  {searchMode === 'ai' && (
                    <button
                      type="button"
                      disabled={aiSearching || searchQuery.trim().length < 3}
                      onClick={() => void runAiSearch(searchQuery)}
                      className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs shadow-blue-600/20"
                    >
                      {aiSearching ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          {lang === 'en' ? 'Analyzing' : 'Menganalisis'}
                        </>
                      ) : (
                        <>
                          <ScanSearch className="w-3.5 h-3.5" />
                          {lang === 'en' ? 'AI Search' : 'Cari AI'}
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between xl:justify-end flex-wrap gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                  {/* Segmented Toggle Mode Pencarian */}
                  <div
                    role="group"
                    aria-label={lang === 'en' ? 'Catalog search mode' : 'Mode pencarian katalog'}
                    className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800 shrink-0"
                  >
                    <button
                      type="button"
                      aria-pressed={searchMode === 'keyword'}
                      onClick={() => handleSwitchSearchMode('keyword')}
                      className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        searchMode === 'keyword'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {lang === 'en' ? 'Keyword' : 'Kata Kunci'}
                    </button>
                    <button
                      type="button"
                      aria-pressed={searchMode === 'ai'}
                      onClick={() => handleSwitchSearchMode('ai')}
                      className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        searchMode === 'ai'
                          ? 'bg-blue-600 text-white shadow-xs font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <ScanSearch className="w-3.5 h-3.5" />
                      {lang === 'en' ? 'AI Search' : 'Pencarian AI'}
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      {lang === 'en' ? 'Catalog:' : 'Siap beli:'}{' '}
                      {loading ? (
                        <span
                          aria-hidden="true"
                          className="inline-block h-3.5 w-7 rounded bg-slate-200/80 dark:bg-slate-800 skeleton-shimmer align-middle"
                        />
                      ) : (
                        <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {totalLiveProducts}
                        </strong>
                      )}
                    </span>

                    <div className="relative inline-flex items-center">
                      <ArrowUpDown className="pointer-events-none absolute left-3 w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                      <select
                        aria-label={lang === 'en' ? 'Sort catalog' : 'Urutkan produk'}
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="h-10 pl-8 pr-8 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                      >
                        <option value="newest">
                          {aiMatchMap
                            ? lang === 'en'
                              ? 'Sort: Most Relevant'
                              : 'Urutkan: Paling Relevan'
                            : lang === 'en'
                            ? 'Sort: Featured'
                            : 'Urutkan: Terbaru'}
                        </option>
                        <option value="price_asc">
                          {lang === 'en' ? 'Lowest Price' : 'Harga Terendah'}
                        </option>
                        <option value="price_desc">
                          {lang === 'en' ? 'Highest Price' : 'Harga Tertinggi'}
                        </option>
                        <option value="name_asc">
                          {lang === 'en' ? 'Title A–Z' : 'Nama A–Z'}
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contoh Pertanyaan Bahasa Alami saat Mode AI aktif */}
              <AnimatePresence initial={false}>
                {searchMode === 'ai' && !aiSearchResult && !aiSearching && (
                  <motion.div
                    key="ai-search-examples"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400"
                  >
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      {lang === 'en'
                        ? 'Try describing what you want to read:'
                        : 'Coba deskripsikan kebutuhan Anda:'}
                    </span>
                    {aiExamples.map((example, idx) => (
                      <React.Fragment key={example}>
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void runAiSearch(example)}
                          className="text-left text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          &ldquo;{example}&rdquo;
                        </button>
                      </React.Fragment>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Notifikasi Error Pencarian AI */}
              <AnimatePresence initial={false}>
                {aiSearchError && (
                  <motion.div
                    key="ai-search-error"
                    role="alert"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                    className="bg-white dark:bg-[#111622] border border-rose-200 dark:border-rose-800/70 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-2 text-rose-700 dark:text-rose-400">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{aiSearchError}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {searchQuery.trim().length >= 3 && (
                        <button
                          type="button"
                          onClick={() => void runAiSearch(searchQuery)}
                          className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Coba lagi
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSwitchSearchMode('keyword')}
                        className="font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Pakai Kata Kunci
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Ringkasan Pemahaman Maksud Pencarian AI */}
              <AnimatePresence initial={false}>
                {searchMode === 'ai' && aiSearchResult && !aiSearching && (
                  <motion.div
                    key={`ai-summary-${aiSearchResult.query}`}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                    className="bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl px-4 py-3.5 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-400">
                          <ScanSearch className="w-3.5 h-3.5" />
                          {lang === 'en' ? 'AI Smart Search' : 'Pencarian Cerdas AI'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {lang === 'en'
                            ? `${aiSearchResult.matches.length} matching titles`
                            : `${aiSearchResult.matches.length} produk cocok secara semantik`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          clearAiSearch();
                          onSearchChange('');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {aiSearchResult.intentSummary}
                    </p>

                    {(aiSearchResult.detectedTopics.length > 0 ||
                      (aiSearchResult.suggestedCategory &&
                        aiSearchResult.suggestedCategory !== selectedCategory)) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
                        {aiSearchResult.detectedTopics.length > 0 && (
                          <span>
                            {lang === 'en' ? 'Detected topics:' : 'Topik terdeteksi:'}{' '}
                            <strong className="font-medium text-slate-700 dark:text-slate-200">
                              {aiSearchResult.detectedTopics.join(' · ')}
                            </strong>
                          </span>
                        )}
                        {aiSearchResult.suggestedCategory &&
                          aiSearchResult.suggestedCategory !== selectedCategory && (
                            <button
                              type="button"
                              onClick={() => onCategoryChange(aiSearchResult.suggestedCategory)}
                              className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                            >
                              {lang === 'en'
                                ? `Focus on ${aiSearchResult.suggestedCategory}`
                                : `Fokus ke kategori ${aiSearchResult.suggestedCategory}`}
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Panel Filter Seluler */}
            <AnimatePresence initial={false}>
              {mobileFiltersOpen && (
                <motion.div
                  key="mobile-filter-panel"
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                  className="lg:hidden overflow-hidden"
                >
                  {renderSidebar('mobile')}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Informasi Jumlah Hasil & Ringkasan Filter Aktif */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-3">
              {loading ? (
                <div className="flex items-center gap-2.5" aria-hidden="true">
                  <span className="inline-block h-3.5 w-36 rounded-md bg-slate-200/80 dark:bg-slate-800 skeleton-shimmer" />
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="inline-block h-3.5 w-24 rounded-md bg-slate-100 dark:bg-slate-800/70 skeleton-shimmer" />
                </div>
              ) : (
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                  <span>
                    {lang === 'en' ? 'Showing' : 'Menampilkan'}{' '}
                    <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      {filteredProducts.length}
                    </strong>{' '}
                    {lang === 'en' ? 'titles' : 'judul'}
                  </span>
                  {selectedCategory !== 'Semua' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {lang === 'en' ? 'Category' : 'Kategori'}{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {selectedCategory}
                        </strong>
                      </span>
                    </>
                  )}
                  {activePriceSummary && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {lang === 'en' ? 'Price' : 'Harga'}{' '}
                        <strong className="text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                          {activePriceSummary}
                        </strong>
                      </span>
                    </>
                  )}
                  {searchQuery.trim() && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {lang === 'en' ? 'Query' : 'Kata kunci'}{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          &ldquo;{searchQuery.trim()}&rdquo;
                        </strong>
                      </span>
                    </>
                  )}
                </div>
              )}

              {!loading && hasAnyFilter && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
                >
                  {lang === 'en' ? 'Reset all filters' : 'Reset semua filter'}
                </button>
              )}
            </div>

            {/* Status Loading / AI Analyzing / Error / Empty / Grid */}
            <AnimatePresence mode="wait" initial={false}>
              {loading ? (
                <CatalogSkeletonGrid key="catalog-loading-skeleton" count={6} />
              ) : aiSearching ? (
                <motion.div
                  key="catalog-ai-searching"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-2 text-xs text-blue-700 dark:text-blue-400 font-medium">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>
                      Memahami maksud pencarian &ldquo;{searchQuery.trim()}&rdquo; dan mencocokkan
                      judul, deskripsi, serta topik katalog...
                    </span>
                  </div>
                  <CatalogSkeletonGrid count={3} />
                </motion.div>
              ) : error ? (
                <motion.div
                  key="catalog-error-state"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                  className="bg-white dark:bg-[#111622] border border-rose-200 dark:border-rose-800/70 rounded-2xl p-8 text-center space-y-3"
                >
                  <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">{error}</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
                  >
                    Muat Ulang Katalog
                  </button>
                </motion.div>
              ) : filteredProducts.length === 0 ? (
                <motion.div
                  key="catalog-empty-state"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                  className="bg-white dark:bg-[#111622] border border-slate-200/80 dark:border-slate-800/90 rounded-2xl p-12 text-center space-y-3"
                >
                  <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center">
                    <FolderSearch className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {isPriceRangeInvalid
                      ? lang === 'en'
                        ? 'Invalid price range'
                        : 'Rentang harga belum sesuai'
                      : lang === 'en'
                      ? 'No matching titles found'
                      : 'Tidak ada karya yang cocok'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    {isPriceRangeInvalid
                      ? lang === 'en'
                        ? 'Ensure the minimum price is less than or equal to the maximum price.'
                        : 'Pastikan nilai harga minimum lebih kecil atau sama dengan harga maksimum.'
                      : searchMode === 'keyword' && searchQuery.trim().length >= 3
                      ? lang === 'en'
                        ? 'No exact keyword match found. Try AI Search to match themes, ISBNs, or synopses.'
                        : 'Tidak ditemukan kecocokan kata kunci persis. Coba Pencarian AI agar sistem memahami topik dan deskripsi yang Anda maksud.'
                      : lang === 'en'
                      ? 'Try adjusting the search query, category, edition language, or price range.'
                      : 'Coba ubah kata kunci pencarian, kategori, bahasa edisi, atau kisaran harga untuk melihat katalog yang tersedia.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    {searchMode === 'keyword' &&
                      searchQuery.trim().length >= 3 &&
                      !isPriceRangeInvalid && (
                        <button
                          type="button"
                          onClick={() => void runAiSearch(searchQuery)}
                          className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ScanSearch className="w-3.5 h-3.5" />
                          {lang === 'en' ? 'Try AI Search' : 'Coba Pencarian AI'}
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {lang === 'en' ? 'Reset Search & Filters' : 'Reset Pencarian & Filter'}
                    </button>
                    <button
                      type="button"
                      onClick={onOpenDiscover}
                      className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      {lang === 'en' ? 'Explore Open Library' : 'Cari di Pustaka Terbuka'}
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={`${searchMode}|${aiSearchResult?.query || ''}|${selectedCategory}|${sortBy}|${activePresetId || 'custom'}|${minPriceInput}|${maxPriceInput}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                  className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6"
                >
                  {filteredProducts.map((product, index) => (
                    <motion.div
                      key={product.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(index * 0.04, 0.24),
                        ease: EDITORIAL_EASE,
                      }}
                      className="flex flex-col"
                    >
                      <ProductCard
                        product={product}
                        matchReason={aiMatchMap?.get(product.id)?.reason}
                        onViewDetail={onViewDetail}
                        onBuy={onBuy}
                        onToast={onToast}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>
      {/* FAQ Otomatis Berbasis Kebijakan Toko & Gemini */}
      <FAQSection settings={storeSettings} onOpenGuide={onOpenGuide} />
    </div>
  );
}
