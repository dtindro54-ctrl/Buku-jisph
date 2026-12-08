import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Category, Product, StoreSettings } from '../src/types/marketplace.ts';
import { formatFileSize, formatIDR } from '../src/types/marketplace.ts';

export interface AssistantHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantChatResult {
  reply: string;
  recommendedProducts: Product[];
  suggestedPrompts: string[];
  storeName: string;
}

export interface ProductAiSummaryResult {
  mode: 'summary';
  targetAudience: string;
  keyHighlights: string[];
  formatGuidance: string;
  usageTip: string;
}

export interface ProductAiQuestionResult {
  mode: 'question';
  question: string;
  answer: string;
  followUpQuestions: string[];
}

export type ProductAiInsightResult = ProductAiSummaryResult | ProductAiQuestionResult;

export class GeminiIntelligenceError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GeminiIntelligenceError';
    this.status = status;
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';
let cachedTtsClient: GoogleGenAI | null = null;
let cachedTtsKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new GeminiIntelligenceError(
      'Layanan kecerdasan AI belum aktif karena GEMINI_API_KEY belum terpasang di server.',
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

function getGeminiTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new GeminiIntelligenceError(
      'Layanan audio AI belum aktif karena GEMINI_API_KEY belum terpasang di server.',
      503
    );
  }

  if (!cachedTtsClient || cachedTtsKey !== apiKey) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedTtsKey = apiKey;
  }

  return cachedTtsClient;
}

