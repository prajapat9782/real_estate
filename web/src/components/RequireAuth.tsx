'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/types';

/** Client-side gate for logged-in pages. The API enforces the real permissions. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) return <p className="py-10 text-center text-sm text-gray-500">Loading…</p>;
  if (roles && !roles.some((r) => user.roles.includes(r)) && !user.roles.includes('admin')) {
    return <p className="py-10 text-center text-sm text-gray-500">You don&apos;t have access to this page.</p>;
  }
  return <>{children}</>;
}
