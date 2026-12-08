import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { Storage } from '@google-cloud/storage';
import { serverConfig } from './config.ts';

export const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PRODUCT_FILE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_PUBLIC_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
export const MAX_PROMO_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_AUDIO_SAMPLE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_SIGNED_URL_TTL_MS = 120_000; // Maksimal 2 menit

const PRIVATE_PRODUCTS_DIR = path.join(serverConfig.privateStorageRoot, 'products');
const PRIVATE_PROOFS_DIR = path.join(serverConfig.privateStorageRoot, 'proofs');
const PRIVATE_MANIFESTS_DIR = path.join(serverConfig.privateStorageRoot, 'manifests');
const PUBLIC_ASSETS_DIR = path.join(serverConfig.privateStorageRoot, 'public-assets');
const PUBLIC_VIDEOS_DIR = path.join(serverConfig.privateStorageRoot, 'public-videos');
const PUBLIC_AUDIO_DIR = path.join(serverConfig.privateStorageRoot, 'public-audio');

let gcsClient: Storage | null = null;

function getGcsBucket() {
  if (!serverConfig.gcsBucketName) return null;
  if (!gcsClient) {
    gcsClient = new Storage({
      projectId: serverConfig.firebaseProjectId,
    });
  }
  return gcsClient.bucket(serverConfig.gcsBucketName);
}

export async function ensureStorageDirs(): Promise<void> {
  await Promise.all([
    fs.mkdir(PRIVATE_PRODUCTS_DIR, { recursive: true }),
    fs.mkdir(PRIVATE_PROOFS_DIR, { recursive: true }),
    fs.mkdir(PRIVATE_MANIFESTS_DIR, { recursive: true }),
    fs.mkdir(PUBLIC_ASSETS_DIR, { recursive: true }),
    fs.mkdir(PUBLIC_VIDEOS_DIR, { recursive: true }),
    fs.mkdir(PUBLIC_AUDIO_DIR, { recursive: true }),
  ]);
}

function assertPathInside(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Akses jalur berkas tidak sah.');
  }
  return resolvedTarget;
}

export function sanitizeIdSegment(input: string): string {
  if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(input)) {
    throw new Error('Identitas berkas tidak valid.');
  }
  return input;
}

function detectMagicType(buffer: Buffer): 'jpg' | 'png' | 'webp' | 'pdf' | 'zip' | 'unknown' {
  if (buffer.length < 4) return 'unknown';

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // PDF: %PDF
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') {
    return 'pdf';
  }
  // ZIP / DOCX / XLSX / PPTX / APK: PK\x03\x04
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05)) {
    return 'zip';
  }
  return 'unknown';
}

export interface ValidatedUpload {
  extension: string;
  mimeType: string;
  safeOriginalName: string;
}

export function validatePaymentProofFile(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): ValidatedUpload {
  if (!file || !file.buffer || file.size <= 0) {
    throw new Error('Berkas bukti pembayaran kosong.');
  }
  if (file.size > MAX_PAYMENT_PROOF_BYTES) {
    throw new Error('Ukuran bukti pembayaran melebihi batas maksimal 5 MB.');
  }

  const ext = path.extname(file.originalname || '').toLowerCase().replace('.', '');
  const magic = detectMagicType(file.buffer);

  const allowedMap: Record<string, { magic: string; mime: string[] }> = {
    jpg: { magic: 'jpg', mime: ['image/jpeg', 'image/jpg'] },
    jpeg: { magic: 'jpg', mime: ['image/jpeg', 'image/jpg'] },
    png: { magic: 'png', mime: ['image/png'] },
    webp: { magic: 'webp', mime: ['image/webp'] },
    pdf: { magic: 'pdf', mime: ['application/pdf'] },
  };

  const rule = allowedMap[ext];
  if (!rule || magic !== rule.magic || !rule.mime.includes(file.mimetype.toLowerCase())) {
    throw new Error(
      'Format bukti pembayaran tidak diizinkan. Hanya file JPG, PNG, WEBP, atau PDF yang sah.'
    );
  }

  const canonicalExt = ext === 'jpeg' ? 'jpg' : ext;
  const canonicalMime =
    canonicalExt === 'pdf'
      ? 'application/pdf'
      : canonicalExt === 'jpg'
      ? 'image/jpeg'
      : `image/${canonicalExt}`;

  return {
    extension: canonicalExt,
    mimeType: canonicalMime,
    safeOriginalName: `bukti-${Date.now()}.${canonicalExt}`,
  };
}

