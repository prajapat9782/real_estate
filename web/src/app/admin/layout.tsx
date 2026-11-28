'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RequireAuth } from '@/components/RequireAuth';
import { useAuth } from '@/lib/auth';

const TABS = [
  { href: '/admin', label: 'Dashboard', adminOnly: true },
  { href: '/admin/approvals', label: 'Approvals', adminOnly: true },
  { href: '/admin/enquiries', label: 'Enquiries', adminOnly: false },
  { href: '/admin/users', label: 'Users', adminOnly: true },
];

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('admin');
  return (
    <div>
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-gray-200">
        {TABS.filter((t) => isAdmin || !t.adminOnly).map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${pathname === t.href ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-gray-600'}`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {children}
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
