'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { AMENITY_LABEL, CATEGORY_LABEL, cityName, formatPrice, priceSuffix, SELLER_LABEL, shortSpecs, STATUS_STYLE } from '@/lib/format';
import type { Paginated, Profile, Property, PropertyStatus } from '@/lib/types';

type AdminProperty = Property & { seller: Profile | null };

const QUICK_REASONS = [
  'Photos are not clear or not of the actual property',
  'Price looks wrong. Please check rent / deposit',
  'Location pin is not correct',
  'Duplicate listing',
];

function Review({ p, onDone }: { p: AdminProperty; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const act = async (kind: 'approve' | 'reject') => {
    if (kind === 'reject' && reason.trim().length < 5) return setError('Write a reason so the seller knows what to fix');
    setBusy(true);
    setError('');
    try {
      await api(`/admin/properties/${p.id}/${kind}`, { method: 'POST', body: kind === 'reject' ? { reason } : {} });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex gap-2 overflow-x-auto bg-gray-50 p-2">
        {p.images.length === 0 && <p className="p-6 text-sm text-red-600">No photos uploaded</p>}
        {p.images.map((img) => (
          <a key={img.id} href={img.url} target="_blank" rel="noreferrer" className="h-32 w-44 shrink-0 overflow-hidden rounded">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.thumbUrl} alt="" className="h-full w-full object-cover" />
          </a>
        ))}
      </div>
      <div className="grid gap-4 p-5 md:grid-cols-[1fr_280px]">
        <div className="space-y-2 text-sm">
          <p className="text-xs text-gray-500">#{p.listingNo} · {CATEGORY_LABEL[p.category]} for {p.listingType} · submitted {new Date(p.updatedAt).toLocaleString('en-IN')}</p>
          <h3 className="text-lg font-semibold">{p.title}</h3>
          <p>{p.locality}, {cityName(p.city)} {p.address && `· ${p.address}`}</p>
          <p className="text-base font-semibold">
            {formatPrice(p.price)}{priceSuffix(p)}
            <span className="ml-2 text-sm font-normal text-gray-600">Deposit {formatPrice(p.deposit)} · Brokerage {p.brokerage ? formatPrice(p.brokerage) : 'none'}</span>
          </p>
          <p className="text-gray-600">{shortSpecs(p).join(' · ')}</p>
          {p.amenities.length > 0 && <p className="text-gray-600">Amenities: {p.amenities.map((a) => AMENITY_LABEL[a] ?? a).join(', ')}</p>}
          {p.description && <p className="whitespace-pre-line text-gray-700">{p.description}</p>}
          <a className="text-brand-600" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${p.lat},${p.lng}`}>
            Check location on map ↗
          </a>
        </div>
        <div className="space-y-3">
          {p.seller && (
            <div className="rounded-lg bg-gray-50 p-3 text-sm">
              <p className="font-medium">{p.seller.name ?? 'No name'} {p.seller.isSellerVerified && <span className="text-blue-700">✓ verified</span>}</p>
              <p><a className="text-brand-600" href={`tel:${p.seller.phone}`}>{p.seller.phone}</a></p>
              <p className="text-xs text-gray-500">Posted as {SELLER_LABEL[p.postedAs] ?? p.postedAs}</p>
            </div>
          )}
          {p.status === 'pending' ? (
            <>
              <button className="btn w-full bg-green-600 text-white hover:bg-green-700" disabled={busy} onClick={() => void act('approve')}>✓ Approve</button>
              <textarea className="input min-h-20" placeholder="Reason for rejection (seller will see this)" value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex flex-wrap gap-1">
                {QUICK_REASONS.map((r) => (
                  <button key={r} type="button" className="rounded border border-gray-300 px-2 py-0.5 text-xs" onClick={() => setReason(r)}>{r.split('.')[0]}</button>
                ))}
              </div>
              <button className="btn-danger w-full" disabled={busy} onClick={() => void act('reject')}>Reject</button>
            </>
          ) : (
            <span className={`inline-block rounded px-2 py-1 text-xs ${STATUS_STYLE[p.status!].cls}`}>{STATUS_STYLE[p.status!].label}</span>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export default function ApprovalsPage() {
  const [status, setStatus] = useState<PropertyStatus>('pending');
  const [data, setData] = useState<Paginated<AdminProperty> | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setData(null);
    api<Paginated<AdminProperty>>(`/admin/properties?status=${status}&limit=20`).then(setData).catch((e: Error) => setError(e.message));
  }, [status]);

  useEffect(load, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="text-xl font-bold">Listings</h1>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as PropertyStatus)}>
          {(Object.keys(STATUS_STYLE) as PropertyStatus[]).map((s) => <option key={s} value={s}>{STATUS_STYLE[s].label}</option>)}
        </select>
        {data && <span className="text-sm text-gray-500">{data.total} total</span>}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!data ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : data.items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray-500">Nothing here 🎉</div>
      ) : (
        data.items.map((p) => <Review key={p.id} p={p} onDone={load} />)
      )}
    </div>
  );
}
