import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Category, Product } from '../src/types/marketplace.ts';
import { formatIDR } from '../src/types/marketplace.ts';

export interface AiSearchMatch {
  productId: string;
  relevanceScore: number;
  reason: string;
}

export interface AiCatalogSearchResult {
  query: string;
  intentSummary: string;
  suggestedCategory: string;
  detectedTopics: string[];
  matches: AiSearchMatch[];
}

export class AiSearchServiceError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AiSearchServiceError';
    this.status = status;
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new AiSearchServiceError(
      'Pencarian cerdas AI belum tersedia karena GEMINI_API_KEY belum terpasang di server.',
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

function classifyGeminiSearchError(err: unknown): AiSearchServiceError {
  const status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
  const message = err instanceof Error ? err.message : String(err || '');
  const upper = message.toUpperCase();

  if (status === 403 || upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID')) {
    return new AiSearchServiceError(
      'Kunci API Gemini tidak valid atau tidak memiliki izin. Periksa konfigurasi di Settings > Secrets.',
      502
    );
  }
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return new AiSearchServiceError(
      'Batas permintaan pencarian AI sementara tercapai. Silakan coba lagi sebentar lagi atau gunakan pencarian kata kunci.',
      429
    );
  }
  if (status === 404 || upper.includes('NOT_FOUND')) {
    return new AiSearchServiceError(
      'Model pencarian AI tidak ditemukan. Silakan hubungi administrator.',
      502
    );
  }
  return new AiSearchServiceError(
    'Layanan pencarian cerdas sedang sibuk. Silakan coba beberapa saat lagi.',
    502
  );
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function semanticSearchCatalogWithGemini(params: {
  query: string;
  products: Product[];
  categories: Category[];
}): Promise<AiCatalogSearchResult> {
  const { query, products, categories } = params;

  if (products.length === 0) {
    return {
      query,
      intentSummary: 'Belum ada produk aktif di katalog saat ini.',
      suggestedCategory: '',
      detectedTopics: [],
      matches: [],
    };
  }

  const ai = getGeminiClient();

  const validProductIds = new Set(products.map((p) => p.id));
  const categoryNames = categories.map((c) => c.name);

  const catalogPayload = products.slice(0, 80).map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    format: p.format,
    price: p.price,
    priceFormatted: formatIDR(p.price),
    description: p.description.slice(0, 320),
  }));

  const systemInstruction = [
    'Anda adalah mesin pencari semantik (natural language search) untuk marketplace berkas digital & buku berbahasa Indonesia.',
    'Tugas Anda adalah memahami maksud pencarian pengguna (termasuk topik, masalah yang ingin diselesaikan, profesi/audiens, sinonim, format file, atau kisaran anggaran), lalu mencocokkannya dengan produk yang paling relevan dari daftar katalog yang diberikan.',
    '',
    'ATURAN KETAT:',
    '1. Hanya pilih productId yang BENAR-BENAR ADA dalam JSON katalog yang diberikan. Jangan pernah mengarang ID produk.',
    '2. Cocokkan secara semantik berdasarkan judul, deskripsi, topik, kategori, format, dan kebutuhan tersirat (misalnya: "mengatur kas usaha" cocok dengan template keuangan/akuntansi; "jualan online" cocok dengan buku/panduan marketing; "desain presentasi" cocok dengan aset media/slide).',
    '3. Jika pengguna menyebut batas anggaran/harga (misal "di bawah 150 ribu" atau "murah"), prioritaskan produk yang sesuai harga tersebut.',
    '4. Berikan skor relevansi (1-100) yang jujur. Sertakan hanya produk dengan relevansi >= 45. Jika benar-benar tidak ada produk yang relevan, kembalikan array matches kosong [].',
    '5. Tulis intentSummary (1 kalimat ringkas) dan reason (1 kalimat singkat per produk) dalam Bahasa Indonesia yang alami dan jelas.',
    `6. Kategori katalog yang tersedia: ${categoryNames.join(', ') || 'Semua'}. Isi suggestedCategory hanya jika salah satu kategori tersebut sangat cocok, atau kosongkan "".`,
  ].join('\n');

  const userPrompt = [
    `Kueri pencarian pengguna: "${query}"`,
    '',
    'Daftar katalog produk (JSON):',
    JSON.stringify(catalogPayload),
  ].join('\n');

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              intentSummary: {
                type: Type.STRING,
                description:
                  'Ringkasan 1 kalimat dalam Bahasa Indonesia tentang maksud pencarian pengguna.',
              },
              suggestedCategory: {
                type: Type.STRING,
                description:
                  'Nama kategori paling relevan dari daftar kategori, atau string kosong jika lintas kategori.',
              },
              detectedTopics: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 sampai 4 topik atau konsep kunci yang terdeteksi dari kueri.',
              },
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: {
                      type: Type.STRING,
                      description: 'ID produk persis seperti pada katalog JSON.',
                    },
                    relevanceScore: {
                      type: Type.INTEGER,
                      description: 'Skor relevansi semantik 1 hingga 100.',
                    },
                    reason: {
                      type: Type.STRING,
                      description:
                        'Alasan singkat (maksimal 1 kalimat) mengapa produk ini relevan dengan kebutuhan pengguna.',
                    },
                  },
                  required: ['productId', 'relevanceScore', 'reason'],
                },
              },
            },
            required: ['intentSummary', 'suggestedCategory', 'detectedTopics', 'matches'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Respons pencarian AI kosong.');
      }

      const parsed = JSON.parse(rawText) as {
        intentSummary?: unknown;
        suggestedCategory?: unknown;
        detectedTopics?: unknown;
        matches?: unknown;
      };

      const intentSummary =
        typeof parsed.intentSummary === 'string' && parsed.intentSummary.trim()
          ? parsed.intentSummary.trim().slice(0, 220)
          : `Menampilkan hasil semantik yang paling relevan untuk "${query}".`;

      const suggestedCategoryRaw =
        typeof parsed.suggestedCategory === 'string' ? parsed.suggestedCategory.trim() : '';
      const suggestedCategory =
        categoryNames.find((c) => c.toLowerCase() === suggestedCategoryRaw.toLowerCase()) || '';

      const detectedTopics = Array.isArray(parsed.detectedTopics)
        ? parsed.detectedTopics
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 1)
            .map((t) => t.trim().slice(0, 48))
            .slice(0, 4)
        : [];

      const seenIds = new Set<string>();
      const matches: AiSearchMatch[] = [];
      if (Array.isArray(parsed.matches)) {
        for (const item of parsed.matches) {
          if (!item || typeof item !== 'object') continue;
          const record = item as {
            productId?: unknown;
            relevanceScore?: unknown;
            reason?: unknown;
          };
          const productId = typeof record.productId === 'string' ? record.productId.trim() : '';
          if (!productId || !validProductIds.has(productId) || seenIds.has(productId)) {
            continue;
          }
          const scoreNum = Number(record.relevanceScore);
          const relevanceScore = Number.isFinite(scoreNum)
            ? Math.max(1, Math.min(100, Math.round(scoreNum)))
            : 60;
          if (relevanceScore < 40) continue;

          const reason =
            typeof record.reason === 'string' && record.reason.trim()
              ? record.reason.trim().slice(0, 180)
              : 'Relevan dengan topik dan deskripsi yang Anda cari.';

          seenIds.add(productId);
          matches.push({ productId, relevanceScore, reason });
        }
      }

      matches.sort((a, b) => b.relevanceScore - a.relevanceScore);

      return {
        query,
        intentSummary,
        suggestedCategory,
        detectedTopics,
        matches,
      };
    } catch (err) {
      lastError = err;
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const isRetryable = status >= 500 || status === 408;
      if (attempt === 0 && isRetryable) {
        await sleep(550);
        continue;
      }
      break;
    }
  }

  throw classifyGeminiSearchError(lastError);
}
