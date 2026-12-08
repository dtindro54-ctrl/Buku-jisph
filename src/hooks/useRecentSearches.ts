import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'pud_recent_searches_v1';
const SYNC_EVENT = 'pud-recent-searches-updated';
const MAX_RECENT_SEARCHES = 8;
const MAX_QUERY_LENGTH = 80;

function readStoredSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().slice(0, MAX_QUERY_LENGTH))
      .filter((item) => item.length >= 2)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function writeStoredSearches(items: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  } catch {
    // Abaikan jika localStorage tidak tersedia atau kuota penuh
  }
}

export function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readStoredSearches());

  useEffect(() => {
    const sync = () => setRecentSearches(readStoredSearches());
    window.addEventListener(SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const addSearch = useCallback((rawQuery: string) => {
    const normalized = rawQuery.trim().replace(/\s+/g, ' ').slice(0, MAX_QUERY_LENGTH);
    if (normalized.length < 2) return;

    const current = readStoredSearches();
    const deduped = current.filter(
      (item) => item.toLowerCase() !== normalized.toLowerCase()
    );
    const next = [normalized, ...deduped].slice(0, MAX_RECENT_SEARCHES);
    writeStoredSearches(next);
    setRecentSearches(next);
  }, []);

  const removeSearch = useCallback((queryToRemove: string) => {
    const current = readStoredSearches();
    const next = current.filter(
      (item) => item.toLowerCase() !== queryToRemove.toLowerCase()
    );
    writeStoredSearches(next);
    setRecentSearches(next);
  }, []);

  const clearSearches = useCallback(() => {
    writeStoredSearches([]);
    setRecentSearches([]);
  }, []);

  return {
    recentSearches,
    addSearch,
    removeSearch,
    clearSearches,
  };
}