export function validatePublicImageFile(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): ValidatedUpload {
  if (!file || !file.buffer || file.size <= 0) {
    throw new Error('Berkas gambar kosong.');
  }
  if (file.size > MAX_PUBLIC_IMAGE_BYTES) {
    throw new Error('Ukuran gambar melebihi batas maksimal 3 MB.');
  }

  const ext = path.extname(file.originalname || '').toLowerCase().replace('.', '');
  const magic = detectMagicType(file.buffer);

  const allowedMap: Record<string, { magic: string; mime: string[] }> = {
    jpg: { magic: 'jpg', mime: ['image/jpeg', 'image/jpg'] },
    jpeg: { magic: 'jpg', mime: ['image/jpeg', 'image/jpg'] },
    png: { magic: 'png', mime: ['image/png'] },
    webp: { magic: 'webp', mime: ['image/webp'] },
  };

  const rule = allowedMap[ext];
  if (!rule || magic !== rule.magic || !rule.mime.includes(file.mimetype.toLowerCase())) {
    throw new Error('Gambar harus berformat JPG, PNG, atau WEBP yang valid.');
  }

  const canonicalExt = ext === 'jpeg' ? 'jpg' : ext;
  return {
    extension: canonicalExt,
    mimeType: canonicalExt === 'jpg' ? 'image/jpeg' : `image/${canonicalExt}`,
    safeOriginalName: `asset-${Date.now()}.${canonicalExt}`,
  };
}

const ALLOWED_PRODUCT_EXTENSIONS: Record<string, string> = {
  pdf: 'application/pdf',
  zip: 'application/zip',
  rar: 'application/vnd.rar',
  '7z': 'application/x-7z-compressed',
  tar: 'application/x-tar',
  gz: 'application/gzip',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  epub: 'application/epub+zip',
  csv: 'text/csv',
  txt: 'text/plain',
  json: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  apk: 'application/vnd.android.package-archive',
  dmg: 'application/x-apple-diskimage',
  pkg: 'application/octet-stream',
  deb: 'application/vnd.debian.binary-package',
  psd: 'image/vnd.adobe.photoshop',
  fig: 'application/octet-stream',
};

const BLOCKED_DANGEROUS_EXTENSIONS = new Set([
  'html',
  'htm',
  'svg',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'php',
  'phtml',
  'jsp',
  'asp',
  'aspx',
  'sh',
  'bash',
  'bat',
  'cmd',
  'ps1',
  'vbs',
  'exe',
  'dll',
  'scr',
  'com',
]);

export function validateProductFile(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): ValidatedUpload {
  if (!file || !file.buffer || file.size <= 0) {
    throw new Error('Berkas produk kosong.');
  }
  if (file.size > MAX_PRODUCT_FILE_BYTES) {
    throw new Error('Ukuran berkas produk melebihi batas maksimal 100 MB.');
  }

  const ext = path.extname(file.originalname || '').toLowerCase().replace('.', '');
  if (!ext || BLOCKED_DANGEROUS_EXTENSIONS.has(ext) || !(ext in ALLOWED_PRODUCT_EXTENSIONS)) {
    throw new Error(
      `Ekstensi berkas .${ext || 'tidak-dikenal'} tidak diizinkan. Gunakan arsip ZIP/7Z/RAR, PDF, dokumen Office, media, atau paket aplikasi yang didukung.`
    );
  }

  const magic = detectMagicType(file.buffer);
  if (ext === 'pdf' && magic !== 'pdf') {
    throw new Error('Isi berkas tidak cocok dengan tanda tangan format PDF.');
  }
  if ((ext === 'jpg' || ext === 'jpeg') && magic !== 'jpg') {
    throw new Error('Isi berkas tidak cocok dengan format gambar JPG.');
  }
  if (ext === 'png' && magic !== 'png') {
    throw new Error('Isi berkas tidak cocok dengan format gambar PNG.');
  }
  if (ext === 'webp' && magic !== 'webp') {
    throw new Error('Isi berkas tidak cocok dengan format gambar WEBP.');
  }
  if ((ext === 'zip' || ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'apk') && magic !== 'zip') {
    throw new Error(`Isi berkas tidak sesuai dengan struktur arsip ${ext.toUpperCase()}.`);
  }

  const baseName = path
    .basename(file.originalname || `produk.${ext}`, `.${ext}`)
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .trim()
    .slice(0, 80) || 'berkas-digital';

  return {
    extension: ext,
    mimeType: ALLOWED_PRODUCT_EXTENSIONS[ext],
    safeOriginalName: `${baseName}.${ext}`,
  };
}

