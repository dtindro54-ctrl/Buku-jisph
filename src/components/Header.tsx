import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useWishlist } from '../context/WishlistContext';
import { getCopy } from '../data/translations';
import { EDITORIAL_EASE, SPRING_INDICATOR } from '../utils/motion';
import { PWAInstallButton } from './PWAInstallButton';
import { SearchBarWithHistory } from './SearchBarWithHistory';

interface HeaderProps {
  storeName: string;
  currentPath: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function Header({
  storeName,
  currentPath,
  searchQuery,
  onSearchChange,
  onNavigate,
  onToast,
}: HeaderProps) {
  const { sessionUser, loading, loginWithGoogle, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { lang, setLang } = useLanguage();
  const { count: wishlistCount } = useWishlist();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const copy = getCopy(lang);
  const displayBrand =
    !storeName ||
    storeName.toLowerCase() === 'indra' ||
    storeName.toLowerCase() === 'indranewspaper' ||
    storeName.toLowerCase() === 'pusat unduhan digital'
      ? 'Bina Mandiri Press'
      : storeName;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      const user = await loginWithGoogle();
      if (user) {
        onToast(
          'success',
          lang === 'en'
            ? `Welcome, ${user.displayName}.`
            : `Selamat datang, ${user.displayName}.`
        );
      }
    } catch (err) {
      onToast(
        'error',
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Google sign-in failed.'
          : 'Gagal masuk dengan Google.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    onToast(
      'info',
      lang === 'en' ? 'You have signed out.' : 'Anda telah keluar dari akun.'
    );
    if (
      currentPath.startsWith('/admin') ||
      currentPath.startsWith('/pesanan') ||
      currentPath.startsWith('/pustaka') ||
      currentPath.startsWith('/wishlist')
    ) {
      onNavigate('/');
    }
  };

  const handleSearchNavigate = () => {
    if (currentPath !== '/') {
      onNavigate('/');
    }
  };

  const primaryDesktopNav: Array<{ label: string; path: string; active: boolean; count?: number }> = [
    {
      label: copy.nav.catalog,
      path: '/',
      active:
        currentPath === '/' ||
        currentPath.startsWith('/book/') ||
        currentPath.startsWith('/produk/'),
    },
    {
      label: copy.nav.publisher,
      path: '/tentang',
      active:
        currentPath === '/tentang' ||
        currentPath === '/about' ||
        currentPath === '/penerbit',
    },
    {
      label: copy.nav.orders,
      path: '/pesanan',
      active: currentPath === '/pesanan' || currentPath.startsWith('/pesanan/'),
    },
    {
      label: copy.nav.library,
      path: '/pustaka',
      active: currentPath === '/pustaka',
    },
  ];

  if (sessionUser?.isAdmin) {
    primaryDesktopNav.push({
      label: copy.nav.admin,
      path: '/admin',
      active: currentPath.startsWith('/admin'),
    });
  }

  const allDrawerNav: Array<{ label: string; path: string; active: boolean; count?: number }> = [
    ...primaryDesktopNav,
    {
      label: copy.nav.wishlist,
      path: '/wishlist',
      active: currentPath === '/wishlist',
      count: sessionUser && wishlistCount > 0 ? wishlistCount : undefined,
    },
    {
      label: copy.nav.discover,
      path: '/cari-pustaka',
      active: currentPath === '/cari-pustaka',
    },
    {
      label: copy.nav.apps,
      path: '/aplikasi',
      active: currentPath === '/aplikasi',
    },
    {
      label: copy.nav.policies,
      path: '/kebijakan',
      active: currentPath === '/kebijakan' || currentPath === '/policies',
    },
  ];

  const renderLanguageToggle = (compact = false) => (
    <div
      role="group"
      aria-label="Language switch"
      className="inline-flex items-center p-0.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-100/90 dark:bg-[#111622] shrink-0"
    >
      <button
        type="button"
        onClick={() => setLang('id')}
        aria-pressed={lang === 'id'}
        className={`${compact ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'} rounded-lg font-mono font-semibold transition-colors cursor-pointer ${
          lang === 'id'
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
        }`}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`${compact ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'} rounded-lg font-mono font-semibold transition-colors cursor-pointer ${
          lang === 'en'
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
        }`}
      >
        EN
      </button>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#090C12]/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[68px] flex items-center justify-between gap-3">
          {/* Zona 1: Logo & Wordmark — NEVER clipped */}
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
          >
            <span className="w-9 h-9 rounded-xl bg-slate-950 dark:bg-blue-600 text-white flex items-center justify-center shadow-xs ring-1 ring-slate-900/10 dark:ring-white/10 group-hover:bg-blue-600 dark:group-hover:bg-blue-500 transition-colors duration-200 shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <span className="font-display text-base sm:text-[18px] font-semibold tracking-tight text-slate-900 dark:text-slate-50 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors whitespace-nowrap">
              {displayBrand}
            </span>
          </button>

          {/* Zona 2: Navigasi Desktop (lg+) — rapi tanpa tabrakan dengan search */}
          <nav
            className="hidden lg:flex items-center justify-center gap-5 xl:gap-6 min-w-0"
            aria-label={copy.nav.navigationSection}
          >
            {primaryDesktopNav.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`relative text-sm font-medium whitespace-nowrap shrink-0 py-1.5 transition-colors duration-150 cursor-pointer inline-flex items-center gap-1 ${
                  item.active
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
                }`}
              >
                <span>{item.label}</span>
                {item.active && (
                  <motion.span
                    layoutId="header-nav-underline"
                    transition={SPRING_INDICATOR}
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-blue-600 dark:bg-blue-400"
                  />
                )}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setDesktopSearchOpen((v) => !v)}
              aria-expanded={desktopSearchOpen}
              aria-label={desktopSearchOpen ? copy.nav.searchClose : copy.nav.searchOpen}
              title={copy.nav.searchOpen}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                desktopSearchOpen || searchQuery.trim()
                  ? 'border-blue-500/50 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-[#111622] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {desktopSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </nav>

