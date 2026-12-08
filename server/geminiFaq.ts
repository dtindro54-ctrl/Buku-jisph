import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Category, Product, StoreSettings } from '../src/types/marketplace.ts';
import { formatIDR } from '../src/types/marketplace.ts';

export interface FaqAnswerResult {
  answer: string;
  policyTopic: string;
  relatedQuestions: string[];
  storeName: string;
  answeredAt: string;
}

export class FaqServiceError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'FaqServiceError';
    this.status = status;
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new FaqServiceError(
      'Layanan jawaban otomatis Gemini belum tersedia karena GEMINI_API_KEY belum terpasang di server.',
      503
    );
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }

  return cachedClient;
}

function buildStorePolicySystemInstruction(context: {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
}): string {
  const { settings, categories, products } = context;
  const storeName = settings.storeName || 'Bina Mandiri Press';

  const bankSummary =
    settings.bankAccounts.length > 0
      ? settings.bankAccounts.map((b) => b.bankName).join(', ')
      : 'Transfer bank resmi yang tercantum di halaman Checkout saat pemesanan dibuat';

  const qrisInfo = settings.qrisImage
    ? 'Tersedia pembayaran via QRIS resmi toko di halaman Checkout.'
    : 'Pembayaran utama melalui transfer rekening bank resmi toko di halaman Checkout.';

  const whatsappInfo = settings.contactWhatsApp
    ? `Kontak WhatsApp resmi penerbit: ${settings.contactWhatsApp} dan email resmi support@binamandiri.my.id.`
    : 'Kontak resmi penerbit: email support@binamandiri.my.id dan halaman Status Pesanan.';

  const categoryList =
    categories.length > 0
      ? categories.map((c) => c.name).join(', ')
      : 'Novel Inggris, Novel Indonesia, Audiobook MP3, Dokumen & E-Book';

  const formats = Array.from(
    new Set(
      products
        .map((p) => p.format?.trim().toUpperCase())
        .filter((f): f is string => Boolean(f))
    )
  ).slice(0, 12);

  const prices = products.map((p) => p.price).filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length > 0 ? formatIDR(Math.min(...prices)) : null;
  const maxPrice = prices.length > 0 ? formatIDR(Math.max(...prices)) : null;
  const priceRangeText =
    minPrice && maxPrice
      ? minPrice === maxPrice
        ? minPrice
        : `${minPrice} hingga ${maxPrice}`
      : 'Bervariasi dalam Rupiah (IDR) dan USD';

  return [
    `Anda adalah asisten informasi pembaca resmi untuk penerbit buku & literasi digital "${storeName}" (https://binamandiri.my.id).`,
    'Tugas Anda adalah menjawab pertanyaan umum pelanggan (dalam Bahasa Indonesia atau Inggris sesuai bahasa pertanyaan) secara ramah, akurat, ringkas, dan sepenuhnya selaras dengan kebijakan penerbit di bawah ini.',
    '',
    '=== KEBIJAKAN RESMI PENERBIT BINA MANDIRI PRESS ===',
    `1. Identitas Penerbit: ${storeName} (https://binamandiri.my.id), menerbitkan buku ber-ISBN karya Indro Dt. Karyanto, S.H., M.Pd. (ORCID: https://orcid.org/0009-0006-2594-5336). PENTING: Kami adalah penerbit katalog karya resmi dan TIDAK menjual jasa pengurusan ISBN.`,
    `2. Kategori Produk Tersedia (${categories.length} kategori): ${categoryList}.`,
    `3. Katalog Saat Ini: ${products.length} karya resmi; format meliputi ${formats.length > 0 ? formats.join(', ') : 'Paperback, Kindle, PDF, ZIP MP3'}; kisaran harga lokal ${priceRangeText}.`,
    '4. Buku Amazon KDP Select (Five Working Days & The Honorary Teacher at the End of the Bridge): Diterbitkan eksklusif melalui Amazon.com (Paperback & Kindle). Sesuai aturan eksklusivitas KDP Select, file eBook TIDAK diunduh langsung di situs ini; pembelian diarahkan ke Amazon.com.',
    `5. Produk Unduhan Langsung (eBook Lokal & Audiobook MP3): Pembaca Indonesia membayar dalam IDR melalui ${bankSummary} (${qrisInfo}) dengan verifikasi manual admin dan tautan unduhan privat sementara (berlaku 2 menit, dapat dibuat ulang kapan saja di Pustaka Unduhan). Pembaca global dalam mode EN dapat menggunakan tombol Buy Worldwide (USD) atau menghubungi support@binamandiri.my.id.`,
    `6. Instruksi Pembayaran Resmi: ${settings.paymentInstructions}`,
    '7. Bukti Pembayaran Lokal: Unggah bukti transfer format JPG, PNG, WEBP, atau PDF maksimal 5 MB. Kode pesanan unik berformat PUD-YYYYMMDD-XXXXXX.',
    `8. Bantuan & Kontak: ${whatsappInfo}`,
    '',
    '=== ATURAN JAWABAN ===',
    '- Jawab dalam bahasa yang sama dengan penanya (Bahasa Indonesia atau English), ringkas (2–4 kalimat), jelas, dan sopan.',
    '- Jangan mengarang kebijakan, diskon fiktif, atau menawarkan jasa pengurusan ISBN.',
    '- Sertakan 2 saran pertanyaan lanjutan singkat yang relevan.',
  ].join('\n');
}

