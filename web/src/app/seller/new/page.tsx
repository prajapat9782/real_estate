'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PropertyForm } from '@/components/PropertyForm';
import { RequireAuth } from '@/components/RequireAuth';
import { useAuth } from '@/lib/auth';
import type { Role } from '@/lib/types';

const SELLER: Role[] = ['owner', 'broker', 'pg_owner', 'builder'];

function NewListing() {
  const { user } = useAuth();
  const router = useRouter();
  const roles = user!.roles.filter((r) => SELLER.includes(r));
  if (roles.length === 0) {
    return (
      <p className="text-sm">
        First choose your seller type on <Link href="/seller" className="text-brand-600">My listings</Link>.
      </p>
    );
  }
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-xl font-bold">Add property</h1>
      <PropertyForm sellerRoles={roles} onSaved={(p) => router.push(`/seller/${p.id}/edit?new=1`)} />
    </div>
  );
}

export default function NewListingPage() {
  return (
    <RequireAuth>
      <NewListing />
    </RequireAuth>
  );
}
