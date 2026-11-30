'use client';

import { BellRing, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import { EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/app-data';
import { timeAgo } from '@/lib/format';
import type { SearchAlert } from '@/lib/types';

function Alerts() {
  const t = useT();
  const [items, setItems] = useState<SearchAlert[] | null>(null);
  const load = useCallback(() => {
    api<SearchAlert[]>('/search/alerts').then(setItems).catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const remove = async (id: string) => {
    setItems((cur) => cur?.filter((a) => a.id !== id) ?? null);
    await api(`/search/alerts/${id}`, { method: 'DELETE' }).catch(load);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">{t('My alerts')}</h1>
        <p className="text-sm text-muted">{t('We tell you as soon as a place matching these searches is listed.')}</p>
      </div>
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BellRing}
          message={t('No alerts yet. When a search finds nothing, tap "Tell me when available".')}
          action={<Link href="/search?listingType=rent" className="btn-outline">{t('Find places')}</Link>}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-line p-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-teal"><BellRing size={20} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{a.label}</p>
                <p className="text-xs text-muted">
                  {a.lastNotifiedAt ? t('Last match {when}', { when: timeAgo(a.lastNotifiedAt, t) }) : t('No match yet')} · {t('Created {when}', { when: timeAgo(a.createdAt, t) })}
                </p>
              </div>
              <Link href={`/search?${new URLSearchParams(a.params)}`} aria-label={t('Open search')} className="flex size-10 items-center justify-center rounded-full border border-line hover:bg-ground"><Search size={17} aria-hidden /></Link>
              <button onClick={() => void remove(a.id)} aria-label={t('Delete alert')} className="flex size-10 items-center justify-center rounded-full border border-line text-danger hover:bg-danger-soft"><Trash2 size={17} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AlertsPage() {
  return (
    <RequireAuth>
      <Alerts />
    </RequireAuth>
  );
}
