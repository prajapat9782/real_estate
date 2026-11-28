'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Paginated, Profile, Role } from '@/lib/types';

const ROLES: Role[] = ['buyer', 'owner', 'broker', 'pg_owner', 'builder', 'support', 'admin'];

export default function UsersPage() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [data, setData] = useState<Paginated<Profile> | null>(null);
  const [error, setError] = useState('');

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold">Users</h1>
        <input className="input w-56" placeholder="Search phone or name" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value as Role | '')}>
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="card overflow-x-auto p-4">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="text-xs text-gray-500">
            <tr><th className="pb-2">User</th><th>Roles</th><th>Joined</th><th>Seller verified</th><th>Status</th></tr>
          </thead>
          <tbody>
            {data?.items.map((u) => (
              <tr key={u.id} className="border-t border-gray-100">
                <td className="py-2">
                  <p className="font-medium">{u.name ?? '—'}</p>
                  <p className="text-xs text-gray-500">{u.phone}</p>
                </td>
                <td className="py-2 text-xs">{u.roles.join(', ')}</td>
                <td className="py-2 text-xs text-gray-500">{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                <td className="py-2">
                  {u.isSeller ? (
                    <input type="checkbox" checked={u.isSellerVerified} onChange={(e) => void update(u.id, { isSellerVerified: e.target.checked })} />
                  ) : '—'}
                </td>
                <td className="py-2">
                  <button
                    className={`rounded px-2 py-0.5 text-xs ${u.isBlocked ? 'bg-red-100 text-red-800' : 'bg-gray-100'}`}
                    onClick={() => {
                      if (u.isBlocked || confirm(`Block ${u.phone}? Their live listings will be paused.`)) void update(u.id, { isBlocked: !u.isBlocked });
                    }}
                  >
                    {u.isBlocked ? 'Blocked · Unblock' : 'Active · Block'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
