'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, deviceId } from './api';
import { useAuth } from './auth';
import { LANG_COOKIE, type Lang, makeT, type T } from './i18n';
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
  language: Lang;
  setLanguage: (l: Lang) => void;
  /** Translate English UI text to the chosen language. */
  t: T;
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

export function AppDataProvider({ children, initialLang = 'en' }: { children: React.ReactNode; initialLang?: Lang }) {
  const { user } = useAuth();
  const router = useRouter();
  const [cities, setCities] = useState<City[]>([]);
  const [support, setSupport] = useState<SupportInfo | null>(null);
  const [unread, setUnread] = useState(0);
  const [city, setCityState] = useState('kota');
  const [coaching, setCoachingState] = useState<SavedPlace | null>(null);
  const [language, setLanguageState] = useState<Lang>(initialLang);
  const t = useMemo(() => makeT(language), [language]);

  useEffect(() => {
    setCityState(read('pa.city', 'kota'));
    setCoachingState(read<SavedPlace | null>('pa.coaching', null));
    deviceId(); // make sure the device cookie exists before the first search page load
    // People who picked a language before it was stored in a cookie
    const stored = read<Lang | null>('pa.language', null);
    if (stored && stored !== initialLang) {
      document.cookie = `${LANG_COOKIE}=${stored}; path=/; max-age=31536000; samesite=lax`;
      setLanguageState(stored);
      router.refresh();
    }
    api<City[]>('/meta/cities').then(setCities).catch(() => {});
    api<SupportInfo>('/meta/support').then(setSupport).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = l;
      router.refresh(); // re-render server pages (search, property) in the new language
    },
    t,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Translator for client components. */
export function useT(): T {
  return useAppData().t;
}

export function useAppData() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