function classifyGeminiError(err: unknown): GeminiIntelligenceError {
  const status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
  const message = err instanceof Error ? err.message : String(err || '');
  const upper = message.toUpperCase();

  if (status === 403 || upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID')) {
    return new GeminiIntelligenceError(
      'Kunci API Gemini tidak valid atau belum memiliki izin. Periksa konfigurasi di Settings > Secrets.',
      502
    );
  }
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return new GeminiIntelligenceError(
      'Batas permintaan layanan AI sementara tercapai. Silakan coba beberapa saat lagi.',
      429
    );
  }
  if (status === 404 || upper.includes('NOT_FOUND')) {
    return new GeminiIntelligenceError(
      'Model layanan AI tidak ditemukan. Silakan hubungi administrator toko.',
      502
    );
  }
  return new GeminiIntelligenceError(
    'Asisten AI sedang sibuk memproses permintaan lain. Silakan coba lagi sebentar lagi.',
    502
  );
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function chatWithStoreAssistant(params: {
  message: string;
  history: AssistantHistoryTurn[];
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
}): Promise<AssistantChatResult> {
  const { message, history, settings, categories, products } = params;
  const ai = getGeminiClient();
  const storeName = settings.storeName || 'Bina Mandiri Press';

  const productMap = new Map<string, Product>();
  const catalogSummary = products.slice(0, 60).map((p) => {
    productMap.set(p.id, p);
    return {
      id: p.id,
      name: p.name,
      author: p.author || 'Indro Dt. Karyanto, S.H., M.Pd.',
      isbn: p.isbn || '',
      fulfillmentType: p.fulfillmentType || 'direct_download',
      category: p.category,
      format: p.format,
      price: p.price,
      priceIDR: formatIDR(p.price),
      priceUsd: p.priceUsd,
      size: formatFileSize(p.sizeBytes),
      description: p.description.slice(0, 260),
    };
  });

  const bankNames =
    settings.bankAccounts.length > 0
      ? settings.bankAccounts.map((b) => b.bankName).join(', ')
      : 'rekening bank resmi di halaman Checkout';

  const systemInstruction = [
    `Anda adalah Asisten Pembaca & Katalog AI resmi untuk penerbit "${storeName}" (https://binamandiri.my.id).`,
    'Tugas Anda:',
    '1. Membantu pengunjung memilih novel ber-ISBN (Indonesia & Inggris) atau paket audiobook MP3 yang paling tepat dari katalog resmi.',
    '2. Menjelaskan alur pembelian dengan akurat: buku Amazon KDP Select dibeli langsung di Amazon.com (tanpa unduhan langsung di luar Amazon), sedangkan eBook lokal & Audiobook MP3 dapat dibeli via transfer IDR/QRIS dengan verifikasi manual admin atau via Buy Worldwide (USD) / support@binamandiri.my.id.',
    `3. Informasi penerbit: "${storeName}", penulis Indro Dt. Karyanto, S.H., M.Pd. (ORCID: https://orcid.org/0009-0006-2594-5336), metode lokal ${bankNames}${settings.qrisImage ? ' & QRIS' : ''}, kategori: ${categories.map((c) => c.name).join(', ')}. Jangan pernah menawarkan jasa pengurusan/jual ISBN.`,
    '4. Hanya rekomendasikan productId yang BENAR-BENAR ADA pada JSON katalog di bawah (maksimal 3 produk paling relevan). Jika pertanyaan murni soal kebijakan/cara beli tanpa butuh rekomendasi produk, isi recommendedProductIds dengan array kosong [].',
    '5. Jawab dalam bahasa yang digunakan pengguna (Bahasa Indonesia atau English) secara ramah, ringkas (2-4 kalimat), dan jelas.',
    '',
    'Katalog Produk Aktif (JSON):',
    JSON.stringify(catalogSummary),
  ].join('\n');

  const transcriptLines = history
    .slice(-6)
    .map((turn) => `${turn.role === 'user' ? 'Pelanggan' : 'Asisten'}: ${turn.text}`);
  transcriptLines.push(`Pelanggan: ${message}`);

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: transcriptLines.join('\n'),
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Jawaban ramah, informatif, dan ringkas dalam Bahasa Indonesia (2-4 kalimat).',
              },
              recommendedProductIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Maksimal 3 ID produk persis dari katalog JSON yang paling relevan untuk direkomendasikan, atau array kosong.',
              },
              suggestedPrompts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 saran pertanyaan lanjutan singkat untuk pelanggan.',
              },
            },
            required: ['reply', 'recommendedProductIds', 'suggestedPrompts'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Respons asisten AI kosong.');
      }

      const parsed = JSON.parse(rawText) as {
        reply?: unknown;
        recommendedProductIds?: unknown;
        suggestedPrompts?: unknown;
      };

      const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
      if (!reply) {
        throw new Error('Jawaban asisten AI tidak valid.');
      }

      const recommendedProducts: Product[] = [];
      const seen = new Set<string>();
      if (Array.isArray(parsed.recommendedProductIds)) {
        for (const id of parsed.recommendedProductIds) {
          if (typeof id !== 'string') continue;
          const prod = productMap.get(id.trim());
          if (prod && !seen.has(prod.id)) {
            seen.add(prod.id);
            recommendedProducts.push(prod);
          }
          if (recommendedProducts.length >= 3) break;
        }
      }

      const suggestedPrompts = Array.isArray(parsed.suggestedPrompts)
        ? parsed.suggestedPrompts
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 3)
            .map((item) => item.trim().slice(0, 100))
            .slice(0, 2)
        : [];

      return {
        reply,
        recommendedProducts,
        suggestedPrompts,
        storeName,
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

  throw classifyGeminiError(lastError);
}

