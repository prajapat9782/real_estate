'use client';

import { Ban, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Chip, cx, EmptyState, IconBadge, Modal, Pill, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { initials, prettyPhone, SELLER_LABEL } from '@/lib/format';
import type { Paginated, Profile, Role } from '@/lib/types';

const ROLES: [Role | '', string][] = [
  ['', 'All'],
  ['buyer', 'Buyers'],
  ['owner', 'Owners'],
  ['pg_owner', 'PG owners'],
  ['broker', 'Brokers'],
  ['builder', 'Builders'],
  ['support', 'Support'],
  ['admin', 'Admin'],
];
const ROLE_LABEL: Record<string, string> = { buyer: 'Buyer', support: 'Support', admin: 'Admin', ...SELLER_LABEL };

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onChange} className={cx('relative h-7 w-12 shrink-0 rounded-full transition', on ? 'bg-teal' : 'bg-line-2')}>
      <span className={cx('absolute top-0.5 size-6 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

export default function UsersPage() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [data, setData] = useState<Paginated<Profile> | null>(null);
  const [error, setError] = useState('');
  const [blocking, setBlocking] = useState<Profile | null>(null);

  const load = useCallback(() => {
    const params = new URLSearchParams({ limit: '50' });
    if (q) params.set('q', q);
    if (role) params.set('role', role);
    api<Paginated<Profile>>(`/admin/users?${params}`).then(setData).catch((e: Error) => setError(e.message));
  }, [q, role]);

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const update = async (id: string, body: Partial<Profile>) => {
    setError('');
    try {
      await api(`/admin/users/${id}`, { method: 'PATCH', body });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[28px] font-bold">Users</h1>
        <p className="text-sm text-muted">{data ? `${data.total} people` : ' '}</p>
      </div>
      <div className="flex h-[52px] items-center gap-2.5 rounded-2xl bg-fill px-4">
        <Search size={19} className="text-muted" aria-hidden />
        <label htmlFor="u-q" className="sr-only">Search phone or name</label>
        <input id="u-q" className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" placeholder="Search phone or name" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {ROLES.map(([v, l]) => <span key={v || 'all'} className="shrink-0"><Chip selected={role === v} dark onClick={() => setRole(v)}>{l}</Chip></span>)}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!data ? (
        <Spinner />
      ) : data.items.length === 0 ? (
        <EmptyState icon={Users} message="No one matches." />
      ) : (
        <ul className="overflow-hidden rounded-[20px] border border-line bg-white">
          {data.items.map((u, i) => (
            <li key={u.id} className={cx('flex flex-wrap items-center gap-3 p-4', i > 0 && 'border-t border-hair', u.isBlocked && 'bg-danger-soft')}>
              <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold', u.isBlocked ? 'bg-line-2 text-muted' : 'bg-teal text-white')}>{initials(u.name, u.phone)}</span>
              <div className="min-w-[160px] flex-1">
                <p className="text-[15px] font-semibold">{u.name ?? 'No name'}</p>
                <p className="text-[13px] text-muted">{prettyPhone(u.phone)} · joined {new Date(u.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {u.roles.map((r) => <Pill key={r} tone={r === 'admin' || r === 'support' ? 'dark' : r === 'buyer' ? 'grey' : 'teal'}>{ROLE_LABEL[r] ?? r}</Pill>)}
                  {u.isBlocked && <Pill tone="danger">Blocked</Pill>}
                </div>
              </div>
              {u.isSeller && (
                <span className="flex items-center gap-2.5 text-[13px] font-medium">
                  Verified seller
                  <Toggle on={u.isSellerVerified} label={`Verified seller: ${u.name ?? u.phone}`} onChange={() => void update(u.id, { isSellerVerified: !u.isSellerVerified })} />
                </span>
              )}
              {u.id !== me?.id && <button
                className={cx('min-h-10 rounded-full px-4 text-[13px] font-semibold', u.isBlocked ? 'bg-midnight text-white' : 'border border-line-2 text-danger hover:bg-danger-soft')}
                onClick={() => (u.isBlocked ? void update(u.id, { isBlocked: false }) : setBlocking(u))}
              >
                {u.isBlocked ? 'Unblock' : 'Block'}
              </button>}
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!blocking} onClose={() => setBlocking(null)} labelledBy="block-title" variant="center">
        <div className="flex flex-col items-center gap-4 p-6 pt-8 text-center">
          <IconBadge icon={Ban} tone="danger" />
          <div>
            <h2 id="block-title" className="font-display text-[22px] font-bold">Block {blocking?.name ?? (blocking && prettyPhone(blocking.phone))}?</h2>
            <p className="mt-1.5 text-sm text-muted">They will be logged out and their live listings will be paused. You can unblock them later.</p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2.5">
            <button className="btn-outline min-h-[50px]" onClick={() => setBlocking(null)}>Cancel</button>
            <button className="btn-danger min-h-[50px]" onClick={() => { if (blocking) void update(blocking.id, { isBlocked: true }); setBlocking(null); }}>Block</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
