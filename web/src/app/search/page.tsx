import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Filters } from '@/components/Filters';
import { PropertyCard } from '@/components/PropertyCard';
import { serverGet } from '@/lib/api';
import { cityName } from '@/lib/format';
import type { City, Paginated, Property } from '@/lib/types';

type SP = Record<string, string | string[] | undefined>;

const ALLOWED = [
  'listingType', 'categories', 'city', 'locality', 'q', 'minPrice', 'maxPrice', 'bhk', 'furnishing',
  'gender', 'foodIncluded', 'noBrokerage', 'ownerOnly', 'availableBy', 'lat', 'lng', 'radiusKm', 'sort', 'page',
];

function toQuery(sp: SP) {
  const q = new URLSearchParams();
  for (const k of ALLOWED) {
    const v = sp[k];
    if (typeof v === 'string' && v) q.set(k, v);
  }
  return q;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const city = typeof sp.city === 'string' ? cityName(sp.city) : 'Rajasthan & Delhi';
  const what = sp.listingType === 'sale' ? 'Property for sale' : 'PG, rooms and flats for rent';
  return { title: `${what} in ${city}` };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = toQuery(sp);
  if (!q.has('limit')) q.set('limit', '20');

  const [cities, result] = await Promise.all([
    serverGet<City[]>('/meta/cities', 3600).catch(() => [] as City[]),
    serverGet<Paginated<Property>>(`/properties?${q.toString()}`, 30).catch((e: Error) => e),
  ]);

  const page = Number(q.get('page') ?? 1);
  const pageLink = (n: number) => {
    const next = new URLSearchParams(q);
    next.delete('limit');
    next.set('page', String(n));
    return `/search?${next.toString()}`;
  };
  const sortLink = (s: string) => {
    const next = new URLSearchParams(q);
    next.delete('limit');
    next.delete('page');
    next.set('sort', s);
    return `/search?${next.toString()}`;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <Suspense>
        <Filters cities={cities} />
      </Suspense>

      <section>
        {result instanceof Error ? (
          <div className="card p-6 text-sm text-red-700">Could not load listings: {result.message}</div>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-gray-600">
                <b>{result.total}</b> {result.total === 1 ? 'property' : 'properties'} found
              </p>
              <div className="flex gap-1 text-xs">
                {[
                  ['newest', 'Newest'],
                  ['price_asc', 'Price ↑'],
                  ['price_desc', 'Price ↓'],
                  ...(q.get('lat') ? [['distance', 'Nearest']] : []),
                ].map(([v, l]) => (
                  <Link
                    key={v}
                    href={sortLink(v)}
                    className={`rounded-full border px-3 py-1 ${(q.get('sort') ?? 'newest') === v ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-300 bg-white'}`}
                  >
                    {l}
                  </Link>
                ))}
              </div>
            </div>

            {result.items.length === 0 ? (
              <div className="card p-10 text-center text-sm text-gray-500">
                No properties match these filters. Try a bigger budget or another locality.
              </div>
            ) : (
              <div className="grid gap-3">
                {result.items.map((p) => <PropertyCard key={p.id} p={p} />)}
              </div>
            )}

            {result.totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-2 text-sm">
                {page > 1 && <Link href={pageLink(page - 1)} className="btn-outline">← Previous</Link>}
                <span className="text-gray-500">Page {page} of {result.totalPages}</span>
                {page < result.totalPages && <Link href={pageLink(page + 1)} className="btn-outline">Next →</Link>}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
