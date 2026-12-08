import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { BankAccount, StoreSettings } from '../src/types/marketplace.ts';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const appletConfig = loadFirebaseAppletConfig();

const BOOTSTRAP_ADMIN_EMAIL = 'indro687@gmail.com';

// Ephemeral fallback secret when DOWNLOAD_SIGNING_SECRET is not provided in env
const runtimeSigningSecret =
  process.env.DOWNLOAD_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export const serverConfig = {
  port: Number(process.env.PORT || 3000),
  isProduction: process.env.NODE_ENV === 'production',
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID?.trim() || appletConfig.projectId,
  firestoreDatabaseId: appletConfig.firestoreDatabaseId || '(default)',
  gcsBucketName: process.env.GOOGLE_CLOUD_STORAGE_BUCKET?.trim() || '',
  appUrl: process.env.APP_URL?.trim() || '',
  downloadSigningSecret: runtimeSigningSecret,
  signedUrlTtlMs: 120_000, // Maksimal 2 menit sesuai ketentuan keamanan
  privateStorageRoot: path.resolve(process.cwd(), '.private-storage'),
};

export function getAdminEmailAllowlist(): string[] {
  const fromEnv = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  const combined = new Set<string>(fromEnv);
  // Sertakan pemilik proyek awal sebagai bootstrap admin jika belum diatur atau sebagai cadangan aman
  if (BOOTSTRAP_ADMIN_EMAIL) {
    combined.add(BOOTSTRAP_ADMIN_EMAIL.toLowerCase());
  }
  return Array.from(combined);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmailAllowlist().includes(email.trim().toLowerCase());
}

export function getDefaultStoreSettings(): StoreSettings {
  const bankAccounts: BankAccount[] = [];
  const bankName = process.env.BANK_NAME?.trim();
  const accountName = process.env.BANK_ACCOUNT_NAME?.trim();
  const accountNumber = process.env.BANK_ACCOUNT_NUMBER?.trim();

  if (bankName && accountName && accountNumber) {
    bankAccounts.push({
      id: 'env-default-bank',
      bankName,
      accountName,
      accountNumber,
    });
  }

  const envStoreName = process.env.STORE_NAME?.trim() || '';
  const lowerEnvName = envStoreName.toLowerCase();
  const defaultStoreName =
    !envStoreName ||
    lowerEnvName === 'indra' ||
    lowerEnvName === 'indranewspaper' ||
    lowerEnvName === 'pusat unduhan digital'
      ? 'Bina Mandiri Press'
      : envStoreName;

  return {
    storeName: defaultStoreName,
    paymentInstructions:
      'Transfer sesuai total tagihan IDR ke salah satu rekening resmi Bina Mandiri Press di bawah ini, lalu unggah bukti transfer (JPG, PNG, WEBP, atau PDF maksimal 5 MB). Akses unduhan dibuka setelah administrator memverifikasi mutasi dana masuk.',
    bankAccounts,
    qrisImage: '',
    contactWhatsApp: process.env.STORE_WHATSAPP?.trim() || '',
    promoVideoEnabled: false,
    promoVideoUrl: '',
    promoVideoPosterUrl: '',
    promoVideoTitle: '',
    promoVideoSubtitle: '',
    promoVideoCtaLabel: '',
    promoVideoProductId: '',
  };
}
