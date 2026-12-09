import React, { useCallback, useEffect, useState } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle2, ExternalLink, Info, XCircle } from 'lucide-react';
import { PAGE_TRANSITION } from './utils/motion';
import { AIAssistantWidget } from './components/AIAssistantWidget';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FooterNewsletterForm } from './components/FooterNewsletterForm';
import { Header } from './components/Header';
import { LegalPoliciesModal, type PolicyTabKey } from './components/LegalPoliciesModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PurchaseGuideModal } from './components/PurchaseGuideModal';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { WishlistProvider } from './context/WishlistContext';
import {
  STATIC_CATALOG_PRODUCTS,
  STATIC_STORE_SETTINGS,
  getStaticProductByIdOrSlug,
} from './data/catalog';
import { PUBLISHER_INFO } from './data/translations';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { DiscoverLibraryPage } from './pages/DiscoverLibraryPage';
import { InstallableAppsPage } from './pages/InstallableAppsPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersLibraryPage } from './pages/OrdersLibraryPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { PublisherProfilePage } from './pages/PublisherProfilePage';
import { WishlistPage } from './pages/WishlistPage';
import { api } from './service/api';
import {
  DEFAULT_CATEGORIES,
  type Category,
  type Product,
  type StoreSettings,
} from './types/marketplace';

interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

const FALLBACK_SETTINGS: StoreSettings = STATIC_STORE_SETTINGS;

