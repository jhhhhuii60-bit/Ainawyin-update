import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ChatQuotaInfo, UserPublic } from '../shared/types';
import { DAILY_CHAT_LIMIT, DAILY_IMAGE_LIMIT } from '../shared/logic';
import {
  apiFetch,
  getStoredAdminToken,
  getStoredUserToken,
  setStoredAdminToken,
  setStoredUserToken,
} from '../utils/api';

interface AuthContextValue {
  user: UserPublic | null;
  quota: ChatQuotaInfo;
  imageQuota: ChatQuotaInfo;
  likedToolIds: string[];
  isAdmin: boolean;
  loadingAuth: boolean;
  pendingMediaCount: number;
  refreshMe: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  adminLogin: (code: string) => Promise<void>;
  adminLogout: () => Promise<void>;
  setQuota: (q: ChatQuotaInfo) => void;
  setImageQuota: (q: ChatQuotaInfo) => void;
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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [quota, setQuota] = useState<ChatQuotaInfo>(DEFAULT_CHAT_QUOTA);
  const [imageQuota, setImageQuota] = useState<ChatQuotaInfo>(DEFAULT_IMAGE_QUOTA);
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

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiFetch<{
        user: UserPublic | null;
        quota: ChatQuotaInfo;
        imageQuota?: ChatQuotaInfo;
        likedToolIds: string[];
        isAdmin: boolean;
      }>('/api/auth/me');

      if (data.user) {
        setUser(data.user);
        setQuota(data.quota);
        setImageQuota(data.imageQuota || DEFAULT_IMAGE_QUOTA);
        setLikedToolIdsState(data.likedToolIds);
      } else {
        setUser(null);
        setQuota(DEFAULT_CHAT_QUOTA);
        setImageQuota(DEFAULT_IMAGE_QUOTA);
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
      setIsAdmin(false);
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
    void refreshPendingCount();
  }, [refreshMe, refreshPendingCount]);

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await apiFetch<{
      token: string;
      user: UserPublic;
      quota: ChatQuotaInfo;
      imageQuota?: ChatQuotaInfo;
      likedToolIds: string[];
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredUserToken(data.token);
    setUser(data.user);
    setQuota(data.quota);
    setImageQuota(data.imageQuota || DEFAULT_IMAGE_QUOTA);
    setLikedToolIdsState(data.likedToolIds || []);
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    const data = await apiFetch<{
      token: string;
      user: UserPublic;
      quota: ChatQuotaInfo;
      imageQuota?: ChatQuotaInfo;
      likedToolIds: string[];
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
    setStoredUserToken(data.token);
    setUser(data.user);
    setQuota(data.quota);
    setImageQuota(data.imageQuota || DEFAULT_IMAGE_QUOTA);
    setLikedToolIdsState(data.likedToolIds || []);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredUserToken(null);
    setUser(null);
    setQuota(DEFAULT_CHAT_QUOTA);
    setImageQuota(DEFAULT_IMAGE_QUOTA);
    setLikedToolIdsState(readLocalLikes());
  }, []);

  const adminLogin = useCallback(async (code: string) => {
    const data = await apiFetch<{ adminToken: string; isAdmin: boolean }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    setStoredAdminToken(data.adminToken);
    setIsAdmin(true);
    await refreshPendingCount();
  }, [refreshPendingCount]);

  const adminLogout = useCallback(async () => {
    try {
      await apiFetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredAdminToken(null);
    setIsAdmin(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        quota,
        imageQuota,
        likedToolIds,
        isAdmin,
        loadingAuth,
        pendingMediaCount,
        refreshMe,
        refreshPendingCount,
        login,
        register,
        logout,
        adminLogin,
        adminLogout,
        setQuota,
        setImageQuota,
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
