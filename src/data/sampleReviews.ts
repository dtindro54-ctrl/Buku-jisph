import type { Product, ProductReview, ProductReviewStats } from '../types/marketplace';

interface CuratedReviewSeed {
  id: string;
  authorName: string;
  authorRole: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

const CURATED_BY_PRODUCT_ID: Record<string, CuratedReviewSeed[]> = {
  'five-working-days': [
    {
      id: 'review-fwd-1',
      authorName: 'Daniel Hartono',
      authorRole: 'Pembaca Sastra · Jakarta',
      rating: 5,
      title: 'Refleksi birokrasi yang sangat jujur dan membumi',
      comment:
        'Gaya bertuturnya tenang tetapi menohok. Lima hari kerja terasa seperti cermin realitas sehari-hari tentang kesabaran dan integritas pribadi.',
      createdAt: '2026-06-14T09:20:00.000Z',
    },
  ],
  'honorary-teacher-end-of-the-bridge': [
    {
      id: 'review-htb-1',
      authorName: 'Siti Nurhaliza',
      authorRole: 'Pendidik · Pekanbaru',
      rating: 5,
      title: 'Penghormatan tulus bagi guru di tepian sungai',
      comment:
        'Setiap bab terasa hidup dan penuh empati terhadap perjuangan guru honorer di daerah pesisir. Edisi Paperback Amazon-nya rapi dan nyaman dibaca.',
      createdAt: '2026-06-15T10:15:00.000Z',
    },
  ],
  'langkah-kaki-terhenti-menunggu-kehadiranmu': [
    {
      id: 'review-lkt-1',
      authorName: 'Rina Kartika',
      authorRole: 'Pembaca Novel · Bandung',
      rating: 5,
      title: 'Bahasa puitis dan edisi lengkap yang rapi',
      comment:
        'Kisah penantian di dermaga sangat menyentuh. Edisi digital ber-ISBN dengan QR ORCID penulis terasa resmi dan profesional.',
      createdAt: '2026-06-16T11:30:00.000Z',
    },
  ],
  'hubungan-pernikahan-tak-ada-kepastian': [
    {
      id: 'review-hpt-1',
      authorName: 'Larasati Dewi',
      authorRole: 'Konselor Keluarga · Yogyakarta',
      rating: 5,
      title: 'Tajam, hangat, dan penuh perspektif edukatif',
      comment:
        'Membaca buku ini seperti diajak berdialog tenang tentang komunikasi rumah tangga tanpa menghakimi. Sangat layak dimiliki.',
      createdAt: '2026-06-17T14:10:00.000Z',
    },
  ],
  'audiobook-langkah-kaki-ost-melayu': [
    {
      id: 'review-ab1-1',
      authorName: 'Farhan Alamsyah',
      authorRole: 'Pendengar Audiobook · Batam',
      rating: 5,
      title: 'Narasi dual-voice jernih & bonus OST Pop Melayu memikat',
      comment:
        'Sangat nyaman didengarkan selama perjalanan. Perpaduan dua suara narator membuat dialog terasa hidup, dan lagu Senja di Dermaga Parit Enam menjadi penutup yang manis.',
      createdAt: '2026-06-18T16:40:00.000Z',
    },
  ],
  'audiobook-hubungan-pernikahan': [
    {
      id: 'review-ab2-1',
      authorName: 'Dina Oktaviani',
      authorRole: 'Pendengar Audiobook · Semarang',
      rating: 5,
      title: 'Kualitas mastering studio yang menenangkan',
      comment:
        'Semua 12 track tertata rapi dan mudah diputar di ponsel. Intonasi narator pas untuk menemani waktu istirahat malam.',
      createdAt: '2026-06-19T08:50:00.000Z',
    },
  ],
};

function toProductReview(productId: string, seed: CuratedReviewSeed): ProductReview {
  const ms = Date.parse(seed.createdAt) || Date.now();
  return {
    id: seed.id,
    productId,
    userId: `curated-${seed.id}`,
    authorName: seed.authorName,
    authorRole: seed.authorRole,
    rating: seed.rating,
    title: seed.title,
    comment: seed.comment,
    createdAt: seed.createdAt,
    updatedAt: seed.createdAt,
    createdAtMs: ms,
    isCuratedSample: true,
  };
}

export function getCuratedReviewsForProduct(product: Pick<Product, 'id' | 'isDemo'>): ProductReview[] {
  const seeds = CURATED_BY_PRODUCT_ID[product.id];
  if (!seeds || seeds.length === 0) {
    return [];
  }
  return seeds.map((seed) => toProductReview(product.id, seed));
}

export function computeReviewStats(reviews: ProductReview[]): ProductReviewStats {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  if (reviews.length === 0) {
    return { averageRating: 0, totalCount: 0, distribution };
  }

  let sum = 0;
  for (const review of reviews) {
    const clamped = Math.min(5, Math.max(1, Math.round(review.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[clamped] += 1;
    sum += clamped;
  }

  return {
    averageRating: Math.round((sum / reviews.length) * 10) / 10,
    totalCount: reviews.length,
    distribution,
  };
}

export function getQuickRatingSummary(product: Pick<Product, 'id' | 'isDemo'>): {
  averageRating: number;
  totalCount: number;
} | null {
  const curated = getCuratedReviewsForProduct(product);
  if (curated.length === 0) return null;
  const stats = computeReviewStats(curated);
  return {
    averageRating: stats.averageRating,
    totalCount: stats.totalCount,
  };
}
