import {
  DEFAULT_CATEGORIES,
  type Category,
  type Product,
  type StoreSettings,
} from '../types/marketplace';

export const STATIC_STORE_SETTINGS: StoreSettings = {
  storeName: 'Bina Mandiri Press',
  paymentInstructions:
    'Lakukan transfer sesuai nominal tagihan dan unggah bukti pembayaran (JPG, PNG, WEBP, atau PDF maks. 5 MB).',
  bankAccounts: [],
  qrisImage: '',
  contactWhatsApp: '',
};

export const STATIC_CATALOG_PRODUCTS: Product[] = [
  {
    id: 'five-working-days',
    name: 'Five Working Days: A Novel of Paper, Patience, and the Price of Honesty',
    slug: 'five-working-days',
    author: 'Indro Dt. Karyanto',
    isbn: '979-8-1501-3925-1',
    inLanguage: 'en',
    pageCount: 130,
    trimSize: '6 x 9 in',
    fulfillmentType: 'amazon_kdp',
    category: 'Novel Inggris',
    price: 209000,
    priceUsd: 12.99,
    kindlePriceUsd: 3.99,
    format: 'Paperback (130 hlm., 6x9 in) & Kindle eBook',
    sizeBytes: 0,
    thumbnailUrl: '',
    coverStyle: 'five-working-days',
    amazonUrl: 'https://www.amazon.com/s?k=979-8-1501-3925-1',
    hasFile: false,
    active: true,
    isDemo: false,
    description:
      'Novel fiksi sosial berbahasa Inggris karya Indro Dt. Karyanto tentang perjalanan lima hari kerja seorang warga biasa yang berhadapan dengan tumpukan berkas birokrasi, kesabaran yang diuji, dan harga yang harus dibayar ketika memilih tetap jujur tanpa jalan pintas. Diterbitkan dalam edisi Paperback (130 halaman, ukuran 6x9 inci) dan Kindle eBook melalui Amazon.com.',
    descriptionEn:
      'An English-language social-realist novel by Indro Dt. Karyanto following five working days in the life of an ordinary citizen navigating layers of administrative paperwork, quiet endurance, and the personal cost of refusing shortcuts. Available worldwide in Paperback (130 pages, 6 x 9 in) and Kindle eBook exclusively via Amazon.com.',
    sampleExcerpt:
      'Bab 1 — Senin, Loket Nomor Tiga\n\nDi atas meja kaca yang mulai kusam, map kuning itu kembali digeser ke tepi. "Kurang satu lembar surat pengantar asli, Pak. Kembali lagi besok sebelum pukul sepuluh." Ia memandangi jam dinding yang jarum detiknya bergerak pelan, lalu merapikan kembali berkas-berkas yang sudah difotokopi tiga rangkap sejak subuh. Di luar, hujan tipis mulai turun membasahi halaman kantor kecamatan, sementara seorang calo berbisik pelan di dekat tiang parkir: "Kalau mau selesai siang ini, gampang." Ia menggeleng singkat, memeluk map itu erat-erat di dadanya. Lima hari kerja baru saja dimulai.',
    sampleExcerptEn:
      'Chapter 1 — Monday, Counter Number Three\n\nAcross the worn glass counter, the yellow folder was slid back toward his fingertips. "Missing one original endorsement sheet, sir. Return tomorrow before ten." He glanced at the wall clock whose second hand moved with unhurried authority, then squared the triplicate photocopies he had prepared before dawn. Outside, a fine drizzle settled over the district courtyard while a broker leaned beside the parking pillar and murmured, "If you want the stamp by noon, it can be arranged." He shook his head quietly and held the folder close to his chest. Five working days had only just begun.',
    createdAt: '2026-06-01T08:00:00.000Z',
    updatedAt: '2026-06-01T08:00:00.000Z',
  },
  {
    id: 'honorary-teacher-end-of-the-bridge',
    name: 'The Honorary Teacher at the End of the Bridge',
    slug: 'honorary-teacher-end-of-the-bridge',
    author: 'Indro Dt. Karyanto',
    isbn: '979-8-1486-4791-1',
    asin: 'B0HV1W7TZF',
    inLanguage: 'en',
    trimSize: '6 x 9 in',
    fulfillmentType: 'amazon_kdp',
    category: 'Novel Inggris',
    price: 162000,
    priceUsd: 9.99,
    format: 'Paperback',
    sizeBytes: 0,
    thumbnailUrl: '',
    coverStyle: 'honorary-teacher',
    amazonUrl: 'https://www.amazon.com/dp/B0HV1W7TZF',
    hasFile: false,
    active: true,
    isDemo: false,
    description:
      'Kisah kemanusiaan yang hangat dan menyentuh tentang seorang guru honorer di wilayah tepian sungai dan jembatan kayu desa terpencil. Dengan upah seadanya dan akses yang terbatas, ia tetap menyeberangi jembatan setiap pagi demi menjaga nyala harapan pendidikan anak-anak pesisir. Tersedia secara global dalam edisi cetak Paperback di Amazon.com (ASIN: B0HV1W7TZF).',
    descriptionEn:
      'A deeply human literary novel portraying an honorary schoolteacher stationed beyond a weathered timber bridge in a remote riverside community. Despite modest wages and isolation, he crosses the water every dawn to keep education alive for rural children. Published globally in Paperback via Amazon.com (ASIN: B0HV1W7TZF).',
    sampleExcerpt:
      'Bab 1 — Kabut Pagi di Ujung Jembatan\n\nPapan kayu jembatan itu selalu berderit di langkah ketujuh belas. Ia hapal betul bunyinya, sama seperti ia hapal nama dua puluh empat murid yang menunggunya di ruang kelas berdinding papan di seberang parit. Sepatu kanvasnya sudah mulai lembap terkena embun, tetapi tas kain berisi kapur tulis dan buku absen tetap ia lindungi dengan plastik bening. "Selama masih ada satu anak yang ingin membaca, jembatan ini tidak akan pernah terasa terlalu panjang," gumamnya pelan menyapa matahari pagi.',
    sampleExcerptEn:
      'Chapter 1 — Morning Mist at the End of the Bridge\n\nThe seventeenth timber plank always creaked beneath his heel. He knew its pitch by heart, just as he knew the names of all twenty-four students waiting inside the clapboard classroom across the canal. Dew soaked into his canvas shoes, yet he kept the cloth satchel holding chalk sticks and the attendance ledger wrapped inside clear plastic. "As long as one child still wants to read, this bridge will never feel too long," he murmured to the rising river mist.',
    createdAt: '2026-06-02T08:00:00.000Z',
    updatedAt: '2026-06-02T08:00:00.000Z',
  },
  {
    id: 'langkah-kaki-terhenti-menunggu-kehadiranmu',
    name: 'Langkah Kaki Terhenti Menunggu Kehadiranmu (Edisi Lengkap + QR ORCID)',
    slug: 'langkah-kaki-terhenti-menunggu-kehadiranmu',
    author: 'Indro Dt. Karyanto, S.H., M.Pd.',
    isbn: '978-1-291-38674-5',
    inLanguage: 'id',
    pageCount: 146,
    fulfillmentType: 'direct_download',
    category: 'Novel Indonesia',
    price: 49000,
    priceUsd: 4.99,
    format: 'PDF Edisi Lengkap (146 hlm.)',
    sizeBytes: 6420000,
    thumbnailUrl: '',
    coverStyle: 'langkah-kaki',
    luluUrl: 'https://www.lulu.com/search?page=1&q=978-1-291-38674-5',
    globalBuyUrl: 'https://www.paypal.me/indrcom546/4.99USD',
    hasFile: false,
    active: true,
    isDemo: false,
    description:
      'Novel fiksi refleksi dan romansa batin setebal 146 halaman karya Indro Dt. Karyanto, S.H., M.Pd. (ISBN 978-1-291-38674-5). Mengisahkan penantian panjang di tepi dermaga kenangan, dialog sunyi tentang kesetiaan, dan keberanian menerima takdir. Edisi Lengkap ini dilengkapi QR ORCID resmi penulis untuk verifikasi kepengarangan, tersedia dalam edisi digital lokal IDR maupun cetak global melalui Lulu.com.',
    descriptionEn:
      'A 146-page Indonesian literary novel by Indro Dt. Karyanto, S.H., M.Pd. (ISBN 978-1-291-38674-5). Exploring quiet devotion, memory along a coastal pier, and the courage to embrace life’s turning points, this Complete Edition includes the author’s verified ORCID QR badge. Available for direct digital purchase or print distribution via Lulu.com.',
    sampleExcerpt:
      'Bab 1 — Senja di Dermaga yang Sama\n\nAda langkah yang tidak pernah benar-benar pergi, meski pemiliknya telah lama menghilang di balik kelokan sungai. Setiap pukul lima sore, ketika perahu pompong terakhir merapat dan angin membawa aroma air payau, aku masih berdiri di ujung kayu dermaga itu. Bukan karena aku menolak kenyataan, melainkan karena janji yang pernah terucap dengan suara lirih ternyata memiliki gema yang jauh lebih panjang daripada usia pertemuan kita.',
    sampleExcerptEn:
      'Chapter 1 — Dusk at the Same Pier (Translated Preview)\n\nSome footsteps never truly depart, even long after the traveler vanishes past the river bend. Every afternoon at five, as the last wooden boat docks and brackish wind drifts across the planks, I still stand at the edge of the pier—not out of denial, but because a promise spoken softly carries an echo far longer than the meeting itself.',
    createdAt: '2026-06-03T08:00:00.000Z',
    updatedAt: '2026-06-03T08:00:00.000Z',
  },
  {
    id: 'hubungan-pernikahan-tak-ada-kepastian',
    name: 'Hubungan Pernikahan yang Tak Ada Kepastian (Edisi Lengkap + QR ORCID)',
    slug: 'hubungan-pernikahan-tak-ada-kepastian',
    author: 'Indro Dt. Karyanto, S.H., M.Pd.',
    isbn: '978-1-291-38645-5',
    inLanguage: 'id',
    pageCount: 142,
    fulfillmentType: 'direct_download',
    category: 'Novel Indonesia',
    price: 49000,
    priceUsd: 4.99,
    format: 'PDF Edisi Lengkap (142 hlm.)',
    sizeBytes: 6180000,
    thumbnailUrl: '',
    coverStyle: 'hubungan-pernikahan',
    luluUrl: 'https://www.lulu.com/search?page=1&q=978-1-291-38645-5',
    globalBuyUrl: 'https://www.paypal.me/indrcom546/4.99USD',
    hasFile: false,
    active: true,
    isDemo: false,
    description:
      'Buku drama psikologis dan refleksi rumah tangga setebal 142 halaman karya Indro Dt. Karyanto, S.H., M.Pd. (ISBN 978-1-291-38645-5). Membedah pergulatan batin, komunikasi yang membeku, serta pencarian arah dalam ikatan pernikahan yang kehilangan kepastian—ditulis dengan kepekaan hukum, pendidikan keluarga, dan empati manusiawi. Dilengkapi QR ORCID resmi penulis.',
    descriptionEn:
      'A 142-page Indonesian psychological drama and family-reflection book by Indro Dt. Karyanto, S.H., M.Pd. (ISBN 978-1-291-38645-5). Written with empathy and insight into law and family education, it examines silent distance, emotional uncertainty, and the path toward clarity inside marriage. Complete Edition with verified author ORCID QR.',
    sampleExcerpt:
      'Bab 1 — Dua Cangkir di Meja yang Dingin\n\nKesunyian paling berat bukanlah ketika rumah ini kosong, melainkan saat dua orang duduk di meja makan yang sama namun masing-masing sibuk menjaga jarak dengan kalimat-kalimat pendek. Cangkir teh itu tidak lagi mengepul sejak sepuluh menit lalu. Di antara diam yang kian panjang, sebuah pertanyaan sederhana terus menggantung tanpa pernah berani diucapkan: apakah kita masih berjalan menuju tujuan yang sama, atau sekadar bertahan demi menghindari keributan?',
    sampleExcerptEn:
      'Chapter 1 — Two Cups on a Cold Table (Translated Preview)\n\nThe heaviest silence is never an empty house; it is two people seated at the same dining table, measuring every sentence to preserve a polite distance. The teacups stopped steaming ten minutes ago, leaving one unspoken question hovering between them: are we still walking toward the same horizon, or merely keeping the peace?',
    createdAt: '2026-06-04T08:00:00.000Z',
    updatedAt: '2026-06-04T08:00:00.000Z',
  },
  {
    id: 'audiobook-langkah-kaki-ost-melayu',
    name: "Paket Audiobook MP3 Lengkap: Langkah Kaki Terhenti (12 Track, 4,1 Jam) + Bonus OST Pop Melayu 'Senja di Dermaga Parit Enam'",
    slug: 'audiobook-langkah-kaki-ost-melayu',
    author: 'Indro Dt. Karyanto, S.H., M.Pd.',
    inLanguage: 'id',
    durationLabel: '12 Track · 4,1 Jam + Bonus OST',
    fulfillmentType: 'direct_download',
    category: 'Audiobook MP3',
    price: 75000,
    priceUsd: 6.99,
    format: 'ZIP MP3 Studio Dual-Voice',
    sizeBytes: 248000000,
    thumbnailUrl: '',
    coverStyle: 'audiobook-langkah-kaki',
    globalBuyUrl: 'https://www.paypal.me/indrcom546/6.99USD',
    hasFile: false,
    active: true,
    isDemo: false,
    description:
      "Paket Audiobook MP3 Lengkap berkualitas studio dengan narasi Dual-Voice profesional (12 Track berurutan, total durasi 4,1 jam) dari novel ber-ISBN 'Langkah Kaki Terhenti Menunggu Kehadiranmu'. Dilengkapi bonus lagu orisinal OST Pop Melayu 'Senja di Dermaga Parit Enam' dalam satu arsip ZIP siap putar di ponsel, mobil, maupun komputer.",
    descriptionEn:
      "Complete studio-mastered MP3 Audiobook bundle featuring dual-voice narration (12 sequential tracks, 4.1 hours total runtime) of the ISBN novel 'Langkah Kaki Terhenti Menunggu Kehadiranmu', plus the exclusive Malay Pop original soundtrack 'Senja di Dermaga Parit Enam'. Delivered as a ready-to-play ZIP archive for mobile, car, and desktop.",
    sampleExcerpt:
      "Daftar Isi Paket Audio (12 Track + Bonus OST · 4,1 Jam):\n• Track 01 — Prolog & Senja di Dermaga Parit Enam (19:40)\n• Track 02–04 — Awal Pertemuan, Surat dari Seberang & Janji di Musim Angin Utara (1:04:15)\n• Track 05–08 — Jarak yang Memanjang, Kabar yang Tertunda & Langkah yang Terhenti (1:22:30)\n• Track 09–12 — Pulang ke Dermaga, Pengakuan Terakhir & Epilog (1:18:20)\n• Bonus Track — OST Pop Melayu 'Senja di Dermaga Parit Enam' (Full Studio Master)",
    sampleExcerptEn:
      "Included Audio Bundle (12 Tracks + Bonus OST · 4.1 Hours):\n• Track 01 — Prologue & Dusk at Parit Enam Pier (19:40)\n• Tracks 02–04 — First Encounter, Letters Across the River & North Wind Promise (1:04:15)\n• Tracks 05–08 — Growing Distance, Delayed Tidings & Halted Footsteps (1:22:30)\n• Tracks 09–12 — Return to the Pier, Final Confession & Epilogue (1:18:20)\n• Bonus Track — Original Malay Pop OST 'Senja di Dermaga Parit Enam' (Full Studio Master)",
    createdAt: '2026-06-05T08:00:00.000Z',
    updatedAt: '2026-06-05T08:00:00.000Z',
  },
  {
    id: 'audiobook-hubungan-pernikahan',
    name: 'Paket Audiobook MP3 Lengkap: Hubungan Pernikahan yang Tak Ada Kepastian (12 Track, 4,1 Jam)',
    slug: 'audiobook-hubungan-pernikahan',
    author: 'Indro Dt. Karyanto, S.H., M.Pd.',
    inLanguage: 'id',
    durationLabel: '12 Track · 4,1 Jam',
    fulfillmentType: 'direct_download',
    category: 'Audiobook MP3',
    price: 75000,
    priceUsd: 6.99,
    format: 'ZIP MP3 Studio Dual-Voice',
    sizeBytes: 241000000,
    thumbnailUrl: '',
    coverStyle: 'audiobook-hubungan-pernikahan',
    globalBuyUrl: 'https://www.paypal.me/indrcom546/6.99USD',
    hasFile: false,
    active: true,
    isDemo: false,
    description:
      "Edisi audio lengkap berformat ZIP MP3 Studio Dual-Voice (12 Track, total durasi 4,1 jam) dari buku ber-ISBN 'Hubungan Pernikahan yang Tak Ada Kepastian'. Dirancang untuk pengalaman menyimak yang intim, jernih, dan menenangkan saat berkendara, beristirahat, atau refleksi pribadi di mana saja.",
    descriptionEn:
      "Complete studio-quality Dual-Voice MP3 Audiobook archive (12 tracks, 4.1 hours total runtime) of the ISBN book 'Hubungan Pernikahan yang Tak Ada Kepastian'. Mastered for clear, intimate listening on mobile devices, headphones, or during daily commutes.",
    sampleExcerpt:
      'Daftar Isi Paket Audio (12 Track · 4,1 Jam):\n• Track 01 — Dua Cangkir di Meja yang Dingin (20:10)\n• Track 02–04 — Ketika Komunikasi Berhenti di Permukaan & Beban Ekspektasi (1:03:50)\n• Track 05–08 — Di Antara Bertahan dan Melepaskan, Perspektif Etika & Hukum Keluarga (1:25:15)\n• Track 09–12 — Dialog Kejujuran, Memulihkan Martabat Diri & Kepastian Langkah (1:16:45)',
    sampleExcerptEn:
      'Included Audio Bundle (12 Tracks · 4.1 Hours):\n• Track 01 — Two Cups on a Cold Table (20:10)\n• Tracks 02–04 — Surface Conversations & Silent Expectations (1:03:50)\n• Tracks 05–08 — Between Holding On and Letting Go: Family Ethics & Clarity (1:25:15)\n• Tracks 09–12 — Honest Dialogue, Restoring Dignity & Choosing Your Path (1:16:45)',
    createdAt: '2026-06-06T08:00:00.000Z',
    updatedAt: '2026-06-06T08:00:00.000Z',
  },
];

