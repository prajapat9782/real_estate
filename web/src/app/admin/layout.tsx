'use client';

import { BellRing, ClipboardCheck, LayoutDashboard, MessageCircle, Search, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RequireAuth } from '@/components/RequireAuth';
import { cx } from '@/components/ui';
import { useAuth } from '@/lib/auth';

const TABS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, adminOnly: true },
  { href: '/admin/approvals', label: 'Approvals', icon: ClipboardCheck, adminOnly: true },
  { href: '/admin/enquiries', label: 'Enquiries', icon: MessageCircle, adminOnly: false },
  { href: '/admin/users', label: 'Users', icon: Users, adminOnly: true },
  { href: '/admin/search', label: 'Search', icon: Search, adminOnly: true },
  { href: '/admin/notifications', label: 'Notifications', icon: BellRing, adminOnly: true },
];

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('admin');
  const tabs = TABS.filter((t) => isAdmin || !t.adminOnly);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="md:sticky md:top-24 md:self-start">
        <div className="mb-4 hidden md:block">
          <p className="section-label">Control room</p>
          <p className="font-display text-xl font-bold">{isAdmin ? 'Admin' : 'Support'}</p>
        </div>
        <nav aria-label="Admin" className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-col md:gap-1 md:px-0">
          {tabs.map((t) => {
            const on = pathname === t.href;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cx(
                  'flex min-h-11 shrink-0 items-center gap-2.5 rounded-full px-4 text-sm font-semibold transition md:rounded-xl md:px-3',
                  on ? 'bg-midnight text-white md:bg-teal-tint md:text-teal-dark' : 'border border-line text-muted hover:text-midnight md:border-transparent md:hover:bg-ground',
                )}
              >
                <t.icon size={18} aria-hidden /> {t.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth roles={['admin', 'support']}>
      <AdminShell>{children}</AdminShell>
    </RequireAuth>
  );
}
