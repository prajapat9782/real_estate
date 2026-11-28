'use client';

import { ChevronDown, ChevronRight, GraduationCap, Lock, MapPin, Search, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CityDialog } from '@/components/dialogs';
import { PropertyCard } from '@/components/PropertyCard';
import { EmptyState, Pill, Segmented, Spinner } from '@/components/ui';
import { api, toQuery } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import { cityName } from '@/lib/format';
import { type Mode, modeQuery } from '@/lib/search';
import type { Paginated, Property } from '@/lib/types';

export default function HomePage() {
  const t = useT();
  const { user } = useAuth();
  const { cities, city, coaching } = useAppData();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('rent');
  const [q, setQ] = useState('');
  const [cityOpen, setCityOpen] = useState(false);
  const [items, setItems] = useState<Property[] | null>(null);
  const cityLabel = t(cities.find((c) => c.slug === city)?.name ?? cityName(city));

  useEffect(() => {
    setItems(null);
    api<Paginated<Property>>(`/properties${toQuery({ ...modeQuery(mode), city, limit: 6 })}`)
      .then((r) => setItems(r.items))
      .catch(() => setItems([]));
  }, [city, mode]);

  const search = (e?: React.FormEvent) => {
    e?.preventDefault();
    router.push(`/search${toQuery({ ...modeQuery(mode), city, q: q.trim() || undefined })}`);
  };
  const nearHref = coaching
    ? `/search${toQuery({ ...modeQuery(mode), city, lat: coaching.lat, lng: coaching.lng, radiusKm: 5, sort: 'distance', near: coaching.name })}`
    : '/coaching';

  return (
    <div className="flex flex-col gap-12">
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 md:grid-cols-[1.1fr_0.9fr] md:gap-12">
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between md:justify-start md:gap-4">
            <div>
              <p className="text-[13px] text-muted">{user?.name ? t('Hi {name}', { name: user.name.split(' ')[0] }) : t('Welcome')}</p>
              <button onClick={() => setCityOpen(true)} className="-ml-1 flex min-h-9 items-center gap-1 rounded-lg px-1 font-display text-xl font-bold hover:bg-ground" aria-label={t('City: {city}. Change city', { city: cityLabel })}>
                <MapPin size={19} className="text-teal" aria-hidden />
                {cityLabel}
                <ChevronDown size={20} aria-hidden />
              </button>
            </div>
          </div>
          <h1 className="font-display text-[34px] leading-[1.1] font-bold md:text-[48px]">
            {t('New city?')}
            <br />
            <span className="text-teal">{t('Find your room in a day.')}</span>
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-muted md:text-[17px]">
            {t('PGs, hostels, rooms and flats in Kota, Jaipur, Sikar, Ajmer and Delhi. Every listing is checked by our team.')}
          </p>
          <form onSubmit={search} className="flex flex-col gap-3 rounded-[20px] border border-line bg-white p-3 shadow-[0_12px_32px_rgba(17,24,39,0.06)]">
            <Segmented<Mode> label={t('Looking for')} options={[['rent', 'Rent'], ['pg', 'PG / Hostel'], ['buy', 'Buy']]} value={mode} onChange={setMode} />
            <div className="flex items-center gap-2 rounded-[14px] bg-fill py-1.5 pr-1.5 pl-4">
              <Search size={19} className="shrink-0 text-muted" aria-hidden />
              <label htmlFor="home-q" className="sr-only">
                {t('Search')}
              </label>
              <input id="home-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Locality, landmark or coaching')} className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-muted" />
              <button className="btn-primary min-h-11 px-5">{t('Search')}</button>
            </div>
          </form>
        </div>

        <div className="flex flex-col gap-4">
          <Link href={nearHref} className="flex items-center gap-3.5 rounded-2xl bg-teal-tint p-4 transition hover:bg-[#dcefeb]">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal text-white">
              <GraduationCap size={22} aria-hidden />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[15px] font-semibold">{coaching ? t('Near {place}', { place: coaching.name }) : t('Near your coaching')}</span>
              <span className="text-[13px] text-teal-dark">{t(coaching ? 'Rooms sorted by distance from here' : 'Add your coaching or college to see distances')}</span>
            </span>
            <ChevronRight size={20} className="text-teal-dark" aria-hidden />
          </Link>
          <ul className="flex flex-col gap-3.5 rounded-2xl border border-line p-5">
            {[
              [ShieldCheck, 'Every listing checked', 'Our team approves each property before it goes live.'],
              [Lock, 'Your number stays private', 'Owners and brokers never see it. Support handles every call.'],
              [MapPin, 'Near your coaching or college', 'See how far each place is from where you study or work.'],
            ].map(([Icon, ti, d]) => {
              const I = Icon as typeof Lock;
              return (
                <li key={ti as string} className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-teal-tint text-teal">
                    <I size={18} aria-hidden />
                  </span>
                  <span className="flex flex-col">
                    <span className="text-[15px] font-semibold">{t(ti as string)}</span>
                    <span className="text-sm text-muted">{t(d as string)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold">{t('Popular searches')}</h2>
        <div className="flex flex-wrap gap-2">
          {[
            ['Boys PG in Kota', '/search?city=kota&listingType=rent&categories=pg,hostel&gender=male'],
            ['Girls hostel in Kota', '/search?city=kota&listingType=rent&categories=pg,hostel&gender=female'],
            ['PG with food in Sikar', '/search?city=sikar&listingType=rent&categories=pg&foodIncluded=true'],
            ['Flats in Jaipur, no brokerage', '/search?city=jaipur&listingType=rent&categories=flat&noBrokerage=true'],
            ['PG in Mukherjee Nagar', '/search?city=delhi&listingType=rent&q=Mukherjee'],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="min-h-10 rounded-full border border-line-2 px-4 py-2 text-sm font-semibold hover:border-teal hover:text-teal-dark">
              {t(label)}
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold">{t('New in {city}', { city: cityLabel })}</h2>
          <Link href={`/search${toQuery({ ...modeQuery(mode), city })}`} className="text-sm font-semibold text-teal-dark hover:underline">
            {t('See all')}
          </Link>
        </div>
        {items === null ? (
          <Spinner />
        ) : items.length === 0 ? (
          <EmptyState icon={Search} message={t('No places in {city} for this search yet. Try another city or switch Rent / PG / Buy.', { city: cityLabel })} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <PropertyCard key={p.id} p={p} />
            ))}
          </div>
        )}
      </section>

      {!user && (
        <section className="flex flex-col items-start gap-3 rounded-[20px] bg-midnight p-6 text-white md:flex-row md:items-center md:justify-between">
          <div>
            <Pill tone="saffron">{t('For owners, PG and hostel owners')}</Pill>
            <p className="mt-2 font-display text-xl font-bold">{t('List your property for free')}</p>
            <p className="text-sm text-[#d1d5db]">{t('Reach students and working people moving to your city.')}</p>
          </div>
          <Link href="/login?next=/seller" className="btn min-h-12 bg-white px-5 text-midnight hover:bg-ground">
            {t('Start listing')}
          </Link>
        </section>
      )}

      <CityDialog open={cityOpen} onClose={() => setCityOpen(false)} />
    </div>
  );
}