export interface ProductFileManifest {
  productId: string;
  storageDriver: 'gcs' | 'local';
  storagePath: string;
  originalName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  uploadedAt: string;
}

export async function saveProductFile(
  productId: string,
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): Promise<ProductFileManifest> {
  await ensureStorageDirs();
  const safeProductId = sanitizeIdSegment(productId);
  const validated = validateProductFile(file);
  const fileUuid = crypto.randomUUID();
  const objectName = `private-products/${safeProductId}/${fileUuid}.${validated.extension}`;

  let driver: 'gcs' | 'local' = 'local';
  const bucket = getGcsBucket();

  if (bucket) {
    try {
      const gcsFile = bucket.file(objectName);
      await gcsFile.save(file.buffer, {
        contentType: validated.mimeType,
        resumable: false,
        metadata: {
          cacheControl: 'private, no-store',
        },
      });
      driver = 'gcs';
    } catch (err) {
      console.warn(
        'GCS tidak dapat diakses pada lingkungan saat ini, beralih ke penyimpanan privat server lokal:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  if (driver === 'local') {
    const productDir = assertPathInside(
      PRIVATE_PRODUCTS_DIR,
      path.join(PRIVATE_PRODUCTS_DIR, safeProductId)
    );
    await fs.mkdir(productDir, { recursive: true });
    const targetPath = assertPathInside(
      productDir,
      path.join(productDir, `${fileUuid}.${validated.extension}`)
    );
    await fs.writeFile(targetPath, file.buffer);
  }

  const manifest: ProductFileManifest = {
    productId: safeProductId,
    storageDriver: driver,
    storagePath: driver === 'gcs' ? objectName : `${safeProductId}/${fileUuid}.${validated.extension}`,
    originalName: validated.safeOriginalName,
    mimeType: validated.mimeType,
    extension: validated.extension.toUpperCase(),
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };

  const manifestPath = assertPathInside(
    PRIVATE_MANIFESTS_DIR,
    path.join(PRIVATE_MANIFESTS_DIR, `${safeProductId}.json`)
  );
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  return manifest;
}

export async function getProductFileManifest(productId: string): Promise<ProductFileManifest | null> {
  try {
    const safeProductId = sanitizeIdSegment(productId);
    const manifestPath = assertPathInside(
      PRIVATE_MANIFESTS_DIR,
      path.join(PRIVATE_MANIFESTS_DIR, `${safeProductId}.json`)
    );
    const raw = await fs.readFile(manifestPath, 'utf-8');
    return JSON.parse(raw) as ProductFileManifest;
  } catch {
    return null;
  }
}

export async function deleteProductFile(productId: string): Promise<void> {
  const manifest = await getProductFileManifest(productId);
  if (!manifest) return;

  if (manifest.storageDriver === 'gcs') {
    const bucket = getGcsBucket();
    if (bucket) {
      await bucket.file(manifest.storagePath).delete({ ignoreNotFound: true }).catch(() => {});
    }
  } else {
    const fullPath = assertPathInside(
      PRIVATE_PRODUCTS_DIR,
      path.join(PRIVATE_PRODUCTS_DIR, manifest.storagePath)
    );
    await fs.unlink(fullPath).catch(() => {});
  }

  const safeProductId = sanitizeIdSegment(productId);
  const manifestPath = assertPathInside(
    PRIVATE_MANIFESTS_DIR,
    path.join(PRIVATE_MANIFESTS_DIR, `${safeProductId}.json`)
  );
  await fs.unlink(manifestPath).catch(() => {});
}

export async function savePaymentProofFile(
  orderId: string,
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): Promise<{ storagePath: string; mimeType: string; driver: 'gcs' | 'local' }> {
  await ensureStorageDirs();
  const safeOrderId = sanitizeIdSegment(orderId);
  const validated = validatePaymentProofFile(file);
  const fileUuid = crypto.randomUUID();
  const relativeFile = `${safeOrderId}/${fileUuid}.${validated.extension}`;
  const gcsObjectName = `private-proofs/${relativeFile}`;

  let driver: 'gcs' | 'local' = 'local';
  const bucket = getGcsBucket();

  if (bucket) {
    try {
      await bucket.file(gcsObjectName).save(file.buffer, {
        contentType: validated.mimeType,
        resumable: false,
        metadata: { cacheControl: 'private, no-store' },
      });
      driver = 'gcs';
    } catch {
      driver = 'local';
    }
  }

  if (driver === 'local') {
    const orderDir = assertPathInside(PRIVATE_PROOFS_DIR, path.join(PRIVATE_PROOFS_DIR, safeOrderId));
    await fs.mkdir(orderDir, { recursive: true });
    const fullPath = assertPathInside(
      orderDir,
      path.join(orderDir, `${fileUuid}.${validated.extension}`)
    );
    await fs.writeFile(fullPath, file.buffer);
  }

  return {
    storagePath: driver === 'gcs' ? `gcs:${gcsObjectName}` : `local:${relativeFile}`,
    mimeType: validated.mimeType,
    driver,
  };
}

export async function savePublicAssetImage(
  prefix: 'thumb' | 'qris' | 'poster',
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): Promise<{ assetFilename: string; publicUrl: string }> {
  await ensureStorageDirs();
  const validated = validatePublicImageFile(file);
  const assetFilename = `${prefix}-${crypto.randomUUID()}.${validated.extension}`;
  const targetPath = assertPathInside(PUBLIC_ASSETS_DIR, path.join(PUBLIC_ASSETS_DIR, assetFilename));
  await fs.writeFile(targetPath, file.buffer);
  return {
    assetFilename,
    publicUrl: `/api/assets/public/${assetFilename}`,
  };
}

export async function readPublicAssetImage(
  assetFilename: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!/^(thumb|qris|poster)-[a-f0-9\-]{10,64}\.(jpg|png|webp)$/.test(assetFilename)) {
    return null;
  }
  const targetPath = assertPathInside(PUBLIC_ASSETS_DIR, path.join(PUBLIC_ASSETS_DIR, assetFilename));
  try {
    const buffer = await fs.readFile(targetPath);
    const ext = path.extname(assetFilename).slice(1);
    const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

function detectVideoMagicType(buffer: Buffer): 'isobmff' | 'webm' | 'unknown' {
  if (buffer.length < 12) return 'unknown';

  // MP4 / MOV (ISO Base Media File Format): bytes 4..8 === "ftyp"
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return 'isobmff';
  }
  // WebM / Matroska (EBML header): 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return 'webm';
  }
  return 'unknown';
}

export function validatePromoVideoFile(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): ValidatedUpload {
  if (!file || !file.buffer || file.size <= 0) {
    throw new Error('Berkas video iklan kosong.');
  }
  if (file.size > MAX_PROMO_VIDEO_BYTES) {
    throw new Error('Ukuran video iklan melebihi batas maksimal 50 MB.');
  }

  const ext = path.extname(file.originalname || '').toLowerCase().replace('.', '');
  const magic = detectVideoMagicType(file.buffer);
  const mime = (file.mimetype || '').toLowerCase();

  const allowedMap: Record<string, { magic: 'isobmff' | 'webm'; mime: string[]; canonicalMime: string }> = {
    mp4: { magic: 'isobmff', mime: ['video/mp4', 'application/mp4'], canonicalMime: 'video/mp4' },
    mov: { magic: 'isobmff', mime: ['video/quicktime', 'video/mp4'], canonicalMime: 'video/mp4' },
    webm: { magic: 'webm', mime: ['video/webm'], canonicalMime: 'video/webm' },
  };

  const rule = allowedMap[ext];
  if (!rule || magic !== rule.magic || !rule.mime.includes(mime)) {
    throw new Error(
      'Format video iklan tidak didukung atau berkas tidak valid. Gunakan video MP4, WebM, atau MOV.'
    );
  }

  return {
    extension: ext,
    mimeType: rule.canonicalMime,
    safeOriginalName: `promo-${Date.now()}.${ext}`,
  };
}

export async function savePublicPromoVideo(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): Promise<{ videoFilename: string; publicUrl: string; sizeBytes: number; mimeType: string }> {
  await ensureStorageDirs();
  const validated = validatePromoVideoFile(file);
  const videoFilename = `promo-${crypto.randomUUID()}.${validated.extension}`;
  const targetPath = assertPathInside(PUBLIC_VIDEOS_DIR, path.join(PUBLIC_VIDEOS_DIR, videoFilename));
  await fs.writeFile(targetPath, file.buffer);
  return {
    videoFilename,
    publicUrl: `/api/assets/videos/${videoFilename}`,
    sizeBytes: file.size,
    mimeType: validated.mimeType,
  };
}

export async function resolvePublicPromoVideo(
  videoFilename: string
): Promise<{ filePath: string; sizeBytes: number; mimeType: string } | null> {
  if (!/^promo-[a-f0-9\-]{10,64}\.(mp4|webm|mov)$/.test(videoFilename)) {
    return null;
  }
  const targetPath = assertPathInside(PUBLIC_VIDEOS_DIR, path.join(PUBLIC_VIDEOS_DIR, videoFilename));
  try {
    const stat = await fs.stat(targetPath);
    if (!stat.isFile()) return null;
    const ext = path.extname(videoFilename).slice(1).toLowerCase();
    const mimeType = ext === 'webm' ? 'video/webm' : 'video/mp4';
    return {
      filePath: targetPath,
      sizeBytes: stat.size,
      mimeType,
    };
  } catch {
    return null;
  }
}

export async function savePublicSampleAudio(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer }
): Promise<{ audioFilename: string; publicUrl: string; sizeBytes: number; mimeType: string }> {
  await ensureStorageDirs();
  if (!file || !file.buffer || file.size <= 0) {
    throw new Error('Berkas sampel audio kosong.');
  }
  if (file.size > MAX_AUDIO_SAMPLE_BYTES) {
    throw new Error('Ukuran sampel audio melebihi batas maksimal 15 MB.');
  }

  const ext = path.extname(file.originalname || '').toLowerCase().replace('.', '');
  const mimeMap: Record<string, string> = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    m4a: 'audio/mp4',
    ogg: 'audio/ogg',
  };
  if (!ext || !(ext in mimeMap)) {
    throw new Error('Format sampel audio tidak didukung. Gunakan MP3, WAV, M4A, atau OGG.');
  }

  const audioFilename = `sample-${crypto.randomUUID()}.${ext}`;
  const targetPath = assertPathInside(PUBLIC_AUDIO_DIR, path.join(PUBLIC_AUDIO_DIR, audioFilename));
  await fs.writeFile(targetPath, file.buffer);
  return {
    audioFilename,
    publicUrl: `/api/assets/audio/${audioFilename}`,
    sizeBytes: file.size,
    mimeType: mimeMap[ext],
  };
}

