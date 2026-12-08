import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { OFFICIAL_CATALOG_PRODUCTS } from '../src/data/officialCatalog.ts';
import { isAdminEmail } from '../server/config.ts';
import {
  MAX_PAYMENT_PROOF_BYTES,
  MAX_SIGNED_URL_TTL_MS,
  sanitizeIdSegment,
  signTemporaryToken,
  validatePaymentProofFile,
  validateProductFile,
  verifyTemporaryToken,
} from '../server/storage.ts';
import {
  createOrderSchema,
  productCreateSchema,
  verifyOrderSchema,
} from '../server/validation.ts';

test('1. Manipulasi harga & status dari browser ditolak oleh schema checkout', () => {
  const tamperedPayload = {
    productIds: ['prod-123'],
    buyerName: 'Budi Santoso',
    buyerPhone: '081234567890',
    totalAmount: 1, // Upaya manipulasi harga
    price: 0,
    status: 'approved', // Upaya manipulasi status
  };

  assert.throws(() => createOrderSchema.parse(tamperedPayload), /Unrecognized key/i);

  const validPayload = createOrderSchema.parse({
    productIds: ['prod-123'],
    buyerName: 'Budi Santoso',
    buyerPhone: '081234567890',
  });
  assert.deepEqual(validPayload.productIds, ['prod-123']);
});

test('2. Katalog resmi Bina Mandiri Press berisi 6 judul siap jual & patuh aturan KDP Select', () => {
  assert.equal(OFFICIAL_CATALOG_PRODUCTS.length, 6);
  const kdpBooks = OFFICIAL_CATALOG_PRODUCTS.filter((p) => p.fulfillmentType === 'amazon_kdp');
  assert.equal(kdpBooks.length, 2);
  for (const book of kdpBooks) {
    assert.equal(book.hasFile, false, `Buku KDP Select ${book.slug} dilarang punya file unduhan langsung`);
    assert.ok(book.isbn, `Buku KDP Select ${book.slug} wajib mencantumkan ISBN`);
  }
});

