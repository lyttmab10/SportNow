import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../../backend/firebase.ts';
import { isBootstrapAdminEmail } from '../../backend/sportsService.ts';
import { cleanText, FIELD_LIMITS } from '../lib/validation.ts';
import { normalizeUserRole, type UserProfile, type UserRole } from '../types.ts';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  canManage: boolean;
  canScore: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function ensureUserProfile(firebaseUser: User): Promise<UserProfile | null> {
  if (!firebaseUser.email || !firebaseUser.emailVerified) {
    return null;
  }
  const ref = doc(db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      // Ensure bootstrapped admin email always carries ADMIN role visually if already granted by rule
      if (isBootstrapAdminEmail(firebaseUser.email) && existing.role !== 'ADMIN') {
        await updateDoc(ref, {
          role: 'ADMIN',
          isActive: true,
          updatedAt: serverTimestamp(),
        });
        return { ...existing, role: 'ADMIN', isActive: true };
      }
      return { ...existing, role: normalizeUserRole(existing.role) };
    }

    const initialRole: UserRole = isBootstrapAdminEmail(firebaseUser.email) ? 'ADMIN' : 'VIEWER';
    const fullName = cleanText(
      firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'ผู้ใช้งาน',
      FIELD_LIMITS.fullName,
    );
    await setDoc(ref, {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      fullName,
      role: initialRole,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return created.exists() ? (created.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const p = await ensureUserProfile(firebaseUser);
          setProfile(p);
        } catch (err) {
          console.error('Failed to sync profile:', err);
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loginWithGoogle = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        const p = await ensureUserProfile(cred.user);
        setProfile(p);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ กรุณาอนุญาตป๊อปอัปแล้วลองอีกครั้ง');
      } else {
        setAuthError('เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    const p = await ensureUserProfile(auth.currentUser);
    setProfile(p);
  };

  const effectiveRole: UserRole =
    user && isBootstrapAdminEmail(user.email)
      ? 'ADMIN'
      : profile?.isActive
        ? normalizeUserRole(profile.role)
        : 'VIEWER';

  const isSuperAdmin = !!(user && user.emailVerified && isBootstrapAdminEmail(user.email));
  const isAdmin = isSuperAdmin || effectiveRole === 'ADMIN';
  const canManage = isAdmin;
  const canScore = isAdmin || effectiveRole === 'REFEREE';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role: effectiveRole,
        authReady,
        signingIn,
        authError,
        canManage,
        canScore,
        isAdmin,
        isSuperAdmin,
        loginWithGoogle,
        logout,
        refreshProfile,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
