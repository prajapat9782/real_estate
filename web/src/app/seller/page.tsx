'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { CATEGORY_LABEL, cityName, formatPrice, priceSuffix, STATUS_STYLE } from '@/lib/format';
import type { Paginated, Property, PropertyStats, Role } from '@/lib/types';

const SELLER_TYPES: { value: Role; label: string; hint: string }[] = [
  { value: 'owner', label: 'Owner', hint: 'I own the flat / house / room' },
  { value: 'pg_owner', label: 'PG / Hostel owner', hint: 'I run a PG or hostel' },
  { value: 'broker', label: 'Broker / Agent', hint: 'I list properties for others' },
  { value: 'builder', label: 'Builder', hint: 'I sell units in my project' },
];

function BecomeSeller() {
  const { reload } = useAuth();
  const [busy, setBusy] = useState(false);
  const choose = async (sellerType: Role) => {
    setBusy(true);
    await api('/users/me/seller-role', { method: 'POST', body: { sellerType } });
    await reload();
    setBusy(false);
  };
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-xl font-bold">List your property</h1>
      <p className="mb-4 mt-1 text-sm text-gray-500">Tell us who you are. Every listing is checked by our team before it goes live.</p>
      <div className="grid gap-2">
        {SELLER_TYPES.map((t) => (
          <button key={t.value} disabled={busy} onClick={() => void choose(t.value)} className="card p-4 text-left hover:border-brand-500">
            <p className="font-semibold">{t.label}</p>
            <p className="text-sm text-gray-500">{t.hint}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function StatsPanel({ id }: { id: string }) {
  const [s, setS] = useState<PropertyStats | null>(null);
  useEffect(() => {
    api<PropertyStats>(`/properties/${id}/stats`).then(setS).catch(() => {});
  }, [id]);
  if (!s) return <p className="text-xs text-gray-500">Loading stats…</p>;
  const max = Math.max(1, ...s.last30Days.map((d) => d.views));
  return (
    <div className="mt-3 rounded-lg bg-gray-50 p-3">
      <p className="mb-2 text-xs font-medium text-gray-600">Views, last 30 days</p>
      <div className="flex h-16 items-end gap-[2px]">
        {s.last30Days.map((d) => (
          <div key={d.day} title={`${d.day}: ${d.views}`} className="flex-1 rounded-t bg-brand-500" style={{ height: `${(d.views / max) * 100}%`, minHeight: d.views ? 2 : 0 }} />
        ))}
      </div>
    </div>
  );
}

function ListingRow({ p, onChange }: { p: Property; onChange: () => void }) {
  const [showStats, setShowStats] = useState(false);
  const [error, setError] = useState('');
  const status = STATUS_STYLE[p.status!];

  const act = async (fn: () => Promise<unknown>) => {
    setError('');
    try {
      await fn();
      onChange();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const setStatus = (status: string) => act(() => api(`/properties/${p.id}/status`, { method: 'PATCH', body: { status } }));
  const remove = () => {
    if (confirm('Delete this listing permanently?')) void act(() => api(`/properties/${p.id}`, { method: 'DELETE' }));
  };

  return (
    <div className="card p-4">
      <div className="flex gap-4">
        <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-gray-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.images[0] && <img src={p.images[0].thumbUrl} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>
            <span className="text-xs text-gray-400">#{p.listingNo} · {CATEGORY_LABEL[p.category]}</span>
          </div>
          <p className="mt-1 truncate font-semibold">{p.title}</p>
          <p className="text-sm text-gray-600">
            {p.locality}, {cityName(p.city)} · {formatPrice(p.price)}{priceSuffix(p)}
          </p>
          {p.status === 'rejected' && p.rejectionReason && (
            <p className="mt-1 text-sm text-red-700">Admin note: {p.rejectionReason}</p>
          )}
        </div>
        <div className="hidden shrink-0 grid-cols-3 gap-4 text-center sm:grid">
          {[['Views', p.viewsCount], ['Saves', p.savesCount], ['Enquiries', p.enquiriesCount]].map(([l, v]) => (
            <div key={l as string}>
              <p className="text-lg font-bold">{v}</p>
              <p className="text-xs text-gray-500">{l}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <Link href={`/seller/${p.id}/edit`} className="btn-outline py-1">Edit / photos</Link>
        {p.status === 'active' && <button className="btn-outline py-1" onClick={() => void setStatus('paused')}>Pause</button>}
        {(p.status === 'paused' || p.status === 'rented') && p.approvedAt && (
          <button className="btn-outline py-1" onClick={() => void setStatus('active')}>Make live again</button>
        )}
        {(p.status === 'active' || p.status === 'paused') && (
          <button className="btn-outline py-1" onClick={() => void setStatus(p.listingType === 'rent' ? 'rented' : 'sold')}>
            Mark {p.listingType === 'rent' ? 'rented' : 'sold'}
          </button>
        )}
        <button className="btn-outline py-1" onClick={() => setShowStats(!showStats)}>{showStats ? 'Hide stats' : 'Stats'}</button>
        {p.status === 'active' && <Link href={`/property/${p.id}`} className="btn-outline py-1">View public page</Link>}
        <button className="btn py-1 text-red-600 hover:bg-red-50" onClick={remove}>Delete</button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {showStats && <StatsPanel id={p.id} />}
    </div>
  );
}

function SellerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<Paginated<Property> | null>(null);

  const load = useCallback(() => {
    api<Paginated<Property>>('/properties/mine?limit=50').then(setData).catch(() => setData(null));
  }, []);

  useEffect(() => {
    if (user?.isSeller) load();
  }, [user, load]);

  if (!user?.isSeller) return <BecomeSeller />;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">My listings</h1>
        <Link href="/seller/new" className="btn-primary">+ Add property</Link>
      </div>
      {!data ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : data.items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray-500">No listings yet. Add your first property.</div>
      ) : (
        <div className="grid gap-3">
          {data.items.map((p) => <ListingRow key={p.id} p={p} onChange={load} />)}
        </div>
      )}
    </div>
  );
}

export default function SellerPage() {
  return (
    <RequireAuth>
      <SellerDashboard />
    </RequireAuth>
  );
}
