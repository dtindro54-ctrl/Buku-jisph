import { z } from 'zod';

const safeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_\-]+$/, 'Format ID tidak valid.');

const safeSlugSchema = z
  .string()
  .trim()
  .min(3)
  .max(180)
  .regex(/^[a-z0-9\-]+$/, 'Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.');

const safeThumbnailUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .refine((val) => {
    if (!val) return true;
    if (val.startsWith('/api/assets/public/') || val.startsWith('/src/assets/images/')) {
      return true;
    }
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL gambar tidak valid atau menggunakan protokol yang tidak aman.');

const safePromoVideoUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .refine((val) => {
    if (!val) return true;
    return /^\/api\/assets\/videos\/promo-[a-f0-9\-]{10,64}\.(mp4|webm|mov)$/.test(val);
  }, 'URL video iklan tidak valid. Unggah video melalui dashboard admin.');

export const createOrderSchema = z
  .object({
    productIds: z.array(safeIdSchema).min(1, 'Pilih minimal 1 produk.').max(20, 'Maksimal 20 produk per pesanan.'),
    buyerName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
    buyerPhone: z
      .string()
      .trim()
      .min(8, 'Nomor WhatsApp/HP minimal 8 digit.')
      .max(30)
      .regex(/^[0-9+\-\s()]+$/, 'Nomor telepon hanya boleh berisi angka dan simbol telepon standar.'),
  })
  .strict();

export const verifyOrderSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'expire']),
    adminNote: z.string().trim().max(1000).optional().default(''),
    confirmedFundsReceived: z.boolean().optional(),
  })
  .strict();

export const downloadRequestSchema = z
  .object({
    orderId: safeIdSchema,
    productId: safeIdSchema,
  })
  .strict();

const safeExternalHttpsUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Tautan eksternal harus menggunakan protokol https:// yang valid.');

const safeSampleAudioUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .refine((val) => {
    if (!val) return true;
    if (/^\/api\/assets\/audio\/sample-[a-f0-9\-]{10,64}\.(mp3|wav|m4a|ogg)$/.test(val)) {
      return true;
    }
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL sampel audio tidak valid.');

export const productCreateSchema = z
  .object({
    name: z.string().trim().min(3, 'Nama produk minimal 3 karakter.').max(200),
    slug: safeSlugSchema.optional(),
    description: z.string().trim().min(10, 'Deskripsi minimal 10 karakter.').max(4000),
    descriptionEn: z.string().trim().max(4000).optional().default(''),
    author: z.string().trim().max(160).optional().default('Indro Dt. Karyanto, S.H., M.Pd.'),
    isbn: z.string().trim().max(40).optional().default(''),
    asin: z.string().trim().max(40).optional().default(''),
    inLanguage: z.enum(['id', 'en', 'id-en']).optional().default('id'),
    pageCount: z.coerce.number().int().min(0).max(10000).optional(),
    trimSize: z.string().trim().max(40).optional().default(''),
    durationLabel: z.string().trim().max(80).optional().default(''),
    fulfillmentType: z.enum(['direct_download', 'amazon_kdp']).optional().default('direct_download'),
    category: z.string().trim().min(2).max(64),
    price: z.coerce
      .number()
      .int('Harga harus berupa bilangan bulat Rupiah.')
      .min(1000, 'Harga minimal Rp 1.000.')
      .max(500_000_000, 'Harga melebihi batas maksimum.'),
    priceUsd: z.coerce.number().min(0).max(10_000).optional(),
    kindlePriceUsd: z.coerce.number().min(0).max(10_000).optional(),
    amazonUrl: safeExternalHttpsUrlSchema.optional().default(''),
    luluUrl: safeExternalHttpsUrlSchema.optional().default(''),
    globalBuyUrl: safeExternalHttpsUrlSchema.optional().default(''),
    sampleExcerpt: z.string().trim().max(6000).optional().default(''),
    sampleExcerptEn: z.string().trim().max(6000).optional().default(''),
    sampleAudioUrl: safeSampleAudioUrlSchema.optional().default(''),
    coverStyle: z.string().trim().max(64).optional().default(''),
    format: z.string().trim().min(1).max(80).default('PDF'),
    thumbnailUrl: safeThumbnailUrlSchema.optional().default(''),
    active: z.boolean().optional().default(true),
  })
  .strict();

export const productUpdateSchema = z
  .object({
    name: z.string().trim().min(3).max(200).optional(),
    slug: safeSlugSchema.optional(),
    description: z.string().trim().min(10).max(4000).optional(),
    descriptionEn: z.string().trim().max(4000).optional(),
    author: z.string().trim().max(160).optional(),
    isbn: z.string().trim().max(40).optional(),
    asin: z.string().trim().max(40).optional(),
    inLanguage: z.enum(['id', 'en', 'id-en']).optional(),
    pageCount: z.coerce.number().int().min(0).max(10000).optional(),
    trimSize: z.string().trim().max(40).optional(),
    durationLabel: z.string().trim().max(80).optional(),
    fulfillmentType: z.enum(['direct_download', 'amazon_kdp']).optional(),
    category: z.string().trim().min(2).max(64).optional(),
    price: z.coerce.number().int().min(1000).max(500_000_000).optional(),
    priceUsd: z.coerce.number().min(0).max(10_000).optional(),
    kindlePriceUsd: z.coerce.number().min(0).max(10_000).optional(),
    amazonUrl: safeExternalHttpsUrlSchema.optional(),
    luluUrl: safeExternalHttpsUrlSchema.optional(),
    globalBuyUrl: safeExternalHttpsUrlSchema.optional(),
    sampleExcerpt: z.string().trim().max(6000).optional(),
    sampleExcerptEn: z.string().trim().max(6000).optional(),
    sampleAudioUrl: safeSampleAudioUrlSchema.optional(),
    coverStyle: z.string().trim().max(64).optional(),
    format: z.string().trim().min(1).max(80).optional(),
    thumbnailUrl: safeThumbnailUrlSchema.optional(),
    active: z.boolean().optional(),
  })
  .strict();

export const categoryCreateSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama kategori minimal 2 karakter.').max(64),
    sortOrder: z.coerce.number().int().min(0).max(1000).optional().default(10),
  })
  .strict();