test('3. Pencarian dan filter kategori katalog resmi bekerja bersamaan', () => {
  const q = 'melayu';
  const category = 'Audiobook MP3';
  const matches = OFFICIAL_CATALOG_PRODUCTS.filter(
    (p) =>
      p.category === category &&
      (p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
  );
  assert.equal(matches.length, 1);
  assert.equal(matches[0].slug, 'audiobook-langkah-kaki-ost-melayu');
});

test('4. Upload bukti pembayaran menolak file berbahaya, ekstensi palsu, dan ukuran > 5 MB', () => {
  // File HTML menyamar jadi JPG
  assert.throws(
    () =>
      validatePaymentProofFile({
        originalname: 'bukti.jpg',
        mimetype: 'image/jpeg',
        size: 64,
        buffer: Buffer.from('<html><script>alert(1)</script></html>'),
      }),
    /tidak diizinkan/i
  );

  // Ekstensi .exe ditolak
  assert.throws(
    () =>
      validatePaymentProofFile({
        originalname: 'malware.exe',
        mimetype: 'application/octet-stream',
        size: 64,
        buffer: Buffer.from('MZ\x90\x00test'),
      }),
    /tidak diizinkan/i
  );

  // Ukuran melebihi 5 MB ditolak
  assert.throws(
    () =>
      validatePaymentProofFile({
        originalname: 'oversized.pdf',
        mimetype: 'application/pdf',
        size: MAX_PAYMENT_PROOF_BYTES + 1,
        buffer: Buffer.from('%PDF-1.7 test'),
      }),
    /melebihi batas maksimal 5 MB/i
  );

  // PDF sah dengan magic bytes %PDF diterima
  const validPdf = validatePaymentProofFile({
    originalname: 'transfer-bca.pdf',
    mimetype: 'application/pdf',
    size: 1024,
    buffer: Buffer.from('%PDF-1.7 valid proof content'),
  });
  assert.equal(validPdf.extension, 'pdf');
  assert.equal(validPdf.mimeType, 'application/pdf');
});

test('5. Upload berkas produk menolak skrip berbahaya (.html, .svg, .php, .js, .exe)', () => {
  const dangerousFiles = ['xss.html', 'shell.php', 'vector.svg', 'payload.js', 'trojan.exe'];
  for (const name of dangerousFiles) {
    assert.throws(
      () =>
        validateProductFile({
          originalname: name,
          mimetype: 'application/octet-stream',
          size: 128,
          buffer: Buffer.from('malicious payload'),
        }),
      /tidak diizinkan/i,
      `File berbahaya ${name} harus ditolak`
    );
  }

  // ZIP sah dengan magic bytes PK\x03\x04 diterima
  const validZip = validateProductFile({
    originalname: 'paket-template.zip',
    mimetype: 'application/zip',
    size: 512,
    buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  });
  assert.equal(validZip.extension, 'zip');
});

test('6. Signed download URL maksimal 2 menit, menolak token palsu, dan menolak URL kedaluwarsa', () => {
  const { token, expiresAt, expiresInSeconds } = signTemporaryToken(
    {
      kind: 'product',
      uid: 'user-a',
      orderId: 'ord-1',
      productId: 'prod-1',
      storagePath: 'prod-1/file.pdf',
      driver: 'local',
      fileName: 'panduan.pdf',
      mimeType: 'application/pdf',
    },
    999_999 // Upaya meminta TTL lebih dari 2 menit harus dipangkas ke 120 detik
  );

  assert.equal(expiresInSeconds, MAX_SIGNED_URL_TTL_MS / 1000);

  // Valid sebelum kedaluwarsa
  const validCheck = verifyTemporaryToken(token, 'product', expiresAt - 1000);
  assert.equal(validCheck.valid, true);

  // Kedaluwarsa setelah lewat 2 menit -> expired (HTTP 410)
  const expiredCheck = verifyTemporaryToken(token, 'product', expiresAt + 1);
  assert.equal(expiredCheck.valid, false);
  if (!expiredCheck.valid) {
    assert.equal(expiredCheck.reason, 'expired');
  }

  // Token yang dimodifikasi / ditebak ditolak
  const tamperedToken = `${token.slice(0, -4)}XXXX`;
  const tamperedCheck = verifyTemporaryToken(tamperedToken, 'product', expiresAt - 1000);
  assert.equal(tamperedCheck.valid, false);

  // Token proof tidak boleh dipakai sebagai token download produk
  const wrongKindCheck = verifyTemporaryToken(token, 'proof', expiresAt - 1000);
  assert.equal(wrongKindCheck.valid, false);
});

test('7. Path traversal & ID poisoning ditolak', () => {
  assert.throws(() => sanitizeIdSegment('../../etc/passwd'), /tidak valid/i);
  assert.throws(() => sanitizeIdSegment('order/../../secret'), /tidak valid/i);
  assert.throws(() => sanitizeIdSegment('a'.repeat(200)), /tidak valid/i);
  assert.equal(sanitizeIdSegment('ord-123_ABC'), 'ord-123_ABC');
});

test('8. Verifikasi admin server menolak email biasa dan hanya mengakui daftar server', () => {
  assert.equal(isAdminEmail('pembeli-biasa@example.com'), false);
  assert.equal(isAdminEmail(''), false);
  assert.equal(isAdminEmail(null), false);
});

test('9. Validasi produk & verifikasi order menolak URL javascript: dan aksi ilegal', () => {
  assert.throws(
    () =>
      productCreateSchema.parse({
        name: 'Produk Uji XSS',
        description: 'Deskripsi panjang minimal sepuluh karakter.',
        category: 'Dokumen/PDF',
        price: 50000,
        format: 'PDF',
        thumbnailUrl: 'javascript:alert(document.cookie)',
      }),
    /tidak valid|tidak aman/i
  );

  assert.throws(() =>
    verifyOrderSchema.parse({
      action: 'force_free_download',
      adminNote: 'hack',
    })
  );
});

test('10. Kontrak firestore.rules dan storage.rules menerapkan deny-by-default dan proteksi IDOR/status', () => {
  const firestoreRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
  const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf-8');

  // Deny by default
  assert.match(firestoreRules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(storageRules, /match \/\{allPaths=\*\*\}\s*\{\s*allow read, write: if false;/);

  // Pembeli hanya bisa membaca order miliknya sendiri (anti-IDOR)
  assert.match(firestoreRules, /existing\(\)\.userId == request\.auth\.uid/);
  assert.match(firestoreRules, /resource\.data\.userId == request\.auth\.uid/);

  // Pembeli tidak bisa langsung membuat atau mengubah status ke approved
  assert.match(firestoreRules, /incoming\(\)\.status == 'pending_payment'/);
  assert.match(firestoreRules, /incoming\(\)\.status == 'awaiting_verification'/);

  // Download logs hanya boleh dibuat jika order milik caller dan berstatus approved
  assert.match(
    firestoreRules,
    /get\(\/databases\/\$\(database\)\/documents\/orders\/\$\(incoming\(\)\.orderId\)\)\.data\.status == 'approved'/
  );

  // Email admin wajib email_verified == true
  assert.match(firestoreRules, /request\.auth\.token\.email_verified == true/);
});
