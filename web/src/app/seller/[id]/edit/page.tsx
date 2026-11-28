'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ImageManager } from '@/components/ImageManager';
import { PropertyForm } from '@/components/PropertyForm';
import { RequireAuth } from '@/components/RequireAuth';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { STATUS_STYLE } from '@/lib/format';
import type { Property, Role } from '@/lib/types';

function EditListing() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get('new') === '1';
  const { user } = useAuth();
  const [p, setP] = useState<Property | null>(null);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    api<Property>(`/properties/${id}`).then(setP).catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!p) return <p className="text-sm text-gray-500">Loading…</p>;
  const status = STATUS_STYLE[p.status!];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/seller" className="text-sm text-brand-600">← My listings</Link>
          <h1 className="text-xl font-bold">Listing #{p.listingNo}</h1>
        </div>
        <span className={`rounded px-2 py-1 text-xs font-medium ${status.cls}`}>{status.label}</span>
      </div>

      {isNew && (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
          Details saved. Add photos below. Our team reviews every listing, usually within a day.
        </div>
      )}
      {p.status === 'rejected' && p.rejectionReason && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Admin note: {p.rejectionReason}. Fix and save to send it for review again.</div>
      )}

      <ImageManager propertyId={p.id} initial={p.images} />

      <div>
        <h2 className="mb-2 font-semibold">Details</h2>
        <p className="mb-3 text-xs text-gray-500">
          Changing price, deposit or availability keeps the listing live. Other changes send it for review again.
        </p>
        <PropertyForm
          property={p}
          sellerRoles={user!.roles.filter((r): r is Role => ['owner', 'broker', 'pg_owner', 'builder'].includes(r))}
          onSaved={(updated) => {
            setP(updated);
            setSavedMsg('Saved');
            setTimeout(() => setSavedMsg(''), 2000);
          }}
        />
        {savedMsg && <p className="mt-2 text-right text-sm text-green-700">{savedMsg}</p>}
      </div>
    </div>
  );
}

export default function EditListingPage() {
  return (
    <RequireAuth>
      <Suspense>
        <EditListing />
      </Suspense>
    </RequireAuth>
  );
}