export async function resolvePublicSampleAudio(
  audioFilename: string
): Promise<{ filePath: string; sizeBytes: number; mimeType: string } | null> {
  if (!/^sample-[a-f0-9\-]{10,64}\.(mp3|wav|m4a|ogg)$/.test(audioFilename)) {
    return null;
  }
  const targetPath = assertPathInside(PUBLIC_AUDIO_DIR, path.join(PUBLIC_AUDIO_DIR, audioFilename));
  try {
    const stat = await fs.stat(targetPath);
    if (!stat.isFile()) return null;
    const ext = path.extname(audioFilename).slice(1).toLowerCase();
    const mimeType =
      ext === 'wav'
        ? 'audio/wav'
        : ext === 'm4a'
        ? 'audio/mp4'
        : ext === 'ogg'
        ? 'audio/ogg'
        : 'audio/mpeg';
    return { filePath: targetPath, sizeBytes: stat.size, mimeType };
  } catch {
    return null;
  }
}

export interface SignedUrlPayload {
  kind: 'product' | 'proof';
  uid: string;
  orderId: string;
  productId?: string;
  storagePath: string;
  driver: 'gcs' | 'local';
  fileName: string;
  mimeType: string;
  exp: number;
  nonce: string;
}

export function signTemporaryToken(
  payload: Omit<SignedUrlPayload, 'exp' | 'nonce'>,
  ttlMs = MAX_SIGNED_URL_TTL_MS
): { token: string; expiresAt: number; expiresInSeconds: number } {
  const safeTtlMs = Math.min(Math.max(ttlMs, 5_000), MAX_SIGNED_URL_TTL_MS);
  const expiresAt = Date.now() + safeTtlMs;
  const fullPayload: SignedUrlPayload = {
    ...payload,
    exp: expiresAt,
    nonce: crypto.randomBytes(8).toString('hex'),
  };

  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', serverConfig.downloadSigningSecret)
    .update(encoded)
    .digest('base64url');

  return {
    token: `${encoded}.${sig}`,
    expiresAt,
    expiresInSeconds: Math.floor(safeTtlMs / 1000),
  };
}