export const OFFICIAL_CATALOG_PRODUCTS = STATIC_CATALOG_PRODUCTS;

export function getStaticProductByIdOrSlug(idOrSlug: string): Product | null {
  const normalized = decodeURIComponent(String(idOrSlug || '')).trim().toLowerCase();
  if (!normalized) return null;
  return (
    STATIC_CATALOG_PRODUCTS.find(
      (item) => item.slug.toLowerCase() === normalized || item.id.toLowerCase() === normalized
    ) || null
  );
}

export function getStaticCatalogResponse(params?: { q?: string; category?: string }): {
  products: Product[];
  totalLiveProducts: number;
  categories: Category[];
  settings: StoreSettings;
} {
  let items = [...STATIC_CATALOG_PRODUCTS];

  if (params?.category && params.category !== 'Semua') {
    const targetCat = params.category.toLowerCase();
    items = items.filter((p) => p.category.toLowerCase() === targetCat);
  }

  if (params?.q && params.q.trim()) {
    const q = params.q.trim().toLowerCase();
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.descriptionEn || '').toLowerCase().includes(q) ||
        (p.author || '').toLowerCase().includes(q) ||
        (p.isbn || '').toLowerCase().includes(q) ||
        (p.asin || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }

  return {
    products: items,
    totalLiveProducts: STATIC_CATALOG_PRODUCTS.length,
    categories: DEFAULT_CATEGORIES,
    settings: STATIC_STORE_SETTINGS,
  };
}