function AppShell() {
  const { lang } = useLanguage();
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [products, setProducts] = useState<Product[]>(STATIC_CATALOG_PRODUCTS);
  const [totalLiveProducts, setTotalLiveProducts] = useState(STATIC_CATALOG_PRODUCTS.length);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [settings, setSettings] = useState<StoreSettings>(FALLBACK_SETTINGS);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [selectedProductCache, setSelectedProductCache] = useState<Product | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyModalTab, setPolicyModalTab] = useState<PolicyTabKey>('privacy');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const brandName = settings.storeName || PUBLISHER_INFO.name;

  const pushToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const navigate = useCallback((path: string) => {
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== path) {
      window.history.pushState({}, '', path);
    }
    const cleanPathname = path.split('?')[0] || '/';
    setCurrentPath(cleanPathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPolicyModal = useCallback((tab: PolicyTabKey) => {
    setPolicyModalTab(tab);
    setPolicyModalOpen(true);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const fetchCatalog = useCallback(async () => {
    setCatalogError(null);
    try {
      const res = await api.getCatalog();
      if (res.products.length > 0) {
        setProducts(res.products);
        setTotalLiveProducts(res.totalLiveProducts);
      }
      setCategories(res.categories.length > 0 ? res.categories : DEFAULT_CATEGORIES);
      setSettings(res.settings);
    } catch {
      // Tetap tampilkan 6 katalog resmi bawaan jika API tidak tersedia di hosting statis
      setProducts((prev) => (prev.length > 0 ? prev : STATIC_CATALOG_PRODUCTS));
      setTotalLiveProducts((prev) => (prev > 0 ? prev : STATIC_CATALOG_PRODUCTS.length));
      setCatalogError(null);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const fetchPublicSettings = useCallback(async () => {
    try {
      const res = await api.getPublicSettings();
      setSettings(res.settings);
    } catch {
      // Abaikan jika gagal menyegarkan pengaturan publik
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const handleViewDetail = (product: Product) => {
    setSelectedProductCache(product);
    navigate(`/book/${product.slug || product.id}`);
  };

  const handleBuyProduct = (product: Product) => {
    if (product.fulfillmentType === 'amazon_kdp') {
      setSelectedProductCache(product);
      navigate(`/book/${product.slug || product.id}`);
      pushToast(
        'info',
        lang === 'en'
          ? 'This title is purchased directly on Amazon.com (KDP Select).'
          : 'Buku ini dibeli langsung melalui Amazon.com (KDP Select).'
      );
      return;
    }
    if (product.isDemo) {
      pushToast('info', 'Berkas digital untuk produk ini sedang dalam tahap persiapan.');
      return;
    }
    setSelectedProductCache(product);
    navigate(`/checkout/${product.id}`);
  };

  // Pencocokan rute SPA bersih (mendukung /book/<slug> kanonis + alias /produk/<slug>)
  const renderPage = () => {
    if (currentPath.startsWith('/book/') || currentPath.startsWith('/produk/')) {
      const prefix = currentPath.startsWith('/book/') ? '/book/' : '/produk/';
      const idOrSlug = decodeURIComponent(currentPath.slice(prefix.length).replace(/\/+$/, ''));
      const cached =
        selectedProductCache &&
        (selectedProductCache.slug === idOrSlug || selectedProductCache.id === idOrSlug)
          ? selectedProductCache
          : products.find((p) => p.slug === idOrSlug || p.id === idOrSlug) ||
            getStaticProductByIdOrSlug(idOrSlug);
      return (
        <ProductDetailPage
          idOrSlug={idOrSlug}
          initialProduct={cached}
          storeName={brandName}
          onBack={() => navigate('/')}
          onBuy={handleBuyProduct}
          onOpenGuide={() => setGuideOpen(true)}
          onOpenPublisher={() => navigate('/tentang')}
          onToast={pushToast}
        />
      );
    }

    if (
      currentPath === '/tentang' ||
      currentPath === '/about' ||
      currentPath === '/penerbit'
    ) {
      return (
        <PublisherProfilePage
          products={products}
          storeName={brandName}
          onBack={() => navigate('/')}
          onViewProduct={handleViewDetail}
          onOpenPolicy={openPolicyModal}
        />
      );
    }

    if (currentPath === '/kebijakan' || currentPath === '/policies') {
      const tabParam =
        typeof window !== 'undefined'
          ? (new URLSearchParams(window.location.search).get('tab') as PolicyTabKey | null)
          : null;
      const validTab: PolicyTabKey =
        tabParam === 'terms' || tabParam === 'delivery' ? tabParam : 'privacy';
      return (
        <LegalPoliciesModal
          asPage
          initialTab={validTab}
          onBack={() => navigate('/')}
        />
      );
    }

    if (currentPath.startsWith('/checkout/')) {
      const productId = decodeURIComponent(currentPath.slice('/checkout/'.length));
      const cached =
        selectedProductCache?.id === productId
          ? selectedProductCache
          : products.find((p) => p.id === productId) || getStaticProductByIdOrSlug(productId);
      return (
        <CheckoutPage
          productId={productId}
          initialProduct={cached}
          storeName={brandName}
          onBack={() => navigate(cached ? `/book/${cached.slug}` : '/')}
          onOrderCreated={(orderId) => navigate(`/pesanan/${orderId}`)}
          onToast={pushToast}
        />
      );
    }

    if (currentPath.startsWith('/pesanan/') && currentPath.length > '/pesanan/'.length) {
      const orderId = decodeURIComponent(currentPath.slice('/pesanan/'.length));
      return (
        <OrderDetailPage
          orderId={orderId}
          settings={settings}
          onBack={() => navigate('/pesanan')}
          onGoLibrary={() => navigate('/pustaka')}
          onToast={pushToast}
        />
      );
    }

    if (currentPath === '/pesanan') {
      return (
        <OrdersLibraryPage
          initialTab="orders"
          storeName={brandName}
          onOpenOrder={(orderId) => navigate(`/pesanan/${orderId}`)}
          onGoCatalog={() => navigate('/')}
          onToast={pushToast}
        />
      );
    }

    if (currentPath === '/pustaka') {
      return (
        <OrdersLibraryPage
          initialTab="library"
          storeName={brandName}
          onOpenOrder={(orderId) => navigate(`/pesanan/${orderId}`)}
          onGoCatalog={() => navigate('/')}
          onToast={pushToast}
        />
      );
    }

    if (currentPath === '/wishlist') {
      return (
        <WishlistPage
          products={products}
          catalogLoading={catalogLoading}
          storeName={brandName}
          onViewDetail={handleViewDetail}
          onBuy={handleBuyProduct}
          onGoCatalog={() => navigate('/')}
          onToast={pushToast}
        />
      );
    }

    if (currentPath === '/cari-pustaka') {
      return (
        <DiscoverLibraryPage
          categories={categories}
          storeName={brandName}
          initialQuery={searchQuery}
          onBackCatalog={() => navigate('/')}
          onCatalogMutated={() => void fetchCatalog()}
          onToast={pushToast}
        />
      );
    }

    if (currentPath === '/aplikasi') {
      return (
        <InstallableAppsPage
          storeName={brandName}
          onBackCatalog={() => navigate('/')}
          onToast={pushToast}
        />
      );
    }

    if (currentPath.startsWith('/admin')) {
      return (
        <AdminDashboardPage
          storeName={brandName}
          onCatalogMutated={() => void fetchCatalog()}
          onSettingsMutated={() => void fetchPublicSettings()}
          onToast={pushToast}
        />
      );
    }

    return (
      <CatalogPage
        products={products}
        categories={categories}
        totalLiveProducts={totalLiveProducts}
        loading={catalogLoading}
        error={catalogError}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        storeName={brandName}
        storeSettings={settings}
        onSearchChange={setSearchQuery}
        onCategoryChange={setSelectedCategory}
        onViewDetail={handleViewDetail}
        onBuy={handleBuyProduct}
        onOpenDiscover={() => navigate('/cari-pustaka')}
        onOpenPublisher={() => navigate('/tentang')}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenAdminVideoSettings={() => navigate('/admin?tab=settings')}
        onRetry={() => void fetchCatalog()}
        onToast={pushToast}
      />
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#090C12] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Header
        storeName={brandName}
        currentPath={currentPath}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNavigate={navigate}
        onToast={pushToast}
      />

      <OfflineIndicator />

      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentPath}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={PAGE_TRANSITION}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer Editorial Resmi Bina Mandiri Press + Kebijakan Dwibahasa */}
      <footer className="bg-white dark:bg-[#0D111A] border-t border-slate-200/80 dark:border-slate-800/80 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-100 dark:border-slate-800/80">
            <div className="md:col-span-4 space-y-2.5">
              <p className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                {brandName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
                {lang === 'en'
                  ? 'Independent book & digital literacy publisher at binamandiri.my.id — publishing ISBN novels on Amazon.com, Indonesian eBooks with ORCID QR verification, and studio MP3 audiobooks.'
                  : 'Penerbit buku & literasi digital resmi di binamandiri.my.id — menghadirkan novel ber-ISBN di Amazon.com, eBook Indonesia + QR ORCID, dan paket Audiobook MP3 studio.'}
              </p>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 pt-1">
                <p>
                  {lang === 'en' ? 'Author:' : 'Penulis:'}{' '}
                  <strong className="font-medium text-slate-700 dark:text-slate-200">
                    {PUBLISHER_INFO.authorName}
                  </strong>
                </p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <a
                    href={`mailto:${PUBLISHER_INFO.email}`}
                    className="font-mono text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {PUBLISHER_INFO.email}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href={PUBLISHER_INFO.orcidUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                  >
                    ORCID
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </p>
                <p className="leading-relaxed text-slate-500 dark:text-slate-500">
                  {PUBLISHER_INFO.address}
                </p>
              </div>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-200">
                {lang === 'en' ? 'Navigation & Policies' : 'Navigasi & Kebijakan'}
              </p>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs text-slate-600 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="text-left hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Official Catalog' : 'Katalog Buku'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/tentang')}
                  className="text-left hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Publisher & Author' : 'Profil Penerbit'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/cari-pustaka')}
                  className="text-left hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Open Library Search' : 'Cari Pustaka Terbuka'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/pustaka')}
                  className="text-left hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Download Library' : 'Pustaka Unduhan'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/pesanan')}
                  className="text-left hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Order Status' : 'Status Pesanan'}
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="text-left hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Purchase Guide' : 'Panduan Pembelian'}
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                <button
                  type="button"
                  onClick={() => openPolicyModal('privacy')}
                  className="hover:underline cursor-pointer"
                >
                  {lang === 'en' ? 'Privacy Policy' : 'Kebijakan Privasi'}
                </button>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => openPolicyModal('terms')}
                  className="hover:underline cursor-pointer"
                >
                  {lang === 'en' ? 'Terms of Service' : 'Syarat & Ketentuan'}
                </button>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => openPolicyModal('delivery')}
                  className="hover:underline cursor-pointer"
                >
                  {lang === 'en'
                    ? 'Digital Delivery & Refund'
                    : 'Pengiriman Digital & Pengembalian'}
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <FooterNewsletterForm onToast={pushToast} />
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-500">
            <p>
              © {new Date().getFullYear()} {brandName} (binamandiri.my.id).{' '}
              {lang === 'en' ? 'All rights reserved.' : 'Hak cipta dilindungi.'}
            </p>
            <p>
              {lang === 'en'
                ? 'Amazon.com KDP · Verified IDR Transfer · Worldwide Delivery'
                : 'Amazon.com KDP · Pembayaran IDR Terverifikasi · Distribusi Global'}
            </p>
          </div>
        </div>
      </footer>

      <PurchaseGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        storeName={brandName}
      />

      <LegalPoliciesModal
        isOpen={policyModalOpen}
        initialTab={policyModalTab}
        onClose={() => setPolicyModalOpen(false)}
      />

      <AIAssistantWidget storeName={brandName} onOpenProduct={handleViewDetail} />

      {/* Notifikasi Toast */}
      <div
        aria-live="polite"
        className="fixed bottom-20 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-lg bg-white dark:bg-slate-900 text-xs font-medium flex items-start gap-2.5 ${
                toast.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
                  : toast.type === 'error'
                  ? 'border-rose-200 dark:border-rose-800/70 text-rose-900 dark:text-rose-200'
                  : 'border-blue-200 dark:border-blue-800/70 text-slate-800 dark:text-slate-200'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : toast.type === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{toast.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HelmetProvider>
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <LanguageProvider>
              <AuthProvider>
                <WishlistProvider>
                  <AppShell />
                </WishlistProvider>
              </AuthProvider>
            </LanguageProvider>
          </ThemeProvider>
        </MotionConfig>
      </HelmetProvider>
    </ErrorBoundary>
  );
}
