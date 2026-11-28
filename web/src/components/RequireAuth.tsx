'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useT } from '@/lib/app-data';
import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/types';
import { Spinner } from './ui';

/** Client-side gate for logged-in pages. The API enforces the real permissions. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useT();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) return <Spinner />;
  if (roles && !roles.some((r) => user.roles.includes(r)) && !user.roles.includes('admin')) {
    return <p className="py-10 text-center text-sm text-muted">{t("You don't have access to this page.")}</p>;
  }
  return <>{children}</>;
}