export async function analyzeProductWithGemini(params: {
  product: Product;
  question?: string;
  storeName: string;
}): Promise<ProductAiInsightResult> {
  const { product, question, storeName } = params;
  const ai = getGeminiClient();

  const productContext = [
    `Nama Toko: ${storeName}`,
    `Judul Produk: ${product.name}`,
    `Kategori: ${product.category}`,
    `Format Berkas: ${product.format}`,
    `Ukuran Berkas: ${formatFileSize(product.sizeBytes)}`,
    `Harga: ${formatIDR(product.price)}`,
    `Deskripsi Resmi: ${product.description}`,
  ].join('\n');

  const trimmedQuestion = question?.trim() || '';

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (trimmedQuestion) {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Informasi Produk:\n${productContext}\n\nPertanyaan calon pembeli: ${trimmedQuestion}`,
          config: {
            systemInstruction:
              'Anda adalah konsultan produk digital berbahasa Indonesia. Jawab pertanyaan calon pembeli secara jujur, ringkas (2-3 kalimat), dan akurat berdasarkan informasi produk yang diberikan. Jangan mengarang isi bab/halaman atau bonus yang tidak disebutkan dalam deskripsi; jika detail tidak tercantum, sampaikan secara transparan berdasarkan format dan deskripsi yang tersedia.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                answer: {
                  type: Type.STRING,
                  description: 'Jawaban ringkas dan akurat dalam Bahasa Indonesia (2-3 kalimat).',
                },
                followUpQuestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 pertanyaan lanjutan singkat terkait produk ini.',
                },
              },
              required: ['answer', 'followUpQuestions'],
            },
          },
        });

        const rawText = (response.text ?? '').trim();
        const parsed = JSON.parse(rawText) as {
          answer?: unknown;
          followUpQuestions?: unknown;
        };
        const answer = typeof parsed.answer === 'string' ? parsed.answer.trim() : '';
        if (!answer) throw new Error('Jawaban produk AI kosong.');

        const followUpQuestions = Array.isArray(parsed.followUpQuestions)
          ? parsed.followUpQuestions
              .filter((q): q is string => typeof q === 'string' && q.trim().length > 4)
              .map((q) => q.trim().slice(0, 110))
              .slice(0, 2)
          : [];

        return {
          mode: 'question',
          question: trimmedQuestion,
          answer,
          followUpQuestions,
        };
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Buat ringkasan eksekutif calon pembeli untuk produk digital berikut:\n${productContext}`,
        config: {
          systemInstruction:
            'Anda adalah kurator produk digital berbahasa Indonesia. Buat ringkasan manfaat yang ringkas, objektif, dan jujur berdasarkan metadata dan deskripsi produk tanpa melebih-lebihkan atau mengarang spesifikasi fiktif.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targetAudience: {
                type: Type.STRING,
                description: '1 kalimat singkat menjelaskan siapa yang paling cocok menggunakan produk ini.',
              },
              keyHighlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 poin manfaat atau isi utama yang ringkas berdasarkan deskripsi produk.',
              },
              formatGuidance: {
                type: Type.STRING,
                description:
                  '1 kalimat singkat mengenai perangkat atau aplikasi yang cocok untuk membuka format berkas produk ini.',
              },
              usageTip: {
                type: Type.STRING,
                description: '1 tips praktis singkat untuk memaksimalkan produk setelah diunduh.',
              },
            },
            required: ['targetAudience', 'keyHighlights', 'formatGuidance', 'usageTip'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as {
        targetAudience?: unknown;
        keyHighlights?: unknown;
        formatGuidance?: unknown;
        usageTip?: unknown;
      };

      const targetAudience =
        typeof parsed.targetAudience === 'string' ? parsed.targetAudience.trim() : '';
      const keyHighlights = Array.isArray(parsed.keyHighlights)
        ? parsed.keyHighlights
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 3)
            .map((item) => item.trim().slice(0, 160))
            .slice(0, 3)
        : [];
      const formatGuidance =
        typeof parsed.formatGuidance === 'string' ? parsed.formatGuidance.trim() : '';
      const usageTip = typeof parsed.usageTip === 'string' ? parsed.usageTip.trim() : '';

      if (!targetAudience || keyHighlights.length === 0) {
        throw new Error('Ringkasan produk AI tidak lengkap.');
      }

      return {
        mode: 'summary',
        targetAudience,
        keyHighlights,
        formatGuidance,
        usageTip,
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

  throw classifyGeminiError(lastError);
}

export const ALLOWED_TTS_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
export type TtsVoiceName = (typeof ALLOWED_TTS_VOICES)[number];

