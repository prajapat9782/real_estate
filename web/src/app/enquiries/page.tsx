'use client';

import { useT } from '@/lib/app-data';
import { MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import { cx, EmptyState, Pill, PhotoPlaceholder, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { Enquiry, Paginated } from '@/lib/types';

const STAGE: Record<Enquiry['status'], number> = { new: 1, contacted: 2, visit_scheduled: 3, closed: 3 };
const CHIP: Record<Enquiry['status'], [string, 'teal' | 'grey' | 'saffronTint']> = {
  new: ['New', 'saffronTint'],
  contacted: ['Called', 'grey'],
  visit_scheduled: ['Visit fixed', 'teal'],
  closed: ['Closed', 'grey'],
};

function List() {
  const t = useT();
  const [items, setItems] = useState<Enquiry[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<Paginated<Enquiry>>('/enquiries/mine?limit=50').then((r) => setItems(r.items)).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">{t('My enquiries')}</h1>
        <p className="text-sm text-muted">{t('Places you asked our support team about.')}</p>
      </div>
      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : !items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={MessageCircle} message={t('No enquiries yet. Tap "Call support" on any property and we will help you.')} action={<Link href="/" className="btn-outline">{t('Find places')}</Link>} />
      ) : (
        items.map((e) => {
          const [label, tone] = CHIP[e.status];
          const stage = STAGE[e.status];
          return (
            <Link key={e.id} href={e.property ? `/property/${e.property.id}` : '#'} className="flex flex-col gap-3 rounded-2xl border border-line p-3.5 hover:border-faint">
              <div className="flex items-center gap-3">
                <PhotoPlaceholder seed={e.property?.listingNo ?? 0} className="size-[52px] shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{e.property?.title ?? t('Property')}</p>
                  <p className="text-xs text-muted">#{e.property?.listingNo} · {e.property?.locality} · {timeAgo(e.createdAt, t)}</p>
                </div>
                <Pill tone={tone}>{t(label)}</Pill>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {['Asked', 'Support called', 'Visit'].map((l, i) => (
                  <span key={l} className="flex flex-col gap-1.5">
                    <span className={cx('h-1 rounded-full', i < stage ? 'bg-teal' : 'bg-line')} />
                    <span className={cx('text-[11px] font-semibold', i < stage ? 'text-midnight' : 'text-muted-2')}>{t(l)}</span>
                  </span>
                ))}
              </div>
            </Link>
          );
        })
      )}
    </div>
  );
}

export default function EnquiriesPage() {
  return (
    <RequireAuth>
      <List />
    </RequireAuth>
  );
}
