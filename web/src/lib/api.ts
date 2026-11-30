import type { TokenPair } from './types';

/** Only the base address lives in env, so moving the API = change one line in .env */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const DEVICE_KEY = 'pa.device';

/**
 * A random id for this browser, so a guest searching five times counts as one person in area demand.
 * Not linked to anything personal. Also kept in a cookie for server-rendered search pages.
 */
export function deviceId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, id);
    }
    if (!document.cookie.includes(`${DEVICE_KEY}=`)) document.cookie = `${DEVICE_KEY}=${id}; path=/; max-age=31536000; samesite=lax`;
    return id;
  } catch {
    return null;
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? res.statusText;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

/** Server components: public, cached for 60s (good for SEO pages). */
export async function serverGet<T>(path: string, revalidate = 60, headers?: Record<string, string>): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, headers ? { headers, cache: 'no-store' } : { next: { revalidate } });
  return parse<T>(res);
}

// ------------------------------------------------------------ browser session

const KEY = 'pa.tokens';

export const tokenStore = {
  get(): TokenPair | null {
    if (typeof window === 'undefined') return null;
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  },
  set(t: TokenPair | null) {
    try {
      if (t) localStorage.setItem(KEY, JSON.stringify(t));
      else localStorage.removeItem(KEY);
    } catch {
      /* private mode */
    }
    window.dispatchEvent(new Event('pa-auth'));
  },
};

let refreshing: Promise<TokenPair | null> | null = null;

async function refreshTokens(): Promise<TokenPair | null> {
  const current = tokenStore.get();
  if (!current) return null;
  // Several requests can hit 401 together; refresh only once.
  refreshing ??= fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: current.refreshToken }),
  })
    .then(async (r) => (r.ok ? ((await r.json()) as TokenPair) : null))
    .catch(() => null)
    .then((t) => {
      tokenStore.set(t);
      return t;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Init = Omit<RequestInit, 'body'> & { body?: unknown };

/** Browser requests with the access token; on 401 refreshes once and retries. */
export async function api<T>(path: string, init: Init = {}): Promise<T> {
  const send = (token?: string) => {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const device = deviceId();
    if (device) headers.set('X-Device-Id', device);
    let body: BodyInit | undefined;
    if (init.body instanceof FormData) body = init.body;
    else if (init.body !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(init.body);
    }
    return fetch(`${API_URL}${path}`, { ...init, headers, body });
  };

  let res = await send(tokenStore.get()?.accessToken);
  if (res.status === 401 && tokenStore.get()) {
    const fresh = await refreshTokens();
    if (fresh) res = await send(fresh.accessToken);
  }
  return parse<T>(res);
}

export function toQuery(params: Record<string, string | number | boolean | undefined | null>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}
