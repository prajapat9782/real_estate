'use client';

import { PropertyWizard } from '@/components/PropertyWizard';
import { RequireAuth } from '@/components/RequireAuth';

export default function NewListingPage() {
  return (
    <RequireAuth>
      <PropertyWizard />
    </RequireAuth>
  );
}
