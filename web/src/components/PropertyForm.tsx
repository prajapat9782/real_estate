'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { AMENITY_LABEL } from '@/lib/format';
import type { City, Property, Role } from '@/lib/types';

type FormState = Record<string, string | boolean | string[]>;

const NUM_FIELDS = [
  'price', 'deposit', 'brokerage', 'bhk', 'bathrooms', 'areaSqft', 'floor', 'totalFloors',
  'sharing', 'totalBeds', 'lockInMonths', 'noticePeriodDays',
];

function fromProperty(p?: Property): FormState {
  const s = (v: unknown) => (v === null || v === undefined ? '' : String(v));
  return {
    listingType: p?.listingType ?? 'rent',
    category: p?.category ?? 'pg',
    title: s(p?.title),
    description: s(p?.description),
    city: p?.city ?? 'kota',
    locality: s(p?.locality),
    address: s(p?.address),
    lat: s(p?.lat),
    lng: s(p?.lng),
    nearbyLandmarks: s(p?.nearbyLandmarks?.join(', ')),
    price: s(p?.price),
    priceUnit: p?.priceUnit ?? 'per_month',
    deposit: s(p?.deposit),
    brokerage: s(p?.brokerage),
    priceNegotiable: p?.priceNegotiable ?? false,
    bhk: s(p?.bhk), bathrooms: s(p?.bathrooms), areaSqft: s(p?.areaSqft),
    floor: s(p?.floor), totalFloors: s(p?.totalFloors),
    furnishing: p?.furnishing ?? '',
    amenities: p?.amenities ?? [],
    availableFrom: s(p?.availableFrom),
    genderPreference: p?.genderPreference ?? 'any',
    foodIncluded: p?.foodIncluded ?? false,
    sharing: s(p?.sharing), totalBeds: s(p?.totalBeds),
    gateClosingTime: s(p?.gateClosingTime),
    lockInMonths: s(p?.lockInMonths), noticePeriodDays: s(p?.noticePeriodDays),
    reraNumber: s(p?.reraNumber),
  };
}

/** Converts the form to the API body; for edits, only sends fields that changed. */
function toBody(f: FormState, initial: FormState | null) {
  const body: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) {
    if (initial && JSON.stringify(initial[k]) === JSON.stringify(v)) continue;
    if (k === 'nearbyLandmarks') body[k] = String(v).split(',').map((x) => x.trim()).filter(Boolean);
    else if (k === 'lat' || k === 'lng') body[k] = Number(v);
    else if (NUM_FIELDS.includes(k)) {
      if (v !== '') body[k] = Number(v);
    } else if (typeof v === 'string') {
      if (v !== '') body[k] = v.trim();
    } else body[k] = v;
  }
  return body;
}

