'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from './api';
import type { Profile, TokenPair } from './types';

interface AuthState {
  user: Profile | null;
  loading: boolean;
  login: (tokens: TokenPair) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!tokenStore.get()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      setUser(await api<Profile>('/users/me'));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const onChange = () => {
      if (!tokenStore.get()) setUser(null);
    };
    window.addEventListener('pa-auth', onChange);
    return () => window.removeEventListener('pa-auth', onChange);
  }, [reload]);

  const login = useCallback(
    async (tokens: TokenPair) => {
      tokenStore.set(tokens);
      await reload();
    },
    [reload],
  );

  const logout = useCallback(async () => {
    const t = tokenStore.get();
    if (t) await api('/auth/logout', { method: 'POST', body: { refreshToken: t.refreshToken } }).catch(() => {});
    tokenStore.set(null);
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, loading, login, logout, reload }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
