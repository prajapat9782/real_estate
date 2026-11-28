'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import type { City, SupportInfo } from './types';

export interface SavedPlace {
  name: string;
  lat: number;
  lng: number;
}

interface AppData {
  cities: City[];
  support: SupportInfo | null;
  unread: number;
  refreshUnread: () => void;
  clearUnread: () => void;
  /** Preferred city, coaching/college location and language, kept in this browser. */
  city: string;
  setCity: (slug: string) => void;
  coaching: SavedPlace | null;
  setCoaching: (p: SavedPlace | null) => void;
  language: 'en' | 'hi';
  setLanguage: (l: 'en' | 'hi') => void;
}

const Ctx = createContext<AppData | null>(null);

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private mode */
  }
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cities, setCities] = useState<City[]>([]);
  const [support, setSupport] = useState<SupportInfo | null>(null);
  const [unread, setUnread] = useState(0);
  const [city, setCityState] = useState('kota');
  const [coaching, setCoachingState] = useState<SavedPlace | null>(null);
  const [language, setLanguageState] = useState<'en' | 'hi'>('en');

  useEffect(() => {
    setCityState(read('pa.city', 'kota'));
    setCoachingState(read<SavedPlace | null>('pa.coaching', null));
    setLanguageState(read<'en' | 'hi'>('pa.language', 'en'));
    api<City[]>('/meta/cities').then(setCities).catch(() => {});
    api<SupportInfo>('/meta/support').then(setSupport).catch(() => {});
  }, []);

  const refreshUnread = useCallback(() => {
    api<{ unread: number }>('/notifications?limit=1')
      .then((r) => setUnread(r.unread))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) refreshUnread();
    else setUnread(0);
  }, [user, refreshUnread]);

  const value: AppData = {
    cities,
    support,
    unread,
    refreshUnread,
    clearUnread: () => setUnread(0),
    city,
    setCity: (s) => {
      setCityState(s);
      write('pa.city', s);
    },
    coaching,
    setCoaching: (p) => {
      setCoachingState(p);
      write('pa.coaching', p);
    },
    language,
    setLanguage: (l) => {
      setLanguageState(l);
      write('pa.language', l);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
