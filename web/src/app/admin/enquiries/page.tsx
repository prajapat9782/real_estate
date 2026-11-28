'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { cityName } from '@/lib/format';
import type { AdminEnquiry, EnquiryStatus, Paginated } from '@/lib/types';

const STATUSES: { value: EnquiryStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'visit_scheduled', label: 'Visit scheduled' },
  { value: 'closed', label: 'Closed' },
];

function Row({ e, onChange }: { e: AdminEnquiry; onChange: () => void }) {
  const [notes, setNotes] = useState(e.supportNotes ?? '');
  const [saving, setSaving] = useState(false);

  const update = async (body: { status?: EnquiryStatus; supportNotes?: string }) => {
    setSaving(true);
    await api(`/admin/enquiries/${e.id}`, { method: 'PATCH', body });
    setSaving(false);
    onChange();
  };

  return (
    <tr className="border-t border-gray-100 align-top">
      <td className="py-3 pr-3 text-xs text-gray-500">
        {new Date(e.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
        <br />
        via {e.channel}
      </td>
      <td className="py-3 pr-3">
        {e.buyer && (
          <>
            <p className="font-medium">{e.buyer.name ?? 'No name'}</p>
            <a href={`tel:${e.buyer.phone}`} className="text-brand-600">{e.buyer.phone}</a>
          </>
        )}
      </td>
      <td className="py-3 pr-3">
        {e.property && (
          <Link href={`/property/${e.property.id}`} className="hover:underline">
            #{e.property.listingNo} {e.property.title}
            <span className="block text-xs text-gray-500">{e.property.locality}, {cityName(e.property.city)}</span>
          </Link>
        )}
        {e.message && <p className="mt-1 text-xs italic text-gray-600">“{e.message}”</p>}
      </td>
      <td className="py-3 pr-3">
        <select className="input w-40" value={e.status} disabled={saving} onChange={(ev) => void update({ status: ev.target.value as EnquiryStatus })}>
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </td>
      <td className="py-3">
        <textarea className="input min-h-16 w-56 text-xs" value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={() => notes !== (e.supportNotes ?? '') && void update({ supportNotes: notes })} placeholder="Notes (saved on blur)" />
      </td>
    </tr>
  );
}

export default function EnquiriesPage() {
  const [status, setStatus] = useState<EnquiryStatus | ''>('new');
  const [data, setData] = useState<Paginated<AdminEnquiry> | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<Paginated<AdminEnquiry>>(`/admin/enquiries?limit=50${status ? `&status=${status}` : ''}`)
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [status]);

  useEffect(load, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h1 className="text-xl font-bold">Enquiries</h1>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value as EnquiryStatus | '')}>
          <option value="">All</option>
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="card overflow-x-auto p-4">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="text-xs text-gray-500">
            <tr><th className="pb-2">When</th><th>Buyer</th><th>Property</th><th>Status</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {data?.items.map((e) => <Row key={e.id} e={e} onChange={load} />)}
          </tbody>
        </table>
        {data && data.items.length === 0 && <p className="py-6 text-center text-sm text-gray-500">No enquiries</p>}
      </div>
    </div>
  );
}
