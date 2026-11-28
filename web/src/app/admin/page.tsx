'use client';

import { ArrowRight, ClipboardCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { cityName, STATUS_STYLE } from '@/lib/format';
import type { PropertyStatus } from '@/lib/types';

interface Dashboard {
  properties: Partial<Record<PropertyStatus, number>>;
  activeByCity: Record<string, number>;
  users: number;
  newEnquiries: number;
}

function Bars({ rows }: { rows: [React.ReactNode, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map(([label, n], i) => (
        <li key={i} className="grid grid-cols-[120px_minmax(0,1fr)_40px] items-center gap-3 text-sm">
          <span className="truncate">{label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-fill">
            <span className="block h-full rounded-full bg-teal" style={{ width: `${(n / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{n}</span>
        </li>
      ))}
    </ul>
  );
}

export default function AdminDashboard() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<Dashboard>('/admin/dashboard').then(setD).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!d) return <Spinner />;
  const pending = d.properties.pending ?? 0;

  const tiles: [string, number, string, string | null][] = [
    ['Waiting for approval', pending, 'bg-saffron-tint text-saffron-text', '/admin/approvals'],
    ['Live listings', d.properties.active ?? 0, 'bg-teal-tint text-teal-dark', null],
    ['New enquiries', d.newEnquiries, 'bg-midnight text-white', '/admin/enquiries'],
    ['Users', d.users, 'bg-fill text-midnight', '/admin/users'],
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[28px] font-bold">Dashboard</h1>
        <p className="text-sm text-muted">Everything that needs the team today.</p>
      </div>

      {pending > 0 && (
        <Link href="/admin/approvals" className="flex items-center gap-3.5 rounded-2xl border border-saffron-line bg-saffron-soft p-4 transition hover:shadow-sm">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-saffron text-midnight"><ClipboardCheck size={20} aria-hidden /></span>
          <span className="flex-1">
            <span className="block text-[15px] font-semibold">{pending} {pending === 1 ? 'listing is' : 'listings are'} waiting for review</span>
            <span className="block text-[13px] text-muted">Sellers are told to expect an answer within a day.</span>
          </span>
          <ArrowRight size={18} aria-hidden />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, n, cls, href]) => {
          const body = (
            <>
              <p className="font-display text-[32px] leading-none font-bold">{n}</p>
              <p className="mt-2 text-[13px] font-medium opacity-90">{label}</p>
            </>
          );
          return href ? (
            <Link key={label} href={href} className={`rounded-[18px] p-4 transition hover:-translate-y-0.5 hover:shadow-md ${cls}`}>{body}</Link>
          ) : (
            <div key={label} className={`rounded-[18px] p-4 ${cls}`}>{body}</div>
          );
        })}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 font-display text-lg font-bold">Listings by status</h2>
          <Bars rows={(Object.keys(STATUS_STYLE) as PropertyStatus[]).map((s) => [
            <span key={s} className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[s].cls}`}>{STATUS_STYLE[s].label}</span>,
            d.properties[s] ?? 0,
          ])} />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-display text-lg font-bold">Live listings by city</h2>
          {Object.keys(d.activeByCity).length === 0 ? (
            <p className="text-sm text-muted">No live listings yet.</p>
          ) : (
            <Bars rows={Object.entries(d.activeByCity).sort((a, b) => b[1] - a[1]).map(([c, n]) => [cityName(c), n])} />
          )}
        </section>
      </div>
    </div>
  );
}
