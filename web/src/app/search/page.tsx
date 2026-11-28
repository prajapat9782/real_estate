import { SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ActiveChips, Filters } from '@/components/Filters';
import { PropertyCard } from '@/components/PropertyCard';
import { SearchBox, SortMenu } from '@/components/SearchBar';
import { serverGet } from '@/lib/api';
import { cityName } from '@/lib/format';
import { SEARCH_PARAMS } from '@/lib/search';
import type { City, Paginated, Property } from '@/lib/types';

type SP = Record<string, string | string[] | undefined>;

function toQuery(sp: SP) {
  const q = new URLSearchParams();
  for (const k of SEARCH_PARAMS) {
    const v = sp[k];
    if (typeof v === 'string' && v) q.set(k, v);
  }
  return q;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const city = typeof sp.city === 'string' ? cityName(sp.city) : 'Rajasthan & Delhi';
  const what = sp.listingType === 'sale' ? 'Property for sale' : sp.categories === 'pg,hostel' ? 'PG and hostels' : 'PG, rooms and flats for rent';
  return { title: `${what} in ${city}` };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = toQuery(sp);
  q.set('limit', '18');

  const [cities, result] = await Promise.all([
    serverGet<City[]>('/meta/cities', 3600).catch(() => [] as City[]),
    serverGet<Paginated<Property>>(`/properties?${q.toString()}`, 30).catch((e: Error) => e),
  ]);

  const page = Number(q.get('page') ?? 1);
  const pageLink = (n: number) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') next.set(k, v);
    next.set('page', String(n));
    return `/search?${next.toString()}`;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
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
          <div className="card p-6 text-sm text-danger">Could not load places: {result.message}</div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted">
                <b className="text-midnight">{result.total}</b> {result.total === 1 ? 'place' : 'places'}
              </p>
              <Suspense>
                <SortMenu hasLocation={!!q.get('lat')} />
              </Suspense>
            </div>

            {result.items.length === 0 ? (
              <div className="flex flex-col items-center gap-5 px-6 py-14 text-center">
                <span className="flex size-[76px] items-center justify-center rounded-full bg-fill text-muted ring-8 ring-ground"><SearchX size={32} aria-hidden /></span>
                <p className="max-w-sm text-[15px] leading-relaxed text-muted">No places match. Try fewer filters or another locality.</p>
                <Link href="/search?listingType=rent" className="btn-outline">Clear filters</Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {result.items.map((p) => (
                  <PropertyCard key={p.id} p={p} />
                ))}
              </div>
            )}

            {result.totalPages > 1 && (
              <nav aria-label="Pages" className="mt-4 flex items-center justify-center gap-3 text-sm">
                {page > 1 && <Link href={pageLink(page - 1)} className="btn-outline">← Previous</Link>}
                <span className="text-muted">Page {page} of {result.totalPages}</span>
                {page < result.totalPages && <Link href={pageLink(page + 1)} className="btn-outline">Next →</Link>}
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
