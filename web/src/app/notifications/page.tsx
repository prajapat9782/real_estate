'use client';

import { Bell, BellRing, Check, Megaphone, PencilLine, Users } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import { cx, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAppData, useT } from '@/lib/app-data';
import { timeAgo } from '@/lib/format';
import type { AppNotification, Paginated } from '@/lib/types';

function Tile({ n }: { n: AppNotification }) {
  const t = useT();
  const [Icon, bg] = n.type === 'listing_approved' ? [Check, 'bg-teal-tint text-teal'] : n.type === 'listing_rejected' ? [PencilLine, 'bg-saffron-tint text-saffron-text'] : n.type === 'search_alert' ? [BellRing, 'bg-saffron text-midnight'] : n.type === 'area_demand' ? [Users, 'bg-saffron-tint text-saffron-text'] : n.type === 'broadcast' ? [Megaphone, 'bg-teal-tint text-teal'] : [Bell, 'bg-fill text-midnight'];
  const href = typeof n.data.route === 'string' && n.data.route.startsWith('/') ? n.data.route : n.type.startsWith('listing_') ? '/seller' : n.data.propertyId ? `/property/${n.data.propertyId}` : '#';
  return (
    <Link href={href} className={cx('flex items-start gap-3 rounded-2xl p-3 transition hover:bg-ground', !n.read && 'bg-teal-soft')}>
      <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-[14px]', bg)}><Icon size={20} aria-hidden /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold">{n.title}</span>
        <span className="text-[13px] leading-snug text-muted">{n.body}</span>
        <span className="text-xs text-muted-2">{timeAgo(n.createdAt, t)}</span>
      </span>
      {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-teal" aria-label={t('Unread')} />}
    </Link>
  );
}

function List() {
  const t = useT();
  const { clearUnread } = useAppData();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const load = useCallback(() => {
    api<Paginated<AppNotification>>('/notifications?limit=50').then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(load, [load]);

  const readAll = async () => {
    await api('/notifications/read-all', { method: 'POST' });
    clearUnread();
    load();
  };
  const day = 24 * 3600 * 1000;
  const today = items?.filter((n) => Date.now() - new Date(n.createdAt).getTime() < day) ?? [];
  const earlier = items?.filter((n) => Date.now() - new Date(n.createdAt).getTime() >= day) ?? [];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-end justify-between">
        <h1 className="font-display text-[28px] font-bold">{t('Notifications')}</h1>
        {items?.some((n) => !n.read) && <button onClick={() => void readAll()} className="btn-quiet">{t('Mark all read')}</button>}
      </div>
      {!items ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} message={t('You\'re all caught up. We\'ll tell you when your listing goes live or support replies.')} />
      ) : (
        <>
          {today.length > 0 && <span className="section-label mt-2">{t('Today')}</span>}
          {today.map((n) => <Tile key={n.id} n={n} />)}
          {earlier.length > 0 && <span className="section-label mt-2">{t('Earlier')}</span>}
          {earlier.map((n) => <Tile key={n.id} n={n} />)}
        </>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <RequireAuth>
      <List />
    </RequireAuth>
  );
}