export function PropertyForm({
  property,
  sellerRoles,
  onSaved,
}: {
  property?: Property;
  sellerRoles: Role[];
  onSaved: (p: Property) => void;
}) {
  const [initial] = useState(() => (property ? fromProperty(property) : null));
  const [f, setF] = useState<FormState>(() => fromProperty(property));
  const [postedAs, setPostedAs] = useState<Role>(sellerRoles[0]);
  const [cities, setCities] = useState<City[]>([]);
  const [amenityOptions, setAmenityOptions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<City[]>('/meta/cities').then(setCities).catch(() => {});
    api<{ amenities: string[] }>('/meta/options').then((o) => setAmenityOptions(o.amenities)).catch(() => {});
  }, []);

  const set = (k: string, v: string | boolean | string[]) => setF((prev) => ({ ...prev, [k]: v }));
  const str = (k: string) => String(f[k] ?? '');
  const city = cities.find((c) => c.slug === f.city);
  const isPg = f.category === 'pg' || f.category === 'hostel';
  const isRent = f.listingType === 'rent';

  const useMyLocation = () =>
    navigator.geolocation?.getCurrentPosition((pos) => {
      set('lat', pos.coords.latitude.toFixed(6));
      set('lng', pos.coords.longitude.toFixed(6));
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = toBody(f, initial);
      const saved = property
        ? await api<Property>(`/properties/${property.id}`, { method: 'PATCH', body })
        : await api<Property>('/properties', {
            method: 'POST',
            body: { ...body, ...(sellerRoles.length > 1 ? { postedAs } : {}) },
          });
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const field = (k: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={k}>{label}</label>
      <input id={k} className="input" value={str(k)} onChange={(e) => set(k, e.target.value)} {...props} />
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="card space-y-4 p-5">
        <h2 className="font-semibold">Basic</h2>
        {!property && sellerRoles.length > 1 && (
          <div>
            <label className="label">Posting as</label>
            <select className="input" value={postedAs} onChange={(e) => setPostedAs(e.target.value as Role)}>
              {sellerRoles.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
            </select>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Rent or sell</label>
            <select className="input" value={str('listingType')} onChange={(e) => {
              set('listingType', e.target.value);
              set('priceUnit', e.target.value === 'sale' ? 'total' : 'per_month');
            }}>
              <option value="rent">Rent</option>
              <option value="sale">Sell</option>
            </select>
          </div>
          <div>
            <label className="label">Property type</label>
            <select className="input" value={str('category')} onChange={(e) => {
              set('category', e.target.value);
              if (['pg', 'hostel'].includes(e.target.value)) set('priceUnit', 'per_bed_month');
            }}>
              {['pg', 'hostel', 'room', 'flat', 'house', 'plot', 'commercial'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {field('title', 'Title', { required: true, minLength: 10, maxLength: 150, placeholder: 'e.g. Boys PG near coaching, 2 sharing with food' })}
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" className="input min-h-28" value={str('description')} onChange={(e) => set('description', e.target.value)} />
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-semibold">Location</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">City</label>
            <select className="input" value={str('city')} onChange={(e) => set('city', e.target.value)}>
              {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="locality">Locality</label>
            <input id="locality" className="input" list="localities" required value={str('locality')} onChange={(e) => set('locality', e.target.value)} />
            <datalist id="localities">{city?.localities.map((l) => <option key={l} value={l} />)}</datalist>
          </div>
        </div>
        {field('address', 'Address (optional)')}
        {field('nearbyLandmarks', 'Nearby landmarks (comma separated)', { placeholder: 'Coaching institute, metro station…' })}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          {field('lat', 'Latitude', { required: true, inputMode: 'decimal' })}
          {field('lng', 'Longitude', { required: true, inputMode: 'decimal' })}
          <button type="button" className="btn-outline col-span-2 sm:col-span-1" onClick={useMyLocation}>📍 Use my location</button>
        </div>
        <p className="text-xs text-gray-500">Tip: open Google Maps, long-press the building, and copy the numbers shown.</p>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-semibold">Price</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {field('price', 'Price (₹)', { required: true, type: 'number', min: 0 })}
          <div>
            <label className="label">Price is</label>
            <select className="input" value={str('priceUnit')} onChange={(e) => set('priceUnit', e.target.value)}>
              <option value="per_month">per month</option>
              <option value="per_bed_month">per bed per month</option>
              <option value="total">total (sale)</option>
            </select>
          </div>
          {field('deposit', 'Deposit (₹)', { type: 'number', min: 0 })}
          {field('brokerage', 'Brokerage (₹, 0 = none)', { type: 'number', min: 0 })}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!f.priceNegotiable} onChange={(e) => set('priceNegotiable', e.target.checked)} /> Price negotiable
        </label>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-semibold">Details</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {!isPg && field('bhk', 'BHK', { type: 'number', min: 0 })}
          {field('bathrooms', 'Bathrooms', { type: 'number', min: 0 })}
          {field('areaSqft', 'Area (sq ft)', { type: 'number', min: 0 })}
          {field('floor', 'Floor', { type: 'number' })}
          {field('totalFloors', 'Total floors', { type: 'number', min: 0 })}
          <div>
            <label className="label">Furnishing</label>
            <select className="input" value={str('furnishing')} onChange={(e) => set('furnishing', e.target.value)}>
              <option value="">Select</option>
              <option value="fully">Fully furnished</option>
              <option value="semi">Semi</option>
              <option value="unfurnished">Unfurnished</option>
            </select>
          </div>
          {isRent && field('availableFrom', 'Available from', { type: 'date' })}
        </div>

        {isRent && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="label">For</label>
              <select className="input" value={str('genderPreference')} onChange={(e) => set('genderPreference', e.target.value)}>
                <option value="any">Anyone</option>
                <option value="male">Boys / Men</option>
                <option value="female">Girls / Women</option>
              </select>
            </div>
            {isPg && field('sharing', 'Persons per room', { type: 'number', min: 1 })}
            {isPg && field('totalBeds', 'Total beds', { type: 'number', min: 1 })}
            {isPg && field('gateClosingTime', 'Gate closes at', { type: 'time' })}
            {field('lockInMonths', 'Lock-in (months)', { type: 'number', min: 0 })}
            {field('noticePeriodDays', 'Notice (days)', { type: 'number', min: 0 })}
          </div>
        )}
        {isPg && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!f.foodIncluded} onChange={(e) => set('foodIncluded', e.target.checked)} /> Food included
          </label>
        )}
        {!isRent && field('reraNumber', 'RERA number (builders)')}

        <div>
          <label className="label">Amenities</label>
          <div className="flex flex-wrap gap-1.5">
            {amenityOptions.map((a) => {
              const list = f.amenities as string[];
              const on = list.includes(a);
              return (
                <button
                  type="button"
                  key={a}
                  onClick={() => set('amenities', on ? list.filter((x) => x !== a) : [...list, a])}
                  className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-300'}`}
                >
                  {AMENITY_LABEL[a] ?? a}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : property ? 'Save changes' : 'Continue to photos →'}
        </button>
      </div>
    </form>
  );
}
