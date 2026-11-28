import Link from 'next/link';
import { PropertyCard } from '@/components/PropertyCard';
import { serverGet } from '@/lib/api';
import type { City, Paginated, Property } from '@/lib/types';

export default async function HomePage() {
  const [cities, latest] = await Promise.all([
    serverGet<City[]>('/meta/cities', 3600).catch(() => [] as City[]),
    serverGet<Paginated<Property>>('/properties?limit=4').catch(() => null),
  ]);

  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 px-6 py-10 text-white">
        <h1 className="text-2xl font-bold sm:text-3xl">New city? Find your room in a day.</h1>
        <p className="mt-2 max-w-xl text-brand-100">
          PGs, hostels, rooms and flats for students and working people. Our support team helps you with every listing.
        </p>
        <form action="/search" className="mt-6 flex flex-col gap-2 rounded-xl bg-white p-2 sm:flex-row">
          <select name="listingType" defaultValue="rent" className="input border-0 sm:w-32">
            <option value="rent">Rent</option>
            <option value="sale">Buy</option>
          </select>
          <select name="city" defaultValue="" className="input border-0 sm:w-40">
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <input name="q" placeholder="Locality, landmark or coaching…" className="input flex-1 border-0 text-gray-900" />
          <button className="btn-primary">Search</button>
        </form>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Browse by city</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {cities.map((c) => (
            <Link key={c.slug} href={`/search?city=${c.slug}&listingType=rent`} className="card p-4 hover:border-brand-500">
              <p className="font-semibold">{c.name}</p>
              <p className="text-xs text-gray-500">{c.nameHi} · {c.state}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Popular searches</h2>
        <div className="flex flex-wrap gap-2 text-sm">
          {[
            ['Boys PG in Kota', '/search?city=kota&categories=pg,hostel&gender=male'],
            ['Girls hostel in Kota', '/search?city=kota&categories=pg,hostel&gender=female'],
            ['PG with food in Sikar', '/search?city=sikar&categories=pg&foodIncluded=true'],
            ['Flats in Jaipur, no brokerage', '/search?city=jaipur&categories=flat&noBrokerage=true'],
            ['PG in Mukherjee Nagar', '/search?city=delhi&q=Mukherjee'],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="rounded-full border border-gray-300 bg-white px-3 py-1 hover:border-brand-500">
              {label}
            </Link>
          ))}
        </div>
      </section>

      {latest && latest.items.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Newly listed</h2>
            <Link href="/search" className="text-sm text-brand-600">See all →</Link>
          </div>
          <div className="grid gap-3">
            {latest.items.map((p) => <PropertyCard key={p.id} p={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
