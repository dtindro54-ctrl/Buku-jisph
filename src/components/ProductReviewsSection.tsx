import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  LogIn,
  MessageSquarePlus,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { computeReviewStats, getCuratedReviewsForProduct } from '../data/sampleReviews';
import { auth, db, handleFirestoreError, OperationType } from '../service/firebase';
import {
  formatDateID,
  type Product,
  type ProductReview,
  type ProductReviewStats,
} from '../types/marketplace';

interface ProductReviewsSectionProps {
  product: Product;
  onStatsChange?: (stats: ProductReviewStats) => void;
  onToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

const RATING_LABELS_ID: Record<number, string> = {
  1: 'Kurang Memuaskan',
  2: 'Cukup',
  3: 'Baik',
  4: 'Sangat Baik',
  5: 'Luar Biasa',
};

const RATING_LABELS_EN: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Outstanding',
};

function parseTimestamp(raw: unknown): { iso: string; ms: number } {
  if (raw instanceof Timestamp) {
    const d = raw.toDate();
    return { iso: d.toISOString(), ms: d.getTime() };
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'toDate' in raw &&
    typeof (raw as { toDate?: unknown }).toDate === 'function'
  ) {
    const d = (raw as { toDate: () => Date }).toDate();
    return { iso: d.toISOString(), ms: d.getTime() };
  }
  if (typeof raw === 'string' && raw.length >= 10) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return { iso: raw, ms: parsed };
    }
  }
  const now = new Date();
  return { iso: now.toISOString(), ms: now.getTime() };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function StarRow({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'w-4.5 h-4.5' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`Rating ${rating} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(rating);
        return (
          <Star
            key={star}
            className={`${cls} ${
              filled
                ? 'fill-amber-400 text-amber-400'
                : 'text-slate-300 dark:text-slate-700'
            }`}
          />
        );
      })}
    </div>
  );
}

export function ProductReviewsSection({
  product,
  onStatsChange,
  onToast,
}: ProductReviewsSectionProps) {
  const { firebaseUser, sessionUser, loginWithGoogle } = useAuth();
  const { lang } = useLanguage();
  const ratingLabels = lang === 'en' ? RATING_LABELS_EN : RATING_LABELS_ID;
  const [firestoreReviews, setFirestoreReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'newest' | 'highest'>('newest');

  // Form state
  const [formOpen, setFormOpen] = useState(false);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [authorRoleInput, setAuthorRoleInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!VALID_ID_REGEX.test(product.id)) {
      setFirestoreReviews([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const reviewsQuery = query(
      collection(db, 'reviews'),
      where('productId', '==', product.id)
    );

    const unsubscribe = onSnapshot(
      reviewsQuery,
      (snapshot) => {
        const live: ProductReview[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          const created = parseTimestamp(data.createdAt);
          const updated = parseTimestamp(data.updatedAt);
          return {
            id: typeof data.id === 'string' ? data.id : snap.id,
            productId: typeof data.productId === 'string' ? data.productId : product.id,
            userId: typeof data.userId === 'string' ? data.userId : '',
            authorName:
              typeof data.authorName === 'string' ? data.authorName : 'Pelanggan',
            authorRole: typeof data.authorRole === 'string' ? data.authorRole : '',
            rating:
              typeof data.rating === 'number'
                ? Math.min(5, Math.max(1, Math.round(data.rating)))
                : 5,
            title: typeof data.title === 'string' ? data.title : '',
            comment: typeof data.comment === 'string' ? data.comment : '',
            createdAt: created.iso,
            updatedAt: updated.iso,
            createdAtMs: created.ms,
          };
        });
        setFirestoreReviews(live);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'reviews');
        } catch {
          // Structured error sudah dicatat; ulasan contoh tetap dapat ditampilkan
        }
      }
    );

    return () => unsubscribe();
  }, [product.id]);

  const curatedReviews = useMemo(() => getCuratedReviewsForProduct(product), [product]);

  const allReviews = useMemo(() => {
    const merged = [...firestoreReviews, ...curatedReviews];
    merged.sort((a, b) => {
      if (sortBy === 'highest' && b.rating !== a.rating) {
        return b.rating - a.rating;
      }
      return b.createdAtMs - a.createdAtMs;
    });
    return merged;
  }, [firestoreReviews, curatedReviews, sortBy]);

  const stats = useMemo(() => computeReviewStats(allReviews), [allReviews]);

  useEffect(() => {
    onStatsChange?.(stats);
  }, [stats, onStatsChange]);

  const myExistingReview = useMemo(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return null;
    return firestoreReviews.find((r) => r.userId === uid) || null;
  }, [firestoreReviews, firebaseUser?.uid]);

  const visibleReviews = useMemo(() => {
    if (starFilter === null) return allReviews;
    return allReviews.filter((r) => Math.round(r.rating) === starFilter);
  }, [allReviews, starFilter]);

  const handleOpenForm = async () => {
    if (!firebaseUser) {
      setSigningIn(true);
      try {
        const user = await loginWithGoogle();
        if (!user) return;
      } catch (err) {
        onToast?.(
          'error',
          err instanceof Error ? err.message : 'Silakan masuk dengan Google untuk menulis ulasan.'
        );
        return;
      } finally {
        setSigningIn(false);
      }
    }

    if (myExistingReview) {
      setRatingInput(myExistingReview.rating);
      setAuthorRoleInput(myExistingReview.authorRole);
      setTitleInput(myExistingReview.title);
      setCommentInput(myExistingReview.comment);
    } else {
      setRatingInput(5);
      setAuthorRoleInput('');
      setTitleInput('');
      setCommentInput('');
    }
    setFormOpen(true);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = firebaseUser?.uid || auth.currentUser?.uid;
    if (!uid) {
      onToast?.('info', 'Silakan masuk dengan akun Google terlebih dahulu.');
      return;
    }

    const cleanComment = commentInput.trim();
    const cleanTitle = titleInput.trim().slice(0, 100);
    const cleanRole = authorRoleInput.trim().slice(0, 60);
    const fallbackName =
      sessionUser?.displayName ||
      firebaseUser?.displayName ||
      auth.currentUser?.displayName ||
      'Pelanggan Terverifikasi';
    const cleanAuthorName = fallbackName.trim().slice(0, 80);
    const intRating = Math.min(5, Math.max(1, Math.round(ratingInput)));

    if (cleanComment.length < 10) {
      onToast?.('error', 'Testimoni minimal 10 karakter agar bermanfaat bagi calon pembeli.');
      return;
    }

    const reviewId = `${uid}_${product.id}`;
    if (!VALID_ID_REGEX.test(reviewId)) {
      onToast?.('error', 'Referensi produk tidak valid untuk ulasan.');
      return;
    }

    const docPath = `reviews/${reviewId}`;
    const docRef = doc(db, 'reviews', reviewId);
    setSubmitting(true);

    try {
      if (myExistingReview) {
        await updateDoc(docRef, {
          authorName: cleanAuthorName.length >= 2 ? cleanAuthorName : 'Pelanggan',
          authorRole: cleanRole,
          rating: intRating,
          title: cleanTitle,
          comment: cleanComment.slice(0, 1000),
          updatedAt: serverTimestamp(),
        });
        onToast?.('success', 'Ulasan Anda berhasil diperbarui.');
      } else {
        await setDoc(docRef, {
          id: reviewId,
          productId: product.id,
          userId: uid,
          authorName: cleanAuthorName.length >= 2 ? cleanAuthorName : 'Pelanggan',
          authorRole: cleanRole,
          rating: intRating,
          title: cleanTitle,
          comment: cleanComment.slice(0, 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onToast?.('success', 'Terima kasih! Ulasan dan rating Anda telah diterbitkan.');
      }
      setFormOpen(false);
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          myExistingReview ? OperationType.UPDATE : OperationType.CREATE,
          docPath
        );
      } catch {
        // Structured error sudah dicatat
      }
      onToast?.(
        'error',
        'Gagal menyimpan ulasan. Pastikan akun Google Anda terverifikasi dan coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (review: ProductReview) => {
    if (review.isCuratedSample) return;
    const docPath = `reviews/${review.id}`;
    setDeletingId(review.id);
    try {
      await deleteDoc(doc(db, 'reviews', review.id));
      setConfirmDeleteId(null);
      if (review.userId === firebaseUser?.uid) {
        setFormOpen(false);
      }
      onToast?.('info', 'Ulasan telah dihapus.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      } catch {
        // Structured error sudah dicatat
      }
      onToast?.('error', 'Gagal menghapus ulasan.');
    } finally {
      setDeletingId(null);
    }
  };

  const activeHoverOrRating = hoverRating || ratingInput;

  return (
    <section
      id="ulasan-produk"
      aria-labelledby="ulasan-heading"
      className="bg-white dark:bg-[#111622] rounded-2xl border border-slate-200/80 dark:border-slate-800/90 p-6 sm:p-8 space-y-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Header & Ringkasan Rating */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800/80">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
            {lang === 'en' ? 'Reader Trust & Testimonials' : 'Kepercayaan & Testimoni Pembaca'}
          </p>
          <h2
            id="ulasan-heading"
            className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50"
          >
            {lang === 'en' ? 'Reader Reviews & Ratings' : 'Ulasan & Penilaian Karya'}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void handleOpenForm()}
          disabled={signingIn}
          className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm shadow-blue-600/20 whitespace-nowrap self-start md:self-auto cursor-pointer"
        >
          {signingIn ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : myExistingReview ? (
            <Pencil className="w-3.5 h-3.5" />
          ) : firebaseUser ? (
            <MessageSquarePlus className="w-4 h-4" />
          ) : (
            <LogIn className="w-4 h-4" />
          )}
          {myExistingReview
            ? lang === 'en'
              ? 'Edit Your Review'
              : 'Edit Ulasan Anda'
            : firebaseUser
            ? lang === 'en'
              ? 'Write a Review'
              : 'Tulis Ulasan'
            : lang === 'en'
            ? 'Sign In to Review'
            : 'Masuk untuk Mengulas'}
        </button>
      </div>

      {/* Ringkasan Skor & Distribusi Bintang */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10 items-center">
        <div className="md:col-span-4 flex flex-col items-start space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-4xl sm:text-5xl font-bold text-slate-950 dark:text-slate-50">
              {stats.totalCount > 0 ? stats.averageRating.toFixed(1) : '—'}
            </span>
            <span className="text-sm font-mono text-slate-400 dark:text-slate-500">/ 5.0</span>
          </div>
          <StarRow rating={stats.averageRating} size="md" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {stats.totalCount > 0
              ? lang === 'en'
                ? `Based on ${stats.totalCount} reader review(s)`
                : `Berdasarkan ${stats.totalCount} ulasan & testimoni`
              : lang === 'en'
              ? 'No reviews yet for this title'
              : 'Belum ada ulasan untuk karya ini'}
          </p>
        </div>

        {/* Grafik Distribusi Bintang 5 -> 1 (Dapat Diklik untuk Menyaring) */}
        <div className="md:col-span-8 space-y-2">
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count = stats.distribution[star];
            const pct = stats.totalCount > 0 ? Math.round((count / stats.totalCount) * 100) : 0;
            const active = starFilter === star;
            return (
              <button
                key={star}
                type="button"
                onClick={() => setStarFilter((prev) => (prev === star ? null : star))}
                aria-pressed={active}
                className={`w-full flex items-center gap-3 px-2 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50/80 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="w-10 text-left font-mono tabular-nums font-semibold inline-flex items-center gap-1 shrink-0">
                  {star}
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                </span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-12 text-right font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {count} ({pct}%)
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Formulir Tulis / Edit Ulasan */}
      {formOpen && firebaseUser && (
        <form
          onSubmit={(e) => void handleSubmitReview(e)}
          className="rounded-2xl bg-slate-50/80 dark:bg-[#0D111A] border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {myExistingReview ? 'Perbarui Ulasan Anda' : 'Bagikan Pengalaman Anda'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Ditampilkan sebagai{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {sessionUser?.displayName || firebaseUser.displayName || 'Pelanggan'}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Tutup
            </button>
          </div>

          {/* Pemilih Bintang Interaktif 1-5 */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Penilaian Bintang
            </span>
            <div className="flex items-center gap-3">
              <div
                className="inline-flex items-center gap-1"
                role="radiogroup"
                aria-label="Pilih rating 1 sampai 5 bintang"
                onMouseLeave={() => setHoverRating(0)}
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= activeHoverOrRating;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={ratingInput === star}
                      aria-label={`${star} — ${ratingLabels[star]}`}
                      onMouseEnter={() => setHoverRating(star)}
                      onClick={() => setRatingInput(star)}
                      className="p-1 rounded-lg transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          active
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {activeHoverOrRating}/5 · {ratingLabels[activeHoverOrRating]}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="review-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Judul Singkat <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="review-title"
                type="text"
                maxLength={100}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Mis. Materi rapi dan langsung bisa diterapkan"
                className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="review-role"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Profesi / Kota <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="review-role"
                type="text"
                maxLength={60}
                value={authorRoleInput}
                onChange={(e) => setAuthorRoleInput(e.target.value)}
                placeholder="Mis. Pemilik Usaha · Bandung"
                className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="review-comment"
                className="font-semibold text-slate-700 dark:text-slate-300"
              >
                Testimoni Tertulis
              </label>
              <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                {commentInput.trim().length}/1000
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={4}
              required
              minLength={10}
              maxLength={1000}
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Ceritakan manfaat produk ini, kualitas berkas, atau pengalaman Anda menggunakannya (minimal 10 karakter)..."
              className="w-full p-3.5 rounded-xl bg-white dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 leading-relaxed focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-blue-600/20 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              {myExistingReview ? 'Simpan Perubahan' : 'Kirim Ulasan'}
            </button>
          </div>
        </form>
      )}

      {/* Bilah Filter & Urutan Daftar Ulasan */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
        <div className="flex items-center flex-wrap gap-2 text-slate-500 dark:text-slate-400">
          <span>
            {lang === 'en' ? 'Showing' : 'Menampilkan'}{' '}
            <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {visibleReviews.length}
            </strong>{' '}
            {lang === 'en' ? 'reviews' : 'ulasan'}
            {starFilter !== null
              ? lang === 'en'
                ? ` (${starFilter} stars)`
                : ` (${starFilter} bintang)`
              : ''}
          </span>
          {starFilter !== null && (
            <button
              type="button"
              onClick={() => setStarFilter(null)}
              className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {lang === 'en' ? 'Show all' : 'Tampilkan semua'}
            </button>
          )}
        </div>

        <select
          aria-label={lang === 'en' ? 'Sort reviews' : 'Urutkan ulasan'}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'highest')}
          className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none cursor-pointer"
        >
          <option value="newest">{lang === 'en' ? 'Sort: Newest' : 'Urutkan: Terbaru'}</option>
          <option value="highest">{lang === 'en' ? 'Highest Rated' : 'Rating Tertinggi'}</option>
        </select>
      </div>

      {/* Daftar Kartu Testimoni */}
      {loading && allReviews.length === 0 ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="p-5 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3"
            >
              <div className="h-4 w-48 bg-slate-100 dark:bg-slate-800 rounded" />
              <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded" />
              <div className="h-4 w-3/4 bg-slate-100 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      ) : visibleReviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {starFilter !== null
              ? `Belum ada ulasan dengan rating ${starFilter} bintang.`
              : 'Belum ada ulasan tertulis untuk produk ini.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {starFilter !== null
              ? 'Coba lihat semua rating bintang untuk membaca testimoni pelanggan lainnya.'
              : 'Jadilah yang pertama membagikan penilaian dan pengalaman Anda menggunakan produk ini.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {visibleReviews.map((review) => {
            const isOwner = Boolean(
              !review.isCuratedSample && firebaseUser?.uid && review.userId === firebaseUser.uid
            );
            const canDelete = Boolean(!review.isCuratedSample && (isOwner || sessionUser?.isAdmin));

            return (
              <article key={review.id} className="py-5 first:pt-1 last:pb-1 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-bold font-mono flex items-center justify-center shrink-0"
                    >
                      {getInitials(review.authorName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {review.authorName}
                        </p>
                        {isOwner && (
                          <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                            · Ulasan Anda
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {review.authorRole ||
                          (lang === 'en'
                            ? 'Bina Mandiri Press Reader'
                            : 'Pembaca Bina Mandiri Press')}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <StarRow rating={review.rating} />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {formatDateID(review.createdAt)}
                    </p>
                  </div>
                </div>

                {review.title && (
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {review.title}
                  </h3>
                )}

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {review.comment}
                </p>

                {canDelete && (
                  <div className="flex items-center gap-3 pt-1">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => void handleOpenForm()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    )}

                    {confirmDeleteId === review.id ? (
                      <span className="inline-flex items-center gap-2 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Hapus ulasan ini?</span>
                        <button
                          type="button"
                          disabled={deletingId === review.id}
                          onClick={() => void handleDeleteReview(review)}
                          className="font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          {deletingId === review.id ? 'Menghapus...' : 'Ya, Hapus'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="font-medium text-slate-500 hover:underline cursor-pointer"
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(review.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Hapus
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
