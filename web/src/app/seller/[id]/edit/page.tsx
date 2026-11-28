'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { PropertyWizard } from '@/components/PropertyWizard';
import { RequireAuth } from '@/components/RequireAuth';

function Edit() {
  const { id } = useParams<{ id: string }>();
  const step = Number(useSearchParams().get('step') ?? 0);
  return <PropertyWizard propertyId={id} startStep={Number.isFinite(step) ? Math.min(Math.max(step, 0), 3) : 0} />;
}

export default function EditListingPage() {
  return (
    <RequireAuth>
      <Suspense>
        <Edit />
      </Suspense>
    </RequireAuth>
  );
}