export function verifyTemporaryToken(
  token: string,
  expectedKind: 'product' | 'proof',
  nowMs = Date.now()
): { valid: true; payload: SignedUrlPayload } | { valid: false; reason: 'invalid' | 'expired' } {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, reason: 'invalid' };
  }
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) {
    return { valid: false, reason: 'invalid' };
  }

  const expectedSig = crypto
    .createHmac('sha256', serverConfig.downloadSigningSecret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: 'invalid' };
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SignedUrlPayload;
    if (payload.kind !== expectedKind) {
      return { valid: false, reason: 'invalid' };
    }
    if (!Number.isFinite(payload.exp) || nowMs > payload.exp) {
      return { valid: false, reason: 'expired' };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: 'invalid' };
  }
}

export async function generateProductSignedDownload(
  params: {
    uid: string;
    orderId: string;
    productId: string;
    manifest: ProductFileManifest;
  }
): Promise<{ downloadUrl: string; expiresAt: string; expiresInSeconds: number; fileName: string }> {
  const { manifest } = params;

  if (manifest.storageDriver === 'gcs') {
    const bucket = getGcsBucket();
    if (bucket) {
      try {
        const expiresAtMs = Date.now() + MAX_SIGNED_URL_TTL_MS;
        const [signedUrl] = await bucket.file(manifest.storagePath).getSignedUrl({
          version: 'v4',
          action: 'read',
          expires: expiresAtMs,
          responseDisposition: `attachment; filename="${manifest.originalName.replace(/"/g, '')}"`,
          responseType: manifest.mimeType,
        });
        return {
          downloadUrl: signedUrl,
          expiresAt: new Date(expiresAtMs).toISOString(),
          expiresInSeconds: 120,
          fileName: manifest.originalName,
        };
      } catch (err) {
        console.warn(
          'Pembuatan GCS v4 Signed URL gagal, menggunakan endpoint stream bertanda tangan HMAC:',
          err instanceof Error ? err.message : String(err)
        );
      }
    }
  }

  const { token, expiresAt, expiresInSeconds } = signTemporaryToken(
    {
      kind: 'product',
      uid: params.uid,
      orderId: params.orderId,
      productId: params.productId,
      storagePath: manifest.storagePath,
      driver: manifest.storageDriver,
      fileName: manifest.originalName,
      mimeType: manifest.mimeType,
    },
    MAX_SIGNED_URL_TTL_MS
  );

  return {
    downloadUrl: `/api/downloads/stream?token=${encodeURIComponent(token)}`,
    expiresAt: new Date(expiresAt).toISOString(),
    expiresInSeconds,
    fileName: manifest.originalName,
  };
}

