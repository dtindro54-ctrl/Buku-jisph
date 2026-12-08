# Pusat Unduhan Digital

Marketplace berkas digital berbayar berbahasa Indonesia yang dibangun dengan **React, TypeScript, Tailwind CSS, Node.js (Express), Firebase Authentication (Google Sign-In), Cloud Firestore, dan Google Cloud Storage**.

Semua produk bersifat berbayar dalam **IDR (Rupiah)**. Tidak ada tautan unduhan publik permanen — berkas asli disimpan secara privat dan hanya dapat diunduh setelah pembayaran manual diperiksa dan disetujui oleh administrator melalui tautan bertanda tangan sementara dengan masa berlaku maksimal **2 menit**.

---

## Arsitektur & Struktur Proyek

```text
├── server.ts                     # Entry point Express + Vite (dev) / static dist (Cloud Run)
├── server/
│   ├── config.ts                 # Pembacaan secrets environment & firebase-applet-config.json
│   ├── auth.ts                   # Verifikasi Firebase ID Token (verifyIdToken) & otorisasi ADMIN_EMAILS
│   ├── firestoreRest.ts          # Klien Firestore REST transaksional (optimistic locking & commit atomik)
│   ├── storage.ts                # Penyimpanan privat GCS / server lokal, validasi magic-byte, signed URL 2 menit
│   ├── validation.ts             # Validasi input Zod (strict mode, anti-manipulasi harga & XSS)
│   └── routes.ts                 # Seluruh endpoint API publik, pelanggan, signed binary, dan admin
├── src/
│   ├── service/firebase.ts       # Inisialisasi Firebase SDK (Auth, Firestore, Storage) + error handler
│   ├── service/api.ts            # Klien HTTP frontend otomatis menyertakan Bearer ID Token
│   ├── context/AuthContext.tsx   # State autentikasi Google Sign-In & verifikasi peran dari backend
│   ├── types/marketplace.ts      # Tipe domain, formatter IDR/ukuran/tanggal, & 5 produk DEMO
│   ├── components/               # Header, ProductCard, ErrorBoundary
│   └── pages/                    # CatalogPage, ProductDetailPage, CheckoutPage, OrderDetailPage, OrdersLibraryPage, AdminDashboardPage
├── firestore.rules               # Aturan keamanan Firestore (deny-by-default, validasi skema & status)
├── storage.rules                 # Aturan keamanan Cloud Storage (deny-by-default untuk berkas privat)
├── firebase-blueprint.json       # Skema entitas & koleksi Firestore
├── security_spec.md              # Spesifikasi keamanan & 12 payload uji ("Dirty Dozen")
├── tests/security.test.ts        # Suite uji keamanan otomatis
└── firestore.rules.test.ts       # Uji kontrak aturan keamanan Firestore
```

---

## 1. Instalasi Lokal

```bash
npm install
cp .env.example .env
npm run dev
```

Aplikasi berjalan pada `http://localhost:3000`.

---

## 2. Konfigurasi Firebase & Environment Secrets

Konfigurasi klien Firebase dimuat dari `firebase-applet-config.json` oleh `src/service/firebase.ts` (Auth, Firestore dengan `firestoreDatabaseId`, dan Storage).

Atur variabel rahasia server pada environment deployment / AI Studio Secrets (jangan pernah menyimpannya di kode sumber atau prefix `VITE_`):

| Variabel | Fungsi |
| :--- | :--- |
| `ADMIN_EMAILS` | Daftar email Google administrator, dipisahkan koma (mis. `admin@domain.id,owner@domain.id`) |
| `FIREBASE_PROJECT_ID` | ID proyek Firebase / Google Cloud |
| `GOOGLE_CLOUD_STORAGE_BUCKET` | Nama bucket Google Cloud Storage **privat** untuk berkas produk dan bukti transfer |
| `BANK_NAME` | Nama bank bawaan toko |
| `BANK_ACCOUNT_NAME` | Nama pemilik rekening bawaan |
| `BANK_ACCOUNT_NUMBER` | Nomor rekening bawaan |
| `STORE_WHATSAPP` | Nomor WhatsApp admin format internasional (mis. `6281234567890`) |
| `STORE_NAME` | Nama toko yang tampil di header & halaman pembayaran |
| `DOWNLOAD_SIGNING_SECRET` | Kunci rahasia 32+ byte acak untuk penandatanganan tautan unduhan sementara |
| `APP_URL` | URL publik aplikasi Cloud Run untuk allowlist CORS |

