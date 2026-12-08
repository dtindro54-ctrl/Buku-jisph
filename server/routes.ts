import crypto from 'crypto';
import fs from 'fs';
import express, { type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { ZodError } from 'zod';
import {
  DEFAULT_CATEGORIES,
  type AdminLog,
  type AdminSummaryStats,
  type Category,
  type DownloadLog,
  type MonthlyAnalyticsPoint,
  type NewsletterCampaign,
  type NewsletterSubscriber,
  type Order,
  type OrderItemSnapshot,
  type OrderStatus,
  type OrderStatusBreakdownItem,
  type Product,
  type StoreSettings,
  type UserProfile,
} from '../src/types/marketplace.ts';
import {
  OFFICIAL_CATALOG_PRODUCTS,
  mergeCatalogProducts,
} from '../src/data/officialCatalog.ts';
import {
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  getAdminEmailAllowlist,
  getDefaultStoreSettings,
  serverConfig,
} from './config.ts';
import {
  FirestoreRestError,
  fsCommitAtomic,
  fsCreateDoc,
  fsDeleteDoc,
  fsGetDoc,
  fsListCollection,
  fsPatchDoc,
  fsQueryCollection,
} from './firestoreRest.ts';
import {
  MAX_AUDIO_SAMPLE_BYTES,
  MAX_PAYMENT_PROOF_BYTES,
  MAX_PRODUCT_FILE_BYTES,
  MAX_PROMO_VIDEO_BYTES,
  MAX_PUBLIC_IMAGE_BYTES,
  deleteProductFile,
  generatePaymentProofSignedUrl,
  generateProductSignedDownload,
  getProductFileManifest,
  readPrivateStoredFile,
  readPublicAssetImage,
  resolvePublicPromoVideo,
  resolvePublicSampleAudio,
  sanitizeIdSegment,
  savePaymentProofFile,
  saveProductFile,
  savePublicAssetImage,
  savePublicPromoVideo,
  savePublicSampleAudio,
  verifyTemporaryToken,
} from './storage.ts';
import {
  aiAssistantChatSchema,
  aiCatalogSearchSchema,
  categoryCreateSchema,
  createOrderSchema,
  downloadRequestSchema,
  faqAskSchema,
  newsletterCampaignSendSchema,
  newsletterSubscribeSchema,
  newsletterSubscriberUpdateSchema,
  productAiAudioSchema,
  productAiInsightSchema,
  productCreateSchema,
  productUpdateSchema,
  settingsUpdateSchema,
  slugifyText,
  verifyOrderSchema,
} from './validation.ts';
import { discoverQuerySchema, searchBooksAndDocuments } from './discover.ts';
import { FaqServiceError, answerStoreFaqWithGemini } from './geminiFaq.ts';
import { AiSearchServiceError, semanticSearchCatalogWithGemini } from './geminiSearch.ts';
import {
  GeminiIntelligenceError,
  analyzeProductWithGemini,
  chatWithStoreAssistant,
  synthesizeProductReadingAudio,
} from './geminiIntelligence.ts';

export function createApiRouter() {
  const router = express.Router();

  const checkoutLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak permintaan checkout. Coba lagi beberapa menit lagi.' },
  });

  const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak percobaan unggah berkas. Tunggu sebentar.' },
  });

  const downloadLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Batas permintaan unduhan sementara tercapai. Coba lagi nanti.' },
  });

  const discoverLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak pencarian pustaka. Tunggu sebentar lalu coba lagi.' },
  });

  const newsletterLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 12,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak percobaan pendaftaran newsletter. Silakan coba beberapa menit lagi.' },
  });

  const faqLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak pertanyaan dalam waktu singkat. Silakan tunggu beberapa menit lagi.' },
  });

  const aiSearchLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak pencarian cerdas dalam waktu singkat. Coba lagi sebentar lagi.' },
  });

  const aiAssistantLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Terlalu banyak permintaan asisten AI dalam waktu singkat. Silakan tunggu sebentar.' },
  });

  const proofUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PAYMENT_PROOF_BYTES, files: 1 },
  });

  const productFileUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PRODUCT_FILE_BYTES, files: 1 },
  });

  const publicImageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PUBLIC_IMAGE_BYTES, files: 1 },
  });

  const promoVideoUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PROMO_VIDEO_BYTES, files: 1 },
  });

  const audioSampleUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_AUDIO_SAMPLE_BYTES, files: 1 },
  });

  function generateOrderCode(): string {
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `PUD-${ymd}-${rand}`;
  }

  async function writeAdminLog(
    adminEmail: string,
    idToken: string,
    action: string,
    targetType: string,
    targetId: string,
    detail: string
  ): Promise<void> {
    const logId = `alog-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const log: AdminLog = {
      id: logId,
      adminEmail,
      action: action.slice(0, 80),
      targetType: targetType.slice(0, 40),
      targetId: targetId.slice(0, 128),
      detail: detail.slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    await fsCreateDoc('adminLogs', logId, log as unknown as Record<string, unknown>, idToken);
  }

  async function loadPublicStoreSettings(): Promise<StoreSettings> {
    const defaults = getDefaultStoreSettings();
    try {
      const doc = await fsGetDoc<StoreSettings>('settings', 'store');
      if (doc?.data) {
        const rawName = String(doc.data.storeName || '').trim();
        const lower = rawName.toLowerCase();
        const normalizedStoreName =
          !rawName ||
          lower === 'indra' ||
          lower === 'indranewspaper' ||
          lower === 'pusat unduhan digital'
            ? 'Bina Mandiri Press'
            : rawName;
        return {
          ...defaults,
          ...doc.data,
          storeName: normalizedStoreName,
          bankAccounts:
            Array.isArray(doc.data.bankAccounts) && doc.data.bankAccounts.length > 0
              ? doc.data.bankAccounts
              : defaults.bankAccounts,
        };
      }
    } catch {
      // Gunakan nilai bawaan dari environment jika dokumen belum dibuat
    }
    return defaults;
  }

  async function loadCategories(): Promise<Category[]> {
    try {
      const docs = await fsListCollection<Category>('categories');
      if (docs.length > 0) {
        const merged = new Map<string, Category>();
        for (const def of DEFAULT_CATEGORIES) {
          merged.set(def.slug, def);
        }
        for (const doc of docs) {
          if (doc.data?.slug) {
            merged.set(doc.data.slug, doc.data);
          }
        }
        return Array.from(merged.values()).sort(
          (a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)
        );
      }
    } catch {
      // Fallback ke daftar kategori baku
    }
    return DEFAULT_CATEGORIES;
  }

  async function loadActiveCatalogProducts(): Promise<{
    products: Product[];
    liveCount: number;
  }> {
    const firestoreProductsResult = await fsQueryCollection<Product>('products', [
      { field: 'active', op: 'EQUAL', value: true },
    ]).catch(() => []);
    const liveProducts = firestoreProductsResult
      .map((d) => ({ ...d.data, isDemo: false }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const combined = mergeCatalogProducts(liveProducts);
    return { products: combined, liveCount: combined.length };
  }

  async function resolvePublicProduct(idOrSlug: string): Promise<Product | null> {
    const { products } = await loadActiveCatalogProducts();
    const matched = products.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    return matched || null;
  }

  // ==================== PUBLIC ENDPOINTS ====================

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'pusat-unduhan-digital', timestamp: new Date().toISOString() });
  });

  router.get('/settings/public', async (_req, res, next) => {
    try {
      const settings = await loadPublicStoreSettings();
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  });

  router.get('/catalog', async (req, res, next) => {
    try {
      const search = String(req.query.q || '').trim().toLowerCase();
      const category = String(req.query.category || '').trim();

      const [{ products: combined, liveCount }, categories, settings] = await Promise.all([
        loadActiveCatalogProducts(),
        loadCategories(),
        loadPublicStoreSettings(),
      ]);

      const filtered = combined.filter((item) => {
        const matchesCategory =
          !category || category === 'Semua' || item.category.toLowerCase() === category.toLowerCase();
        const matchesSearch =
          !search ||
          item.name.toLowerCase().includes(search) ||
          item.description.toLowerCase().includes(search) ||
          (item.descriptionEn || '').toLowerCase().includes(search) ||
          (item.author || '').toLowerCase().includes(search) ||
          (item.isbn || '').toLowerCase().includes(search) ||
          (item.asin || '').toLowerCase().includes(search) ||
          item.category.toLowerCase().includes(search) ||
          item.format.toLowerCase().includes(search);
        return matchesCategory && matchesSearch;
      });

      res.json({
        products: filtered,
        totalLiveProducts: liveCount,
        categories,
        settings,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/catalog/ai-search', aiSearchLimiter, async (req, res, next) => {
    try {
      const parsed = aiCatalogSearchSchema.parse(req.body);
      const [{ products: catalogProducts }, categories] = await Promise.all([
        loadActiveCatalogProducts(),
        loadCategories(),
      ]);

      const result = await semanticSearchCatalogWithGemini({
        query: parsed.query,
        products: catalogProducts,
        categories,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/discover', discoverLimiter, async (req, res, next) => {
    try {
      const parsed = discoverQuerySchema.parse({
        q: typeof req.query.q === 'string' ? req.query.q : '',
        type: typeof req.query.type === 'string' ? req.query.type : 'all',
        lang: typeof req.query.lang === 'string' ? req.query.lang : 'all',
      });
      const result = await searchBooksAndDocuments(parsed);
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/faq/ask', faqLimiter, async (req, res, next) => {
    try {
      const parsed = faqAskSchema.parse(req.body);
      const [settings, categories, { products: catalogProducts }] = await Promise.all([
        loadPublicStoreSettings(),
        loadCategories(),
        loadActiveCatalogProducts(),
      ]);

      const result = await answerStoreFaqWithGemini({
        question: parsed.question,
        settings,
        categories,
        products: catalogProducts,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai/assistant', aiAssistantLimiter, async (req, res, next) => {
    try {
      const parsed = aiAssistantChatSchema.parse(req.body);
      const [settings, categories, { products: catalogProducts }] = await Promise.all([
        loadPublicStoreSettings(),
        loadCategories(),
        loadActiveCatalogProducts(),
      ]);

      const result = await chatWithStoreAssistant({
        message: parsed.message,
        history: parsed.history,
        settings,
        categories,
        products: catalogProducts,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/products/:idOrSlug/ai-insights', aiAssistantLimiter, async (req, res, next) => {
    try {
      const parsed = productAiInsightSchema.parse(req.body || {});
      const idOrSlug = String(req.params.idOrSlug || '').trim();
      const targetProduct = await resolvePublicProduct(idOrSlug);

      if (!targetProduct) {
        res.status(404).json({ error: 'Produk tidak ditemukan atau sedang tidak aktif.' });
        return;
      }

      const settings = await loadPublicStoreSettings();
      const result = await analyzeProductWithGemini({
        product: targetProduct,
        question: parsed.question,
        storeName: settings.storeName || 'Bina Mandiri Press',
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/products/:idOrSlug/ai-audio', aiAssistantLimiter, async (req, res, next) => {
    try {
      const parsed = productAiAudioSchema.parse(req.body || {});
      const idOrSlug = String(req.params.idOrSlug || '').trim();
      const targetProduct = await resolvePublicProduct(idOrSlug);

      if (!targetProduct) {
        res.status(404).json({ error: 'Produk tidak ditemukan atau sedang tidak aktif.' });
        return;
      }

      const settings = await loadPublicStoreSettings();
      const { wavBuffer, voiceName } = await synthesizeProductReadingAudio({
        product: targetProduct,
        storeName: settings.storeName || 'Bina Mandiri Press',
        voiceName: parsed.voiceName,
        extraNotes: parsed.extraNotes,
      });

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Voice-Name', voiceName);
      res.setHeader('Cache-Control', 'private, max-age=600');
      res.send(wavBuffer);
    } catch (err) {
      next(err);
    }
  });

  router.get('/products/:idOrSlug', async (req, res, next) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || '').trim();
      const product = await resolvePublicProduct(idOrSlug);
      if (product) {
        res.json({ product });
        return;
      }

      res.status(404).json({ error: 'Produk tidak ditemukan atau sedang tidak aktif.' });
    } catch (err) {
      next(err);
    }
  });

  router.get('/assets/public/:assetName', async (req, res, next) => {
    try {
      const asset = await readPublicAssetImage(String(req.params.assetName || ''));
      if (!asset) {
        res.status(404).json({ error: 'Aset gambar tidak ditemukan.' });
        return;
      }
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(asset.buffer);
    } catch (err) {
      next(err);
    }
  });

  router.get('/assets/videos/:videoName', async (req, res, next) => {
    try {
      const video = await resolvePublicPromoVideo(String(req.params.videoName || ''));
      if (!video) {
        res.status(404).json({ error: 'Berkas video iklan tidak ditemukan.' });
        return;
      }

      const { filePath, sizeBytes, mimeType } = video;
      const rangeHeader = req.headers.range;

      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${sizeBytes}`).end();
          return;
        }

        const startRaw = match[1];
        const endRaw = match[2];
        let start = startRaw ? Number.parseInt(startRaw, 10) : 0;
        let end = endRaw ? Number.parseInt(endRaw, 10) : sizeBytes - 1;

        if (!startRaw && endRaw) {
          const suffixLen = Number.parseInt(endRaw, 10);
          start = Math.max(0, sizeBytes - suffixLen);
          end = sizeBytes - 1;
        }

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start < 0 ||
          end >= sizeBytes ||
          start > end
        ) {
          res.status(416).setHeader('Content-Range', `bytes */${sizeBytes}`).end();
          return;
        }

        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${sizeBytes}`);
        res.setHeader('Content-Length', String(chunkSize));
        res.setHeader('Content-Type', mimeType);

        const stream = fs.createReadStream(filePath, { start, end });
        stream.on('error', next);
        stream.pipe(res);
        return;
      }

      res.status(200);
      res.setHeader('Content-Length', String(sizeBytes));
      res.setHeader('Content-Type', mimeType);
      const stream = fs.createReadStream(filePath);
      stream.on('error', next);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  });

  router.get('/assets/audio/:audioName', async (req, res, next) => {
    try {
      const audio = await resolvePublicSampleAudio(String(req.params.audioName || ''));
      if (!audio) {
        res.status(404).json({ error: 'Berkas sampel audio tidak ditemukan.' });
        return;
      }
      const { filePath, sizeBytes, mimeType } = audio;
      const rangeHeader = req.headers.range;
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${sizeBytes}`).end();
          return;
        }
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Number.parseInt(match[2], 10) : sizeBytes - 1;
        if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || end >= sizeBytes || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${sizeBytes}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${sizeBytes}`);
        res.setHeader('Content-Length', String(end - start + 1));
        res.setHeader('Content-Type', mimeType);
        const stream = fs.createReadStream(filePath, { start, end });
        stream.on('error', next);
        stream.pipe(res);
        return;
      }

      res.status(200);
      res.setHeader('Content-Length', String(sizeBytes));
      res.setHeader('Content-Type', mimeType);
      const stream = fs.createReadStream(filePath);
      stream.on('error', next);
      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  });

  router.post('/newsletter/subscribe', newsletterLimiter, async (req, res, next) => {
    try {
      const parsed = newsletterSubscribeSchema.parse(req.body);
      const normalizedEmail = parsed.email.toLowerCase();
      const subscriberId = `sub_${crypto
        .createHash('sha256')
        .update(normalizedEmail)
        .digest('hex')
        .slice(0, 24)}`;

      const subscriber: NewsletterSubscriber = {
        id: subscriberId,
        email: normalizedEmail,
        name: parsed.name.slice(0, 80),
        status: 'active',
        source: parsed.source,
        createdAt: new Date().toISOString(),
      };

      try {
        await fsCreateDoc(
          'newsletterSubscribers',
          subscriberId,
          subscriber as unknown as Record<string, unknown>
        );
        res.status(201).json({
          ok: true,
          alreadySubscribed: false,
          message: 'Terima kasih! Email Anda telah terdaftar untuk menerima info produk baru dan promo eksklusif.',
        });
      } catch (err) {
        if (err instanceof FirestoreRestError && err.status === 409) {
          res.status(200).json({
            ok: true,
            alreadySubscribed: true,
            message: 'Alamat email ini sudah terdaftar di daftar newsletter kami.',
          });
          return;
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  });

  // ==================== AUTH & PROFILE ====================

  router.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const existing = await fsGetDoc<UserProfile>('users', user.uid, user.idToken).catch(() => null);
      if (!existing) {
        const profile: UserProfile = {
          uid: user.uid,
          displayName: user.displayName.slice(0, 120),
          email: user.email,
          createdAt: new Date().toISOString(),
        };
        await fsCreateDoc('users', user.uid, profile as unknown as Record<string, unknown>, user.idToken).catch(
          () => {}
        );
      }

      res.json({
        user: {
          uid: user.uid,
          email: user.email,
          displayName: existing?.data?.displayName || user.displayName,
          photoURL: user.photoURL,
          isAdmin: user.isAdmin,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // ==================== CUSTOMER ORDERS ====================

  router.post('/orders', requireAuth, checkoutLimiter, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const parsed = createOrderSchema.parse(req.body);
      const uniqueProductIds = Array.from(new Set(parsed.productIds));

      // Selalu baca ulang data dan harga produk dari server (Firestore prioritas, lalu katalog resmi)
      const fetchedProducts: Product[] = [];
      for (const pid of uniqueProductIds) {
        const productDoc = await fsGetDoc<Product>('products', pid, user.idToken).catch(() => null);
        const officialSeed = OFFICIAL_CATALOG_PRODUCTS.find((p) => p.id === pid);
        const resolvedProduct: Product | null = productDoc?.data
          ? officialSeed
            ? { ...officialSeed, ...productDoc.data }
            : productDoc.data
          : officialSeed || null;

        if (!resolvedProduct) {
          res.status(404).json({ error: `Produk dengan ID ${pid} tidak ditemukan.` });
          return;
        }
        if (!resolvedProduct.active) {
          res.status(400).json({
            error: `Produk "${resolvedProduct.name}" sedang dinonaktifkan dan tidak dapat dibeli.`,
          });
          return;
        }
        // Kepatuhan 100% KDP Select: blokir pembelian/unduhan lokal untuk buku Amazon KDP
        if (resolvedProduct.fulfillmentType === 'amazon_kdp') {
          res.status(400).json({
            error: `Buku "${resolvedProduct.name}" terdaftar pada distribusi eksklusif Amazon KDP dan hanya tersedia melalui Amazon.com.`,
          });
          return;
        }
        fetchedProducts.push(resolvedProduct);
      }

      // Cegah pesanan ganda yang masih aktif untuk kombinasi produk yang sama
      const existingUserOrders = await fsQueryCollection<Order>(
        'orders',
        [{ field: 'userId', op: 'EQUAL', value: user.uid }],
        user.idToken
      );

      const requestedKey = [...uniqueProductIds].sort().join(',');
      const duplicateOpenOrder = existingUserOrders
        .map((d) => d.data)
        .find((order) => {
          if (order.status !== 'pending_payment' && order.status !== 'awaiting_verification') {
            return false;
          }
          const orderKey = order.items
            .map((i) => i.productId)
            .sort()
            .join(',');
          return orderKey === requestedKey;
        });

      if (duplicateOpenOrder) {
        res.status(409).json({
          error: `Anda masih memiliki pesanan aktif (${duplicateOpenOrder.orderCode}) untuk produk yang sama. Silakan lanjutkan pembayaran pada pesanan tersebut.`,
          existingOrderId: duplicateOpenOrder.id,
          existingOrderCode: duplicateOpenOrder.orderCode,
        });
        return;
      }

      // Snapshot harga & detail produk saat transaksi dibuat
      const snapshotItems: OrderItemSnapshot[] = fetchedProducts.map((p) => ({
        productId: p.id,
        name: p.name,
        slug: p.slug,
        category: p.category,
        format: p.format,
        sizeBytes: p.sizeBytes,
        price: p.price,
        thumbnailUrl: p.thumbnailUrl,
      }));

      const totalAmount = snapshotItems.reduce((sum, item) => sum + item.price, 0);
      const orderId = `ord-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const order: Order = {
        id: orderId,
        orderCode: generateOrderCode(),
        userId: user.uid,
        buyerName: parsed.buyerName,
        buyerEmail: user.email,
        buyerPhone: parsed.buyerPhone,
        items: snapshotItems,
        totalAmount,
        status: 'pending_payment',
        createdAt: new Date().toISOString(),
      };

      await fsCreateDoc('orders', orderId, order as unknown as Record<string, unknown>, user.idToken);
      res.status(201).json({ order });
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders/my', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const docs = await fsQueryCollection<Order>(
        'orders',
        [{ field: 'userId', op: 'EQUAL', value: user.uid }],
        user.idToken
      );

      const orders = docs
        .map((d) => {
          const order = { ...d.data };
          if (order.paymentProofPath) {
            order.paymentProofPreviewUrl = generatePaymentProofSignedUrl(
              user.uid,
              order.id,
              order.paymentProofPath
            );
          }
          return order;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      res.json({ orders });
    } catch (err) {
      next(err);
    }
  });

  router.get('/orders/:orderId', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const orderId = sanitizeIdSegment(String(req.params.orderId || ''));
      const orderDoc = await fsGetDoc<Order>('orders', orderId, user.idToken);

      if (!orderDoc?.data) {
        res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
        return;
      }

      // Proteksi IDOR: hanya pemilik pesanan atau admin yang dapat membaca
      if (orderDoc.data.userId !== user.uid && !user.isAdmin) {
        res.status(403).json({ error: 'Anda tidak memiliki izin melihat pesanan ini.' });
        return;
      }

      const order: Order = { ...orderDoc.data };
      if (order.paymentProofPath) {
        order.paymentProofPreviewUrl = generatePaymentProofSignedUrl(
          user.uid,
          order.id,
          order.paymentProofPath
        );
      }

      res.json({ order });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/orders/:orderId/payment-proof',
    requireAuth,
    uploadLimiter,
    proofUpload.single('proof'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = req.user!;
        const orderId = sanitizeIdSegment(String(req.params.orderId || ''));
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Silakan pilih berkas bukti transfer (JPG, PNG, WEBP, atau PDF).' });
          return;
        }

        const orderDoc = await fsGetDoc<Order>('orders', orderId, user.idToken);
        if (!orderDoc?.data) {
          res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
          return;
        }

        if (orderDoc.data.userId !== user.uid) {
          res.status(403).json({ error: 'Anda tidak berwenang mengunggah bukti untuk pesanan ini.' });
          return;
        }

        if (orderDoc.data.status !== 'pending_payment' && orderDoc.data.status !== 'rejected') {
          res.status(409).json({
            error: `Bukti pembayaran tidak dapat diunggah karena status pesanan saat ini adalah "${orderDoc.data.status}".`,
          });
          return;
        }

        const stored = await savePaymentProofFile(orderId, file);
        const submittedAt = new Date().toISOString();

        const updated = await fsPatchDoc<Order>(
          'orders',
          orderId,
          {
            paymentProofPath: stored.storagePath,
            status: 'awaiting_verification',
            submittedAt,
          },
          user.idToken,
          { expectedUpdateTime: orderDoc.updateTime }
        );

        const orderResponse: Order = {
          ...updated.data,
          paymentProofPreviewUrl: generatePaymentProofSignedUrl(user.uid, orderId, stored.storagePath),
        };

        res.json({
          message: 'Bukti transfer berhasil diunggah dan sedang menunggu verifikasi administrator.',
          order: orderResponse,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // ==================== LIBRARY & SECURE DOWNLOADS ====================

  router.get('/library', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const [orderDocs, logDocs] = await Promise.all([
        fsQueryCollection<Order>(
          'orders',
          [{ field: 'userId', op: 'EQUAL', value: user.uid }],
          user.idToken
        ),
        fsQueryCollection<DownloadLog>(
          'downloadLogs',
          [{ field: 'userId', op: 'EQUAL', value: user.uid }],
          user.idToken
        ).catch(() => []),
      ]);

      const approvedOrders = orderDocs
        .map((d) => d.data)
        .filter((o) => o.status === 'approved')
        .sort((a, b) => (b.verifiedAt || b.createdAt).localeCompare(a.verifiedAt || a.createdAt));

      const logs = logDocs
        .map((d) => d.data)
        .sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt));

      res.json({ approvedOrders, downloadLogs: logs });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/downloads/request',
    requireAuth,
    downloadLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = req.user!;
        const { orderId, productId } = downloadRequestSchema.parse(req.body);

        const orderDoc = await fsGetDoc<Order>('orders', orderId, user.idToken);
        if (!orderDoc?.data) {
          res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
          return;
        }

        // 1. Cek kepemilikan pesanan
        if (orderDoc.data.userId !== user.uid) {
          res.status(403).json({
            error: 'Akses ditolak. Pesanan ini bukan milik akun Anda.',
          });
          return;
        }

        // 2. Cek status wajib approved
        if (orderDoc.data.status !== 'approved') {
          res.status(403).json({
            error:
              'Akses unduhan terkunci. Pembayaran harus diverifikasi dan disetujui administrator terlebih dahulu.',
          });
          return;
        }

        // 3. Cek bahwa productId benar-benar termasuk dalam pesanan
        const purchasedItem = orderDoc.data.items.find((item) => item.productId === productId);
        if (!purchasedItem) {
          res.status(403).json({
            error: 'Produk yang diminta tidak termasuk dalam pesanan yang disetujui.',
          });
          return;
        }

        // 4. Cek berkas asli tersedia di penyimpanan privat
        const manifest = await getProductFileManifest(productId);
        if (!manifest) {
          res.status(404).json({
            error:
              'Berkas asli produk belum tersedia di penyimpanan privat server. Silakan hubungi administrator toko.',
          });
          return;
        }

        // 5. Catat setiap permintaan unduhan ke koleksi downloadLogs
        const logId = `dlog-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
        const log: DownloadLog = {
          id: logId,
          userId: user.uid,
          orderId,
          productId,
          downloadedAt: new Date().toISOString(),
        };
        await fsCreateDoc('downloadLogs', logId, log as unknown as Record<string, unknown>, user.idToken);

        // 6. Hasilkan signed URL dengan masa berlaku maksimal 2 menit
        const signed = await generateProductSignedDownload({
          uid: user.uid,
          orderId,
          productId,
          manifest,
        });

        res.json(signed);
      } catch (err) {
        next(err);
      }
    }
  );

  // Stream produk berbayar dengan token bertanda tangan (masa berlaku maks 2 menit)
  router.get('/downloads/stream', downloadLimiter, async (req, res, next) => {
    try {
      const token = String(req.query.token || '');
      const check = verifyTemporaryToken(token, 'product');
      if (!check.valid) {
        if (check.reason === 'expired') {
          res.status(410).json({
            error:
              'Tautan unduhan sementara telah kedaluwarsa (batas 2 menit). Silakan minta tautan unduhan baru dari Pustaka Unduhan.',
          });
          return;
        }
        res.status(403).json({ error: 'Tautan unduhan tidak valid.' });
        return;
      }

      const { payload } = check;
      const fileBuffer = await readPrivateStoredFile('product', payload.driver, payload.storagePath);

      res.setHeader('Content-Type', payload.mimeType || 'application/octet-stream');
      res.setHeader('Content-Length', String(fileBuffer.byteLength));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${payload.fileName.replace(/["\r\n]/g, '')}"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.send(fileBuffer);
    } catch (err) {
      next(err);
    }
  });

  // Stream bukti pembayaran dengan token bertanda tangan (maks 2 menit)
  router.get('/proofs/view', async (req, res, next) => {
    try {
      const token = String(req.query.token || '');
      const check = verifyTemporaryToken(token, 'proof');
      if (!check.valid) {
        res.status(check.reason === 'expired' ? 410 : 403).json({
          error:
            check.reason === 'expired'
              ? 'Tautan pratinjau bukti bayar kedaluwarsa. Muat ulang halaman untuk memperbarui tautan.'
              : 'Tautan pratinjau tidak valid.',
        });
        return;
      }

      const { payload } = check;
      const fileBuffer = await readPrivateStoredFile('proof', payload.driver, payload.storagePath);
      res.setHeader('Content-Type', payload.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${payload.fileName.replace(/["\r\n]/g, '')}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
      res.send(fileBuffer);
    } catch (err) {
      next(err);
    }
  });

  // ==================== ADMIN ENDPOINTS (STRICT SERVER VERIFICATION) ====================

  router.get('/admin/overview', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const [productsDocs, ordersDocs, adminLogsDocs] = await Promise.all([
        fsListCollection<Product>('products', user.idToken).catch(() => []),
        fsListCollection<Order>('orders', user.idToken).catch(() => []),
        fsListCollection<AdminLog>('adminLogs', user.idToken).catch(() => []),
      ]);

      const products = productsDocs.map((d) => d.data);
      const orders = ordersDocs
        .map((d) => d.data)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const approvedOrders = orders.filter((o) => o.status === 'approved');
      const stats: AdminSummaryStats = {
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.active).length,
        totalOrders: orders.length,
        awaitingVerificationCount: orders.filter((o) => o.status === 'awaiting_verification').length,
        approvedOrdersCount: approvedOrders.length,
        approvedRevenueIdr: approvedOrders.reduce((acc, o) => acc + o.totalAmount, 0),
      };

      const recentLogs = adminLogsDocs
        .map((d) => d.data)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 15);

      // Agregasi 12 bulan terakhir untuk visualisasi pendapatan bulanan & tren status pesanan
      const monthNamesId = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'Mei',
        'Jun',
        'Jul',
        'Agu',
        'Sep',
        'Okt',
        'Nov',
        'Des',
      ];
      const now = new Date();
      const monthlyMap = new Map<string, MonthlyAnalyticsPoint>();
      const monthlyOrderKeys: string[] = [];

      for (let i = 11; i >= 0; i -= 1) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
        const year = d.getUTCFullYear();
        const monthIndex = d.getUTCMonth();
        const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
        const monthLabel = `${monthNamesId[monthIndex]} ${String(year).slice(-2)}`;
        monthlyOrderKeys.push(monthKey);
        monthlyMap.set(monthKey, {
          monthKey,
          monthLabel,
          approvedRevenue: 0,
          approvedCount: 0,
          awaitingVerificationCount: 0,
          pendingPaymentCount: 0,
          rejectedCount: 0,
          expiredCount: 0,
          totalOrders: 0,
        });
      }

      const toMonthKey = (iso?: string): string | null => {
        if (!iso) return null;
        const parsed = new Date(iso);
        if (Number.isNaN(parsed.getTime())) return null;
        return `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, '0')}`;
      };

      const statusLabels: Record<OrderStatus, string> = {
        approved: 'Disetujui',
        awaiting_verification: 'Menunggu Verifikasi',
        pending_payment: 'Menunggu Pembayaran',
        rejected: 'Ditolak',
        expired: 'Kedaluwarsa',
      };

      const statusTotals = new Map<OrderStatus, { count: number; amountIdr: number }>([
        ['approved', { count: 0, amountIdr: 0 }],
        ['awaiting_verification', { count: 0, amountIdr: 0 }],
        ['pending_payment', { count: 0, amountIdr: 0 }],
        ['rejected', { count: 0, amountIdr: 0 }],
        ['expired', { count: 0, amountIdr: 0 }],
      ]);

      for (const order of orders) {
        const statusAgg = statusTotals.get(order.status);
        if (statusAgg) {
          statusAgg.count += 1;
          statusAgg.amountIdr += order.totalAmount;
        }

        const createdKey = toMonthKey(order.createdAt);
        const createdBucket = createdKey ? monthlyMap.get(createdKey) : undefined;
        if (createdBucket) {
          createdBucket.totalOrders += 1;
          if (order.status === 'approved') createdBucket.approvedCount += 1;
          else if (order.status === 'awaiting_verification')
            createdBucket.awaitingVerificationCount += 1;
          else if (order.status === 'pending_payment') createdBucket.pendingPaymentCount += 1;
          else if (order.status === 'rejected') createdBucket.rejectedCount += 1;
          else if (order.status === 'expired') createdBucket.expiredCount += 1;
        }

        if (order.status === 'approved') {
          const revKey = toMonthKey(order.verifiedAt || order.createdAt);
          const revBucket = revKey ? monthlyMap.get(revKey) : undefined;
          if (revBucket) {
            revBucket.approvedRevenue += order.totalAmount;
          }
        }
      }

      const monthlyAnalytics: MonthlyAnalyticsPoint[] = monthlyOrderKeys.map(
        (key) => monthlyMap.get(key)!
      );

      const statusBreakdown: OrderStatusBreakdownItem[] = (
        [
          'approved',
          'awaiting_verification',
          'pending_payment',
          'rejected',
          'expired',
        ] as OrderStatus[]
      ).map((status) => {
        const agg = statusTotals.get(status)!;
        return {
          status,
          label: statusLabels[status],
          count: agg.count,
          amountIdr: agg.amountIdr,
        };
      });

      res.json({
        stats,
        monthlyAnalytics,
        statusBreakdown,
        recentOrders: orders.slice(0, 8),
        recentLogs,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/admin/products', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const docs = await fsListCollection<Product>('products', user.idToken).catch(() => []);
      const firestoreById = new Map<string, Product>();
      for (const d of docs) {
        if (d.data?.id && !d.data.id.startsWith('demo-')) {
          firestoreById.set(d.data.id, d.data);
        }
      }

      const mergedMap = new Map<string, Product>();
      for (const official of OFFICIAL_CATALOG_PRODUCTS) {
        const override = firestoreById.get(official.id);
        mergedMap.set(official.id, override ? { ...official, ...override, isDemo: false } : official);
      }
      for (const [id, prod] of firestoreById.entries()) {
        if (!mergedMap.has(id)) {
          mergedMap.set(id, prod);
        }
      }

      const products = await Promise.all(
        Array.from(mergedMap.values()).map(async (prod) => {
          const manifest = await getProductFileManifest(prod.id);
          return {
            ...prod,
            hasFile: Boolean(manifest) || Boolean(prod.hasFile),
          };
        })
      );
      products.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      res.json({ products });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/products', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const parsed = productCreateSchema.parse(req.body);
      const now = new Date().toISOString();
      const id = `prod-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const slug = parsed.slug || `${slugifyText(parsed.name)}-${crypto.randomBytes(2).toString('hex')}`;

      const product: Product = {
        id,
        name: parsed.name,
        slug,
        description: parsed.description,
        descriptionEn: parsed.descriptionEn || '',
        author: parsed.author || 'Indro Dt. Karyanto, S.H., M.Pd.',
        isbn: parsed.isbn || '',
        asin: parsed.asin || '',
        inLanguage: parsed.inLanguage || 'id',
        ...(parsed.pageCount !== undefined ? { pageCount: parsed.pageCount } : {}),
        trimSize: parsed.trimSize || '',
        durationLabel: parsed.durationLabel || '',
        fulfillmentType: parsed.fulfillmentType || 'direct_download',
        category: parsed.category,
        price: parsed.price,
        ...(parsed.priceUsd !== undefined ? { priceUsd: parsed.priceUsd } : {}),
        ...(parsed.kindlePriceUsd !== undefined ? { kindlePriceUsd: parsed.kindlePriceUsd } : {}),
        amazonUrl: parsed.amazonUrl || '',
        luluUrl: parsed.luluUrl || '',
        globalBuyUrl: parsed.globalBuyUrl || '',
        sampleExcerpt: parsed.sampleExcerpt || '',
        sampleExcerptEn: parsed.sampleExcerptEn || '',
        sampleAudioUrl: parsed.sampleAudioUrl || '',
        coverStyle: parsed.coverStyle || '',
        format: parsed.format,
        sizeBytes: 0,
        thumbnailUrl: parsed.thumbnailUrl || '',
        hasFile: false,
        active: parsed.active,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };

      await fsCreateDoc('products', id, product as unknown as Record<string, unknown>, user.idToken);
      await writeAdminLog(
        user.email,
        user.idToken,
        'CREATE_PRODUCT',
        'product',
        id,
        `Menambahkan produk "${product.name}" (Rp ${product.price.toLocaleString('id-ID')})`
      );

      res.status(201).json({ product });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/admin/products/:productId', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const productId = sanitizeIdSegment(String(req.params.productId || ''));
      const parsed = productUpdateSchema.parse(req.body);

      const existing = await fsGetDoc<Product>('products', productId, user.idToken).catch(() => null);
      const officialSeed = OFFICIAL_CATALOG_PRODUCTS.find((p) => p.id === productId);

      if (!existing?.data && !officialSeed) {
        res.status(404).json({ error: 'Produk tidak ditemukan.' });
        return;
      }

      let savedProduct: Product;
      if (!existing?.data && officialSeed) {
        const materialized: Product = {
          ...officialSeed,
          ...parsed,
          isDemo: false,
          updatedAt: new Date().toISOString(),
        };
        const created = await fsCreateDoc<Product>(
          'products',
          productId,
          materialized,
          user.idToken
        );
        savedProduct = created.data;
      } else {
        const patchData: Partial<Product> = {
          ...parsed,
          updatedAt: new Date().toISOString(),
        };
        const updated = await fsPatchDoc<Product>('products', productId, patchData, user.idToken, {
          expectedUpdateTime: existing!.updateTime,
        });
        savedProduct = updated.data;
      }

      await writeAdminLog(
        user.email,
        user.idToken,
        'UPDATE_PRODUCT',
        'product',
        productId,
        `Memperbarui produk "${savedProduct.name}" (aktif: ${savedProduct.active ? 'ya' : 'tidak'}, harga: Rp ${savedProduct.price.toLocaleString('id-ID')})`
      );

      res.json({ product: savedProduct });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/admin/products/:productId', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const productId = sanitizeIdSegment(String(req.params.productId || ''));
      const existing = await fsGetDoc<Product>('products', productId, user.idToken);
      if (!existing?.data) {
        res.status(404).json({ error: 'Produk tidak ditemukan.' });
        return;
      }

      await fsDeleteDoc('products', productId, user.idToken);
      await deleteProductFile(productId);
      await writeAdminLog(
        user.email,
        user.idToken,
        'DELETE_PRODUCT',
        'product',
        productId,
        `Menghapus produk "${existing.data.name}" beserta berkas privatnya`
      );

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/admin/products/:productId/file',
    requireAdmin,
    uploadLimiter,
    productFileUpload.single('file'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = req.user!;
        const productId = sanitizeIdSegment(String(req.params.productId || ''));
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Berkas produk wajib dilampirkan.' });
          return;
        }

        const existing = await fsGetDoc<Product>('products', productId, user.idToken).catch(() => null);
        const officialSeed = OFFICIAL_CATALOG_PRODUCTS.find((p) => p.id === productId);
        if (!existing?.data && !officialSeed) {
          res.status(404).json({ error: 'Produk tidak ditemukan.' });
          return;
        }

        const targetBase = existing?.data || officialSeed!;
        if (targetBase.fulfillmentType === 'amazon_kdp') {
          res.status(400).json({
            error:
              'Buku Amazon KDP Select tidak diperbolehkan menyimpan berkas unduhan eBook langsung di luar Amazon.com.',
          });
          return;
        }

        const manifest = await saveProductFile(productId, file);
        let updatedProduct: Product;
        if (!existing?.data && officialSeed) {
          const materialized: Product = {
            ...officialSeed,
            sizeBytes: manifest.sizeBytes,
            hasFile: true,
            isDemo: false,
            updatedAt: new Date().toISOString(),
          };
          const created = await fsCreateDoc<Product>(
            'products',
            productId,
            materialized,
            user.idToken
          );
          updatedProduct = created.data;
        } else {
          const updated = await fsPatchDoc<Product>(
            'products',
            productId,
            {
              sizeBytes: manifest.sizeBytes,
              hasFile: true,
              updatedAt: new Date().toISOString(),
            },
            user.idToken
          );
          updatedProduct = updated.data;
        }

        await writeAdminLog(
          user.email,
          user.idToken,
          'UPLOAD_PRODUCT_FILE',
          'product',
          productId,
          `Mengunggah berkas privat (${manifest.extension}, ${manifest.sizeBytes} byte, driver: ${manifest.storageDriver}) untuk "${targetBase.name}"`
        );

        res.json({
          product: updatedProduct,
          fileInfo: {
            extension: manifest.extension,
            sizeBytes: manifest.sizeBytes,
            storageDriver: manifest.storageDriver,
            uploadedAt: manifest.uploadedAt,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/admin/uploads/audio-sample',
    requireAdmin,
    uploadLimiter,
    audioSampleUpload.single('audio'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Berkas sampel audio wajib dilampirkan.' });
          return;
        }
        const saved = await savePublicSampleAudio(file);
        res.status(201).json({
          url: saved.publicUrl,
          sizeBytes: saved.sizeBytes,
          mimeType: saved.mimeType,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/admin/uploads/public-image',
    requireAdmin,
    uploadLimiter,
    publicImageUpload.single('image'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Berkas gambar wajib dilampirkan.' });
          return;
        }
        const kind =
          req.query.kind === 'qris'
            ? 'qris'
            : req.query.kind === 'poster'
            ? 'poster'
            : 'thumb';
        const saved = await savePublicAssetImage(kind, file);
        res.status(201).json({ url: saved.publicUrl });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/admin/uploads/promo-video',
    requireAdmin,
    uploadLimiter,
    promoVideoUpload.single('video'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = req.user!;
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'Berkas video iklan wajib dilampirkan.' });
          return;
        }
        const saved = await savePublicPromoVideo(file);
        await writeAdminLog(
          user.email,
          user.idToken,
          'UPLOAD_PROMO_VIDEO',
          'settings',
          'store',
          `Mengunggah video iklan halaman utama (${saved.videoFilename}, ${(saved.sizeBytes / (1024 * 1024)).toFixed(2)} MB)`
        ).catch(() => {});

        res.status(201).json({
          url: saved.publicUrl,
          sizeBytes: saved.sizeBytes,
          mimeType: saved.mimeType,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Admin Categories CRUD
  router.get('/admin/categories', requireAdmin, async (_req, res, next) => {
    try {
      const categories = await loadCategories();
      res.json({ categories });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/categories', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const parsed = categoryCreateSchema.parse(req.body);
      const slug = slugifyText(parsed.name).slice(0, 60);
      const id = `cat-${slug}-${crypto.randomBytes(2).toString('hex')}`;
      const category: Category = {
        id,
        name: parsed.name,
        slug,
        sortOrder: parsed.sortOrder,
        createdAt: new Date().toISOString(),
      };

      await fsCreateDoc('categories', id, category as unknown as Record<string, unknown>, user.idToken);
      await writeAdminLog(
        user.email,
        user.idToken,
        'CREATE_CATEGORY',
        'category',
        id,
        `Menambahkan kategori "${category.name}"`
      );
      res.status(201).json({ category });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/admin/categories/:categoryId', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const categoryId = sanitizeIdSegment(String(req.params.categoryId || ''));
      await fsDeleteDoc('categories', categoryId, user.idToken);
      await writeAdminLog(
        user.email,
        user.idToken,
        'DELETE_CATEGORY',
        'category',
        categoryId,
        `Menghapus kategori ID ${categoryId}`
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Admin Orders List + Verify
  router.get('/admin/orders', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const search = String(req.query.q || '').trim().toLowerCase();
      const status = String(req.query.status || '').trim();
      const dateFrom = String(req.query.dateFrom || '').trim();
      const dateTo = String(req.query.dateTo || '').trim();

      const docs = await fsListCollection<Order>('orders', user.idToken);
      let orders = docs
        .map((d) => {
          const order = { ...d.data };
          if (order.paymentProofPath) {
            order.paymentProofPreviewUrl = generatePaymentProofSignedUrl(
              user.uid,
              order.id,
              order.paymentProofPath
            );
          }
          return order;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      if (status && status !== 'all') {
        orders = orders.filter((o) => o.status === status);
      }
      if (search) {
        orders = orders.filter(
          (o) =>
            o.orderCode.toLowerCase().includes(search) ||
            o.buyerName.toLowerCase().includes(search) ||
            o.buyerEmail.toLowerCase().includes(search) ||
            o.buyerPhone.toLowerCase().includes(search) ||
            o.items.some((i) => i.name.toLowerCase().includes(search))
        );
      }
      if (dateFrom) {
        const fromMs = new Date(`${dateFrom}T00:00:00.000Z`).getTime();
        if (!Number.isNaN(fromMs)) {
          orders = orders.filter((o) => new Date(o.createdAt).getTime() >= fromMs);
        }
      }
      if (dateTo) {
        const toMs = new Date(`${dateTo}T23:59:59.999Z`).getTime();
        if (!Number.isNaN(toMs)) {
          orders = orders.filter((o) => new Date(o.createdAt).getTime() <= toMs);
        }
      }

      res.json({ orders });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/admin/orders/:orderId/verify',
    requireAdmin,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = req.user!;
        const orderId = sanitizeIdSegment(String(req.params.orderId || ''));
        const parsed = verifyOrderSchema.parse(req.body);

        const orderDoc = await fsGetDoc<Order>('orders', orderId, user.idToken);
        if (!orderDoc?.data) {
          res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
          return;
        }

        const current = orderDoc.data;

        // Cegah pemrosesan ganda pada status terminal
        if (current.status === 'approved' || current.status === 'expired') {
          res.status(409).json({
            error: `Pesanan ${current.orderCode} sudah berstatus "${current.status}" dan tidak dapat diproses ulang.`,
          });
          return;
        }

        if (parsed.action === 'approve') {
          if (current.status !== 'awaiting_verification') {
            res.status(409).json({
              error: 'Hanya pesanan yang sudah mengunggah bukti transfer (awaiting_verification) yang dapat disetujui.',
            });
            return;
          }
          if (!parsed.confirmedFundsReceived) {
            res.status(400).json({
              error:
                'Konfirmasi wajib dicentang: pastikan Anda telah memeriksa mutasi rekening dan dana benar-benar masuk.',
            });
            return;
          }
        }

        if (parsed.action === 'reject') {
          if (current.status !== 'awaiting_verification') {
            res.status(409).json({
              error: 'Hanya pesanan berstatus menunggu verifikasi yang dapat ditolak.',
            });
            return;
          }
          if (!parsed.adminNote || parsed.adminNote.trim().length < 5) {
            res.status(400).json({
              error: 'Alasan penolakan wajib diisi minimal 5 karakter agar pembeli dapat memperbaikinya.',
            });
            return;
          }
        }

        const nextStatus =
          parsed.action === 'approve'
            ? 'approved'
            : parsed.action === 'reject'
            ? 'rejected'
            : 'expired';

        const now = new Date().toISOString();
        const logId = `alog-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
        const adminLog: AdminLog = {
          id: logId,
          adminEmail: user.email,
          action:
            parsed.action === 'approve'
              ? 'APPROVE_PAYMENT'
              : parsed.action === 'reject'
              ? 'REJECT_PAYMENT'
              : 'EXPIRE_ORDER',
          targetType: 'order',
          targetId: orderId,
          detail: `Pesanan ${current.orderCode} (${current.buyerEmail}, Rp ${current.totalAmount.toLocaleString(
            'id-ID'
          )}) diubah menjadi ${nextStatus}. Catatan: ${parsed.adminNote || '-'}`,
          createdAt: now,
        };

        // Transaksi atomik Firestore dengan optimistic concurrency check (expectedUpdateTime)
        await fsCommitAtomic(
          [
            {
              type: 'patch',
              collection: 'orders',
              docId: orderId,
              data: {
                status: nextStatus,
                adminNote: parsed.adminNote || '',
                verifiedAt: now,
                verifiedBy: user.email,
              },
              expectedUpdateTime: orderDoc.updateTime,
            },
            {
              type: 'create',
              collection: 'adminLogs',
              docId: logId,
              data: adminLog as unknown as Record<string, unknown>,
            },
          ],
          user.idToken
        );

        const refreshed = await fsGetDoc<Order>('orders', orderId, user.idToken);
        res.json({
          message:
            nextStatus === 'approved'
              ? `Pembayaran pesanan ${current.orderCode} telah disetujui. Akses unduhan kini terbuka.`
              : nextStatus === 'rejected'
              ? `Pembayaran pesanan ${current.orderCode} ditolak. Akses unduhan tetap terkunci.`
              : `Pesanan ${current.orderCode} ditandai kedaluwarsa.`,
          order: refreshed?.data || { ...current, status: nextStatus, adminNote: parsed.adminNote, verifiedAt: now },
        });
      } catch (err) {
        if (err instanceof FirestoreRestError && (err.status === 400 || err.status === 409 || err.status === 412)) {
          res.status(409).json({
            error: 'Pesanan baru saja diperbarui oleh sesi lain. Muat ulang data sebelum melanjutkan.',
          });
          return;
        }
        next(err);
      }
    }
  );

  // Admin Settings & Environment Status (tanpa membocorkan rahasia)
  router.get('/admin/settings', requireAdmin, async (_req, res, next) => {
    try {
      const settings = await loadPublicStoreSettings();
      res.json({
        settings,
        environmentStatus: {
          firebaseProjectConfigured: Boolean(serverConfig.firebaseProjectId),
          gcsBucketConfigured: Boolean(serverConfig.gcsBucketName),
          storageMode: serverConfig.gcsBucketName
            ? 'Google Cloud Storage Privat (dengan cadangan privat server)'
            : 'Penyimpanan Privat Server Lokal (set GOOGLE_CLOUD_STORAGE_BUCKET untuk GCS)',
          adminEmailCount: getAdminEmailAllowlist().length,
          signedUrlMaxSeconds: Math.floor(serverConfig.signedUrlTtlMs / 1000),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.put('/admin/settings', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const parsed = settingsUpdateSchema.parse(req.body);
      const updatedSettings: StoreSettings = {
        ...parsed,
        updatedAt: new Date().toISOString(),
      };

      const existing = await fsGetDoc<StoreSettings>('settings', 'store', user.idToken).catch(() => null);
      if (existing) {
        await fsPatchDoc<StoreSettings>(
          'settings',
          'store',
          updatedSettings,
          user.idToken
        );
      } else {
        await fsCreateDoc(
          'settings',
          'store',
          updatedSettings as unknown as Record<string, unknown>,
          user.idToken
        );
      }

      await writeAdminLog(
        user.email,
        user.idToken,
        'UPDATE_SETTINGS',
        'settings',
        'store',
        `Memperbarui pengaturan toko "${updatedSettings.storeName}" (${updatedSettings.bankAccounts.length} rekening bank)`
      );

      res.json({ settings: updatedSettings });
    } catch (err) {
      next(err);
    }
  });

  router.get('/admin/logs', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const docs = await fsListCollection<AdminLog>('adminLogs', user.idToken);
      const logs = docs.map((d) => d.data).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      res.json({ logs });
    } catch (err) {
      next(err);
    }
  });

  // Admin Newsletter Management & Campaign Dispatch
  router.get('/admin/newsletter', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const [subDocs, campaignDocs] = await Promise.all([
        fsListCollection<NewsletterSubscriber>('newsletterSubscribers', user.idToken).catch(() => []),
        fsListCollection<NewsletterCampaign>('newsletterCampaigns', user.idToken).catch(() => []),
      ]);

      const subscribers = subDocs
        .map((d) => d.data)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const campaigns = campaignDocs
        .map((d) => d.data)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const emailProviderConfigured = Boolean(
        process.env.RESEND_API_KEY?.trim() && process.env.NEWSLETTER_FROM_EMAIL?.trim()
      );

      res.json({ subscribers, campaigns, emailProviderConfigured });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/admin/newsletter/subscribers/:subscriberId',
    requireAdmin,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = req.user!;
        const subscriberId = sanitizeIdSegment(String(req.params.subscriberId || ''));
        const parsed = newsletterSubscriberUpdateSchema.parse(req.body);

        const existing = await fsGetDoc<NewsletterSubscriber>(
          'newsletterSubscribers',
          subscriberId,
          user.idToken
        );
        if (!existing?.data) {
          res.status(404).json({ error: 'Pelanggan newsletter tidak ditemukan.' });
          return;
        }

        const updated = await fsPatchDoc<NewsletterSubscriber>(
          'newsletterSubscribers',
          subscriberId,
          { status: parsed.status },
          user.idToken,
          { expectedUpdateTime: existing.updateTime }
        );

        await writeAdminLog(
          user.email,
          user.idToken,
          'UPDATE_NEWSLETTER_SUBSCRIBER',
          'newsletter',
          subscriberId,
          `Mengubah status langganan ${existing.data.email} menjadi ${parsed.status}`
        );

        res.json({ subscriber: updated.data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/admin/newsletter/subscribers/:subscriberId',
    requireAdmin,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const user = req.user!;
        const subscriberId = sanitizeIdSegment(String(req.params.subscriberId || ''));
        const existing = await fsGetDoc<NewsletterSubscriber>(
          'newsletterSubscribers',
          subscriberId,
          user.idToken
        );
        if (!existing?.data) {
          res.status(404).json({ error: 'Pelanggan newsletter tidak ditemukan.' });
          return;
        }

        await fsDeleteDoc('newsletterSubscribers', subscriberId, user.idToken);
        await writeAdminLog(
          user.email,
          user.idToken,
          'DELETE_NEWSLETTER_SUBSCRIBER',
          'newsletter',
          subscriberId,
          `Menghapus pelanggan newsletter ${existing.data.email}`
        );

        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/admin/newsletter/send', requireAdmin, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.user!;
      const parsed = newsletterCampaignSendSchema.parse(req.body);
      const subDocs = await fsListCollection<NewsletterSubscriber>(
        'newsletterSubscribers',
        user.idToken
      ).catch(() => []);

      const activeSubscribers = subDocs
        .map((d) => d.data)
        .filter((s) => s.status === 'active');

      if (activeSubscribers.length === 0) {
        res.status(400).json({
          error: 'Belum ada pelanggan newsletter berstatus aktif untuk menerima kampanye ini.',
        });
        return;
      }

      const activeRecipientEmails = activeSubscribers.map((s) => s.email);
      const resendKey = process.env.RESEND_API_KEY?.trim() || '';
      const fromEmail = process.env.NEWSLETTER_FROM_EMAIL?.trim() || '';
      const emailProviderConfigured = Boolean(resendKey && fromEmail);

      let sentCount = 0;
      let failedCount = 0;
      let deliveryMode: 'resend_api' | 'manual_draft' = 'manual_draft';

      if (emailProviderConfigured) {
        deliveryMode = 'resend_api';
        const batchSize = 50;
        for (let i = 0; i < activeRecipientEmails.length; i += batchSize) {
          const chunk = activeRecipientEmails.slice(i, i + batchSize);
          try {
            const resendResp = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${resendKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: fromEmail,
                to: [fromEmail],
                bcc: chunk,
                subject: parsed.subject,
                text: parsed.body,
              }),
            });
            if (resendResp.ok) {
              sentCount += chunk.length;
            } else {
              failedCount += chunk.length;
            }
          } catch {
            failedCount += chunk.length;
          }
        }
      }

      const campaignId = `ncamp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const campaignRecord: NewsletterCampaign = {
        id: campaignId,
        subject: parsed.subject,
        body: parsed.body,
        recipientCount: activeRecipientEmails.length,
        deliveryMode,
        sentBy: user.email,
        createdAt: new Date().toISOString(),
      };

      await fsCreateDoc(
        'newsletterCampaigns',
        campaignId,
        campaignRecord as unknown as Record<string, unknown>,
        user.idToken
      );

      await writeAdminLog(
        user.email,
        user.idToken,
        'SEND_NEWSLETTER_CAMPAIGN',
        'newsletter',
        campaignId,
        deliveryMode === 'resend_api'
          ? `Mengirim kampanye "${parsed.subject}" via Resend API (${sentCount}/${activeRecipientEmails.length} terkirim)`
          : `Mencatat draf kampanye "${parsed.subject}" untuk ${activeRecipientEmails.length} pelanggan aktif (siap kirim manual BCC)`
      );

      const responseMessage =
        deliveryMode === 'resend_api'
          ? failedCount === 0
            ? `Kampanye berhasil dikirim otomatis ke ${sentCount} pelanggan aktif.`
            : `Kampanye diproses: ${sentCount} terkirim, ${failedCount} gagal. Periksa konfigurasi Resend Anda.`
          : `Kampanye dicatat untuk ${activeRecipientEmails.length} pelanggan aktif. Klik tombol Buka Draf Email (BCC) atau salin alamat email untuk mengirim lewat aplikasi email Anda, atau atur RESEND_API_KEY di server untuk pengiriman otomatis.`;

      res.status(201).json({
        campaign: { ...campaignRecord, sentCount, failedCount },
        message: responseMessage,
        activeRecipientEmails,
        emailProviderConfigured,
      });
    } catch (err) {
      next(err);
    }
  });

  // ==================== API ERROR HANDLER ====================

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: err.issues[0]?.message || 'Data masukan tidak valid.',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Ukuran berkas melebihi batas maksimal yang diizinkan.' });
        return;
      }
      res.status(400).json({ error: `Gagal mengunggah berkas: ${err.message}` });
      return;
    }

    if (err instanceof FirestoreRestError) {
      if (err.status === 403) {
        res.status(403).json({
          error: 'Akses ditolak oleh aturan keamanan database.',
        });
        return;
      }
      res.status(err.status >= 400 && err.status < 500 ? err.status : 500).json({
        error: 'Operasi database gagal diproses. Silakan coba lagi.',
      });
      return;
    }

    if (
      err instanceof FaqServiceError ||
      err instanceof AiSearchServiceError ||
      err instanceof GeminiIntelligenceError
    ) {
      res.status(err.status).json({ error: err.message });
      return;
    }

    if (err instanceof Error) {
      const isValidationLike =
        err.message.includes('tidak diizinkan') ||
        err.message.includes('melebihi batas') ||
        err.message.includes('kosong') ||
        err.message.includes('tidak valid') ||
        err.message.includes('tidak cocok') ||
        err.message.includes('tidak sesuai') ||
        err.message.includes('tidak sah');

      res.status(isValidationLike ? 400 : 500).json({
        error: isValidationLike ? err.message : 'Terjadi kesalahan internal pada server.',
      });
      return;
    }

    res.status(500).json({ error: 'Terjadi kesalahan yang tidak terduga.' });
  });

  return router;
}
