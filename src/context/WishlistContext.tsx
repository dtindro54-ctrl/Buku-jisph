import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../service/firebase';
import type { Product, WishlistItem } from '../types/marketplace';
import { useAuth } from './AuthContext';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function buildWishlistDocId(userId: string, productId: string): string {
  return `${userId}_${productId}`;
}

function parseTimestamp(raw: unknown): { iso: string; ms: number } {
  if (raw instanceof Timestamp) {
    const date = raw.toDate();
    return { iso: date.toISOString(), ms: date.getTime() };
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'toDate' in raw &&
    typeof (raw as { toDate?: unknown }).toDate === 'function'
  ) {
    const date = (raw as { toDate: () => Date }).toDate();
    return { iso: date.toISOString(), ms: date.getTime() };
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

export type WishlistToggleOutcome = 'added' | 'removed' | 'already_saved' | 'cancelled';

interface WishlistContextValue {
  items: WishlistItem[];
  savedProductIds: Set<string>;
  pendingIds: Set<string>;
  loading: boolean;
  error: string | null;
  count: number;
  isSaved: (productId: string) => boolean;
  isPending: (productId: string) => boolean;
  toggleWishlist: (product: Product) => Promise<WishlistToggleOutcome>;
  removeWishlistItem: (productId: string) => Promise<void>;
  clearWishlist: () => Promise<number>;
  retrySync: () => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, loading: authLoading, loginWithGoogle } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [optimisticMap, setOptimisticMap] = useState<Record<string, boolean>>({});
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!firebaseUser?.uid) {
      setItems([]);
      setOptimisticMap({});
      setPendingIds(new Set());
      setLoading(false);
      setError(null);
      return;
    }

    const uid = firebaseUser.uid;
    setLoading(true);
    setError(null);

    const wishlistQuery = query(
      collection(db, 'wishlists'),
      where('userId', '==', uid)
    );

    const unsubscribe = onSnapshot(
      wishlistQuery,
      (snapshot) => {
        const nextItems: WishlistItem[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          const { iso, ms } = parseTimestamp(data.createdAt);
          return {
            id: typeof data.id === 'string' ? data.id : snap.id,
            userId: typeof data.userId === 'string' ? data.userId : uid,
            productId: typeof data.productId === 'string' ? data.productId : '',
            createdAt: iso,
            createdAtMs: ms,
          };
        });
        nextItems.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setItems(nextItems.filter((item) => item.productId.length > 0));
        setLoading(false);
        setError(null);
      },
      (err) => {
        setLoading(false);
        setError('Gagal menyinkronkan Daftar Keinginan dari Firestore.');
        try {
          handleFirestoreError(err, OperationType.LIST, 'wishlists');
        } catch {
          // Structured error sudah dicatat oleh handleFirestoreError
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [authLoading, firebaseUser?.uid, syncNonce]);

  const savedProductIds = useMemo(() => {
    const next = new Set(items.map((item) => item.productId));
    for (const [productId, desiredState] of Object.entries(optimisticMap)) {
      if (desiredState) {
        next.add(productId);
      } else {
        next.delete(productId);
      }
    }
    return next;
  }, [items, optimisticMap]);

  const setItemPending = useCallback((productId: string, active: boolean) => {
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (active) {
        next.add(productId);
      } else {
        next.delete(productId);
      }
      return next;
    });
  }, []);

  const clearOptimistic = useCallback((productId: string) => {
    setOptimisticMap((prev) => {
      if (!(productId in prev)) return prev;
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  }, []);

  const isSaved = useCallback(
    (productId: string) => savedProductIds.has(productId),
    [savedProductIds]
  );

  const isPending = useCallback(
    (productId: string) => pendingIds.has(productId),
    [pendingIds]
  );

  const toggleWishlist = useCallback(
    async (product: Product): Promise<WishlistToggleOutcome> => {
      const productId = product.id;
      if (!VALID_ID_REGEX.test(productId)) {
        throw new Error('ID produk tidak valid untuk disimpan ke Daftar Keinginan.');
      }

      if (pendingIds.has(productId)) {
        return 'cancelled';
      }

      let activeUid = firebaseUser?.uid || auth.currentUser?.uid || null;
      let justSignedIn = false;

      if (!activeUid) {
        try {
          const user = await loginWithGoogle();
          activeUid = user?.uid || auth.currentUser?.uid || null;
          justSignedIn = Boolean(activeUid);
        } catch {
          return 'cancelled';
        }
        if (!activeUid) {
          return 'cancelled';
        }
      }

      const docId = buildWishlistDocId(activeUid, productId);
      if (!VALID_ID_REGEX.test(docId)) {
        throw new Error('Referensi wishlist melebihi batas karakter yang diizinkan.');
      }

      const docPath = `wishlists/${docId}`;
      const docRef = doc(db, 'wishlists', docId);
      setItemPending(productId, true);

      try {
        if (justSignedIn) {
          // Cek apakah produk sudah tersimpan sebelumnya untuk mencegah update pada dokumen eksisting
          let alreadyExists = false;
          try {
            const snap = await getDoc(docRef);
            alreadyExists = snap.exists();
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, docPath);
          }

          if (alreadyExists) {
            return 'already_saved';
          }

          setOptimisticMap((prev) => ({ ...prev, [productId]: true }));
          try {
            await setDoc(docRef, {
              id: docId,
              userId: activeUid,
              productId,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, docPath);
          }
          return 'added';
        }

        const currentlySaved = savedProductIds.has(productId);
        setOptimisticMap((prev) => ({ ...prev, [productId]: !currentlySaved }));

        if (currentlySaved) {
          try {
            await deleteDoc(docRef);
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, docPath);
          }
          return 'removed';
        } else {
          try {
            await setDoc(docRef, {
              id: docId,
              userId: activeUid,
              productId,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, docPath);
          }
          return 'added';
        }
      } finally {
        clearOptimistic(productId);
        setItemPending(productId, false);
      }
    },
    [
      clearOptimistic,
      firebaseUser?.uid,
      loginWithGoogle,
      pendingIds,
      savedProductIds,
      setItemPending,
    ]
  );

  const removeWishlistItem = useCallback(
    async (productId: string) => {
      const uid = firebaseUser?.uid || auth.currentUser?.uid;
      if (!uid || !VALID_ID_REGEX.test(productId)) {
        return;
      }

      const existing = items.find((item) => item.productId === productId);
      const docId = existing?.id || buildWishlistDocId(uid, productId);
      if (!VALID_ID_REGEX.test(docId)) {
        return;
      }

      const docPath = `wishlists/${docId}`;
      setItemPending(productId, true);
      setOptimisticMap((prev) => ({ ...prev, [productId]: false }));
      try {
        await deleteDoc(doc(db, 'wishlists', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      } finally {
        clearOptimistic(productId);
        setItemPending(productId, false);
      }
    },
    [clearOptimistic, firebaseUser?.uid, items, setItemPending]
  );

  const clearWishlist = useCallback(async (): Promise<number> => {
    const uid = firebaseUser?.uid || auth.currentUser?.uid;
    if (!uid || items.length === 0) {
      return 0;
    }

    const total = items.length;
    try {
      const chunkSize = 400;
      for (let i = 0; i < items.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = items.slice(i, i + chunkSize);
        for (const item of chunk) {
          batch.delete(doc(db, 'wishlists', item.id));
        }
        await batch.commit();
      }
      return total;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'wishlists');
    }
  }, [firebaseUser?.uid, items]);

  const retrySync = useCallback(() => {
    setSyncNonce((n) => n + 1);
  }, []);

  return (
    <WishlistContext.Provider
      value={{
        items,
        savedProductIds,
        pendingIds,
        loading,
        error,
        count: savedProductIds.size,
        isSaved,
        isPending,
        toggleWishlist,
        removeWishlistItem,
        clearWishlist,
        retrySync,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist harus digunakan di dalam WishlistProvider.');
  }
  return ctx;
}