> **Catatan Penyimpanan Privat**: Jika `GOOGLE_CLOUD_STORAGE_BUCKET` dan izin IAM Cloud Storage (`roles/storage.objectAdmin` + `roles/iam.serviceAccountTokenCreator` untuk GCS v4 Signed URL) telah dikonfigurasi di proyek Google Cloud Anda, server otomatis menyimpan berkas ke bucket GCS privat tersebut. Pada lingkungan pratinjau lokal tanpa bucket GCS, server menggunakan penyimpanan privat terisolasi di luar direktori publik dengan tautan bertanda tangan HMAC berbatas 2 menit.

---

## 3. Pengaturan Admin Pertama

1. Pastikan email Google Anda terdaftar pada environment secret `ADMIN_EMAILS` (dan pada `firestore.rules` untuk operasi admin lintas koleksi).
2. Buka aplikasi dan klik **Masuk Google** di pojok kanan atas.
3. Backend akan memverifikasi Firebase ID Token Anda secara otomatis; menu **Admin** akan muncul apabila email Anda terverifikasi sebagai administrator.
4. Tidak ada halaman registrasi admin publik.
5. Di Dashboard Admin:
   - Buka **Pengaturan Toko** untuk melengkapi rekening bank, gambar QRIS, instruksi transfer, dan nomor WhatsApp.
   - Buka **Produk & Kategori** untuk menambah produk resmi berbayar, mengunggah gambar sampul, dan mengunggah berkas digital privatnya.
   - Lima item berlabel **[DEMO]** di katalog bersifat contoh tampilan saja dan diblokir dari pembelian baik di frontend maupun backend.

---

## 4. Pengujian & Validasi

Jalankan seluruh pemeriksaan keamanan, aturan Firestore, dan build TypeScript:

```bash
# 1. Validasi aturan Firestore menggunakan plugin resmi Firebase ESLint
npx eslint firestore.rules

# 2. Jalankan suite uji keamanan (manipulasi harga, file berbahaya, URL kedaluwarsa 2 menit, IDOR, RBAC)
npm run test:security

# 3. Jalankan uji kontrak Dirty Dozen Firestore Rules
npx tsx --test firestore.rules.test.ts

# 4. Pemeriksaan tipe TypeScript & build produksi
npm run lint
npm run build
```

---

## 5. Pencadangan (Backup)

- **Firestore**: Aktifkan jadwal ekspor otomatis harian ke bucket Cloud Storage terpisah menggunakan `gcloud firestore export gs://<BACKUP_BUCKET>`.
- **Google Cloud Storage**: Aktifkan *Object Versioning* dan *Retention Policy* pada bucket privat produk agar berkas yang terhapus tidak sengaja masih dapat dipulihkan.
- **Audit Log**: Koleksi `adminLogs` dan `downloadLogs` bersifat *append-only* (aturan Firestore melarang `update` dan `delete`).

---

## 6. Deployment ke Google Cloud Run

1. Pastikan seluruh secrets di bagian 2 telah dikonfigurasi di Cloud Run (melalui Secret Manager).
2. Buat bucket GCS privat (nonaktifkan akses publik / aktifkan *Uniform bucket-level access*).
3. Deploy layanan Cloud Run:
   ```bash
   npm run build
   gcloud run deploy pusat-unduhan-digital \
     --source . \
     --region asia-southeast2 \
     --port 3000 \
     --set-env-vars NODE_ENV=production
   ```
4. Deploy aturan keamanan Firebase (`firestore.rules` dan `storage.rules`) ke proyek produksi Anda dan tinjau kembali daftar email admin sebelum dibuka ke publik.

---

## Catatan Kesiapan Produksi

- Autentikasi Google, Firestore security rules, validasi input Zod, pembatasan rate-limit, isolasi IDOR, proteksi upload magic-byte, dan tautan unduhan 2 menit telah diterapkan dan diverifikasi oleh pengujian otomatis.
- Sebelum menerima transaksi nyata di produksi, pastikan Anda telah: (1) mengatur bucket **Google Cloud Storage privat** (`GOOGLE_CLOUD_STORAGE_BUCKET`) dengan akun layanan berizin penuh, (2) mengatur `ADMIN_EMAILS`, `DOWNLOAD_SIGNING_SECRET`, dan `APP_URL`, serta (3) mengunggah produk resmi pertama dan mengisi rekening bank resmi toko di Dashboard Admin.
