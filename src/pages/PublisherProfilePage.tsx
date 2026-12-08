import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  ExternalLink,
  Globe2,
  Mail,
  MapPin,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { BookCoverArtwork } from '../components/BookCoverArtwork';
import { SeoHead } from '../components/SeoHead';
import { useLanguage } from '../context/LanguageContext';
import { PUBLISHER_INFO } from '../data/translations';
import { formatIDR, formatUSD, type Product } from '../types/marketplace';
import { EDITORIAL_EASE } from '../utils/motion';

interface PublisherProfilePageProps {
  products: Product[];
  storeName?: string;
  onBack: () => void;
  onViewProduct: (product: Product) => void;
  onOpenPolicy: (tab: 'privacy' | 'terms' | 'delivery') => void;
}

export function PublisherProfilePage({
  products,
  storeName,
  onBack,
  onViewProduct,
  onOpenPolicy,
}: PublisherProfilePageProps) {
  const { lang } = useLanguage();
  const brand = storeName || PUBLISHER_INFO.name;

  const seoTitle =
    lang === 'en'
      ? `Publisher & Author Profile — ${brand}`
      : `Profil Penerbit & Penulis — ${brand}`;

  const seoDescription =
    lang === 'en'
      ? `Official publisher profile of ${brand} (${PUBLISHER_INFO.domain}) and author ${PUBLISHER_INFO.authorName} (ORCID ${PUBLISHER_INFO.orcidId}). Literary works, ISBN editions, and studio MP3 audiobooks.`
      : `Profil resmi penerbit buku & literasi digital ${brand} (${PUBLISHER_INFO.domain}) serta penulis ${PUBLISHER_INFO.authorName} (ORCID ${PUBLISHER_INFO.orcidId}).`;

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${PUBLISHER_INFO.domain}/#publisher`,
        name: PUBLISHER_INFO.name,
        url: PUBLISHER_INFO.domain,
        email: PUBLISHER_INFO.email,
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Jl. Martono No. 05, Desa Tunggal Rahayu Jaya, Kec. Teluk Belengkong',
          addressLocality: 'Kab. Indragiri Hilir',
          addressRegion: 'Riau',
          postalCode: '29258',
          addressCountry: 'ID',
        },
      },
      {
        '@type': 'Person',
        '@id': `${PUBLISHER_INFO.domain}/#author`,
        name: PUBLISHER_INFO.authorName,
        sameAs: [PUBLISHER_INFO.orcidUrl],
        affiliation: {
          '@id': `${PUBLISHER_INFO.domain}/#publisher`,
        },
      },
    ],
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20 space-y-10">
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        siteName={brand}
        canonicalPath="/tentang"
        structuredData={structuredData}
      />

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {lang === 'en' ? 'Back to Catalog' : 'Kembali ke Katalog'}
        </button>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          binamandiri.my.id
        </span>
      </div>

      {/* Hero Editorial Penerbit */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
        className="rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-[#111622] p-7 sm:p-10 space-y-6 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)]"
      >
        <div className="space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
            <Building2 className="w-4 h-4" />
            <span>
              {lang === 'en'
                ? 'Official Book Publisher & Digital Literacy House'
                : 'Penerbit Buku & Literasi Digital Resmi'}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-tight">
            {brand}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'en'
              ? 'Bina Mandiri Press is an independent book and digital literacy publisher based in Indragiri Hilir, Riau, Indonesia. We publish original literary fiction, social reflections, bilingual editions, and studio-mastered MP3 audiobooks for both Indonesian and international readers — distributed transparently through official global channels (Amazon.com KDP, Lulu.com) and our verified direct catalog at binamandiri.my.id.'
              : 'Bina Mandiri Press adalah penerbit buku dan rumah literasi digital independen yang berkedudukan di Indragiri Hilir, Riau, Indonesia. Kami menerbitkan karya fiksi sastra, refleksi sosial-keluarga, edisi buku ber-ISBN terverifikasi ORCID, serta produksi Audiobook MP3 studio bagi pembaca Indonesia maupun internasional melalui kanal resmi Amazon.com, Lulu.com, dan katalog langsung binamandiri.my.id.'}
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'en' ? 'Authentic Catalog & Rights' : 'Katalog Orisinal & Hak Cipta'}
              </p>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {lang === 'en'
                  ? 'Every title lists verifiable bibliographic data, ISBN/ASIN metadata, and compliant distribution rights.'
                  : 'Setiap terbitan mencantumkan data bibliografi resmi, nomor ISBN/ASIN, serta kepatuhan distribusi internasional.'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Globe2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'en' ? 'Indonesia & Global Reach' : 'Jangkauan Lokal & Global'}
              </p>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {lang === 'en'
                  ? 'English editions on Amazon.com; Indonesian eBooks and MP3 audiobooks via verified IDR transfer & worldwide channels.'
                  : 'Edisi bahasa Inggris hadir di Amazon.com; eBook Indonesia dan Audiobook MP3 tersedia dalam IDR serta jalur global.'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Award className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'en' ? 'ORCID Author Verification' : 'Verifikasi Penulis ORCID'}
              </p>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {lang === 'en'
                  ? 'Select editions embed a scannable ORCID QR code linking directly to the author’s public scholarly & literary registry.'
                  : 'Edisi cetak & digital pilihan dilengkapi QR ORCID yang terhubung langsung ke registri publik penulis.'}
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Profil Penulis & Alamat Sekretariat */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-[#111622] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/10 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                {lang === 'en' ? 'Principal Author' : 'Profil Penulis Utama'}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {PUBLISHER_INFO.authorName}
              </h2>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'en'
              ? 'Indro Dt. Karyanto, S.H., M.Pd. is an Indonesian writer, educator, and legal scholar whose fiction and essays explore institutional integrity, quiet rural resilience, domestic ethics, and the everyday dignity of teachers and public servants in coastal Riau and across Indonesia.'
              : 'Indro Dt. Karyanto, S.H., M.Pd. adalah penulis, pendidik, dan akademisi hukum asal Riau yang menulis karya fiksi sosial, sastra keluarga, dan refleksi moralitas publik. Karya-karyanya memotret kejujuran di balik birokrasi, pengabdian guru honorer di tepi jembatan desa, serta dinamika batin rumah tangga Indonesia.'}
          </p>

          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                ORCID iD {lang === 'en' ? '(Verified Author Record)' : '(Identitas Penulis Terverifikasi)'}
              </p>
              <p className="font-mono text-xs text-emerald-800 dark:text-emerald-200">
                {PUBLISHER_INFO.orcidUrl}
              </p>
            </div>
            <a
              href={PUBLISHER_INFO.orcidUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <span>{lang === 'en' ? 'Open ORCID' : 'Lihat ORCID'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        <aside className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-[#111622] p-6 sm:p-7 space-y-5">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'en' ? 'Secretariat & Official Contact' : 'Sekretariat & Kontak Resmi'}
          </h2>

          <dl className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1" />
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Official Editorial & Support Email' : 'Email Resmi Redaksi & Layanan'}
                </dt>
                <dd className="mt-0.5">
                  <a
                    href={`mailto:${PUBLISHER_INFO.email}`}
                    className="font-mono text-xs sm:text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    {PUBLISHER_INFO.email}
                  </a>
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1" />
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Publisher Secretariat Address' : 'Alamat Sekretariat Penerbit'}
                </dt>
                <dd className="mt-0.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {PUBLISHER_INFO.address}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Globe2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1" />
              <div>
                <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'en' ? 'Official Domain' : 'Domain Resmi'}
                </dt>
                <dd className="mt-0.5 font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                  {PUBLISHER_INFO.domain}
                </dd>
              </div>
            </div>
          </dl>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-x-4 gap-y-2 text-xs">
            <button
              type="button"
              onClick={() => onOpenPolicy('privacy')}
              className="text-blue-700 dark:text-blue-400 hover:underline font-medium cursor-pointer"
            >
              {lang === 'en' ? 'Privacy Policy' : 'Kebijakan Privasi'}
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('terms')}
              className="text-blue-700 dark:text-blue-400 hover:underline font-medium cursor-pointer"
            >
              {lang === 'en' ? 'Terms of Service' : 'Syarat & Ketentuan'}
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('delivery')}
              className="text-blue-700 dark:text-blue-400 hover:underline font-medium cursor-pointer"
            >
              {lang === 'en' ? 'Digital Delivery & Refund' : 'Pengiriman & Pengembalian'}
            </button>
          </div>
        </aside>
      </div>

      {/* Daftar Katalog Resmi Terbitan */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50">
              {lang === 'en' ? 'Official Published Catalog' : 'Katalog Terbitan Resmi'}
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {products.length} {lang === 'en' ? 'titles' : 'judul'}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((item) => {
            const isAmazon = item.fulfillmentType === 'amazon_kdp';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewProduct(item)}
                className="group text-left rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-[#111622] p-4 flex items-start gap-3.5 hover:border-blue-500/50 transition-colors cursor-pointer"
              >
                <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0">
                  <BookCoverArtwork product={item} variant="compact" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                    {item.category}
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    {item.name}
                  </h3>
                  {item.isbn && (
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      ISBN {item.isbn}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {isAmazon || (lang === 'en' && item.priceUsd)
                        ? formatUSD(item.priceUsd || 9.99)
                        : formatIDR(item.price)}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
