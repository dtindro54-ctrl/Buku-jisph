import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser, testConnection } from '../service/firebase';
import { api } from '../service/api';
import type { AuthSessionUser } from '../types/marketplace';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  sessionUser: AuthSessionUser | null;
  loading: boolean;
  authError: string | null;
  loginWithGoogle: () => Promise<AuthSessionUser | null>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncServerSession = useCallback(async (fbUser: FirebaseUser | null) => {
    if (!fbUser) {
      setSessionUser(null);
      return null;
    }
    try {
      const { user } = await api.getMe();
      setSessionUser(user);
      setAuthError(null);
      return user;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memverifikasi sesi akun.';
      setAuthError(message);
      setSessionUser({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Pengguna',
        photoURL: fbUser.photoURL || undefined,
        isAdmin: false,
      });
      return null;
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await syncServerSession(user);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [syncServerSession]);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const credential = await signInWithGoogle();
      return await syncServerSession(credential.user);
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Login Google dibatalkan.'
          : 'Gagal masuk dengan akun Google. Pastikan jendela pop-up diizinkan.';
      setAuthError(message);
      throw new Error(message);
    }
  }, [syncServerSession]);

  const logout = useCallback(async () => {
    await signOutUser();
    setFirebaseUser(null);
    setSessionUser(null);
  }, []);

  const refreshSession = useCallback(async () => {
    await syncServerSession(auth.currentUser);
  }, [syncServerSession]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        sessionUser,
        loading,
        authError,
        loginWithGoogle,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