function classifyGeminiError(err: unknown): FaqServiceError {
  const status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
  const message = err instanceof Error ? err.message : String(err || '');
  const upper = message.toUpperCase();

  if (status === 403 || upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID')) {
    return new FaqServiceError(
      'Kunci API Gemini belum valid atau tidak memiliki izin. Silakan periksa konfigurasi API key di panel Settings > Secrets.',
      502
    );
  }
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return new FaqServiceError(
      'Batas permintaan layanan Gemini sementara tercapai. Silakan coba beberapa saat lagi atau baca daftar FAQ di samping.',
      429
    );
  }
  if (status === 404 || upper.includes('NOT_FOUND')) {
    return new FaqServiceError(
      'Model layanan FAQ Gemini tidak ditemukan. Silakan hubungi administrator toko.',
      502
    );
  }
  return new FaqServiceError(
    'Layanan jawaban otomatis sedang sibuk. Silakan coba lagi beberapa saat lagi.',
    502
  );
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function answerStoreFaqWithGemini(params: {
  question: string;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
}): Promise<FaqAnswerResult> {
  const ai = getGeminiClient();
  const systemInstruction = buildStorePolicySystemInstruction(params);

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Pertanyaan pelanggan: ${params.question}`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description:
                  'Jawaban ringkas, ramah, dan akurat dalam Bahasa Indonesia (2-4 kalimat) sesuai kebijakan toko.',
              },
              policyTopic: {
                type: Type.STRING,
                description:
                  'Kategori topik kebijakan singkat (contoh: Pembayaran & Verifikasi, Unduhan & Keamanan, Akun & Pesanan, Produk & Format, Bantuan Toko).',
              },
              relatedQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Maksimal 2 pertanyaan lanjutan singkat yang relevan.',
              },
            },
            required: ['answer', 'policyTopic', 'relatedQuestions'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Respons Gemini kosong.');
      }

      const parsed = JSON.parse(rawText) as {
        answer?: unknown;
        policyTopic?: unknown;
        relatedQuestions?: unknown;
      };

      const answer = typeof parsed.answer === 'string' ? parsed.answer.trim() : '';
      if (!answer) {
        throw new Error('Jawaban Gemini tidak valid.');
      }

      const policyTopic =
        typeof parsed.policyTopic === 'string' && parsed.policyTopic.trim()
          ? parsed.policyTopic.trim().slice(0, 60)
          : 'Kebijakan Toko';

      const relatedQuestions = Array.isArray(parsed.relatedQuestions)
        ? parsed.relatedQuestions
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 4)
            .map((item) => item.trim().slice(0, 120))
            .slice(0, 2)
        : [];

      return {
        answer,
        policyTopic,
        relatedQuestions,
        storeName: params.settings.storeName || 'Bina Mandiri Press',
        answeredAt: new Date().toISOString(),
      };
    } catch (err) {
      lastError = err;
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const isRetryable = status >= 500 || status === 408;
      if (attempt === 0 && isRetryable) {
        await sleep(600);
        continue;
      }
      break;
    }
  }

  throw classifyGeminiError(lastError);
}
