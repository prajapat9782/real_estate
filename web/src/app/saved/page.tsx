'use client';

import { useT } from '@/lib/app-data';
import { Heart, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { PropertyCard } from '@/components/PropertyCard';
import { RequireAuth } from '@/components/RequireAuth';
import { Chip, EmptyState, Pill, PhotoPlaceholder, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cityName, formatPrice, shortSuffix } from '@/lib/format';
import type { Paginated, Property } from '@/lib/types';

type SavedItem = { savedAt: string; available: boolean; property: Property };

function SavedList() {
  const t = useT();
  const [data, setData] = useState<SavedItem[] | null>(null);
  const [tab, setTab] = useState<'all' | 'available' | 'gone'>('all');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<Paginated<SavedItem>>('/saved?limit=50')
      .then((r) => setData(r.items))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const remove = async (id: string) => {
    await api(`/saved/${id}`, { method: 'DELETE' });
    load();
  };

  const avail = data?.filter((i) => i.available).length ?? 0;
  const gone = (data?.length ?? 0) - avail;
  const shown = data?.filter((i) => tab === 'all' || (tab === 'available') === i.available);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">{t('Saved')}</h1>
        {data && <p className="text-sm text-muted">{t(data.length === 1 ? '{n} place you liked' : '{n} places you liked', { n: data.length })}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip dark selected={tab === 'all'} onClick={() => setTab('all')}>{t('All')} · {data?.length ?? 0}</Chip>
        <Chip dark selected={tab === 'available'} onClick={() => setTab('available')}>{t('Available')} · {avail}</Chip>
        <Chip dark selected={tab === 'gone'} onClick={() => setTab('gone')}>{t('Gone')} · {gone}</Chip>
      </div>
      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : !shown ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Heart}
          message={t(tab === 'gone' ? 'Nothing here. Places you saved that get rented will show up here.' : 'Nothing saved yet. Tap the heart on any place to keep it here.')}
          action={tab !== 'gone' ? <Link href="/" className="btn-outline">{t('Find places')}</Link> : undefined}
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ property: p, available }) =>
            available ? (
              <PropertyCard key={p.id} p={{ ...p, isSaved: true }} onUnsave={load} />
            ) : (
              <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                <PhotoPlaceholder seed={2} className="size-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-muted line-through">{p.title}</p>
                  <p className="text-[13px] text-muted">{cityName(p.city, t)} · {formatPrice(p.price)}{shortSuffix(p.priceUnit, t)}</p>
                  <Pill className="mt-1">{t(p.listingType === 'rent' ? 'Rented out' : 'No longer available')}</Pill>
                </div>
                <button onClick={() => void remove(p.id)} aria-label={t('Remove')} className="flex size-11 items-center justify-center rounded-full text-faint hover:bg-ground"><X size={18} /></button>
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}

export default function SavedPage() {
  return (
    <RequireAuth>
      <SavedList />
    </RequireAuth>
  );
}
