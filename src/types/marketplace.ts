export type OrderStatus =
  | 'pending_payment'
  | 'awaiting_verification'
  | 'approved'
  | 'rejected'
  | 'expired';

export type ProductFulfillmentType = 'direct_download' | 'amazon_kdp';

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  descriptionEn?: string;
  author?: string;
  isbn?: string;
  asin?: string;
  inLanguage?: 'id' | 'en' | 'id-en';
  pageCount?: number;
  trimSize?: string;
  durationLabel?: string;
  fulfillmentType?: ProductFulfillmentType;
  category: string;
  price: number;
  priceUsd?: number;
  kindlePriceUsd?: number;
  amazonUrl?: string;
  luluUrl?: string;
  globalBuyUrl?: string;
  sampleExcerpt?: string;
  sampleExcerptEn?: string;
  sampleAudioUrl?: string;
  previewPdfUrl?: string;
  coverStyle?: string;
  format: string;
  sizeBytes: number;
  thumbnailUrl: string;
  hasFile?: boolean;
  active: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  slug: string;
  category: string;
  format: string;
  sizeBytes: number;
  price: number;
  thumbnailUrl: string;
}

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  items: OrderItemSnapshot[];
  totalAmount: number;
  status: OrderStatus;
  paymentProofPath?: string;
  paymentProofPreviewUrl?: string;
  adminNote?: string;
  createdAt: string;
  submittedAt?: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export interface StoreSettings {
  storeName: string;
  paymentInstructions: string;
  bankAccounts: BankAccount[];
  qrisImage?: string;
  contactWhatsApp: string;
  promoVideoEnabled?: boolean;
  promoVideoUrl?: string;
  promoVideoPosterUrl?: string;
  promoVideoTitle?: string;
  promoVideoSubtitle?: string;
  promoVideoCtaLabel?: string;
  promoVideoProductId?: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt: string;
}

export interface DownloadLog {
  id: string;
  userId: string;
  orderId: string;
  productId: string;
  downloadedAt: string;
}

export interface AdminLog {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
  createdAtMs: number;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  authorRole: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
  createdAtMs: number;
  isCuratedSample?: boolean;
}

export interface ProductReviewStats {
  averageRating: number;
  totalCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  isAdmin: boolean;
}

export interface AdminSummaryStats {
  totalProducts: number;
  activeProducts: number;
  totalOrders: number;
  awaitingVerificationCount: number;
  approvedOrdersCount: number;
  approvedRevenueIdr: number;
}

export interface MonthlyAnalyticsPoint {
  monthKey: string;
  monthLabel: string;
  approvedRevenue: number;
  approvedCount: number;
  awaitingVerificationCount: number;
  pendingPaymentCount: number;
  rejectedCount: number;
  expiredCount: number;
  totalOrders: number;
}

export interface OrderStatusBreakdownItem {
  status: OrderStatus;
  label: string;
  count: number;
  amountIdr: number;
}

export type DiscoverResourceType = 'book' | 'document';
export type DiscoverFilterType = 'all' | 'books' | 'documents';
export type DiscoverLanguageFilter = 'all' | 'id' | 'en';

export interface DiscoveredResource {
  id: string;
  type: DiscoverResourceType;
  source: 'Internet Archive' | 'Project Gutenberg' | 'OpenAlex';
  title: string;
  authors: string[];
  year?: number;
  language?: string;
  format: string;
  summary: string;
  subjects: string[];
  publisher?: string;
  coverUrl?: string;
  directUrl?: string;
  directLabel?: string;
  sourceUrl: string;
  isFreeAccess: boolean;
  citationCount?: number;
}

export interface DiscoverSearchResponse {
  query: string;
  type: DiscoverFilterType;
  lang: DiscoverLanguageFilter;
  items: DiscoveredResource[];
  counts: {
    total: number;
    books: number;
    documents: number;
  };
  sourcesQueried: string[];
  warnings?: string[];
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name: string;
  status: 'active' | 'unsubscribed';
  source: string;
  createdAt: string;
}

