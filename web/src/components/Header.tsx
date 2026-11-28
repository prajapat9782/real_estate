'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { APP_NAME } from '@/lib/config';

export function Header() {
  const { user, logout, loading } = useAuth();
  const isAdmin = user?.roles.includes('admin') || user?.roles.includes('support');

  return (
    <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="text-lg font-bold text-brand-600">
          {APP_NAME}
        </Link>
        <nav className="flex flex-1 items-center gap-1 overflow-x-auto text-sm">
          <Link href="/search?listingType=rent" className="rounded-md px-2 py-1 hover:bg-gray-100">Rent</Link>
          <Link href="/search?listingType=rent&categories=pg,hostel" className="rounded-md px-2 py-1 hover:bg-gray-100">PG / Hostel</Link>
          <Link href="/search?listingType=sale" className="rounded-md px-2 py-1 hover:bg-gray-100">Buy</Link>
        </nav>
        {loading ? null : user ? (
          <div className="flex items-center gap-1 text-sm">
            <Link href="/saved" className="rounded-md px-2 py-1 hover:bg-gray-100">Saved</Link>
            <Link href="/seller" className="rounded-md px-2 py-1 hover:bg-gray-100">My listings</Link>
            {isAdmin && (
              <Link href="/admin" className="rounded-md bg-gray-900 px-2 py-1 text-white">Admin</Link>
            )}
            <button onClick={() => void logout()} className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100">
              Logout
            </button>
          </div>
        ) : (
          <Link href="/login" className="btn-primary py-1.5">Login</Link>
        )}
      </div>
    </header>
  );
}
