'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { PropertyWizard } from '@/components/PropertyWizard';
import { RequireAuth } from '@/components/RequireAuth';

function New() {
  const sp = useSearchParams();
  const prefill = Object.fromEntries(sp.entries());
  return <PropertyWizard prefill={Object.keys(prefill).length ? prefill : undefined} />;
}

export default function NewListingPage() {
  return (
    <RequireAuth>
      <Suspense>
        <New />
      </Suspense>
    </RequireAuth>
  );
}
