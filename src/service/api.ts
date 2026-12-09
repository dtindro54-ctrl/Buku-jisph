import { getCurrentIdToken } from './firebase';
import {
  STATIC_STORE_SETTINGS,
  getStaticCatalogResponse,
  getStaticProductByIdOrSlug,
  mergeCatalogProducts,
} from '../data/catalog';
import {
  fallbackAiSearchCatalog,
  fallbackAskStoreFaq,
  fallbackChatAssistant,
  fallbackProductAiInsights,
  fallbackSubscribeNewsletter,
} from '../utils/staticAiFallback';
import type {
  AdminLog,
  AdminSummaryStats,
  AuthSessionUser,
  Category,
  DownloadLog,
  MonthlyAnalyticsPoint,
  NewsletterCampaign,
  NewsletterSubscriber,
  Order,
  OrderStatusBreakdownItem,
  Product,
  StoreSettings,
} from '../types/marketplace';

export class ApiError extends Error {
  status: number;
  payload?: Record<string, unknown>;

  constructor(message: string, status: number, payload?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const { requireAuth = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (!(rest.body instanceof FormData) && rest.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (requireAuth) {
    const token = await getCurrentIdToken();
    if (!token) {
      throw new ApiError('Silakan masuk menggunakan akun Google terlebih dahulu.', 401);
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...rest,
    headers,
    credentials: 'same-origin',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? ((await response.json()) as Record<string, unknown>)
    : null;

  if (!response.ok) {
    const msg =
      (data && typeof data.error === 'string' && data.error) ||
      `Permintaan gagal (HTTP ${response.status}).`;
    throw new ApiError(msg, response.status, data || undefined);
  }

  return data as T;
}

export const api = {
  // Public (dengan fallback otomatis ke katalog statis bawaan saat di-host statis seperti Vercel)
  async getCatalog(params?: { q?: string; category?: string }) {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.category && params.category !== 'Semua') qs.set('category', params.category);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    try {
      const data = await apiFetch<{
        products?: Product[];
        totalLiveProducts?: number;
        categories?: Category[];
        settings?: StoreSettings;
      }>(`/api/catalog${query}`);
      if (!data || !Array.isArray(data.products)) {
        return getStaticCatalogResponse(params);
      }
      const merged =
        params?.q || (params?.category && params.category !== 'Semua')
          ? data.products
          : mergeCatalogProducts(data.products);
      const fallback = getStaticCatalogResponse(params);
      return {
        products: merged.length > 0 ? merged : fallback.products,
        totalLiveProducts: Math.max(
          Number(data.totalLiveProducts || 0),
          merged.length,
          fallback.totalLiveProducts
        ),
        categories:
          Array.isArray(data.categories) && data.categories.length > 0
            ? data.categories
            : fallback.categories,
        settings: data.settings || STATIC_STORE_SETTINGS,
      };
    } catch {
      return getStaticCatalogResponse(params);
    }
  },

  async getProduct(idOrSlug: string) {
    try {
      const data = await apiFetch<{ product?: Product }>(
        `/api/products/${encodeURIComponent(idOrSlug)}`
      );
      if (data && data.product) {
        return { product: data.product };
      }
    } catch {
      // Lanjut ke fallback statis bawaan di bawah
    }
    const staticProduct = getStaticProductByIdOrSlug(idOrSlug);
    if (staticProduct) {
      return { product: staticProduct };
    }
    throw new ApiError('Judul buku tidak ditemukan di katalog resmi Bina Mandiri Press.', 404);
  },

  async getPublicSettings() {
    try {
      const data = await apiFetch<{ settings?: StoreSettings }>('/api/settings/public');
      if (data && data.settings) {
        return { settings: data.settings };
      }
    } catch {
      // Fallback ke pengaturan bawaan Bina Mandiri Press
    }
    return { settings: STATIC_STORE_SETTINGS };
  },

  discoverResources(params: {
    q: string;
    type?: 'all' | 'books' | 'documents';
    lang?: 'all' | 'id' | 'en';
  }) {
    const qs = new URLSearchParams();
    qs.set('q', params.q);
    if (params.type && params.type !== 'all') qs.set('type', params.type);
    if (params.lang && params.lang !== 'all') qs.set('lang', params.lang);
    return apiFetch<import('../types/marketplace').DiscoverSearchResponse>(
      `/api/discover?${qs.toString()}`
    );
  },

  async askStoreFaq(question: string) {
    try {
      const data = await apiFetch<{
        answer?: string;
        policyTopic?: string;
        relatedQuestions?: string[];
        storeName?: string;
        answeredAt?: string;
      }>('/api/faq/ask', {
        method: 'POST',
        body: JSON.stringify({ question }),
      });
      if (data && typeof data.answer === 'string' && data.answer.trim()) {
        return {
          answer: data.answer,
          policyTopic: data.policyTopic || 'Bina Mandiri Press',
          relatedQuestions: Array.isArray(data.relatedQuestions) ? data.relatedQuestions : [],
          storeName: data.storeName || 'Bina Mandiri Press',
          answeredAt: data.answeredAt || new Date().toISOString(),
        };
      }
    } catch {
      // Fallback cerdas saat aplikasi berjalan di hosting statis (Vercel)
    }
    return fallbackAskStoreFaq(question);
  },

  async aiSearchCatalog(query: string) {
    try {
      const data = await apiFetch<{
        query?: string;
        intentSummary?: string;
        suggestedCategory?: string;
        detectedTopics?: string[];
        matches?: Array<{
          productId: string;
          relevanceScore: number;
          reason: string;
        }>;
      }>('/api/catalog/ai-search', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
      if (data && Array.isArray(data.matches) && typeof data.intentSummary === 'string') {
        return {
          query: data.query || query,
          intentSummary: data.intentSummary,
          suggestedCategory: data.suggestedCategory || '',
          detectedTopics: Array.isArray(data.detectedTopics) ? data.detectedTopics : [],
          matches: data.matches,
        };
      }
    } catch {
      // Fallback pencarian semantik lokal saat API tidak tersedia (mis. static Vercel)
    }
    return fallbackAiSearchCatalog(query);
  },

  async chatWithAiAssistant(payload: {
    message: string;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }) {
    try {
      const data = await apiFetch<{
        reply?: string;
        recommendedProducts?: Product[];
        suggestedPrompts?: string[];
        storeName?: string;
      }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data && typeof data.reply === 'string' && data.reply.trim()) {
        return {
          reply: data.reply,
          recommendedProducts: Array.isArray(data.recommendedProducts) ? data.recommendedProducts : [],
          suggestedPrompts: Array.isArray(data.suggestedPrompts) ? data.suggestedPrompts : [],
          storeName: data.storeName || 'Bina Mandiri Press',
        };
      }
    } catch {
      // Fallback asisten katalog resmi saat API tidak tersedia
    }
    return fallbackChatAssistant(payload.message);
  },

  async getProductAiInsights(idOrSlug: string, question?: string) {
    try {
      const data = await apiFetch<
        | {
            mode: 'summary';
            targetAudience: string;
            keyHighlights: string[];
            formatGuidance: string;
            usageTip: string;
          }
        | {
            mode: 'question';
            question: string;
            answer: string;
            followUpQuestions: string[];
          }
      >(`/api/products/${encodeURIComponent(idOrSlug)}/ai-insights`, {
        method: 'POST',
        body: JSON.stringify(question ? { question } : {}),
      });
      if (data && (data.mode === 'summary' || data.mode === 'question')) {
        return data;
      }
    } catch {
      // Fallback ringkasan & tanya jawab bibliografis lokal saat API tidak tersedia
    }
    return fallbackProductAiInsights(idOrSlug, question);
  },

  async fetchProductReadingAudio(
    idOrSlug: string,
    options?: {
      voiceName?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
      extraNotes?: string;
      signal?: AbortSignal;
    }
  ): Promise<Blob> {
    const response = await fetch(`/api/products/${encodeURIComponent(idOrSlug)}/ai-audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      signal: options?.signal,
      body: JSON.stringify({
        voiceName: options?.voiceName || 'Kore',
        ...(options?.extraNotes ? { extraNotes: options.extraNotes } : {}),
      }),
    });

    if (!response.ok) {
      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? ((await response.json()) as Record<string, unknown>)
        : null;
      const msg =
        (payload && typeof payload.error === 'string' && payload.error) ||
        `Gagal membuat audio narasi AI (HTTP ${response.status}).`;
      throw new ApiError(msg, response.status, payload || undefined);
    }

    return response.blob();
  },

  // Auth
  getMe() {
    return apiFetch<{ user: AuthSessionUser }>('/api/auth/me', { requireAuth: true });
  },

  // Customer Orders & Downloads
  createOrder(payload: { productIds: string[]; buyerName: string; buyerPhone: string }) {
    return apiFetch<{ order: Order }>('/api/orders', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(payload),
    });
  },

  getMyOrders() {
    return apiFetch<{ orders: Order[] }>('/api/orders/my', { requireAuth: true });
  },

  getOrderDetail(orderId: string) {
    return apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}`, {
      requireAuth: true,
    });
  },

  uploadPaymentProof(orderId: string, file: File) {
    const formData = new FormData();
    formData.append('proof', file);
    return apiFetch<{ message: string; order: Order }>(
      `/api/orders/${encodeURIComponent(orderId)}/payment-proof`,
      {
        method: 'POST',
        requireAuth: true,
        body: formData,
      }
    );
  },

  getLibrary() {
    return apiFetch<{ approvedOrders: Order[]; downloadLogs: DownloadLog[] }>('/api/library', {
      requireAuth: true,
    });
  },

  requestSignedDownload(orderId: string, productId: string) {
    return apiFetch<{
      downloadUrl: string;
      expiresAt: string;
      expiresInSeconds: number;
      fileName: string;
    }>('/api/downloads/request', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({ orderId, productId }),
    });
  },

  // Admin APIs
  getAdminOverview() {
    return apiFetch<{
      stats: AdminSummaryStats;
      monthlyAnalytics: MonthlyAnalyticsPoint[];
      statusBreakdown: OrderStatusBreakdownItem[];
      recentOrders: Order[];
      recentLogs: AdminLog[];
    }>('/api/admin/overview', { requireAuth: true });
  },

  getAdminProducts() {
    return apiFetch<{ products: Product[] }>('/api/admin/products', { requireAuth: true });
  },

  createAdminProduct(payload: {
    name: string;
    slug?: string;
    description: string;
    descriptionEn?: string;
    category: string;
    price: number;
    priceUsd?: number;
    kindlePriceUsd?: number;
    format: string;
    thumbnailUrl?: string;
    author?: string;
    isbn?: string;
    asin?: string;
    inLanguage?: string;
    pageCount?: number;
    trimSize?: string;
    durationLabel?: string;
    fulfillmentType?: 'direct_download' | 'amazon_kdp';
    amazonUrl?: string;
    luluUrl?: string;
    globalBuyUrl?: string;
    sampleExcerpt?: string;
    sampleExcerptEn?: string;
    sampleAudioUrl?: string;
    active: boolean;
  }) {
    return apiFetch<{ product: Product }>('/api/admin/products', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(payload),
    });
  },

  updateAdminProduct(
    productId: string,
    payload: Partial<{
      name: string;
      slug: string;
      description: string;
      descriptionEn: string;
      category: string;
      price: number;
      priceUsd: number;
      kindlePriceUsd: number;
      format: string;
      thumbnailUrl: string;
      author: string;
      isbn: string;
      asin: string;
      inLanguage: string;
      pageCount: number;
      trimSize: string;
      durationLabel: string;
      fulfillmentType: 'direct_download' | 'amazon_kdp';
      amazonUrl: string;
      luluUrl: string;
      globalBuyUrl: string;
      sampleExcerpt: string;
      sampleExcerptEn: string;
      sampleAudioUrl: string;
      active: boolean;
    }>
  ) {
    return apiFetch<{ product: Product }>(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      requireAuth: true,
      body: JSON.stringify(payload),
    });
  },

  deleteAdminProduct(productId: string) {
    return apiFetch<{ ok: boolean }>(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  uploadAdminProductFile(productId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return apiFetch<{
      product: Product;
      fileInfo: { extension: string; sizeBytes: number; storageDriver: string; uploadedAt: string };
    }>(`/api/admin/products/${encodeURIComponent(productId)}/file`, {
      method: 'POST',
      requireAuth: true,
      body: formData,
    });
  },

  uploadAdminPublicImage(file: File, kind: 'thumb' | 'qris' | 'poster') {
    const formData = new FormData();
    formData.append('image', file);
    return apiFetch<{ url: string }>(`/api/admin/uploads/public-image?kind=${kind}`, {
      method: 'POST',
      requireAuth: true,
      body: formData,
    });
  },

  uploadAdminAudioSample(file: File) {
    const formData = new FormData();
    formData.append('audio', file);
    return apiFetch<{ url: string; sizeBytes: number; mimeType: string }>(
      '/api/admin/uploads/audio-sample',
      {
        method: 'POST',
        requireAuth: true,
        body: formData,
      }
    );
  },

  async uploadAdminPromoVideo(
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ url: string; sizeBytes: number; mimeType: string }> {
    const token = await getCurrentIdToken();
    if (!token) {
      throw new ApiError('Silakan masuk menggunakan akun Google terlebih dahulu.', 401);
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/admin/uploads/promo-video', true);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.withCredentials = false;

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          const pct = Math.min(99, Math.max(1, Math.round((evt.loaded / evt.total) * 100)));
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(xhr.responseText) as Record<string, unknown>;
        } catch {
          parsed = null;
        }

        if (xhr.status >= 200 && xhr.status < 300 && parsed && typeof parsed.url === 'string') {
          onProgress?.(100);
          resolve({
            url: parsed.url,
            sizeBytes: Number(parsed.sizeBytes || file.size),
            mimeType: String(parsed.mimeType || file.type || 'video/mp4'),
          });
          return;
        }

        const msg =
          (parsed && typeof parsed.error === 'string' && parsed.error) ||
          `Gagal mengunggah video iklan (HTTP ${xhr.status}).`;
        reject(new ApiError(msg, xhr.status || 500, parsed || undefined));
      };

      xhr.onerror = () => {
        reject(new ApiError('Koneksi terputus saat mengunggah video iklan.', 0));
      };

      const formData = new FormData();
      formData.append('video', file);
      xhr.send(formData);
    });
  },

