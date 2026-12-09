import React, { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getStaticProductByIdOrSlug } from '../data/catalog';
import { getCopy } from '../data/translations';
import { api, ApiError } from '../service/api';
import { formatFileSize, formatIDR, type Product } from '../types/marketplace';

interface CheckoutPageProps {
  productId: string;
  initialProduct?: Product | null;
  storeName?: string;
  onBack: () => void;
  onOrderCreated: (orderId: string) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function CheckoutPage({
  productId,
  initialProduct,
  storeName,
  onBack,
  onOrderCreated,
  onToast,
}: CheckoutPageProps) {
  const { sessionUser, loading: authLoading, loginWithGoogle } = useAuth();
  const { lang } = useLanguage();
  const copy = getCopy(lang);
  const immediateProduct = initialProduct || getStaticProductByIdOrSlug(productId);
  const [product, setProduct] = useState<Product | null>(immediateProduct);
  const [loadingProduct, setLoadingProduct] = useState(!immediateProduct);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionUser?.displayName && !buyerName) {
      setBuyerName(sessionUser.displayName);
    }
  }, [sessionUser, buyerName]);

  useEffect(() => {
    let active = true;
    const localFound = initialProduct || getStaticProductByIdOrSlug(productId);
    if (localFound) {
      setProduct(localFound);
      setLoadingProduct(false);
    } else {
      setLoadingProduct(true);
    }
    api
      .getProduct(productId)
      .then((res) => {
        if (active) setProduct(res.product);
      })
      .catch((err) => {
        if (active && !localFound) {
          setError(err instanceof Error ? err.message : 'Produk tidak ditemukan.');
        }
      })
      .finally(() => {
        if (active) setLoadingProduct(false);
      });
    return () => {
      active = false;
    };
  }, [productId, initialProduct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || product.fulfillmentType === 'amazon_kdp') return;
    setError(null);
    setSubmitting(true);

    try {
      // Kirim HANYA productIds, buyerName, buyerPhone — harga selalu dihitung ulang dari database server!
      const { order } = await api.createOrder({
        productIds: [product.id],
        buyerName: buyerName.trim(),
        buyerPhone: buyerPhone.trim(),
      });
      onToast('success', `Pesanan ${order.orderCode} berhasil dibuat.`);
      onOrderCreated(order.id);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && typeof err.payload?.existingOrderId === 'string') {
        onToast('info', err.message);
        onOrderCreated(err.payload.existingOrderId);
        return;
      }
      const msg = err instanceof Error ? err.message : 'Gagal membuat pesanan.';
      setError(msg);
      onToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const checkoutSeo = (
    <SeoHead
      title={product ? `Checkout: ${product.name}` : 'Checkout Pesanan'}
      description={
        product
          ? `Lengkapi data pembelian untuk ${product.name} (${formatIDR(product.price)}) dan dapatkan instruksi transfer manual.`
          : 'Lengkapi data pembeli untuk menerbitkan kode pesanan dan instruksi transfer manual.'
      }
      siteName={storeName}
      canonicalPath={`/checkout/${encodeURIComponent(productId)}`}
      noIndex
    />
  );

  if (loadingProduct || authLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        {checkoutSeo}
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        {checkoutSeo}
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Produk Tidak Ditemukan
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {error || 'Produk tidak tersedia untuk checkout.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
        >
          Kembali ke Katalog
        </button>
      </div>
    );
  }

  if (product.fulfillmentType === 'amazon_kdp') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-5">
        {checkoutSeo}
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
          {copy.checkout.kdpBlockedTitle}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {copy.checkout.kdpBlockedDesc}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <a
            href={product.amazonUrl || 'https://www.amazon.com/'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold"
          >
            {copy.checkout.goToAmazon}
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={onBack}
            className="h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold cursor-pointer"
          >
            {copy.detail.backToCatalog}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-6">
      {checkoutSeo}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Detail Produk
      </button>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Checkout Pesanan
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Lengkapi data pembeli untuk menerbitkan kode pesanan dan instruksi transfer manual.
        </p>
      </div>

      {!sessionUser ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Masuk untuk Melanjutkan Pembelian
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Setiap pesanan dan akses Pustaka Unduhan terikat langsung pada akun Google Anda demi keamanan berkas digital.
          </p>
          <button
            type="button"
            onClick={() => void loginWithGoogle().catch((e) => onToast('error', e.message))}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Masuk dengan Google
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Data Pembeli</h2>

            <div className="space-y-1.5">
              <label
                htmlFor="buyerEmail"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Email Akun Terverifikasi
              </label>
              <input
                id="buyerEmail"
                type="email"
                value={sessionUser.email}
                disabled
                className="w-full h-11 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-400"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="buyerName"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Nama Lengkap
              </label>
              <input
                id="buyerName"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Masukkan nama sesuai pengirim transfer"
                className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="buyerPhone"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Nomor WhatsApp / Telepon Aktif
              </label>
              <input
                id="buyerPhone"
                type="tel"
                required
                minLength={8}
                maxLength={30}
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer shadow-sm"
            >
              {submitting ? 'Membuat Pesanan...' : `Buat Pesanan — ${formatIDR(product.price)}`}
            </button>
          </form>

          {/* Ringkasan Tagihan */}
          <aside className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Ringkasan Pesanan
            </h2>
            <div className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {product.name}
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.format}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatFileSize(product.sizeBytes)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-300">
                Total Tagihan (Snapshot Harga)
              </span>
              <span className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                {formatIDR(product.price)}
              </span>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
              <p className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                Validasi Harga Server
              </p>
              <p className="leading-relaxed">
                Nominal tagihan dibaca langsung dari database server saat pesanan dibuat dan dikunci
                sebagai snapshot transaksi. Tidak ada unduhan sebelum pembayaran disetujui admin.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
