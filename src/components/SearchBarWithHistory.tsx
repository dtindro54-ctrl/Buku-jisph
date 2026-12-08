import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Search, Trash2, X } from 'lucide-react';
import { useRecentSearches } from '../hooks/useRecentSearches';

interface SearchBarWithHistoryProps {
  value: string;
  onChange: (value: string) => void;
  onSubmitQuery?: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  inputClassName?: string;
  containerClassName?: string;
}

export function SearchBarWithHistory({
  value,
  onChange,
  onSubmitQuery,
  placeholder = 'Cari produk, format, atau kategori...',
  ariaLabel = 'Cari produk digital',
  inputClassName = 'w-full h-10 pl-10 pr-9 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all',
  containerClassName = 'relative flex-1 max-w-sm',
}: SearchBarWithHistoryProps) {
  const { recentSearches, addSearch, removeSearch, clearSearches } = useRecentSearches();
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredRecent = useMemo(() => {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return recentSearches;
    return recentSearches.filter((item) => item.toLowerCase().includes(trimmed));
  }, [recentSearches, value]);

  const showDropdown = isOpen && filteredRecent.length > 0;

  useEffect(() => {
    setHighlightedIndex(-1);
  }, [value, isOpen]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const commitQuery = (query: string) => {
    const trimmed = query.trim();
    if (trimmed.length >= 2) {
      addSearch(trimmed);
    }
    onChange(query);
    onSubmitQuery?.(trimmed);
    setIsOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (highlightedIndex >= 0 && filteredRecent[highlightedIndex]) {
      commitQuery(filteredRecent[highlightedIndex]);
      return;
    }
    commitQuery(value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredRecent.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? filteredRecent.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={containerClassName}>
      <form onSubmit={handleSubmit} className="relative" role="search">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onFocus={() => setIsOpen(true)}
          onBlur={() => {
            if (value.trim().length >= 2) {
              addSearch(value);
            }
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          autoComplete="off"
          className={inputClassName}
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
              setIsOpen(true);
            }}
            aria-label="Bersihkan pencarian"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Pencarian terakhir"
          className="absolute left-0 right-0 mt-1.5 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden"
        >
          <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/60">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Pencarian Terakhir</span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                clearSearches();
                setIsOpen(false);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Hapus Semua
            </button>
          </div>

          <ul className="py-1 max-h-64 overflow-y-auto">
            {filteredRecent.map((item, idx) => {
              const active = idx === highlightedIndex;
              return (
                <li
                  key={item}
                  role="option"
                  aria-selected={active}
                  className={`flex items-center justify-between gap-2 px-3 py-1.5 transition-colors ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => commitQuery(item)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left text-xs font-medium py-1 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    <span className="truncate">{item}</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSearch(item);
                    }}
                    aria-label={`Hapus pencarian ${item}`}
                    className="w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
