import { Info, SearchX, Sparkles } from 'lucide-react';
import { getT } from '@/lib/i18n/server';
import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import Link from 'next/link';
import { Suspense } from 'react';
import { ActiveChips, Filters } from '@/components/Filters';
import { PropertyCard } from '@/components/PropertyCard';
import { AlertButton, SearchBox, SortMenu } from '@/components/SearchBar';
import { serverGet } from '@/lib/api';
import { cityName, RELAXED_NOTE, understoodChips } from '@/lib/format';
import { SEARCH_PARAMS } from '@/lib/search';
import type { City, SearchResult } from '@/lib/types';

type SP = Record<string, string | string[] | undefined>;

function toQuery(sp: SP) {
  const q = new URLSearchParams();
  for (const k of SEARCH_PARAMS) {
    const v = sp[k];
    if (typeof v === 'string' && v) q.set(k, v);
  }
  return q;
}

/** Who is searching (device cookie, else real IP + browser), so guests are counted once in area demand. */
async function visitorHeaders(): Promise<Record<string, string>> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  const out: Record<string, string> = {};
  const device = c.get('pa.device')?.value;
  if (device) out['X-Device-Id'] = device;
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip');
  if (ip) out['X-Forwarded-For'] = ip;
  const ua = h.get('user-agent');
  if (ua) out['User-Agent'] = ua;
  return out;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const t = await getT();
  const city = typeof sp.city === 'string' ? cityName(sp.city, t) : t('Rajasthan & Delhi');
  const what = t(sp.listingType === 'sale' ? 'Property for sale' : sp.categories === 'pg,hostel' ? 'PG and hostels' : 'PG, rooms and flats for rent');
  return { title: t('{what} in {city}', { what, city }) };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const t = await getT();
  const sp = await searchParams;
  const q = toQuery(sp);
  q.set('limit', '18');

  const [cities, result] = await Promise.all([
    serverGet<City[]>('/meta/cities', 3600).catch(() => [] as City[]),
    serverGet<SearchResult>(`/properties?${q.toString()}`, 30, await visitorHeaders()).catch((e: Error) => e),
  ]);

  const page = Number(q.get('page') ?? 1);
  const chips = result instanceof Error ? [] : understoodChips(result.understood, t);
  const alertLabel = (typeof sp.q === 'string' && sp.q) || [cityName(String(sp.city ?? ''), t), ...chips].filter(Boolean).join(' · ') || t('My search');
  const pageLink = (n: number) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') next.set(k, v);
    next.set('page', String(n));
    return `/search?${next.toString()}`;
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <Suspense>
        <Filters cities={cities} />
      </Suspense>

      <section className="flex min-w-0 flex-col gap-4">
        <Suspense>
          <SearchBox />
        </Suspense>
        <div className="flex flex-wrap items-center gap-2">
          <Suspense>
            <ActiveChips />
          </Suspense>
        </div>

        {result instanceof Error ? (
          <div className="card p-6 text-sm text-danger">{t('Could not load places:')} {result.message}</div>
        ) : (
          <>
            {chips.length > 0 && (
              <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                <Sparkles size={15} className="text-teal" aria-hidden /> {t('Searching for')}
                {chips.map((c) => <span key={c} className="rounded-full bg-ground px-2.5 py-1 font-semibold text-ink-2">{c}</span>)}
              </p>
            )}
            {result.relaxed && result.items.length > 0 && (
              <div className="flex flex-col gap-3 rounded-2xl border border-saffron-line bg-saffron-soft p-4 sm:flex-row sm:items-center">
                <Info size={20} className="shrink-0 text-saffron-text" aria-hidden />
                <p className="flex-1 text-sm text-saffron-deep">{t(RELAXED_NOTE[result.relaxed] ?? RELAXED_NOTE.fewer_filters)}</p>
                <Suspense><AlertButton label={alertLabel} /></Suspense>
              </div>
            )}
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted">
                <b className="text-midnight">{result.total}</b> {t(result.total === 1 ? 'place' : 'places')}
              </p>
              <Suspense>
                <SortMenu hasLocation={!!q.get('lat')} />
              </Suspense>
            </div>

            {result.items.length === 0 ? (
              <div className="flex flex-col items-center gap-5 px-6 py-14 text-center">
                <span className="flex size-[76px] items-center justify-center rounded-full bg-fill text-muted ring-8 ring-ground"><SearchX size={32} aria-hidden /></span>
                <p className="max-w-sm text-[15px] leading-relaxed text-muted">{t('Nothing listed here yet. Turn on an alert and we will tell you as soon as a matching place is added.')}</p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <Suspense><AlertButton label={alertLabel} strong /></Suspense>
                  <Link href="/search?listingType=rent" className="btn-outline min-h-11">{t('Clear filters')}</Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {result.items.map((p) => (
                  <PropertyCard key={p.id} p={p} />
                ))}
              </div>
            )}

            {result.totalPages > 1 && (
              <nav aria-label={t('Pages')} className="mt-4 flex items-center justify-center gap-3 text-sm">
                {page > 1 && <Link href={pageLink(page - 1)} className="btn-outline">{t('← Previous')}</Link>}
                <span className="text-muted">{t('Page {page} of {total}', { page, total: result.totalPages })}</span>
                {page < result.totalPages && <Link href={pageLink(page + 1)} className="btn-outline">{t('Next →')}</Link>}
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
