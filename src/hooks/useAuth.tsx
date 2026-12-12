import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  loadUserProfileFromFirestore,
  syncDailyQuotaToFirestore,
  syncUserProfileToFirestore,
} from '../lib/firestoreService';
import type { ChatQuotaInfo, UserPublic } from '../shared/types';
import {
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  DAILY_VIDEO_LIMIT,
  getTimeUntilNextResetUtc7,
  getTodayDateKey,
} from '../shared/logic';
import {
  apiFetch,
  getStoredAdminToken,
  getStoredUserToken,
  setStoredAdminToken,
  setStoredUserToken,
} from '../utils/api';

interface ResetInfo {
  hours: number;
  minutes: number;
  nextResetIso: string;
}

interface AuthContextValue {
  user: UserPublic | null;
  firebaseUser: FirebaseUser | null;
  quota: ChatQuotaInfo;
  imageQuota: ChatQuotaInfo;
  videoQuota: ChatQuotaInfo;
  videoResetInfo: ResetInfo;
  likedToolIds: string[];
  isAdmin: boolean;
  loadingAuth: boolean;
  pendingMediaCount: number;
  refreshMe: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<{ verificationSent: boolean }>;
  loginWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  adminLogin: (code: string) => Promise<void>;
  adminLogout: () => Promise<void>;
  setQuota: (q: ChatQuotaInfo) => void;
  setImageQuota: (q: ChatQuotaInfo) => void;
  setVideoQuota: (q: ChatQuotaInfo) => void;
  setLikedToolIds: (ids: string[]) => void;
}

const DEFAULT_CHAT_QUOTA: ChatQuotaInfo = {
  limit: DAILY_CHAT_LIMIT,
  used: 0,
  remaining: 0,
  date: '',
};

const DEFAULT_IMAGE_QUOTA: ChatQuotaInfo = {
  limit: DAILY_IMAGE_LIMIT,
  used: 0,
  remaining: 0,
  date: '',
};

const DEFAULT_VIDEO_QUOTA: ChatQuotaInfo = {
  limit: DAILY_VIDEO_LIMIT,
  used: 0,
  remaining: 0,
  date: '',
};

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCAL_LIKES_KEY = 'ainawyin_local_likes';

