import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileUp,
  Film,
  ImagePlus,
  LayoutDashboard,
  Lock,
  Mail,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { AdminAnalyticsCharts } from '../components/AdminAnalyticsCharts';
import { AdminNewsletterTab } from '../components/AdminNewsletterTab';
import { SeoHead } from '../components/SeoHead';
import { useAuth } from '../context/AuthContext';
import { api } from '../service/api';
import {
  DEFAULT_CATEGORIES,
  formatDateID,
  formatFileSize,
  formatIDR,
  getOrderStatusMeta,
  type AdminLog,
  type AdminSummaryStats,
  type BankAccount,
  type Category,
  type MonthlyAnalyticsPoint,
  type NewsletterCampaign,
  type NewsletterSubscriber,
  type Order,
  type OrderStatusBreakdownItem,
  type Product,
  type StoreSettings,
} from '../types/marketplace';

interface AdminDashboardPageProps {
  storeName?: string;
  initialTab?: AdminTab;
  onCatalogMutated: () => void;
  onSettingsMutated: () => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

type AdminTab = 'overview' | 'products' | 'orders' | 'newsletter' | 'settings' | 'logs';

export function AdminDashboardPage({
  storeName,
  initialTab,
  onCatalogMutated,
  onSettingsMutated,
  onToast,
}: AdminDashboardPageProps) {
  const { sessionUser, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (initialTab) return initialTab;
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (
        tabParam === 'overview' ||
        tabParam === 'products' ||
        tabParam === 'orders' ||
        tabParam === 'newsletter' ||
        tabParam === 'settings' ||
        tabParam === 'logs'
      ) {
        return tabParam;
      }
    }
    return 'overview';
  });
  const [loading, setLoading] = useState(true);

  // Overview state
  const [stats, setStats] = useState<AdminSummaryStats | null>(null);
  const [monthlyAnalytics, setMonthlyAnalytics] = useState<MonthlyAnalyticsPoint[]>([]);
  const [statusBreakdown, setStatusBreakdown] = useState<OrderStatusBreakdownItem[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [recentLogs, setRecentLogs] = useState<AdminLog[]>([]);

  // Products & Categories state
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    descriptionEn: '',
    category: 'eBook Indonesia',
    price: '49000',
    priceUsd: '4.99',
    kindlePriceUsd: '',
    format: 'PDF + EPUB',
    thumbnailUrl: '',
    author: 'Indro Dt. Karyanto, S.H., M.Pd.',
    isbn: '',
    asin: '',
    inLanguage: 'id',
    pageCount: '',
    fulfillmentType: 'direct_download' as 'direct_download' | 'amazon_kdp',
    amazonUrl: '',
    luluUrl: '',
    globalBuyUrl: '',
    sampleExcerpt: '',
    sampleAudioUrl: '',
    active: true,
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [uploadingAudioSample, setUploadingAudioSample] = useState(false);
  const [uploadingFileProductId, setUploadingFileProductId] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Orders verification state
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [confirmedFunds, setConfirmedFunds] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Settings state
  const [settingsForm, setSettingsForm] = useState<StoreSettings>({
    storeName: 'Bina Mandiri Press',
    paymentInstructions: '',
    bankAccounts: [],
    qrisImage: '',
    contactWhatsApp: '',
    promoVideoEnabled: false,
    promoVideoUrl: '',
    promoVideoPosterUrl: '',
    promoVideoTitle: '',
    promoVideoSubtitle: '',
    promoVideoCtaLabel: '',
    promoVideoProductId: '',
  });
  const [promoProductChoices, setPromoProductChoices] = useState<Product[]>([]);
  const [envStatus, setEnvStatus] = useState<{
    firebaseProjectConfigured: boolean;
    gcsBucketConfigured: boolean;
    storageMode: string;
    adminEmailCount: number;
    signedUrlMaxSeconds: number;
  } | null>(null);
  const [newBank, setNewBank] = useState({ bankName: '', accountName: '', accountNumber: '' });
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQris, setUploadingQris] = useState(false);
  const [uploadingPromoVideo, setUploadingPromoVideo] = useState(false);
  const [promoVideoUploadPercent, setPromoVideoUploadPercent] = useState(0);
  const [uploadingPromoPoster, setUploadingPromoPoster] = useState(false);

  // Logs state
  const [logs, setLogs] = useState<AdminLog[]>([]);

  // Newsletter state
  const [newsletterSubscribers, setNewsletterSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [newsletterCampaigns, setNewsletterCampaigns] = useState<NewsletterCampaign[]>([]);
  const [emailProviderConfigured, setEmailProviderConfigured] = useState(false);

  const loadOverview = useCallback(async () => {
    const res = await api.getAdminOverview();
    setStats(res.stats);
    setMonthlyAnalytics(res.monthlyAnalytics || []);
    setStatusBreakdown(res.statusBreakdown || []);
    setRecentOrders(res.recentOrders);
    setRecentLogs(res.recentLogs);
  }, []);

  const loadProductsAndCategories = useCallback(async () => {
    const [prodRes, catRes] = await Promise.all([
      api.getAdminProducts(),
      api.getAdminCategories(),
    ]);
    setProducts(prodRes.products);
    setCategories(catRes.categories);
  }, []);

  const loadOrders = useCallback(async () => {
    const res = await api.getAdminOrders({
      q: orderSearch,
      status: orderStatusFilter,
      dateFrom: orderDateFrom,
      dateTo: orderDateTo,
    });
    setOrders(res.orders);
  }, [orderSearch, orderStatusFilter, orderDateFrom, orderDateTo]);

  const loadSettings = useCallback(async () => {
    const [res, catalogRes] = await Promise.all([
      api.getAdminSettings(),
      api.getCatalog().catch(() => null),
    ]);
    setSettingsForm({
      ...res.settings,
      promoVideoEnabled: Boolean(res.settings.promoVideoEnabled),
      promoVideoUrl: res.settings.promoVideoUrl || '',
      promoVideoPosterUrl: res.settings.promoVideoPosterUrl || '',
      promoVideoTitle: res.settings.promoVideoTitle || '',
      promoVideoSubtitle: res.settings.promoVideoSubtitle || '',
      promoVideoCtaLabel: res.settings.promoVideoCtaLabel || '',
      promoVideoProductId: res.settings.promoVideoProductId || '',
    });
    setEnvStatus(res.environmentStatus);
    if (catalogRes?.products) {
      setPromoProductChoices(catalogRes.products);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    const res = await api.getAdminLogs();
    setLogs(res.logs);
  }, []);

  const loadNewsletter = useCallback(async () => {
    const res = await api.getAdminNewsletter();
    setNewsletterSubscribers(res.subscribers);
    setNewsletterCampaigns(res.campaigns);
    setEmailProviderConfigured(res.emailProviderConfigured);
  }, []);

  const refreshActiveTab = useCallback(async () => {
    if (!sessionUser?.isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (activeTab === 'overview') await loadOverview();
      else if (activeTab === 'products') await loadProductsAndCategories();
      else if (activeTab === 'orders') await loadOrders();
      else if (activeTab === 'newsletter') await loadNewsletter();
      else if (activeTab === 'settings') await loadSettings();
      else if (activeTab === 'logs') await loadLogs();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat data admin.');
    } finally {
      setLoading(false);
    }
  }, [
    sessionUser,
    activeTab,
    loadOverview,
    loadProductsAndCategories,
    loadOrders,
    loadNewsletter,
    loadSettings,
    loadLogs,
    onToast,
  ]);

  useEffect(() => {
    void refreshActiveTab();
  }, [refreshActiveTab]);

  // --- Handlers: Products ---
  const resetProductForm = () => {
    setEditingProductId(null);
    setProductForm({
      name: '',
      description: '',
      descriptionEn: '',
      category: categories[0]?.name || 'eBook Indonesia',
      price: '49000',
      priceUsd: '4.99',
      kindlePriceUsd: '',
      format: 'PDF + EPUB',
      thumbnailUrl: '',
      author: 'Indro Dt. Karyanto, S.H., M.Pd.',
      isbn: '',
      asin: '',
      inLanguage: 'id',
      pageCount: '',
      fulfillmentType: 'direct_download',
      amazonUrl: '',
      luluUrl: '',
      globalBuyUrl: '',
      sampleExcerpt: '',
      sampleAudioUrl: '',
      active: true,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        descriptionEn: productForm.descriptionEn.trim(),
        category: productForm.category,
        price: Number(productForm.price),
        ...(productForm.priceUsd.trim() ? { priceUsd: Number(productForm.priceUsd) } : {}),
        ...(productForm.kindlePriceUsd.trim()
          ? { kindlePriceUsd: Number(productForm.kindlePriceUsd) }
          : {}),
        format: productForm.format.trim(),
        thumbnailUrl: productForm.thumbnailUrl.trim(),
        author: productForm.author.trim(),
        isbn: productForm.isbn.trim(),
        asin: productForm.asin.trim(),
        inLanguage: productForm.inLanguage.trim(),
        ...(productForm.pageCount.trim() ? { pageCount: Number(productForm.pageCount) } : {}),
        fulfillmentType: productForm.fulfillmentType,
        amazonUrl: productForm.amazonUrl.trim(),
        luluUrl: productForm.luluUrl.trim(),
        globalBuyUrl: productForm.globalBuyUrl.trim(),
        sampleExcerpt: productForm.sampleExcerpt.trim(),
        sampleAudioUrl: productForm.sampleAudioUrl.trim(),
        active: productForm.active,
      };
      if (editingProductId) {
        await api.updateAdminProduct(editingProductId, payload);
        onToast('success', 'Katalog buku/produk berhasil diperbarui.');
      } else {
        await api.createAdminProduct(payload);
        onToast(
          'success',
          productForm.fulfillmentType === 'amazon_kdp'
            ? 'Buku Amazon KDP berhasil ditambahkan ke katalog.'
            : 'Produk baru berhasil ditambahkan. Unggah berkas digitalnya di daftar produk.'
        );
      }
      resetProductForm();
      await loadProductsAndCategories();
      onCatalogMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProductForm({
      name: p.name,
      description: p.description,
      descriptionEn: p.descriptionEn || '',
      category: p.category,
      price: String(p.price),
      priceUsd: p.priceUsd !== undefined ? String(p.priceUsd) : '',
      kindlePriceUsd: p.kindlePriceUsd !== undefined ? String(p.kindlePriceUsd) : '',
      format: p.format,
      thumbnailUrl: p.thumbnailUrl || '',
      author: p.author || 'Indro Dt. Karyanto, S.H., M.Pd.',
      isbn: p.isbn || '',
      asin: p.asin || '',
      inLanguage: p.inLanguage || 'id',
      pageCount: p.pageCount ? String(p.pageCount) : '',
      fulfillmentType: p.fulfillmentType || 'direct_download',
      amazonUrl: p.amazonUrl || '',
      luluUrl: p.luluUrl || '',
      globalBuyUrl: p.globalBuyUrl || '',
      sampleExcerpt: p.sampleExcerpt || '',
      sampleAudioUrl: p.sampleAudioUrl || '',
      active: p.active,
    });
  };

  const handleToggleProductActive = async (p: Product) => {
    try {
      await api.updateAdminProduct(p.id, { active: !p.active });
      onToast('success', `Produk "${p.name}" kini ${!p.active ? 'Aktif' : 'Nonaktif'}.`);
      await loadProductsAndCategories();
      onCatalogMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengubah status produk.');
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    try {
      await api.deleteAdminProduct(p.id);
      onToast('info', `Produk "${p.name}" berhasil dihapus.`);
      await loadProductsAndCategories();
      onCatalogMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus produk.');
    }
  };

  const handleUploadThumbnail = async (file: File) => {
    setUploadingThumb(true);
    try {
      const res = await api.uploadAdminPublicImage(file, 'thumb');
      setProductForm((prev) => ({ ...prev, thumbnailUrl: res.url }));
      onToast('success', 'Gambar sampul produk berhasil diunggah.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah gambar sampul.');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleUploadAudioSample = async (file: File) => {
    setUploadingAudioSample(true);
    try {
      const res = await api.uploadAdminAudioSample(file);
      setProductForm((prev) => ({ ...prev, sampleAudioUrl: res.url }));
      onToast('success', `Sampel audio (${formatFileSize(res.sizeBytes)}) berhasil diunggah.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah sampel audio.');
    } finally {
      setUploadingAudioSample(false);
    }
  };

  const handleUploadProductFile = async (productId: string, file: File) => {
    setUploadingFileProductId(productId);
    try {
      const res = await api.uploadAdminProductFile(productId, file);
      onToast(
        'success',
        `Berkas privat (${res.fileInfo.extension}, ${formatFileSize(res.fileInfo.sizeBytes)}) berhasil disimpan.`
      );
      await loadProductsAndCategories();
      onCatalogMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah berkas produk.');
    } finally {
      setUploadingFileProductId(null);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await api.createAdminCategory({
        name: newCategoryName.trim(),
        sortOrder: categories.length + 1,
      });
      setNewCategoryName('');
      onToast('success', 'Kategori baru ditambahkan.');
      await loadProductsAndCategories();
      onCatalogMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menambah kategori.');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await api.deleteAdminCategory(cat.id);
      onToast('info', `Kategori "${cat.name}" dihapus.`);
      await loadProductsAndCategories();
      onCatalogMutated();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    }
  };

  // --- Handlers: Orders Verification ---
  const handleVerifyAction = async (action: 'approve' | 'reject' | 'expire') => {
    if (!selectedOrder) return;
    setVerifying(true);
    try {
      const res = await api.verifyAdminOrder(selectedOrder.id, {
        action,
        adminNote: adminNote.trim(),
        confirmedFundsReceived: action === 'approve' ? confirmedFunds : undefined,
      });
      onToast('success', res.message);
      setSelectedOrder(null);
      setAdminNote('');
      setConfirmedFunds(false);
      await loadOrders();
      await loadOverview().catch(() => {});
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Verifikasi pesanan gagal.');
    } finally {
      setVerifying(false);
    }
  };

  // --- Handlers: Settings ---
  const handleAddBankAccount = () => {
    if (!newBank.bankName.trim() || !newBank.accountName.trim() || !newBank.accountNumber.trim()) {
      onToast('error', 'Lengkapi nama bank, pemilik rekening, dan nomor rekening.');
      return;
    }
    const item: BankAccount = {
      id: `bank-${Date.now()}`,
      bankName: newBank.bankName.trim(),
      accountName: newBank.accountName.trim(),
      accountNumber: newBank.accountNumber.trim(),
    };
    setSettingsForm((prev) => ({
      ...prev,
      bankAccounts: [...prev.bankAccounts, item],
    }));
    setNewBank({ bankName: '', accountName: '', accountNumber: '' });
  };

  const handleRemoveBankAccount = (id: string) => {
    setSettingsForm((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.filter((b) => b.id !== id),
    }));
  };

  const handleUploadQris = async (file: File) => {
    setUploadingQris(true);
    try {
      const res = await api.uploadAdminPublicImage(file, 'qris');
      setSettingsForm((prev) => ({ ...prev, qrisImage: res.url }));
      onToast('success', 'Gambar QRIS berhasil diunggah. Klik Simpan Pengaturan untuk menerbitkan.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah QRIS.');
    } finally {
      setUploadingQris(false);
    }
  };

  const handleUploadPromoVideo = async (file: File) => {
    setUploadingPromoVideo(true);
    setPromoVideoUploadPercent(0);
    try {
      const res = await api.uploadAdminPromoVideo(file, (pct) => {
        setPromoVideoUploadPercent(pct);
      });
      setSettingsForm((prev) => ({
        ...prev,
        promoVideoUrl: res.url,
        promoVideoEnabled: true,
      }));
      onToast(
        'success',
        `Video iklan (${formatFileSize(res.sizeBytes)}) berhasil diunggah. Klik Simpan Pengaturan untuk menayangkannya di halaman utama.`
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah video iklan.');
    } finally {
      setUploadingPromoVideo(false);
    }
  };

  const handleUploadPromoPoster = async (file: File) => {
    setUploadingPromoPoster(true);
    try {
      const res = await api.uploadAdminPublicImage(file, 'poster');
      setSettingsForm((prev) => ({ ...prev, promoVideoPosterUrl: res.url }));
      onToast('success', 'Gambar poster video berhasil diunggah.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengunggah poster video.');
    } finally {
      setUploadingPromoPoster(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.updateAdminSettings({
        storeName: settingsForm.storeName.trim(),
        paymentInstructions: settingsForm.paymentInstructions.trim(),
        bankAccounts: settingsForm.bankAccounts,
        qrisImage: settingsForm.qrisImage || '',
        contactWhatsApp: settingsForm.contactWhatsApp.trim(),
        promoVideoEnabled: Boolean(settingsForm.promoVideoEnabled && settingsForm.promoVideoUrl?.trim()),
        promoVideoUrl: settingsForm.promoVideoUrl?.trim() || '',
        promoVideoPosterUrl: settingsForm.promoVideoPosterUrl?.trim() || '',
        promoVideoTitle: settingsForm.promoVideoTitle?.trim() || '',
        promoVideoSubtitle: settingsForm.promoVideoSubtitle?.trim() || '',
        promoVideoCtaLabel: settingsForm.promoVideoCtaLabel?.trim() || '',
        promoVideoProductId: settingsForm.promoVideoProductId?.trim() || '',
      });
      onToast('success', 'Pengaturan toko, pembayaran & video iklan berhasil disimpan.');
      onSettingsMutated();
      await loadSettings();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingSettings(false);
    }
  };

  const adminSeo = (
    <SeoHead
      title="Dashboard Administrator"
      description="Panel pengelolaan katalog produk digital, verifikasi transaksi manual, dan pengaturan toko."
      siteName={storeName}
      canonicalPath="/admin"
      noIndex
    />
  );

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        {adminSeo}
        <div className="h-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!sessionUser || !sessionUser.isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        {adminSeo}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-800/60 p-8 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Akses Khusus Administrator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Halaman ini hanya dapat diakses oleh akun Google yang terdaftar pada daftar{' '}
            <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 rounded">
              ADMIN_EMAILS
            </code>{' '}
            di konfigurasi server.
          </p>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Produk & Kategori', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: 'Verifikasi Transaksi', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'newsletter', label: 'Newsletter', icon: <Mail className="w-4 h-4" /> },
    { id: 'settings', label: 'Pengaturan Toko', icon: <Settings className="w-4 h-4" /> },
    { id: 'logs', label: 'Log Aktivitas', icon: <ClipboardList className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16 space-y-8">
      {adminSeo}
      {/* Header Dashboard */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Dashboard Administrator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Masuk sebagai{' '}
            <span className="font-semibold text-indigo-700 dark:text-indigo-400">
              {sessionUser.email}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshActiveTab()}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          Segarkan Data
        </button>
      </div>

      {/* Tab Navigasi Admin */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-t-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeTab === tab.id
                ? 'border-blue-600 dark:border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/40'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/60 dark:hover:bg-slate-800/60'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="h-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      )}

      {/* ==================== TAB 1: RINGKASAN ==================== */}
      {!loading && activeTab === 'overview' && stats && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Produk Resmi
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {stats.totalProducts}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {stats.activeProducts} aktif di katalog
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Pesanan</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {stats.totalOrders}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Semua status transaksi
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-800/70 p-5">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                Menunggu Verifikasi
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-1">
                {stats.awaitingVerificationCount}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Perlu cek mutasi masuk
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Penjualan Disetujui
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {stats.approvedOrdersCount}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Akses unduhan terbuka
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pendapatan Disetujui
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {formatIDR(stats.approvedRevenueIdr)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Hanya transaksi approved
              </p>
            </div>
          </div>

          {/* Visualisasi Recharts: Pendapatan Bulanan & Tren Status Pesanan */}
          <AdminAnalyticsCharts
            monthlyAnalytics={monthlyAnalytics}
            statusBreakdown={statusBreakdown}
          />

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Transaksi Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Kelola Semua
                </button>
              </div>
              {recentOrders.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Belum ada transaksi masuk.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentOrders.map((o) => {
                    const meta = getOrderStatusMeta(o.status);
                    return (
                      <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono">
                            {o.orderCode} · <span className="font-sans">{o.buyerName}</span>
                          </p>
                          <p className={`text-xs font-medium ${meta.textClass}`}>{meta.label}</p>
                        </div>
                        <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                          {formatIDR(o.totalAmount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Aktivitas Admin Terakhir
              </h2>
              {recentLogs.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Belum ada catatan aktivitas.
                </p>
              ) : (
                <div className="space-y-3">
                  {recentLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="text-xs border-b border-slate-100 dark:border-slate-800 pb-2.5 last:border-0"
                    >
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{log.action}</p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{log.detail}</p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono mt-1">
                        {log.adminEmail} · {formatDateID(log.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PRODUK & KATEGORI ==================== */}
      {!loading && activeTab === 'products' && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Form Tambah / Edit Produk */}
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingProductId ? 'Edit Produk Digital' : 'Tambah Produk Baru'}
              </h2>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Nama Produk
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={160}
                value={productForm.name}
                onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Contoh: Panduan Laporan Keuangan UMKM 2026"
                className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Kategori
                </label>
                <select
                  value={productForm.category}
                  onChange={(e) => setProductForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Format Berkas
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={productForm.format}
                  onChange={(e) => setProductForm((p) => ({ ...p, format: e.target.value }))}
                  placeholder="PDF / ZIP / APK"
                  className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono uppercase focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Jalur Distribusi
                </label>
                <select
                  value={productForm.fulfillmentType}
                  onChange={(e) =>
                    setProductForm((p) => ({
                      ...p,
                      fulfillmentType: e.target.value as 'direct_download' | 'amazon_kdp',
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="direct_download">Unduhan Langsung (IDR + Global)</option>
                  <option value="amazon_kdp">Amazon KDP Select (Tautan Amazon.com)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Bahasa Buku
                </label>
                <select
                  value={productForm.inLanguage}
                  onChange={(e) => setProductForm((p) => ({ ...p, inLanguage: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="id">Indonesia (id)</option>
                  <option value="en">English (en)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Harga (IDR)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  max={500000000}
                  step={500}
                  value={productForm.price}
                  onChange={(e) => setProductForm((p) => ({ ...p, price: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Harga (USD)
                </label>
                <input
                  type="number"
                  min={0.99}
                  step={0.01}
                  value={productForm.priceUsd}
                  onChange={(e) => setProductForm((p) => ({ ...p, priceUsd: e.target.value }))}
                  placeholder="9.99"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Kindle (USD)
                </label>
                <input
                  type="number"
                  min={0.99}
                  step={0.01}
                  value={productForm.kindlePriceUsd}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, kindlePriceUsd: e.target.value }))
                  }
                  placeholder="3.99"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  ISBN
                </label>
                <input
                  type="text"
                  value={productForm.isbn}
                  onChange={(e) => setProductForm((p) => ({ ...p, isbn: e.target.value }))}
                  placeholder="978-..."
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  ASIN (Opsional)
                </label>
                <input
                  type="text"
                  value={productForm.asin}
                  onChange={(e) => setProductForm((p) => ({ ...p, asin: e.target.value }))}
                  placeholder="B0HV1W7TZF"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Halaman
                </label>
                <input
                  type="number"
                  min={1}
                  value={productForm.pageCount}
                  onChange={(e) => setProductForm((p) => ({ ...p, pageCount: e.target.value }))}
                  placeholder="146"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Penulis
              </label>
              <input
                type="text"
                value={productForm.author}
                onChange={(e) => setProductForm((p) => ({ ...p, author: e.target.value }))}
                placeholder="Indro Dt. Karyanto, S.H., M.Pd."
                className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Tautan Toko Eksternal (HTTPS)
              </label>
              <input
                type="url"
                value={productForm.amazonUrl}
                onChange={(e) => setProductForm((p) => ({ ...p, amazonUrl: e.target.value }))}
                placeholder="URL Amazon.com (https://www.amazon.com/dp/...)"
                className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
              />
              <input
                type="url"
                value={productForm.luluUrl}
                onChange={(e) => setProductForm((p) => ({ ...p, luluUrl: e.target.value }))}
                placeholder="URL Lulu.com Print (opsional, https://www.lulu.com/...)"
                className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
              />
              <input
                type="url"
                value={productForm.globalBuyUrl}
                onChange={(e) => setProductForm((p) => ({ ...p, globalBuyUrl: e.target.value }))}
                placeholder="URL Buy Worldwide (PayPal.Me/Gumroad/Payhip, opsional)"
                className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Sinopsis Lengkap (Bahasa Indonesia)
              </label>
              <textarea
                required
                minLength={10}
                maxLength={4000}
                rows={3}
                value={productForm.description}
                onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Jelaskan sinopsis buku, spesifikasi format, dan keunggulan edisi..."
                className="w-full p-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Synopsis (English — Opsional untuk Mode EN)
              </label>
              <textarea
                maxLength={4000}
                rows={3}
                value={productForm.descriptionEn}
                onChange={(e) => setProductForm((p) => ({ ...p, descriptionEn: e.target.value }))}
                placeholder="English synopsis displayed when visitors switch navbar to EN..."
                className="w-full p-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Sampul &amp; Sampel Audio Pratinjau
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  {uploadingThumb ? 'Mengunggah...' : 'Unggah Sampul'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadThumbnail(file);
                    }}
                    className="sr-only"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {uploadingAudioSample ? 'Mengunggah...' : 'Sampel Audio MP3'}
                  <input
                    type="file"
                    accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadAudioSample(file);
                    }}
                    className="sr-only"
                  />
                </label>
                {productForm.thumbnailUrl && (
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    Sampul siap
                  </span>
                )}
                {productForm.sampleAudioUrl && (
                  <span className="text-[11px] text-blue-700 dark:text-blue-400 font-medium">
                    Sampel audio terpasang
                  </span>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={productForm.active}
                onChange={(e) => setProductForm((p) => ({ ...p, active: e.target.checked }))}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
              />
              Aktifkan judul agar tampil di katalog resmi Bina Mandiri Press
            </label>

            <button
              type="submit"
              disabled={savingProduct}
              className="w-full h-11 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {savingProduct
                ? 'Menyimpan...'
                : editingProductId
                ? 'Simpan Perubahan Katalog'
                : 'Tambah Judul Resmi'}
            </button>
          </form>

          {/* Daftar Produk & Kelola Kategori */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Daftar Katalog Resmi ({products.length})
              </h2>

              {products.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Belum ada produk resmi di Firestore. Tambahkan produk pertama Anda di formulir sebelah kiri, lalu unggah berkas digital privatnya.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {products.map((p) => {
                    const isAmazon = p.fulfillmentType === 'amazon_kdp';
                    return (
                      <div key={p.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                                {p.category}
                              </span>
                              {p.isbn && (
                                <>
                                  <span>·</span>
                                  <span className="font-mono">ISBN {p.isbn}</span>
                                </>
                              )}
                              <span>·</span>
                              <span className="font-mono">{p.format}</span>
                              <span>·</span>
                              <span
                                className={
                                  p.active
                                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                    : 'text-slate-400 dark:text-slate-500'
                                }
                              >
                                {p.active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">
                              {p.name}
                            </h3>
                            <p className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                              {isAmazon
                                ? `Amazon.com ($${(p.priceUsd || 9.99).toFixed(2)})`
                                : `${formatIDR(p.price)}${p.priceUsd ? ` · $${p.priceUsd.toFixed(2)}` : ''}`}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {!isAmazon && (
                              <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer">
                                <FileUp className="w-3.5 h-3.5" />
                                {uploadingFileProductId === p.id
                                  ? 'Mengunggah...'
                                  : p.hasFile
                                  ? 'Ganti Berkas'
                                  : 'Unggah Berkas'}
                                <input
                                  type="file"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) void handleUploadProductFile(p.id, file);
                                  }}
                                  className="sr-only"
                                />
                              </label>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEditProduct(p)}
                              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleProductActive(p)}
                              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {p.active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(p)}
                              aria-label={`Hapus ${p.name}`}
                              className="h-8 w-8 rounded-lg border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-[11px] flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                          {isAmazon
                            ? 'Eksklusif Amazon KDP Select — tidak mengunggah berkas eBook langsung di luar Amazon.'
                            : p.hasFile
                            ? 'Berkas digital tersimpan aman di penyimpanan privat (tanpa URL publik permanen).'
                            : 'Unggah berkas PDF/EPUB/ZIP MP3 asli agar pembeli dapat mengunduh setelah diverifikasi.'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Kelola Kategori */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kelola Kategori Katalog
              </h2>
              <form onSubmit={handleAddCategory} className="flex gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Nama kategori baru (mis. E-Book / Template)"
                  className="flex-1 h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-white cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Tambah
                </button>
              </form>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{cat.name}</span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(cat)}
                      className="text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: VERIFIKASI TRANSAKSI ==================== */}
      {!loading && activeTab === 'orders' && (
        <div className="space-y-6">
          {/* Bar Filter Transaksi */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="search"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Cari kode pesanan, nama, email..."
              className="lg:col-span-2 h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="awaiting_verification">Menunggu Verifikasi</option>
              <option value="pending_payment">Menunggu Pembayaran</option>
              <option value="approved">Disetujui (Approved)</option>
              <option value="rejected">Ditolak (Rejected)</option>
              <option value="expired">Kedaluwarsa (Expired)</option>
            </select>
            <input
              type="date"
              value={orderDateFrom}
              onChange={(e) => setOrderDateFrom(e.target.value)}
              aria-label="Dari tanggal"
              className="h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={orderDateTo}
                onChange={(e) => setOrderDateTo(e.target.value)}
                aria-label="Sampai tanggal"
                className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void loadOrders()}
                className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Daftar Pesanan */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {orders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Tidak ada transaksi yang cocok dengan filter.
                </div>
              ) : (
                orders.map((order) => {
                  const meta = getOrderStatusMeta(order.status);
                  const isSelected = selectedOrder?.id === order.id;
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrder(order);
                        setAdminNote(order.adminNote || '');
                        setConfirmedFunds(false);
                      }}
                      className={`w-full text-left p-5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {order.orderCode}
                            </span>
                            <span>·</span>
                            <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
                            {order.buyerName} ({order.buyerEmail})
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {order.items.map((i) => i.name).join(', ')}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {formatIDR(order.totalAmount)}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                            {formatDateID(order.createdAt)}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Panel Pemeriksaan & Persetujuan */}
            <aside className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 lg:sticky lg:top-24">
              {!selectedOrder ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Pilih salah satu transaksi di sebelah kiri untuk melihat bukti transfer dan melakukan verifikasi.
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {selectedOrder.orderCode}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {formatIDR(selectedOrder.totalAmount)}
                    </h3>
                    <p className={`text-xs font-semibold ${getOrderStatusMeta(selectedOrder.status).textClass}`}>
                      {getOrderStatusMeta(selectedOrder.status).label}
                    </p>
                  </div>

                  <dl className="text-xs space-y-2 border-y border-slate-100 dark:border-slate-800 py-4">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Pembeli</dt>
                      <dd className="font-semibold text-slate-900 dark:text-slate-100">
                        {selectedOrder.buyerName}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Email</dt>
                      <dd className="text-slate-800 dark:text-slate-200">{selectedOrder.buyerEmail}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Telepon</dt>
                      <dd className="font-mono text-slate-800 dark:text-slate-200">
                        {selectedOrder.buyerPhone}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Produk</dt>
                      <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                        {selectedOrder.items.map((i) => i.name).join(', ')}
                      </dd>
                    </div>
                  </dl>

                  {/* Bukti Transfer */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Bukti Pembayaran
                    </p>
                    {selectedOrder.paymentProofPreviewUrl ? (
                      <div className="space-y-2">
                        <a
                          href={selectedOrder.paymentProofPreviewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                        >
                          Buka Bukti Transfer di Tab Baru
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        {!selectedOrder.paymentProofPath?.endsWith('.pdf') && (
                          <img
                            src={selectedOrder.paymentProofPreviewUrl}
                            alt={`Bukti transfer ${selectedOrder.orderCode}`}
                            referrerPolicy="no-referrer"
                            className="w-full max-h-64 object-contain rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                          />
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Pembeli belum mengunggah bukti pembayaran.
                      </p>
                    )}
                  </div>

                  {/* Aksi Verifikasi (Hanya jika belum terminal) */}
                  {selectedOrder.status === 'awaiting_verification' && (
                    <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Catatan Administrator (wajib diisi jika menolak)
                        </label>
                        <textarea
                          rows={3}
                          value={adminNote}
                          onChange={(e) => setAdminNote(e.target.value)}
                          placeholder="Contoh: Dana masuk BCA tgl 26/11 sesuai nominal / Bukti buram mohon unggah ulang"
                          className="w-full p-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl p-3">
                        <input
                          type="checkbox"
                          checked={confirmedFunds}
                          onChange={(e) => setConfirmedFunds(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                        />
                        <span>
                          Saya telah memeriksa mutasi rekening bank/QRIS secara nyata dan memastikan dana sebesar{' '}
                          <strong className="font-mono text-slate-900 dark:text-slate-100">
                            {formatIDR(selectedOrder.totalAmount)}
                          </strong>{' '}
                          benar-benar telah masuk.
                        </span>
                      </label>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          disabled={verifying || !confirmedFunds}
                          onClick={() => void handleVerifyAction('approve')}
                          className="h-10 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Setujui Pembayaran
                        </button>
                        <button
                          type="button"
                          disabled={verifying}
                          onClick={() => void handleVerifyAction('reject')}
                          className="h-10 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Tolak Pembayaran
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedOrder.status === 'pending_payment' && (
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => void handleVerifyAction('expire')}
                      className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Tandai Pesanan Kedaluwarsa
                    </button>
                  )}
                </>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: PENGATURAN TOKO ==================== */}
      {!loading && activeTab === 'settings' && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Pengaturan Toko & Pembayaran Manual
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Nama Toko
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.storeName}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, storeName: e.target.value }))}
                  className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Nomor WhatsApp Kontak (mis. 6281234567890)
                </label>
                <input
                  type="text"
                  value={settingsForm.contactWhatsApp}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, contactWhatsApp: e.target.value }))
                  }
                  placeholder="62812xxxxxxx"
                  className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Instruksi Pembayaran untuk Pembeli
              </label>
              <textarea
                rows={4}
                value={settingsForm.paymentInstructions}
                onChange={(e) =>
                  setSettingsForm((s) => ({ ...s, paymentInstructions: e.target.value }))
                }
                className="w-full p-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Daftar Rekening Bank */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Daftar Rekening Bank
              </h3>
              {settingsForm.bankAccounts.map((bank) => (
                <div
                  key={bank.id}
                  className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="text-xs">
                    <p className="font-bold text-slate-900 dark:text-slate-100">{bank.bankName}</p>
                    <p className="font-mono text-indigo-800 dark:text-indigo-400">
                      {bank.accountNumber}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">a.n. {bank.accountName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveBankAccount(bank.id)}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              ))}

              <div className="grid sm:grid-cols-3 gap-2 pt-2">
                <input
                  type="text"
                  value={newBank.bankName}
                  onChange={(e) => setNewBank((b) => ({ ...b, bankName: e.target.value }))}
                  placeholder="Nama Bank (mis. BCA)"
                  className="h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={newBank.accountNumber}
                  onChange={(e) => setNewBank((b) => ({ ...b, accountNumber: e.target.value }))}
                  placeholder="Nomor Rekening"
                  className="h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono focus:border-blue-500 focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newBank.accountName}
                    onChange={(e) => setNewBank((b) => ({ ...b, accountName: e.target.value }))}
                    placeholder="Nama Pemilik"
                    className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddBankAccount}
                    className="h-10 px-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-white cursor-pointer whitespace-nowrap"
                  >
                    Tambah
                  </button>
                </div>
              </div>
            </div>

            {/* Gambar QRIS */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Gambar QRIS Toko
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  {uploadingQris ? 'Mengunggah QRIS...' : 'Unggah Gambar QRIS'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadQris(file);
                    }}
                    className="sr-only"
                  />
                </label>
                {settingsForm.qrisImage && (
                  <button
                    type="button"
                    onClick={() => setSettingsForm((s) => ({ ...s, qrisImage: '' }))}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Hapus QRIS
                  </button>
                )}
              </div>
              {settingsForm.qrisImage && (
                <img
                  src={settingsForm.qrisImage}
                  alt="Pratinjau QRIS"
                  referrerPolicy="no-referrer"
                  className="max-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 p-2 bg-white"
                />
              )}
            </div>

            {/* Video Iklan Halaman Utama (VideoHero) */}
            <div className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Video Iklan Halaman Utama (VideoHero)
                  </h3>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settingsForm.promoVideoEnabled)}
                    disabled={!settingsForm.promoVideoUrl}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, promoVideoEnabled: e.target.checked }))
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                  />
                  Tampilkan di halaman utama
                </label>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Unggah video iklan produk unggulan atau promo toko (MP4, WebM, atau MOV · maks. 50 MB).
                Video akan diputar otomatis dengan kontrol suara di bagian atas halaman katalog.
              </p>

              {/* Unggah Berkas Video & Poster */}
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-950/80 cursor-pointer">
                  <Film className="w-4 h-4" />
                  {uploadingPromoVideo
                    ? `Mengunggah Video (${promoVideoUploadPercent}%)...`
                    : settingsForm.promoVideoUrl
                    ? 'Ganti Video Iklan'
                    : 'Unggah Video Iklan'}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                    disabled={uploadingPromoVideo}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleUploadPromoVideo(file);
                    }}
                    className="sr-only"
                  />
                </label>

                <label className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  {uploadingPromoPoster
                    ? 'Mengunggah Poster...'
                    : settingsForm.promoVideoPosterUrl
                    ? 'Ganti Poster Video'
                    : 'Unggah Poster (Opsional)'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingPromoPoster}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleUploadPromoPoster(file);
                    }}
                    className="sr-only"
                  />
                </label>

                {settingsForm.promoVideoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsForm((s) => ({
                        ...s,
                        promoVideoUrl: '',
                        promoVideoEnabled: false,
                      }))
                    }
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Hapus Video
                  </button>
                )}
              </div>

              {/* Progres Unggah Video Real-Time */}
              {uploadingPromoVideo && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>Mengirim berkas video ke server...</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {promoVideoUploadPercent}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-200"
                      style={{ width: `${promoVideoUploadPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Pratinjau Video Terunggah */}
              {settingsForm.promoVideoUrl && (
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950 max-w-lg">
                  <video
                    src={settingsForm.promoVideoUrl}
                    poster={settingsForm.promoVideoPosterUrl || undefined}
                    controls
                    preload="metadata"
                    className="w-full aspect-video object-cover"
                  />
                </div>
              )}

              {/* Judul, Subjudul, Produk Unggulan & Label Tombol */}
              <div className="grid sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Judul Promo Video (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={settingsForm.promoVideoTitle || ''}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, promoVideoTitle: e.target.value }))
                    }
                    placeholder="Contoh: Edisi Spesial & Panduan Bisnis Terbaru"
                    className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Label Tombol Aksi (CTA)
                  </label>
                  <input
                    type="text"
                    maxLength={48}
                    value={settingsForm.promoVideoCtaLabel || ''}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, promoVideoCtaLabel: e.target.value }))
                    }
                    placeholder="Contoh: Lihat Produk Unggulan"
                    className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Deskripsi Singkat Promo (Opsional)
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={settingsForm.promoVideoSubtitle || ''}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, promoVideoSubtitle: e.target.value }))
                  }
                  placeholder="Jelaskan penawaran unggulan, isi produk, atau promo toko yang ditampilkan di video..."
                  className="w-full p-3 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Tautkan Produk Unggulan (Opsional)
                </label>
                <select
                  value={settingsForm.promoVideoProductId || ''}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, promoVideoProductId: e.target.value }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Tidak ditautkan (tombol menuju daftar katalog)</option>
                  {promoProductChoices.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {prod.name} — {formatIDR(prod.price)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings || uploadingPromoVideo}
              className="h-11 px-6 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Toko'}
            </button>
          </form>

          {/* Status Konfigurasi Server (Non-Secret) */}
          <aside className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Status Konfigurasi Server
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Nilai rahasia server (<code className="font-mono">ADMIN_EMAILS</code>,{' '}
              <code className="font-mono">GOOGLE_CLOUD_STORAGE_BUCKET</code>, dll.) hanya dibaca di
              backend dan tidak pernah dikirim ke browser pelanggan.
            </p>
            {envStatus && (
              <dl className="space-y-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Proyek Firebase</dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {envStatus.firebaseProjectConfigured ? 'Terkonfigurasi' : 'Belum diatur'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Mode Penyimpanan Privat</dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {envStatus.storageMode}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Jumlah Email Admin Terdaftar</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {envStatus.adminEmailCount} akun
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">
                    Batas Masa Berlaku Tautan Unduh
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {envStatus.signedUrlMaxSeconds} detik (maks. 2 menit)
                  </dd>
                </div>
              </dl>
            )}
          </aside>
        </div>
      )}

      {/* ==================== TAB 5: LOG AKTIVITAS ADMIN ==================== */}
      {!loading && activeTab === 'logs' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Log Aktivitas Administrator
          </h2>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Belum ada log aktivitas tercatat.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold">Waktu</th>
                    <th className="py-2.5 pr-4 font-semibold">Admin</th>
                    <th className="py-2.5 pr-4 font-semibold">Aksi</th>
                    <th className="py-2.5 pr-4 font-semibold">Target</th>
                    <th className="py-2.5 font-semibold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 pr-4 font-mono whitespace-nowrap">
                        {formatDateID(log.createdAt)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">{log.adminEmail}</td>
                      <td className="py-3 pr-4 font-mono font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 pr-4 font-mono whitespace-nowrap">
                        {log.targetType}:{log.targetId}
                      </td>
                      <td className="py-3">{log.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* ==================== TAB 6: NEWSLETTER ==================== */}
      {!loading && activeTab === 'newsletter' && (
        <AdminNewsletterTab
          subscribers={newsletterSubscribers}
          campaigns={newsletterCampaigns}
          emailProviderConfigured={emailProviderConfigured}
          onRefresh={loadNewsletter}
          onToast={onToast}
        />
      )}
    </div>
  );
}
