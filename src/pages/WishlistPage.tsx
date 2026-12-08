import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FileWarning,
  Heart,
  LogIn,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import {
  formatDateID,
  formatIDR,
  type Product,
  type WishlistItem,
} from '../types/marketplace';

interface WishlistPageProps {
  products: Product[];
  catalogLoading: boolean;
  storeName?: string;
  onViewDetail: (product: Product) => void;
  onBuy: (product: Product) => void;
  onGoCatalog: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type SortOption = 'newest' | 'price_asc' | 'price_desc';

interface ResolvedWishlistEntry {
  item: WishlistItem;
  product: Product | null;
}

export function WishlistPage({
  products,
  catalogLoading,
  storeName,
  onViewDetail,
  onBuy,
  onGoCatalog,
  onToast,
}: WishlistPageProps) {
  const { sessionUser, loading: authLoading, loginWithGoogle } = useAuth();
  const {
    items,
    loading: wishlistLoading,
    error,
    removeWishlistItem,
    clearWishlist,
    retrySync,
  } = useWishlist();

  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [signingIn, setSigningIn] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const resolvedEntries = useMemo<ResolvedWishlistEntry[]>(() => {
    return items.map((item) => ({
      item,
      product: productMap.get(item.productId) || null,
    }));
  }, [items, productMap]);

  const availableEntries = useMemo(
    () => resolvedEntries.filter((entry): entry is { item: WishlistItem; product: Product } => Boolean(entry.product)),
    [resolvedEntries]
  );

  const unavailableEntries = useMemo(
    () => resolvedEntries.filter((entry) => !entry.product),
    [resolvedEntries]
  );

  const categoryTabs = useMemo(() => {
    const unique = Array.from(new Set(availableEntries.map((entry) => entry.product.category)));
    return ['Semua', ...unique];
  }, [availableEntries]);

  const filteredAvailable = useMemo(() => {
    const list = availableEntries.filter((entry) =>
      selectedCategory === 'Semua' ? true : entry.product.category === selectedCategory
    );

    const sorted = [...list];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => a.product.price - b.product.price);
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => b.product.price - a.product.price);
    } else {
      sorted.sort((a, b) => b.item.createdAtMs - a.item.createdAtMs);
    }
    return sorted;
  }, [availableEntries, selectedCategory, sortBy]);

  const estimatedTotalIdr = useMemo(() => {
    return availableEntries.reduce((sum, entry) => sum + entry.product.price, 0);
  }, [availableEntries]);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      const user = await loginWithGoogle();
      if (user) {
        onToast('success', `Selamat datang, ${user.displayName}. Daftar Keinginan Anda telah dimuat.`);
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleRemoveMissing = async (productId: string) => {
    try {
      await removeWishlistItem(productId);
      onToast('info', 'Produk dihapus dari Daftar Keinginan.');
    } catch {
      onToast('error', 'Gagal menghapus item dari Daftar Keinginan.');
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const removedCount = await clearWishlist();
      setConfirmClear(false);
      setSelectedCategory('Semua');
      if (removedCount > 0) {
        onToast('info', `${removedCount} item dihapus dari Daftar Keinginan.`);
      }
    } catch {
      onToast('error', 'Gagal mengosongkan Daftar Keinginan.');
    } finally {
      setClearing(false);
    }
  };

  const isBusy = authLoading || wishlistLoading || (catalogLoading && items.length > 0);

  const wishlistSeo = (
    <SeoHead
      title="Daftar Keinginan"
      description="Kelola koleksi pribadi berkas digital favorit Anda yang tersimpan di akun."
      siteName={storeName}
      canonicalPath="/wishlist"
      noIndex
    />
  );

  if (!authLoading && !sessionUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {wishlistSeo}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <Heart className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Daftar Keinginan Pribadi
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
              Masuk dengan akun Google untuk menyimpan produk berkas digital incaran Anda ke
              koleksi pribadi yang tersinkronisasi aman di semua perangkat.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleLogin}
              disabled={signingIn}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'Memproses...' : 'Masuk dengan Google'}
            </button>
            <button
              type="button"
              onClick={onGoCatalog}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Katalog
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      {wishlistSeo}
      {/* Header Halaman */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onGoCatalog}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Katalog
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Daftar Keinginan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Simpan dan bandingkan produk digital pilihan Anda sebelum melanjutkan ke checkout.
          </p>
        </div>

        {!isBusy && items.length > 0 && (
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="text-left md:text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">Produk Tersimpan</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                {items.length} item
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" aria-hidden="true" />
            <div className="text-left md:text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">Estimasi Total Katalog</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                {formatIDR(estimatedTotalIdr)}
              </p>
            </div>

            {confirmClear ? (
              <div className="flex items-center gap-2 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-xl px-3 py-2">
                <span className="text-xs font-medium text-rose-900 dark:text-rose-200 whitespace-nowrap">
                  Hapus semua item?
                </span>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={clearing}
                  className="h-8 px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {clearing ? 'Menghapus...' : 'Ya, Kosongkan'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  disabled={clearing}
                  className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 hover:bg-rose-50/40 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Kosongkan Daftar
              </button>
            )}
          </div>
        )}
      </div>

      {/* Status Loading / Error / Empty / Konten */}
      {isBusy ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-36 bg-slate-100 dark:bg-slate-800 rounded" />
                <div className="h-5 w-4/5 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded" />
                <div className="h-9 w-full bg-slate-100 dark:bg-slate-800 rounded-lg mt-4" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800/70 rounded-2xl p-8 text-center space-y-4">
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">{error}</p>
          <button
            type="button"
            onClick={retrySync}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Muat Ulang Daftar Keinginan
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center">
            <Heart className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Daftar Keinginan Anda Masih Kosong
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              Tekan ikon hati pada kartu produk di katalog untuk menyimpan berkas digital yang
              ingin Anda tinjau atau beli nanti.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoCatalog}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer shadow-sm"
            >
              Jelajahi Katalog
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Toolbar Filter Kategori & Urutan */}
          {availableEntries.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
                role="tablist"
                aria-label="Filter kategori Daftar Keinginan"
              >
                {categoryTabs.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(cat)}
                      className={`h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-indigo-700 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="wishlist-sort" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Urutkan:
                </label>
                <select
                  id="wishlist-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="h-9 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                >
                  <option value="newest">Terbaru Disimpan</option>
                  <option value="price_asc">Harga Terendah</option>
                  <option value="price_desc">Harga Tertinggi</option>
                </select>
              </div>
            </div>
          )}

          {/* Grid Produk Aktif */}
          {filteredAvailable.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAvailable.map(({ product }) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onViewDetail={onViewDetail}
                  onBuy={onBuy}
                  onToast={onToast}
                />
              ))}
            </div>
          ) : availableEntries.length > 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Tidak ada produk tersimpan di kategori {selectedCategory}.
              </p>
              <button
                type="button"
                onClick={() => setSelectedCategory('Semua')}
                className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Tampilkan Semua Kategori
              </button>
            </div>
          ) : null}

          {/* Produk Tersimpan yang Tidak Lagi Aktif di Katalog */}
          {unavailableEntries.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Produk Tidak Lagi Tersedia di Katalog ({unavailableEntries.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {unavailableEntries.map(({ item }) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center shrink-0">
                        <FileWarning className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                          Produk diarsipkan
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5">
                          ID: {item.productId}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                          Disimpan {formatDateID(item.createdAt)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveMissing(item.productId)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 hover:bg-rose-50/40 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
