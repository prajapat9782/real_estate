'use client';

import { useT } from '@/lib/app-data';
import { HomeIcon, Info, MoreVertical, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { AreaDemand } from '@/components/AreaDemand';
import { MarkRentedDialog } from '@/components/dialogs';
import { RequireAuth } from '@/components/RequireAuth';
import { cx, EmptyState, IconBadge, Modal, OptionTile, Pill, PhotoPlaceholder, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatPrice, SELLER_LABEL, shortSuffix } from '@/lib/format';
import type { Paginated, Property, Role } from '@/lib/types';


const SELLER_TYPES: [Role, string, string][] = [
  ['owner', 'Owner', 'I own the flat, house or room'],
  ['pg_owner', 'PG / Hostel owner', 'I run a PG or hostel'],
  ['broker', 'Broker / Agent', 'I list properties for others'],
  ['builder', 'Builder', 'I sell units in my project'],
];

function BecomeSeller() {
  const t = useT();
  const { reload } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5">
      <IconBadge icon={HomeIcon} />
      <div className="mt-2">
        <h1 className="font-display text-[28px] font-bold">{t('List your property')}</h1>
        <p className="mt-1 text-sm text-muted">{t('Reach students and working people moving to your city. Tell us who you are to start.')}</p>
      </div>
      {SELLER_TYPES.map(([id, title, s]) => (
        <OptionTile
          key={id}
          action
          title={t(title)}
          subtitle={t(s)}
          selected={false}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            await api('/users/me/seller-role', { method: 'POST', body: { sellerType: id } });
            await reload();
            setBusy(false);
          }}
        />
      ))}
    </div>
  );
}

const STATUS: Record<string, [string, 'green' | 'saffronTint' | 'danger' | 'grey']> = {
  active: ['Live', 'green'],
  pending: ['In review', 'saffronTint'],
  rejected: ['Needs changes', 'danger'],
  paused: ['Paused', 'grey'],
  rented: ['Rented', 'grey'],
  sold: ['Sold', 'grey'],
};