export function mergeCatalogProducts(firestoreProducts: Product[]): Product[] {
  const map = new Map<string, Product>();

  for (const official of STATIC_CATALOG_PRODUCTS) {
    map.set(official.id, official);
  }

  for (const doc of firestoreProducts) {
    if (!doc || !doc.id) continue;
    if (doc.id.startsWith('demo-')) continue;
    const base = map.get(doc.id);
    if (base) {
      map.set(doc.id, {
        ...base,
        ...doc,
        author: doc.author || base.author,
        isbn: doc.isbn ?? base.isbn,
        asin: doc.asin ?? base.asin,
        inLanguage: doc.inLanguage || base.inLanguage,
        pageCount: doc.pageCount ?? base.pageCount,
        trimSize: doc.trimSize ?? base.trimSize,
        durationLabel: doc.durationLabel ?? base.durationLabel,
        fulfillmentType: doc.fulfillmentType || base.fulfillmentType,
        priceUsd: doc.priceUsd ?? base.priceUsd,
        kindlePriceUsd: doc.kindlePriceUsd ?? base.kindlePriceUsd,
        amazonUrl: doc.amazonUrl || base.amazonUrl,
        luluUrl: doc.luluUrl || base.luluUrl,
        globalBuyUrl: doc.globalBuyUrl || base.globalBuyUrl,
        descriptionEn: doc.descriptionEn || base.descriptionEn,
        sampleExcerpt: doc.sampleExcerpt || base.sampleExcerpt,
        sampleExcerptEn: doc.sampleExcerptEn || base.sampleExcerptEn,
        sampleAudioUrl: doc.sampleAudioUrl ?? base.sampleAudioUrl,
        coverStyle: doc.coverStyle || base.coverStyle,
        isDemo: false,
      });
    } else {
      map.set(doc.id, doc);
    }
  }

  return Array.from(map.values()).filter((p) => p.active !== false);
}
