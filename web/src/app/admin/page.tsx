'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { cityName, STATUS_STYLE } from '@/lib/format';
import type { PropertyStatus } from '@/lib/types';

interface Dashboard {
  properties: Partial<Record<PropertyStatus, number>>;
  activeByCity: Record<string, number>;
  users: number;
  newEnquiries: number;
}

export default function AdminDashboard() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<Dashboard>('/admin/dashboard').then(setD).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!d) return <p className="text-sm text-gray-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link href="/admin/approvals" className="card p-4 hover:border-brand-500">
          <p className="text-xs text-gray-500">Waiting for approval</p>
          <p className="text-3xl font-bold text-amber-600">{d.properties.pending ?? 0}</p>
        </Link>
        <div className="card p-4">
          <p className="text-xs text-gray-500">Live listings</p>
          <p className="text-3xl font-bold text-green-700">{d.properties.active ?? 0}</p>
        </div>
        <Link href="/admin/enquiries" className="card p-4 hover:border-brand-500">
          <p className="text-xs text-gray-500">New enquiries</p>
          <p className="text-3xl font-bold text-brand-600">{d.newEnquiries}</p>
        </Link>
        <Link href="/admin/users" className="card p-4 hover:border-brand-500">
          <p className="text-xs text-gray-500">Users</p>
          <p className="text-3xl font-bold">{d.users}</p>
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Listings by status</h2>
          <table className="w-full text-sm">
            <tbody>
              {(Object.keys(STATUS_STYLE) as PropertyStatus[]).map((s) => (
                <tr key={s} className="border-t border-gray-100">
                  <td className="py-2">{STATUS_STYLE[s].label}</td>
                  <td className="py-2 text-right font-medium tabular-nums">{d.properties[s] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Live listings by city</h2>
          <table className="w-full text-sm">
            <tbody>
              {Object.entries(d.activeByCity).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
                <tr key={c} className="border-t border-gray-100">
                  <td className="py-2">{cityName(c)}</td>
                  <td className="py-2 text-right font-medium tabular-nums">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