export const bankAccountSchema = z
  .object({
    id: safeIdSchema,
    bankName: z.string().trim().min(2).max(80),
    accountName: z.string().trim().min(2).max(120),
    accountNumber: z
      .string()
      .trim()
      .min(4)
      .max(40)
      .regex(/^[0-9\-\s]+$/, 'Nomor rekening hanya boleh berisi angka.'),
  })
  .strict();

export const settingsUpdateSchema = z
  .object({
    storeName: z.string().trim().min(2).max(120),
    paymentInstructions: z.string().trim().max(3000),
    bankAccounts: z.array(bankAccountSchema).max(10),
    qrisImage: safeThumbnailUrlSchema.optional().default(''),
    contactWhatsApp: z
      .string()
      .trim()
      .max(30)
      .refine((v) => !v || /^[0-9+\-\s()]+$/.test(v), 'Format nomor WhatsApp tidak valid.'),
    promoVideoEnabled: z.boolean().optional().default(false),
    promoVideoUrl: safePromoVideoUrlSchema.optional().default(''),
    promoVideoPosterUrl: safeThumbnailUrlSchema.optional().default(''),
    promoVideoTitle: z.string().trim().max(140).optional().default(''),
    promoVideoSubtitle: z.string().trim().max(400).optional().default(''),
    promoVideoCtaLabel: z.string().trim().max(48).optional().default(''),
    promoVideoProductId: z
      .string()
      .trim()
      .max(128)
      .refine((v) => !v || /^[a-zA-Z0-9_\-]+$/.test(v), 'ID produk unggulan tidak valid.')
      .optional()
      .default(''),
  })
  .strict();

export const newsletterSubscribeSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(5, 'Masukkan alamat email yang valid.')
      .max(160, 'Alamat email terlalu panjang.')
      .email('Format alamat email tidak valid.'),
    name: z
      .string()
      .trim()
      .max(80, 'Nama maksimal 80 karakter.')
      .optional()
      .default(''),
    source: z
      .enum(['footer', 'catalog', 'apps'])
      .optional()
      .default('footer'),
  })
  .strict();

export const newsletterSubscriberUpdateSchema = z
  .object({
    status: z.enum(['active', 'unsubscribed']),
  })
  .strict();

export const newsletterCampaignSendSchema = z
  .object({
    subject: z
      .string()
      .trim()
      .min(3, 'Subjek email minimal 3 karakter.')
      .max(160, 'Subjek email maksimal 160 karakter.'),
    body: z
      .string()
      .trim()
      .min(10, 'Isi pesan minimal 10 karakter.')
      .max(5000, 'Isi pesan maksimal 5000 karakter.'),
  })
  .strict();

export const faqAskSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(4, 'Tuliskan pertanyaan minimal 4 karakter.')
      .max(400, 'Pertanyaan maksimal 400 karakter.'),
  })
  .strict();

export const aiCatalogSearchSchema = z
  .object({
    query: z
      .string()
      .trim()
      .min(3, 'Tuliskan deskripsi atau topik pencarian minimal 3 karakter.')
      .max(240, 'Kueri pencarian maksimal 240 karakter.'),
  })
  .strict();

export const aiAssistantChatSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(2, 'Tuliskan pesan minimal 2 karakter.')
      .max(500, 'Pesan maksimal 500 karakter.'),
    history: z
      .array(
        z
          .object({
            role: z.enum(['user', 'assistant']),
            text: z.string().trim().min(1).max(600),
          })
          .strict()
      )
      .max(8)
      .optional()
      .default([]),
  })
  .strict();

export const productAiInsightSchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(3, 'Tuliskan pertanyaan minimal 3 karakter.')
      .max(300, 'Pertanyaan maksimal 300 karakter.')
      .optional(),
  })
  .strict();

export const productAiAudioSchema = z
  .object({
    voiceName: z
      .enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'])
      .optional()
      .default('Kore'),
    extraNotes: z.string().trim().max(900).optional(),
  })
  .strict();

export function slugifyText(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 140);
  return base.length >= 3 ? base : `produk-${Date.now()}`;
}