export function generatePaymentProofSignedUrl(
  uid: string,
  orderId: string,
  paymentProofPath: string
): string {
  const isGcs = paymentProofPath.startsWith('gcs:');
  const cleanPath = paymentProofPath.replace(/^(gcs:|local:)/, '');
  const ext = path.extname(cleanPath).slice(1).toLowerCase();
  const mimeType =
    ext === 'pdf'
      ? 'application/pdf'
      : ext === 'png'
      ? 'image/png'
      : ext === 'webp'
      ? 'image/webp'
      : 'image/jpeg';

  const { token } = signTemporaryToken(
    {
      kind: 'proof',
      uid,
      orderId,
      storagePath: cleanPath,
      driver: isGcs ? 'gcs' : 'local',
      fileName: `bukti-${orderId}.${ext || 'jpg'}`,
      mimeType,
    },
    MAX_SIGNED_URL_TTL_MS
  );

  return `/api/proofs/view?token=${encodeURIComponent(token)}`;
}

export async function readPrivateStoredFile(
  kind: 'product' | 'proof',
  driver: 'gcs' | 'local',
  storagePath: string
): Promise<Buffer> {
  if (driver === 'gcs') {
    const bucket = getGcsBucket();
    if (!bucket) {
      throw new Error('Bucket Google Cloud Storage belum dikonfigurasi.');
    }
    const [contents] = await bucket.file(storagePath).download();
    return contents;
  }

  const baseDir = kind === 'product' ? PRIVATE_PRODUCTS_DIR : PRIVATE_PROOFS_DIR;
  const resolved = assertPathInside(baseDir, path.join(baseDir, storagePath));
  return fs.readFile(resolved);
}
