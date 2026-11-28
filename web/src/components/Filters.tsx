'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { City } from '@/lib/types';

const CATEGORIES = [
  ['pg', 'PG'], ['hostel', 'Hostel'], ['room', 'Room'], ['flat', 'Flat'],
  ['house', 'House'], ['plot', 'Plot'], ['commercial', 'Commercial'],
] as const;

export function Filters({ cities }: { cities: City[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);

  const get = (k: string) => sp.get(k) ?? '';
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    next.delete('page');
    router.push(`${pathname}?${next.toString()}`);
  };

  const cats = get('categories').split(',').filter(Boolean);
  const toggleCat = (c: string) => {
    const nextCats = cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c];
    set({ categories: nextCats.join(',') || null });
  };

  const city = cities.find((c) => c.slug === get('city'));

  return (
    <aside className="card p-4">
      <button className="flex w-full items-center justify-between font-semibold lg:pointer-events-none" onClick={() => setOpen(!open)}>
        Filters <span className="text-gray-400 lg:hidden">{open ? '▲' : '▼'}</span>
      </button>

      <div className={`${open ? 'block' : 'hidden'} mt-4 space-y-4 lg:block`}>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1 text-sm">
          {(['rent', 'sale'] as const).map((t) => (
            <button
              key={t}
              onClick={() => set({ listingType: t })}
              className={`rounded-md py-1.5 ${get('listingType') === t ? 'bg-white font-medium shadow-sm' : 'text-gray-600'}`}
            >
              {t === 'rent' ? 'Rent' : 'Buy'}
            </button>
          ))}
        </div>

        <div>
          <label className="label">City</label>
          <select className="input" value={get('city')} onChange={(e) => set({ city: e.target.value, locality: null, lat: null, lng: null })}>
            <option value="">All cities</option>
            {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>

        {city && (
          <div>
            <label className="label">Locality</label>
            <select className="input" value={get('locality')} onChange={(e) => set({ locality: e.target.value })}>
              <option value="">Any locality</option>
              {city.localities.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
        )}

        <div>
          <label className="label">Type</label>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map(([v, l]) => (
              <button
                key={v}
                onClick={() => toggleCat(v)}
                className={`rounded-full border px-3 py-1 text-xs ${cats.includes(v) ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-300'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Budget (₹)</label>
          <div className="flex gap-2">
            <input className="input" type="number" placeholder="Min" defaultValue={get('minPrice')} onBlur={(e) => set({ minPrice: e.target.value })} />
            <input className="input" type="number" placeholder="Max" defaultValue={get('maxPrice')} onBlur={(e) => set({ maxPrice: e.target.value })} />
          </div>
        </div>

        <div>
          <label className="label">For</label>
          <select className="input" value={get('gender')} onChange={(e) => set({ gender: e.target.value })}>
            <option value="">Anyone</option>
            <option value="male">Boys / Men</option>
            <option value="female">Girls / Women</option>
          </select>
        </div>

        <div>
          <label className="label">Furnishing</label>
          <select className="input" value={get('furnishing')} onChange={(e) => set({ furnishing: e.target.value })}>
            <option value="">Any</option>
            <option value="fully">Fully furnished</option>
            <option value="semi">Semi-furnished</option>
            <option value="unfurnished">Unfurnished</option>
          </select>
        </div>

        <div>
          <label className="label">BHK</label>
          <div className="flex gap-1.5">
            {['1', '2', '3', '4'].map((b) => {
              const list = get('bhk').split(',').filter(Boolean);
              const on = list.includes(b);
              return (
                <button
                  key={b}
                  onClick={() => set({ bhk: (on ? list.filter((x) => x !== b) : [...list, b]).join(',') || null })}
                  className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-300'}`}
                >
                  {b}{b === '4' ? '+' : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 text-sm">
          {[
            ['foodIncluded', 'Food included'],
            ['noBrokerage', 'No brokerage'],
            ['ownerOnly', 'Direct from owner'],
          ].map(([k, l]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" checked={get(k) === 'true'} onChange={(e) => set({ [k]: e.target.checked ? 'true' : null })} />
              {l}
            </label>
          ))}
        </div>

        <NearMe active={!!get('lat')} onSet={(lat, lng) => set({ lat: String(lat), lng: String(lng), radiusKm: '5', sort: 'distance' })} onClear={() => set({ lat: null, lng: null, radiusKm: null, sort: null })} />

        <button className="btn-outline w-full" onClick={() => router.push(pathname)}>Clear all</button>
      </div>
    </aside>
  );
}

function NearMe({ active, onSet, onClear }: { active: boolean; onSet: (lat: number, lng: number) => void; onClear: () => void }) {
  const [err, setErr] = useState('');
  if (active) {
    return (
      <button className="btn-outline w-full text-brand-700" onClick={onClear}>
        ✕ Showing within 5 km of you
      </button>
    );
  }
  return (
    <div>
      <button
        className="btn-outline w-full"
        onClick={() => {
          if (!navigator.geolocation) return setErr('Location not supported');
          navigator.geolocation.getCurrentPosition(
            (pos) => onSet(pos.coords.latitude, pos.coords.longitude),
            () => setErr('Allow location access to use this'),
          );
        }}
      >
        📍 Near me
      </button>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}
