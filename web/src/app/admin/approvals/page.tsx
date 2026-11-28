'use client';

import { BadgeCheck, Check, ClipboardCheck, ExternalLink, ImageOff, Phone, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Chip, cx, EmptyState, IconBadge, Modal, Pill, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { AMENITY_LABEL, CATEGORY_LABEL, cityName, formatPrice, prettyPhone, priceSuffix, SELLER_LABEL, shortSpecs, STATUS_STYLE, timeAgo } from '@/lib/format';
import type { Paginated, Profile, Property, PropertyStatus } from '@/lib/types';

type AdminProperty = Property & { seller: Profile | null };

const QUICK_REASONS = [
  'Photos are not clear or not of the actual property',
  'Price looks wrong. Please check rent / deposit',
  'Location pin is not correct',
  'Duplicate listing',
];

function RejectDialog({ p, open, onClose, onDone }: { p: AdminProperty; open: boolean; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    if (reason.trim().length < 5) return setError('Write a reason so the seller knows what to fix');
    setBusy(true);
    setError('');
    try {
      await api(`/admin/properties/${p.id}/reject`, { method: 'POST', body: { reason: reason.trim() } });
      onClose();
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} labelledBy={`rej-${p.id}`} variant="center">
      <div className="flex flex-col gap-4 p-6 pt-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <IconBadge icon={X} tone="danger" />
          <h2 id={`rej-${p.id}`} className="font-display text-[22px] font-bold">Send back for changes</h2>
          <p className="text-sm text-muted">The seller sees this note on the listing and can fix and resend it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_REASONS.map((r) => <Chip key={r} selected={reason === r} onClick={() => setReason(r)}>{r.split('.')[0]}</Chip>)}
        </div>
        <label htmlFor={`rr-${p.id}`} className="sr-only">Reason</label>
        <textarea id={`rr-${p.id}`} className="input min-h-24" placeholder="What should the seller fix?" value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-2 gap-2.5">
          <button className="btn-outline min-h-[50px]" onClick={onClose}>Cancel</button>
          <button className="btn-danger min-h-[50px]" disabled={busy} onClick={() => void send()}>{busy ? 'Sending…' : 'Send back'}</button>
        </div>
      </div>
    </Modal>
  );
}

function Review({ p, onDone }: { p: AdminProperty; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState('');

  const approve = async () => {
    setBusy(true);
    setError('');
    try {
      await api(`/admin/properties/${p.id}/approve`, { method: 'POST', body: {} });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-[20px] border border-line bg-white">
      <div className="flex gap-2 overflow-x-auto bg-ground p-2.5">
        {p.images.length === 0 && (
          <p className="flex h-32 items-center gap-2 px-4 text-sm font-semibold text-danger"><ImageOff size={18} aria-hidden /> No photos uploaded</p>
        )}
        {p.images.map((img, i) => (
          <a key={img.id} href={img.url} target="_blank" rel="noreferrer" className="relative h-32 w-44 shrink-0 overflow-hidden rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.thumbUrl} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
          </a>
        ))}
      </div>
      <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill tone="dark">#{p.listingNo}</Pill>
            <Pill>{CATEGORY_LABEL[p.category]} for {p.listingType === 'rent' ? 'rent' : 'sale'}</Pill>
            <span className="text-xs text-muted">sent {timeAgo(p.updatedAt)}</span>
          </div>
          <h3 className="font-display text-xl font-bold">{p.title}</h3>
          <p className="text-sm text-muted">{p.locality}, {cityName(p.city)}{p.address ? ` · ${p.address}` : ''}</p>
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-xl font-bold">{formatPrice(p.price)}<span className="text-sm font-medium text-muted">{priceSuffix(p)}</span></span>
            <span className="text-[13px] text-muted">Deposit {formatPrice(p.deposit)} · Brokerage {p.brokerage ? formatPrice(p.brokerage) : 'none'}</span>
          </p>
          {shortSpecs(p).length > 0 && <div className="flex flex-wrap gap-1.5">{shortSpecs(p).map((s) => <Pill key={s}>{s}</Pill>)}</div>}
          {p.amenities.length > 0 && <p className="text-[13px] text-muted">{p.amenities.map((a) => AMENITY_LABEL[a] ?? a).join(' · ')}</p>}
          {p.description && <p className="text-sm whitespace-pre-line text-ink-2">{p.description}</p>}
          <a className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-teal-dark hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${p.lat},${p.lng}`}>
            Check location on map <ExternalLink size={14} aria-hidden />
          </a>
        </div>
        <div className="flex flex-col gap-3">
          {p.seller && (
            <div className="rounded-2xl bg-ground p-3.5 text-sm">
              <p className="section-label mb-1">Seller</p>
              <p className="flex items-center gap-1.5 font-semibold">
                {p.seller.name ?? 'No name'} {p.seller.isSellerVerified && <BadgeCheck size={16} className="text-teal" aria-label="Verified" />}
              </p>
              <a className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-teal-dark" href={`tel:${p.seller.phone}`}><Phone size={14} aria-hidden /> {prettyPhone(p.seller.phone)}</a>
              <p className="mt-1 text-xs text-muted">Posted as {SELLER_LABEL[p.postedAs] ?? p.postedAs}</p>
            </div>
          )}
          {p.status === 'pending' ? (
            <>
              <button className="btn min-h-[50px] bg-teal text-white hover:bg-teal-dark" disabled={busy} onClick={() => void approve()}>
                <Check size={18} aria-hidden /> {busy ? 'Approving…' : 'Approve & make live'}
              </button>
              <button className="btn-outline min-h-[50px] text-danger" onClick={() => setRejecting(true)}>Send back for changes</button>
            </>
          ) : (
            <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[p.status!].cls}`}>{STATUS_STYLE[p.status!].label}</span>
          )}
          {p.status === 'rejected' && p.rejectionReason && <p className="rounded-xl bg-saffron-tint p-3 text-[13px] text-saffron-deep">Note: {p.rejectionReason}</p>}
          {error && <p className="text-xs text-danger">{error}</p>}
        </div>
      </div>
      <RejectDialog p={p} open={rejecting} onClose={() => setRejecting(false)} onDone={onDone} />
    </article>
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
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">Listings</h1>
        <p className="text-sm text-muted">{data ? `${data.total} ${STATUS_STYLE[status].label.toLowerCase()}` : ' '}</p>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {(Object.keys(STATUS_STYLE) as PropertyStatus[]).map((s) => (
          <span key={s} className="shrink-0"><Chip selected={status === s} dark onClick={() => setStatus(s)}>{STATUS_STYLE[s].label}</Chip></span>
        ))}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!data ? (
        <Spinner />
      ) : data.items.length === 0 ? (
        <EmptyState icon={ClipboardCheck} message={status === 'pending' ? 'All caught up. No listings are waiting for review.' : 'Nothing here.'} />
      ) : (
        <div className={cx('flex flex-col gap-4')}>{data.items.map((p) => <Review key={p.id} p={p} onDone={load} />)}</div>
      )}
    </div>
  );
}