interface CachedAudioEntry {
  wavBuffer: Buffer;
  createdAt: number;
}

const AUDIO_CACHE_MAX = 12;
const AUDIO_CACHE_TTL_MS = 15 * 60 * 1000;
const audioCache = new Map<string, CachedAudioEntry>();

function buildNarrationScript(params: {
  product: Product;
  storeName: string;
  extraNotes?: string;
}): string {
  const { product, storeName, extraNotes } = params;
  const parts: string[] = [
    `${product.name}.`,
    `Kategori ${product.category}, format ${product.format}, tersedia di ${storeName}.`,
    product.description.trim(),
  ];

  if (extraNotes && extraNotes.trim()) {
    parts.push(`Ikhtisar bacaan: ${extraNotes.trim()}`);
  }

  return parts
    .join('\n\n')
    .replace(/\s+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, 2200);
}

export async function synthesizeProductReadingAudio(params: {
  product: Product;
  storeName: string;
  voiceName: TtsVoiceName;
  extraNotes?: string;
}): Promise<{ wavBuffer: Buffer; voiceName: TtsVoiceName }> {
  const { product, storeName, voiceName, extraNotes } = params;
  const script = buildNarrationScript({ product, storeName, extraNotes });
  const cacheKey = `${product.id}|${voiceName}|${script.length}|${script.slice(0, 64)}`;

  const now = Date.now();
  const cached = audioCache.get(cacheKey);
  if (cached && now - cached.createdAt < AUDIO_CACHE_TTL_MS) {
    return { wavBuffer: cached.wavBuffer, voiceName };
  }

  const ai = getGeminiTtsClient();

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: script,
                speechMetadata: {
                  style: 'Clear, calm, articulate Indonesian editorial audiobook narrator',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => Boolean(p?.inlineData?.data));
      const base64Audio = audioPart?.inlineData?.data;
      if (!base64Audio) {
        console.error('[Gemini TTS] Empty inlineData in response:', JSON.stringify(response.candidates?.[0] || {}));
        throw new Error('Respons audio Gemini kosong.');
      }

      const rawBuffer = Buffer.from(base64Audio, 'base64');
      if (rawBuffer.length < 44) {
        throw new Error('Berkas audio WAV tidak valid.');
      }

      // Unary gemini-3.8-flash-lite-tts returns a complete WAV file (RIFF header, 24kHz mono 16-bit).
      // Guard only if upstream unexpectedly returns headerless L16 PCM.
      let wavBuffer = rawBuffer;
      const isRiff =
        rawBuffer.length >= 4 &&
        rawBuffer[0] === 0x52 &&
        rawBuffer[1] === 0x49 &&
        rawBuffer[2] === 0x46 &&
        rawBuffer[3] === 0x46;

      if (!isRiff) {
        const header = Buffer.alloc(44);
        const dataLen = rawBuffer.length;
        header.write('RIFF', 0);
        header.writeUInt32LE(36 + dataLen, 4);
        header.write('WAVE', 8);
        header.write('fmt ', 12);
        header.writeUInt32LE(16, 16);
        header.writeUInt16LE(1, 20);
        header.writeUInt16LE(1, 22);
        header.writeUInt32LE(24000, 24);
        header.writeUInt32LE(24000 * 2, 28);
        header.writeUInt16LE(2, 32);
        header.writeUInt16LE(16, 34);
        header.write('data', 36);
        header.writeUInt32LE(dataLen, 40);
        wavBuffer = Buffer.concat([header, rawBuffer]);
      }

      if (audioCache.size >= AUDIO_CACHE_MAX) {
        const oldestKey = audioCache.keys().next().value;
        if (oldestKey) audioCache.delete(oldestKey);
      }
      audioCache.set(cacheKey, { wavBuffer, createdAt: now });

      return { wavBuffer, voiceName };
    } catch (err) {
      lastError = err;
      console.error('[Gemini TTS attempt error]', attempt, err instanceof Error ? err.message : err);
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