          {/* Zona 3: Kontrol Kanan Desktop (lg+) — Install App, ID|EN, Theme, Masuk Google */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" onToast={onToast} />
            {renderLanguageToggle(false)}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? copy.nav.themeLight : copy.nav.themeDark}
              title={isDark ? copy.nav.themeLight : copy.nav.themeDark}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-[#111622] text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-amber-200 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {loading ? (
              <div className="h-9 w-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse shrink-0" />
            ) : sessionUser ? (
              <div className="flex items-center gap-2 pl-2 border-l border-slate-200/80 dark:border-slate-800 shrink-0">
                <div className="hidden xl:block text-right max-w-[125px]">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {sessionUser.displayName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {sessionUser.isAdmin ? 'Admin' : sessionUser.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title={copy.nav.signOut}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#111622] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{copy.nav.signOut}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 active:scale-[0.98] disabled:opacity-60 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer shadow-sm shadow-blue-600/20"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingIn ? copy.nav.signingIn : copy.nav.signInGoogle}</span>
              </button>
            )}
          </div>

          {/* Kontrol Mobile & Tablet (< lg): ID|EN + Theme + Drawer Menu */}
          <div className="lg:hidden flex items-center gap-1.5 shrink-0">
            {renderLanguageToggle(true)}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? copy.nav.themeLight : copy.nav.themeDark}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={copy.nav.menuOpen}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-[#111622] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bilah Pencarian Desktop yang Dapat Dibuka Tanpa Mengganggu Navbar */}
        <AnimatePresence initial={false}>
          {desktopSearchOpen && (
            <motion.div
              key="desktop-search-bar"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
              className="hidden lg:block overflow-hidden border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0B0F18]/95"
            >
              <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
                <SearchBarWithHistory
                  value={searchQuery}
                  onChange={(nextVal) => {
                    onSearchChange(nextVal);
                    handleSearchNavigate();
                  }}
                  onSubmitQuery={() => {
                    handleSearchNavigate();
                    setDesktopSearchOpen(false);
                  }}
                  placeholder={copy.nav.searchPlaceholder}
                  ariaLabel={copy.nav.searchPlaceholder}
                  containerClassName="relative flex-1"
                  inputClassName="w-full h-10 pl-10 pr-9 rounded-xl bg-slate-100/90 dark:bg-[#111622] border border-slate-200/90 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#141A29] focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <button
                  type="button"
                  onClick={() => setDesktopSearchOpen(false)}
                  className="h-10 px-3 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {copy.nav.searchClose}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Slide-Over Mobile & Tablet Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={copy.nav.navigationSection}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
              className="absolute inset-y-0 right-0 w-full max-w-[340px] bg-white dark:bg-[#0D111A] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Header Drawer */}
              <div className="px-5 h-[68px] border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                      {displayBrand}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      binamandiri.my.id
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={copy.nav.menuClose}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Isi Drawer Scrollable */}
              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
                <SearchBarWithHistory
                  value={searchQuery}
                  onChange={(nextVal) => {
                    onSearchChange(nextVal);
                    handleSearchNavigate();
                  }}
                  onSubmitQuery={() => {
                    handleSearchNavigate();
                    setMobileMenuOpen(false);
                  }}
                  placeholder={copy.nav.searchPlaceholder}
                  ariaLabel={copy.nav.searchPlaceholder}
                  containerClassName="relative w-full"
                  inputClassName="w-full h-11 pl-10 pr-9 rounded-xl bg-slate-100 dark:bg-[#111622] border border-slate-200 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#141A29] focus:border-blue-500 focus:outline-none"
                />

                <div className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                    {copy.nav.navigationSection}
                  </p>
                  <nav className="flex flex-col gap-1">
                    {allDrawerNav.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => {
                          onNavigate(item.path);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between transition-colors cursor-pointer ${
                          item.active
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <span>{item.label}</span>
                        {typeof item.count === 'number' && (
                          <span className="font-mono text-xs tabular-nums text-blue-600 dark:text-blue-400">
                            {item.count}
                          </span>
                        )}
                      </button>
                    ))}
                  </nav>
                </div>

                <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {copy.nav.preferencesSection}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {lang === 'en' ? 'Language' : 'Bahasa'}
                    </span>
                    {renderLanguageToggle(false)}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {lang === 'en' ? 'Install PWA' : 'Pasang Aplikasi'}
                    </span>
                    <PWAInstallButton variant="header" onToast={onToast} />
                  </div>
                </div>
              </div>

              {/* Footer Akun di Drawer */}
              <div className="p-5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090C12]/80 shrink-0">
                {sessionUser ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {sessionUser.displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                        {sessionUser.isAdmin && (
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        )}
                        <span className="truncate">{sessionUser.email}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                    >
                      {copy.nav.signOut}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleLogin();
                      setMobileMenuOpen(false);
                    }}
                    disabled={signingIn}
                    className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    {signingIn ? copy.nav.signingIn : copy.nav.signInGoogle}
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