  getAdminCategories() {
    return apiFetch<{ categories: Category[] }>('/api/admin/categories', { requireAuth: true });
  },

  createAdminCategory(payload: { name: string; sortOrder: number }) {
    return apiFetch<{ category: Category }>('/api/admin/categories', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(payload),
    });
  },

  deleteAdminCategory(categoryId: string) {
    return apiFetch<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  getAdminOrders(params?: { q?: string; status?: string; dateFrom?: string; dateTo?: string }) {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params?.dateTo) qs.set('dateTo', params.dateTo);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ orders: Order[] }>(`/api/admin/orders${query}`, { requireAuth: true });
  },

  verifyAdminOrder(
    orderId: string,
    payload: { action: 'approve' | 'reject' | 'expire'; adminNote: string; confirmedFundsReceived?: boolean }
  ) {
    return apiFetch<{ message: string; order: Order }>(
      `/api/admin/orders/${encodeURIComponent(orderId)}/verify`,
      {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(payload),
      }
    );
  },

  getAdminSettings() {
    return apiFetch<{
      settings: StoreSettings;
      environmentStatus: {
        firebaseProjectConfigured: boolean;
        gcsBucketConfigured: boolean;
        storageMode: string;
        adminEmailCount: number;
        signedUrlMaxSeconds: number;
      };
    }>('/api/admin/settings', { requireAuth: true });
  },

  updateAdminSettings(settings: Omit<StoreSettings, 'updatedAt'>) {
    return apiFetch<{ settings: StoreSettings }>('/api/admin/settings', {
      method: 'PUT',
      requireAuth: true,
      body: JSON.stringify(settings),
    });
  },

  getAdminLogs() {
    return apiFetch<{ logs: AdminLog[] }>('/api/admin/logs', { requireAuth: true });
  },

  // Newsletter (Public & Admin)
  async subscribeNewsletter(payload: {
    email: string;
    name?: string;
    source?: 'footer' | 'catalog' | 'apps';
  }) {
    try {
      const res = await apiFetch<{ ok?: boolean; alreadySubscribed?: boolean; message?: string }>(
        '/api/newsletter/subscribe',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      if (res && typeof res.message === 'string' && res.message.trim()) {
        return {
          ok: Boolean(res.ok ?? true),
          alreadySubscribed: res.alreadySubscribed,
          message: res.message,
        };
      }
    } catch (err) {
      // Hanya fallback saat hosting statis (404 / tidak tersedia), bukan saat validasi 400
      if (err instanceof ApiError && err.status >= 400 && err.status < 404) {
        throw err;
      }
    }
    return fallbackSubscribeNewsletter(payload);
  },

  getAdminNewsletter() {
    return apiFetch<{
      subscribers: NewsletterSubscriber[];
      campaigns: NewsletterCampaign[];
      emailProviderConfigured: boolean;
    }>('/api/admin/newsletter', { requireAuth: true });
  },

  updateAdminNewsletterSubscriber(subscriberId: string, status: 'active' | 'unsubscribed') {
    return apiFetch<{ subscriber: NewsletterSubscriber }>(
      `/api/admin/newsletter/subscribers/${encodeURIComponent(subscriberId)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status }),
      }
    );
  },

  deleteAdminNewsletterSubscriber(subscriberId: string) {
    return apiFetch<{ ok: boolean }>(
      `/api/admin/newsletter/subscribers/${encodeURIComponent(subscriberId)}`,
      {
        method: 'DELETE',
        requireAuth: true,
      }
    );
  },

  sendAdminNewsletterCampaign(payload: { subject: string; body: string }) {
    return apiFetch<{
      campaign: NewsletterCampaign;
      message: string;
      activeRecipientEmails: string[];
      emailProviderConfigured: boolean;
    }>('/api/admin/newsletter/send', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(payload),
    });
  },
};