function ListingRow({ p, reload }: { p: Property; reload: () => void }) {
  const t = useT();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [rented, setRented] = useState(false);
  const [del, setDel] = useState(false);
  const [error, setError] = useState('');
  const [label, tone] = STATUS[p.status!] ?? [p.status!, 'grey'];

  const setStatus = async (status: string) => {
    setError('');
    try {
      await api(`/properties/${p.id}/status`, { method: 'PATCH', body: { status } });
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = async () => {
    await api(`/properties/${p.id}`, { method: 'DELETE' });
    setDel(false);
    reload();
  };

  const main: [string, () => void] | null =
    p.status === 'active' ? ['Pause', () => void setStatus('paused')]
    : p.status === 'pending' ? ['Add photos', () => router.push(`/seller/${p.id}/edit?step=1`)]
    : p.status === 'rejected' ? ['Fix & resend', () => router.push(`/seller/${p.id}/edit`)]
    : (p.status === 'paused' || ((p.status === 'rented' || p.status === 'sold') && p.approvedAt)) ? ['Make live', () => void setStatus('active')]
    : null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line p-3">
      <div className="flex gap-3">
        <Link href={`/property/${p.id}`} className="size-[72px] shrink-0 overflow-hidden rounded-xl">
          {p.images[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.images[0].thumbUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <PhotoPlaceholder seed={p.listingNo} className="h-full w-full" />
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Pill tone={tone}>{t(label)}</Pill>
            <span className="text-xs text-muted-2">#{p.listingNo}</span>
          </div>
          <Link href={`/property/${p.id}`} className="mt-1 block truncate text-[15px] font-semibold hover:underline">{p.title}</Link>
          <p className="text-[13px] text-muted">{p.locality} · {formatPrice(p.price)}{shortSuffix(p.priceUnit, t)}</p>
        </div>
        <div className="relative">
          <button onClick={() => setMenu(!menu)} aria-label={t('More actions')} aria-expanded={menu} className="flex size-10 items-center justify-center rounded-full text-muted hover:bg-ground">
            <MoreVertical size={19} aria-hidden />
          </button>
          {menu && (
            <div className="absolute top-10 right-0 z-10 w-44 overflow-hidden rounded-[14px] border border-line bg-white py-1 shadow-[0_12px_32px_rgba(17,24,39,0.12)]" onMouseLeave={() => setMenu(false)}>
              <Link href={`/seller/${p.id}/edit`} className="block px-4 py-2.5 text-sm hover:bg-ground">{t('Edit')}</Link>
              {(p.status === 'active' || p.status === 'paused') && (
                <button onClick={() => { setMenu(false); setRented(true); }} className="block w-full px-4 py-2.5 text-left text-sm hover:bg-ground">
                  {t(p.listingType === 'rent' ? 'Mark rented' : 'Mark sold')}
                </button>
              )}
              <button onClick={() => { setMenu(false); setDel(true); }} className="block w-full px-4 py-2.5 text-left text-sm text-danger hover:bg-danger-soft">{t('Delete')}</button>
            </div>
          )}
        </div>
      </div>
      {p.status === 'rejected' && p.rejectionReason && (
        <div className="flex items-start gap-2.5 rounded-xl bg-saffron-tint p-3 text-[13px] text-saffron-deep">
          <Info size={17} className="mt-px shrink-0 text-saffron-text" aria-hidden /> {t('Admin note:')} {p.rejectionReason}
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-hair pt-2.5">
        <span className="flex-1 text-xs text-muted">{p.status === 'pending' ? t('Usually approved within a day') : t('{views} views · {enquiries} enquiries', { views: p.viewsCount ?? 0, enquiries: p.enquiriesCount ?? 0 })}</span>
        {main && <button onClick={main[1]} className="btn-outline min-h-9 px-3 text-[13px]">{t(main[0])}</button>}
        {p.status === 'active' ? (
          <button onClick={() => setRented(true)} className="btn-quiet min-h-9 text-[13px]">{t(p.listingType === 'rent' ? 'Rented' : 'Sold')}</button>
        ) : (
          <Link href={`/seller/${p.id}/edit`} className="btn-quiet min-h-9 text-[13px]">{t('Edit')}</Link>
        )}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}

      <MarkRentedDialog p={p} open={rented} onClose={() => setRented(false)} onDone={reload} />
      <Modal open={del} onClose={() => setDel(false)} labelledBy={`del-${p.id}`} variant="center">
        <div className="flex flex-col items-center gap-4 p-6 pt-8 text-center">
          <IconBadge icon={Trash2} tone="danger" />
          <div>
            <h2 id={`del-${p.id}`} className="font-display text-[22px] font-bold">{t('Delete this listing?')}</h2>
            <p className="mt-1.5 text-sm text-muted">{t('{title} and its photos, views and enquiries will be removed for good.', { title: p.title })}</p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2.5">
            <button className="btn-primary min-h-[50px]" onClick={() => setDel(false)}>{t('Keep it')}</button>
            <button className="btn-outline min-h-[50px] text-danger" onClick={() => void remove()}>{t('Delete')}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Dashboard() {
  const t = useT();
  const { user } = useAuth();
  const [items, setItems] = useState<Property[] | null>(null);
  const [tab, setTab] = useState<'all' | 'live' | 'review' | 'off'>('all');
  const load = useCallback(() => {
    api<Paginated<Property>>('/properties/mine?limit=50').then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);
  useEffect(() => {
    if (user?.isSeller) load();
  }, [user, load]);

  if (!user?.isSeller) return <BecomeSeller />;
  const sum = (f: (p: Property) => number | undefined) => items?.reduce((a, p) => a + (f(p) ?? 0), 0) ?? 0;
  const inTab = (p: Property, t: string) =>
    t === 'live' ? p.status === 'active' : t === 'review' ? p.status === 'pending' || p.status === 'rejected' : t === 'off' ? ['paused', 'rented', 'sold'].includes(p.status!) : true;
  const shown = items?.filter((p) => inTab(p, tab));
  const roles = user.roles.filter((r) => SELLER_LABEL[r]).map((r) => t(SELLER_LABEL[r]!)).join(', ');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-bold">{t('My listings')}</h1>
          <p className="text-[13px] text-muted">{roles}{user.isSellerVerified ? ` · ${t('Verified')}` : ''}</p>
        </div>
        <Link href="/seller/new" className="btn-primary"><Plus size={18} aria-hidden />{' '}{t('Add')}</Link>
      </div>
      <div className="grid grid-cols-3 gap-2 md:max-w-xl">
        {([['Views', sum((p) => p.viewsCount), 'bg-teal-tint text-teal-dark'], ['Saves', sum((p) => p.savesCount), 'bg-fill text-midnight'], ['Enquiries', sum((p) => p.enquiriesCount), 'bg-saffron-tint text-saffron-text']] as [string, number, string][]).map(([l, v, c]) => (
          <div key={l} className={cx('rounded-[14px] p-3.5', c)}>
            <p className="font-display text-[22px] font-bold">{v}</p>
            <p className="text-xs font-medium">{t(l)}</p>
          </div>
        ))}
      </div>
      <p className="-mt-3 text-xs text-muted">{t('All listings · all time')}</p>
      <AreaDemand />
      <div role="tablist" aria-label={t('Status')} className="flex gap-5 overflow-x-auto border-b border-line">
        {([['all', 'All'], ['live', 'Live'], ['review', 'In review'], ['off', 'Off']] as const).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cx('-mb-px min-h-11 shrink-0 border-b-2 text-sm font-semibold', tab === id ? 'border-teal text-midnight' : 'border-transparent text-muted')}>
            {t(l)} · {items?.filter((p) => inTab(p, id)).length ?? 0}
          </button>
        ))}
      </div>
      {!shown ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <EmptyState icon={HomeIcon} message={t(items?.length ? 'Nothing in this tab.' : 'No listings yet. Add your first property, it takes about 5 minutes.')} action={!items?.length ? <Link href="/seller/new" className="btn-primary">{t('Add property')}</Link> : undefined} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
          {shown.map((p) => <ListingRow key={p.id} p={p} reload={load} />)}
        </div>
      )}
    </div>
  );
}

export default function SellerPage() {
  return (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  );
}