export interface NewsletterCampaign {
  id: string;
  subject: string;
  body: string;
  recipientCount: number;
  deliveryMode: 'resend_api' | 'manual_draft';
  sentBy: string;
  createdAt: string;
  sentCount?: number;
  failedCount?: number;
}

export type InstallablePlatform = 'Windows' | 'macOS' | 'Linux' | 'Android' | 'Web';

export interface InstallableApp {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: 'Produktivitas' | 'Multimedia' | 'Desain & Kreatif' | 'Pengembangan' | 'Utilitas & Keamanan';
  platforms: InstallablePlatform[];
  license: string;
  versionHint: string;
  downloadUrl: string;
  officialSite: string;
  developer: string;
  highlights: string[];
}

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-novel-inggris',
    name: 'Novel Inggris',
    slug: 'novel-inggris',
    sortOrder: 1,
    createdAt: '2026-06-01T00:00:00.000Z',
  },
  {
    id: 'cat-novel-indonesia',
    name: 'Novel Indonesia',
    slug: 'novel-indonesia',
    sortOrder: 2,
    createdAt: '2026-06-01T00:00:00.000Z',
  },
  {
    id: 'cat-audiobook-mp3',
    name: 'Audiobook MP3',
    slug: 'audiobook-mp3',
    sortOrder: 3,
    createdAt: '2026-06-01T00:00:00.000Z',
  },
  {
    id: 'cat-dokumen-ebook',
    name: 'Dokumen & E-Book',
    slug: 'dokumen-ebook',
    sortOrder: 4,
    createdAt: '2026-06-01T00:00:00.000Z',
  },
];

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatUSD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let idx = 0;
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024;
    idx += 1;
  }
  return `${size >= 10 || idx === 0 ? size.toFixed(0) : size.toFixed(1)} ${units[idx]}`;
}

export function formatDateID(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getOrderStatusMeta(status: OrderStatus): {
  label: string;
  description: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
} {
  switch (status) {
    case 'pending_payment':
      return {
        label: 'Menunggu Pembayaran',
        description: 'Silakan selesaikan transfer sesuai nominal tepat lalu unggah bukti bayar.',
        textClass: 'text-amber-800 dark:text-amber-300',
        bgClass: 'bg-amber-50 dark:bg-amber-950/35',
        borderClass: 'border-amber-200 dark:border-amber-800/60',
      };
    case 'awaiting_verification':
      return {
        label: 'Menunggu Verifikasi Admin',
        description: 'Bukti transfer telah diterima. Administrator sedang memeriksa mutasi dana masuk.',
        textClass: 'text-blue-800 dark:text-blue-300',
        bgClass: 'bg-blue-50 dark:bg-blue-950/35',
        borderClass: 'border-blue-200 dark:border-blue-800/60',
      };
    case 'approved':
      return {
        label: 'Disetujui — Siap Diunduh',
        description: 'Pembayaran telah terverifikasi. Berkas digital Anda kini tersedia di Pustaka Unduhan.',
        textClass: 'text-emerald-800 dark:text-emerald-300',
        bgClass: 'bg-emerald-50 dark:bg-emerald-950/35',
        borderClass: 'border-emerald-200 dark:border-emerald-800/60',
      };
    case 'rejected':
      return {
        label: 'Ditolak',
        description: 'Pembayaran belum dapat diverifikasi. Periksa catatan admin dan unggah ulang bukti yang sah.',
        textClass: 'text-rose-800 dark:text-rose-300',
        bgClass: 'bg-rose-50 dark:bg-rose-950/35',
        borderClass: 'border-rose-200 dark:border-rose-800/60',
      };
    case 'expired':
      return {
        label: 'Kedaluwarsa',
        description: 'Batas waktu pembayaran telah berakhir. Silakan buat pesanan baru jika masih berminat.',
        textClass: 'text-slate-700 dark:text-slate-300',
        bgClass: 'bg-slate-100 dark:bg-slate-800/80',
        borderClass: 'border-slate-200 dark:border-slate-700',
      };
  }
}
