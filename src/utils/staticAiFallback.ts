import {
  STATIC_CATALOG_PRODUCTS,
  getStaticProductByIdOrSlug,
} from '../data/catalog';
import { formatIDR, formatUSD, type Product } from '../types/marketplace';

type DetectedLang = 'id' | 'en';

function getUiLanguage(): DetectedLang {
  if (typeof document !== 'undefined' && document.documentElement.lang === 'en') {
    return 'en';
  }
  try {
    const saved = window.localStorage.getItem('bmp_lang');
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'id';
}

function detectQueryLang(text: string): DetectedLang {
  const lower = text.toLowerCase();
  const enHints = [
    'how',
    'what',
    'where',
    'buy',
    'book',
    'novel',
    'english',
    'amazon',
    'kindle',
    'paperback',
    'worldwide',
    'international',
    'shipping',
    'download',
    'refund',
    'price',
    'usd',
    'teacher',
    'honesty',
    'marriage',
    'soundtrack',
    'audio',
    'author',
  ];
  const idHints = [
    'bagaimana',
    'berapa',
    'dimana',
    'beli',
    'buku',
    'bahasa',
    'unduh',
    'tautan',
    'transfer',
    'rekening',
    'bukti',
    'harga',
    'rupiah',
    'guru',
    'honorer',
    'pernikahan',
    'langkah',
    'penulis',
    'penerbit',
    'apakah',
    'siapa',
  ];

  let enScore = 0;
  let idScore = 0;
  for (const w of enHints) {
    if (lower.includes(w)) enScore += 1;
  }
  for (const w of idHints) {
    if (lower.includes(w)) idScore += 1;
  }

  if (enScore > idScore) return 'en';
  if (idScore > enScore) return 'id';
  return getUiLanguage();
}

const TOKEN_SYNONYMS: Record<string, string[]> = {
  english: ['inggris', 'amazon', 'kdp', 'paperback', 'kindle', 'international', 'global', 'usd'],
  inggris: ['english', 'amazon', 'kdp', 'paperback', 'kindle'],
  bureaucracy: ['birokrasi', 'paper', 'honesty', 'kejujuran', 'five', 'working', 'days', 'loket'],
  birokrasi: ['bureaucracy', 'honesty', 'kejujuran', 'five', 'working', 'days', 'sabar'],
  honesty: ['kejujuran', 'jujur', 'five', 'working', 'days', 'patience'],
  teacher: ['guru', 'honorer', 'honorary', 'bridge', 'jembatan', 'education', 'pendidikan'],
  guru: ['teacher', 'honorer', 'honorary', 'bridge', 'jembatan', 'murid'],
  bridge: ['jembatan', 'river', 'sungai', 'honorary', 'teacher'],
  marriage: ['pernikahan', 'rumah tangga', 'keluarga', 'hubungan', 'kepastian', 'psikologis'],
  pernikahan: ['marriage', 'keluarga', 'rumah tangga', 'hubungan', 'kepastian'],
  romance: ['romansa', 'kenangan', 'dermaga', 'penantian', 'langkah', 'kaki', 'melayu'],
  audiobook: ['audio', 'mp3', 'zip', 'dual-voice', 'track', 'suara', 'ost', 'lagu', 'soundtrack'],
  audio: ['audiobook', 'mp3', 'zip', 'dual-voice', 'ost', 'soundtrack'],
  ost: ['melayu', 'lagu', 'soundtrack', 'senja', 'dermaga', 'parit enam', 'audiobook'],
  melayu: ['ost', 'senja', 'dermaga', 'parit enam', 'audiobook', 'langkah'],
  lulu: ['cetak', 'print', 'indonesia', 'orcid', 'langkah', 'pernikahan'],
  orcid: ['indro', 'karyanto', 'edisi lengkap', 'langkah', 'pernikahan'],
};

function expandTokens(raw: string): string[] {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const expanded = new Set<string>(base);
  for (const token of base) {
    const syns = TOKEN_SYNONYMS[token];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

function scoreProduct(product: Product, tokens: string[], rawLower: string): number {
  const haystack = [
    product.name,
    product.slug,
    product.author || '',
    product.isbn || '',
    product.asin || '',
    product.category,
    product.format,
    product.description,
    product.descriptionEn || '',
    product.sampleExcerpt || '',
    product.sampleExcerptEn || '',
    product.inLanguage === 'en' ? 'english inggris amazon kdp' : 'indonesia lokal idr',
    product.fulfillmentType === 'amazon_kdp' ? 'amazon kdp paperback kindle worldwide' : 'direct download ebook pdf mp3 worldwide',
  ]
    .join(' ')
    .toLowerCase();

  let score = 0;
  if (rawLower.length >= 3 && haystack.includes(rawLower)) {
    score += 45;
  }
  for (const token of tokens) {
    if (product.name.toLowerCase().includes(token)) score += 20;
    else if ((product.isbn || '').toLowerCase().includes(token) || (product.asin || '').toLowerCase().includes(token)) score += 35;
    else if (product.category.toLowerCase().includes(token)) score += 14;
    else if (haystack.includes(token)) score += 9;
  }
  return score;
}

export function fallbackAiSearchCatalog(query: string) {
  const lang = detectQueryLang(query);
  const rawLower = query.trim().toLowerCase();
  const tokens = expandTokens(query);

  const scored = STATIC_CATALOG_PRODUCTS.map((p) => ({
    product: p,
    score: scoreProduct(p, tokens, rawLower),
  }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const topItems = scored.length > 0 ? scored.slice(0, 6) : STATIC_CATALOG_PRODUCTS.map((p) => ({ product: p, score: 35 }));
  const maxScore = Math.max(...topItems.map((t) => t.score), 1);

  const topCategory = scored[0]?.product.category || '';
  const detectedTopics = Array.from(
    new Set(
      topItems
        .slice(0, 3)
        .map((t) => t.product.category)
        .concat(
          topItems.some((t) => t.product.fulfillmentType === 'amazon_kdp')
            ? ['Amazon.com KDP']
            : []
        )
    )
  ).slice(0, 4);

  return {
    query,
    intentSummary:
      lang === 'en'
        ? scored.length > 0
          ? `Found ${scored.length} official Bina Mandiri Press title(s) matching "${query.trim()}" across English Amazon KDP editions, Indonesian ISBN books, and studio MP3 audiobooks.`
          : `Showing all ${STATIC_CATALOG_PRODUCTS.length} official Bina Mandiri Press titles so you can browse available ISBN books and studio MP3 audiobooks.`
        : scored.length > 0
        ? `Ditemukan ${scored.length} karya resmi Bina Mandiri Press yang relevan dengan "${query.trim()}" berdasarkan tema, format, dan nomor ISBN.`
        : `Menampilkan seluruh ${STATIC_CATALOG_PRODUCTS.length} katalog resmi Bina Mandiri Press agar Anda dapat memilih novel ber-ISBN dan paket audiobook yang sesuai.`,
    suggestedCategory: topCategory,
    detectedTopics,
    matches: topItems.map(({ product, score }) => {
      const normalizedScore = Math.min(99, Math.max(55, Math.round((score / maxScore) * 96)));
      const reason =
        lang === 'en'
          ? product.fulfillmentType === 'amazon_kdp'
            ? `Official English ISBN ${product.isbn || ''} edition by ${product.author || 'Indro Dt. Karyanto'}, available on Amazon.com (${product.format}).`
            : `${product.category} (${product.format}) by ${product.author || 'Indro Dt. Karyanto'} — available in IDR and Worldwide USD.`
          : product.fulfillmentType === 'amazon_kdp'
          ? `Edisi resmi bahasa Inggris (ISBN ${product.isbn || '-'}) karya ${product.author || 'Indro Dt. Karyanto'}, tersedia di Amazon.com.`
          : `${product.category} (${product.format}) karya ${product.author || 'Indro Dt. Karyanto'} — tersedia unduhan digital lokal & jalur global.`;

      return {
        productId: product.id,
        relevanceScore: normalizedScore,
        reason,
      };
    }),
  };
}

export function fallbackAskStoreFaq(question: string) {
  const lang = detectQueryLang(question);
  const q = question.toLowerCase();
  const storeName = 'Bina Mandiri Press';
  const answeredAt = new Date().toISOString();

  if (q.includes('amazon') || q.includes('kdp') || q.includes('kindle') || q.includes('paperback')) {
    return {
      policyTopic: lang === 'en' ? 'Amazon KDP Select Exclusivity' : 'Eksklusivitas Amazon KDP',
      answer:
        lang === 'en'
          ? 'Five Working Days (ISBN 979-8-1501-3925-1) and The Honorary Teacher at the End of the Bridge (ISBN 979-8-1486-4791-1, ASIN B0HV1W7TZF) are distributed through Amazon.com. In strict compliance with Amazon KDP Select exclusivity, direct eBook downloads are never offered outside Amazon—please use the "Buy on Amazon.com" button on each book page.'
          : 'Novel Five Working Days (ISBN 979-8-1501-3925-1) dan The Honorary Teacher at the End of the Bridge (ISBN 979-8-1486-4791-1, ASIN B0HV1W7TZF) didistribusikan resmi melalui Amazon.com. Demi kepatuhan 100% pada eksklusivitas Amazon KDP Select, tidak ada unduhan eBook langsung di luar Amazon.',
      relatedQuestions:
        lang === 'en'
          ? [
              'How can international readers order MP3 audiobooks in USD?',
              'How can I verify the author ORCID and publisher details?',
            ]
          : [
              'Bagaimana cara pembaca luar negeri memesan audiobook atau buku?',
              'Bagaimana memverifikasi keaslian ISBN dan profil penulis?',
            ],
      storeName,
      answeredAt,
    };
  }

  if (
    q.includes('worldwide') ||
    q.includes('international') ||
    q.includes('luar negeri') ||
    q.includes('global') ||
    q.includes('usd') ||
    q.includes('paypal') ||
    q.includes('lulu') ||
    q.includes('email')
  ) {
    return {
      policyTopic: lang === 'en' ? 'Global Orders (PayPal USD & Lulu)' : 'Pemesanan Global (PayPal USD & Lulu)',
      answer:
        lang === 'en'
          ? 'International readers can buy our English novels directly on Amazon.com, order Indonesian print editions via Lulu.com, or switch to EN mode and click "Buy Worldwide via PayPal" ($4.99 USD for eBooks / $6.99 USD for Studio MP3 Audiobooks). Include the book title in your PayPal note or forward your receipt to support@binamandiri.my.id to receive your private download link within 24 hours.'
          : 'Pembaca global dapat membeli novel Inggris langsung di Amazon.com, edisi cetak Indonesia di Lulu.com, atau beralih ke mode EN untuk membayar dalam USD melalui PayPal ("Buy Worldwide via PayPal"). Sertakan judul buku di catatan PayPal atau kirim bukti bayar ke support@binamandiri.my.id untuk menerima tautan unduhan privat dalam 24 jam.',
      relatedQuestions:
        lang === 'en'
          ? [
              'Why are Five Working Days and The Honorary Teacher on Amazon.com?',
              'What is the digital delivery and refund policy?',
            ]
          : [
              'Mengapa buku Inggris diarahkan ke Amazon.com?',
              'Bagaimana kebijakan pengembalian dana untuk produk digital?',
            ],
      storeName,
      answeredAt,
    };
  }

  if (
    q.includes('link') ||
    q.includes('tautan') ||
    q.includes('2 menit') ||
    q.includes('2-minute') ||
    q.includes('expired') ||
    q.includes('kedaluwarsa') ||
    q.includes('unduh') ||
    q.includes('download')
  ) {
    return {
      policyTopic: lang === 'en' ? 'Private Download Security' : 'Keamanan Tautan Unduhan',
      answer:
        lang === 'en'
          ? 'For direct digital purchases (Indonesian eBooks & MP3 audiobooks), each signed download link is locked to your Google account and expires after 2 minutes (120 seconds) to prevent unauthorized sharing. If a link expires, simply return to My Library and generate a fresh link anytime at no extra cost.'
          : 'Untuk pembelian unduhan langsung (eBook lokal & Audiobook MP3), setiap tautan unduhan privat terikat ke akun Google Anda dan berlaku maksimal 2 menit (120 detik) demi keamanan berkas. Jika waktu habis, Anda selalu dapat membuat tautan baru dari menu Pustaka kapan saja tanpa biaya tambahan.',
      relatedQuestions:
        lang === 'en'
          ? [
              'How does manual IDR bank transfer verification work?',
              'How can I contact official publisher support?',
            ]
          : [
              'Bagaimana alur verifikasi transfer manual IDR & QRIS?',
              'Bagaimana menghubungi layanan resmi Bina Mandiri Press?',
            ],
      storeName,
      answeredAt,
    };
  }

  if (q.includes('orcid') || q.includes('isbn') || q.includes('author') || q.includes('penulis') || q.includes('alamat') || q.includes('publisher') || q.includes('penerbit')) {
    return {
      policyTopic: lang === 'en' ? 'Official Publisher & Author ORCID' : 'Identitas Penerbit & ORCID Penulis',
      answer:
        lang === 'en'
          ? 'Bina Mandiri Press (https://binamandiri.my.id) is the official publisher of Indro Dt. Karyanto, S.H., M.Pd. (ORCID: https://orcid.org/0009-0006-2594-5336). Official secretariat: Jl. Martono No. 05, Desa Tunggal Rahayu Jaya, Kec. Teluk Belengkong, Kab. Indragiri Hilir, Riau 29258, Indonesia. Contact: support@binamandiri.my.id.'
          : 'Bina Mandiri Press (https://binamandiri.my.id) adalah penerbit resmi karya Indro Dt. Karyanto, S.H., M.Pd. dengan rekam kepengarangan ORCID terverifikasi (https://orcid.org/0009-0006-2594-5336). Sekretariat: Jl. Martono No. 05, Desa Tunggal Rahayu Jaya, Kec. Teluk Belengkong, Kab. Indragiri Hilir, Riau 29258. Kontak: support@binamandiri.my.id.',
      relatedQuestions:
        lang === 'en'
          ? [
              'Which titles are available on Amazon.com?',
              'How do international readers buy MP3 audiobooks?',
            ]
          : [
              'Judul mana saja yang tersedia di Amazon.com?',
              'Bagaimana cara pembaca luar negeri memesan audiobook?',
            ],
      storeName,
      answeredAt,
    };
  }

  return {
    policyTopic: lang === 'en' ? 'Ordering & Verification Policy' : 'Kebijakan Pembelian & Verifikasi',
    answer:
      lang === 'en'
        ? 'Bina Mandiri Press serves both global and Indonesian readers: English novels are purchased directly on Amazon.com (Paperback & Kindle), while Indonesian eBooks and Studio Dual-Voice MP3 Audiobooks support Worldwide USD / Lulu.com or manual IDR bank transfer & QRIS verification with private 2-minute links. Need help? Email support@binamandiri.my.id.'
        : 'Bina Mandiri Press melayani pembaca Indonesia dan global: novel berbahasa Inggris dibeli resmi melalui Amazon.com (Paperback & Kindle), sedangkan eBook Indonesia ber-ISBN dan Paket Audiobook MP3 mendukung transfer bank/QRIS manual IDR (dengan tautan privat 2 menit setelah verifikasi admin) maupun jalur global USD/Lulu.com. Bantuan resmi: support@binamandiri.my.id.',
    relatedQuestions:
      lang === 'en'
        ? [
            'Why are Five Working Days and The Honorary Teacher directed to Amazon.com?',
            'How do international readers purchase MP3 audiobooks?',
          ]
        : [
            'Mengapa novel bahasa Inggris diarahkan ke Amazon.com?',
            'Bagaimana jika tautan unduhan 2 menit sudah kedaluwarsa?',
          ],
    storeName,
    answeredAt,
  };
}

export function fallbackChatAssistant(message: string) {
  const lang = detectQueryLang(message);
  const tokens = expandTokens(message);
  const rawLower = message.trim().toLowerCase();

  const scored = STATIC_CATALOG_PRODUCTS.map((product) => ({
    product,
    score: scoreProduct(product, tokens, rawLower),
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const recommendedProducts: Product[] =
    scored.length > 0
      ? scored.slice(0, 3).map((s) => s.product)
      : STATIC_CATALOG_PRODUCTS.slice(0, 3);

  const isPolicyQuestion =
    /amazon|kdp|transfer|qris|bayar|payment|worldwide|usd|refund|tautan|link|orcid|alamat|email|kontak|contact|lulu/i.test(
      rawLower
    );

  let reply: string;
  if (isPolicyQuestion) {
    reply = fallbackAskStoreFaq(message).answer;
  } else if (scored.length > 0) {
    const titles = recommendedProducts.map((p) => `"${p.name}"`).join(', ');
    reply =
      lang === 'en'
        ? `Based on your interest, I recommend exploring ${titles} from the official Bina Mandiri Press catalog. You can preview Chapter 1 directly on each book page, buy English KDP titles on Amazon.com, or order Indonesian eBooks & Studio MP3 Audiobooks via Worldwide USD or Indonesian IDR checkout.`
        : `Berdasarkan kebutuhan Anda, berikut karya resmi Bina Mandiri Press yang paling relevan: ${titles}. Anda dapat membaca cuplikan Bab 1 di halaman detail tiap buku, membeli novel Inggris di Amazon.com, atau memesan eBook Indonesia & Audiobook MP3 melalui jalur lokal IDR maupun global USD.`;
  } else {
    reply =
      lang === 'en'
        ? 'Welcome to Bina Mandiri Press! We publish 2 English literary novels on Amazon.com (Five Working Days & The Honorary Teacher at the End of the Bridge), 2 Indonesian ISBN books with ORCID QR verification, and 2 Studio Dual-Voice MP3 Audiobook bundles. Here are featured titles to start with:'
        : 'Selamat datang di Bina Mandiri Press! Kami menerbitkan 2 novel berbahasa Inggris di Amazon.com (Five Working Days & The Honorary Teacher at the End of the Bridge), 2 buku Indonesia ber-ISBN + QR ORCID, serta 2 paket Audiobook MP3 Studio Dual-Voice. Berikut judul pilihan untuk Anda:';
  }

  return {
    reply,
    recommendedProducts,
    suggestedPrompts:
      lang === 'en'
        ? [
            'Recommend an English novel on Amazon.com',
            'Which MP3 audiobook includes the Malay Pop OST?',
            'How do international readers order in USD?',
          ]
        : [
            'Rekomendasikan novel berbahasa Inggris di Amazon.com',
            'Audiobook mana yang punya bonus OST Pop Melayu?',
            'Bagaimana cara pemesanan untuk pembaca luar negeri?',
          ],
    storeName: 'Bina Mandiri Press',
  };
}

export function fallbackProductAiInsights(idOrSlug: string, question?: string) {
  const product = getStaticProductByIdOrSlug(idOrSlug) || STATIC_CATALOG_PRODUCTS[0];
  const lang = question ? detectQueryLang(question) : getUiLanguage();
  const isAmazon = product.fulfillmentType === 'amazon_kdp';
  const isAudio = product.category.toLowerCase().includes('audio');

  if (question && question.trim()) {
    const q = question.toLowerCase();
    let answer: string;

    if (q.includes('amazon') || q.includes('kdp') || q.includes('beli') || q.includes('buy') || q.includes('harga') || q.includes('price')) {
      if (isAmazon) {
        answer =
          lang === 'en'
            ? `"${product.name}" (ISBN ${product.isbn || 'verified'}) is published via Amazon KDP (${product.format}) priced at ${formatUSD(product.priceUsd || 9.99)}${product.kindlePriceUsd ? ` Paperback / ${formatUSD(product.kindlePriceUsd)} Kindle` : ''}. Click "Buy on Amazon.com" to order worldwide in full compliance with KDP Select exclusivity.`
            : `"${product.name}" (ISBN ${product.isbn || 'resmi'}) diterbitkan melalui Amazon KDP (${product.format}) dengan harga ${formatUSD(product.priceUsd || 9.99)}${product.kindlePriceUsd ? ` (Paperback) / ${formatUSD(product.kindlePriceUsd)} (Kindle)` : ''}. Klik tombol "Buy on Amazon.com" untuk pemesanan global resmi.`;
      } else {
        answer =
          lang === 'en'
            ? `"${product.name}" is priced at ${formatUSD(product.priceUsd || 4.99)} (estimated USD for worldwide readers) or ${formatIDR(product.price)} for Indonesian manual bank transfer/QRIS checkout.${product.luluUrl ? ' A global print edition is also accessible via Lulu.com.' : ''} Contact support@binamandiri.my.id for assisted international orders.`
            : `"${product.name}" tersedia dengan harga ${formatIDR(product.price)} (transfer bank/QRIS manual lokal dengan verifikasi admin) atau estimasi ${formatUSD(product.priceUsd || 4.99)} untuk pembaca global.${product.luluUrl ? ' Edisi cetak global juga tersedia di Lulu.com.' : ''}`;
      }
    } else if (q.includes('format') || q.includes('aplikasi') || q.includes('buka') || q.includes('open') || q.includes('device') || q.includes('app')) {
      if (isAmazon) {
        answer =
          lang === 'en'
            ? `Available in ${product.format}. The Paperback ships internationally via Amazon, and the Kindle edition opens in any Kindle e-reader or the free Kindle app on iOS, Android, macOS, and Windows.`
            : `Tersedia dalam format ${product.format}. Edisi cetak Paperback dikirim langsung oleh Amazon, sedangkan edisi Kindle dapat dibaca melalui perangkat Kindle maupun aplikasi Kindle gratis di Android, iOS, macOS, dan Windows.`;
      } else if (isAudio) {
        answer =
          lang === 'en'
            ? `Delivered as ${product.format} (${product.durationLabel || '12 Tracks, 4.1 Hours'}). Unzip on Android, iPhone (Files app), Windows, or macOS and play with any standard MP3 audio player, car stereo, or media app.`
            : `Dikemas dalam format ${product.format} (${product.durationLabel || '12 Track, 4,1 Jam'}). Cukup ekstrak arsip ZIP di HP Android, iPhone, laptop Windows/Mac, lalu putar di pemutar musik MP3 bawaan maupun audio mobil.`;
      } else {
        answer =
          lang === 'en'
            ? `Delivered as ${product.format} (${product.pageCount || 140} pages) with verified author ORCID QR. Opens seamlessly in Adobe Acrobat, Apple Books, Google Drive PDF Viewer, Chrome, or any mobile/desktop PDF reader.`
            : `Dikemas dalam format ${product.format} lengkap dengan QR ORCID penulis. Dapat langsung dibuka menggunakan Adobe Reader, Apple Books, Google Drive, WPS, maupun browser di HP dan laptop tanpa perangkat lunak khusus.`;
      }
    } else {
      answer =
        lang === 'en'
          ? `${product.descriptionEn || product.description} Written by ${product.author || 'Indro Dt. Karyanto'}${product.isbn ? ` (ISBN ${product.isbn})` : ''}, suitable for both first-time and seasoned readers of literary fiction and reflective works.`
          : `${product.description} Karya ${product.author || 'Indro Dt. Karyanto'}${product.isbn ? ` (ISBN ${product.isbn})` : ''}, cocok dinikmati baik oleh pembaca baru maupun penikmat sastra reflektif.`;
    }

    return {
      mode: 'question' as const,
      question,
      answer,
      followUpQuestions:
        lang === 'en'
          ? [
              `What devices or apps can open ${product.format}?`,
              isAmazon
                ? 'How do I order the Paperback or Kindle edition on Amazon.com?'
                : 'How do international readers purchase this edition in USD?',
            ]
          : [
              `Aplikasi apa yang dibutuhkan untuk membuka format ${product.format}?`,
              isAmazon
                ? 'Bagaimana cara membeli edisi Paperback atau Kindle di Amazon.com?'
                : 'Bagaimana alur pembelian lokal IDR vs pembaca global USD?',
            ],
    };
  }

  return {
    mode: 'summary' as const,
    targetAudience:
      lang === 'en'
        ? isAmazon
          ? 'Global readers of literary social realism, educators, and international collectors seeking authentic Indonesian voices in English.'
          : isAudio
          ? 'Listeners who enjoy immersive Dual-Voice Indonesian storytelling during commutes, evening rest, or personal reflection.'
          : 'Readers of Indonesian literary fiction, family reflection, and collectors valuing verified ISBN & ORCID editions.'
        : isAmazon
        ? 'Pembaca global dan Indonesia yang menyukai novel sastra realis berbahasa Inggris, akademisi, serta kolektor buku ber-ISBN internasional.'
        : isAudio
        ? 'Pendengar yang ingin menikmati narasi studio Dual-Voice berkualitas tinggi saat berkendara, bersantai, atau refleksi malam.'
        : 'Pembaca sastra reflektif Indonesia, pemerhati keluarga, dan kolektor buku resmi ber-ISBN yang dilengkapi verifikasi QR ORCID.',
    keyHighlights:
      lang === 'en'
        ? [
            `Official Bina Mandiri Press catalog release by ${product.author || 'Indro Dt. Karyanto'}${product.isbn ? ` (ISBN ${product.isbn})` : ''}.`,
            isAmazon
              ? `Amazon.com worldwide distribution (${product.format}) with strict KDP Select compliance.`
              : `Format: ${product.format}${product.durationLabel ? ` · ${product.durationLabel}` : product.pageCount ? ` · ${product.pageCount} pages` : ''}.`,
            'Free Chapter 1 / tracklist preview available directly on this page before purchasing.',
          ]
        : [
            `Karya resmi katalog Bina Mandiri Press oleh ${product.author || 'Indro Dt. Karyanto'}${product.isbn ? ` (ISBN ${product.isbn})` : ''}.`,
            isAmazon
              ? `Distribusi global resmi melalui Amazon.com (${product.format}) dengan kepatuhan penuh KDP Select.`
              : `Spesifikasi: ${product.format}${product.durationLabel ? ` · ${product.durationLabel}` : product.pageCount ? ` · ${product.pageCount} halaman` : ''}.`,
            'Tersedia pratinjau gratis (Cuplikan Bab 1 / daftar track) sebelum Anda memutuskan membeli.',
          ],
    formatGuidance:
      lang === 'en'
        ? isAmazon
          ? 'Ordered directly on Amazon.com — ships globally in Paperback and syncs instantly to Kindle apps and e-readers.'
          : isAudio
          ? 'Standard MP3 files bundled in a single ZIP archive; compatible with Android, iOS, macOS, Windows, and car audio.'
          : 'Universal PDF Complete Edition with verified ORCID QR; readable on smartphones, tablets, laptops, and print-ready.'
        : isAmazon
        ? 'Dipesan langsung melalui Amazon.com — pengiriman global untuk Paperback dan sinkronisasi instan ke aplikasi/perangkat Kindle.'
        : isAudio
        ? 'Berkas MP3 standar dalam arsip ZIP; kompatibel dengan ponsel Android, iPhone, komputer Windows/Mac, dan audio mobil.'
        : 'PDF Edisi Lengkap + QR ORCID penulis; nyaman dibaca di ponsel, tablet, laptop, maupun pembaca PDF standar.',
    usageTip:
      lang === 'en'
        ? 'Use Reading Mode (with built-in Audio Narration) at the top of this page to sample the Chapter 1 excerpt distraction-free.'
        : 'Gunakan fitur Mode Membaca (lengkap dengan Audio Narasi) di atas untuk menikmati Cuplikan Bab 1 secara fokus tanpa gangguan.',
  };
}

export function fallbackSubscribeNewsletter(payload: { email: string; name?: string }) {
  const lang = getUiLanguage();
  const normalized = payload.email.trim().toLowerCase();
  const key = 'bmp_newsletter_local';
  let alreadySubscribed = false;

  try {
    const raw = window.localStorage.getItem(key);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (list.includes(normalized)) {
      alreadySubscribed = true;
    } else {
      list.push(normalized);
      window.localStorage.setItem(key, JSON.stringify(list.slice(-20)));
    }
  } catch {
    // Ignore storage errors
  }

  return {
    ok: true,
    alreadySubscribed,
    message:
      lang === 'en'
        ? alreadySubscribed
          ? 'This email is already saved for Bina Mandiri Press updates. For direct catalog inquiries, contact support@binamandiri.my.id.'
          : 'Thank you! Your email is saved for new Bina Mandiri Press ISBN & audiobook releases (direct desk: support@binamandiri.my.id).'
        : alreadySubscribed
        ? 'Email ini sudah terdaftar untuk pembaruan katalog Bina Mandiri Press. Untuk permintaan langsung, hubungi support@binamandiri.my.id.'
        : 'Terima kasih! Email Anda telah dicatat untuk info rilis buku ber-ISBN & audiobook terbaru Bina Mandiri Press (kontak resmi: support@binamandiri.my.id).',
  };
}