function readLocalLikes(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_LIKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Firebase Console chưa bật phương thức Email/Password (vào Authentication → Sign-in method → Email/Password để kích hoạt) hoặc hãy dùng Đăng nhập bằng Google bên dưới.';
    case 'auth/email-already-in-use':
      return 'Email này đã được đăng ký tài khoản.';
    case 'auth/invalid-email':
      return 'Địa chỉ email không hợp lệ.';
    case 'auth/weak-password':
      return 'Mật khẩu quá yếu (cần ít nhất 6 ký tự).';
    case 'auth/user-disabled':
      return 'Tài khoản này đã bị vô hiệu hóa.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu không chính xác.';
    case 'auth/too-many-requests':
      return 'Bạn đã thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
    case 'auth/popup-closed-by-user':
      return 'Cửa sổ đăng nhập Google đã bị đóng.';
    default:
      return err instanceof Error ? err.message : 'Xác thực Firebase thất bại.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [quota, setQuota] = useState<ChatQuotaInfo>(DEFAULT_CHAT_QUOTA);
  const [imageQuota, setImageQuota] = useState<ChatQuotaInfo>(DEFAULT_IMAGE_QUOTA);
  const [videoQuota, setVideoQuota] = useState<ChatQuotaInfo>(DEFAULT_VIDEO_QUOTA);
  const [videoResetInfo, setVideoResetInfo] = useState<ResetInfo>(() =>
    getTimeUntilNextResetUtc7()
  );
  const [likedToolIds, setLikedToolIdsState] = useState<string[]>(readLocalLikes);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [pendingMediaCount, setPendingMediaCount] = useState(0);

  const setLikedToolIds = useCallback((ids: string[]) => {
    setLikedToolIdsState(ids);
    try {
      localStorage.setItem(LOCAL_LIKES_KEY, JSON.stringify(ids));
    } catch {
      // ignore
    }
  }, []);

  const refreshPendingCount = useCallback(async () => {
    try {
      const data = await apiFetch<{ pendingCount?: number }>('/api/gallery');
      setPendingMediaCount(data.pendingCount ?? 0);
    } catch {
      // ignore
    }
  }, []);

  const syncWithBackend = useCallback(async (fbUser: FirebaseUser | null, usernameHint?: string) => {
    try {
      if (fbUser) {
        const idToken = await fbUser.getIdToken();
        const data = await apiFetch<{
          user: UserPublic;
          quota: ChatQuotaInfo;
          imageQuota: ChatQuotaInfo;
          videoQuota: ChatQuotaInfo;
          videoResetInfo?: ResetInfo;
          likedToolIds: string[];
          isAdmin: boolean;
        }>('/api/auth/firebase-sync', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ username: usernameHint }),
        });

        setUser(data.user);
        setQuota(data.quota);
        setImageQuota(data.imageQuota || DEFAULT_IMAGE_QUOTA);
        setVideoQuota(data.videoQuota || DEFAULT_VIDEO_QUOTA);
        if (data.videoResetInfo) setVideoResetInfo(data.videoResetInfo);
        setLikedToolIdsState(data.likedToolIds || []);
        setIsAdmin(Boolean(data.isAdmin || getStoredAdminToken()));

        if (fbUser.emailVerified) {
          void syncUserProfileToFirestore(fbUser, {
            username: data.user.username,
            likedToolIds: data.likedToolIds,
          }).catch(() => {});
          void syncDailyQuotaToFirestore(fbUser.uid, getTodayDateKey(), {
            chatUsed: data.quota.used,
            imageUsed: data.imageQuota.used,
            videoUsed: data.videoQuota.used,
          }).catch(() => {});
        }
        return;
      }

      const data = await apiFetch<{
        user: UserPublic | null;
        quota: ChatQuotaInfo;
        imageQuota?: ChatQuotaInfo;
        videoQuota?: ChatQuotaInfo;
        videoResetInfo?: ResetInfo;
        likedToolIds: string[];
        isAdmin: boolean;
      }>('/api/auth/me');

      if (data.user) {
        setUser(data.user);
        setQuota(data.quota);
        setImageQuota(data.imageQuota || DEFAULT_IMAGE_QUOTA);
        setVideoQuota(data.videoQuota || DEFAULT_VIDEO_QUOTA);
        if (data.videoResetInfo) setVideoResetInfo(data.videoResetInfo);
        setLikedToolIdsState(data.likedToolIds || []);
      } else {
        setUser(null);
        setQuota(DEFAULT_CHAT_QUOTA);
        setImageQuota(DEFAULT_IMAGE_QUOTA);
        setVideoQuota(DEFAULT_VIDEO_QUOTA);
        if (getStoredUserToken()) {
          setStoredUserToken(null);
        }
      }

      setIsAdmin(Boolean(data.isAdmin));
      if (!data.isAdmin && getStoredAdminToken()) {
        setStoredAdminToken(null);
      }
    } catch {
      setUser(null);
      setIsAdmin(Boolean(getStoredAdminToken()));
    }
  }, []);

  const refreshMe = useCallback(async () => {
    await syncWithBackend(auth.currentUser);
  }, [syncWithBackend]);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      await syncWithBackend(fbUser);
      if (fbUser) {
        const fsProfile = await loadUserProfileFromFirestore(fbUser.uid);
        if (fsProfile?.disabled) {
          await signOut(auth);
          setUser(null);
        }
      }
      if (active) {
        setLoadingAuth(false);
      }
    });
    void refreshPendingCount();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncWithBackend, refreshPendingCount]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const cleanId = identifier.trim();
      if (cleanId.includes('@')) {
        try {
          const cred = await signInWithEmailAndPassword(auth, cleanId, password);
          await syncWithBackend(cred.user);
          return;
        } catch (fbErr) {
          const code = (fbErr as { code?: string })?.code || '';
          // Only fall back to legacy store if account doesn't exist in Firebase or Email/Pass is off
          if (
            code !== 'auth/user-not-found' &&
            code !== 'auth/invalid-credential' &&
            code !== 'auth/operation-not-allowed'
          ) {
            throw new Error(mapFirebaseAuthError(fbErr));
          }
          // Try legacy account fallback cleanly
          try {
            const data = await apiFetch<{
              token: string;
              user: UserPublic;
              quota: ChatQuotaInfo;
              imageQuota?: ChatQuotaInfo;
              videoQuota?: ChatQuotaInfo;
              videoResetInfo?: ResetInfo;
              likedToolIds: string[];
            }>('/api/auth/login', {
              method: 'POST',
              body: JSON.stringify({ identifier: cleanId, password }),
            });
            setStoredUserToken(data.token);
            setUser(data.user);
            setQuota(data.quota);
            setImageQuota(data.imageQuota || DEFAULT_IMAGE_QUOTA);
            setVideoQuota(data.videoQuota || DEFAULT_VIDEO_QUOTA);
            if (data.videoResetInfo) setVideoResetInfo(data.videoResetInfo);
            setLikedToolIdsState(data.likedToolIds || []);
            return;
          } catch {
            throw new Error(mapFirebaseAuthError(fbErr));
          }
        }
      }

      // Username login (legacy v1 accounts)
      const data = await apiFetch<{
        token: string;
        user: UserPublic;
        quota: ChatQuotaInfo;
        imageQuota?: ChatQuotaInfo;
        videoQuota?: ChatQuotaInfo;
        videoResetInfo?: ResetInfo;
        likedToolIds: string[];
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: cleanId, password }),
      });
      setStoredUserToken(data.token);
      setUser(data.user);
      setQuota(data.quota);
      setImageQuota(data.imageQuota || DEFAULT_IMAGE_QUOTA);
      setVideoQuota(data.videoQuota || DEFAULT_VIDEO_QUOTA);
      if (data.videoResetInfo) setVideoResetInfo(data.videoResetInfo);
      setLikedToolIdsState(data.likedToolIds || []);
    },
    [syncWithBackend]
  );

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: username.trim() });
        let verificationSent = false;
        try {
          await sendEmailVerification(cred.user);
          verificationSent = true;
        } catch {
          verificationSent = false;
        }
        await syncWithBackend(cred.user, username.trim());
        return { verificationSent };
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [syncWithBackend]
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await syncWithBackend(cred.user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, [syncWithBackend]);

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Bạn chưa đăng nhập.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredUserToken(null);
    setFirebaseUser(null);
    setUser(null);
    setQuota(DEFAULT_CHAT_QUOTA);
    setImageQuota(DEFAULT_IMAGE_QUOTA);
    setVideoQuota(DEFAULT_VIDEO_QUOTA);
    setIsAdmin(Boolean(getStoredAdminToken()));
    setLikedToolIdsState(readLocalLikes());
  }, []);

  const adminLogin = useCallback(
    async (code: string) => {
      const data = await apiFetch<{ adminToken: string; isAdmin: boolean }>('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setStoredAdminToken(data.adminToken);
      setIsAdmin(true);
      await refreshPendingCount();
    },
    [refreshPendingCount]
  );

  const adminLogout = useCallback(async () => {
    try {
      await apiFetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredAdminToken(null);
    await syncWithBackend(auth.currentUser);
  }, [syncWithBackend]);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        quota,
        imageQuota,
        videoQuota,
        videoResetInfo,
        likedToolIds,
        isAdmin,
        loadingAuth,
        pendingMediaCount,
        refreshMe,
        refreshPendingCount,
        login,
        register,
        loginWithGoogle,
        sendPasswordReset,
        resendVerificationEmail,
        logout,
        adminLogin,
        adminLogout,
        setQuota,
        setImageQuota,
        setVideoQuota,
        setLikedToolIds,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
