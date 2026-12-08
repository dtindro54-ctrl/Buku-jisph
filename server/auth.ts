import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { Request, Response, NextFunction } from 'express';
import { isAdminEmail, serverConfig } from './config.ts';

// Inisialisasi Firebase Admin SDK khusus verifikasi ID token (verifyIdToken).
// Tidak memerlukan IAM tambahan dan berjalan aman pada Starter Tier maupun proyek mandiri.
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: serverConfig.firebaseProjectId,
    });

const adminAuth = getAuth(adminApp);

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
  isAdmin: boolean;
  idToken: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export async function verifyIdTokenString(idToken: string): Promise<AuthenticatedUser> {
  const decoded = await adminAuth.verifyIdToken(idToken);
  const email = (decoded.email || '').trim().toLowerCase();
  const emailVerified = Boolean(decoded.email_verified);

  if (!decoded.uid || !email) {
    throw new Error('Token autentikasi tidak memiliki identitas pengguna yang lengkap.');
  }

  return {
    uid: decoded.uid,
    email,
    displayName: (decoded.name as string | undefined) || email.split('@')[0],
    photoURL: typeof decoded.picture === 'string' ? decoded.picture : undefined,
    emailVerified,
    isAdmin: emailVerified && isAdminEmail(email),
    idToken,
  };
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 20 ? token : null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu menggunakan akun Google.',
      });
      return;
    }

    const user = await verifyIdTokenString(token);
    if (!user.emailVerified) {
      res.status(403).json({
        error: 'Email akun Anda belum terverifikasi.',
      });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({
      error: 'Sesi login tidak valid atau telah kedaluwarsa. Silakan masuk kembali.',
    });
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (token) {
      const user = await verifyIdTokenString(token);
      if (user.emailVerified) {
        req.user = user;
      }
    }
  } catch {
    // Abaikan token tidak valid pada endpoint publik
  }
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  void requireAuth(req, res, () => {
    if (!req.user || !req.user.isAdmin) {
      res.status(403).json({
        error: 'Akses ditolak. Endpoint ini hanya diperuntukkan bagi administrator terverifikasi.',
      });
      return;
    }
    next();
  });
}
