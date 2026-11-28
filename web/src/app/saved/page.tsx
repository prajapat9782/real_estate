'use client';

import { useEffect, useState } from 'react';
import { PropertyCard } from '@/components/PropertyCard';
import { RequireAuth } from '@/components/RequireAuth';
import { api } from '@/lib/api';
import type { Paginated, Property } from '@/lib/types';

type SavedItem = { savedAt: string; available: boolean; property: Property };

function SavedList() {
  const [data, setData] = useState<Paginated<SavedItem> | null>(null);
  const [error, setError] = useState('');

  const load = () =>
    api<Paginated<SavedItem>>('/saved?limit=50').then(setData).catch((e: Error) => setError(e.message));

  useEffect(() => {
    void load();
  }, []);

  const remove = async (id: string) => {
    await api(`/saved/${id}`, { method: 'DELETE' });
    void load();
  };

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-gray-500">Loading…</p>;

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Saved properties</h1>
      {data.items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray-500">Nothing saved yet. Tap “Save for later” on any property.</div>
      ) : (
        <div className="grid gap-3">
          {data.items.map(({ property, available }) => (
            <div key={property.id} className="relative">
              <div className={available ? '' : 'opacity-50'}>
                <PropertyCard p={property} />
              </div>
              {!available && (
                <span className="absolute left-3 top-3 rounded bg-gray-900 px-2 py-0.5 text-xs text-white">No longer available</span>
              )}
              <button onClick={() => void remove(property.id)} className="absolute right-3 top-3 rounded-full bg-white px-2 py-0.5 text-xs shadow">
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SavedPage() {
  return (
    <RequireAuth>
      <SavedList />
    </RequireAuth>
  );
}
