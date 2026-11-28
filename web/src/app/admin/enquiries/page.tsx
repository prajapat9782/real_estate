'use client';

import { MessageCircle, Phone } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Chip, cx, EmptyState, Pill, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cityName, prettyPhone, timeAgo } from '@/lib/format';
import type { AdminEnquiry, EnquiryStatus, Paginated } from '@/lib/types';

const STATUSES: { value: EnquiryStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'visit_scheduled', label: 'Visit scheduled' },
  { value: 'closed', label: 'Closed' },
];
const CHANNEL: Record<AdminEnquiry['channel'], string> = { call: 'Call', whatsapp: 'WhatsApp', form: 'Form' };

function Card({ e, onChange }: { e: AdminEnquiry; onChange: () => void }) {
  const [notes, setNotes] = useState(e.supportNotes ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const update = async (body: { status?: EnquiryStatus; supportNotes?: string }) => {
    setSaving(true);
    await api(`/admin/enquiries/${e.id}`, { method: 'PATCH', body });
    setSaving(false);
    if (body.supportNotes !== undefined) {
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
    if (body.status) onChange();
  };
  const step = STATUSES.findIndex((s) => s.value === e.status);

  return (
    <article className="flex flex-col gap-4 rounded-[20px] border border-line bg-white p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-xl', e.status === 'new' ? 'bg-saffron text-midnight' : 'bg-fill text-muted')}>
          <MessageCircle size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          {e.property ? (
            <Link href={`/property/${e.property.id}`} className="block truncate text-[15px] font-semibold hover:underline">#{e.property.listingNo} {e.property.title}</Link>
          ) : (
            <p className="text-[15px] font-semibold">Listing removed</p>
          )}
          <p className="text-[13px] text-muted">{e.property ? `${e.property.locality}, ${cityName(e.property.city)} · ` : ''}{timeAgo(e.createdAt)} · via {CHANNEL[e.channel]}</p>
        </div>
        {e.status === 'new' && <Pill tone="saffron">New</Pill>}
      </div>

      {e.buyer && (
        <div className="flex items-center gap-3 rounded-2xl bg-ground p-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{e.buyer.name ?? 'No name'}</span>
            <span className="block text-[13px] text-muted">{prettyPhone(e.buyer.phone)}</span>
          </span>
          <a href={`tel:${e.buyer.phone}`} className="btn-primary min-h-10 px-4 text-sm"><Phone size={15} aria-hidden /> Call</a>
        </div>
      )}
      {e.message && <p className="rounded-xl border-l-[3px] border-teal bg-teal-soft px-3 py-2 text-sm italic text-ink-2">“{e.message}”</p>}

      <div>
        <p className="section-label mb-2">Progress</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STATUSES.map((s, i) => (
            <button
              key={s.value}
              disabled={saving}
              aria-pressed={e.status === s.value}
              onClick={() => e.status !== s.value && void update({ status: s.value })}
              className={cx(
                'min-h-10 rounded-xl border px-2 text-[13px] font-semibold transition',
                e.status === s.value ? 'border-midnight bg-midnight text-white' : i < step ? 'border-teal-line bg-teal-tint text-teal-dark' : 'border-line-2 text-muted hover:border-midnight',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor={`n-${e.id}`} className="section-label mb-2 flex justify-between">
          Team notes {saved && <span className="normal-case tracking-normal text-teal-dark">Saved</span>}
        </label>
        <textarea id={`n-${e.id}`} className="input min-h-16 text-sm" value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={() => notes !== (e.supportNotes ?? '') && void update({ supportNotes: notes })} placeholder="Only the team sees this. Saves when you click outside." />
      </div>
    </article>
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

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">Enquiries</h1>
        <p className="text-sm text-muted">Call the buyer, then move the enquiry along.</p>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {([['', 'All'], ...STATUSES.map((s) => [s.value, s.label])] as [EnquiryStatus | '', string][]).map(([v, l]) => (
          <span key={v || 'all'} className="shrink-0"><Chip selected={status === v} dark onClick={() => setStatus(v)}>{l}</Chip></span>
        ))}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!data ? (
        <Spinner />
      ) : data.items.length === 0 ? (
        <EmptyState icon={MessageCircle} message="No enquiries here." />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">{data.items.map((e) => <Card key={e.id} e={e} onChange={load} />)}</div>
      )}
    </div>
  );
}
