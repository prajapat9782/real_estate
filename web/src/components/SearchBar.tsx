'use client';

import { useT } from '@/lib/app-data';
import { Bell, BellRing, ChevronDown, GraduationCap, MapPin, Search, Tag, TrendingUp } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Suggestion } from '@/lib/types';
import { cx, Modal, OptionTile } from './ui';

const KIND_ICON = { locality: MapPin, landmark: GraduationCap, popular: TrendingUp, tag: Tag } as const;

/**
 * Search box with suggestions as you type (places, coaching/colleges, tags, searches that worked for others).
 * `action` = page to search on (home page sends people to /search).
 */
export function SearchBox({ action, extraParams, autoFocus }: { action?: string; extraParams?: Record<string, string>; autoFocus?: boolean }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get('q') ?? '');
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const city = extraParams?.city ?? sp.get('city') ?? undefined;

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return setItems([]);
    const timer = setTimeout(() => {
      api<Suggestion[]>(`/search/suggest?${new URLSearchParams({ q: text, ...(city ? { city } : {}) })}`)
        .then((r) => { setItems(r); setActive(-1); })
        .catch(() => setItems([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [q, city]);

  const go = (text: string) => {
    const next = new URLSearchParams(action ? '' : sp.toString());
    Object.entries(extraParams ?? {}).forEach(([k, v]) => v && next.set(k, v));
    if (text.trim()) next.set('q', text.trim());
    else next.delete('q');
    next.delete('page');
    setOpen(false);
    router.push(`${action ?? pathname}?${next.toString()}`);
  };

  const show = open && items.length > 0;
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(active >= 0 && items[active] ? items[active].text : q);
      }}
      className="relative flex items-center gap-2 rounded-[14px] bg-fill py-1.5 pr-1.5 pl-4"
    >
      <Search size={19} className="shrink-0 text-muted" aria-hidden />
      <label htmlFor="search-q" className="sr-only">{t('Search')}</label>
      <input
        id="search-q"
        role="combobox"
        aria-expanded={show}
        aria-controls="search-suggestions"
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `sugg-${active}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder={t('Try: boys pg talwandi with food')}
        className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-muted"
      />
      <button className="btn-primary min-h-10 px-4">{t('Search')}</button>
      {show && (
        <ul id="search-suggestions" role="listbox" className="absolute top-full right-0 left-0 z-20 mt-2 overflow-hidden rounded-2xl border border-line bg-white py-1.5 shadow-[0_12px_32px_rgba(17,24,39,0.12)]">
          {items.map((s, i) => {
            const Icon = KIND_ICON[s.kind];
            return (
              <li
                key={`${s.kind}-${s.text}`}
                id={`sugg-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => { e.preventDefault(); setQ(s.text); go(s.text); }}
                className={cx('flex min-h-11 cursor-pointer items-center gap-3 px-4 text-sm', i === active ? 'bg-teal-tint' : 'hover:bg-ground')}
              >
                <Icon size={16} className="shrink-0 text-teal" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{s.text}</span>
                <span className="text-xs text-muted">{t(s.kind === 'locality' ? 'Area' : s.kind === 'landmark' ? 'Landmark' : s.kind === 'tag' ? 'Tag' : 'Popular')}</span>
              </li>
            );
          })}
        </ul>
      )}
    </form>
  );
}

/** "Tell me when a place like this is listed": saves the current search as an alert. */
export function AlertButton({ label, strong }: { label: string; strong?: boolean }) {
  const t = useT();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const save = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`${pathname}?${sp.toString()}`)}`);
    setState('busy');
    const params = Object.fromEntries([...sp.entries()].filter(([k]) => !['page', 'sort', 'limit'].includes(k)));
    try {
      await api('/search/alerts', { method: 'POST', body: { label: label.slice(0, 120), params } });
      setState('done');
    } catch {
      setState('error');
    }
  };
  if (state === 'done') {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-teal-tint px-3.5 py-2.5 text-sm font-semibold text-teal-dark">
        <BellRing size={17} aria-hidden /> {t("Alert on. We'll notify you when a matching place is listed.")}
      </p>
    );
  }
  return (
    <button onClick={() => void save()} disabled={state === 'busy'} className={cx(strong ? 'btn-primary' : 'btn-teal-outline', 'min-h-11')}>
      <Bell size={17} aria-hidden /> {t(state === 'error' ? 'Try again' : 'Tell me when available')}
    </button>
  );
}

export function SortMenu({ hasLocation }: { hasLocation: boolean }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const options: [string, string][] = [
    ['newest', 'Newest first'],
    ['price_asc', 'Price: low to high'],
    ['price_desc', 'Price: high to low'],
    ...(hasLocation ? ([['distance', 'Nearest first']] as [string, string][]) : []),
  ];
  const current = sp.get('sort') ?? 'newest';
  const label = options.find(([v]) => v === current)?.[1] ?? 'Newest first';
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold hover:bg-ground">
        {t(label)} <ChevronDown size={16} aria-hidden />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy="sort-title">
        <div className="flex flex-col gap-2 p-5 pt-4 sm:p-6">
          <h2 id="sort-title" className="mb-2 font-display text-[22px] font-bold">{t('Sort by')}</h2>
          {options.map(([v, l]) => (
            <OptionTile
              key={v}
              title={t(l)}
              selected={current === v}
              onClick={() => {
                const next = new URLSearchParams(sp.toString());
                next.set('sort', v);
                next.delete('page');
                router.push(`${pathname}?${next.toString()}`, { scroll: false });
                setOpen(false);
              }}
            />
          ))}
        </div>
      </Modal>
    </>
  );
}
